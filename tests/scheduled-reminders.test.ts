import assert from "node:assert/strict";
import test from "node:test";
import {
  invokeReminderRun,
  reminderRunLogSummary,
  reminderRunnerOrigin,
  reminderRunUrl,
  REMINDER_SCHEDULE_CRON,
  REMINDER_SCHEDULE_LOCAL,
  REMINDER_SCHEDULE_UTC,
} from "../src/lib/scheduled-reminders";

test("daily reminder cron is 02:30 UTC, which is 8:00 AM Asia/Colombo", () => {
  assert.equal(REMINDER_SCHEDULE_CRON, "30 2 * * *");
  assert.equal(REMINDER_SCHEDULE_UTC, "02:30 UTC");
  assert.equal(REMINDER_SCHEDULE_LOCAL, "8:00 AM Asia/Colombo");
});

test("reminder runner origin prefers APP_BASE_URL, then the Netlify site URL", () => {
  assert.equal(
    reminderRunnerOrigin({
      appBaseUrl: "https://clientchase-fef9.netlify.app/settings",
      siteUrl: "https://ignored.example",
    }),
    "https://clientchase-fef9.netlify.app",
  );
  assert.equal(
    reminderRunnerOrigin({
      siteUrl: "https://clientchase-fef9.netlify.app",
      deployUrl: "https://deploy-preview-1--clientchase-fef9.netlify.app",
    }),
    "https://clientchase-fef9.netlify.app",
  );
  assert.equal(reminderRunnerOrigin({ appBaseUrl: "not-a-url" }), null);
  assert.equal(
    reminderRunUrl("https://clientchase-fef9.netlify.app"),
    "https://clientchase-fef9.netlify.app/api/reminders/run",
  );
});

test("scheduled reminder invoke posts the bearer secret and never echoes it", async () => {
  const calls: { url: string; authorization: string | null }[] = [];
  const result = await invokeReminderRun({
    origin: "https://clientchase-fef9.netlify.app",
    secret: "test-reminders-secret",
    fetchImpl: async (url, init) => {
      const headers = new Headers(init?.headers);
      calls.push({
        url: String(url),
        authorization: headers.get("authorization"),
      });
      return new Response(JSON.stringify({ mode: "preview", scanned: 2, sent: 0, simulated: 1, skipped: 1, errors: 0 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, "https://clientchase-fef9.netlify.app/api/reminders/run");
  assert.equal(calls[0]?.authorization, "Bearer test-reminders-secret");
  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.deepEqual(reminderRunLogSummary(result.body), {
    mode: "preview",
    scanned: 2,
    sent: 0,
    simulated: 1,
    skipped: 1,
    errors: 0,
  });
  assert.equal(JSON.stringify(result).includes("test-reminders-secret"), false);
});

test("scheduled reminder invoke fails closed when the secret is missing", async () => {
  await assert.rejects(
    () =>
      invokeReminderRun({
        origin: "https://clientchase-fef9.netlify.app",
        secret: "   ",
        fetchImpl: async () => {
          throw new Error("fetch should not run");
        },
      }),
    /secret is not configured/,
  );
});
