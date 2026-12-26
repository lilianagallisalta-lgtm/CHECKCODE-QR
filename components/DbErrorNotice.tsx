import { DatabaseZap } from 'lucide-react'

export function DbErrorNotice({ detail }: { detail?: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-signal-red/40 bg-signal-red/10 p-5 text-sm leading-relaxed"
    >
      <div className="flex items-start gap-3">
        <DatabaseZap className="mt-0.5 size-5 shrink-0 text-signal-red" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-semibold text-foreground">No hay conexión con la base de datos TiDB Cloud</p>
          <p className="mt-1 text-muted-foreground">
            {detail ||
              'Verifique que las variables TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD estén configuradas en el proyecto (Settings �' Vars) y que la instancia TiDB Cloud Starter esté activa.'}
          </p>
        </div>
      </div>
    </div>
  )
}
