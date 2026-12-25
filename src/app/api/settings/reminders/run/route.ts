import { NextResponse } from "next/server";
import { emailMode } from "@/lib/email";
import { requireOwnerApi } from "@/lib/owner";
import { runDueReminders } from "@/lib/reminder-run";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const result = await runDueReminders(new Date(), {
    workspaceId: owner.workspace.id,
    trigger: "owner",
  });
  return NextResponse.json({ mode: emailMode(), ...result });
}
