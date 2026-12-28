import type { ResultSetHeader } from 'mysql2/promise'
import { type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse, noStoreJson, readJsonBody } from '@/lib/api'
import { requireFullAuth } from '@/lib/auth'
import { getCompanyForUser } from '@/lib/dashboard'
import { query } from '@/lib/db'
import { ApiError } from '@/lib/errors'
import { saveDataUrlMedia } from '@/lib/media'
import {
  requireCoordinate,
  requireCuit,
  requireDni,
  requireEmail,
  requirePhone,
  requireString,
} from '@/lib/validation'

export const dynamic = 'force-dynamic'

function mediaIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const match = /\/api\/media\/([0-9a-f-]{36})$/i.exec(url)
  return match ? match[1] : null
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireFullAuth(request)
    return noStoreJson({ company: await getCompanyForUser(auth.user.id) })
  } catch (error) {
    return errorResponse(error)
  }
}

const SLOTS = [
  {
    field: 'responsibleDniFront',
    currentKey: 'responsibleDniFrontUrl',
    kind: 'kyb_dni_front',
    label: 'DNI frente del responsable (captura en vivo)',
  },
  {
    field: 'responsibleDniBack',
    currentKey: 'responsibleDniBackUrl',
    kind: 'kyb_dni_back',
    label: 'DNI dorso del responsable (captura en vivo)',
  },
  {
    field: 'responsibleSelfie',
    currentKey: 'responsibleSelfieUrl',
    kind: 'kyb_selfie',
    label: 'FotografÃ­a en vivo del responsable',
  },
] as const

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const auth = await requireFullAuth(request)
    const body = await readJsonBody(request)

    const tradeName = requireString(body.tradeName, 'Nombre comercial', { min: 2, max: 150 })
    const legalName = requireString(body.legalName, 'RazÃ³n social', { min: 2, max: 150 })
    const cuit = requireCuit(body.cuit)
    const fiscalAddress = requireString(body.fiscalAddress, 'Domicilio fiscal', { min: 5, max: 300 })
    const plantAddress = requireString(body.plantAddress, 'Domicilio de las instalaciones productivas', {
      min: 5,
      max: 300,
    })
    const plantLat = requireCoordinate(body.plantLat, 'Latitud de la planta', -90, 90)
    const plantLng = requireCoordinate(body.plantLng, 'Longitud de la planta', -180, 180)
    const corporateEmail = requireEmail(body.corporateEmail, 'Correo institucional')
    const corporatePhone = requirePhone(body.corporatePhone, 'TelÃ©fono de la empresa')
    const responsibleName = requireString(body.responsibleName, 'Responsable del establecimiento', {
      min: 3,
      max: 150,
    })
    const responsibleDni = requireDni(body.responsibleDni, 'DNI del responsable')

    const existing = await getCompanyForUser(auth.user.id)

    const resolved: Record<(typeof SLOTS)[number]['field'], string> = {
      responsibleDniFront: '',
      responsibleDniBack: '',
      responsibleSelfie: '',
    }
    const replacedMediaIds: string[] = []

    for (const slot of SLOTS) {
      const incoming = body[slot.field]
      const existingUrl = existing ? existing[slot.currentKey] : null
      if (typeof incoming === 'string' && incoming.length > 0) {
        const saved = await saveDataUrlMedia({
          dataUrl: incoming,
          kind: slot.kind,
          userId: auth.user.id,
          companyId: existing?.id ?? null,
          isPublic: false,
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

    if (existing) {
      await query(
        `UPDATE companies
         SET trade_name = ?, legal_name = ?, cuit = ?, fiscal_address = ?, plant_address = ?,
             plant_lat = ?, plant_lng = ?, corporate_email = ?, corporate_phone = ?,
             responsible_name = ?, responsible_dni = ?, responsible_dni_front_url = ?,
             responsible_dni_back_url = ?, responsible_selfie_url = ?
         WHERE id = ? AND owner_user_id = ?`,
        [
          tradeName,
          legalName,
          cuit,
          fiscalAddress,
          plantAddress,
          plantLat,
          plantLng,
          corporateEmail,
          corporatePhone,
          responsibleName,
          responsibleDni,
          resolved.responsibleDniFront,
          resolved.responsibleDniBack,
          resolved.responsibleSelfie,
          existing.id,
          auth.user.id,
        ],
      )
    } else {
      const inserted = await query<ResultSetHeader>(
        `INSERT INTO companies
           (owner_user_id, trade_name, legal_name, cuit, fiscal_address, plant_address, plant_lat, plant_lng,
            corporate_email, corporate_phone, responsible_name, responsible_dni,
            responsible_dni_front_url, responsible_dni_back_url, responsible_selfie_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          auth.user.id,
          tradeName,
          legalName,
          cuit,
          fiscalAddress,
          plantAddress,
          plantLat,
          plantLng,
          corporateEmail,
          corporatePhone,
          responsibleName,
          responsibleDni,
          resolved.responsibleDniFront,
          resolved.responsibleDniBack,
          resolved.responsibleSelfie,
        ],
      )
      await query('UPDATE users SET company_id = ? WHERE id = ?', [inserted.insertId, auth.user.id])
    }

    for (const mediaId of replacedMediaIds) {
      await query('DELETE FROM media WHERE id = ? AND user_id = ?', [mediaId, auth.user.id])
    }

    return noStoreJson({ ok: true, redirect: '/dashboard' })
  } catch (error) {
    return errorResponse(error)
  }
}
