import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { deleteTemplate, saveTemplate } from "@/lib/queries";
import { parseTemplateBody } from "@/lib/validate";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const { id } = await params;
  const parsed = parseTemplateBody(await request.json().catch(() => null));
  if (typeof parsed === "string") return NextResponse.json({ error: parsed }, { status: 400 });
  const template = await saveTemplate(owner.workspace.id, { ...parsed, id });
  if (!template) return NextResponse.json({ error: "Template not found." }, { status: 404 });
  return NextResponse.json({ template });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const { id } = await params;
  const deleted = await deleteTemplate(owner.workspace.id, id);
  if (!deleted) return NextResponse.json({ error: "Template not found." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
