'use client'

import { LogOut } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function LogoutButton() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function logout() {
    setBusy(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // Aunque falle la revocación en red, se limpia la navegación local.
    }
    router.replace('/')
    router.refresh()
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={logout}
      disabled={busy}
      className="gap-1.5 text-muted-foreground hover:text-foreground"
    >
      <LogOut aria-hidden="true" />
      {busy ? 'Saliendo…' : 'Cerrar sesión'}
    </Button>
  )
}
