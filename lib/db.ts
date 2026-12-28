import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise'

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1'])

export type DbConfig = {
  host: string
  port: number
  user: string
  password: string
  database: string
  local: boolean
  ssl?: { minVersion: 'TLSv1.2'; rejectUnauthorized: boolean }
}

export function getDbConfig(): DbConfig {
  const host = (process.env.TIDB_HOST || 'tidbcloud.com').trim()
  const rawPort = Number(process.env.TIDB_PORT || 4000)
  const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort < 65536 ? rawPort : 4000
  const user = (process.env.TIDB_USER || '9gVcvC9rsZkT1zs.root').trim()
  const password = process.env.TIDB_PASSWORD || ''
  const database = (process.env.TIDB_DATABASE || 'checkcode_db').trim()

  if (!/^[A-Za-z0-9_]{1,64}$/.test(database)) {
    throw new Error('TIDB_DATABASE contiene caracteres no permitidos.')
  }

  const local = LOOPBACK_HOSTS.has(host)
  // TLS es obligatorio contra TiDB Cloud. Solo se relaja contra un MySQL local de pruebas.
  const disableLocalTls = local && process.env.TIDB_SSL === 'disable'

  return {
    host,
    port,
    user,
    password,
    database,
    local,
    ssl: disableLocalTls ? undefined : { minVersion: 'TLSv1.2', rejectUnauthorized: true },
  }
}

let bootstrapPool: Pool | null = null
let mainPool: Pool | null = null

function basePoolOptions(config: DbConfig) {
  return {
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    ssl: config.ssl,
    waitForConnections: true,
    connectTimeout: 15000,
    enableKeepAlive: true,
    timezone: 'Z' as const,
    charset: 'utf8mb4_general_ci',
  }
}

export function getBootstrapPool(): Pool {
  const config = getDbConfig()
  if (!bootstrapPool) {
    bootstrapPool = mysql.createPool({ ...basePoolOptions(config), connectionLimit: 2 })
  }
  return bootstrapPool
}

export function getPool(): Pool {
  const config = getDbConfig()
  if (!mainPool) {
    mainPool = mysql.createPool({
      ...basePoolOptions(config),
      database: config.database,
      connectionLimit: 8,
      dateStrings: true,
      decimalNumbers: true,
    })
  }
  return mainPool
}

export async function query<T extends RowDataPacket[] | ResultSetHeader>(sql: string, params: unknown[] = []): Promise<T> {
  const [result] = await getPool().query(sql, params)
  return result as T
}

export async function withTransaction<T>(handler: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await getPool().getConnection()
  try {
    await connection.beginTransaction()
    const result = await handler(connection)
    await connection.commit()
    return result
  } catch (error) {
    try {
      await connection.rollback()
    } catch {
      // La conexiÃ³n ya pudo haber sido descartada; se propaga el error original.
    }
    throw error
  } finally {
    connection.release()
  }
}

const CONNECTIVITY_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EAI_AGAIN',
  'ECONNRESET',
  'EPIPE',
  'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR',
  'ER_DBACCESS_DENIED_ERROR',
  'ER_BAD_DB_ERROR',
  'ER_HOST_NOT_PRIVILEGED',
  'HANDSHAKE_SSL_ERROR',
  'HANDSHAKE_NO_SSL_SUPPORT',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'SELF_SIGNED_CERT_IN_CHAIN',
  'CERT_HAS_EXPIRED',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'ERR_SSL_WRONG_VERSION_NUMBER',
])

export function isDbConnectivityError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code ?? ''
  if (CONNECTIVITY_CODES.has(code)) return true
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /certificate|TLS|SSL|ECONNREFUSED|ENOTFOUND|Access denied for user|Unknown database/i.test(message)
}

export function describeDbTarget(): { host: string; port: number; database: string; passwordConfigured: boolean; tls: boolean } {
  const config = getDbConfig()
  return {
    host: config.host,
    port: config.port,
    database: config.database,
    passwordConfigured: Boolean(config.password),
    tls: Boolean(config.ssl),
  }
}
