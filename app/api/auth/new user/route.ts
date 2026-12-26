import crypto from 'crypto'
import type { RowDataPacket } from 'mysql2/promise'
import { NextResponse, type NextRequest } from 'next/server'
import { ApiError, assertSameOrigin, errorResponse, readJsonBody } from '@/lib/api'
import { hashSecret } from '@/lib/crypto'
import { query } from '@/lib/db'
import { ensureSystemReady } from '@/lib/init-db'
import { sanitizeUsername } from '@/lib/validation'

function generateTempCode(): string {
  const part1 = crypto.randomBytes(2).toString('hex').toUpperCase()
  const part2 = crypto.randomBytes(2).toString('hex').toUpperCase()
  return `CC-${part1}-${part2}`
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const body = await readJsonBody(request)
    await ensureSystemReady()

    // Si el usuario escribió un nombre deseado lo usamos; si no, generamos uno único automático
    const rawUser = typeof body.username === 'string' && body.username.trim().length > 0
      ? body.username.trim()
      : `operador_${crypto.randomBytes(2).toString('hex')}`

    const username = sanitizeUsername(rawUser)

    // Verificar si el usuario ya existe en TiDB Cloud
    const existing = await query<RowDataPacket[]>(
      'SELECT id FROM users WHERE username = ? LIMIT 1',
      [username],
    )

    if (existing.length > 0) {
      throw new ApiError(409, `El usuario "${username}" ya existe. Ingrese su clave o elija otro nombre de usuario nuevo.`)
    }

    const tempCode = generateTempCode()
    const tempCodeHash = hashSecret(tempCode)

    await query(
      `INSERT INTO users (username, temp_code_hash, must_change_password)
       VALUES (?, ?, 1)`,
      [username, tempCodeHash],
    )

    return NextResponse.json({
      ok: true,
      username,
      tempCode,
    })
  } catch (error) {
    return errorResponse(error)
  }
}
