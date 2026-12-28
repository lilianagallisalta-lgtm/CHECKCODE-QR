import { ApiError } from './errors'

export function passwordPolicyError(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) return 'La contraseÃ±a debe tener al menos 8 caracteres.'
  if (password.length > 128) return 'La contraseÃ±a no puede superar los 128 caracteres.'
  if (!/[A-Z]/.test(password)) return 'Debe incluir al menos una letra mayÃºscula (A-Z).'
  if (!/[a-z]/.test(password)) return 'Debe incluir al menos una letra minÃºscula (a-z).'
  if (!/[0-9]/.test(password)) return 'Debe incluir al menos un nÃºmero (0-9).'
  if (!/[^A-Za-z0-9]/.test(password)) return 'Debe incluir al menos un sÃ­mbolo especial (!@#$%...).'
  return null
}

export function passwordRequirements(password: string) {
  return [
    { label: 'MÃ­nimo 8 caracteres', ok: password.length >= 8 && password.length <= 128 },
    { label: 'Una letra mayÃºscula (A-Z)', ok: /[A-Z]/.test(password) },
    { label: 'Una letra minÃºscula (a-z)', ok: /[a-z]/.test(password) },
    { label: 'Un nÃºmero (0-9)', ok: /[0-9]/.test(password) },
    { label: 'Un sÃ­mbolo especial', ok: /[^A-Za-z0-9]/.test(password) },
  ]
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ApiError(400, 'El cuerpo de la solicitud es invÃ¡lido.')
  }
  return value as Record<string, unknown>
}

export function requireString(
  value: unknown,
  label: string,
  opts: { min?: number; max?: number } = {},
): string {
  if (typeof value !== 'string') throw new ApiError(400, `${label}: campo obligatorio.`)
  const trimmed = value.trim()
  const min = opts.min ?? 1
  const max = opts.max ?? 255
  if (trimmed.length < min) throw new ApiError(400, `${label}: debe tener al menos ${min} caracteres.`)
  if (trimmed.length > max) throw new ApiError(400, `${label}: no puede superar ${max} caracteres.`)
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(trimmed)) throw new ApiError(400, `${label}: contiene caracteres no permitidos.`)
  return trimmed
}

export function optionalString(value: unknown, opts: { max?: number } = {}): string | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'string') throw new ApiError(400, 'Valor de texto invÃ¡lido.')
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > (opts.max ?? 255)) throw new ApiError(400, `El valor no puede superar ${opts.max ?? 255} caracteres.`)
  return trimmed
}

export function requireEmail(value: unknown, label: string): string {
  const email = requireString(value, label, { min: 5, max: 150 })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new ApiError(400, `${label}: formato de correo invÃ¡lido.`)
  return email
}

export function requireDni(value: unknown, label: string): string {
  const dni = requireString(value, label, { min: 7, max: 8 })
  if (!/^\d{7,8}$/.test(dni)) throw new ApiError(400, `${label}: debe contener 7 u 8 dÃ­gitos, sin puntos ni espacios.`)
  return dni
}

export function requirePhone(value: unknown, label: string): string {
  const phone = requireString(value, label, { min: 7, max: 30 })
  if (!/^\+?[0-9][0-9\s-]{5,28}$/.test(phone)) throw new ApiError(400, `${label}: formato de telÃ©fono invÃ¡lido (ej. +54911...).`)
  return phone
}

export function isValidCuit(value: string): boolean {
  const digits = value.replace(/\D/g, '')
  if (digits.length !== 11) return false
  if (/^(\d)\1{10}$/.test(digits)) return false
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  let sum = 0
  for (let i = 0; i < 10; i++) sum += Number(digits[i]) * weights[i]
  const mod = 11 - (sum % 11)
  const check = mod === 11 ? 0 : mod === 10 ? 9 : mod
  return check === Number(digits[10])
}

export function requireCuit(value: unknown): string {
  const raw = requireString(value, 'CUIT', { min: 11, max: 15 })
  const digits = raw.replace(/[-.\s]/g, '')
  if (!/^\d{11}$/.test(digits) || !isValidCuit(digits)) {
    throw new ApiError(400, 'CUIT: debe contener 11 dÃ­gitos vÃ¡lidos verificados por algoritmo MÃ³dulo 11.')
  }
  return digits
}

export function requireDateOnly(value: unknown, label: string): string {
  const raw = requireString(value, label, { min: 10, max: 10 })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ApiError(400, `${label}: use el formato ISO YYYY-MM-DD.`)
  const date = new Date(`${raw}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== raw) {
    throw new ApiError(400, `${label}: fecha inexistente.`)
  }
  return raw
}

export function requireCoordinate(value: unknown, label: string, min: number, max: number): number {
  const num = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new ApiError(400, `${label}: coordenada invÃ¡lida (rango ${min} a ${max}).`)
  }
  return Math.round(num * 1e7) / 1e7
}

export function requireInt(value: unknown, label: string, min: number, max: number): number {
  const num = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isInteger(num) || num < min || num > max) {
    throw new ApiError(400, `${label}: debe ser un nÃºmero entero entre ${min} y ${max}.`)
  }
  return num
}

export function requireId(value: unknown, label: string): number {
  return requireInt(value, label, 1, Number.MAX_SAFE_INTEGER)
}

export function requireObject(value: unknown): Record<string, unknown> {
  return asRecord(value)
}

export function sanitizeUsername(value: unknown): string {
  const username = requireString(value, 'Usuario', { min: 3, max: 50 })
  if (!/^[A-Za-z0-9._-]+$/.test(username)) {
    throw new ApiError(400, 'Usuario: solo se permiten letras, nÃºmeros, punto, guion y guion bajo.')
  }
  return username.toLowerCase()
}

export function requireComponents(value: unknown): string[] {
  if (!Array.isArray(value)) throw new ApiError(400, 'Componentes: debe enviar una lista.')
  const cleaned: string[] = []
  for (const item of value) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!trimmed) continue
    if (trimmed.length > 120) throw new ApiError(400, 'Componentes: cada Ã­tem puede tener hasta 120 caracteres.')
    cleaned.push(trimmed)
    if (cleaned.length > 40) throw new ApiError(400, 'Componentes: mÃ¡ximo 40 Ã­tems.')
  }
  if (cleaned.length === 0) throw new ApiError(400, 'Componentes: agregue al menos un componente o insumo.')
  return cleaned
}
