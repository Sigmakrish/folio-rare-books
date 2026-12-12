type Bucket = { tokens: number; updatedAt: number };

const BUCKETS = new Map<string, Bucket>();
const CAPACITY = 20;
const WINDOW_MS = 60_000;
const REFILL_PER_MS = CAPACITY / WINDOW_MS;

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "local";
}

export function allow(key: string): boolean {
  const now = Date.now();
  const bucket = BUCKETS.get(key) ?? { tokens: CAPACITY, updatedAt: now };
  const refilled = Math.min(CAPACITY, bucket.tokens + (now - bucket.updatedAt) * REFILL_PER_MS);
  if (refilled < 1) {
    BUCKETS.set(key, { tokens: refilled, updatedAt: now });
    return false;
  }
  BUCKETS.set(key, { tokens: refilled - 1, updatedAt: now });
  if (BUCKETS.size > 5000) {
    for (const [k, b] of BUCKETS) {
      if (now - b.updatedAt > WINDOW_MS * 2) BUCKETS.delete(k);
    }
  }
  return true;
}
