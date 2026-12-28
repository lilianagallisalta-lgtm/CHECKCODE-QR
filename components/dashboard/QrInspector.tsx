'use client'

import { Camera, ExternalLink, ImageUp, Keyboard, Loader2, ScanLine, Square } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { VerificationResultView } from '@/components/VerificationResultView'
import { Button } from '@/components/ui/button'
import { TextInput } from '@/components/ui/field'
import { cn } from '@/lib/utils'
import type { VerifyResult } from '@/lib/verify'

type Mode = 'camera' | 'file' | 'manual'

const MODES: Array<{ id: Mode; label: string; Icon: typeof Camera }> = [
  { id: 'camera', label: 'CÃ¡mara en vivo', Icon: Camera },
  { id: 'file', label: 'Subir fotografÃ­a', Icon: ImageUp },
  { id: 'manual', label: 'CÃ³digo manual', Icon: Keyboard },
]

export function extractQrCode(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  if (/^[0-9A-Za-z]{14}$/.test(trimmed)) return trimmed
  try {
    const url = new URL(trimmed)
    const match = /\/v\/([0-9A-Za-z]{14})\/?$/.exec(url.pathname)
    if (match) return match[1]
  } catch {
    // El contenido no es una URL; se intenta extraer un identificador embebido.
  }
  const loose = /\/v\/([0-9A-Za-z]{6,20})/.exec(trimmed)
  return loose ? loose[1] : null
}

async function loadScanner() {
  const mod = await import('html5-qrcode')
  const ctor =
    mod.Html5Qrcode ??
    (mod as unknown as { default?: { Html5Qrcode?: typeof mod.Html5Qrcode } }).default?.Html5Qrcode
  if (!ctor) throw new Error('scanner-unavailable')
  return ctor
}

