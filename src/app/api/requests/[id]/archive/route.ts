import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { setRequestArchived } from "@/lib/queries";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { archived?: unknown } | null;
  const updated = await setRequestArchived(owner.workspace.id, id, Boolean(body?.archived));
  if (!updated) return NextResponse.json({ error: "Request not found." }, { status: 404 });
  return NextResponse.json({ request: updated });
}
