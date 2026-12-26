'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

export function CopyableCode({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={label || 'Copiar'}
      className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-border bg-black px-2 py-1 font-mono text-[11px] text-foreground/90 transition-colors hover:border-brand/50"
    >
      <span className="truncate">{value}</span>
      {copied ? (
        <Check className="size-3 shrink-0 text-brand" aria-hidden="true" />
      ) : (
        <Copy className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <span className="sr-only">{copied ? 'Copiado al portapapeles' : label || 'Copiar'}</span>
    </button>
  )
}
