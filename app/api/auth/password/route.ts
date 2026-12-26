import type { RowDataPacket } from 'mysql2/promise'
import { type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, getClientIp, noStoreJson, readJsonBody } from '@/lib/api'
import { requireFullAuth } from '@/lib/auth'
import { hashSecret, hashToken, verifySecret } from '@/lib/crypto'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { clearFailures, isRateLimited, recordFailure } from '@/lib/rate-limit'
import { passwordPolicyError, requireString } from '@/lib/validation'

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const auth = await requireFullAuth(request)
    const body = await readJsonBody(request)

    const throttleKey = `password:${getClientIp(request)}:${auth.user.id}`
    if (isRateLimited(throttleKey)) {
      throw new ApiError(429, 'Demasiados intentos fallidos. Espere unos minutos antes de reintentar.')
    }

    const currentPassword = requireString(body.currentPassword, 'Contraseña actual', { min: 8, max: 128 })
    const newPassword = requireString(body.newPassword, 'Nueva contraseña', { min: 8, max: 128 })
    const confirmPassword = requireString(body.confirmPassword, 'Confirmación de contraseña', { min: 8, max: 128 })

    const rows = await query<RowDataPacket[]>('SELECT id, password_hash FROM users WHERE id = ? LIMIT 1', [auth.user.id])
    const user = rows[0]
    if (!user) throw new ApiError(401, 'Sesión no válida.')

    if (!verifySecret(currentPassword, user.password_hash)) {
      recordFailure(throttleKey)
      throw new ApiError(400, 'La contraseña actual no es correcta.')
    }

    if (newPassword !== confirmPassword) throw new ApiError(400, 'Las contraseñas no coinciden.')
    if (newPassword === currentPassword) {
      throw new ApiError(400, 'La nueva contraseña debe ser distinta de la actual.')
    }
    const policyError = passwordPolicyError(newPassword)
    if (policyError) throw new ApiError(400, policyError)

    await query('UPDATE users SET password_hash = ? WHERE id = ?', [hashSecret(newPassword), auth.user.id])
    // Solo la sesión actual sigue activa; el resto se revoca ante un cambio de credencial.
    await query('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [auth.user.id, hashToken(auth.token)])
    clearFailures(throttleKey)

    return noStoreJson({ ok: true })
  } catch (error) {
    return errorResponse(error)
  }
}
