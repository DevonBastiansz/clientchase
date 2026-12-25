import { NextResponse } from "next/server";
import { sendReminderStage } from "@/lib/deliver";
import { requireOwnerApi } from "@/lib/owner";
import { resolveAppOrigin } from "@/lib/app-url";
import { rememberPortalOrigin } from "@/lib/workspace";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { day?: unknown; origin?: unknown } | null;
  const day = Number(body?.day);
  if (![3, 7, 14].includes(day)) {
    return NextResponse.json({ error: "Choose a Day 3, 7, or 14 reminder." }, { status: 400 });
  }
  const origin = resolveAppOrigin(request, body?.origin, owner.workspace.portal_origin);
  if (!origin) {
    return NextResponse.json({ error: "Open the dashboard once so ClientChase can build the magic link." }, { status: 400 });
  }
  await rememberPortalOrigin(owner.workspace.id, origin);
  const outcome = await sendReminderStage({
    workspaceId: owner.workspace.id,
    requestId: id,
    day: day as 3 | 7 | 14,
    origin,
  });
  if (!outcome.request) return NextResponse.json({ error: outcome.message }, { status: 404 });
  if (!outcome.ok && outcome.message.includes("complete")) {
    return NextResponse.json({ error: outcome.message }, { status: 409 });
  }
  if (!outcome.ok) return NextResponse.json({ error: outcome.message, request: outcome.request }, { status: 502 });
  return NextResponse.json({
    request: outcome.request,
    simulated: outcome.simulated,
    message: outcome.message,
  });
}
