'use client'

import {
  AlertTriangle,
  Boxes,
  Building2,
  Check,
  Clock,
  Crosshair,
  Factory,
  Loader2,
  MapPin,
  Network,
  QrCode,
  Satellite,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel, PanelHeader, SelectInput } from '@/components/ui/field'
import { errorMessageFrom, readJsonResponse } from '@/lib/client-utils'
import type { DashboardData } from '@/lib/dashboard'
import { fmtCoord, fmtDate, fmtDateTimeUtc, fmtNumber, formatDni } from '@/lib/format'
import { QrSheet, type GeneratedQr } from './QrSheet'

type GeoState =
  | { status: 'loading' }
  | { status: 'ready'; source: 'device'; latitude: number; longitude: number; accuracy: number | null }
  | { status: 'ready'; source: 'plant'; latitude: number; longitude: number; accuracy: null }
  | { status: 'error'; message: string }

type EmissionTelemetry = {
  capturedAt: string
  networkIp: string | null
  gpsLat: number
  gpsLng: number
  gpsSource: 'DEVICE' | 'PLANT'
  geoAccuracyM: number | null
}

type EmissionResponse = {
  productName?: string
  batchNumber?: string
  telemetry?: EmissionTelemetry
  units?: Array<{ code: string; url: string; piSiliconSerial: string }>
}

type Props = {
  data: DashboardData
  mutate: () => Promise<unknown>
  initialBatchId?: number | null
  onGoModule4: () => void
}

function resolveBatchId(batches: DashboardData['batches'], initialBatchId?: number | null): number | null {
  if (initialBatchId && batches.some((batch) => batch.id === initialBatchId)) return initialBatchId
  return batches[0]?.id ?? null
}

function geoErrorMessage(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return 'Permiso de ubicación denegado. Habilite la ubicación para este sitio en el navegador y reintente.'
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return 'La ubicación no está disponible en este dispositivo o red. Reintente o use las coordenadas de la planta.'
  }
  if (error.code === error.TIMEOUT) {
    return 'La captura de ubicación tardó demasiado. Reintente para obtener una lectura precisa.'
  }
  return 'No se pudo obtener la geolocalización del dispositivo. Reintente o use las coordenadas de la planta.'
}

function GeoBadge({ geo }: { geo: GeoState }) {
  if (geo.status === 'loading') {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Solicitando permiso y ubicación precisa al dispositivo…
      </p>
    )
  }
  if (geo.status === 'ready' && geo.source === 'device') {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-brand">
        <Check className="size-4" aria-hidden="true" />
        Ubicación capturada del dispositivo emisor
      </p>
    )
  }
  if (geo.status === 'ready') {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-signal-yellow">
        <MapPin className="size-4" aria-hidden="true" />
        Usando coordenadas de la planta (Módulo 2)
      </p>
    )
  }
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-signal-red">
      <AlertTriangle className="size-4" aria-hidden="true" />
      Geolocalización pendiente
    </p>
  )
}

