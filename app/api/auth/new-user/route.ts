import crypto from 'crypto'
import type { RowDataPacket } from 'mysql2/promise'
import { NextResponse, type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, readJsonBody } from '@/lib/api'
import { hashSecret } from '@/lib/crypto'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { ensureSystemReady } from '@/lib/init-db'
import { sanitizeUsername } from '@/lib/validation'

function generateTempCode(): string {
  const part1 = crypto.randomBytes(2).toString('hex').toUpperCase()
  const part2 = crypto.randomBytes(2).toString('hex').toUpperCase()
  return 'CC-' + part1 + '-' + part2
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    let body: Record<string, unknown> = {}
    try {
      body = await readJsonBody(request)
    } catch {
      body = {}
    }

    await ensureSystemReady()

    const rawUser =
      typeof body.username === 'string' && body.username.trim().length > 0
        ? body.username.trim().toLowerCase().replace(/\s+/g, '_')
        : 'operador_' + crypto.randomBytes(2).toString('hex')

    const username = sanitizeUsername(rawUser)

    const existing = await query<RowDataPacket[]>(
      'SELECT id FROM users WHERE username = ? LIMIT 1',
      [username],
    )

    if (existing.length > 0) {
      throw new ApiError( 409,
        'El usuario "' + username + '" ya existe. Ingrese su clave o escriba otro nombre de usuario nuevo.',
      )
    }

    const tempCode = generateTempCode()
    const tempCodeHash = hashSecret(tempCode)

    await query(
      'INSERT INTO users (username, temp_code_hash, must_change_password) VALUES (?, ?, 1)',
      [username, tempCodeHash],
    )

    const response = NextResponse.json({
      ok: true,
      username,
      tempCode,
    })
    response.headers.set('Cache-Control', 'no-store')
    return response
  } catch (error) {
    return errorResponse(error)
  }
}
