import { Check } from 'lucide-react'
import { passwordRequirements } from '@/lib/validation'
import { cn } from '@/lib/utils'

export function PasswordChecklist({ password }: { password: string }) {
  const requirements = passwordRequirements(password)
  return (
    <ul aria-label="Requisitos de la contraseÃ±a" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {requirements.map((item) => (
        <li
          key={item.label}
          className={cn(
            'flex items-center gap-2 rounded-md border px-3 py-2 text-xs',
            item.ok ? 'border-brand/40 bg-brand/10 text-foreground' : 'border-border text-muted-foreground',
          )}
        >
          <span
            className={cn(
              'flex size-4 shrink-0 items-center justify-center rounded-full',
              item.ok ? 'bg-brand text-black' : 'border border-border',
            )}
          >
            {item.ok ? <Check className="size-3" aria-hidden="true" /> : null}
          </span>
          <span>{item.label}</span>
          <span className="sr-only">{item.ok ? 'cumplido' : 'pendiente'}</span>
        </li>
      ))}
    </ul>
  )
}
