import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { resolveAppOrigin } from "@/lib/app-url";
import { assertCanCreateRequest, createRequest } from "@/lib/queries";
import { clientIp, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { rememberPortalOrigin } from "@/lib/workspace";
import { parseRequestBody } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const limited = await consumeRateLimit({
    bucket: `request-create:${owner.workspace.id}:${clientIp(request)}`,
    limit: 20,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSeconds);
  const limitError = await assertCanCreateRequest(owner.workspace.id);
  if (limitError) return NextResponse.json({ error: limitError }, { status: 403 });
  const body = await request.json().catch(() => null);
  const parsed = parseRequestBody(body);
  if (typeof parsed === "string") {
    return NextResponse.json({ error: parsed }, { status: 400 });
  }
  const origin = resolveAppOrigin(request, (body as { origin?: unknown } | null)?.origin);
  if (origin) await rememberPortalOrigin(owner.workspace.id, origin);
  const created = await createRequest(owner.workspace.id, parsed);
  return NextResponse.json(
    { id: created.id, token: created.token },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
