import type { RowDataPacket } from 'mysql2/promise'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { getClientIp } from './api'
import { hashToken, randomToken } from './crypto'
import { isDbConnectivityError, query } from './db'
import { ApiError } from './errors'
import { ensureSystemReady } from './init-db'

export const SESSION_COOKIE = 'cc_session'
const SESSION_TTL_MS = 8 * 60 * 60 * 1000

export type AuthUser = {
  id: number
  username: string
  mustChangePassword: boolean
  m1Completed: boolean
  companyId: number | null
  fullName: string | null
}

export type AuthContext = { user: AuthUser; token: string }

function parseDbDate(value: string): Date {
  const normalized = value.includes('T') ? value : value.replace(' ', 'T')
  return new Date(normalized.endsWith('Z') ? normalized : `${normalized}Z`)
}

async function resolveSession(token: string): Promise<AuthContext | null> {
  const rows = await query<RowDataPacket[]>(
    `SELECT s.token_hash, s.expires_at, u.id AS user_id, u.username, u.must_change_password,
            u.m1_completed_at, u.company_id, u.full_name
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? LIMIT 1`,
    [hashToken(token)],
  )
  if (rows.length === 0) return null
  const row = rows[0]
  if (parseDbDate(String(row.expires_at)).getTime() <= Date.now()) {
    await query('DELETE FROM sessions WHERE token_hash = ?', [row.token_hash])
    return null
  }
  return {
    token,
    user: {
      id: Number(row.user_id),
      username: String(row.username),
      mustChangePassword: Number(row.must_change_password) === 1,
      m1Completed: Boolean(row.m1_completed_at),
      companyId: row.company_id === null || row.company_id === undefined ? null : Number(row.company_id),
      fullName: row.full_name ? String(row.full_name) : null,
    },
  }
}

export async function createSession(
  userId: number,
  stage: 'TEMP' | 'FULL',
  request: NextRequest,
): Promise<string> {
  const token = randomToken(32)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  await query('DELETE FROM sessions WHERE user_id = ? AND expires_at < UTC_TIMESTAMP(3)', [userId])
  await query(
    'INSERT INTO sessions (token_hash, user_id, stage, ip, user_agent, expires_at) VALUES (?, ?, ?, ?, ?, ?)',
    [
      hashToken(token),
      userId,
      stage,
      getClientIp(request),
      (request.headers.get('user-agent') || '').slice(0, 255),
      expiresAt,
    ],
  )
  return token
}

export async function destroySession(token: string): Promise<void> {
  await query('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)])
}

export function sessionCookieOptions(request: NextRequest) {
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const proto = forwardedProto || new URL(request.url).protocol.replace(':', '')
  const https = proto === 'https'
  return {
    httpOnly: true,
    secure: https,
    sameSite: https ? ('none' as const) : ('lax' as const),
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  }
}

export function attachSessionCookie(response: NextResponse, request: NextRequest, token: string): void {
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(request))
}

export function clearSessionCookie(response: NextResponse, request: NextRequest): void {
  response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(request), maxAge: 0 })
}

export async function getAuthFromRequest(request: NextRequest): Promise<AuthContext | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value
  if (!token) return null
  await ensureSystemReady()
  return resolveSession(token)
}

export async function requireAuth(request: NextRequest): Promise<AuthContext> {
  const auth = await getAuthFromRequest(request)
  if (!auth) throw new ApiError(401, 'SesiÃ³n no vÃ¡lida o expirada. Inicie sesiÃ³n nuevamente.')
  return auth
}

export async function requireFullAuth(request: NextRequest): Promise<AuthContext> {
  const auth = await requireAuth(request)
  if (!auth.user.m1Completed) {
    throw new ApiError(403, 'Debe completar el MÃ³dulo 1 (identidad personal) antes de continuar.')
  }
  if (auth.user.mustChangePassword) {
    throw new ApiError(403, 'Debe definir su contraseÃ±a personal definitiva antes de continuar.')
  }
  return auth
}

export async function requireCompanyAuth(
  request: NextRequest,
): Promise<AuthContext & { companyId: number }> {
  const auth = await requireFullAuth(request)
  if (!auth.user.companyId) {
    throw new ApiError(403, 'Debe completar el MÃ³dulo 2 (empresa e instalaciones) antes de continuar.')
  }
  return { ...auth, companyId: auth.user.companyId }
}

export async function getServerAuth(): Promise<AuthContext | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token) return null
  await ensureSystemReady()
  return resolveSession(token)
}

export async function getServerAuthSafe(): Promise<{ auth: AuthContext | null; dbError: boolean }> {
  try {
    return { auth: await getServerAuth(), dbError: false }
  } catch (error) {
    if (isDbConnectivityError(error)) {
      console.error('[v0] Sin conexiÃ³n a TiDB Cloud en render de servidor:', (error as Error).message)
      return { auth: null, dbError: true }
    }
    throw error
  }
}
