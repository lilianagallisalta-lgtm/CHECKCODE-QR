import { Panel, PanelHeader } from '@/components/ui/field'
import { QrInspector } from './QrInspector'

export function InspectorPanel() {
  return (
    <Panel>
      <PanelHeader
        eyebrow="Bloque 3 · Auditoría interna"
        title="Buscador e inspector multimodal de QR"
        description="Decodifique un código QR con la cámara en vivo o subiendo una fotografía. El inspector consulta GET /api/verify/[code] y muestra el semáforo, el certificado completo y la telemetría del Módulo 5."
      />
      <div className="p-5">
        <QrInspector />
      </div>
    </Panel>
  )
}
