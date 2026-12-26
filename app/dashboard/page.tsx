import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { DashboardClient } from '@/components/dashboard/DashboardClient'
import { DbOfflineScreen } from '@/components/DbOfflineScreen'
import { getServerAuthSafe } from '@/lib/auth'
import { getDashboardData, type DashboardData } from '@/lib/dashboard'
import { isDbConnectivityError } from '@/lib/db'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Panel operativo',
}

export default async function DashboardPage() {
  const { auth, dbError } = await getServerAuthSafe()
  if (dbError) return <DbOfflineScreen />
  if (!auth) redirect('/')
  if (!auth.user.m1Completed) redirect('/onboarding')
  if (auth.user.mustChangePassword) redirect('/change-password')
  if (!auth.user.companyId) redirect('/onboarding/empresa')

  let data: DashboardData
  try {
    data = await getDashboardData(auth.user.id)
  } catch (error) {
    if (isDbConnectivityError(error)) return <DbOfflineScreen />
    throw error
  }

  return <DashboardClient initial={data} />
}
