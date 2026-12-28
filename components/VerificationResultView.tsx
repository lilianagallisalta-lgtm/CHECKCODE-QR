import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  Cpu,
  Factory,
  FileCheck2,
  Network,
  Satellite,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  UserRound,
  X,
} from 'lucide-react'
import Image from 'next/image'
import { LogoHorizontal } from '@/components/Logo'
import { fmtCoord, fmtDate, fmtDateTimeUtc, formatCuit, formatDni } from '@/lib/format'
import { STATUS_META, type TrafficLight } from '@/lib/status'
import { cn } from '@/lib/utils'
import type { VerifyResult } from '@/lib/verify'

const HERO: Record<
  TrafficLight,
  {
    Icon: typeof ShieldCheck
    word: string
    frame: string
    iconBox: string
    dot: string
  }
> = {
  GREEN: {
    Icon: ShieldCheck,
    word: 'VERDE',
    frame: 'border-signal-green/50 bg-signal-green/[0.07]',
    iconBox: 'bg-signal-green text-black',
    dot: 'bg-signal-green',
  },
  YELLOW: {
    Icon: ShieldQuestion,
    word: 'AMARILLO',
    frame: 'border-signal-yellow/50 bg-signal-yellow/[0.07]',
    iconBox: 'bg-signal-yellow text-black',
    dot: 'bg-signal-yellow',
  },
  RED: {
    Icon: ShieldAlert,
    word: 'ROJO',
    frame: 'border-signal-red/50 bg-signal-red/[0.08]',
    iconBox: 'bg-signal-red text-white',
    dot: 'bg-signal-red',
  },
}

function InfoRow({
  icon: Icon,
  label,
  value,
  sub,
  mono,
}: {
  icon: typeof Building2
  label: string
  value: string
  sub?: string
  mono?: boolean
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="cc-label">{label}</dt>
        <dd className={cn('mt-0.5 text-sm text-foreground', mono && 'font-mono text-[13px]')}>{value}</dd>
        {sub ? <dd className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{sub}</dd> : null}
      </div>
    </div>
  )
}

