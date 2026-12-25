import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { assertCanCreateTemplate, duplicateTemplate } from "@/lib/queries";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const { id } = await params;
  const limitError = await assertCanCreateTemplate(owner.workspace.id);
  if (limitError) return NextResponse.json({ error: limitError }, { status: 403 });
  const template = await duplicateTemplate(owner.workspace.id, id);
  if (!template) return NextResponse.json({ error: "Template not found." }, { status: 404 });
  return NextResponse.json({ template });
}
