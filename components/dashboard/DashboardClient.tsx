'use client'

import { FileCog, Factory, QrCode, ScanLine } from 'lucide-react'
import { useState } from 'react'
import useSWR from 'swr'
import { LogoutButton } from '@/components/LogoutButton'
import { PasswordLink } from '@/components/PasswordLink'
import { TopBar } from '@/components/TopBar'
import type { DashboardData } from '@/lib/dashboard'
import { fmtNumber, formatCuit } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ConfigPanel } from './ConfigPanel'
import { InspectorPanel } from './InspectorPanel'
import { Module5Panel } from './Module5Panel'
import { ProductionPanel } from './ProductionPanel'

type Tab = 'config' | 'emision' | 'produccion' | 'inspector'

const TABS: Array<{ id: Tab; label: string; Icon: typeof FileCog }> = [
  { id: 'config', label: 'Carga Â· MÃ³dulos 1 a 4', Icon: FileCog },
  { id: 'emision', label: 'MÃ³dulo 5 Â· EmisiÃ³n QR', Icon: QrCode },
  { id: 'produccion', label: 'Control y trazabilidad', Icon: Factory },
  { id: 'inspector', label: 'Inspector de QR', Icon: ScanLine },
]

async function fetchDashboard(url: string): Promise<DashboardData> {
  const response = await fetch(url, { cache: 'no-store' })
  const data = (await response.json()) as DashboardData & { error?: string }
  if (!response.ok) throw new Error(data.error || 'No se pudieron cargar los datos del panel.')
  return data
}

export function DashboardClient({ initial }: { initial: DashboardData }) {
  const { data, mutate, error } = useSWR<DashboardData>('/api/dashboard', fetchDashboard, {
    fallbackData: initial,
    revalidateOnFocus: false,
  })
  const [tab, setTab] = useState<Tab>('config')
  const [emissionBatchId, setEmissionBatchId] = useState<number | null>(null)

  const dashboard = data ?? initial
  const { profile, company, lines, batches } = dashboard
  const totalEmitted = batches.reduce((total, batch) => total + batch.emittedCount, 0)
  const activeBatches = batches.filter((batch) => batch.batchStatus === 'GREEN').length
  const refresh = async () => {
    await mutate()
  }
  const goToModule5 = (batchId: number) => {
    setEmissionBatchId(batchId)
    setTab('emision')
  }

  return (
    <div className="min-h-dvh bg-background">
      <TopBar
        right={
          <>
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium leading-tight text-foreground">{company?.tradeName || profile.username}</p>
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{profile.username}</p>
            </div>
            <PasswordLink />
            <LogoutButton />
          </>
        }
      />

      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">
        <header className="flex flex-col gap-1">
          <p className="cc-label">Panel operativo Â· App 1</p>
          <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {company?.tradeName || 'ConfiguraciÃ³n inicial'}
          </h1>
          {company ? (
            <p className="text-sm text-muted-foreground">
              {company.legalName} Â· <span className="font-mono text-[13px]">CUIT {formatCuit(company.cuit)}</span> Â·{' '}
              {company.plantAddress}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Complete el MÃ³dulo 2 para habilitar la operaciÃ³n.</p>
          )}
        </header>

        <dl className="mt-6 grid grid-cols-1 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <QrCode className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <dt className="cc-label">Unidades QR emitidas</dt>
              <dd className="mt-0.5 font-mono text-lg leading-none text-foreground">{fmtNumber(totalEmitted)}</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <Factory className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <dt className="cc-label">LÃ­neas configuradas</dt>
              <dd className="mt-0.5 font-mono text-lg leading-none text-foreground">{fmtNumber(lines.length)}</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3.5">
            <FileCog className="size-4 shrink-0 text-brand" aria-hidden="true" />
            <div>
              <dt className="cc-label">Lotes encendidos / totales</dt>
              <dd className="mt-0.5 font-mono text-lg leading-none text-foreground">
                {fmtNumber(activeBatches)} / {fmtNumber(batches.length)}
              </dd>
            </div>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Secciones del panel">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors',
                tab === id
                  ? 'border-brand/60 bg-brand/10 text-brand'
                  : 'border-border bg-surface text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-5 rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-sm leading-relaxed text-signal-red"
          >
            {error instanceof Error ? error.message : 'No se pudieron actualizar los datos del panel.'}
          </p>
        ) : null}

        <div className="mt-5">
          {tab === 'config' ? (
            <ConfigPanel data={dashboard} mutate={refresh} onGoModule5={goToModule5} />
          ) : null}
          {tab === 'emision' ? (
            <Module5Panel
              data={dashboard}
              mutate={refresh}
              initialBatchId={emissionBatchId}
              onGoModule4={() => setTab('config')}
            />
          ) : null}
          {tab === 'produccion' ? (
            <ProductionPanel
              data={dashboard}
              mutate={refresh}
              onGoConfig={() => setTab('config')}
              onGoEmission={goToModule5}
            />
          ) : null}
          {tab === 'inspector' ? <InspectorPanel /> : null}
        </div>
      </main>
    </div>
  )
}
