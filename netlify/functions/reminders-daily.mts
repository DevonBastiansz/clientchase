import type { Config, Context } from "@netlify/functions";
import {
  invokeReminderRun,
  reminderRunLogSummary,
  reminderRunnerOrigin,
  REMINDER_SCHEDULE_CRON,
} from "../../src/lib/scheduled-reminders";

function env(name: string): string {
  const fromNetlify = typeof Netlify === "undefined" ? "" : (Netlify.env.get(name) ?? "");
  return (fromNetlify || process.env[name] || "").trim();
}

const remindersDaily = async (req: Request, context: Context) => {
  let nextRun: string | null = null;
  try {
    const payload = (await req.json()) as { next_run?: unknown };
    nextRun = typeof payload.next_run === "string" ? payload.next_run : null;
  } catch {
    nextRun = null;
  }

  const origin = reminderRunnerOrigin({
    appBaseUrl: env("APP_BASE_URL"),
    siteUrl: context.site?.url,
    deployUrl: env("URL") || env("DEPLOY_PRIME_URL"),
  });
  const secret = env("CLIENTCHASE_REMINDERS_SECRET");

  if (!origin) {
    console.error("[clientchase:reminders-daily] site origin is not configured");
    throw new Error("Reminder runner origin is not configured.");
  }
  if (!secret) {
    console.error("[clientchase:reminders-daily] CLIENTCHASE_REMINDERS_SECRET is not configured");
    throw new Error("Reminder runner secret is not configured.");
  }

  console.log("[clientchase:reminders-daily] starting", {
    origin,
    next_run: nextRun,
    deploy: context.deploy?.context ?? null,
  });

  const result = await invokeReminderRun({ origin, secret });
  const summary = reminderRunLogSummary(result.body);
  if (!result.ok) {
    console.error("[clientchase:reminders-daily] reminder run failed", {
      status: result.status,
      ...summary,
    });
    throw new Error(`Reminder run failed with status ${result.status}.`);
  }

  console.log("[clientchase:reminders-daily] finished", {
    status: result.status,
    ...summary,
  });

  return new Response("ok");
};

export default remindersDaily;

export const config: Config = {
  schedule: REMINDER_SCHEDULE_CRON, // 8:00 AM Asia/Colombo; Netlify cron is UTC
};
