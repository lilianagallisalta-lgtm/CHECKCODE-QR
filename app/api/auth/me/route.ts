import type { NextRequest } from 'next/server'
import { errorResponse, noStoreJson } from '@/lib/api'
import { requireAuth } from '@/lib/auth'
import { getCompanyForUser, getM1Profile } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request)
    const [profile, company] = await Promise.all([
      getM1Profile(auth.user.id),
      getCompanyForUser(auth.user.id),
    ])

    let redirect = '/dashboard'
    if (!profile.m1Completed) redirect = '/onboarding'
    else if (auth.user.mustChangePassword) redirect = '/change-password'
    else if (!company) redirect = '/onboarding/empresa'

    return noStoreJson({
      user: {
        id: auth.user.id,
        username: auth.user.username,
        mustChangePassword: auth.user.mustChangePassword,
        m1Completed: profile.m1Completed,
        companyId: company?.id ?? null,
      },
      profile,
      company,
      redirect,
    })
  } catch (error) {
    return errorResponse(error)
  }
}
