import type { ResultSetHeader } from 'mysql2/promise'
import { type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, noStoreJson, readJsonBody } from '@/lib/api'
import { requireCompanyAuth } from '@/lib/auth'
import { generateEdgeKey } from '@/lib/crypto'
import { getLines } from '@/lib/dashboard'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import {
  optionalString,
  requireComponents,
  requireString,
} from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const auth = await requireCompanyAuth(request)
    return noStoreJson({ lines: await getLines(auth.companyId) })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const auth = await requireCompanyAuth(request)
    const body = await readJsonBody(request)

    const machineCode = requireString(body.machineCode, 'CÃ³digo de mÃ¡quina', { min: 2, max: 80 })
    const machineDescription = requireString(body.machineDescription, 'DescripciÃ³n de la mÃ¡quina', {
      min: 5,
      max: 500,
    })
    const productionLocation = requireString(body.productionLocation, 'Lugar de producciÃ³n', {
      min: 3,
      max: 200,
    })
    const productName = requireString(body.productName, 'Nombre del producto', { min: 2, max: 150 })
    const productSku = requireString(body.productSku, 'SKU del producto', { min: 2, max: 80 })
    if (!/^[A-Za-z0-9._-]+$/.test(productSku)) {
      throw new ApiError(400, 'SKU del producto: solo letras, nÃºmeros, punto, guion y guion bajo.')
    }
    const productDescription = requireString(body.productDescription, 'DescripciÃ³n inequÃ­voca del producto', {
      min: 10,
      max: 1000,
    })
    const components = requireComponents(body.productComponents)
    const rawSerial = optionalString(body.authorizedPiSerial, { max: 64 })
    const authorizedPiSerial = rawSerial ? rawSerial.toUpperCase() : null
    if (authorizedPiSerial && !/^[A-Z0-9:_-]{4,64}$/.test(authorizedPiSerial)) {
      throw new ApiError(400, 'Serial de silicio Raspberry Pi: solo caracteres alfanumÃ©ricos (mÃ¡x. 64).')
    }

    const edgeKey = generateEdgeKey()

    let insertedId: number
    try {
      const result = await query<ResultSetHeader>(
        `INSERT INTO production_lines
           (company_id, machine_code, machine_description, production_location, product_name, product_sku,
            product_description, product_components, authorized_pi_serial, edge_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          auth.companyId,
          machineCode,
          machineDescription,
          productionLocation,
          productName,
          productSku,
          productDescription,
          JSON.stringify(components),
          authorizedPiSerial,
          edgeKey,
        ],
      )
      insertedId = result.insertId
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw new ApiError(409, `Ya existe una lÃ­nea configurada con el SKU "${productSku}".`)
      }
      throw error
    }

    return noStoreJson({
      ok: true,
      lineId: insertedId,
      line: {
        id: insertedId,
        machineCode,
        machineDescription,
        productionLocation,
        productName,
        productSku,
        productDescription,
        productComponents: components,
        authorizedPiSerial,
        edgeKey,
      },
    })
  } catch (error) {
    return errorResponse(error)
  }
}
