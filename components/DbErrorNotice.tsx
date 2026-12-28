import { AlertTriangle } from 'lucide-react'

export function DbErrorNotice({ detail }: { detail?: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-signal-red/40 bg-signal-red/10 p-4 text-left text-xs leading-relaxed text-foreground"
    >
      <div className="flex items-center gap-2 font-semibold text-signal-red">
        <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
        <span>Sin conexion con TiDB Cloud</span>
      </div>
      <p className="mt-2 text-muted-foreground">
        Verifique que las 5 variables de entorno (TIDB_HOST, TIDB_PORT, TIDB_USER, TIDB_PASSWORD y TIDB_DATABASE) esten
        configuradas en el proyecto (Settings - Environment Variables) y que la instancia TiDB Cloud Starter este
        activa.
      </p>
      {detail ? (
        <pre className="mt-2 overflow-x-auto rounded border border-border bg-black/60 p-2 font-mono text-[11px] text-signal-red">
          {detail}
        </pre>
      ) : null}
    </div>
  )
}
