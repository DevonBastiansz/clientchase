import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { markRequestComplete } from "@/lib/queries";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const { id } = await params;
  const updated = await markRequestComplete(owner.workspace.id, id);
  if (!updated) return NextResponse.json({ error: "Request not found." }, { status: 404 });
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const url = new URL(referer);
      if (url.pathname.startsWith("/dashboard")) {
        return new NextResponse(null, { status: 303, headers: { Location: url.pathname } });
      }
    } catch {
      // Fall through to JSON when the referer is not a usable URL.
    }
  }
  return NextResponse.json({ ok: true, status: updated.status });
}
