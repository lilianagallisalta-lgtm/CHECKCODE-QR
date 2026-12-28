import type { RowDataPacket } from 'mysql2/promise'
import { type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, noStoreJson, readJsonBody } from '@/lib/api'
import { requireAuth } from '@/lib/auth'
import { hashSecret, hashToken, verifySecret } from '@/lib/crypto'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { deleteConfigValue } from '@/lib/init-db'
import { passwordPolicyError, requireString } from '@/lib/validation'

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const auth = await requireAuth(request)
    const body = await readJsonBody(request)

    const newPassword = requireString(body.newPassword, 'Nueva contraseña', { min: 8, max: 128 })
    const confirmPassword = requireString(body.confirmPassword, 'Confirmación de contraseña', { min: 8, max: 128 })
    if (newPassword !== confirmPassword) throw new ApiError(400, 'Las contraseñas no coinciden.')

    const policyError = passwordPolicyError(newPassword)
    if (policyError) throw new ApiError(400, policyError)

    const rows = await query<RowDataPacket[]>(
      'SELECT id, m1_completed_at, must_change_password, temp_code_hash, password_hash FROM users WHERE id = ? LIMIT 1',
      [auth.user.id],
    )
    const user = rows[0]
    if (!user) throw new ApiError(401, 'Sesión no válida.')
    if (!user.m1_completed_at) throw new ApiError(403, 'Primero debe completar el Módulo 1 (identidad personal).')
    if (Number(user.must_change_password) !== 1) {
      throw new ApiError(409, 'La contraseña personal ya fue definida para este usuario.')
    }
    if (verifySecret(newPassword, user.temp_code_hash)) {
      throw new ApiError(400, 'La nueva contraseña no puede ser igual al código provisorio.')
    }

    await query(
      'UPDATE users SET password_hash = ?, temp_code_hash = NULL, must_change_password = 0 WHERE id = ?',
      [hashSecret(newPassword), auth.user.id],
    )
    const tokenHash = hashToken(auth.token)
    await query('UPDATE sessions SET stage = ? WHERE token_hash = ?', ['FULL', tokenHash])
    await query('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [auth.user.id, tokenHash])
    await deleteConfigValue('initial_temp_code')

    const companyRows = await query<RowDataPacket[]>('SELECT company_id FROM users WHERE id = ? LIMIT 1', [auth.user.id])
    const redirect = companyRows[0]?.company_id ? '/dashboard' : '/onboarding/empresa'
    return noStoreJson({ ok: true, redirect })
  } catch (error) {
    return errorResponse(error)
  }
}
