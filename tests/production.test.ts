import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { recordPolarWebhookEvent } from "../src/lib/billing";
import { senderStatus } from "../src/lib/email";
import { validateUpload, validateUploadContent } from "../src/lib/files";
import { PLAN_LIMITS, withinPlanLimit } from "../src/lib/plans";
import { verifyPolarWebhook } from "../src/lib/polar";
import {
  assertCanCreateRequest,
  createRequest,
  describeTokenFailure,
  getRequestByToken,
  revokeMagicLink,
} from "../src/lib/queries";
import { consumeRateLimit } from "../src/lib/rate-limit";
import { runDueReminders } from "../src/lib/reminder-run";
import { dueReminderDay } from "../src/lib/reminder-schedule";
import { sql } from "../src/lib/db";
import { magicLinkState } from "../src/lib/tokens";
import { ensureWorkspace, rememberPortalOrigin } from "../src/lib/workspace";

test("magic bytes reject spoofed executables and accept a real PDF", () => {
  const pdf = Buffer.from("%PDF-1.1\n");
  assert.equal(validateUpload({ name: "books.pdf", type: "application/pdf", size: pdf.length }), null);
  assert.equal(validateUploadContent("books.pdf", pdf), null);

  const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00]);
  assert.equal(validateUploadContent("books.pdf", exe), "That file content is not accepted.");

  const html = Buffer.from("<!DOCTYPE html><html></html>");
  assert.match(validateUploadContent("notes.txt", html) ?? "", /not accepted/);

  const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
  assert.match(validateUploadContent("logo.png", svg) ?? "", /not a valid PNG|not accepted/);
});

test("rate limiter blocks after the window limit", async () => {
  const bucket = `test-${Date.now()}`;
  const first = await consumeRateLimit({ bucket, limit: 2, windowMs: 60_000, now: 1_000 });
  const second = await consumeRateLimit({ bucket, limit: 2, windowMs: 60_000, now: 1_100 });
  const third = await consumeRateLimit({ bucket, limit: 2, windowMs: 60_000, now: 1_200 });
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(third.ok, false);
});

test("polar webhook signature verification and idempotent event storage", async () => {
  const raw = Buffer.from("polar-test-secret");
  const secret = `whsec_${raw.toString("base64")}`;
  const payload = '{"type":"subscription.active"}';
  const webhookId = `evt_${Date.now()}`;
  const timestamp = "1700000000";
  const signature = createHmac("sha256", raw).update(`${webhookId}.${timestamp}.${payload}`).digest("base64");
  assert.equal(
    verifyPolarWebhook({
      secret,
      payload,
      webhookId,
      webhookTimestamp: timestamp,
      webhookSignature: `v1,${signature}`,
      nowSeconds: 1700000000,
    }),
    true,
  );
  assert.equal(
    verifyPolarWebhook({
      secret,
      payload,
      webhookId,
      webhookTimestamp: timestamp,
      webhookSignature: "v1,aaaa",
      nowSeconds: 1700000000,
    }),
    false,
  );

  const first = await recordPolarWebhookEvent({
    eventId: webhookId,
    eventType: "subscription.active",
    payload,
  });
  const second = await recordPolarWebhookEvent({
    eventId: webhookId,
    eventType: "subscription.active",
    payload,
  });
  assert.equal(first, "inserted");
  assert.equal(second, "duplicate");
});

test("plan limits reject counts at the cap", async () => {
  assert.equal(withinPlanLimit(9, PLAN_LIMITS.demo.activeRequests), true);
  assert.equal(withinPlanLimit(10, PLAN_LIMITS.demo.activeRequests), false);

  const workspace = await ensureWorkspace({
    ownerSub: `plan-limit-${Date.now()}`,
    stage: "production",
    name: "Plan limit workspace",
  });
  await sql("update requests set archived_at = now() where workspace_id = $1", [workspace.id]);
  for (let index = 0; index < PLAN_LIMITS.demo.activeRequests; index += 1) {
    await createRequest(workspace.id, {
      title: `Limit ${index}`,
      client_name: "Limit Client",
      client_email: "limit@clientchase.test",
      due_date: null,
      items: [{ label: "Statement", required: true }],
    });
  }
  const message = await assertCanCreateRequest(workspace.id);
  assert.match(message ?? "", /demo plan allows 10 active requests/);
});

