import type { RowDataPacket } from 'mysql2/promise'
import { isValidUnitCodeFormat, verifyUnitCodeMac } from './crypto'
import { query } from './db'
import { getCodeSecret } from './init-db'
import type { TrafficLight } from './status'

export type { TrafficLight }

export const GEOFENCE_RADIUS_M = 500

export type VerifyCheck = { label: string; ok: boolean }

export type CertificateData = {
  productName: string
  productSku: string
  productDescription: string
  components: string[]
  photoUrl: string | null
  tradeName: string
  legalName: string
  cuit: string
  plantLocation: string
  plantAddress: string
  batchNumber: string
  manufactureDate: string
  expirationDate: string
  operatorName: string
  operatorDni: string
  piSiliconSerial: string
  utmTimestamp: string
  gpsLat: number | null
  gpsLng: number | null
  gpsSource: 'DEVICE' | 'PLANT'
  geoAccuracyM: number | null
  networkIp: string | null
  source: 'WEB' | 'EDGE'
  hardwarePending: boolean
}

export type VerifyResult = {
  status: TrafficLight
  code: string
  checkedAt: string
  title: string
  message: string
  reasons: string[]
  checks: VerifyCheck[]
  found: boolean
  certificate: CertificateData | null
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180
  const earthRadius = 6371000
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(a)))
}

function fmtIsoDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value
}

function parseComponents(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item))
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value)
      if (Array.isArray(parsed)) return parsed.map((item) => String(item))
    } catch {
      return []
    }
  }
  return []
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

export type CertificateRow = RowDataPacket & {
  batch_id: number
  code: string
  pi_silicon_serial: string
  utm_timestamp: string
  gps_lat: string | number | null
  gps_lng: string | number | null
  gps_source: 'DEVICE' | 'PLANT' | null
  geo_accuracy_m: string | number | null
  network_ip: string | null
  unit_status: TrafficLight
  status_reason: string | null
  source: 'WEB' | 'EDGE'
  batch_number: string
  planned_quantity: number
  manufacture_date: string
  expiration_date: string
  operator_name: string
  operator_dni: string
  product_photo_url: string | null
  batch_status: TrafficLight
  batch_status_reason: string | null
  product_name: string
  product_sku: string
  product_description: string
  product_components: unknown
  production_location: string
  trade_name: string
  legal_name: string
  cuit: string
  plant_address: string
  plant_lat: string | number
  plant_lng: string | number
}

export async function findUnitByCode(code: string): Promise<CertificateRow | null> {
  const rows = await query<CertificateRow[]>(
    `SELECT u.batch_id, u.code, u.pi_silicon_serial, u.utm_timestamp, u.gps_lat, u.gps_lng, u.gps_source,
            u.geo_accuracy_m, u.network_ip, u.unit_status, u.status_reason, u.source,
            b.batch_number, b.planned_quantity, b.manufacture_date, b.expiration_date,
            b.operator_name, b.operator_dni, b.product_photo_url,
            b.batch_status, b.status_reason AS batch_status_reason,
            l.product_name, l.product_sku, l.product_description, l.product_components, l.production_location,
            c.trade_name, c.legal_name, c.cuit, c.plant_address, c.plant_lat, c.plant_lng
     FROM qr_units u
     INNER JOIN production_batches b ON b.id = u.batch_id
     INNER JOIN production_lines l ON l.id = b.line_id
     INNER JOIN companies c ON c.id = b.company_id
     WHERE u.code = ?
     LIMIT 1`,
    [code],
  )
  return rows.length > 0 ? rows[0] : null
}

