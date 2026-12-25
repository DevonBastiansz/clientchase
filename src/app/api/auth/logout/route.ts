import { NextResponse } from "next/server";
import { SESSION_COOKIE, clearSessionCookie, destroySession, readCookie } from "@/lib/auth";
import { clientIp, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const limited = await consumeRateLimit({
    bucket: `auth-logout:${clientIp(request)}`,
    limit: 30,
    windowMs: 15 * 60 * 1000,
  });
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSeconds);
  await destroySession(readCookie(request.headers.get("cookie"), SESSION_COOKIE));
  return NextResponse.json(
    { ok: true },
    { headers: { "Set-Cookie": clearSessionCookie(request), "Cache-Control": "private, no-store" } },
  );
}