test("reminder idempotency picks the earliest unsent due stage and does not resend", async () => {
  const createdAt = "2026-12-01T00:00:00.000Z";
  const now = new Date("2026-12-05T00:00:00.000Z");
  assert.equal(dueReminderDay({ createdAt, sentDays: [], now }), 3);
  assert.equal(dueReminderDay({ createdAt, sentDays: [3], now }), null);
  assert.equal(
    dueReminderDay({ createdAt, sentDays: [3], now: new Date("2026-12-10T00:00:00.000Z") }),
    7,
  );

  const workspace = await ensureWorkspace({
    ownerSub: `reminder-${Date.now()}`,
    stage: "production",
    name: "Reminder workspace",
  });
  await rememberPortalOrigin(workspace.id, "http://127.0.0.1:3000");
  const request = await createRequest(workspace.id, {
    title: "Reminder request",
    client_name: "Reminder Client",
    client_email: "reminder@clientchase.test",
    due_date: null,
    items: [{ label: "Statement", required: true }],
  });
  await sql("update requests set created_at = $2 where id = $1", [request.id, "2026-12-01T00:00:00.000Z"]);

  const first = await runDueReminders(now, { workspaceId: workspace.id, trigger: "test" });
  const second = await runDueReminders(now, { workspaceId: workspace.id, trigger: "test" });
  assert.equal(first.simulated + first.sent, 1);
  assert.equal(second.simulated + second.sent, 0);
  assert.ok(second.skipped >= 1);
});

test("magic links fail closed when revoked or expired", async () => {
  assert.equal(magicLinkState({ revokedAt: null, expiresAt: null }), "ok");
  assert.equal(magicLinkState({ revokedAt: "2026-12-01T00:00:00.000Z", expiresAt: null }), "revoked");
  assert.equal(
    magicLinkState({
      revokedAt: null,
      expiresAt: "2026-12-01T00:00:00.000Z",
      now: new Date("2026-12-02T00:00:00.000Z"),
    }),
    "expired",
  );

  const workspace = await ensureWorkspace({
    ownerSub: `token-${Date.now()}`,
    stage: "production",
    name: "Token workspace",
  });
  const live = await createRequest(workspace.id, {
    title: "Live link",
    client_name: "Token Client",
    client_email: "token@clientchase.test",
    due_date: null,
    items: [{ label: "Statement", required: true }],
  });
  assert.ok(await getRequestByToken(live.token));
  await revokeMagicLink(workspace.id, live.id);
  assert.equal(await getRequestByToken(live.token), null);
  assert.equal(await describeTokenFailure(live.token), "revoked");

  const expired = await createRequest(workspace.id, {
    title: "Expired link",
    client_name: "Token Client",
    client_email: "token@clientchase.test",
    due_date: null,
    token_expires_at: "2020-01-01T23:59:59.000Z",
    items: [{ label: "Statement", required: true }],
  });
  assert.equal(await getRequestByToken(expired.token), null);
  assert.equal(await describeTokenFailure(expired.token), "expired");
});

test("unset EMAIL_FROM uses the Resend sandbox sender and warns", () => {
  const previous = process.env.EMAIL_FROM;
  delete process.env.EMAIL_FROM;
  const status = senderStatus();
  assert.equal(status.from, "ClientChase <onboarding@resend.dev>");
  assert.equal(status.sandbox, true);
  assert.match(status.warning ?? "", /no verified custom domain/);
  if (previous === undefined) delete process.env.EMAIL_FROM;
  else process.env.EMAIL_FROM = previous;
});
