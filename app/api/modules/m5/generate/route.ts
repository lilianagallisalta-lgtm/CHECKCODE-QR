import { type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, getBaseUrl, getClientIp, noStoreJson, readJsonBody } from '@/lib/api'
import { requireCompanyAuth } from '@/lib/auth'
import { ApiError } from '@/lib/errors'
import { ensureSystemReady } from '@/lib/init-db'
import { generateWebUnits, type LocationSource } from '@/lib/units'
import { requireCoordinate, requireId, requireInt } from '@/lib/validation'

function optionalAccuracy(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null
  const accuracy = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100000) {
    throw new ApiError(400, 'PrecisiÃ³n de geolocalizaciÃ³n invÃ¡lida.')
  }
  return Math.round(accuracy * 100) / 100
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    await ensureSystemReady()
    const auth = await requireCompanyAuth(request)
    const body = await readJsonBody(request)

    const batchId = requireId(body.batchId, 'Lote')
    const quantity = requireInt(body.quantity ?? 1, 'Cantidad', 1, 50)

    const locationSource: LocationSource | null =
      body.locationSource === 'device' ? 'DEVICE' : body.locationSource === 'plant' ? 'PLANT' : null
    if (!locationSource) {
      throw new ApiError(
        400,
        'La geolocalizaciÃ³n es obligatoria para emitir el QR: autorice la ubicaciÃ³n del dispositivo o use las coordenadas de la planta.',
      )
    }
    const latitude = locationSource === 'DEVICE' ? requireCoordinate(body.latitude, 'Latitud', -90, 90) : null
    const longitude = locationSource === 'DEVICE' ? requireCoordinate(body.longitude, 'Longitud', -180, 180) : null
    const accuracyM = locationSource === 'DEVICE' ? optionalAccuracy(body.accuracy) : null

    const piSiliconSerial =
      typeof body.piSiliconSerial === 'string' && body.piSiliconSerial.trim().length > 0
        ? body.piSiliconSerial.trim()
        : null
    const utmTimestamp =
      typeof body.utmTimestamp === 'string' && body.utmTimestamp.trim().length > 0
        ? body.utmTimestamp.trim()
        : null

    const result = await generateWebUnits({
      companyId: auth.companyId,
      batchId,
      quantity,
      clientIp: getClientIp(request),
      piSiliconSerial,
      utmTimestamp,
      location: { source: locationSource, latitude, longitude, accuracyM },
    })

    const baseUrl = getBaseUrl(request)
    return noStoreJson({
      ok: true,
      ...result,
      units: result.units.map((unit) => ({ ...unit, url: `${baseUrl}/v/${unit.code}` })),
    })
  } catch (error) {
    return errorResponse(error)
  }
}

