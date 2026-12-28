import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ChangePasswordForm } from '@/components/ChangePasswordForm'
import { DbOfflineScreen } from '@/components/DbOfflineScreen'
import { StepFlow } from '@/components/StepFlow'
import { TopBar } from '@/components/TopBar'
import { Panel, PanelHeader } from '@/components/ui/field'
import { getServerAuthSafe } from '@/lib/auth'
import { getM1Profile } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Cambio obligatorio de contraseÃ±a',
}

export default async function ChangePasswordPage() {
  const { auth, dbError } = await getServerAuthSafe()
  if (dbError) return <DbOfflineScreen />
  if (!auth) redirect('/')
  if (!auth.user.m1Completed) redirect('/onboarding')
  if (!auth.user.mustChangePassword) redirect(auth.user.companyId ? '/dashboard' : '/onboarding/empresa')

  const profile = await getM1Profile(auth.user.id)
  const firstName = profile.fullName.split(' ')[0] || profile.username

  return (
    <div className="min-h-dvh bg-background">
      <TopBar
        href="/change-password"
        right={<span className="font-mono text-[11px] text-muted-foreground">{profile.username}</span>}
      />
      <main className="mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:px-6">
        <StepFlow current={1} />

        <div className="mb-6 mt-5">
          <p className="cc-label">Seguridad obligatoria</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            Cambio obligatorio de contraseÃ±a
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {firstName}, el cÃ³digo provisorio quedÃ³ consumido al completar el MÃ³dulo 1. Defina su contraseÃ±a personal
            secreta para desbloquear el MÃ³dulo 2 y el panel operativo.
          </p>
        </div>

        <Panel>
          <PanelHeader
            eyebrow="Acceso"
            title="ContraseÃ±a personal definitiva"
            description="Se almacena con hash Scrypt y salt aleatorio. El cÃ³digo provisorio se invalida en el acto y no vuelve a mostrarse."
          />
          <div className="p-5">
            <ChangePasswordForm />
          </div>
        </Panel>
      </main>
    </div>
  )
}
