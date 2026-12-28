import { randomBytes } from 'node:crypto'
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'
import { generateTempCode, hashSecret } from './crypto'
import { getBootstrapPool, getDbConfig, getPool, query } from './db'

const TABLES_SQL = [
  `CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL,
    password_hash VARCHAR(255) NULL,
    temp_code_hash VARCHAR(255) NULL,
    must_change_password TINYINT(1) NOT NULL DEFAULT 1,
    full_name VARCHAR(150) NULL,
    dni VARCHAR(20) NULL,
    address TEXT NULL,
    personal_email VARCHAR(150) NULL,
    personal_phone VARCHAR(30) NULL,
    company_role VARCHAR(100) NULL,
    dni_front_url TEXT NULL,
    dni_back_url TEXT NULL,
    selfie_live_url TEXT NULL,
    designation_doc_url TEXT NULL,
    m1_completed_at DATETIME(3) NULL,
    company_id BIGINT UNSIGNED NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_username (username)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS companies (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    owner_user_id BIGINT UNSIGNED NOT NULL,
    trade_name VARCHAR(150) NOT NULL,
    legal_name VARCHAR(150) NOT NULL,
    cuit VARCHAR(15) NOT NULL,
    fiscal_address TEXT NOT NULL,
    plant_address TEXT NOT NULL,
    plant_lat DECIMAL(10,7) NOT NULL,
    plant_lng DECIMAL(10,7) NOT NULL,
    corporate_email VARCHAR(150) NOT NULL,
    corporate_phone VARCHAR(30) NOT NULL,
    responsible_name VARCHAR(150) NOT NULL,
    responsible_dni VARCHAR(20) NOT NULL,
    responsible_dni_front_url TEXT NOT NULL,
    responsible_dni_back_url TEXT NOT NULL,
    responsible_selfie_url TEXT NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_companies_owner (owner_user_id),
    KEY idx_companies_cuit (cuit)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS production_lines (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    company_id BIGINT UNSIGNED NOT NULL,
    machine_code VARCHAR(80) NOT NULL,
    machine_description TEXT NOT NULL,
    production_location TEXT NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    product_sku VARCHAR(80) NOT NULL,
    product_description TEXT NOT NULL,
    product_components JSON NOT NULL,
    authorized_pi_serial VARCHAR(64) NULL,
    edge_key CHAR(64) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uq_lines_company_sku (company_id, product_sku),
    KEY idx_lines_pi_serial (authorized_pi_serial)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS production_batches (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    company_id BIGINT UNSIGNED NOT NULL,
    line_id BIGINT UNSIGNED NOT NULL,
    batch_number VARCHAR(80) NOT NULL,
    planned_quantity INT UNSIGNED NOT NULL,
    operator_name VARCHAR(150) NOT NULL,
    operator_dni VARCHAR(20) NOT NULL,
    manufacture_date DATE NOT NULL,
    expiration_date DATE NOT NULL,
    product_photo_url TEXT NOT NULL,
    product_photo_media_id CHAR(36) NULL,
    batch_status ENUM('GREEN','YELLOW','RED') NOT NULL DEFAULT 'GREEN',
    status_reason VARCHAR(255) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uq_batches_line_number (line_id, batch_number),
    KEY idx_batches_company (company_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS media (
    id CHAR(36) NOT NULL,
    user_id BIGINT UNSIGNED NULL,
    company_id BIGINT UNSIGNED NULL,
    kind VARCHAR(32) NOT NULL,
    is_public TINYINT(1) NOT NULL DEFAULT 0,
    mime VARCHAR(64) NOT NULL,
    byte_size INT UNSIGNED NOT NULL,
    sha256 CHAR(64) NOT NULL,
    data LONGBLOB NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_media_user (user_id),
    KEY idx_media_company (company_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash CHAR(64) NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    stage ENUM('TEMP','FULL') NOT NULL DEFAULT 'TEMP',
    ip VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    expires_at DATETIME(3) NOT NULL,
    PRIMARY KEY (token_hash),
    KEY idx_sessions_user (user_id),
    KEY idx_sessions_expires (expires_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS system_config (
    k VARCHAR(64) NOT NULL,
    v TEXT NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (k)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
]

const QR_UNITS_COLUMNS = `
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    batch_id BIGINT UNSIGNED NOT NULL,
    code VARCHAR(16) NOT NULL,
    pi_silicon_serial VARCHAR(64) NOT NULL,
    utm_timestamp DATETIME(3) NOT NULL,
    gps_lat DECIMAL(10,7) NULL,
    gps_lng DECIMAL(10,7) NULL,
    gps_source ENUM('DEVICE','PLANT') NOT NULL DEFAULT 'PLANT',
    geo_accuracy_m DECIMAL(10,2) NULL,
    network_ip VARCHAR(45) NULL,
    unit_status ENUM('GREEN','YELLOW','RED') NOT NULL DEFAULT 'GREEN',
    status_reason VARCHAR(255) NULL,
    source ENUM('WEB','EDGE') NOT NULL DEFAULT 'WEB',
    created_month DATE NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id, created_month),
    UNIQUE KEY uq_units_code (code, created_month),
    KEY idx_units_batch (batch_id, id)`

const QR_UNITS_PARTITIONED_SQL = `CREATE TABLE IF NOT EXISTS qr_units (${QR_UNITS_COLUMNS}) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci PARTITION BY RANGE COLUMNS (created_month) (${buildPartitionClauses()})`

const QR_UNITS_PLAIN_SQL = `CREATE TABLE IF NOT EXISTS qr_units (${QR_UNITS_COLUMNS}) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`

function isoMonth(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-01`
}

