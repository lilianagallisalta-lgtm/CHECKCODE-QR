import type { RowDataPacket } from 'mysql2/promise'
import { query } from './db'
import type { TrafficLight } from './status'

export type M1Profile = {
  username: string
  fullName: string
  dni: string
  address: string
  personalEmail: string
  personalPhone: string
  companyRole: string
  dniFrontUrl: string | null
  dniBackUrl: string | null
  selfieLiveUrl: string | null
  designationDocUrl: string | null
  m1Completed: boolean
}

export type CompanyProfile = {
  id: number
  tradeName: string
  legalName: string
  cuit: string
  fiscalAddress: string
  plantAddress: string
  plantLat: number
  plantLng: number
  corporateEmail: string
  corporatePhone: string
  responsibleName: string
  responsibleDni: string
  responsibleDniFrontUrl: string
  responsibleDniBackUrl: string
  responsibleSelfieUrl: string
}

export type ProductionLine = {
  id: number
  machineCode: string
  machineDescription: string
  productionLocation: string
  productName: string
  productSku: string
  productDescription: string
  productComponents: string[]
  authorizedPiSerial: string | null
  edgeKey: string
  createdAt: string
  batchCount: number
}

export type UnitRecord = {
  id: number
  batchId: number
  code: string
  piSiliconSerial: string
  utmTimestamp: string
  gpsLat: number | null
  gpsLng: number | null
  networkIp: string | null
  unitStatus: TrafficLight
  statusReason: string | null
  source: 'WEB' | 'EDGE'
}

export type BatchRecord = {
  id: number
  lineId: number
  productName: string
  productSku: string
  batchNumber: string
  plannedQuantity: number
  emittedCount: number
  operatorName: string
  operatorDni: string
  manufactureDate: string
  expirationDate: string
  productPhotoUrl: string
  batchStatus: TrafficLight
  statusReason: string | null
  createdAt: string
  units: UnitRecord[]
}

export type DashboardData = {
  profile: M1Profile
  company: CompanyProfile | null
  lines: ProductionLine[]
  batches: BatchRecord[]
}

