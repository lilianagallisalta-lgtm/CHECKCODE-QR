'use client'

import { CheckCircle2, KeyRound } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { PasswordChecklist } from '@/components/PasswordChecklist'
import { Button } from '@/components/ui/button'
import { Field, TextInput } from '@/components/ui/field'
import { passwordRequirements } from '@/lib/validation'

export function AccountPasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const allOk = passwordRequirements(newPassword).every((item) => item.ok)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!allOk) {
      setError('La nueva contraseña no cumple todos los requisitos de seguridad.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }
    if (newPassword === currentPassword) {
      setError('La nueva contraseña debe ser distinta de la actual.')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      })
      const data = (await response.json()) as { ok?: boolean; error?: string }
      if (!response.ok) {
        setError(data.error || 'No se pudo actualizar la contraseña.')
        setBusy(false)
        return
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setDone(true)
    } catch {
      setError('Error de red. Intente nuevamente.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col gap-4">
        <div className="flex items-start gap-3 rounded-md border border-brand/40 bg-brand/10 px-3 py-3 text-sm leading-relaxed text-foreground">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
          <p>
            Contraseña actualizada. Las demás sesiones abiertas con este usuario se cerraron por seguridad; esta sesión
            sigue activa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setDone(false)} className="h-10 gap-2 text-sm font-semibold">
            <KeyRound aria-hidden="true" />
            Cambiar nuevamente
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Volver al panel
          </Link>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <Field
        label="Contraseña actual"
        htmlFor="currentPassword"
        required
        hint="Se pide para confirmar que es usted quien realiza el cambio."
      >
        <TextInput
          id="currentPassword"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          required
        />
      </Field>
      <Field
        label="Nueva contraseña"
        htmlFor="newPassword"
        required
        hint="Mínimo 8 caracteres, con mayúscula, minúscula, número y símbolo especial."
      >
        <TextInput
          id="newPassword"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          required
        />
      </Field>
      <Field label="Repetir nueva contraseña" htmlFor="confirmPassword" required>
        <TextInput
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />
      </Field>

      <PasswordChecklist password={newPassword} />

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-sm leading-relaxed text-signal-red"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={busy} className="h-11 w-full gap-2 text-sm font-semibold">
        <KeyRound aria-hidden="true" />
        {busy ? 'Guardando…' : 'Actualizar contraseña'}
      </Button>
    </form>
  )
}
