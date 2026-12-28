'use client'

import { Crosshair, Save } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { LiveCameraCapture } from '@/components/LiveCameraCapture'
import { Button } from '@/components/ui/button'
import { Field, Panel, PanelHeader, TextArea, TextInput } from '@/components/ui/field'
import type { CompanyProfile } from '@/lib/dashboard'
import { errorMessageFrom, readJsonResponse } from '@/lib/client-utils'

type Props = { initial: CompanyProfile | null }

function formatCuitInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits
  if (digits.length <= 10) return `${digits.slice(0, 2)}-${digits.slice(2)}`
  return `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`
}

export function Module2Form({ initial }: Props) {
  const router = useRouter()
  const [tradeName, setTradeName] = useState(initial?.tradeName ?? '')
  const [legalName, setLegalName] = useState(initial?.legalName ?? '')
  const [cuit, setCuit] = useState(initial ? formatCuitInput(initial.cuit) : '')
  const [fiscalAddress, setFiscalAddress] = useState(initial?.fiscalAddress ?? '')
  const [plantAddress, setPlantAddress] = useState(initial?.plantAddress ?? '')
  const [plantLat, setPlantLat] = useState(initial ? String(initial.plantLat) : '')
  const [plantLng, setPlantLng] = useState(initial ? String(initial.plantLng) : '')
  const [corporateEmail, setCorporateEmail] = useState(initial?.corporateEmail ?? '')
  const [corporatePhone, setCorporatePhone] = useState(initial?.corporatePhone ?? '')
  const [responsibleName, setResponsibleName] = useState(initial?.responsibleName ?? '')
  const [responsibleDni, setResponsibleDni] = useState(initial?.responsibleDni ?? '')

  const [dniFront, setDniFront] = useState<string | null>(null)
  const [dniBack, setDniBack] = useState<string | null>(null)
  const [selfie, setSelfie] = useState<string | null>(null)

  const [geoBusy, setGeoBusy] = useState(false)
  const [geoMessage, setGeoMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function captureGps() {
    setGeoMessage(null)
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage('Este navegador no soporta geolocalizaciÃ³n. Ingrese las coordenadas manualmente.')
      return
    }
    setGeoBusy(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setPlantLat(position.coords.latitude.toFixed(7))
        setPlantLng(position.coords.longitude.toFixed(7))
        setGeoMessage('Coordenadas GPS capturadas del dispositivo.')
        setGeoBusy(false)
      },
      (geoError) => {
        setGeoMessage(
          geoError.code === 1
            ? 'Permiso de geolocalizaciÃ³n denegado. Ingrese las coordenadas manualmente.'
            : 'No se pudo obtener la ubicaciÃ³n GPS. Ingrese las coordenadas manualmente.',
        )
        setGeoBusy(false)
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    )
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const payload: Record<string, unknown> = {
        tradeName,
        legalName,
        cuit,
        fiscalAddress,
        plantAddress,
        plantLat,
        plantLng,
        corporateEmail,
        corporatePhone,
        responsibleName,
        responsibleDni,
      }
      if (dniFront) payload.responsibleDniFront = dniFront
      if (dniBack) payload.responsibleDniBack = dniBack
      if (selfie) payload.responsibleSelfie = selfie

      const response = await fetch('/api/modules/m2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await readJsonResponse(response)
      if (!response.ok) {
        setError(errorMessageFrom(data, 'No se pudo guardar el MÃ³dulo 2.'))
        setBusy(false)
        return
      }
      router.replace(typeof data.redirect === 'string' ? data.redirect : '/dashboard')
      router.refresh()
    } catch {
      setError('Error de red al guardar el MÃ³dulo 2. Intente nuevamente.')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <Panel>
        <PanelHeader
          eyebrow="MÃ³dulo 2 Â· KYB"
          title="Empresa, instalaciones y responsable"
          description="Identidad jurÃ­dica, fiscal y geogrÃ¡fica de la organizaciÃ³n fabricante. Las coordenadas de la planta definen la geocerca de validaciÃ³n del semÃ¡foro."
        />
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label="Nombre comercial" htmlFor="tradeName" required>
            <TextInput
              id="tradeName"
              value={tradeName}
              onChange={(event) => setTradeName(event.target.value)}
              placeholder="Marca comercial"
              required
            />
          </Field>
          <Field label="RazÃ³n social" htmlFor="legalName" required>
            <TextInput
              id="legalName"
              value={legalName}
              onChange={(event) => setLegalName(event.target.value)}
              placeholder="DenominaciÃ³n legal registrada"
              required
            />
          </Field>
          <Field label="CUIT" htmlFor="cuit" required hint="11 dÃ­gitos validados por algoritmo MÃ³dulo 11.">
            <TextInput
              id="cuit"
              value={cuit}
              onChange={(event) => setCuit(formatCuitInput(event.target.value))}
              inputMode="numeric"
              placeholder="30-71234567-8"
              required
            />
          </Field>
          <Field label="Correo institucional" htmlFor="corporateEmail" required>
            <TextInput
              id="corporateEmail"
              type="email"
              value={corporateEmail}
              onChange={(event) => setCorporateEmail(event.target.value)}
              placeholder="contacto@empresa.com"
              required
            />
          </Field>
          <Field label="TelÃ©fono de la empresa" htmlFor="corporatePhone" required>
            <TextInput
              id="corporatePhone"
              type="tel"
              value={corporatePhone}
              onChange={(event) => setCorporatePhone(event.target.value)}
              placeholder="+5491112345678"
              required
            />
          </Field>
          <Field label="Domicilio fiscal" htmlFor="fiscalAddress" required className="sm:col-span-2">
            <TextArea
              id="fiscalAddress"
              value={fiscalAddress}
              onChange={(event) => setFiscalAddress(event.target.value)}
              placeholder="Domicilio declarado ante el organismo tributario"
              required
            />
          </Field>
          <Field label="Domicilio de las instalaciones productivas" htmlFor="plantAddress" required className="sm:col-span-2">
            <TextArea
              id="plantAddress"
              value={plantAddress}
              onChange={(event) => setPlantAddress(event.target.value)}
              placeholder="DirecciÃ³n fÃ­sica de la planta o establecimiento"
              required
            />
          </Field>
          <Field label="Latitud de la planta" htmlFor="plantLat" required hint="WGS84, por ejemplo -34.6036840">
            <TextInput
              id="plantLat"
              value={plantLat}
              onChange={(event) => setPlantLat(event.target.value)}
              inputMode="decimal"
              placeholder="-34.6036840"
              required
            />
          </Field>
          <Field label="Longitud de la planta" htmlFor="plantLng" required hint="WGS84, por ejemplo -58.3815590">
            <TextInput
              id="plantLng"
              value={plantLng}
              onChange={(event) => setPlantLng(event.target.value)}
              inputMode="decimal"
              placeholder="-58.3815590"
              required
            />
          </Field>
          <div className="sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              onClick={captureGps}
              disabled={geoBusy}
              className="h-9 gap-2 px-3 text-xs"
            >
              <Crosshair aria-hidden="true" />
              {geoBusy ? 'Obteniendo ubicaciÃ³nâ¦' : 'Capturar GPS del dispositivo'}
            </Button>
            {geoMessage ? <p className="mt-2 text-xs text-muted-foreground">{geoMessage}</p> : null}
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHeader
          eyebrow="Responsable del establecimiento"
          title="Identidad biomÃ©trica en vivo"
          description="Persona a cargo de la planta. Las capturas se realizan en el momento con la cÃ¡mara del dispositivo."
        />
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label="Nombre completo del responsable" htmlFor="responsibleName" required>
            <TextInput
              id="responsibleName"
              value={responsibleName}
              onChange={(event) => setResponsibleName(event.target.value)}
              required
            />
          </Field>
          <Field label="DNI del responsable" htmlFor="responsibleDni" required>
            <TextInput
              id="responsibleDni"
              value={responsibleDni}
              onChange={(event) => setResponsibleDni(event.target.value.replace(/\D/g, '').slice(0, 8))}
              inputMode="numeric"
              placeholder="30123456"
              required
            />
          </Field>
          <LiveCameraCapture
            id="resp-dni-front"
            label="DNI frente del responsable"
            facingMode="environment"
            value={dniFront}
            existingUrl={initial?.responsibleDniFrontUrl}
            onChange={setDniFront}
            required
          />
          <LiveCameraCapture
            id="resp-dni-back"
            label="DNI dorso del responsable"
            facingMode="environment"
            value={dniBack}
            existingUrl={initial?.responsibleDniBackUrl}
            onChange={setDniBack}
            required
          />
          <LiveCameraCapture
            id="resp-selfie"
            label="FotografÃ­a en vivo del responsable"
            hint="Tomada en planta, rostro descubierto."
            facingMode="user"
            value={selfie}
            existingUrl={initial?.responsibleSelfieUrl}
            onChange={setSelfie}
            required
          />
        </div>
      </Panel>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-sm leading-relaxed text-signal-red"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={busy} className="h-11 w-full gap-2 text-sm font-semibold sm:w-auto sm:self-end sm:px-6">
        <Save aria-hidden="true" />
        {busy ? 'Guardando MÃ³dulo 2â¦' : 'Guardar MÃ³dulo 2 y acceder al panel'}
      </Button>
    </form>
  )
}
