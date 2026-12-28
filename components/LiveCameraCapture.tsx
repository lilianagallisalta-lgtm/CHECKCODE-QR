'use client'

import { Camera, Check, RefreshCw, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = {
  id: string
  label: string
  hint?: string
  facingMode: 'user' | 'environment'
  value: string | null
  existingUrl?: string | null
  onChange: (dataUrl: string | null) => void
  required?: boolean
}

export function LiveCameraCapture({ id, label, hint, facingMode, value, existingUrl, onChange, required }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [active, setActive] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop()
      streamRef.current = null
    }
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  useEffect(() => {
    return () => stopStream()
  }, [stopStream])

  useEffect(() => {
    if (!active) return
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream) return
    video.srcObject = stream
    video.play().catch(() => {})
    setStarting(false)
  }, [active])

  async function startCamera() {
    setError(null)
    setStarting(true)
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('unsupported')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      setActive(true)
    } catch (err) {
      const name = (err as { name?: string })?.name ?? ''
      setStarting(false)
      setActive(false)
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError('Permiso de cÃ¡mara denegado. Habilite la cÃ¡mara en el navegador para realizar esta captura en vivo.')
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') {
        setError('No se detectÃ³ ninguna cÃ¡mara disponible en este dispositivo.')
      } else if (name === 'NotReadableError') {
        setError('La cÃ¡mara estÃ¡ siendo utilizada por otra aplicaciÃ³n. CiÃ©rrela e intente nuevamente.')
      } else {
        setError('No se pudo iniciar la cÃ¡mara en vivo. Verifique los permisos del navegador.')
      }
    }
  }

  function cancel() {
    stopStream()
    setActive(false)
    setStarting(false)
  }

  function capture() {
    const video = videoRef.current
    if (!video || video.videoWidth === 0) {
      setError('La cÃ¡mara todavÃ­a no estÃ¡ lista. Espere un instante y capture nuevamente.')
      return
    }
    const maxWidth = 1280
    const scale = Math.min(1, maxWidth / video.videoWidth)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) {
      setError('No se pudo procesar la captura en este navegador.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    onChange(canvas.toDataURL('image/jpeg', 0.84))
    setError(null)
    stopStream()
    setActive(false)
  }

  const previewSrc = value || existingUrl || null
  const capturedNow = Boolean(value)

  return (
    <div className="rounded-xl border border-border bg-black p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">
            {label}
            {required ? (
              <span className="ml-1 text-brand" aria-hidden="true">
                *
              </span>
            ) : null}
          </p>
          {hint ? <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider',
            previewSrc ? 'border-brand/50 bg-brand/10 text-brand' : 'border-border text-muted-foreground',
          )}
        >
          {previewSrc ? 'Capturado' : 'Pendiente'}
        </span>
      </div>

      {active ? (
        <div className="flex flex-col gap-3">
          <div className="relative overflow-hidden rounded-lg border border-brand/40 bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              aria-label={`Vista previa de cÃ¡mara para ${label}`}
              className={cn('aspect-[4/3] w-full object-cover', facingMode === 'user' && 'scale-x-[-1]')}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-5 rounded-md border-2 border-dashed border-brand/70"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={capture} className="h-9 flex-1 gap-1.5 px-3 text-sm font-semibold">
              <Camera aria-hidden="true" /> Capturar ahora
            </Button>
            <Button type="button" variant="outline" onClick={cancel} className="h-9 gap-1.5 px-3">
              <X aria-hidden="true" /> Cancelar
            </Button>
          </div>
        </div>
      ) : previewSrc ? (
        <div className="flex flex-col gap-3">
          <img
            src={previewSrc}
            alt={`${label} capturado`}
            className="aspect-[4/3] w-full rounded-lg border border-border object-cover"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Check className="size-3.5 text-brand" aria-hidden="true" />
              {capturedNow ? 'Captura en vivo realizada en este momento.' : 'Evidencia ya registrada en TiDB Cloud.'}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={startCamera}
              disabled={starting}
              className="gap-1.5"
            >
              <RefreshCw aria-hidden="true" /> {starting ? 'Iniciandoâ¦' : 'Repetir en vivo'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-surface/60 px-4 text-center">
          <Camera className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
            Captura obligatoria en vivo con la cÃ¡mara del dispositivo. No se permite seleccionar archivos de la galerÃ­a.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startCamera}
            disabled={starting}
            className="gap-1.5"
          >
            <Camera aria-hidden="true" /> {starting ? 'Iniciando cÃ¡maraâ¦' : 'Activar cÃ¡mara'}
          </Button>
        </div>
      )}

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-xs leading-relaxed text-signal-red"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
