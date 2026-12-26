type Bucket = { count: number; first: number }

const buckets = new Map<string, Bucket>()
const WINDOW_MS = 10 * 60 * 1000
const MAX_ATTEMPTS = 8

export function isRateLimited(key: string): boolean {
  const bucket = buckets.get(key)
  if (!bucket) return false
  if (Date.now() - bucket.first > WINDOW_MS) {
    buckets.delete(key)
    return false
  }
  return bucket.count >= MAX_ATTEMPTS
}

export function recordFailure(key: string): void {
  const now = Date.now()
  const bucket = buckets.get(key)
  if (!bucket || now - bucket.first > WINDOW_MS) {
    buckets.set(key, { count: 1, first: now })
  } else {
    bucket.count += 1
  }
  if (buckets.size > 5000) {
    for (const [entryKey, entry] of buckets) {
      if (now - entry.first > WINDOW_MS) buckets.delete(entryKey)
    }
  }
}

export function clearFailures(key: string): void {
  buckets.delete(key)
}
