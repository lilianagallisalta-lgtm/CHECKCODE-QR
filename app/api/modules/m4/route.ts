import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, noStoreJson, readJsonBody } from '@/lib/api'
import { requireCompanyAuth } from '@/lib/auth'
import { getBatches } from '@/lib/dashboard'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { saveDataUrlMedia } from '@/lib/media'
import {
  requireDateOnly,
  requireDni,
  requireId,
  requireInt,
  requireString,
} from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const auth = await requireCompanyAuth(request)
    return noStoreJson({ batches: await getBatches(auth.companyId) })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const auth = await requireCompanyAuth(request)
    const body = await readJsonBody(request)

    const lineId = requireId(body.lineId, 'LÃ­nea de producciÃ³n')
    const batchNumber = requireString(body.batchNumber, 'NÃºmero de lote', { min: 1, max: 80 })
    const plannedQuantity = requireInt(body.plannedQuantity, 'Cantidad planificada', 1, 1_000_000)
    const operatorName = requireString(body.operatorName, 'Operario responsable', { min: 3, max: 150 })
    const operatorDni = requireDni(body.operatorDni, 'DNI del operario')
    const manufactureDate = requireDateOnly(body.manufactureDate, 'Fecha de elaboraciÃ³n')
    const expirationDate = requireDateOnly(body.expirationDate, 'Fecha de vencimiento')
    if (expirationDate <= manufactureDate) {
      throw new ApiError(400, 'La fecha de vencimiento debe ser posterior a la fecha de elaboraciÃ³n.')
    }

    const lineRows = await query<RowDataPacket[]>(
      'SELECT id FROM production_lines WHERE id = ? AND company_id = ? LIMIT 1',
      [lineId, auth.companyId],
    )
    if (lineRows.length === 0) throw new ApiError(404, 'LÃ­nea de producciÃ³n no encontrada.')

    const photo = await saveDataUrlMedia({
      dataUrl: typeof body.productPhoto === 'string' ? body.productPhoto : '',
      kind: 'product_photo',
      userId: auth.user.id,
      companyId: auth.companyId,
      isPublic: true,
      label: 'FotografÃ­a del producto',
    })

    let insertedId: number
    try {
      const result = await query<ResultSetHeader>(
        `INSERT INTO production_batches
           (company_id, line_id, batch_number, planned_quantity, operator_name, operator_dni,
            manufacture_date, expiration_date, product_photo_url, product_photo_media_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          auth.companyId,
          lineId,
          batchNumber,
          plannedQuantity,
          operatorName,
          operatorDni,
          manufactureDate,
          expirationDate,
          photo.url,
          photo.id,
        ],
      )
      insertedId = result.insertId
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        await query('DELETE FROM media WHERE id = ? AND user_id = ?', [photo.id, auth.user.id])
        throw new ApiError(409, `Ya existe un lote "${batchNumber}" en la lÃ­nea seleccionada.`)
      }
      throw error
    }

    return noStoreJson({ ok: true, batchId: insertedId })
  } catch (error) {
    return errorResponse(error)
  }
}
