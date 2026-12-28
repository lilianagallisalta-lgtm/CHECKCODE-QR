import type { Metadata } from 'next'
import { DbErrorNotice } from '@/components/DbErrorNotice'
import { LogoVertical } from '@/components/Logo'
import { VerificationResultView } from '@/components/VerificationResultView'
import { isDbConnectivityError } from '@/lib/db'
import { ensureSystemReady } from '@/lib/init-db'
import { verifyCode, type VerifyResult } from '@/lib/verify'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ code: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params
  return {
    title: `VerificaciÃ³n ${decodeURIComponent(code)}`,
    description: 'Consulta pÃºblica del estado CHECKCODE de un producto.',
  }
}

export default async function PublicVerifyPage({ params }: Props) {
  const { code } = await params

  let result: VerifyResult | null = null
  let failure: string | null = null
  try {
    await ensureSystemReady()
    result = await verifyCode(decodeURIComponent(code))
  } catch (error) {
    if (isDbConnectivityError(error)) {
      failure =
        'El motor de verificaciÃ³n no pudo conectarse con TiDB Cloud en este momento. Intente nuevamente en unos segundos.'
    } else {
      console.error('[v0] Error en verificaciÃ³n pÃºblica:', error)
      failure = 'El motor de verificaciÃ³n no pudo procesar la consulta. Intente nuevamente en unos segundos.'
    }
  }

  return (
    <main className="min-h-dvh bg-background">
      <div className="mx-auto w-full max-w-xl px-4 pb-14 pt-8 sm:px-6">
        <header className="flex flex-col items-center gap-3 text-center">
          <LogoVertical className="w-36" priority />
          <p className="cc-label">Consulta pÃºblica Â· CHECKCODE</p>
        </header>

        <div className="mt-6">
          {failure ? <DbErrorNotice detail={failure} /> : null}
          {result ? <VerificationResultView result={result} /> : null}
        </div>

        <footer className="mt-8 border-t border-border pt-5 text-center text-xs leading-relaxed text-muted-foreground">
          <p>El estado se evalÃºa en tiempo real con jerarquÃ­a Rojo â Amarillo â Verde.</p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/60">
            CHECKCODE App 1 Â· TiDB Cloud
          </p>
        </footer>
      </div>
    </main>
  )
}
