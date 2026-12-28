'use client'

import { Camera, Save } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, SelectInput, TextInput } from '@/components/ui/field'
import { errorMessageFrom, fileToCompressedDataUrl, readJsonResponse } from '@/lib/client-utils'
import type { ProductionLine } from '@/lib/dashboard'

type Props = {
  lines: ProductionLine[]
  onCreated: (batchId: number) => Promise<unknown>
  onClose?: () => void
}

function isoToday(): string {
  return new Date().toISOString().slice(0, 10)
}

function isoNextYear(): string {
  const now = new Date()
  const next = new Date(Date.UTC(now.getUTCFullYear() + 1, now.getUTCMonth(), now.getUTCDate()))
  return next.toISOString().slice(0, 10)
}

export function Module4Form({ lines, onCreated, onClose }: Props) {
  const [lineId, setLineId] = useState<string>(lines[0] ? String(lines[0].id) : '')
  const [batchNumber, setBatchNumber] = useState('')
  const [plannedQuantity, setPlannedQuantity] = useState('')
  const [operatorName, setOperatorName] = useState('')
  const [operatorDni, setOperatorDni] = useState('')
  const [manufactureDate, setManufactureDate] = useState(isoToday())
  const [expirationDate, setExpirationDate] = useState(isoNextYear())
  const [productPhoto, setProductPhoto] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onPhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    setPhotoError(null)
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setPhotoError('La fotografÃ­a del producto debe ser una imagen JPEG, PNG o WebP.')
      return
    }
    try {
      setProductPhoto(await fileToCompressedDataUrl(file, { maxSize: 1400, quality: 0.82 }))
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'No se pudo procesar la fotografÃ­a.')
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!productPhoto) {
      setError('La fotografÃ­a del producto es obligatoria para abrir el lote.')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/modules/m4', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lineId: Number(lineId),
          batchNumber,
          plannedQuantity,
          operatorName,
          operatorDni,
          manufactureDate,
          expirationDate,
          productPhoto,
        }),
      })
      const data = await readJsonResponse(response)
      if (!response.ok) {
        setError(errorMessageFrom(data, 'No se pudo abrir el lote diario.'))
        setBusy(false)
        return
      }
      const batchId = Number(data.batchId)
      if (!Number.isInteger(batchId) || batchId <= 0) {
        setError('El lote se guardÃ³, pero no se recibiÃ³ su identificador. Recargue el panel para continuar al MÃ³dulo 5.')
        setBusy(false)
        return
      }
      setBatchNumber('')
      setPlannedQuantity('')
      setOperatorName('')
      setOperatorDni('')
      setProductPhoto(null)
      await onCreated(batchId)
      onClose?.()
    } catch {
      setError('Error de red al abrir el lote.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="LÃ­nea de producciÃ³n (MÃ³dulo 3)" htmlFor="m4-line" required className="sm:col-span-2">
          <SelectInput id="m4-line" value={lineId} onChange={(event) => setLineId(event.target.value)} required>
            {lines.map((line) => (
              <option key={line.id} value={line.id}>
                {line.productName} Â· {line.productSku} Â· {line.machineCode}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field label="NÃºmero de lote" htmlFor="m4-batchNumber" required>
          <TextInput
            id="m4-batchNumber"
            value={batchNumber}
            onChange={(event) => setBatchNumber(event.target.value)}
            placeholder="L-2026-001"
            className="font-mono"
            required
          />
        </Field>
        <Field label="Cantidad planificada de unidades" htmlFor="m4-planned" required>
          <TextInput
            id="m4-planned"
            type="number"
            min={1}
            max={1000000}
            step={1}
            value={plannedQuantity}
            onChange={(event) => setPlannedQuantity(event.target.value)}
            placeholder="50000"
            inputMode="numeric"
            required
          />
        </Field>
        <Field label="Operario que manipula la lÃ­nea" htmlFor="m4-operatorName" required>
          <TextInput
            id="m4-operatorName"
            value={operatorName}
            onChange={(event) => setOperatorName(event.target.value)}
            required
          />
        </Field>
        <Field label="DNI del operario" htmlFor="m4-operatorDni" required>
          <TextInput
            id="m4-operatorDni"
            value={operatorDni}
            onChange={(event) => setOperatorDni(event.target.value.replace(/\D/g, '').slice(0, 8))}
            inputMode="numeric"
            required
          />
        </Field>
        <Field label="Fecha de elaboraciÃ³n" htmlFor="m4-manufacture" required>
          <TextInput
            id="m4-manufacture"
            type="date"
            value={manufactureDate}
            onChange={(event) => setManufactureDate(event.target.value)}
            required
          />
        </Field>
        <Field label="Fecha de vencimiento" htmlFor="m4-expiration" required hint="Debe ser posterior a la elaboraciÃ³n.">
          <TextInput
            id="m4-expiration"
            type="date"
            value={expirationDate}
            onChange={(event) => setExpirationDate(event.target.value)}
            min={manufactureDate}
            required
          />
        </Field>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">
          FotografÃ­a del producto trabajado en el lote
          <span className="ml-1 text-brand" aria-hidden="true">
            *
          </span>
        </p>
        <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-black p-3 sm:flex-row sm:items-center">
          {productPhoto ? (
            <img
              src={productPhoto}
              alt="Vista previa de la fotografÃ­a del producto"
              className="h-24 w-32 rounded-md border border-border object-cover"
            />
          ) : (
            <span className="flex h-24 w-32 items-center justify-center rounded-md border border-border bg-surface">
              <Camera className="size-5 text-muted-foreground" aria-hidden="true" />
            </span>
          )}
          <div className="flex-1">
            <input
              id="m4-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={onPhotoChange}
              aria-label="FotografÃ­a del producto"
              className="block w-full cursor-pointer text-xs text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground hover:file:border-brand/60"
            />
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Esta imagen se muestra en el certificado pÃºblico del producto. Se comprime automÃ¡ticamente antes de subirla.
            </p>
            {photoError ? (
              <p role="alert" className="mt-1 text-xs text-signal-red">
                {photoError}
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-sm leading-relaxed text-signal-red"
        >
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={busy} className="h-10 gap-2 px-4 text-sm font-semibold">
          <Save aria-hidden="true" /> {busy ? 'Abriendo loteâ¦' : 'Abrir lote diario'}
        </Button>
        {onClose ? (
          <Button type="button" variant="ghost" size="sm" onClick={onClose} className="h-10 px-3 text-sm">
            Cancelar
          </Button>
        ) : null}
      </div>
    </form>
  )
}
