import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto'

const SCRYPT_N = 16384
const SCRYPT_R = 8
const SCRYPT_P = 1
const SCRYPT_KEYLEN = 64

export function hashSecret(secret: string): string {
  const salt = randomBytes(16)
  const derived = scryptSync(secret.normalize('NFKC'), salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  })
  return ['scrypt', SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString('base64'), derived.toString('base64')].join('$')
}

export function verifySecret(secret: string, stored: string | null | undefined): boolean {
  if (!stored) return false
  const parts = stored.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  try {
    const salt = Buffer.from(parts[4], 'base64')
    const expected = Buffer.from(parts[5], 'base64')
    const derived = scryptSync(secret.normalize('NFKC'), salt, expected.length, {
      N: Number(parts[1]),
      r: Number(parts[2]),
      p: Number(parts[3]),
    })
    return derived.length === expected.length && timingSafeEqual(derived, expected)
  } catch {
    return false
  }
}

export const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const TEMP_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function randomFromAlphabet(alphabet: string, length: number): string {
  let out = ''
  for (let i = 0; i < length; i++) {
    out += alphabet[randomInt(alphabet.length)]
  }
  return out
}

export function generateTempCode(): string {
  const raw = randomFromAlphabet(TEMP_ALPHABET, 8)
  return `CC-${raw.slice(0, 4)}-${raw.slice(4)}`
}

export function generateEdgeKey(): string {
  return randomBytes(24).toString('hex')
}

function toBase62(value: bigint, length: number): string {
  let remaining = value
  let out = ''
  while (remaining > 0n) {
    out = BASE62[Number(remaining % 62n)] + out
    remaining /= 62n
  }
  return out.padStart(length, '0').slice(-length)
}

export const UNIT_CODE_PAYLOAD_LENGTH = 8
export const UNIT_CODE_MAC_LENGTH = 6
export const UNIT_CODE_LENGTH = UNIT_CODE_PAYLOAD_LENGTH + UNIT_CODE_MAC_LENGTH

export function unitCodeMac(payload: string, batchId: number, secret: string): string {
  const digest = createHmac('sha256', secret).update(`${payload}:${batchId}`).digest()
  return toBase62(BigInt(`0x${digest.subarray(0, 6).toString('hex')}`), UNIT_CODE_MAC_LENGTH)
}

export function generateUnitCode(batchId: number, secret: string): string {
  const payload = randomFromAlphabet(BASE62, UNIT_CODE_PAYLOAD_LENGTH)
  return payload + unitCodeMac(payload, batchId, secret)
}

export function isValidUnitCodeFormat(code: string): boolean {
  return new RegExp(`^[0-9A-Za-z]{${UNIT_CODE_LENGTH}}$`).test(code)
}

export function verifyUnitCodeMac(code: string, batchId: number, secret: string): boolean {
  if (!isValidUnitCodeFormat(code)) return false
  const payload = code.slice(0, UNIT_CODE_PAYLOAD_LENGTH)
  const mac = code.slice(UNIT_CODE_PAYLOAD_LENGTH)
  const expected = unitCodeMac(payload, batchId, secret)
  const a = Buffer.from(mac)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}
