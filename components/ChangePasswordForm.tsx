'use client'

import { ShieldCheck } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { PasswordChecklist } from '@/components/PasswordChecklist'
import { Button } from '@/components/ui/button'
import { Field, TextInput } from '@/components/ui/field'
import { passwordRequirements } from '@/lib/validation'

export function ChangePasswordForm() {
  const router = useRouter()
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const requirements = passwordRequirements(newPassword)
  const allOk = requirements.every((item) => item.ok)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!allOk) {
      setError('La contraseÃ±a no cumple todos los requisitos de seguridad.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseÃ±as no coinciden.')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newPassword, confirmPassword }),
      })
      const data = (await response.json()) as { redirect?: string; error?: string }
      if (!response.ok) {
        setError(data.error || 'No se pudo actualizar la contraseÃ±a.')
        setBusy(false)
        return
      }
      router.replace(data.redirect || '/onboarding/empresa')
      router.refresh()
    } catch {
      setError('Error de red. Intente nuevamente.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <Field
        label="Nueva contraseÃ±a personal"
        htmlFor="newPassword"
        required
        hint="MÃ­nimo 8 caracteres, con mayÃºscula, minÃºscula, nÃºmero y sÃ­mbolo especial."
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
      <Field label="Repetir contraseÃ±a personal" htmlFor="confirmPassword" required>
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
        <ShieldCheck aria-hidden="true" />
        {busy ? 'Guardandoâ¦' : 'Definir contraseÃ±a definitiva'}
      </Button>
    </form>
  )
}
