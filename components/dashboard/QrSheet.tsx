'use client'

import { Download, Printer, X } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

export type GeneratedQr = {
  code: string
  url: string
  productName: string
  batchNumber: string
  piSiliconSerial: string
}

export function QrSheet({ units, onClose }: { units: GeneratedQr[]; onClose?: () => void }) {
  const [qrMap, setQrMap] = useState<Record<string, string>>({})

  useEffect(() => {
    let cancelled = false
    Promise.all(
      units.map((unit) =>
        QRCode.toDataURL(unit.url, {
          width: 512,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#000000', light: '#FFFFFF' },
        }),
      ),
    )
      .then((urls) => {
        if (!cancelled) setQrMap(Object.fromEntries(units.map((unit, index) => [unit.code, urls[index]])))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [units])

  return (
    <div className="mt-4 rounded-xl border border-border bg-surface/60 p-3">
      <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="cc-label">CÃ³digos emitidos Â· {units.length}</p>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5">
            <Printer aria-hidden="true" /> Imprimir hoja
          </Button>
          {onClose ? (
            <Button type="button" variant="ghost" size="sm" onClick={onClose} className="gap-1.5">
              <X aria-hidden="true" /> Cerrar
            </Button>
          ) : null}
        </div>
      </div>

      <div className="print-area grid grid-cols-2 gap-3 sm:grid-cols-3">
        {units.map((unit) => {
          const dataUrl = qrMap[unit.code]
          return (
            <figure key={unit.code} className="flex flex-col gap-2 rounded-lg border border-border bg-white p-3 text-black">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-black/60">
                  CHECKCODE
                </span>
                <span className="rounded-sm bg-[#76D700] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-black">
                  Certificado
                </span>
              </div>
              {dataUrl ? (
                <img src={dataUrl} alt={`CÃ³digo QR con identificador ${unit.code}`} className="aspect-square w-full" />
              ) : (
                <div className="aspect-square w-full animate-pulse rounded bg-black/10" aria-hidden="true" />
              )}
              <figcaption className="flex flex-col gap-0.5">
                <span className="truncate text-xs font-semibold text-black">{unit.productName}</span>
                <span className="font-mono text-[10px] text-black/70">Lote {unit.batchNumber}</span>
                <span className="break-all font-mono text-[10px] font-bold text-black">{unit.code}</span>
              </figcaption>
              <a
                href={dataUrl || '#'}
                download={`CHECKCODE-${unit.code}.png`}
                className="no-print inline-flex items-center justify-center gap-1 rounded-md border border-black/20 px-2 py-1 text-[11px] font-medium text-black hover:bg-black/5"
              >
                <Download className="size-3" aria-hidden="true" /> Descargar PNG
              </a>
            </figure>
          )
        })}
      </div>
    </div>
  )
}