export function QrInspector() {
  const [mode, setMode] = useState<Mode>('camera')
  const [scanning, setScanning] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [manualCode, setManualCode] = useState('')
  const scannerRef = useRef<InstanceType<Awaited<ReturnType<typeof loadScanner>>> | null>(null)

  const stopScanner = useCallback(async () => {
    const scanner = scannerRef.current
    scannerRef.current = null
    if (scanner) {
      try {
        await scanner.stop()
        scanner.clear()
      } catch {
        // El escÃ¡ner pudo detenerse al desmontar el componente.
      }
    }
    setScanning(false)
  }, [])

  useEffect(() => {
    return () => {
      void stopScanner()
    }
  }, [stopScanner])

  useEffect(() => {
    if (mode !== 'camera') void stopScanner()
  }, [mode, stopScanner])

  async function inspect(code: string) {
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const response = await fetch(`/api/verify/${encodeURIComponent(code)}`, { cache: 'no-store' })
      const data = (await response.json()) as VerifyResult & { error?: string }
      if (!response.ok) {
        setError(data.error || 'No se pudo consultar el motor de verificaciÃ³n.')
        return
      }
      setResult(data)
    } catch {
      setError('Error de red al consultar la verificaciÃ³n.')
    } finally {
      setLoading(false)
    }
  }

  function handleDecoded(text: string) {
    const code = extractQrCode(text)
    if (!code) {
      setResult(null)
      setError(`El contenido decodificado no corresponde a un cÃ³digo CHECKCODE: "${text.slice(0, 100)}"`)
      return
    }
    void inspect(code)
  }

  async function startScanner() {
    setError(null)
    try {
      const Html5Qrcode = await loadScanner()
      const container = document.getElementById('cc-qr-scanner')
      if (!container) return
      container.innerHTML = ''
      const scanner = new Html5Qrcode('cc-qr-scanner', { verbose: false })
      scannerRef.current = scanner
      setScanning(true)
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 200, height: 200 } },
        (decodedText) => {
          void stopScanner()
          handleDecoded(decodedText)
        },
        () => {},
      )
    } catch (err) {
      scannerRef.current = null
      setScanning(false)
      const message = err instanceof Error ? err.message : ''
      setError(
        /NotAllowedError|Permission|denied/i.test(message)
          ? 'Permiso de cÃ¡mara denegado para el escÃ¡ner QR. Habilite la cÃ¡mara o utilice la carga de fotografÃ­a.'
          : 'No se pudo iniciar el escÃ¡ner con cÃ¡mara. Verifique los permisos o use la carga de fotografÃ­a.',
      )
    }
  }

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError(null)
    setResult(null)
    if (!file.type.startsWith('image/')) {
      setError('Seleccione una fotografÃ­a (JPEG, PNG o WebP) que contenga el cÃ³digo QR.')
      return
    }
    try {
      const Html5Qrcode = await loadScanner()
      const scanner = new Html5Qrcode('cc-qr-file-region', { verbose: false })
      const text = await scanner.scanFile(file, false)
      try {
        scanner.clear()
      } catch {
        // Limpieza del contenedor auxiliar.
      }
      handleDecoded(text)
    } catch {
      setError('No se pudo detectar un cÃ³digo QR en la imagen. Use una foto nÃ­tida que incluya el QR completo.')
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="MÃ©todo de lectura del cÃ³digo QR">
        {MODES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={mode === id}
            onClick={() => {
              setMode(id)
              setError(null)
            }}
            className={cn(
              'inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors',
              mode === id
                ? 'border-brand/60 bg-brand/10 text-brand'
                : 'border-border bg-surface text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {mode === 'camera' ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {!scanning ? (
              <Button type="button" onClick={startScanner} className="h-9 gap-2 px-4 text-sm font-semibold">
                <ScanLine aria-hidden="true" /> Iniciar escÃ¡ner
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => void stopScanner()} className="h-9 gap-2 px-4 text-sm">
                <Square aria-hidden="true" /> Detener escÃ¡ner
              </Button>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Apunte la cÃ¡mara al cÃ³digo QR impreso en el producto. La lectura es local en el navegador.
            </p>
          </div>
          <div
            id="cc-qr-scanner"
            className={cn(
              'mx-auto w-full max-w-sm overflow-hidden rounded-xl border border-border bg-black',
              scanning ? 'min-h-64 border-brand/50' : 'hidden',
            )}
          />
        </div>
      ) : null}

      {mode === 'file' ? (
        <div className="flex flex-col gap-3">
          <label
            htmlFor="cc-qr-file"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-black px-4 py-8 text-center text-sm text-muted-foreground transition-colors hover:border-brand/50 hover:text-foreground"
          >
            <ImageUp className="size-5" aria-hidden="true" />
            <span>Haga clic para subir una fotografÃ­a del QR</span>
            <span className="text-xs text-muted-foreground/80">JPEG, PNG o WebP</span>
          </label>
          <input
            id="cc-qr-file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onFileChange}
            className="sr-only"
          />
          <div id="cc-qr-file-region" className="hidden" aria-hidden="true" />
        </div>
      ) : null}

      {mode === 'manual' ? (
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault()
            const code = extractQrCode(manualCode)
            if (!code) {
              setResult(null)
              setError('Ingrese un cÃ³digo CHECKCODE de 14 caracteres o una URL /v/[cÃ³digo].')
              return
            }
            void inspect(code)
          }}
        >
          <label htmlFor="cc-manual-code" className="sr-only">
            CÃ³digo CHECKCODE
          </label>
          <TextInput
            id="cc-manual-code"
            value={manualCode}
            onChange={(event) => setManualCode(event.target.value)}
            placeholder="CÃ³digo de 14 caracteres o https://â¦/v/cÃ³digo"
            className="font-mono sm:flex-1"
          />
          <Button type="submit" className="h-10 gap-2 px-4 text-sm font-semibold sm:h-auto">
            Inspeccionar
          </Button>
        </form>
      ) : null}

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Consultando el motor de verificaciÃ³nâ¦
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-sm leading-relaxed text-signal-red"
        >
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="cc-label">Resultado del inspector</p>
            <a
              href={`/v/${result.code}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-brand underline-offset-2 hover:underline"
            >
              Abrir pÃ¡gina pÃºblica /v/{result.code} <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          </div>
          <VerificationResultView result={result} />
        </div>
      ) : null}
    </div>
  )
}
