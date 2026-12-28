import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { DbOfflineScreen } from '@/components/DbOfflineScreen'
import { LogoutButton } from '@/components/LogoutButton'
import { PasswordLink } from '@/components/PasswordLink'
import { Module2Form } from '@/components/Module2Form'
import { StepFlow } from '@/components/StepFlow'
import { TopBar } from '@/components/TopBar'
import { getServerAuthSafe } from '@/lib/auth'
import { getCompanyForUser } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'MÃ³dulo 2 Â· Empresa e instalaciones',
}

export default async function EmpresaPage() {
  const { auth, dbError } = await getServerAuthSafe()
  if (dbError) return <DbOfflineScreen />
  if (!auth) redirect('/')
  if (!auth.user.m1Completed) redirect('/onboarding')
  if (auth.user.mustChangePassword) redirect('/change-password')

  const company = await getCompanyForUser(auth.user.id)

  return (
    <div className="min-h-dvh bg-background">
      <TopBar
        href="/dashboard"
        right={
          <>
            <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">{auth.user.username}</span>
            <PasswordLink />
            <LogoutButton />
          </>
        }
      />
      <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6">
        <StepFlow current={company ? 3 : 2} />

        <div className="mb-6 mt-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="cc-label">Datos rÃ­gidos Â· KYB</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
              {company ? 'MÃ³dulo 2 Â· Editar empresa e instalaciones' : 'MÃ³dulo 2 Â· Empresa, instalaciones y responsable'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {company
                ? 'Actualice los datos jurÃ­dicos, el domicilio de planta o las coordenadas de la geocerca. Los cambios impactan de inmediato en la validaciÃ³n pÃºblica.'
                : 'Registre la persona jurÃ­dica fabricante y el responsable del establecimiento. Las coordenadas GPS de la planta se usan como geocerca de validaciÃ³n de cada QR emitido.'}
            </p>
          </div>
          {company ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-brand/50 hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" /> Volver al panel operativo
            </Link>
          ) : null}
        </div>

        <Module2Form initial={company} />
      </main>
    </div>
  )
}
