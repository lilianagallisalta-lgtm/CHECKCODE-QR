import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/LoginForm'
import { LogoVertical } from '@/components/Logo'
import { getServerAuthSafe } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Acceso operativo',
}

export default async function LoginPage() {
  const { auth } = await getServerAuthSafe()

  if (auth) {
    if (!auth.user.m1Completed) redirect('/onboarding')
    if (auth.user.mustChangePassword) redirect('/change-password')
    redirect(auth.user.companyId ? '/dashboard' : '/onboarding/empresa')
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10">
      <div className="flex w-full max-w-sm flex-col items-center">
        <LogoVertical className="w-52" priority />

        <div className="mt-9 w-full">
          <p className="cc-label text-center">Acceso operativo Â· App 1</p>
          <h1 className="mt-2 text-center text-xl font-semibold tracking-tight text-balance">
            CarÃ¡tula especial de acceso
          </h1>
          <p className="mt-1.5 text-center text-sm leading-relaxed text-muted-foreground">
            Ingrese su usuario y cÃ³digo provisorio para habilitar la cuenta.
          </p>
          <div className="mt-6">
            <LoginForm />
          </div>
        </div>

        <p className="mt-10 text-center font-mono text-[10px] uppercase leading-relaxed tracking-[0.16em] text-muted-foreground/60">
          Registro biomÃ©trico Â· QR Â· SemÃ¡foro
        </p>
      </div>
    </main>
  )
}
