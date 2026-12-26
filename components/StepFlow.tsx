import { ChevronRight } from 'lucide-react'

const STEPS = ['Módulo 1 · Identidad', 'Contraseña definitiva', 'Módulo 2 · Empresa', 'Panel operativo']

export function StepFlow({ current }: { current: 0 | 1 | 2 | 3 }) {
  return (
    <nav aria-label="Progreso de habilitación">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em]">
        {STEPS.map((label, index) => (
          <li key={label} className="flex items-center gap-2">
            {index > 0 ? <ChevronRight className="size-3 text-muted-foreground/40" aria-hidden="true" /> : null}
            <span
              aria-current={index === current ? 'step' : undefined}
              className={
                index === current
                  ? 'text-brand'
                  : index < current
                    ? 'text-foreground/70'
                    : 'text-muted-foreground/50'
              }
            >
              {label}
            </span>
          </li>
        ))}
      </ol>
    </nav>
  )
}
