import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { resolveAppOrigin } from "@/lib/app-url";
import { createPolarCheckout, polarConfigured } from "@/lib/polar";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  if (!polarConfigured()) {
    return NextResponse.json({ error: "Billing not connected yet." }, { status: 409 });
  }
  const body = (await request.json().catch(() => null)) as { plan?: unknown; origin?: unknown } | null;
  const plan = body?.plan === "firm" ? "firm" : body?.plan === "solo" ? "solo" : null;
  if (!plan) return NextResponse.json({ error: "Choose Solo or Firm." }, { status: 400 });
  const origin = resolveAppOrigin(request, body?.origin, owner.workspace.portal_origin);
  if (!origin) return NextResponse.json({ error: "Open settings once so checkout can return here." }, { status: 400 });
  const checkout = await createPolarCheckout({
    plan,
    workspaceId: owner.workspace.id,
    successUrl: `${origin}/settings?billing=success`,
  });
  if ("error" in checkout) return NextResponse.json({ error: checkout.error }, { status: 502 });
  return NextResponse.json({ url: checkout.url });
}
