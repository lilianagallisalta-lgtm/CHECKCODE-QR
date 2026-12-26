import Image from 'next/image'
import { cn } from '@/lib/utils'

export function LogoVertical({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/logos/checkcode-vertical.png"
      alt="CHECKCODE"
      width={1020}
      height={742}
      priority={priority}
      className={cn('h-auto w-48 select-none', className)}
    />
  )
}

export function LogoHorizontal({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/logos/checkcode-horizontal.png"
      alt="CHECKCODE"
      width={1621}
      height={440}
      priority={priority}
      className={cn('h-7 w-auto select-none', className)}
    />
  )
}
