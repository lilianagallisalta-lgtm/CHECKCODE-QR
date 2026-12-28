import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { DbOfflineScreen } from '@/components/DbOfflineScreen'
import { Module1Form } from '@/components/Module1Form'
import { StepFlow } from '@/components/StepFlow'
import { TopBar } from '@/components/TopBar'
import { getServerAuthSafe } from '@/lib/auth'
import { getM1Profile } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'MÃ³dulo 1 Â· Identidad personal',
}

export default async function OnboardingPage() {
  const { auth, dbError } = await getServerAuthSafe()
  if (dbError) return <DbOfflineScreen />
  if (!auth) redirect('/')
  if (auth.user.m1Completed) {
    if (auth.user.mustChangePassword) redirect('/change-password')
    redirect(auth.user.companyId ? '/dashboard' : '/onboarding/empresa')
  }

  const profile = await getM1Profile(auth.user.id)

  return (
    <div className="min-h-dvh bg-background">
      <TopBar
        href="/onboarding"
        right={
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Usuario <span className="font-mono text-foreground">{profile.username}</span>
          </span>
        }
      />
      <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
        <StepFlow current={0} />

        <div className="mb-6 mt-5">
          <p className="cc-label">Datos rÃ­gidos Â· KYC</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            MÃ³dulo 1 Â· Identidad personal y representaciÃ³n
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Acredite quiÃ©n opera la cuenta y su vÃ­nculo legal con la organizaciÃ³n. Al guardar este mÃ³dulo, el sistema le
            exigirÃ¡ definir su contraseÃ±a personal definitiva antes del MÃ³dulo 2 y del panel operativo.
          </p>
        </div>

        {profile.m1Completed ? (
          <div className="mb-5 rounded-lg border border-brand/40 bg-brand/[0.06] px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            <span className="font-medium text-foreground">MÃ³dulo 1 ya verificado.</span> EstÃ¡ editando sus datos. Las
            capturas biomÃ©tricas existentes se conservan salvo que tome nuevas capturas en vivo.
          </div>
        ) : null}

        <Module1Form initial={profile} />
      </main>
    </div>
  )
}
