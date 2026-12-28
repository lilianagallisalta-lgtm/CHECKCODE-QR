import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AccountPasswordForm } from '@/components/AccountPasswordForm'
import { DbOfflineScreen } from '@/components/DbOfflineScreen'
import { LogoutButton } from '@/components/LogoutButton'
import { TopBar } from '@/components/TopBar'
import { Panel, PanelHeader } from '@/components/ui/field'
import { getServerAuthSafe } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Cambiar contraseÃ±a',
}

export default async function AccountPasswordPage() {
  const { auth, dbError } = await getServerAuthSafe()
  if (dbError) return <DbOfflineScreen />
  if (!auth) redirect('/')
  if (!auth.user.m1Completed) redirect('/onboarding')
  if (auth.user.mustChangePassword) redirect('/change-password')

  return (
    <div className="min-h-dvh bg-background">
      <TopBar
        href="/dashboard"
        right={
          <>
            <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">{auth.user.username}</span>
            <LogoutButton />
          </>
        }
      />
      <main className="mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:px-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Volver al panel
        </Link>

        <div className="mb-6 mt-5">
          <p className="cc-label">Seguridad de la cuenta</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">Cambiar contraseÃ±a</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {auth.user.fullName || auth.user.username}, ingrese su contraseÃ±a actual y defina una nueva. Al confirmar el
            cambio se cierran las demÃ¡s sesiones abiertas de este usuario.
          </p>
        </div>

        <Panel>
          <PanelHeader
            eyebrow="Acceso"
            title="ContraseÃ±a personal"
            description="Se almacena con hash Scrypt y salt aleatorio. Nadie, incluido el administrador, puede ver la contraseÃ±a original."
          />
          <div className="p-5">
            <AccountPasswordForm />
          </div>
        </Panel>
      </main>
    </div>
  )
}