export async function verifyCode(rawCode: string): Promise<VerifyResult> {
  const code = String(rawCode || '').trim()
  const checkedAt = new Date().toISOString()

  if (!isValidUnitCodeFormat(code)) {
    return {
      status: 'YELLOW',
      code,
      checkedAt,
      title: 'CÃ"DIGO INVÃLIDO',
      message: 'El contenido leÃ­do no corresponde a un identificador CHECKCODE vÃ¡lido.',
      reasons: ['El cÃ³digo escaneado no tiene el formato de un identificador CHECKCODE (Base62 + HMAC-SHA256).'],
      checks: [],
      found: false,
      certificate: null,
    }
  }

  const row = await findUnitByCode(code)
  if (!row) {
    return {
      status: 'YELLOW',
      code,
      checkedAt,
      title: 'CÃ"DIGO NO REGISTRADO',
      message:
        'Este cÃ³digo no figura en la base de datos de CHECKCODE. El producto no fue emitido por una empresa que opere con nuestro sistema o el cÃ³digo es apÃ³crifo.',
      reasons: ['CÃ³digo inexistente en TiDB Cloud: no hay una unidad emitida con este identificador.'],
      checks: [],
      found: false,
      certificate: null,
    }
  }

  const secret = await getCodeSecret()
  const batchId = Number(row.batch_id)
  const macOk = verifyUnitCodeMac(code, batchId, secret)

  const today = new Date().toISOString().slice(0, 10)
  const expired = today > String(row.expiration_date)

  const unitLat = toNumberOrNull(row.gps_lat)
  const unitLng = toNumberOrNull(row.gps_lng)
  const plantLat = toNumberOrNull(row.plant_lat)
  const plantLng = toNumberOrNull(row.plant_lng)
  let distanceMeters: number | null = null
  if (unitLat !== null && unitLng !== null && plantLat !== null && plantLng !== null) {
    distanceMeters = haversineMeters(unitLat, unitLng, plantLat, plantLng)
  }
  const outsideGeofence = distanceMeters !== null && distanceMeters > GEOFENCE_RADIUS_M

  const unitStatus = String(row.unit_status) as TrafficLight
  const batchStatus = String(row.batch_status) as TrafficLight

  const redReasons: string[] = []
  if (unitStatus === 'RED') {
    redReasons.push(
      `Unidad desactivada por el fabricante: ${row.status_reason || 'apagado, robo, adulteraciÃ³n o denuncia'}.`,
    )
  }
  if (batchStatus === 'RED') {
    redReasons.push(
      `Lote ${row.batch_number} desactivado por el fabricante: ${row.batch_status_reason || 'apagado, robo, adulteraciÃ³n o denuncia'}.`,
    )
  }
  if (expired) {
    redReasons.push(
      `Producto vencido el ${fmtIsoDate(String(row.expiration_date))} (fecha de elaboraciÃ³n ${fmtIsoDate(String(row.manufacture_date))}).`,
    )
  }
  if (outsideGeofence && distanceMeters !== null) {
    redReasons.push(
      `CÃ³digo emitido a ${Math.round(distanceMeters)} m de las coordenadas autorizadas de la planta (geocerca mÃ¡xima ${GEOFENCE_RADIUS_M} m).`,
    )
  }
  if (!macOk) {
    redReasons.push('Firma de integridad HMAC-SHA256 invÃ¡lida: el cÃ³digo fue adulterado o generado fuera de CHECKCODE.')
  }

  const yellowReasons: string[] = []
  if (unitStatus === 'YELLOW') {
    yellowReasons.push(`Unidad en observaciÃ³n preventiva: ${row.status_reason || 'revisiÃ³n administrativa del fabricante'}.`)
  }
  if (batchStatus === 'YELLOW') {
    yellowReasons.push(
      `Lote ${row.batch_number} en observaciÃ³n preventiva: ${row.batch_status_reason || 'revisiÃ³n administrativa del fabricante'}.`,
    )
  }

  const checks: VerifyCheck[] = [
    { label: 'Firma criptogrÃ¡fica HMAC-SHA256 verificada', ok: macOk },
    { label: 'Estado administrativo encendido (unidad y lote)', ok: unitStatus === 'GREEN' && batchStatus === 'GREEN' },
    { label: 'Dentro de la fecha de vencimiento declarada', ok: !expired },
    {
      label:
        distanceMeters === null
          ? 'Geocerca sin coordenadas registradas (no verificable)'
          : `EmisiÃ³n dentro de la geocerca autorizada (${Math.round(distanceMeters)} m de la planta)`,
      ok: !outsideGeofence,
    },
  ]

  const certificate: CertificateData = {
    productName: String(row.product_name),
    productSku: String(row.product_sku),
    productDescription: String(row.product_description),
    components: parseComponents(row.product_components),
    photoUrl: row.product_photo_url ? String(row.product_photo_url) : null,
    tradeName: String(row.trade_name),
    legalName: String(row.legal_name),
    cuit: String(row.cuit),
    plantLocation: String(row.production_location),
    plantAddress: String(row.plant_address),
    batchNumber: String(row.batch_number),
    manufactureDate: String(row.manufacture_date),
    expirationDate: String(row.expiration_date),
    operatorName: String(row.operator_name),
    operatorDni: String(row.operator_dni),
    piSiliconSerial: String(row.pi_silicon_serial),
    utmTimestamp: String(row.utm_timestamp),
    gpsLat: unitLat,
    gpsLng: unitLng,
    gpsSource: row.gps_source === 'DEVICE' ? 'DEVICE' : 'PLANT',
    geoAccuracyM: toNumberOrNull(row.geo_accuracy_m),
    networkIp: row.network_ip ? String(row.network_ip) : null,
    source: row.source === 'EDGE' ? 'EDGE' : 'WEB',
    hardwarePending: String(row.pi_silicon_serial) === 'PENDING-HW-WEB-MODE',
  }

  if (redReasons.length > 0) {
    return {
      status: 'RED',
      code,
      checkedAt,
      title: 'ALERTA CRÃTICA',
      message: 'No consuma este producto sin verificar. El cÃ³digo presenta una anomalÃ­a crÃ­tica.',
      reasons: redReasons,
      checks,
      found: true,
      certificate,
    }
  }

  if (yellowReasons.length > 0) {
    return {
      status: 'YELLOW',
      code,
      checkedAt,
      title: 'EN OBSERVACIÃ"N',
      message: 'El fabricante mantiene este producto en revisiÃ³n preventiva. No es una alerta de falsificaciÃ³n.',
      reasons: yellowReasons,
      checks,
      found: true,
      certificate,
    }
  }

  return {
    status: 'GREEN',
    code,
    checkedAt,
    title: 'PRODUCTO AUTÃNTICO',
    message:
      'Certificado CHECKCODE vÃ¡lido. El producto fue fabricado y registrado por su fabricante dentro de la vigencia y la geocerca autorizadas.',
    reasons: [],
    checks,
    found: true,
    certificate,
  }
}
