import Link from 'next/link'
import { Logo } from '@/components/Logo'

export function TopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-black/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/dashboard" className="flex items-center" aria-label="CHECKCODE - inicio">
          <Logo variant="horizontal" priority />
        </Link>
        <div className="flex items-center gap-3 sm:gap-4">{right}</div>
      </div>
    </header>
  )
}
