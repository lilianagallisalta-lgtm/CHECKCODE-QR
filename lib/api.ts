import { NextResponse, type NextRequest } from 'next/server'
import { isDbConnectivityError } from './db'
import { ApiError } from './errors'

export { ApiError }

const MAX_BODY_BYTES = 12 * 1024 * 1024

export async function readJsonBody(request: NextRequest): Promise<Record<string, unknown>> {
  const lengthHeader = request.headers.get('content-length')
  if (lengthHeader && Number(lengthHeader) > MAX_BODY_BYTES) {
    throw new ApiError(413, 'El cuerpo de la solicitud es demasiado grande.')
  }
  let raw: string
  try {
    raw = await request.text()
  } catch {
    throw new ApiError(400, 'No se pudo leer el cuerpo de la solicitud.')
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    throw new ApiError(413, 'El cuerpo de la solicitud es demasiado grande.')
  }
  if (!raw) throw new ApiError(400, 'El cuerpo de la solicitud estÃ¡ vacÃ­o.')
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ApiError(400, 'El cuerpo de la solicitud debe ser un objeto JSON.')
    }
    return parsed as Record<string, unknown>
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(400, 'JSON invÃ¡lido en la solicitud.')
  }
}

function normalizeIp(ip: string): string {
  const trimmed = ip.trim()
  return trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return normalizeIp(first).slice(0, 45)
  }
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return normalizeIp(realIp).slice(0, 45)
  return '0.0.0.0'
}

export function getBaseUrl(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || request.headers.get('host') || new URL(request.url).host
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
  return `${proto}://${host}`
}

function normalizeHost(value: string | null | undefined): string | null {
  const trimmed = value?.trim().toLowerCase()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed.includes('://') ? trimmed : `http://${trimmed}`)
    return url.host.replace(/:(80|443)$/, '')
  } catch {
    return null
  }
}

export function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get('origin')
  if (!origin) return
  // El navegador calcula esta cabecera y un sitio de terceros no puede falsificarla.
  // Las vistas previas y algunos tÃºneles sirven la app desde un host distinto al que
  // ven los encabezados Host/X-Forwarded-Host, pero el navegador sigue marcando la
  // solicitud como same-origin.
  if (request.headers.get('sec-fetch-site')?.trim().toLowerCase() === 'same-origin') return
  let originHost: string | null
  try {
    originHost = normalizeHost(new URL(origin).host)
  } catch {
    throw new ApiError(403, 'Origen de solicitud invÃ¡lido.')
  }
  const candidates = [
    request.headers.get('host'),
    ...(request.headers.get('x-forwarded-host')?.split(',') ?? []),
    request.nextUrl.host,
  ]
    .map(normalizeHost)
    .filter((value): value is string => Boolean(value))
  if (!originHost || !candidates.includes(originHost)) {
    console.warn('[v0] Origen de solicitud rechazado:', {
      origin,
      host: request.headers.get('host'),
      forwardedHost: request.headers.get('x-forwarded-host'),
      secFetchSite: request.headers.get('sec-fetch-site'),
    })
    throw new ApiError(403, 'Origen de solicitud no autorizado.')
  }
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  if (isDbConnectivityError(error)) {
    console.error('[v0] Error de conexiÃ³n a TiDB Cloud:', error)
    return NextResponse.json(
      {
        error:
          'No se pudo conectar con la base de datos TiDB Cloud. Verifique que las variables TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD estÃ©n configuradas y que la instancia estÃ© activa.',
        code: 'DB_UNAVAILABLE',
      },
      { status: 503 },
    )
  }
  console.error('[v0] Error no controlado en API:', error)
  return NextResponse.json({ error: 'Error interno del servidor.' }, { status: 500 })
}

export function noStoreJson(data: unknown, init?: ResponseInit): NextResponse {
  const response = NextResponse.json(data, init)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
