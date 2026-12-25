import { NextResponse } from "next/server";
import { authenticateUser, createSession, sessionCookie } from "@/lib/auth";
import { isValidEmail } from "@/lib/format";
import { clientIp, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const limited = await consumeRateLimit({
    bucket: `auth-login:${clientIp(request)}`,
    limit: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSeconds);
  const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const email = String(body?.email ?? "").trim();
  const password = String(body?.password ?? "");
  if (!isValidEmail(email) || !password) {
    return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
  }
  const user = await authenticateUser(email, password);
  if (!user) return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  const token = await createSession(user.id);
  return NextResponse.json(
    { ok: true, user: { email: user.email, name: user.name } },
    { headers: { "Set-Cookie": sessionCookie(token, request), "Cache-Control": "private, no-store" } },
  );
}
