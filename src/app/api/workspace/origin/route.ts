import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { resolveAppOrigin } from "@/lib/app-url";
import { rememberPortalOrigin } from "@/lib/workspace";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const body = (await request.json().catch(() => null)) as { origin?: unknown } | null;
  const origin = resolveAppOrigin(request, body?.origin);
  if (!origin) return NextResponse.json({ error: "A valid origin is required." }, { status: 400 });
  await rememberPortalOrigin(owner.workspace.id, origin);
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
