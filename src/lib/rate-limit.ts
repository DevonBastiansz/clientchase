import { sql, sqlOne } from "./db";

type MemoryBucket = { windowStart: number; count: number };

const memory = globalThis as unknown as { rateLimitMemory?: Map<string, MemoryBucket> };

function memoryStore(): Map<string, MemoryBucket> {
  memory.rateLimitMemory ??= new Map();
  return memory.rateLimitMemory;
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "local";
}

export async function consumeRateLimit(input: {
  bucket: string;
  limit: number;
  windowMs: number;
  now?: number;
}): Promise<{ ok: true } | { ok: false; retryAfterSeconds: number }> {
  const now = input.now ?? Date.now();
  const windowStart = Math.floor(now / input.windowMs) * input.windowMs;
  const retryAfterSeconds = Math.max(1, Math.ceil((windowStart + input.windowMs - now) / 1000));
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

  if (!databaseUrl) {
    const store = memoryStore();
    const current = store.get(input.bucket);
    if (!current || current.windowStart !== windowStart) {
      store.set(input.bucket, { windowStart, count: 1 });
      return { ok: true };
    }
    if (current.count >= input.limit) return { ok: false, retryAfterSeconds };
    current.count += 1;
    return { ok: true };
  }

  const windowIso = new Date(windowStart).toISOString();
  await sql(
    `insert into rate_limits (bucket, window_start, hit_count)
     values ($1, $2, 1)
     on conflict (bucket, window_start)
     do update set hit_count = rate_limits.hit_count + 1`,
    [input.bucket, windowIso],
  );
  const row = await sqlOne<{ hit_count: number }>(
    "select hit_count from rate_limits where bucket = $1 and window_start = $2",
    [input.bucket, windowIso],
  );
  if ((row?.hit_count ?? 0) > input.limit) return { ok: false, retryAfterSeconds };
  return { ok: true };
}

export function rateLimitResponse(retryAfterSeconds: number): Response {
  return Response.json(
    { error: "Too many requests. Try again shortly." },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}
