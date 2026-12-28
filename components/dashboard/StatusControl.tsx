'use client'

import { Ban, Check, Eye } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { STATUS_META, TRAFFIC_LIGHTS, type TrafficLight } from '@/lib/status'
import { cn } from '@/lib/utils'

type Props = {
  scope: 'batch' | 'unit'
  id: number
  current: TrafficLight
  currentReason?: string | null
  onChanged: () => Promise<unknown>
  compact?: boolean
}

const ICONS: Record<TrafficLight, typeof Check> = { GREEN: Check, YELLOW: Eye, RED: Ban }

export function StatusControl({ scope, id, current, currentReason, onChanged, compact }: Props) {
  const [pending, setPending] = useState<TrafficLight | null>(null)
  const [redOpen, setRedOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function apply(status: TrafficLight, reasonText?: string) {
    setPending(status)
    setError(null)
    try {
      const response = await fetch('/api/control/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, id, status, reason: reasonText }),
      })
      const data = (await response.json()) as { error?: string }
      if (!response.ok) {
        setError(data.error || 'No se pudo actualizar el estado.')
        return
      }
      setRedOpen(false)
      setReason('')
      await onChanged()
    } catch {
      setError('Error de red al actualizar el estado.')
    } finally {
      setPending(null)
    }
  }

  function handleClick(status: TrafficLight) {
    setError(null)
    if (status === 'RED') {
      setRedOpen(true)
      setReason(current === 'RED' ? currentReason || '' : '')
      return
    }
    if (status === current) return
    void apply(status)
  }

  if (compact) {
    return (
      <div className="flex flex-col items-end gap-1">
        <div role="group" aria-label="Estado de la unidad" className="flex items-center gap-1">
          {TRAFFIC_LIGHTS.map((status) => {
            const Icon = ICONS[status]
            const meta = STATUS_META[status]
            const active = current === status
            return (
              <button
                key={status}
                type="button"
                disabled={pending !== null}
                aria-pressed={active}
                title={`${meta.action} (${meta.label})`}
                onClick={() => handleClick(status)}
                className={cn(
                  'flex size-6 items-center justify-center rounded-md border transition-colors disabled:opacity-50',
                  active ? `${meta.pill} border` : 'border-border bg-black text-muted-foreground hover:text-foreground',
                )}
              >
                <Icon className="size-3" aria-hidden="true" />
                <span className="sr-only">{meta.action}</span>
              </button>
            )
          })}
        </div>
        {redOpen ? (
          <div className="flex items-center gap-1">
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Motivo del apagado"
              aria-label="Motivo del apagado de la unidad"
              className="h-7 w-36 rounded-md border border-signal-red/50 bg-black px-2 text-[11px] text-foreground placeholder:text-muted-foreground/60 focus:border-signal-red focus:outline-none"
            />
            <Button
              type="button"
              size="xs"
              disabled={pending !== null}
              onClick={() => void apply('RED', reason)}
              className="bg-signal-red text-white hover:bg-signal-red/90"
            >
              {pending === 'RED' ? 'â¦' : 'Confirmar'}
            </Button>
            <Button type="button" size="xs" variant="ghost" onClick={() => setRedOpen(false)}>
              Cancelar
            </Button>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="max-w-44 text-right text-[11px] text-signal-red">
            {error}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Estado del lote" className="flex flex-wrap items-center gap-2">
        {TRAFFIC_LIGHTS.map((status) => {
          const meta = STATUS_META[status]
          const active = current === status
          return (
            <button
              key={status}
              type="button"
              disabled={pending !== null}
              aria-pressed={active}
              onClick={() => handleClick(status)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-md border px-3 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors disabled:opacity-60',
                active
                  ? status === 'RED'
                    ? 'border-signal-red bg-signal-red text-white'
                    : status === 'YELLOW'
                      ? 'border-signal-yellow bg-signal-yellow text-black'
                      : 'border-signal-green bg-signal-green text-black'
                  : 'border-border bg-black text-muted-foreground hover:border-foreground/30 hover:text-foreground',
              )}
            >
              <span className={cn('size-1.5 rounded-full', active ? 'bg-current' : meta.dot)} aria-hidden="true" />
              {status === 'GREEN' ? 'Encendido' : status === 'YELLOW' ? 'ObservaciÃ³n' : 'Apagado'}
              {pending === status ? 'â¦' : null}
            </button>
          )
        })}
      </div>

      {redOpen ? (
        <div className="flex flex-col gap-2 rounded-lg border border-signal-red/40 bg-signal-red/[0.06] p-3 sm:flex-row sm:items-center">
          <label htmlFor={`red-reason-${scope}-${id}`} className="sr-only">
            Motivo del apagado o denuncia
          </label>
          <input
            id={`red-reason-${scope}-${id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Motivo obligatorio: robo, adulteraciÃ³n, denuncia, vencimientoâ¦"
            className="h-8 w-full flex-1 rounded-md border border-signal-red/50 bg-black px-2.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-signal-red focus:outline-none"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={pending !== null}
              onClick={() => void apply('RED', reason)}
              className="h-8 bg-signal-red px-3 text-xs font-semibold text-white hover:bg-signal-red/90"
            >
              {pending === 'RED' ? 'Apagandoâ¦' : 'Confirmar apagado'}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setRedOpen(false)} className="h-8 px-3 text-xs">
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-signal-red">
          {error}
        </p>
      ) : null}
    </div>
  )
}
