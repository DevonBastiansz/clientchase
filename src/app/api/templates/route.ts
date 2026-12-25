import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { assertCanCreateTemplate, saveTemplate } from "@/lib/queries";
import { parseTemplateBody } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const parsed = parseTemplateBody(await request.json().catch(() => null));
  if (typeof parsed === "string") return NextResponse.json({ error: parsed }, { status: 400 });
  const limitError = await assertCanCreateTemplate(owner.workspace.id);
  if (limitError) return NextResponse.json({ error: limitError }, { status: 403 });
  const template = await saveTemplate(owner.workspace.id, parsed);
  if (!template) return NextResponse.json({ error: "Template could not be saved." }, { status: 500 });
  return NextResponse.json({ template });
}
