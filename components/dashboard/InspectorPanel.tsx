import { Panel, PanelHeader } from '@/components/ui/field'
import { QrInspector } from './QrInspector'

export function InspectorPanel() {
  return (
    <Panel>
      <PanelHeader
        eyebrow="Bloque 3 Â· AuditorÃ­a interna"
        title="Buscador e inspector multimodal de QR"
        description="Decodifique un cÃ³digo QR con la cÃ¡mara en vivo o subiendo una fotografÃ­a. El inspector consulta GET /api/verify/[code] y muestra el semÃ¡foro, el certificado completo y la telemetrÃ­a del MÃ³dulo 5."
      />
      <div className="p-5">
        <QrInspector />
      </div>
    </Panel>
  )
}
