import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { regenerateMagicLink, revokeMagicLink } from "@/lib/queries";
import { isValidDate } from "@/lib/format";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: unknown; expires_on?: unknown } | null;
  const action = String(body?.action ?? "");
  if (action === "revoke") {
    const updated = await revokeMagicLink(owner.workspace.id, id);
    if (!updated) return NextResponse.json({ error: "Request not found." }, { status: 404 });
    return NextResponse.json({ request: updated });
  }
  if (action === "regenerate") {
    const expiresOn = body?.expires_on == null || body.expires_on === "" ? null : String(body.expires_on);
    if (expiresOn && !isValidDate(expiresOn)) {
      return NextResponse.json({ error: "Use a valid expiration date." }, { status: 400 });
    }
    const updated = await regenerateMagicLink(
      owner.workspace.id,
      id,
      expiresOn ? `${expiresOn}T23:59:59.000Z` : null,
    );
    if (!updated) return NextResponse.json({ error: "Request not found." }, { status: 404 });
    return NextResponse.json({ request: updated });
  }
  return NextResponse.json({ error: "Choose revoke or regenerate." }, { status: 400 });
}
