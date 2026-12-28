import { NextResponse } from 'next/server'
import { describeDbTarget, isDbConnectivityError } from '@/lib/db'
import { ensureSystemReady, getInitialAdminCredentials } from '@/lib/init-db'

export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }

export async function GET() {
  const target = describeDbTarget()
  try {
    await ensureSystemReady()
    const initialAdmin = await getInitialAdminCredentials()
    return NextResponse.json(
      {
        ok: true,
        schemaReady: true,
        initialAdmin,
        db: { host: target.host, port: target.port, database: target.database, tls: target.tls },
      },
      { headers: NO_STORE },
    )
  } catch (error) {
    if (isDbConnectivityError(error)) {
      console.error('[v0] /api/system/init sin conexiÃ³n a TiDB:', (error as Error).message)
      return NextResponse.json(
        {
          ok: false,
          schemaReady: false,
          initialAdmin: null,
          db: { host: target.host, port: target.port, database: target.database, tls: target.tls },
          error:
            'No se pudo conectar con TiDB Cloud. Configure TIDB_HOST, TIDB_PORT, TIDB_USER y TIDB_PASSWORD en las variables de entorno del proyecto.',
        },
        { status: 503, headers: NO_STORE },
      )
    }
    console.error('[v0] /api/system/init error inesperado:', error)
    return NextResponse.json(
      { ok: false, schemaReady: false, initialAdmin: null, error: 'Error al inicializar el esquema de la base de datos.' },
      { status: 500, headers: NO_STORE },
    )
  }
}
