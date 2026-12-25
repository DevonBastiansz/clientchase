import { NextResponse } from "next/server";
import { getRequestByToken, saveItemNote, toPortalRequest } from "@/lib/queries";
import { parseNote } from "@/lib/validate";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ token: string; itemId: string }> },
) {
  const { token, itemId } = await params;
  const existing = await getRequestByToken(token);
  if (!existing) return NextResponse.json({ error: "This upload link is not valid." }, { status: 404 });
  if (existing.status === "complete") {
    return NextResponse.json({ error: "This request is complete, so notes are locked." }, { status: 409 });
  }
  const body = (await request.json().catch(() => null)) as { note?: unknown } | null;
  const note = parseNote(body?.note);
  if (typeof note !== "string") return NextResponse.json({ error: note.error }, { status: 400 });
  const updated = await saveItemNote(token, itemId, note);
  if (!updated) return NextResponse.json({ error: "That checklist item was not found." }, { status: 404 });
  return NextResponse.json({ request: toPortalRequest(updated) });
}
