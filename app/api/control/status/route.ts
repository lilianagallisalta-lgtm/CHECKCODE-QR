import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, noStoreJson, readJsonBody } from '@/lib/api'
import { requireCompanyAuth } from '@/lib/auth'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { isTrafficLight } from '@/lib/status'
import { optionalString, requireId } from '@/lib/validation'

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const auth = await requireCompanyAuth(request)
    const body = await readJsonBody(request)

    const scope = body.scope === 'batch' ? 'batch' : body.scope === 'unit' ? 'unit' : null
    if (!scope) throw new ApiError(400, 'scope debe ser "batch" o "unit".')
    const id = requireId(body.id, 'Identificador')
    const status = body.status
    if (!isTrafficLight(status)) throw new ApiError(400, 'status debe ser GREEN, YELLOW o RED.')

    const reasonInput = optionalString(body.reason, { max: 255 })
    if (status === 'RED' && (!reasonInput || reasonInput.length < 3)) {
      throw new ApiError(400, 'Para el estado ROJO indique el motivo (robo, adulteraciÃ³n, denuncia u otro).')
    }
    const reason = status === 'GREEN' ? null : reasonInput

    if (scope === 'batch') {
      const owned = await query<RowDataPacket[]>(
        'SELECT id FROM production_batches WHERE id = ? AND company_id = ? LIMIT 1',
        [id, auth.companyId],
      )
      if (owned.length === 0) throw new ApiError(404, 'Lote no encontrado.')
      await query<ResultSetHeader>(
        'UPDATE production_batches SET batch_status = ?, status_reason = ? WHERE id = ? AND company_id = ?',
        [status, reason, id, auth.companyId],
      )
    } else {
      const owned = await query<RowDataPacket[]>(
        `SELECT u.id FROM qr_units u
         INNER JOIN production_batches b ON b.id = u.batch_id
         WHERE u.id = ? AND b.company_id = ?
         LIMIT 1`,
        [id, auth.companyId],
      )
      if (owned.length === 0) throw new ApiError(404, 'Unidad QR no encontrada.')
      await query<ResultSetHeader>('UPDATE qr_units SET unit_status = ?, status_reason = ? WHERE id = ?', [
        status,
        reason,
        id,
      ])
    }

    return noStoreJson({ ok: true, scope, id, status, reason })
  } catch (error) {
    return errorResponse(error)
  }
}
