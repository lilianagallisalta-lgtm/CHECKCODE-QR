'use client'

import { ArrowRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import useSWR from 'swr'
import { DbErrorNotice } from '@/components/DbErrorNotice'
import { Button } from '@/components/ui/button'
import { Field, TextInput } from '@/components/ui/field'

type InitResponse = {
  ok: boolean
  schemaReady?: boolean
  initialAdmin?: { username: string; tempCode: string } | null
  error?: string
  db?: { host: string; port: number; database: string; tls: boolean }
}

async function fetchInit(url: string): Promise<InitResponse> {
  try {
    const response = await fetch(url, { cache: 'no-store' })
    return (await response.json()) as InitResponse
  } catch {
    return { ok: false, error: 'No se pudo consultar el estado del sistema.' }
  }
}

export function LoginForm() {
  const router = useRouter()
  const { data: init } = useSWR<InitResponse>('/api/system/init', fetchInit, { revalidateOnFocus: false })
  const [username, setUsername] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const initialAdmin = init?.initialAdmin ?? null

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, code }),
      })
      const data = (await response.json()) as { redirect?: string; error?: string }
      if (!response.ok) {
        setError(data.error || 'No se pudo iniciar sesión.')
        setBusy(false)
        return
      }
      router.replace(data.redirect || '/dashboard')
      router.refresh()
    } catch {
      setError('Error de red. Verifique su conexión e intente nuevamente.')
      setBusy(false)
    }
  }

  return (
    <div className="w-full max-w-sm">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <Field label="Usuario" htmlFor="username" required>
          <TextInput
            id="username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="admin"
            required
          />
        </Field>
        <Field label="Código provisorio o contraseña" htmlFor="code" required>
          <TextInput
            id="code"
            name="code"
            type="password"
            autoComplete="current-password"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="CC-XXXX-XXXX"
            className="font-mono tracking-wider"
            required
          />
        </Field>

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-sm leading-relaxed text-signal-red"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={busy || init?.ok === false} className="h-11 w-full gap-2 text-sm font-semibold">
          {busy ? 'Verificando…' : 'Ingresar'}
          <ArrowRight aria-hidden="true" />
        </Button>
      </form>

      {init && init.ok === false ? (
        <div className="mt-6">
          <DbErrorNotice detail={init.error} />
        </div>
      ) : null}

      {initialAdmin ? (
        <div className="mt-6 rounded-xl border border-dashed border-brand/50 bg-brand/[0.06] p-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-brand">Acceso inicial generado</p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Se creó automáticamente el usuario administrador en TiDB Cloud. Estas credenciales provisorias se
            invalidan al definir la contraseña personal luego del Módulo 1.
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-sm">
            <dt className="text-muted-foreground">Usuario</dt>
            <dd className="text-foreground">{initialAdmin.username}</dd>
            <dt className="text-muted-foreground">Código</dt>
            <dd className="select-all text-brand">{initialAdmin.tempCode}</dd>
          </dl>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              setUsername(initialAdmin.username)
              setCode(initialAdmin.tempCode)
              setError(null)
            }}
          >
            Completar credenciales
          </Button>
        </div>
      ) : null}
    </div>
  )
}
