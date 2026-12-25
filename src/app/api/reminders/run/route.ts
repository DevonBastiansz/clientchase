import { NextResponse } from "next/server";
import { emailMode } from "@/lib/email";
import { runDueReminders } from "@/lib/reminder-run";
import { bearerMatches, remindersRunSecret } from "@/lib/reminders-secret";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = await remindersRunSecret();
  if (!secret) {
    return NextResponse.json({ error: "Reminder runner secret is not configured." }, { status: 503 });
  }
  if (!bearerMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const result = await runDueReminders();
  return NextResponse.json({
    mode: emailMode(),
    ...result,
  });
}