export function Module5Panel({ data, mutate, initialBatchId, onGoModule4 }: Props) {
  const { company, lines, batches } = data
  const [batchId, setBatchId] = useState<number | null>(() => resolveBatchId(batches, initialBatchId))
  const [quantity, setQuantity] = useState('1')
  const [geo, setGeo] = useState<GeoState>({ status: 'loading' })
  const [generated, setGenerated] = useState<{ units: GeneratedQr[]; telemetry: EmissionTelemetry } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const captureDeviceLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeo({ status: 'error', message: 'Este navegador no expone geolocalización. Use las coordenadas de la planta.' })
      return
    }
    setGeo({ status: 'loading' })
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeo({
          status: 'ready',
          source: 'device',
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
        })
      },
      (positionError) => {
        setGeo({ status: 'error', message: geoErrorMessage(positionError) })
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    )
  }, [])

  const usePlantLocation = useCallback(() => {
    if (!company) {
      setGeo({ status: 'error', message: 'No hay coordenadas de planta registradas en el Módulo 2.' })
      return
    }
    setGeo({
      status: 'ready',
      source: 'plant',
      latitude: company.plantLat,
      longitude: company.plantLng,
      accuracy: null,
    })
  }, [company])

  useEffect(() => {
    const resolved = resolveBatchId(batches, initialBatchId)
    setBatchId((current) => (current !== null && batches.some((batch) => batch.id === current) ? current : resolved))
  }, [batches, initialBatchId])

  useEffect(() => {
    if (batchId === null) return
    setGenerated(null)
    setError(null)
    captureDeviceLocation()
  }, [batchId, captureDeviceLocation])

  const selectedBatch = batchId === null ? null : (batches.find((batch) => batch.id === batchId) ?? null)
  const selectedLine = selectedBatch ? (lines.find((line) => line.id === selectedBatch.lineId) ?? null) : null
  const remaining = selectedBatch ? Math.max(0, selectedBatch.plannedQuantity - selectedBatch.emittedCount) : 0
  const maxQuantity = Math.min(50, remaining)
  const deviceReady = geo.status === 'ready' && geo.source === 'device'
  const plantReady = geo.status === 'ready' && geo.source === 'plant'

  async function generate() {
    setError(null)
    if (!selectedBatch) {
      setError('Seleccione un lote abierto en el Módulo 4.')
      return
    }
    if (geo.status !== 'ready') {
      setError('Autorice la geolocalización del dispositivo o use las coordenadas de la planta antes de generar el QR.')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/modules/m5/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: selectedBatch.id,
          quantity: Number(quantity),
          locationSource: geo.source,
          ...(geo.source === 'device'
            ? { latitude: geo.latitude, longitude: geo.longitude, accuracy: geo.accuracy }
            : {}),
        }),
      })
      const payload = (await readJsonResponse(response)) as EmissionResponse & { error?: string }
      if (!response.ok) {
        setError(errorMessageFrom(payload, 'No se pudieron generar los códigos QR.'))
        return
      }
      if (!payload.telemetry || !payload.units) {
        setError('La respuesta de emisión llegó incompleta. Reintente la operación.')
        return
      }
      setGenerated({
        telemetry: payload.telemetry,
        units: payload.units.map((unit) => ({
          code: unit.code,
          url: unit.url,
          piSiliconSerial: unit.piSiliconSerial,
          productName: payload.productName || selectedBatch.productName,
          batchNumber: payload.batchNumber || selectedBatch.batchNumber,
        })),
      })
      await mutate()
    } catch {
      setError('Error de red al generar los códigos QR.')
    } finally {
      setBusy(false)
    }
  }

  if (batches.length === 0) {
    return (
      <Panel>
        <PanelHeader
          eyebrow="Módulo 5 · Geolocalización y emisión"
          title="Emitir el código QR del lote"
          description="El Módulo 5 toma la geolocalización, la hora exacta y la IP donde se genera el QR, y los une a los datos de los Módulos 2, 3 y 4."
        />
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <Boxes className="size-7 text-muted-foreground" aria-hidden="true" />
          <h3 className="text-base font-semibold">Todavía no hay lotes para emitir</h3>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            Primero abra un lote diario en el Módulo 4 con la foto del producto y los datos del operario. Al guardarlo, el
            panel avanza automáticamente a este Módulo 5.
          </p>
          <Button type="button" onClick={onGoModule4} className="mt-2 gap-1.5">
            <Factory aria-hidden="true" /> Ir al Módulo 4
          </Button>
        </div>
      </Panel>
    )
  }

  return (
    <Panel>
      <PanelHeader
        eyebrow="Módulo 5 · Geolocalización y emisión"
        title="Emitir el código QR del lote"
        description="La geolocalización, la hora exacta y la IP del equipo emisor se unen a los datos de empresa (Módulo 2), producto (Módulo 3) y lote (Módulo 4). Al escanear el QR se abre el certificado público con todo eso y la foto del producto."
      />

      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="m5-lote-title" className="rounded-xl border border-border bg-black p-4">
            <p className="cc-label">Paso 1 · Lote y cantidad</p>
            <h3 id="m5-lote-title" className="mt-1 text-sm font-semibold">
              ¿Qué lote se va a emitir?
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="m5-batch" className="text-xs font-medium text-muted-foreground">
                  Lote abierto (Módulo 4)
                </label>
                <SelectInput
                  id="m5-batch"
                  value={batchId ?? ''}
                  onChange={(event) => setBatchId(Number(event.target.value))}
                >
                  {batches.map((batch) => {
                    const batchRemaining = Math.max(0, batch.plannedQuantity - batch.emittedCount)
                    return (
                      <option key={batch.id} value={batch.id}>
                        Lote {batch.batchNumber} · {batch.productName} · restan {fmtNumber(batchRemaining)}
                      </option>
                    )
                  })}
                </SelectInput>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="m5-quantity" className="text-xs font-medium text-muted-foreground">
                  Unidades a generar
                </label>
                <input
                  id="m5-quantity"
                  type="number"
                  min={1}
                  max={Math.max(1, maxQuantity)}
                  step={1}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  disabled={remaining === 0}
                  inputMode="numeric"
                  className="h-9 w-full rounded-md border border-border bg-surface px-2.5 font-mono text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-50 sm:w-24"
                />
              </div>
            </div>
            {selectedBatch ? (
              <p className="mt-3 font-mono text-[11px] text-muted-foreground">
                Plan {fmtNumber(selectedBatch.plannedQuantity)} · emitidas {fmtNumber(selectedBatch.emittedCount)} ·
                restantes {fmtNumber(remaining)}
              </p>
            ) : null}
            {remaining === 0 ? (
              <p className="mt-2 text-xs leading-relaxed text-signal-yellow">
                Este lote ya alcanzó la cantidad planificada. Seleccione otro lote o abra uno nuevo en el Módulo 4.
              </p>
            ) : null}
          </section>

          <section aria-labelledby="m5-geo-title" className="rounded-xl border border-border bg-black p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="cc-label">Paso 2 · Ubicación, hora e IP</p>
                <h3 id="m5-geo-title" className="mt-1 text-sm font-semibold">
                  Geolocalización de donde se genera el QR
                </h3>
              </div>
              <GeoBadge geo={geo} />
            </div>

            <div aria-live="polite" className="mt-3">
              {geo.status === 'loading' ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Acepte el permiso de ubicación del navegador. Se solicita una lectura precisa y sin caché para registrar
                  el punto exacto de emisión.
                </p>
              ) : null}
              {geo.status === 'ready' ? (
                <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface p-3 font-mono text-[11px] sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Latitud</dt>
                    <dd className="mt-0.5 text-foreground">{fmtCoord(geo.latitude)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Longitud</dt>
                    <dd className="mt-0.5 text-foreground">{fmtCoord(geo.longitude)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">Precisión y origen</dt>
                    <dd className="mt-0.5 text-foreground">
                      {geo.source === 'device'
                        ? `GPS del dispositivo${geo.accuracy !== null ? ` · ±${Math.round(geo.accuracy)} m` : ''}`
                        : 'Coordenadas declaradas en el Módulo 2 · sin GPS del dispositivo'}
                    </dd>
                  </div>
                </dl>
              ) : null}
              {geo.status === 'error' ? (
                <p role="alert" className="rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-xs leading-relaxed text-foreground">
                  {geo.message}
                </p>
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {geo.status !== 'loading' && !deviceReady ? (
                <Button type="button" variant="outline" size="sm" onClick={captureDeviceLocation} className="gap-1.5">
                  <Crosshair aria-hidden="true" /> {geo.status === 'error' ? 'Reintentar GPS' : 'Usar GPS del dispositivo'}
                </Button>
              ) : null}
              {deviceReady ? (
                <Button type="button" variant="ghost" size="sm" onClick={captureDeviceLocation} className="gap-1.5">
                  <Crosshair aria-hidden="true" /> Actualizar ubicación
                </Button>
              ) : null}
              {geo.status !== 'loading' && !plantReady && company ? (
                <Button type="button" variant="ghost" size="sm" onClick={usePlantLocation} className="gap-1.5">
                  <MapPin aria-hidden="true" /> Usar coordenadas de la planta
                </Button>
              ) : null}
            </div>

            <ul className="mt-4 flex flex-col gap-2 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
              <li className="flex items-start gap-2">
                <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>La hora exacta de emisión se sella en el servidor en UTC, con milisegundos de referencia.</span>
              </li>
              <li className="flex items-start gap-2">
                <Network className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>La IP pública desde donde se genera el QR se toma de la conexión del equipo emisor.</span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Si la ubicación del dispositivo queda a más de 500 m de la planta del Módulo 2, el certificado público
                  se marcará en rojo.
                </span>
              </li>
            </ul>
          </section>

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-sm leading-relaxed text-signal-red"
            >
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={generate}
              disabled={busy || !selectedBatch || remaining === 0 || geo.status !== 'ready'}
              className="h-10 gap-2 px-4 text-sm font-semibold"
            >
              <QrCode aria-hidden="true" />
              {busy ? 'Emitiendo QR…' : 'Generar QR con estos datos'}
            </Button>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              {geo.status === 'ready'
                ? 'El QR apuntará al certificado público de cada unidad.'
                : 'Complete la geolocalización para habilitar la emisión.'}
            </p>
          </div>

          {generated ? (
            <section aria-label="Emisión registrada" className="rounded-xl border border-brand/40 bg-brand/[0.06] p-4">
              <p className="cc-label text-brand">Emisión registrada · Módulo 5</p>
              <dl className="mt-3 grid grid-cols-1 gap-3 font-mono text-[11px] sm:grid-cols-3">
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <dt className="text-muted-foreground">Hora exacta (UTC)</dt>
                    <dd className="mt-0.5 text-foreground">{fmtDateTimeUtc(generated.telemetry.capturedAt)}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Network className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <dt className="text-muted-foreground">IP de emisión</dt>
                    <dd className="mt-0.5 break-all text-foreground">{generated.telemetry.networkIp || '—'}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Satellite className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <dt className="text-muted-foreground">Coordenadas registradas</dt>
                    <dd className="mt-0.5 text-foreground">
                      {fmtCoord(generated.telemetry.gpsLat)}, {fmtCoord(generated.telemetry.gpsLng)}
                      <span className="block text-[10px] text-muted-foreground">
                        {generated.telemetry.gpsSource === 'DEVICE'
                          ? `GPS del dispositivo${
                              generated.telemetry.geoAccuracyM !== null
                                ? ` · ±${Math.round(generated.telemetry.geoAccuracyM)} m`
                                : ''
                            }`
                          : 'Planta del Módulo 2'}
                      </span>
                    </dd>
                  </div>
                </div>
              </dl>
              <QrSheet units={generated.units} onClose={() => setGenerated(null)} />
            </section>
          ) : null}
        </div>

        <aside aria-labelledby="m5-preview-title" className="min-w-0 rounded-xl border border-border bg-black p-4">
          <p className="cc-label">Contenido del certificado público</p>
          <h3 id="m5-preview-title" className="mt-1 text-sm font-semibold">
            Datos de los Módulos 2, 3, 4 y 5
          </h3>
          {selectedBatch ? (
            <>
              <img
                src={selectedBatch.productPhotoUrl}
                alt={`Fotografía del producto ${selectedBatch.productName}`}
                className="mt-3 aspect-[16/10] w-full rounded-lg border border-border object-cover"
              />
              <div className="mt-3 flex items-start gap-2">
                <Building2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="cc-label">Módulo 2 · Fabricante</p>
                  <p className="mt-0.5 text-sm text-foreground">{company?.tradeName || '—'}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{company?.legalName}</p>
                </div>
              </div>
              <div className="mt-4 border-t border-border pt-3">
                <p className="cc-label">Módulo 3 · Producto</p>
                <p className="mt-1 text-base font-semibold tracking-tight text-foreground">{selectedBatch.productName}</p>
                <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  SKU {selectedBatch.productSku}
                  {selectedLine ? ` · ${selectedLine.machineCode}` : ''}
                </p>
                {selectedLine ? (
                  <>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{selectedLine.productDescription}</p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {selectedLine.productComponents.map((component, index) => (
                        <li
                          key={`${component}-${index}`}
                          className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-foreground/90"
                        >
                          {component}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="cc-label">Módulo 4 · Lote</dt>
                  <dd className="mt-1 font-mono text-[11px] text-foreground">{selectedBatch.batchNumber}</dd>
                  <dd className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    {fmtDate(selectedBatch.manufactureDate)} → {fmtDate(selectedBatch.expirationDate)}
                  </dd>
                </div>
                <div>
                  <dt className="cc-label">Módulo 4 · Operario</dt>
                  <dd className="mt-1 flex items-start gap-1.5 text-foreground">
                    <UserRound className="mt-0.5 size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span>
                      {selectedBatch.operatorName}
                      <span className="block font-mono text-[10px] text-muted-foreground">
                        DNI {formatDni(selectedBatch.operatorDni)}
                      </span>
                    </span>
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="cc-label">Módulo 2 · Planta de origen</dt>
                  <dd className="mt-1 text-muted-foreground">{company?.plantAddress}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="cc-label">Módulo 5 · Telemetría de emisión</dt>
                  <dd className="mt-1 leading-relaxed text-muted-foreground">
                    Geolocalización del dispositivo emisor, hora exacta (UTC) e IP pública desde donde se genera el QR. Se
                    completan al emitir.
                  </dd>
                </div>
              </dl>
              <p className="mt-4 rounded-lg border border-border bg-surface px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                El certificado público muestra solo los datos de estos módulos y la foto del producto. No se publican
                fotos de DNI, selfies, documentación de designación ni datos del Módulo 1.
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">Seleccione un lote para ver el contenido del QR.</p>
          )}
        </aside>
      </div>
    </Panel>
  )
}
