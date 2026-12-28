'use client'

import { ArrowRight, UserPlus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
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
  const [generatedCreds, setGeneratedCreds] = useState<{ username: string; tempCode: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    if (init?.initialAdmin && !username && !code) {
      setUsername(init.initialAdmin.username)
      setCode(init.initialAdmin.tempCode)
      setGeneratedCreds(init.initialAdmin)
    }
  }, [init?.initialAdmin])

  async function handleGenerateNewUser() {
    setError(null)
    setGenerating(true)
    try {
      const response = await fetch('/api/auth/new-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      })
      const rawText = await response.text()
      let data: { ok?: boolean; username?: string; tempCode?: string; error?: string } = {}
      try {
        data = JSON.parse(rawText)
      } catch {
        setError('Error del servidor (' + response.status + '): verifique el despliegue.')
        setGenerating(false)
        return
      }

      if (!response.ok || !data.username || !data.tempCode) {
        setError(data.error || 'No se pudo generar el cÃ³digo provisorio (' + response.status + ').')
        setGenerating(false)
        return
      }

      setUsername(data.username)
      setCode(data.tempCode)
      setGeneratedCreds({ username: data.username, tempCode: data.tempCode })
    } catch (err) {
      setError(err instanceof Error ? 'Error: ' + err.message : 'Error de red al generar el nuevo usuario.')
    } finally {
      setGenerating(false)
    }
  }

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
        setError(data.error || 'No se pudo iniciar sesiÃ³n.')
        setBusy(false)
        return
      }
      router.replace(data.redirect || '/dashboard')
      router.refresh()
    } catch {
      setError('Error de red. Verifique su conexiÃ³n e intente nuevamente.')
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
            placeholder="Escriba un usuario o genere uno nuevo"
            required
          />
        </Field>
        <Field label="CÃ³digo provisorio o contraseÃ±a" htmlFor="code" required>
          <TextInput
            id="code"
            name="code"
            type="text"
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
          {busy ? 'Verificandoâ¦' : 'Ingresar'}
          <ArrowRight aria-hidden="true" />
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={generating || busy || init?.ok === false}
          onClick={handleGenerateNewUser}
          className="h-10 w-full gap-2 border-brand/40 text-xs font-medium text-brand hover:bg-brand/10"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {generating ? 'Generando cÃ³digo provisorioâ¦' : 'Nuevo usuario: Generar cÃ³digo temporario'}
        </Button>
      </form>

      {init && init.ok === false ? (
        <div className="mt-6">
          <DbErrorNotice detail={init.error} />
        </div>
      ) : null}

      {generatedCreds ? (
        <div className="mt-6 rounded-xl border border-dashed border-brand/50 bg-brand/[0.06] p-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-brand">
            CÃ³digo temporario generado y autollenado
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Credenciales listas para el primer ingreso. Se invalidarÃ¡n automÃ¡ticamente cuando defina su contraseÃ±a
            personal luego del MÃ³dulo 1.
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-sm">
            <dt className="text-muted-foreground">Usuario:</dt>
            <dd className="text-foreground">{generatedCreds.username}</dd>
            <dt className="text-muted-foreground">CÃ³digo:</dt>
            <dd className="select-all font-bold text-brand">{generatedCreds.tempCode}</dd>
          </dl>
        </div>
      ) : null}
    </div>
  )
}
