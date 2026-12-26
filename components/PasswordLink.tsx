import { KeyRound } from 'lucide-react'
import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function PasswordLink() {
  return (
    <Link
      href="/dashboard/contrasena"
      aria-label="Cambiar contraseña"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        'gap-1.5 text-muted-foreground hover:text-foreground',
      )}
    >
      <KeyRound aria-hidden="true" />
      <span className="hidden sm:inline">Contraseña</span>
    </Link>
  )
}
