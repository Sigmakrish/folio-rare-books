type Entry = { value: unknown; expiresAt: number };

const MEMORY = new Map<string, Entry>();
const INFLIGHT = new Map<string, Promise<unknown>>();
const MAX_ENTRIES = 400;

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const REDIS_ENABLED = Boolean(REDIS_URL && REDIS_TOKEN);

function prune() {
  if (MEMORY.size <= MAX_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of MEMORY) {
    if (entry.expiresAt <= now) MEMORY.delete(key);
  }
  while (MEMORY.size > MAX_ENTRIES) {
    const oldest = MEMORY.keys().next().value as string | undefined;
    if (!oldest) break;
    MEMORY.delete(oldest);
  }
}

async function redisGet(key: string): Promise<string | null> {
  if (!REDIS_ENABLED) return null;
  try {
    const response = await fetch(`${REDIS_URL}/get/${encodeURIComponent(key)}`, {
      headers: { authorization: `Bearer ${REDIS_TOKEN}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { result?: string | null };
    return data.result ?? null;
  } catch {
    return null;
  }
}

async function redisSet(key: string, value: unknown, ttlMs: number): Promise<void> {
  if (!REDIS_ENABLED) return;
  try {
    await fetch(REDIS_URL as string, {
      method: "POST",
      cache: "no-store",
      headers: {
        authorization: `Bearer ${REDIS_TOKEN}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(["SET", key, JSON.stringify(value), "EX", Math.ceil(ttlMs / 1000)]),
    });
  } catch {
    // Cache writes are best-effort.
  }
}

export async function withCache<T>(
  key: string,
  ttlMs: number,
  producer: () => Promise<T>,
): Promise<{ value: T; hit: boolean }> {
  const now = Date.now();
  const entry = MEMORY.get(key);
  if (entry && entry.expiresAt > now) {
    return { value: entry.value as T, hit: true };
  }

  if (REDIS_ENABLED) {
    const raw = await redisGet(key);
    if (raw) {
      try {
        const value = JSON.parse(raw) as T;
        MEMORY.set(key, { value, expiresAt: now + ttlMs });
        prune();
        return { value, hit: true };
      } catch {
        // fall through to producer
      }
    }
  }

  const pending = INFLIGHT.get(key) as Promise<T> | undefined;
  if (pending) {
    return { value: await pending, hit: true };
  }

  const promise = producer();
  INFLIGHT.set(key, promise);
  try {
    const value = await promise;
    MEMORY.set(key, { value, expiresAt: Date.now() + ttlMs });
    prune();
    void redisSet(key, value, ttlMs);
    return { value, hit: false };
  } finally {
    INFLIGHT.delete(key);
  }
}
