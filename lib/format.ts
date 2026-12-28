function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function parseUtcTimestamp(value: string): Date {
  const normalized = value.includes('T') ? value : value.replace(' ', 'T')
  return new Date(normalized.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(normalized) ? normalized : `${normalized}Z`)
}

export function fmtDateTimeUtc(value?: string | null): string {
  if (!value) return 'â"'
  const date = parseUtcTimestamp(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`
}

export function fmtDateTimeShortUtc(value?: string | null): string {
  if (!value) return 'â"'
  const date = parseUtcTimestamp(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${String(date.getUTCFullYear()).slice(2)} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
}

export function fmtDate(value?: string | null): string {
  if (!value) return 'â"'
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return String(value)
  return `${match[3]}/${match[2]}/${match[1]}`
}

export function fmtNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'â"'
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return String(value)
  return String(Math.trunc(num)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export function fmtCoord(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return 'â"'
  const num = Number(value)
  if (!Number.isFinite(num)) return 'â"'
  return num.toFixed(6)
}

export function formatCuit(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (digits.length !== 11) return value
  return `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`
}

export function formatDni(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (digits.length < 4) return value
  return `${digits.slice(0, -3)}.${digits.slice(-3)}`
}
