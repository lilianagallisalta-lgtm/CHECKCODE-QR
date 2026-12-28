'use client'

import { Boxes, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { DashboardData } from '@/lib/dashboard'
import { BatchCard } from './BatchCard'

type Props = {
  data: DashboardData
  mutate: () => Promise<unknown>
  onGoConfig: () => void
  onGoEmission: (batchId: number) => void
}

export function ProductionPanel({ data, mutate, onGoConfig, onGoEmission }: Props) {
  if (data.batches.length === 0) {
    return (
      <div className="cc-panel flex flex-col items-center gap-3 rounded-xl px-6 py-12 text-center">
        <Boxes className="size-7 text-muted-foreground" aria-hidden="true" />
        <h2 className="text-base font-semibold">Sin producciÃ³n abierta</h2>
        <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
          Primero configure una lÃ­nea de producciÃ³n (MÃ³dulo 3) y abra un lote diario (MÃ³dulo 4) con su fotografÃ­a de
          producto. Luego podrÃ¡ emitir cÃ³digos QR y controlar el semÃ¡foro en tiempo real.
        </p>
        <Button type="button" onClick={onGoConfig} className="mt-2 gap-1.5">
          <Plus aria-hidden="true" /> Ir a configuraciÃ³n
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {data.batches.map((batch) => (
        <BatchCard key={batch.id} batch={batch} mutate={mutate} onGoEmission={onGoEmission} />
      ))}
    </div>
  )
}
