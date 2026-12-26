import { safeOrigin } from "./origin";

/** 02:30 UTC is 8:00 AM Asia/Colombo. Sri Lanka does not observe daylight saving time. */
export const REMINDER_SCHEDULE_CRON = "30 2 * * *";
export const REMINDER_SCHEDULE_UTC = "02:30 UTC";
export const REMINDER_SCHEDULE_LOCAL = "8:00 AM Asia/Colombo";

export function reminderRunnerOrigin(input: {
  appBaseUrl?: string | null;
  siteUrl?: string | null;
  deployUrl?: string | null;
}): string | null {
  return safeOrigin(input.appBaseUrl) || safeOrigin(input.siteUrl) || safeOrigin(input.deployUrl);
}

export function reminderRunUrl(origin: string): string {
  return `${origin.replace(/\/$/, "")}/api/reminders/run`;
}

export type ReminderRunInvokeResult = {
  ok: boolean;
  status: number;
  body: unknown;
};

export async function invokeReminderRun(input: {
  origin: string;
  secret: string;
  fetchImpl?: typeof fetch;
}): Promise<ReminderRunInvokeResult> {
  const origin = safeOrigin(input.origin);
  const secret = input.secret.trim();
  if (!origin) {
    throw new Error("Reminder runner origin is not configured.");
  }
  if (!secret) {
    throw new Error("Reminder runner secret is not configured.");
  }

  const response = await (input.fetchImpl ?? fetch)(reminderRunUrl(origin), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
    },
  });

  let body: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = { error: "Reminder runner returned a non-JSON response." };
    }
  }

  return {
    ok: response.ok,
    status: response.status,
    body,
  };
}

export function reminderRunLogSummary(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== "object") return {};
  const value = body as Record<string, unknown>;
  const summary: Record<string, unknown> = {};
  for (const key of ["mode", "scanned", "sent", "simulated", "skipped", "errors"] as const) {
    if (key in value) summary[key] = value[key];
  }
  if (typeof value.error === "string") summary.error = value.error;
  return summary;
}
