import { timingSafeEqual } from 'node:crypto'
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { type NextRequest } from 'next/server'
import { errorResponse, getBaseUrl, getClientIp, noStoreJson, readJsonBody } from '@/lib/api'
import { generateUnitCode, isValidUnitCodeFormat, verifyUnitCodeMac } from '@/lib/crypto'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { ensureSystemReady, getCodeSecret } from '@/lib/init-db'
import { monthStartOf } from '@/lib/units'
import { requireString } from '@/lib/validation'

const MAX_RECORDS = 500

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

function parseUtm(value: string): Date {
  const normalized = value.includes('T') ? value : value.replace(' ', 'T')
  return new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(normalized) ? normalized : `${normalized}Z`)
}

function parseCoordinate(value: unknown, min: number, max: number, label: string): number | null {
  if (value === undefined || value === null || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num) || num < min || num > max) throw new Error(`${label} invÃ¡lido.`)
  return Math.round(num * 1e7) / 1e7
}

type BatchState = { planned: number; emitted: number }

export async function POST(request: NextRequest) {
  try {
    await ensureSystemReady()
    const body = await readJsonBody(request)

    const serial = requireString(body.pi_silicon_serial, 'pi_silicon_serial', { min: 4, max: 64 }).toUpperCase()
    if (!Array.isArray(body.records) || body.records.length === 0) {
      throw new ApiError(400, 'records: debe enviar al menos un registro.')
    }
    if (body.records.length > MAX_RECORDS) {
      throw new ApiError(400, `records: mÃ¡ximo ${MAX_RECORDS} registros por solicitud.`)
    }

    const edgeKey = (request.headers.get('x-edge-key') || '').trim()
    if (!edgeKey) throw new ApiError(401, 'Clave de nodo Edge ausente (encabezado x-edge-key).')

    const lineRows = await query<RowDataPacket[]>(
      'SELECT id, edge_key FROM production_lines WHERE authorized_pi_serial = ?',
      [serial],
    )
    const authorizedLines = lineRows.filter((row) => safeEqual(String(row.edge_key), edgeKey))
    if (authorizedLines.length === 0) {
      throw new ApiError(403, 'Serial de silicio o clave de nodo Edge no autorizados para CHECKCODE.')
    }
    const allowedLines = new Set(authorizedLines.map((row) => Number(row.id)))

    const secret = await getCodeSecret()
    const baseUrl = getBaseUrl(request)
    const fallbackIp = getClientIp(request)
    const batchStates = new Map<number, BatchState>()

    type RecordResult = {
      index: number
      status: 'accepted' | 'duplicate' | 'rejected'
      code?: string
      url?: string
      reason?: string
    }
    const results: RecordResult[] = []

    for (let index = 0; index < body.records.length; index++) {
      const raw = body.records[index]
      try {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Registro invÃ¡lido.')
        const record = raw as Record<string, unknown>

        const batchId = Number(record.batch_id)
        if (!Number.isInteger(batchId) || batchId <= 0) throw new Error('batch_id invÃ¡lido.')

        let state = batchStates.get(batchId)
        if (!state) {
          const rows = await query<RowDataPacket[]>(
            'SELECT id, line_id, planned_quantity FROM production_batches WHERE id = ? LIMIT 1',
            [batchId],
          )
          if (rows.length === 0) throw new Error('Lote inexistente.')
          if (!allowedLines.has(Number(rows[0].line_id))) {
            throw new Error('El lote no pertenece a una lÃ­nea autorizada para este serial de silicio.')
          }
          const countRows = await query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM qr_units WHERE batch_id = ?', [batchId])
          state = { planned: Number(rows[0].planned_quantity), emitted: Number(countRows[0]?.total ?? 0) }
          batchStates.set(batchId, state)
        }
        if (state.emitted >= state.planned) throw new Error('El lote alcanzÃ³ la cantidad planificada.')

        if (typeof record.utm_timestamp !== 'string' || record.utm_timestamp.trim() === '') {
          throw new Error('utm_timestamp obligatorio.')
        }
        const utm = parseUtm(record.utm_timestamp.trim())
        if (Number.isNaN(utm.getTime())) throw new Error('utm_timestamp invÃ¡lido.')
        if (utm.getTime() > Date.now() + 24 * 60 * 60 * 1000) throw new Error('utm_timestamp fuera de rango (futuro).')

        const gpsLat = parseCoordinate(record.gps_lat, -90, 90, 'gps_lat')
        const gpsLng = parseCoordinate(record.gps_lng, -180, 180, 'gps_lng')

        let networkIp = fallbackIp
        if (typeof record.network_ip === 'string' && record.network_ip.trim()) {
          const ip = record.network_ip.trim()
          if (ip.length > 45 || !/^[0-9a-fA-F:.]+$/.test(ip)) throw new Error('network_ip invÃ¡lido.')
          networkIp = ip
        }

        let code: string | null = null
        if (typeof record.code === 'string') {
          const candidate = record.code.trim()
          if (isValidUnitCodeFormat(candidate) && verifyUnitCodeMac(candidate, batchId, secret)) {
            code = candidate
          }
        }
        if (!code) {
          for (let attempt = 0; attempt < 8 && !code; attempt++) {
            const candidate = generateUnitCode(batchId, secret)
            const duplicate = await query<RowDataPacket[]>('SELECT 1 AS found FROM qr_units WHERE code = ? LIMIT 1', [candidate])
            if (duplicate.length === 0) code = candidate
          }
        }
        if (!code) throw new Error('No se pudo asignar un cÃ³digo Ãºnico.')

        const existing = await query<RowDataPacket[]>('SELECT 1 AS found FROM qr_units WHERE code = ? LIMIT 1', [code])
        if (existing.length > 0) {
          results.push({ index, status: 'duplicate', code, url: `${baseUrl}/v/${code}` })
          continue
        }

        const inserted = await query<ResultSetHeader>(
          `INSERT IGNORE INTO qr_units
             (batch_id, code, pi_silicon_serial, utm_timestamp, gps_lat, gps_lng, network_ip, unit_status, source, created_month)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'GREEN', 'EDGE', ?)`,
          [batchId, code, serial, utm, gpsLat, gpsLng, networkIp, monthStartOf(utm)],
        )
        if (inserted.affectedRows === 0) {
          results.push({ index, status: 'duplicate', code, url: `${baseUrl}/v/${code}` })
          continue
        }
        state.emitted += 1
        results.push({ index, status: 'accepted', code, url: `${baseUrl}/v/${code}` })
      } catch (recordError) {
        results.push({
          index,
          status: 'rejected',
          reason: recordError instanceof Error ? recordError.message : 'Registro invÃ¡lido.',
        })
      }
    }

    return noStoreJson({
      ok: true,
      pi_silicon_serial: serial,
      received: body.records.length,
      accepted: results.filter((item) => item.status === 'accepted').length,
      duplicates: results.filter((item) => item.status === 'duplicate').length,
      rejected: results.filter((item) => item.status === 'rejected').length,
      results,
    })
  } catch (error) {
    return errorResponse(error)
  }
}
