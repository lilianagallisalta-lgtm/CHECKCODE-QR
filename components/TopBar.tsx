import Link from 'next/link'
import type { ReactNode } from 'react'
import { LogoHorizontal } from '@/components/Logo'

export function TopBar({ right, href = '/dashboard' }: { right?: ReactNode; href?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-black/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href={href} className="flex items-center" aria-label="CHECKCODE â" inicio">
          <LogoHorizontal className="h-7" priority />
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">{right}</div>
      </div>
    </header>
  )
}
