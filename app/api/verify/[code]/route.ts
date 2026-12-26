import { type NextRequest } from 'next/server'
import { errorResponse, noStoreJson } from '@/lib/api'
import { ensureSystemReady } from '@/lib/init-db'
import { verifyCode } from '@/lib/verify'

export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest, context: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await context.params
    await ensureSystemReady()
    const result = await verifyCode(decodeURIComponent(code || ''))
    return noStoreJson(result)
  } catch (error) {
    return errorResponse(error)
  }
}
