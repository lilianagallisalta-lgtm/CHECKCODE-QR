import type { RowDataPacket } from 'mysql2/promise'
import { NextResponse, type NextRequest } from 'next/server'
import {
  ApiError,
  assertSameOrigin,
  errorResponse,
  getClientIp,
  readJsonBody,
} from '@/lib/api'
import { attachSessionCookie, createSession } from '@/lib/auth'
import { verifySecret } from '@/lib/crypto'
import { query } from '@/lib/db'
import { ensureSystemReady } from '@/lib/init-db'
import { clearFailures, isRateLimited, recordFailure } from '@/lib/rate-limit'
import { requireString, sanitizeUsername } from '@/lib/validation'

type UserRow = RowDataPacket & {
  id: number
  username: string
  password_hash: string | null
  temp_code_hash: string | null
  must_change_password: number
  m1_completed_at: string | null
  company_id: number | null
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const body = await readJsonBody(request)
    const username = sanitizeUsername(body.username)
    const code = requireString(body.code, 'CÃ³digo provisorio', { min: 4, max: 128 })

    await ensureSystemReady()

    const throttleKey = `${getClientIp(request)}:${username}`
    if (isRateLimited(throttleKey)) {
      throw new ApiError(429, 'Demasiados intentos fallidos. Espere unos minutos antes de reintentar.')
    }

    const rows = await query<UserRow[]>(
      'SELECT id, username, password_hash, temp_code_hash, must_change_password, m1_completed_at, company_id FROM users WHERE username = ? LIMIT 1',
      [username],
    )
    const user = rows[0]

    let valid = false
    if (user) {
      valid =
        Number(user.must_change_password) === 1
          ? verifySecret(code, user.temp_code_hash)
          : verifySecret(code, user.password_hash)
    }

    if (!user || !valid) {
      recordFailure(throttleKey)
      throw new ApiError(401, 'Usuario o cÃ³digo incorrectos.')
    }

    clearFailures(throttleKey)
    const mustChange = Number(user.must_change_password) === 1
    const token = await createSession(user.id, mustChange ? 'TEMP' : 'FULL', request)

    let redirect: string
    if (!user.m1_completed_at) redirect = '/onboarding'
    else if (mustChange) redirect = '/change-password'
    else if (user.company_id) redirect = '/dashboard'
    else redirect = '/onboarding/empresa'

    const response = NextResponse.json({ ok: true, redirect })
    response.headers.set('Cache-Control', 'no-store')
    attachSessionCookie(response, request, token)
    return response
  } catch (error) {
    return errorResponse(error)
  }
}
