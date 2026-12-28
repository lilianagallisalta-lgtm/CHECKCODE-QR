import { NextResponse, type NextRequest } from 'next/server'
import { assertSameOrigin, errorResponse } from '@/lib/api'
import { SESSION_COOKIE, clearSessionCookie, destroySession } from '@/lib/auth'

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request)
    const token = request.cookies.get(SESSION_COOKIE)?.value
    if (token) {
      try {
        await destroySession(token)
      } catch (error) {
        console.error('[v0] No se pudo revocar la sesiÃ³n en TiDB:', (error as Error).message)
      }
    }
    const response = NextResponse.json({ ok: true })
    response.headers.set('Cache-Control', 'no-store')
    clearSessionCookie(response, request)
    return response
  } catch (error) {
    return errorResponse(error)
  }
}
