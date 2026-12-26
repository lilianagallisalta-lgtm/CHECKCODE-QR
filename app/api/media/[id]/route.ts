import { NextResponse, type NextRequest } from 'next/server'
import { errorResponse } from '@/lib/api'
import { getAuthFromRequest } from '@/lib/auth'
import { getMedia } from '@/lib/media'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params
    const media = await getMedia(decodeURIComponent(id || ''))
    if (!media) {
      return new NextResponse('Archivo no encontrado', { status: 404 })
    }

    let allowed = media.isPublic
    if (!allowed) {
      let auth = null
      try {
        auth = await getAuthFromRequest(request)
      } catch {
        auth = null
      }
      if (auth) {
        if (media.userId !== null && media.userId === auth.user.id) allowed = true
        else if (media.companyId !== null && auth.user.companyId === media.companyId) allowed = true
      }
    }
    if (!allowed) {
      return new NextResponse('Archivo no encontrado', { status: 404 })
    }

    const headers = new Headers()
    headers.set('Content-Type', media.mime)
    headers.set('Content-Length', String(media.byteSize))
    headers.set('X-Content-Type-Options', 'nosniff')
    headers.set('Cache-Control', media.isPublic ? 'private, max-age=3600' : 'private, no-store')
    headers.set('Content-Disposition', media.mime === 'application/pdf' ? `inline; filename="${media.id}.pdf"` : 'inline')

    return new NextResponse(new Uint8Array(media.data), { status: 200, headers })
  } catch (error) {
    return errorResponse(error)
  }
}
