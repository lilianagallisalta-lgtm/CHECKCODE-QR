import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { generateUnitCode } from './crypto'
import { getPool, withTransaction } from './db'
import { ApiError } from './errors'
import { getCodeSecret } from './init-db'

export const WEB_PENDING_SERIAL = 'PENDING-HW-WEB-MODE'

export function toUtcDate(value: Date | string): Date {
  if (value instanceof Date) return value
  const normalized = value.includes('T') ? value : value.replace(' ', 'T')
  return new Date(normalized.endsWith('Z') ? normalized : `${normalized}Z`)
}

export function monthStartOf(value: Date | string): string {
  const date = toUtcDate(value)
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`
}

export type GeneratedUnit = {
  code: string
  piSiliconSerial: string
  utmTimestamp: string
}

export type LocationSource = 'DEVICE' | 'PLANT'

export type EmissionTelemetry = {
  capturedAt: string
  networkIp: string | null
  gpsLat: number
  gpsLng: number
  gpsSource: LocationSource
  geoAccuracyM: number | null
}

export type GenerateUnitsResult = {
  batchId: number
  batchNumber: string
  productName: string
  planned: number
  emitted: number
  hardwarePending: boolean
  telemetry: EmissionTelemetry
  units: GeneratedUnit[]
}

async function codeExists(code: string): Promise<boolean> {
  const rows = await getPool().query<RowDataPacket[]>('SELECT 1 AS found FROM qr_units WHERE code = ? LIMIT 1', [code])
  return rows[0].length > 0
}

async function allocateUniqueCode(batchId: number, secret: string): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateUnitCode(batchId, secret)
    if (!(await codeExists(candidate))) return candidate
  }
  throw new ApiError(500, 'No se pudo asignar un código único. Reintente la operación.')
}

export async function generateWebUnits(input: {
  companyId: number
  batchId: number
  quantity: number
  clientIp: string | null
  piSiliconSerial?: string | null
  utmTimestamp?: string | null
  location: {
    source: LocationSource
    latitude: number | null
    longitude: number | null
    accuracyM: number | null
  }
}): Promise<GenerateUnitsResult> {
  const secret = await getCodeSecret()

  return withTransaction(async (connection) => {
    const [batchRows] = await connection.query<RowDataPacket[]>(
      `SELECT b.id, b.planned_quantity, b.batch_number, b.company_id,
              l.authorized_pi_serial, l.product_name, c.plant_lat, c.plant_lng
       FROM production_batches b
       INNER JOIN production_lines l ON l.id = b.line_id
       INNER JOIN companies c ON c.id = b.company_id
       WHERE b.id = ? AND b.company_id = ?
       LIMIT 1`,
      [input.batchId, input.companyId],
    )
    if (batchRows.length === 0) throw new ApiError(404, 'Lote no encontrado.')
    const batch = batchRows[0]

    const [countRows] = await connection.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM qr_units WHERE batch_id = ?',
      [input.batchId],
    )
    const emitted = Number(countRows[0]?.total ?? 0)
    const planned = Number(batch.planned_quantity)
    const remaining = planned - emitted
    if (remaining <= 0) {
      throw new ApiError(409, `El lote ${batch.batch_number} ya alcanzó la cantidad planificada (${planned} unidades).`)
    }
    if (input.quantity > remaining) {
      throw new ApiError(400, `La cantidad solicitada supera las unidades restantes del lote (${remaining}).`)
    }

    // Prioriza el serial físico de la línea; si no existe, usa el ID de silicio capturado en vivo por el dispositivo
    const liveSerial =
      typeof input.piSiliconSerial === 'string' && input.piSiliconSerial.trim().length > 0
        ? input.piSiliconSerial.trim().slice(0, 64)
        : null
    const serial = batch.authorized_pi_serial
      ? String(batch.authorized_pi_serial)
      : liveSerial || WEB_PENDING_SERIAL

    // Usa la marca temporal UTM exacta enviada al generar cada QR (o la hora UTC del servidor)
    let stampedAt = new Date()
    if (input.utmTimestamp) {
      const parsed = toUtcDate(input.utmTimestamp)
      if (Number.isFinite(parsed.getTime())) {
        stampedAt = parsed
      }
    }

    const createdMonth = monthStartOf(stampedAt)
    const plantLat = batch.plant_lat === null || batch.plant_lat === undefined ? null : Number(batch.plant_lat)
    const plantLng = batch.plant_lng === null || batch.plant_lng === undefined ? null : Number(batch.plant_lng)
    const useDeviceLocation = input.location.source === 'DEVICE'
    const gpsLat = useDeviceLocation ? input.location.latitude : plantLat
    const gpsLng = useDeviceLocation ? input.location.longitude : plantLng
    const accuracyM = useDeviceLocation ? input.location.accuracyM : null
    if (gpsLat === null || gpsLng === null) {
      throw new ApiError(400, 'No hay coordenadas disponibles para emitir el QR. Autorice la geolocalización del dispositivo.')
    }

    const codes: string[] = []
    for (let index = 0; index < input.quantity; index++) {
      codes.push(await allocateUniqueCode(input.batchId, secret))
    }

    const rows = codes.map((code) => [
      input.batchId,
      code,
      serial,
      stampedAt,
      gpsLat,
      gpsLng,
      input.location.source,
      accuracyM,
      input.clientIp,
      'GREEN',
      'WEB',
      createdMonth,
    ])

    await connection.query<ResultSetHeader>(
      `INSERT INTO qr_units
         (batch_id, code, pi_silicon_serial, utm_timestamp, gps_lat, gps_lng, gps_source, geo_accuracy_m, network_ip,
          unit_status, source, created_month)
       VALUES ?`,
      [rows],
    )

    return {
      batchId: input.batchId,
      batchNumber: String(batch.batch_number),
      productName: String(batch.product_name),
      planned,
      emitted: emitted + codes.length,
      hardwarePending: serial === WEB_PENDING_SERIAL,
      telemetry: {
        capturedAt: stampedAt.toISOString(),
        networkIp: input.clientIp,
        gpsLat,
        gpsLng,
        gpsSource: input.location.source,
        geoAccuracyM: accuracyM,
      },
      units: codes.map((code) => ({ code, piSiliconSerial: serial, utmTimestamp: stampedAt.toISOString() })),
    }
  })
}
