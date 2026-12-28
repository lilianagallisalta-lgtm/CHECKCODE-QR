import type { RowDataPacket } from 'mysql2/promise'
import { type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, noStoreJson, readJsonBody } from '@/lib/api'
import { requireAuth } from '@/lib/auth'
import { getM1Profile } from '@/lib/dashboard'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { saveDataUrlMedia } from '@/lib/media'
import { requireDni, requireEmail, requirePhone, requireString } from '@/lib/validation'

export const dynamic = 'force-dynamic'

function mediaIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const match = /\/api\/media\/([0-9a-f-]{36})$/i.exec(url)
  return match ? match[1] : null
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request)
    return noStoreJson({ profile: await getM1Profile(auth.user.id) })
  } catch (error) {
    return errorResponse(error)
  }
}

const SLOTS = [
  { field: 'dniFront', column: 'dni_front_url', kind: 'kyc_dni_front', label: 'DNI frente (captura en vivo)', allowPdf: false },
  { field: 'dniBack', column: 'dni_back_url', kind: 'kyc_dni_back', label: 'DNI dorso (captura en vivo)', allowPdf: false },
  { field: 'selfieLive', column: 'selfie_live_url', kind: 'kyc_selfie', label: 'Prueba de vida facial (captura en vivo)', allowPdf: false },
  { field: 'designationDoc', column: 'designation_doc_url', kind: 'kyc_designation', label: 'Documento de designaciÃ³n', allowPdf: true },
] as const

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const auth = await requireAuth(request)
    const body = await readJsonBody(request)

    const fullName = requireString(body.fullName, 'Nombre completo', { min: 3, max: 150 })
    const dni = requireDni(body.dni, 'DNI')
    const address = requireString(body.address, 'Domicilio real', { min: 5, max: 300 })
    const personalEmail = requireEmail(body.personalEmail, 'Correo electrÃ³nico personal')
    const personalPhone = requirePhone(body.personalPhone, 'TelÃ©fono personal')
    const companyRole = requireString(body.companyRole, 'FunciÃ³n o cargo en la empresa', { min: 2, max: 100 })

    const existingRows = await query<RowDataPacket[]>(
      'SELECT dni_front_url, dni_back_url, selfie_live_url, designation_doc_url FROM users WHERE id = ? LIMIT 1',
      [auth.user.id],
    )
    const current = existingRows[0] ?? {}

    const resolved: Record<(typeof SLOTS)[number]['field'], string> = {
      dniFront: '',
      dniBack: '',
      selfieLive: '',
      designationDoc: '',
    }
    const replacedMediaIds: string[] = []

    for (const slot of SLOTS) {
      const incoming = body[slot.field]
      const existingUrl = current[slot.column] ? String(current[slot.column]) : null
      if (typeof incoming === 'string' && incoming.length > 0) {
        const saved = await saveDataUrlMedia({
          dataUrl: incoming,
          kind: slot.kind,
          userId: auth.user.id,
          isPublic: false,
          allowPdf: slot.allowPdf,
          label: slot.label,
        })
        resolved[slot.field] = saved.url
        const oldId = mediaIdFromUrl(existingUrl)
        if (oldId) replacedMediaIds.push(oldId)
      } else if (existingUrl) {
        resolved[slot.field] = existingUrl
      } else {
        throw new ApiError(400, `${slot.label}: captura obligatoria.`)
      }
    }

    await query(
      `UPDATE users
       SET full_name = ?, dni = ?, address = ?, personal_email = ?, personal_phone = ?, company_role = ?,
           dni_front_url = ?, dni_back_url = ?, selfie_live_url = ?, designation_doc_url = ?,
           m1_completed_at = COALESCE(m1_completed_at, UTC_TIMESTAMP(3))
       WHERE id = ?`,
      [
        fullName,
        dni,
        address,
        personalEmail,
        personalPhone,
        companyRole,
        resolved.dniFront,
        resolved.dniBack,
        resolved.selfieLive,
        resolved.designationDoc,
        auth.user.id,
      ],
    )

    for (const mediaId of replacedMediaIds) {
      await query('DELETE FROM media WHERE id = ? AND user_id = ?', [mediaId, auth.user.id])
    }

    return noStoreJson({
      ok: true,
      redirect: auth.user.mustChangePassword ? '/change-password' : '/dashboard',
    })
  } catch (error) {
    return errorResponse(error)
  }
}
