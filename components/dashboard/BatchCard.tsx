'use client'

import { CalendarClock, Package, QrCode, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { BatchRecord } from '@/lib/dashboard'
import { fmtDate, fmtDateTimeShortUtc, fmtNumber } from '@/lib/format'
import { STATUS_META } from '@/lib/status'
import { cn } from '@/lib/utils'
import { StatusControl } from './StatusControl'

type Props = {
  batch: BatchRecord
  mutate: () => Promise<unknown>
  onGoEmission: (batchId: number) => void
}

export function BatchCard({ batch, mutate, onGoEmission }: Props) {
  const remaining = Math.max(0, batch.plannedQuantity - batch.emittedCount)
  const progress =
    batch.plannedQuantity > 0
      ? Math.min(100, Math.round((batch.emittedCount / batch.plannedQuantity) * 100))
      : 0
  const batchMeta = STATUS_META[batch.batchStatus]

  return (
    <article className="cc-panel rounded-xl">
      <div className="flex flex-col gap-5 p-4 sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-mono text-sm font-semibold text-foreground">Lote {batch.batchNumber}</h3>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider',
                  batchMeta.pill,
                )}
              >
                <span className={cn('size-1.5 rounded-full', batchMeta.dot)} aria-hidden="true" />
                {batchMeta.label}
              </span>
            </div>
            <p className="mt-1 text-sm text-foreground">
              {batch.productName} <span className="font-mono text-xs text-muted-foreground">Â· SKU {batch.productSku}</span>
            </p>
          </div>
          <img
            src={batch.productPhotoUrl}
            alt={`FotografÃ­a del producto ${batch.productName}`}
            className="h-14 w-20 rounded-lg border border-border object-cover"
          />
        </header>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-mono text-xs text-muted-foreground">
              Emitidas <span className="text-foreground">{fmtNumber(batch.emittedCount)}</span> / planificadas{' '}
              <span className="text-foreground">{fmtNumber(batch.plannedQuantity)}</span>
            </p>
            <p className="font-mono text-xs text-brand">{progress}%</p>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2" role="presentation">
            <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="flex items-start gap-2">
            <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div>
              <dt className="cc-label">ElaboraciÃ³n â' Vencimiento</dt>
              <dd className="mt-0.5 font-mono text-[11px] text-foreground">
                {fmtDate(batch.manufactureDate)} â' {fmtDate(batch.expirationDate)}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <UserRound className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div>
              <dt className="cc-label">Operario</dt>
              <dd className="mt-0.5 text-foreground">
                {batch.operatorName} <span className="font-mono text-[11px] text-muted-foreground">Â· DNI {batch.operatorDni}</span>
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <QrCode className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div>
              <dt className="cc-label">Restantes del plan</dt>
              <dd className="mt-0.5 font-mono text-[11px] text-foreground">{fmtNumber(remaining)}</dd>
            </div>
          </div>
        </dl>

        <div className="rounded-xl border border-border bg-black p-4">
          <p className="cc-label mb-3">Interruptor dinÃ¡mico del lote completo</p>
          <StatusControl
            scope="batch"
            id={batch.id}
            current={batch.batchStatus}
            currentReason={batch.statusReason}
            onChanged={mutate}
          />
          {batch.batchStatus !== 'GREEN' && batch.statusReason ? (
            <p className="mt-2 text-xs text-muted-foreground">Motivo registrado: {batch.statusReason}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-black p-4">
          <div className="min-w-0">
            <p className="cc-label">MÃ³dulo 5 Â· EmisiÃ³n del QR</p>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
              {remaining === 0
                ? 'El lote alcanzÃ³ la cantidad planificada.'
                : 'La emisiÃ³n se realiza en el MÃ³dulo 5, donde se capturan la geolocalizaciÃ³n, la hora exacta y la IP del equipo que genera cada QR.'}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => onGoEmission(batch.id)}
            disabled={remaining === 0}
            className="h-9 gap-2 px-4 text-sm font-semibold"
          >
            <QrCode aria-hidden="true" />
            Emitir QR en MÃ³dulo 5
          </Button>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="cc-label">Unidades emitidas Â· Ãºltimas {Math.min(50, batch.units.length)}</p>
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Total emitidas: {fmtNumber(batch.emittedCount)}
            </span>
          </div>
          {batch.units.length === 0 ? (
            <p className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-5 text-xs text-muted-foreground">
              <Package className="size-4" aria-hidden="true" /> TodavÃ­a no se emitiÃ³ ninguna unidad para este lote.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="border-b border-border font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2">CÃ³digo</th>
                    <th scope="col" className="px-3 py-2">Origen</th>
                    <th scope="col" className="px-3 py-2">Emitido (UTC)</th>
                    <th scope="col" className="px-3 py-2">Serial / IP</th>
                    <th scope="col" className="px-3 py-2">Estado</th>
                    <th scope="col" className="px-3 py-2 text-right">Control unitario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {batch.units.map((unit) => {
                    const unitMeta = STATUS_META[unit.unitStatus]
                    return (
                      <tr key={unit.id} className="align-top">
                        <td className="px-3 py-2 font-mono text-[11px] text-foreground">{unit.code}</td>
                        <td className="px-3 py-2 text-muted-foreground">{unit.source === 'EDGE' ? 'Edge Pi' : 'Web'}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">
                          {fmtDateTimeShortUtc(unit.utmTimestamp)}
                        </td>
                        <td className="px-3 py-2 font-mono text-[10px] text-muted-foreground">
                          {unit.piSiliconSerial === 'PENDING-HW-WEB-MODE' ? 'PENDING-HW-WEB' : unit.piSiliconSerial}
                          <br />
                          {unit.networkIp || 'â"'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider',
                              unitMeta.pill,
                            )}
                          >
                            <span className={cn('size-1.5 rounded-full', unitMeta.dot)} aria-hidden="true" />
                            {unitMeta.action}
                          </span>
                          {unit.statusReason ? (
                            <span className="mt-1 block max-w-44 text-[10px] leading-relaxed text-muted-foreground">
                              {unit.statusReason}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 align-top">
                          <StatusControl
                            compact
                            scope="unit"
                            id={unit.id}
                            current={unit.unitStatus}
                            currentReason={unit.statusReason}
                            onChanged={mutate}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}
