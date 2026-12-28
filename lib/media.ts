import { createHash, randomUUID } from 'node:crypto'
import type { RowDataPacket } from 'mysql2/promise'
import { query } from './db'
import { ApiError } from './errors'

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp']
const PDF_MIME = 'application/pdf'
const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024
const MAX_PDF_BYTES = 4 * 1024 * 1024

function matchesMagic(mime: string, buffer: Buffer): boolean {
  if (mime === 'image/jpeg') {
    return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (mime === 'image/png') {
    return (
      buffer.length > 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    )
  }
  if (mime === 'image/webp') {
    return (
      buffer.length > 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    )
  }
  if (mime === PDF_MIME) {
    return buffer.length > 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-'
  }
  return false
}

export type SavedMedia = { id: string; url: string }

export async function saveDataUrlMedia(input: {
  dataUrl: string
  kind: string
  userId: number
  companyId?: number | null
  isPublic?: boolean
  allowPdf?: boolean
  label?: string
}): Promise<SavedMedia> {
  const label = input.label || input.kind
  if (typeof input.dataUrl !== 'string') {
    throw new ApiError(400, `${label}: archivo faltante.`)
  }
  const match = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(input.dataUrl)
  if (!match) throw new ApiError(400, `${label}: contenido base64 invÃ¡lido.`)

  const mime = match[1].toLowerCase()
  const allowedMimes = input.allowPdf ? [...IMAGE_MIMES, PDF_MIME] : IMAGE_MIMES
  if (!allowedMimes.includes(mime)) {
    throw new ApiError(
      400,
      `${label}: formato no permitido. Use ${input.allowPdf ? 'JPEG, PNG, WebP o PDF' : 'JPEG, PNG o WebP'}.`,
    )
  }

  const buffer = Buffer.from(match[2].replace(/\s/g, ''), 'base64')
  const maxBytes = mime === PDF_MIME ? MAX_PDF_BYTES : MAX_IMAGE_BYTES
  if (buffer.length === 0) throw new ApiError(400, `${label}: el archivo estÃ¡ vacÃ­o.`)
  if (buffer.length > maxBytes) {
    throw new ApiError(413, `${label}: el archivo supera el mÃ¡ximo de ${(maxBytes / 1024 / 1024).toFixed(1)} MB.`)
  }
  if (!matchesMagic(mime, buffer)) {
    throw new ApiError(400, `${label}: el contenido no coincide con el formato declarado.`)
  }

  const id = randomUUID()
  const sha256 = createHash('sha256').update(buffer).digest('hex')
  await query(
    'INSERT INTO media (id, user_id, company_id, kind, is_public, mime, byte_size, sha256, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, input.userId, input.companyId ?? null, input.kind, input.isPublic ? 1 : 0, mime, buffer.length, sha256, buffer],
  )
  return { id, url: `/api/media/${id}` }
}

export type MediaRecord = {
  id: string
  userId: number | null
  companyId: number | null
  kind: string
  isPublic: boolean
  mime: string
  byteSize: number
  data: Buffer
}

export async function getMedia(id: string): Promise<MediaRecord | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null
  const rows = await query<RowDataPacket[]>(
    'SELECT id, user_id, company_id, kind, is_public, mime, byte_size, data FROM media WHERE id = ? LIMIT 1',
    [id],
  )
  if (rows.length === 0) return null
  const row = rows[0]
  return {
    id: String(row.id),
    userId: row.user_id === null ? null : Number(row.user_id),
    companyId: row.company_id === null ? null : Number(row.company_id),
    kind: String(row.kind),
    isPublic: Number(row.is_public) === 1,
    mime: String(row.mime),
    byteSize: Number(row.byte_size),
    data: row.data as Buffer,
  }
}