export function parseComponents(value: unknown): string[] {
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

export async function getM1Profile(userId: number): Promise<M1Profile> {
  const rows = await query<RowDataPacket[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [userId])
  const row = rows[0]
  if (!row) throw new Error('Usuario inexistente')
  return {
    username: String(row.username),
    fullName: row.full_name ? String(row.full_name) : '',
    dni: row.dni ? String(row.dni) : '',
    address: row.address ? String(row.address) : '',
    personalEmail: row.personal_email ? String(row.personal_email) : '',
    personalPhone: row.personal_phone ? String(row.personal_phone) : '',
    companyRole: row.company_role ? String(row.company_role) : '',
    dniFrontUrl: row.dni_front_url ? String(row.dni_front_url) : null,
    dniBackUrl: row.dni_back_url ? String(row.dni_back_url) : null,
    selfieLiveUrl: row.selfie_live_url ? String(row.selfie_live_url) : null,
    designationDocUrl: row.designation_doc_url ? String(row.designation_doc_url) : null,
    m1Completed: Boolean(row.m1_completed_at),
  }
}

export async function getCompanyForUser(userId: number): Promise<CompanyProfile | null> {
  const rows = await query<RowDataPacket[]>(
    `SELECT c.* FROM companies c
     INNER JOIN users u ON u.company_id = c.id
     WHERE u.id = ? LIMIT 1`,
    [userId],
  )
  if (rows.length === 0) return null
  const row = rows[0]
  return {
    id: Number(row.id),
    tradeName: String(row.trade_name),
    legalName: String(row.legal_name),
    cuit: String(row.cuit),
    fiscalAddress: String(row.fiscal_address),
    plantAddress: String(row.plant_address),
    plantLat: Number(row.plant_lat),
    plantLng: Number(row.plant_lng),
    corporateEmail: String(row.corporate_email),
    corporatePhone: String(row.corporate_phone),
    responsibleName: String(row.responsible_name),
    responsibleDni: String(row.responsible_dni),
    responsibleDniFrontUrl: String(row.responsible_dni_front_url),
    responsibleDniBackUrl: String(row.responsible_dni_back_url),
    responsibleSelfieUrl: String(row.responsible_selfie_url),
  }
}

export async function getLines(companyId: number): Promise<ProductionLine[]> {
  const rows = await query<RowDataPacket[]>(
    `SELECT l.*, (SELECT COUNT(*) FROM production_batches b WHERE b.line_id = l.id) AS batch_count
     FROM production_lines l
     WHERE l.company_id = ?
     ORDER BY l.id DESC`,
    [companyId],
  )
  return rows.map((row) => ({
    id: Number(row.id),
    machineCode: String(row.machine_code),
    machineDescription: String(row.machine_description),
    productionLocation: String(row.production_location),
    productName: String(row.product_name),
    productSku: String(row.product_sku),
    productDescription: String(row.product_description),
    productComponents: parseComponents(row.product_components),
    authorizedPiSerial: row.authorized_pi_serial ? String(row.authorized_pi_serial) : null,
    edgeKey: String(row.edge_key),
    createdAt: String(row.created_at),
    batchCount: Number(row.batch_count),
  }))
}

export async function getBatches(companyId: number): Promise<BatchRecord[]> {
  const batchRows = await query<RowDataPacket[]>(
    `SELECT b.*, l.product_name, l.product_sku,
            (SELECT COUNT(*) FROM qr_units u WHERE u.batch_id = b.id) AS emitted_count
     FROM production_batches b
     INNER JOIN production_lines l ON l.id = b.line_id
     WHERE b.company_id = ?
     ORDER BY b.id DESC`,
    [companyId],
  )

  const unitRows = await query<RowDataPacket[]>(
    `SELECT t.id, t.batch_id, t.code, t.pi_silicon_serial, t.utm_timestamp, t.gps_lat, t.gps_lng,
            t.network_ip, t.unit_status, t.status_reason, t.source
     FROM (
       SELECT u.id, u.batch_id, u.code, u.pi_silicon_serial, u.utm_timestamp, u.gps_lat, u.gps_lng,
              u.network_ip, u.unit_status, u.status_reason, u.source,
              ROW_NUMBER() OVER (PARTITION BY u.batch_id ORDER BY u.id DESC) AS rn
       FROM qr_units u
       INNER JOIN production_batches b ON b.id = u.batch_id
       WHERE b.company_id = ?
     ) t
     WHERE t.rn <= 50
     ORDER BY t.batch_id DESC, t.id DESC`,
    [companyId],
  )

  const unitsByBatch = new Map<number, UnitRecord[]>()
  for (const row of unitRows) {
    const batchId = Number(row.batch_id)
    const list = unitsByBatch.get(batchId) ?? []
    list.push({
      id: Number(row.id),
      batchId,
      code: String(row.code),
      piSiliconSerial: String(row.pi_silicon_serial),
      utmTimestamp: String(row.utm_timestamp),
      gpsLat: row.gps_lat === null ? null : Number(row.gps_lat),
      gpsLng: row.gps_lng === null ? null : Number(row.gps_lng),
      networkIp: row.network_ip ? String(row.network_ip) : null,
      unitStatus: String(row.unit_status) as TrafficLight,
      statusReason: row.status_reason ? String(row.status_reason) : null,
      source: row.source === 'EDGE' ? 'EDGE' : 'WEB',
    })
    unitsByBatch.set(batchId, list)
  }

  return batchRows.map((row) => ({
    id: Number(row.id),
    lineId: Number(row.line_id),
    productName: String(row.product_name),
    productSku: String(row.product_sku),
    batchNumber: String(row.batch_number),
    plannedQuantity: Number(row.planned_quantity),
    emittedCount: Number(row.emitted_count),
    operatorName: String(row.operator_name),
    operatorDni: String(row.operator_dni),
    manufactureDate: String(row.manufacture_date),
    expirationDate: String(row.expiration_date),
    productPhotoUrl: String(row.product_photo_url),
    batchStatus: String(row.batch_status) as TrafficLight,
    statusReason: row.status_reason ? String(row.status_reason) : null,
    createdAt: String(row.created_at),
    units: unitsByBatch.get(Number(row.id)) ?? [],
  }))
}

export async function getDashboardData(userId: number): Promise<DashboardData> {
  const profile = await getM1Profile(userId)
  const company = await getCompanyForUser(userId)
  if (!company) {
    return { profile, company: null, lines: [], batches: [] }
  }
  const [lines, batches] = await Promise.all([getLines(company.id), getBatches(company.id)])
  return { profile, company, lines, batches }
}
