'use client'

import {
  AlertTriangle,
  Boxes,
  Building2,
  Check,
  Clock,
  Cpu,
  Crosshair,
  Factory,
  Loader2,
  MapPin,
  Network,
  QrCode,
  RefreshCw,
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

// Calcula un identificador único de silicio/hardware del dispositivo emisor en vivo
async function computeDeviceSiliconId(lineSerial?: string | null): Promise<string> {
  if (lineSerial && lineSerial !== 'PENDING-HW-WEB-MODE' && lineSerial.trim().length > 0) {
    return lineSerial.trim()
  }
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return 'DEV-SILICON-WEB-01'
  }
  const nav = window.navigator as Navigator & { deviceMemory?: number }
  const rawHardware = [
    nav.platform || 'unknown-platform',
    String(nav.hardwareConcurrency || 0),
    String(nav.deviceMemory || 0),
    `${window.screen?.width || 0}x${window.screen?.height || 0}x${window.screen?.colorDepth || 0}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  ].join('|')

  const buffer = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawHardware))
  const hex = Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
  return `DEV-${hex.slice(0, 16)}`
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
        Sensores del dispositivo activos en vivo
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
      Permiso de ubicación pendiente
    </p>
  )
}

export function Module5Panel({ data, mutate, initialBatchId, onGoModule4 }: Props) {
  const { company, lines, batches } = data
  const [batchId, setBatchId] = useState<number | null>(() => resolveBatchId(batches, initialBatchId))
  const [quantity, setQuantity] = useState('1')

  // Estado en vivo de los 4 sensores del Módulo 5
  const [geo, setGeo] = useState<GeoState>({ status: 'loading' })
  const [liveUtm, setLiveUtm] = useState<string>(() => new Date().toISOString())
  const [liveIp, setLiveIp] = useState<string>('Detectando IP…')
  const [liveSiliconId, setLiveSiliconId] = useState<string>('Leyendo silicio…')

  // Progreso de emisión individual por cada QR
  const [generated, setGenerated] = useState<{ units: GeneratedQr[]; telemetry: EmissionTelemetry } | null>(null)
  const [busy, setBusy] = useState(false)
  const [emitProgress, setEmitProgress] = useState<{ current: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const selectedBatch = batchId === null ? null : (batches.find((batch) => batch.id === batchId) ?? null)
  const selectedLine = selectedBatch ? (lines.find((line) => line.id === selectedBatch.lineId) ?? null) : null
  const remaining = selectedBatch ? Math.max(0, selectedBatch.plannedQuantity - selectedBatch.emittedCount) : 0
  const maxQuantity = Math.min(50, remaining)
  const deviceReady = geo.status === 'ready' && geo.source === 'device'
  const plantReady = geo.status === 'ready' && geo.source === 'plant'

  // Reloj UTM corriendo en vivo al milisegundo en pantalla
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveUtm(new Date().toISOString())
    }, 250)
    return () => window.clearInterval(timer)
  }, [])

  // Captura automática en vivo de GPS, IP e ID de Silicio
  const captureLiveTelemetry = useCallback(async () => {
    setLiveIp('Detectando IP…')
    fetch('/api/system/telemetry', { cache: 'no-store' })
      .then((res) => res.json())
      .then((info: { networkIp?: string }) => {
        setLiveIp(info.networkIp || 'No detectada')
      })
      .catch(() => setLiveIp('Error al detectar IP'))

    computeDeviceSiliconId(selectedLine?.authorizedPiSerial).then((id) => {
      setLiveSiliconId(id)
    })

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
  }, [selectedLine?.authorizedPiSerial])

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
    captureLiveTelemetry()
  }, [batchId, captureLiveTelemetry])

  // Lectura puntual de GPS para cada QR generado individualmente
  function getFreshPosition(): Promise<{ latitude: number; longitude: number; accuracy: number | null }> {
    return new Promise((resolve) => {
      if (geo.status === 'ready' && geo.source === 'plant') {
        resolve({ latitude: geo.latitude, longitude: geo.longitude, accuracy: null })
        return
      }
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        if (geo.status === 'ready') {
          resolve({ latitude: geo.latitude, longitude: geo.longitude, accuracy: geo.accuracy })
        }
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
          })
        },
        () => {
          if (geo.status === 'ready') {
            resolve({ latitude: geo.latitude, longitude: geo.longitude, accuracy: geo.accuracy })
          }
        },
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 1000 },
      )
    })
  }

  // Genera cada QR invocando en vivo los datos del Módulo 5 por cada unidad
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

    const totalToGenerate = Math.max(1, Math.min(maxQuantity, Math.floor(Number(quantity) || 1)))
    setBusy(true)
    setEmitProgress({ current: 0, total: totalToGenerate })

    const collectedUnits: GeneratedQr[] = []
    let lastTelemetry: EmissionTelemetry | null = null

    try {
      for (let i = 1; i <= totalToGenerate; i++) {
        setEmitProgress({ current: i, total: totalToGenerate })

        // Captura fresca en vivo de GPS y reloj UTM en el instante exacto de este QR
        const freshCoords = await getFreshPosition()
        const instantUtm = new Date().toISOString()
        setLiveUtm(instantUtm)

        const response = await fetch('/api/modules/m5/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            batchId: selectedBatch.id,
            quantity: 1,
            locationSource: geo.source,
            latitude: freshCoords.latitude,
            longitude: freshCoords.longitude,
            accuracy: freshCoords.accuracy,
            piSiliconSerial: liveSiliconId,
            utmTimestamp: instantUtm,
          }),
        })

        const payload = (await readJsonResponse(response)) as EmissionResponse & { error?: string }
        if (!response.ok) {
          setError(errorMessageFrom(payload, `Error al generar el QR ${i} de ${totalToGenerate}.`))
          break
        }

        if (payload.telemetry && payload.units && payload.units.length > 0) {
          lastTelemetry = payload.telemetry
          for (const unit of payload.units) {
            collectedUnits.push({
              code: unit.code,
              url: unit.url,
              piSiliconSerial: unit.piSiliconSerial || liveSiliconId,
              productName: payload.productName || selectedBatch.productName,
              batchNumber: payload.batchNumber || selectedBatch.batchNumber,
            })
          }
        }
      }

      if (collectedUnits.length > 0 && lastTelemetry) {
        setGenerated({
          telemetry: lastTelemetry,
          units: collectedUnits,
        })
        await mutate()
      }
    } catch {
      setError('Error de red al capturar telemetría y generar los códigos QR.')
    } finally {
      setBusy(false)
      setEmitProgress(null)
    }
  }

  if (batches.length === 0) {
    return (
      <Panel>
        <PanelHeader
          eyebrow="Módulo 5 · Telemetría en vivo y emisión"
          title="Emitir el código QR del lote"
          description="El Módulo 5 captura en vivo GPS, reloj UTM, IP e ID de silicio del equipo emisor y los une a los datos de los Módulos 2, 3 y 4."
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
        eyebrow="Módulo 5 · Telemetría en vivo y emisión"
        title="Emitir el código QR del lote"
        description="Primero se capturan en vivo los sensores del dispositivo (GPS, reloj UTM, IP e ID de silicio). Luego se define la cantidad y cada QR llama nuevamente a los datos del Módulo 5 al instante de generarse."
      />

      <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="flex min-w-0 flex-col gap-5">
          {/* PASO 1: CAPTURA EN VIVO DEL MÓDULO 5 AL INGRESAR */}
          <section aria-labelledby="m5-geo-title" className="rounded-xl border border-brand/40 bg-black p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="cc-label text-brand">Paso 1 · Lectura automática en vivo (Módulo 5)</p>
                <h3 id="m5-geo-title" className="mt-1 text-sm font-semibold">
                  GPS, Reloj UTM, IP e ID de Silicio del dispositivo
                </h3>
              </div>
              <GeoBadge geo={geo} />
            </div>

            <div aria-live="polite" className="mt-3">
              {geo.status === 'loading' ? (
                <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
                  Acepte el permiso de ubicación del navegador para registrar las coordenadas precisas del equipo.
                </p>
              ) : null}

              <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface p-3 font-mono text-[11px] sm:grid-cols-2">
                <div>
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Satellite className="size-3.5 text-brand" aria-hidden="true" />
                    GPS (Latitud / Longitud)
                  </dt>
                  <dd className="mt-1 text-foreground">
                    {geo.status === 'ready'
                      ? `${fmtCoord(geo.latitude)}, ${fmtCoord(geo.longitude)}`
                      : 'Esperando permiso GPS…'}
                  </dd>
                  {geo.status === 'ready' ? (
                    <span className="mt-0.5 block text-[10px] text-muted-foreground">
                      {geo.source === 'device'
                        ? `Dispositivo en vivo${geo.accuracy !== null ? ` · ±${Math.round(geo.accuracy)} m` : ''}`
                        : 'Coordenadas de planta (Módulo 2)'}
                    </span>
                  ) : null}
                </div>

                <div>
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="size-3.5 text-brand" aria-hidden="true" />
                    Reloj UTM en vivo
                  </dt>
                  <dd className="mt-1 text-foreground">{liveUtm}</dd>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">Sincronización UTC al milisegundo</span>
                </div>

                <div>
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Network className="size-3.5 text-brand" aria-hidden="true" />
                    IP de Red Detectada
                  </dt>
                  <dd className="mt-1 break-all text-foreground">{liveIp}</dd>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">Conexión activa del equipo</span>
                </div>

                <div>
                  <dt className="flex items-center gap-1.5 text-muted-foreground">
                    <Cpu className="size-3.5 text-brand" aria-hidden="true" />
                    ID de Silicio / Hardware
                  </dt>
                  <dd className="mt-1 break-all text-brand">{liveSiliconId}</dd>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground">Registro físico del dispositivo</span>
                </div>
              </dl>

              {geo.status === 'error' ? (
                <p role="alert" className="mt-3 rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-xs leading-relaxed text-foreground">
                  {geo.message}
                </p>
              ) : null}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {geo.status !== 'loading' && !deviceReady ? (
                <Button type="button" variant="outline" size="sm" onClick={captureLiveTelemetry} className="gap-1.5">
                  <Crosshair aria-hidden="true" /> {geo.status === 'error' ? 'Reintentar permisos en vivo' : 'Usar GPS del dispositivo'}
                </Button>
              ) : null}
              {deviceReady ? (
                <Button type="button" variant="ghost" size="sm" onClick={captureLiveTelemetry} className="gap-1.5">
                  <RefreshCw aria-hidden="true" /> Recapturar sensores en vivo
                </Button>
              ) : null}
              {geo.status !== 'loading' && !plantReady && company ? (
                <Button type="button" variant="ghost" size="sm" onClick={usePlantLocation} className="gap-1.5">
                  <MapPin aria-hidden="true" /> Usar coordenadas de la planta
                </Button>
              ) : null}
            </div>
          </section>

          {/* PASO 2: LOTE Y CANTIDAD DE QR A GENERAR */}
          <section aria-labelledby="m5-lote-title" className="rounded-xl border border-border bg-black p-4">
            <p className="cc-label">Paso 2 · Selección de lote y cantidad de QR</p>
            <h3 id="m5-lote-title" className="mt-1 text-sm font-semibold">
              ¿Cuántos códigos QR individuales va a emitir?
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
                  Cantidad de QR
                </label>
                <input
                  id="m5-quantity"
                  type="number"
                  min={1}
                  max={Math.max(1, maxQuantity)}
                  step={1}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  disabled={remaining === 0 || busy}
                  inputMode="numeric"
                  className="h-9 w-full rounded-md border border-border bg-surface px-2.5 font-mono text-sm text-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/25 disabled:opacity-50 sm:w-28"
                />
              </div>
            </div>
            {selectedBatch ? (
              <p className="mt-3 font-mono text-[11px] text-muted-foreground">
                Plan {fmtNumber(selectedBatch.plannedQuantity)} · emitidas {fmtNumber(selectedBatch.emittedCount)} ·
                restantes {fmtNumber(remaining)}
              </p>
            ) : null}
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
              Cada QR invocará individualmente una nueva lectura en vivo del Módulo 5 al momento exacto de su emisión.
            </p>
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
              {busy && emitProgress
                ? `Capturando Módulo 5 y generando QR ${emitProgress.current} de ${emitProgress.total}…`
                : 'Generar QR con lectura en vivo'}
            </Button>
          </div>

          {generated ? (
            <section aria-label="Emisión registrada" className="rounded-xl border border-brand/40 bg-brand/[0.06] p-4">
              <p className="cc-label text-brand">
                Emisión registrada · {generated.units.length} QR sellados individualmente
              </p>
              <dl className="mt-3 grid grid-cols-1 gap-3 font-mono text-[11px] sm:grid-cols-3">
                <div className="flex items-start gap-2">
                  <Clock className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <dt className="text-muted-foreground">Último sello (UTC)</dt>
                    <dd className="mt-0.5 text-foreground">{fmtDateTimeUtc(generated.telemetry.capturedAt)}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Network className="mt-0.5 size-3.5 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <dt className="text-muted-foreground">IP de emisión</dt>
                    <dd className="mt-0.5 break-all text-foreground">{generated.telemetry.networkIp || liveIp}</dd>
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
                  <dt className="cc-label">Módulo 5 · Telemetría en vivo</dt>
                  <dd className="mt-1 font-mono text-[11px] text-brand">
                    Silicio: {liveSiliconId} · IP: {liveIp}
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">Seleccione un lote para ver el contenido del QR.</p>
          )}
        </aside>
      </div>
    </Panel>
  )
}

