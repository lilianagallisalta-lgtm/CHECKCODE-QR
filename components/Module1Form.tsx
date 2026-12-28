'use client'

import { FileText, Save } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { LiveCameraCapture } from '@/components/LiveCameraCapture'
import { Button } from '@/components/ui/button'
import { Field, Panel, PanelHeader, TextArea, TextInput } from '@/components/ui/field'
import type { M1Profile } from '@/lib/dashboard'
import { errorMessageFrom, fileToCompressedDataUrl, readFileAsDataUrl, readJsonResponse } from '@/lib/client-utils'

type Props = { initial: M1Profile | null }

const MAX_PDF_BYTES = 4 * 1024 * 1024

export function Module1Form({ initial }: Props) {
  const router = useRouter()
  const [fullName, setFullName] = useState(initial?.fullName ?? '')
  const [dni, setDni] = useState(initial?.dni ?? '')
  const [address, setAddress] = useState(initial?.address ?? '')
  const [personalEmail, setPersonalEmail] = useState(initial?.personalEmail ?? '')
  const [personalPhone, setPersonalPhone] = useState(initial?.personalPhone ?? '')
  const [companyRole, setCompanyRole] = useState(initial?.companyRole ?? '')

  const [dniFront, setDniFront] = useState<string | null>(null)
  const [dniBack, setDniBack] = useState<string | null>(null)
  const [selfieLive, setSelfieLive] = useState<string | null>(null)

  const [designationDoc, setDesignationDoc] = useState<string | null>(null)
  const [designationName, setDesignationName] = useState<string | null>(null)
  const [designationMime, setDesignationMime] = useState<string | null>(null)
  const [docError, setDocError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onDesignationChange(event: React.ChangeEvent<HTMLInputElement>) {
    setDocError(null)
    const file = event.target.files?.[0]
    if (!file) return
    try {
      if (file.type === 'application/pdf') {
        if (file.size > MAX_PDF_BYTES) {
          setDocError('El PDF supera el mÃ¡ximo permitido de 4 MB.')
          return
        }
        setDesignationDoc(await readFileAsDataUrl(file))
        setDesignationMime('application/pdf')
      } else if (file.type.startsWith('image/')) {
        setDesignationDoc(await fileToCompressedDataUrl(file, { maxSize: 1600, quality: 0.82 }))
        setDesignationMime('image/jpeg')
      } else {
        setDocError('Formato no permitido. Adjunte un PDF o una imagen JPEG/PNG/WebP.')
        return
      }
      setDesignationName(file.name)
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'No se pudo procesar el documento.')
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const payload: Record<string, unknown> = {
        fullName,
        dni,
        address,
        personalEmail,
        personalPhone,
        companyRole,
      }
      if (dniFront) payload.dniFront = dniFront
      if (dniBack) payload.dniBack = dniBack
      if (selfieLive) payload.selfieLive = selfieLive
      if (designationDoc) payload.designationDoc = designationDoc

      const response = await fetch('/api/modules/m1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await readJsonResponse(response)
      if (!response.ok) {
        setError(errorMessageFrom(data, 'No se pudo guardar el MÃ³dulo 1.'))
        setBusy(false)
        return
      }
      router.replace(typeof data.redirect === 'string' ? data.redirect : '/change-password')
      router.refresh()
    } catch {
      setError('Error de red al guardar el MÃ³dulo 1. Intente nuevamente.')
      setBusy(false)
    }
  }

  const hasExistingDoc = Boolean(initial?.designationDocUrl)

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <Panel className="self-start">
        <PanelHeader
          eyebrow="MÃ³dulo 1 Â· KYC"
          title="Identidad personal y representaciÃ³n"
          description="Datos rÃ­gidos del representante legal. La validez de estos datos es verificada por el fabricante en cada certificado."
        />
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label="Nombre completo" htmlFor="fullName" required className="sm:col-span-2">
            <TextInput
              id="fullName"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="name"
              placeholder="SegÃºn DNI"
              required
            />
          </Field>
          <Field label="DNI" htmlFor="dni" required hint="7 u 8 dÃ­gitos, sin puntos ni espacios.">
            <TextInput
              id="dni"
              value={dni}
              onChange={(event) => setDni(event.target.value.replace(/\D/g, '').slice(0, 8))}
              inputMode="numeric"
              placeholder="30123456"
              required
            />
          </Field>
          <Field label="FunciÃ³n o cargo en la empresa" htmlFor="companyRole" required>
            <TextInput
              id="companyRole"
              value={companyRole}
              onChange={(event) => setCompanyRole(event.target.value)}
              placeholder="Director tÃ©cnico"
              required
            />
          </Field>
          <Field label="Domicilio real" htmlFor="address" required className="sm:col-span-2">
            <TextArea
              id="address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              autoComplete="street-address"
              placeholder="Calle, nÃºmero, localidad, provincia, paÃ­s"
              required
            />
          </Field>
          <Field label="Correo electrÃ³nico personal" htmlFor="personalEmail" required>
            <TextInput
              id="personalEmail"
              type="email"
              value={personalEmail}
              onChange={(event) => setPersonalEmail(event.target.value)}
              autoComplete="email"
              placeholder="nombre@correo.com"
              required
            />
          </Field>
          <Field label="TelÃ©fono mÃ³vil personal" htmlFor="personalPhone" required hint="Formato internacional, ej. +54911...">
            <TextInput
              id="personalPhone"
              type="tel"
              value={personalPhone}
              onChange={(event) => setPersonalPhone(event.target.value)}
              autoComplete="tel"
              placeholder="+5491112345678"
              required
            />
          </Field>
        </div>
      </Panel>

      <div className="flex flex-col gap-4">
        <div>
          <p className="cc-label">ValidaciÃ³n biomÃ©trica en vivo</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Las tres capturas se toman en el momento con la cÃ¡mara del dispositivo. El navegador no ofrece selecciÃ³n de
            archivos para estas evidencias.
          </p>
        </div>

        <LiveCameraCapture
          id="dni-front"
          label="DNI frente"
          hint="Encuadre el frente del documento completo y legible."
          facingMode="environment"
          value={dniFront}
          existingUrl={initial?.dniFrontUrl}
          onChange={setDniFront}
          required
        />
        <LiveCameraCapture
          id="dni-back"
          label="DNI dorso"
          hint="Encuadre el dorso del documento completo y legible."
          facingMode="environment"
          value={dniBack}
          existingUrl={initial?.dniBackUrl}
          onChange={setDniBack}
          required
        />
        <LiveCameraCapture
          id="selfie-live"
          label="Prueba de vida facial"
          hint="Rostro descubierto, sin filtros, mirando a cÃ¡mara."
          facingMode="user"
          value={selfieLive}
          existingUrl={initial?.selfieLiveUrl}
          onChange={setSelfieLive}
          required
        />

        <div className="rounded-xl border border-border bg-black p-4">
          <p className="text-sm font-medium text-foreground">
            Documento de designaciÃ³n
            <span className="ml-1 text-brand" aria-hidden="true">
              *
            </span>
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            Acta de designaciÃ³n, poder o instrumento legal que acredita el cargo (PDF o imagen, mÃ¡ximo 4 MB).
          </p>
          <input
            id="designationDoc"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={onDesignationChange}
            aria-label="Documento de designaciÃ³n"
            className="mt-3 block w-full cursor-pointer text-xs text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground hover:file:border-brand/60"
          />
          {docError ? (
            <p role="alert" className="mt-2 text-xs text-signal-red">
              {docError}
            </p>
          ) : null}
          {designationDoc || hasExistingDoc ? (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-brand/40 bg-brand/[0.06] p-2.5">
              {designationMime?.startsWith('image/') && designationDoc ? (
                <img
                  src={designationDoc}
                  alt="Vista previa del documento de designaciÃ³n"
                  className="size-14 rounded-md border border-border object-cover"
                />
              ) : (
                <span className="flex size-14 items-center justify-center rounded-md border border-border bg-surface">
                  <FileText className="size-5 text-brand" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 text-xs">
                <p className="truncate font-medium text-foreground">
                  {designationName || 'Documento ya registrado en TiDB Cloud'}
                </p>
                {hasExistingDoc && !designationDoc ? (
                  <a
                    href={initial?.designationDocUrl ?? '#'}
                    target="_blank"
                    rel="noreferrer"
                    className="text-brand underline-offset-2 hover:underline"
                  >
                    Ver documento actual
                  </a>
                ) : (
                  <p className="text-muted-foreground">Se adjuntarÃ¡ al MÃ³dulo 1 al guardar.</p>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-sm leading-relaxed text-signal-red"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" disabled={busy} className="h-11 w-full gap-2 text-sm font-semibold">
          <Save aria-hidden="true" />
          {busy ? 'Guardando MÃ³dulo 1â¦' : 'Guardar MÃ³dulo 1 y continuar'}
        </Button>
      </div>
    </form>
  )
}
