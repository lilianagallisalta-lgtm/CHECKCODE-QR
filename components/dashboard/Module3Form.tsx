'use client'

import { Plus, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Field, TextArea, TextInput } from '@/components/ui/field'
import { errorMessageFrom, readJsonResponse } from '@/lib/client-utils'

type Props = {
  onCreated: () => Promise<unknown>
  onClose?: () => void
}

export function Module3Form({ onCreated, onClose }: Props) {
  const [machineCode, setMachineCode] = useState('')
  const [machineDescription, setMachineDescription] = useState('')
  const [productionLocation, setProductionLocation] = useState('')
  const [productName, setProductName] = useState('')
  const [productSku, setProductSku] = useState('')
  const [productDescription, setProductDescription] = useState('')
  const [components, setComponents] = useState<string[]>([''])
  const [authorizedPiSerial, setAuthorizedPiSerial] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function updateComponent(index: number, value: string) {
    setComponents((items) => items.map((item, itemIndex) => (itemIndex === index ? value : item)))
  }

  function addComponent() {
    setComponents((items) => (items.length >= 40 ? items : [...items, '']))
  }

  function removeComponent(index: number) {
    setComponents((items) => (items.length === 1 ? [''] : items.filter((_, itemIndex) => itemIndex !== index)))
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const response = await fetch('/api/modules/m3', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          machineCode,
          machineDescription,
          productionLocation,
          productName,
          productSku,
          productDescription,
          productComponents: components.map((item) => item.trim()).filter(Boolean),
          authorizedPiSerial: authorizedPiSerial.trim() || undefined,
        }),
      })
      const data = await readJsonResponse(response)
      if (!response.ok) {
        setError(errorMessageFrom(data, 'No se pudo crear la lÃ­nea de producciÃ³n.'))
        setBusy(false)
        return
      }
      setMachineCode('')
      setMachineDescription('')
      setProductionLocation('')
      setProductName('')
      setProductSku('')
      setProductDescription('')
      setComponents([''])
      setAuthorizedPiSerial('')
      await onCreated()
      onClose?.()
    } catch {
      setError('Error de red al crear la lÃ­nea de producciÃ³n.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Nombre del producto" htmlFor="m3-productName" required>
          <TextInput
            id="m3-productName"
            value={productName}
            onChange={(event) => setProductName(event.target.value)}
            placeholder="DenominaciÃ³n comercial inequÃ­voca"
            required
          />
        </Field>
        <Field label="SKU del producto" htmlFor="m3-productSku" required hint="Ãnico por empresa. Letras, nÃºmeros, punto, guion.">
          <TextInput
            id="m3-productSku"
            value={productSku}
            onChange={(event) => setProductSku(event.target.value.replace(/\s+/g, '-'))}
            placeholder="SKU-001"
            className="font-mono"
            required
          />
        </Field>
        <Field label="DescripciÃ³n inequÃ­voca del producto" htmlFor="m3-productDescription" required className="sm:col-span-2">
          <TextArea
            id="m3-productDescription"
            value={productDescription}
            onChange={(event) => setProductDescription(event.target.value)}
            placeholder="CaracterÃ­sticas propias y especificaciones del artÃ­culo"
            required
          />
        </Field>
        <Field label="CÃ³digo de mÃ¡quina" htmlFor="m3-machineCode" required>
          <TextInput
            id="m3-machineCode"
            value={machineCode}
            onChange={(event) => setMachineCode(event.target.value)}
            placeholder="LÃNEA-A / MÃQUINA-07"
            required
          />
        </Field>
        <Field label="Lugar / planta de producciÃ³n" htmlFor="m3-location" required>
          <TextInput
            id="m3-location"
            value={productionLocation}
            onChange={(event) => setProductionLocation(event.target.value)}
            placeholder="Nave 2 Â· Sector envasado"
            required
          />
        </Field>
        <Field label="DescripciÃ³n tÃ©cnica de la mÃ¡quina" htmlFor="m3-machineDescription" required className="sm:col-span-2">
          <TextArea
            id="m3-machineDescription"
            value={machineDescription}
            onChange={(event) => setMachineDescription(event.target.value)}
            placeholder="EspecificaciÃ³n tÃ©cnica del equipo de producciÃ³n"
            required
          />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-xs font-medium text-muted-foreground">
          Componentes, ingredientes o insumos
          <span className="ml-1 text-brand" aria-hidden="true">
            *
          </span>
        </legend>
        {components.map((component, index) => (
          <div key={index} className="flex items-center gap-2">
            <label htmlFor={`m3-component-${index}`} className="sr-only">
              Componente {index + 1}
            </label>
            <TextInput
              id={`m3-component-${index}`}
              value={component}
              onChange={(event) => updateComponent(index, event.target.value)}
              placeholder={index === 0 ? 'Ej. Harina de trigo 000' : 'Otro componente o insumo'}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => removeComponent(index)}
              aria-label={`Quitar componente ${index + 1}`}
              className="text-muted-foreground hover:text-signal-red"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        ))}
        <div>
          <Button type="button" variant="outline" size="sm" onClick={addComponent} className="gap-1.5">
            <Plus aria-hidden="true" /> Agregar componente
          </Button>
        </div>
      </fieldset>

      <Field
        label="Serial de silicio de la Raspberry Pi (opcional)"
        htmlFor="m3-piSerial"
        hint="Se puede vincular luego. Sin este dato, la emisiÃ³n funciona en modo web tolerante."
      >
        <TextInput
          id="m3-piSerial"
          value={authorizedPiSerial}
          onChange={(event) => setAuthorizedPiSerial(event.target.value.toUpperCase())}
          placeholder="10000000ABCDEF01"
          className="font-mono"
        />
      </Field>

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
          <Save aria-hidden="true" /> {busy ? 'Guardando lÃ­neaâ¦' : 'Guardar lÃ­nea de producciÃ³n'}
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
