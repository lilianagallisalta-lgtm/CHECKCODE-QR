import { type NextRequest } from 'next/server'
import { errorResponse, noStoreJson } from '@/lib/api'
import { requireFullAuth } from '@/lib/auth'
import { getDashboardData } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const auth = await requireFullAuth(request)
    const data = await getDashboardData(auth.user.id)
    return noStoreJson(data)
  } catch (error) {
    return errorResponse(error)
  }
}
