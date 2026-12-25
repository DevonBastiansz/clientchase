import { NextResponse } from "next/server";
import { getRequestByToken, removeUpload, toPortalRequest } from "@/lib/queries";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ token: string; itemId: string }> },
) {
  const { token, itemId } = await params;
  const existing = await getRequestByToken(token);
  if (!existing) return NextResponse.json({ error: "This upload link is not valid." }, { status: 404 });
  if (existing.status === "complete") {
    return NextResponse.json({ error: "This request is complete, so files are locked." }, { status: 409 });
  }
  const updated = await removeUpload(token, itemId);
  if (!updated) return NextResponse.json({ error: "That checklist item was not found." }, { status: 404 });
  return NextResponse.json({ request: toPortalRequest(updated) });
}
