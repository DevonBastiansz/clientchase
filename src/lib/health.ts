import { emailMode, senderStatus } from "./email";
import { polarConfigured } from "./polar";
import { sqlOne } from "./db";
import { storageBackend } from "./storage";
import type { Workspace } from "./types";

export type ReminderRunSummary = {
  created_at: string;
  trigger: string;
  mode: string;
  scanned: number;
  sent: number;
  simulated: number;
  skipped: number;
  errors: number;
};

export async function latestReminderRun(workspaceId: string): Promise<ReminderRunSummary | null> {
  const row = await sqlOne<Omit<ReminderRunSummary, "created_at"> & { created_at: string | Date }>(
    `select created_at, trigger, mode, scanned, sent, simulated, skipped, errors
     from reminder_runs
     where workspace_id = $1 or workspace_id is null
     order by created_at desc
     limit 1`,
    [workspaceId],
  );
  if (!row) return null;
  return {
    ...row,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ""),
  };
}

export async function setupHealth(workspace: Workspace) {
  const sender = senderStatus();
  return {
    database: process.env.DATABASE_URL?.trim() ? "managed-postgres" : "pglite",
    emailMode: emailMode(),
    sender,
    storage: storageBackend(),
    plan: workspace.plan,
    billing: polarConfigured() ? "configured" : "not-configured",
    subscriptionStatus: workspace.subscription_status,
    lastReminderRun: await latestReminderRun(workspace.id),
  };
}