function monthStart(year: number, monthIndex: number): Date {
  return new Date(Date.UTC(year, monthIndex, 1))
}

function buildPartitionClauses(): string {
  const now = new Date()
  const start = monthStart(now.getUTCFullYear(), now.getUTCMonth())
  const partitions: string[] = []
  for (let i = 0; i <= 24; i++) {
    const from = monthStart(start.getUTCFullYear(), start.getUTCMonth() + i)
    const to = monthStart(start.getUTCFullYear(), start.getUTCMonth() + i + 1)
    partitions.push(
      `PARTITION p${isoMonth(from).replace(/-/g, '').slice(0, 6)} VALUES LESS THAN ('${isoMonth(to)}')`,
    )
  }
  partitions.push('PARTITION pmax VALUES LESS THAN (MAXVALUE)')
  return partitions.join(', ')
}

let initPromise: Promise<void> | null = null
let cachedSecret: string | null = null

async function ensureDatabase(): Promise<void> {
  const { database } = getDbConfig()
  const connection = await getBootstrapPool().getConnection()
  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    )
  } finally {
    connection.release()
  }
}

async function ensureQrUnitTelemetryColumns(): Promise<void> {
  const { database } = getDbConfig()
  const rows = await query<RowDataPacket[]>(
    `SELECT COLUMN_NAME AS column_name FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'qr_units'`,
    [database],
  )
  const columns = new Set(rows.map((row) => String(row.column_name).toLowerCase()))
  if (!columns.has('gps_source')) {
    await query(
      "ALTER TABLE qr_units ADD COLUMN gps_source ENUM('DEVICE','PLANT') NOT NULL DEFAULT 'PLANT' AFTER network_ip",
    )
  }
  if (!columns.has('geo_accuracy_m')) {
    await query('ALTER TABLE qr_units ADD COLUMN geo_accuracy_m DECIMAL(10,2) NULL AFTER gps_source')
  }
}

async function ensureTables(): Promise<void> {
  const pool = getPool()
  for (const statement of TABLES_SQL) {
    await pool.query(statement)
  }
  try {
    await pool.query(QR_UNITS_PARTITIONED_SQL)
  } catch (error) {
    console.log('[v0] qr_units particionada no soportada, usando tabla estÃ¡ndar:', (error as Error).message)
    await pool.query(QR_UNITS_PLAIN_SQL)
  }
  await ensureQrUnitTelemetryColumns()
}

export async function getCodeSecret(): Promise<string> {
  if (cachedSecret) return cachedSecret
  const rows = await query<RowDataPacket[]>('SELECT v FROM system_config WHERE k = ? LIMIT 1', ['code_hmac_secret'])
  if (rows.length > 0) {
    cachedSecret = String(rows[0].v)
    return cachedSecret
  }
  const secret = randomBytes(32).toString('hex')
  await query<ResultSetHeader>('INSERT IGNORE INTO system_config (k, v) VALUES (?, ?)', ['code_hmac_secret', secret])
  const stored = await query<RowDataPacket[]>('SELECT v FROM system_config WHERE k = ? LIMIT 1', ['code_hmac_secret'])
  cachedSecret = String(stored[0].v)
  return cachedSecret
}

async function ensureAdmin(): Promise<void> {
  const countRows = await query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM users')
  if (Number(countRows[0]?.total ?? 0) > 0) return

  const tempCode = generateTempCode()
  try {
    const result = await query<ResultSetHeader>(
      'INSERT INTO users (username, temp_code_hash, must_change_password) VALUES (?, ?, 1)',
      ['admin', hashSecret(tempCode)],
    )
    if (result.affectedRows > 0) {
      await ensureConfigValue('initial_temp_code', tempCode)
    }
  } catch (error) {
    if ((error as { code?: string }).code !== 'ER_DUP_ENTRY') throw error
  }
}

async function ensureConfigValue(key: string, value: string): Promise<void> {
  await query<ResultSetHeader>(
    'INSERT INTO system_config (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)',
    [key, value],
  )
}

export async function deleteConfigValue(key: string): Promise<void> {
  await query<ResultSetHeader>('DELETE FROM system_config WHERE k = ?', [key])
}

export async function ensureSystemReady(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await ensureDatabase()
      await ensureTables()
      await ensureAdmin()
      await getCodeSecret()
    })().catch((error) => {
      initPromise = null
      throw error
    })
  }
  return initPromise
}

export async function getInitialAdminCredentials(): Promise<{ username: string; tempCode: string } | null> {
  const config = await query<RowDataPacket[]>('SELECT v FROM system_config WHERE k = ? LIMIT 1', ['initial_temp_code'])
  if (config.length === 0) return null
  const users = await query<RowDataPacket[]>(
    'SELECT username FROM users WHERE username = ? AND temp_code_hash IS NOT NULL AND must_change_password = 1 LIMIT 1',
    ['admin'],
  )
  if (users.length === 0) return null
  return { username: String(users[0].username), tempCode: String(config[0].v) }
}
