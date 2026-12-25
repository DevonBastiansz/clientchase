import { NextResponse } from "next/server";
import { createSession, createUser, publicSignupAllowed, sessionCookie } from "@/lib/auth";
import { isValidEmail } from "@/lib/format";
import { clientIp, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const limited = await consumeRateLimit({
    bucket: `auth-signup:${clientIp(request)}`,
    limit: 8,
    windowMs: 15 * 60 * 1000,
  });
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSeconds);
  if (!publicSignupAllowed()) {
    return NextResponse.json({ error: "Public sign-up is closed." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { email?: unknown; password?: unknown; name?: unknown } | null;
  const email = String(body?.email ?? "").trim();
  const password = String(body?.password ?? "");
  const name = String(body?.name ?? "").trim();
  if (!isValidEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (password.length < 10) return NextResponse.json({ error: "Use a password with at least 10 characters." }, { status: 400 });
  try {
    const user = await createUser({ email, password, name });
    const token = await createSession(user.id);
    return NextResponse.json(
      { ok: true, user: { email: user.email, name: user.name } },
      { headers: { "Set-Cookie": sessionCookie(token, request), "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create the account.";
    const status = message.includes("already exists") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
