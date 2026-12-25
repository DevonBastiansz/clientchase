import { NextResponse } from "next/server";
import { writeAudit } from "@/lib/audit";
import { emailMode, sendTransactionalEmail, senderStatus } from "@/lib/email";
import { isValidEmail } from "@/lib/format";
import { requireOwnerApi } from "@/lib/owner";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const limited = await consumeRateLimit({
    bucket: `test-email:${owner.workspace.id}`,
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSeconds);
  const body = (await request.json().catch(() => null)) as { to?: unknown } | null;
  const to = String(body?.to ?? "").trim();
  if (!isValidEmail(to)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });

  const sender = senderStatus();
  const result = await sendTransactionalEmail({
    to,
    subject: "ClientChase test email",
    text: `This is a ClientChase test email for ${owner.workspace.name}. Sender: ${sender.from}.`,
  });
  await writeAudit({
    workspaceId: owner.workspace.id,
    action: "test_email",
    detail: result.ok
      ? result.mode === "preview"
        ? `Simulated test email to ${to}. No email was sent.`
        : `Sent test email to ${to}.`
      : `Test email to ${to} failed: ${result.error}`,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error, simulated: false, mode: "live" }, { status: 502 });
  }
  return NextResponse.json({
    ok: true,
    simulated: result.mode === "preview",
    mode: emailMode(),
    messageId: result.mode === "live" ? result.messageId : null,
    senderWarning: sender.warning,
    message:
      result.mode === "preview"
        ? "Test email logged in preview mode. No email was sent."
        : `Test email sent. Resend message id ${result.messageId}.`,
  });
}
