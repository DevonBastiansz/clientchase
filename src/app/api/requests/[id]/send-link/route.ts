import { NextResponse } from "next/server";
import { sendMagicLink } from "@/lib/deliver";
import { requireOwnerApi } from "@/lib/owner";
import { resolveAppOrigin } from "@/lib/app-url";
import { rememberPortalOrigin } from "@/lib/workspace";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { origin?: unknown } | null;
  const origin = resolveAppOrigin(request, body?.origin, owner.workspace.portal_origin);
  if (!origin) {
    return NextResponse.json({ error: "Open the dashboard once so ClientChase can build the magic link." }, { status: 400 });
  }
  await rememberPortalOrigin(owner.workspace.id, origin);
  const outcome = await sendMagicLink({
    workspaceId: owner.workspace.id,
    requestId: id,
    origin,
  });
  if (!outcome.request) return NextResponse.json({ error: outcome.message }, { status: 404 });
  if (!outcome.ok) return NextResponse.json({ error: outcome.message, request: outcome.request }, { status: 502 });
  return NextResponse.json({
    request: outcome.request,
    simulated: outcome.simulated,
    message: outcome.message,
  });
}
