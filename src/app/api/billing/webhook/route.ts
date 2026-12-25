import { NextResponse } from "next/server";
import { applyPolarEvent, recordPolarWebhookEvent, type PolarEvent } from "@/lib/billing";
import { polarConfig, verifyPolarWebhook } from "@/lib/polar";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const config = polarConfig();
  if (!config) return NextResponse.json({ error: "Billing not connected yet." }, { status: 503 });
  const payload = await request.text();
  const webhookId = request.headers.get("webhook-id") ?? "";
  const valid = verifyPolarWebhook({
    secret: config.webhookSecret,
    payload,
    webhookId,
    webhookTimestamp: request.headers.get("webhook-timestamp") ?? "",
    webhookSignature: request.headers.get("webhook-signature") ?? "",
  });
  if (!valid) return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });

  let event: PolarEvent;
  try {
    event = JSON.parse(payload) as PolarEvent;
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  const recorded = await recordPolarWebhookEvent({
    eventId: webhookId,
    eventType: String(event.type ?? "unknown"),
    payload,
  });
  if (recorded === "duplicate") return NextResponse.json({ ok: true, duplicate: true });

  await applyPolarEvent(event, config);
  return NextResponse.json({ ok: true, duplicate: false });
}