export function VerificationResultView({ result }: { result: VerifyResult }) {
  const hero = HERO[result.status]
  const meta = STATUS_META[result.status]
  const certificate = result.certificate

  return (
    <div className="flex flex-col gap-5">
      <section
        aria-label="Resultado de la verificaciÃ³n"
        className={cn('overflow-hidden rounded-2xl border', hero.frame)}
      >
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div className={cn('flex size-12 shrink-0 items-center justify-center rounded-xl sm:size-14', hero.iconBox)}>
            <hero.Icon className="size-6 sm:size-7" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="cc-label">SemÃ¡foro CHECKCODE</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider',
                  meta.pill,
                )}
              >
                <span className={cn('size-1.5 rounded-full', hero.dot)} aria-hidden="true" />
                {hero.word}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
              {result.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{result.message}</p>
          </div>
        </div>

        {result.reasons.length > 0 ? (
          <ul
            role={result.status === 'RED' ? 'alert' : undefined}
            className={cn(
              'space-y-2 border-t px-5 py-4 text-sm leading-relaxed sm:px-6',
              result.status === 'RED'
                ? 'border-signal-red/30 bg-signal-red/10 text-foreground'
                : 'border-signal-yellow/30 bg-signal-yellow/10 text-foreground',
            )}
          >
            {result.reasons.map((reason) => (
              <li key={reason} className="flex items-start gap-2">
                <AlertTriangle
                  className={cn('mt-0.5 size-4 shrink-0', result.status === 'RED' ? 'text-signal-red' : 'text-signal-yellow')}
                  aria-hidden="true"
                />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-5 py-3 font-mono text-[11px] text-muted-foreground sm:px-6">
          <span>
            CÃ³digo <span className="text-foreground">{result.code || 'â"'}</span>
          </span>
          <span>Consulta: {fmtDateTimeUtc(result.checkedAt)}</span>
        </div>
      </section>

      {certificate ? (
        <article className="cc-panel overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <LogoHorizontal className="h-6" />
            <span className="text-right font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Certificado de origen y trazabilidad
            </span>
          </div>

          {certificate.photoUrl ? (
            <div className="relative aspect-[16/10] max-h-96 w-full overflow-hidden border-b border-border bg-black">
              <Image
                src={certificate.photoUrl}
                alt={`FotografÃ­a del producto ${certificate.productName}`}
                fill
                sizes="(max-width: 768px) 100vw, 640px"
                className="object-cover"
              />
            </div>
          ) : null}

          <div className="px-5 py-5">
            <p className="cc-label">{certificate.tradeName}</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-balance">{certificate.productName}</h2>
            <p className="mt-1.5 font-mono text-xs text-muted-foreground">
              SKU {certificate.productSku} Â· Lote {certificate.batchNumber}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{certificate.productDescription}</p>

            <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
              <InfoRow
                icon={Building2}
                label="Fabricante"
                value={certificate.legalName}
                sub={`${certificate.tradeName} Â· CUIT ${formatCuit(certificate.cuit)}`}
              />
              <InfoRow
                icon={Factory}
                label="Planta de origen"
                value={certificate.plantLocation}
                sub={certificate.plantAddress}
              />
              <InfoRow icon={FileCheck2} label="NÃºmero de lote" value={certificate.batchNumber} mono />
              <InfoRow
                icon={Calendar}
                label="ElaboraciÃ³n y vencimiento"
                value={`${fmtDate(certificate.manufactureDate)} â' ${fmtDate(certificate.expirationDate)}`}
                sub="Vigencia declarada por el fabricante en el MÃ³dulo 4"
              />
              <InfoRow
                icon={UserRound}
                label="Operario de lÃ­nea"
                value={certificate.operatorName}
                sub={`DNI ${formatDni(certificate.operatorDni)} Â· Declarado en el MÃ³dulo 4`}
              />
            </dl>

            <div className="mt-6">
              <p className="cc-label">Componentes e insumos declarados</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {certificate.components.map((component, index) => (
                  <li
                    key={`${component}-${index}`}
                    className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-foreground/90"
                  >
                    {component}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="border-t border-border bg-black px-5 py-4">
            <p className="cc-label">TelemetrÃ­a capturada Â· MÃ³dulo 5</p>
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 font-mono text-[11px] sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <Cpu className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="text-muted-foreground">Serial de silicio</dt>
                  <dd className="text-foreground">
                    {certificate.hardwarePending ? 'PENDING-HW-WEB-MODE Â· emisiÃ³n web' : certificate.piSiliconSerial}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Satellite className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="text-muted-foreground">Hora exacta de emisiÃ³n (UTC)</dt>
                  <dd className="text-foreground">{fmtDateTimeUtc(certificate.utmTimestamp)}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Satellite className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="text-muted-foreground">
                    {certificate.gpsSource === 'DEVICE'
                      ? 'GeolocalizaciÃ³n del dispositivo emisor'
                      : 'Coordenadas de la planta (MÃ³dulo 2)'}
                  </dt>
                  <dd className="text-foreground">
                    {certificate.gpsLat !== null && certificate.gpsLng !== null
                      ? `${fmtCoord(certificate.gpsLat)}, ${fmtCoord(certificate.gpsLng)}`
                      : 'No capturadas'}
                    {certificate.gpsSource === 'DEVICE' && certificate.geoAccuracyM !== null
                      ? ` Â· precisiÃ³n Â±${Math.round(certificate.geoAccuracyM)} m`
                      : ''}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Network className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div>
                  <dt className="text-muted-foreground">IP desde donde se generÃ³ el QR</dt>
                  <dd className="text-foreground">
                    {certificate.networkIp || 'â"'} Â·{' '}
                    {certificate.source === 'EDGE' ? 'Nodo Edge Raspberry Pi' : 'EmisiÃ³n web'}
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          {result.checks.length > 0 ? (
            <div className="border-t border-border px-5 py-4">
              <p className="cc-label">Controles de integridad</p>
              <ul className="mt-3 space-y-2">
                {result.checks.map((check) => (
                  <li key={check.label} className="flex items-start gap-2 text-xs leading-relaxed">
                    <span
                      className={cn(
                        'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full',
                        check.ok ? 'bg-signal-green/20 text-signal-green' : 'bg-signal-red/20 text-signal-red',
                      )}
                    >
                      {check.ok ? <Check className="size-3" aria-hidden="true" /> : <X className="size-3" aria-hidden="true" />}
                      <span className="sr-only">{check.ok ? 'Verificado' : 'No verificado'}</span>
                    </span>
                    <span className={check.ok ? 'text-muted-foreground' : 'text-foreground'}>{check.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </article>
      ) : (
        <div className="cc-panel rounded-2xl p-5 text-sm leading-relaxed text-muted-foreground">
          <p>
            {result.status === 'YELLOW'
              ? 'No se emite certificado: el cÃ³digo no estÃ¡ asociado a ninguna unidad registrada por un fabricante habilitado en CHECKCODE. Si adquiriÃ³ este producto, solicite informaciÃ³n al vendedor.'
              : 'No se pudo recuperar el certificado del producto.'}
          </p>
        </div>
      )}

      <p className="text-center font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70">
        VerificaciÃ³n en tiempo real Â· CHECKCODE App 1
      </p>
    </div>
  )
}
