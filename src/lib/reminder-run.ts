import { writeAudit } from "./audit";
import { sendReminderStage } from "./deliver";
import { emailMode } from "./email";
import { newId } from "./ids";
import { sql } from "./db";
import { getRequest, listOpenRequestsForReminders, sentReminderDays } from "./queries";
import { configuredAppBaseUrl } from "./app-url";
import { dueReminderDay } from "./reminder-schedule";

export type ReminderRunResult = {
  scanned: number;
  sent: number;
  simulated: number;
  skipped: number;
  errors: number;
  details: { requestId: string; day: number | null; result: string }[];
};

export async function runDueReminders(
  now = new Date(),
  options: { workspaceId?: string; trigger?: string } = {},
): Promise<ReminderRunResult> {
  const open = await listOpenRequestsForReminders(50, options.workspaceId);
  const result: ReminderRunResult = {
    scanned: open.length,
    sent: 0,
    simulated: 0,
    skipped: 0,
    errors: 0,
    details: [],
  };

  for (const row of open) {
    const request = await getRequest(row.workspace_id, row.id);
    if (!request || request.status === "complete" || request.reminders_stopped) {
      result.skipped += 1;
      result.details.push({ requestId: row.id, day: null, result: "stopped" });
      continue;
    }
    const day = dueReminderDay({
      createdAt: request.created_at,
      sentDays: await sentReminderDays(request.id),
      now,
    });
    if (!day) {
      result.skipped += 1;
      result.details.push({ requestId: row.id, day: null, result: "not_due" });
      continue;
    }
    const origin = configuredAppBaseUrl() || row.portal_origin;
    if (!origin) {
      result.skipped += 1;
      result.details.push({ requestId: row.id, day, result: "missing_origin" });
      continue;
    }
    const outcome = await sendReminderStage({
      workspaceId: row.workspace_id,
      requestId: row.id,
      day,
      origin,
    });
    if (!outcome.ok) {
      result.errors += 1;
      result.details.push({ requestId: row.id, day, result: "error" });
      continue;
    }
    if (outcome.message.includes("already logged")) {
      result.skipped += 1;
      result.details.push({ requestId: row.id, day, result: "already_logged" });
      continue;
    }
    if (outcome.simulated) result.simulated += 1;
    else result.sent += 1;
    result.details.push({
      requestId: row.id,
      day,
      result: outcome.simulated ? "simulated" : "sent",
    });
  }

  await sql(
    `insert into reminder_runs (id, workspace_id, trigger, mode, scanned, sent, simulated, skipped, errors)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      newId(),
      options.workspaceId ?? null,
      options.trigger ?? "cron",
      emailMode(),
      result.scanned,
      result.sent,
      result.simulated,
      result.skipped,
      result.errors,
    ],
  );
  if (options.workspaceId) {
    await writeAudit({
      workspaceId: options.workspaceId,
      action: "reminders_run",
      detail: `Scanned ${result.scanned}, simulated ${result.simulated}, sent ${result.sent}, skipped ${result.skipped}, errors ${result.errors}.`,
    });
  }

  return result;
}
