export type TrafficLight = 'GREEN' | 'YELLOW' | 'RED'

export const TRAFFIC_LIGHTS: TrafficLight[] = ['GREEN', 'YELLOW', 'RED']

export const STATUS_META: Record<
  TrafficLight,
  {
    label: string
    action: string
    pill: string
    solid: string
    dot: string
    text: string
    border: string
    surface: string
  }
> = {
  GREEN: {
    label: 'Activo',
    action: 'Encendido',
    pill: 'border-signal-green/50 bg-signal-green/10 text-signal-green',
    solid: 'bg-signal-green text-black',
    dot: 'bg-signal-green',
    text: 'text-signal-green',
    border: 'border-signal-green',
    surface: 'bg-signal-green/10',
  },
  YELLOW: {
    label: 'En observaciÃ³n',
    action: 'ObservaciÃ³n',
    pill: 'border-signal-yellow/50 bg-signal-yellow/10 text-signal-yellow',
    solid: 'bg-signal-yellow text-black',
    dot: 'bg-signal-yellow',
    text: 'text-signal-yellow',
    border: 'border-signal-yellow',
    surface: 'bg-signal-yellow/10',
  },
  RED: {
    label: 'Apagado / Denunciado',
    action: 'Apagado',
    pill: 'border-signal-red/50 bg-signal-red/10 text-signal-red',
    solid: 'bg-signal-red text-white',
    dot: 'bg-signal-red',
    text: 'text-signal-red',
    border: 'border-signal-red',
    surface: 'bg-signal-red/10',
  },
}

export function isTrafficLight(value: unknown): value is TrafficLight {
  return value === 'GREEN' || value === 'YELLOW' || value === 'RED'
}
