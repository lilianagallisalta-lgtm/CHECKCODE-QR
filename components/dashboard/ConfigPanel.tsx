'use client'

import {
  BadgeCheck,
  Building2,
  Factory,
  FileText,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel, PanelHeader } from '@/components/ui/field'
import type { DashboardData } from '@/lib/dashboard'
import { fmtCoord, fmtDate, fmtNumber, formatCuit, formatDni } from '@/lib/format'
import { STATUS_META } from '@/lib/status'
import { cn } from '@/lib/utils'
import { CopyableCode } from './CopyableCode'
import { Module3Form } from './Module3Form'
import { Module4Form } from './Module4Form'

type Props = {
  data: DashboardData
  mutate: () => Promise<unknown>
  onGoModule5: (batchId: number) => void
}

function DataLine({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="cc-label">{label}</dt>
      <dd className={cn('mt-0.5 break-words text-sm text-foreground', mono && 'font-mono text-[13px]')}>{value}</dd>
    </div>
  )
}

export function ConfigPanel({ data, mutate, onGoModule5 }: Props) {
  const { profile, company, lines, batches } = data
  const [showM3Form, setShowM3Form] = useState(lines.length === 0)
  const [showM4Form, setShowM4Form] = useState(false)

  async function handleBatchCreated(batchId: number) {
    setShowM4Form(false)
    await mutate()
    onGoModule5(batchId)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel as="article">
          <PanelHeader
            eyebrow="MÃ³dulo 1 Â· KYC"
            title={profile.fullName || profile.username}
            description={`${profile.companyRole || 'Representante legal'} Â· Usuario ${profile.username}`}
            action={
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1 rounded-full border border-brand/40 bg-brand/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-brand sm:inline-flex">
                  <BadgeCheck className="size-3" aria-hidden="true" /> Verificado
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  render={<Link href="/onboarding" />}
                  nativeButton={false}
                >
                  <Pencil aria-hidden="true" /> Editar
                </Button>
              </div>
            }
          />
          <dl className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <DataLine label="DNI" value={formatDni(profile.dni)} mono />
            <DataLine label="Correo personal" value={profile.personalEmail} />
            <DataLine label="TelÃ©fono personal" value={profile.personalPhone} mono />
            <DataLine label="Cargo" value={profile.companyRole} />
            <div className="sm:col-span-2">
              <DataLine label="Domicilio real" value={profile.address} />
            </div>
          </dl>
          <div className="flex flex-wrap items-center gap-3 border-t border-border px-5 py-3">
            {profile.dniFrontUrl ? (
              <img
                src={profile.dniFrontUrl}
                alt="DNI frente registrado"
                className="h-12 w-16 rounded-md border border-border object-cover"
              />
            ) : null}
            {profile.dniBackUrl ? (
              <img
                src={profile.dniBackUrl}
                alt="DNI dorso registrado"
                className="h-12 w-16 rounded-md border border-border object-cover"
              />
            ) : null}
            {profile.selfieLiveUrl ? (
              <img
                src={profile.selfieLiveUrl}
                alt="Prueba de vida facial registrada"
                className="h-12 w-12 rounded-md border border-border object-cover"
              />
            ) : null}
            {profile.designationDocUrl ? (
              <a
                href={profile.designationDocUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-black px-2.5 py-1.5 text-xs text-muted-foreground hover:border-brand/50 hover:text-foreground"
              >
                <FileText className="size-3.5" aria-hidden="true" /> Documento de designaciÃ³n
              </a>
            ) : null}
          </div>
        </Panel>

        <Panel as="article">
          {company ? (
            <>
              <PanelHeader
                eyebrow="MÃ³dulo 2 Â· KYB"
                title={company.tradeName}
                description={`${company.legalName} Â· CUIT ${formatCuit(company.cuit)}`}
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    render={<Link href="/onboarding/empresa" />}
                    nativeButton={false}
                  >
                    <Pencil aria-hidden="true" /> Editar
                  </Button>
                }
              />
              <dl className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <DataLine label="Domicilio fiscal" value={company.fiscalAddress} />
                </div>
                <DataLine label="Instalaciones productivas" value={company.plantAddress} />
                <DataLine
                  label="Geocerca de la planta (WGS84)"
                  value={`${fmtCoord(company.plantLat)}, ${fmtCoord(company.plantLng)}`}
                  mono
                />
                <DataLine label="Correo institucional" value={company.corporateEmail} />
                <DataLine label="TelÃ©fono de la empresa" value={company.corporatePhone} mono />
                <DataLine
                  label="Responsable del establecimiento"
                  value={`${company.responsibleName} Â· DNI ${formatDni(company.responsibleDni)}`}
                />
                <div className="flex items-end gap-2">
                  <img
                    src={company.responsibleDniFrontUrl}
                    alt="DNI frente del responsable"
                    className="h-11 w-14 rounded-md border border-border object-cover"
                  />
                  <img
                    src={company.responsibleDniBackUrl}
                    alt="DNI dorso del responsable"
                    className="h-11 w-14 rounded-md border border-border object-cover"
                  />
                  <img
                    src={company.responsibleSelfieUrl}
                    alt="FotografÃ­a en vivo del responsable"
                    className="h-11 w-11 rounded-md border border-border object-cover"
                  />
                </div>
              </dl>
            </>
          ) : (
            <div className="p-6">
              <p className="cc-label">MÃ³dulo 2 Â· KYB</p>
              <h2 className="mt-1 text-base font-semibold">Empresa pendiente de registro</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Complete la identidad jurÃ­dica y las coordenadas de la planta para habilitar lÃ­neas y lotes.
              </p>
              <Button
                className="mt-4 gap-1.5"
                render={<Link href="/onboarding/empresa" />}
                nativeButton={false}
              >
                <Building2 aria-hidden="true" /> Completar MÃ³dulo 2
              </Button>
            </div>
          )}
        </Panel>
      </div>

      <Panel>
        <PanelHeader
          eyebrow="MÃ³dulo 3 Â· Datos estÃ¡ticos 1 a N"
          title="LÃ­neas de producciÃ³n y productos"
          description="Cada lÃ­nea vincula mÃ¡quina, planta, producto, componentes y el hardware Raspberry Pi autorizado."
          action={
            <Button
              variant={showM3Form ? 'ghost' : 'outline'}
              size="sm"
              className="gap-1.5"
              onClick={() => setShowM3Form((value) => !value)}
            >
              {showM3Form ? 'Cerrar formulario' : 'Nueva lÃ­nea'}
              {!showM3Form ? <Plus aria-hidden="true" /> : null}
            </Button>
          }
        />
        <div className="flex flex-col gap-5 p-5">
          {showM3Form ? (
            <div className="rounded-xl border border-border bg-black p-4">
              <p className="cc-label mb-4">Alta de configuraciÃ³n estÃ¡tica</p>
              <Module3Form onCreated={mutate} onClose={() => setShowM3Form(false)} />
            </div>
          ) : null}

          {lines.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
              AÃºn no hay lÃ­neas configuradas. Cree la primera para poder abrir lotes diarios y emitir cÃ³digos QR.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {lines.map((line) => (
                <article key={line.id} className="rounded-xl border border-border bg-black p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground">{line.productName}</h3>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        SKU {line.productSku} Â· {line.machineCode}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      <Factory className="size-3" aria-hidden="true" /> {fmtNumber(line.batchCount)} lotes
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{line.productDescription}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {line.productComponents.map((component, index) => (
                      <li
                        key={`${component}-${index}`}
                        className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-foreground/90"
                      >
                        {component}
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="cc-label">MÃ¡quina</dt>
                      <dd className="mt-1 leading-relaxed text-muted-foreground">{line.machineDescription}</dd>
                    </div>
                    <div>
                      <dt className="cc-label">Planta / sector</dt>
                      <dd className="mt-1 flex items-start gap-1 leading-relaxed text-muted-foreground">
                        <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                        {line.productionLocation}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="cc-label">Serial de silicio Raspberry Pi</dt>
                      <dd className="mt-1">
                        {line.authorizedPiSerial ? (
                          <CopyableCode value={line.authorizedPiSerial} label="Copiar serial de silicio" />
                        ) : (
                          <span className="text-muted-foreground">Sin hardware vinculado Â· modo web tolerante</span>
                        )}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="cc-label">Clave de nodo Edge (x-edge-key)</dt>
                      <dd className="mt-1">
                        <CopyableCode value={line.edgeKey} label="Copiar clave de nodo Edge" />
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          eyebrow="MÃ³dulo 4 Â· Datos semirrÃ­gidos"
          title="Lotes diarios y evidencia fotogrÃ¡fica"
          description="Apertura de turno antes de iniciar la producciÃ³n: lote, cantidad planificada, operario, fechas y foto del producto."
          action={
            <Button
              variant={showM4Form ? 'ghost' : 'outline'}
              size="sm"
              className="gap-1.5"
              disabled={lines.length === 0}
              onClick={() => setShowM4Form((value) => !value)}
            >
              {showM4Form ? 'Cerrar formulario' : 'Abrir lote'}
              {!showM4Form ? <Plus aria-hidden="true" /> : null}
            </Button>
          }
        />
        <div className="flex flex-col gap-5 p-5">
          {showM4Form ? (
            <div className="rounded-xl border border-border bg-black p-4">
              <p className="cc-label mb-4">Apertura de turno / lote</p>
              <Module4Form lines={lines} onCreated={handleBatchCreated} onClose={() => setShowM4Form(false)} />
            </div>
          ) : null}

          {batches.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
              No hay lotes abiertos todavÃ­a.{' '}
              {lines.length === 0 ? 'Primero configure una lÃ­nea de producciÃ³n.' : 'Abra el primer lote diario para comenzar.'}
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-border font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2.5">Lote</th>
                    <th scope="col" className="px-3 py-2.5">Producto</th>
                    <th scope="col" className="px-3 py-2.5">ElaboraciÃ³n</th>
                    <th scope="col" className="px-3 py-2.5">Vencimiento</th>
                    <th scope="col" className="px-3 py-2.5 text-right">Plan / emitidas</th>
                    <th scope="col" className="px-3 py-2.5">Estado</th>
                    <th scope="col" className="px-3 py-2.5 text-right">AcciÃ³n</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {batches.map((batch) => (
                    <tr key={batch.id} className="align-middle">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <img
                            src={batch.productPhotoUrl}
                            alt={`FotografÃ­a del producto ${batch.productName}`}
                            className="size-8 rounded-md border border-border object-cover"
                          />
                          <span className="font-mono text-[11px] text-foreground">{batch.batchNumber}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">{batch.productName}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">{fmtDate(batch.manufactureDate)}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-muted-foreground">{fmtDate(batch.expirationDate)}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-[11px] text-foreground">
                        {fmtNumber(batch.plannedQuantity)} / {fmtNumber(batch.emittedCount)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider',
                            STATUS_META[batch.batchStatus].pill,
                          )}
                        >
                          <span className={cn('size-1.5 rounded-full', STATUS_META[batch.batchStatus].dot)} aria-hidden="true" />
                          {STATUS_META[batch.batchStatus].label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Button type="button" variant="outline" size="xs" onClick={() => onGoModule5(batch.id)}>
                          Emitir QR
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Panel>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 text-brand" aria-hidden="true" />
        <span>
          Los datos de los MÃ³dulos 1 y 2 son rÃ­gidos y se almacenan una sola vez; los lotes del MÃ³dulo 4 se cargan en cada
          turno. Al abrir un lote, el flujo avanza al MÃ³dulo 5 para capturar geolocalizaciÃ³n, hora e IP y emitir el QR.
        </span>
      </div>
    </div>
  )
}
