import { DbErrorNotice } from '@/components/DbErrorNotice'
import { LogoVertical } from '@/components/Logo'

export function DbOfflineScreen() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-background px-4 py-10">
      <LogoVertical className="w-44" priority />
      <div className="w-full max-w-md">
        <DbErrorNotice />
      </div>
    </main>
  )
}
