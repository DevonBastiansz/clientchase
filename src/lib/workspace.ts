import { sql, sqlOne } from "./db";
import { newId } from "./ids";
import { seedWorkspaceIfEmpty } from "./seed";
import type { Workspace, WorkspacePlan } from "./types";

const LOCAL_DEMO_SUB = "local-demo";

type WorkspaceRow = {
  id: string;
  owner_sub: string;
  stage: string;
  name: string;
  plan: string;
  portal_origin: string | null;
  notify_email: string | null;
  polar_customer_id: string | null;
  polar_subscription_id: string | null;
  subscription_status: string | null;
  created_at: string | Date;
};

function asIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function hydrate(row: WorkspaceRow): Workspace {
  const plan: WorkspacePlan = row.plan === "solo" || row.plan === "firm" ? row.plan : "demo";
  return {
    id: row.id,
    owner_sub: row.owner_sub,
    stage: row.stage,
    name: row.name,
    plan,
    portal_origin: row.portal_origin,
    notify_email: row.notify_email,
    polar_customer_id: row.polar_customer_id,
    polar_subscription_id: row.polar_subscription_id,
    subscription_status: row.subscription_status,
    created_at: asIso(row.created_at),
  };
}

const WORKSPACE_SELECT =
  "select id, owner_sub, stage, name, plan, portal_origin, notify_email, polar_customer_id, polar_subscription_id, subscription_status, created_at from workspaces";

export function localDevFallbackEnabled(): boolean {
  return process.env.NODE_ENV !== "production" && (process.env.RENDER?.trim() ?? "") === "";
}

export async function ensureWorkspace(input: {
  ownerSub: string;
  stage: string;
  name?: string;
}): Promise<Workspace> {
  const existing = await sqlOne<WorkspaceRow>(`${WORKSPACE_SELECT} where owner_sub = $1 and stage = $2`, [
    input.ownerSub,
    input.stage,
  ]);
  if (existing) {
    await adoptLocalLegacyRows(existing.id);
    await seedWorkspaceIfEmpty(existing.id);
    return hydrate(existing);
  }

  const id = newId();
  await sql(
    `insert into workspaces (id, owner_sub, stage, name, plan)
     values ($1, $2, $3, $4, 'demo')
     on conflict (owner_sub, stage) do nothing`,
    [id, input.ownerSub, input.stage, input.name?.trim() || "My workspace"],
  );
  const created = await sqlOne<WorkspaceRow>(`${WORKSPACE_SELECT} where owner_sub = $1 and stage = $2`, [
    input.ownerSub,
    input.stage,
  ]);
  if (!created) throw new Error("Workspace was not created");
  await adoptLocalLegacyRows(created.id);
  await seedWorkspaceIfEmpty(created.id);
  return hydrate(created);
}

export async function ensureLocalDemoWorkspace(): Promise<Workspace> {
  return ensureWorkspace({
    ownerSub: LOCAL_DEMO_SUB,
    stage: "production",
    name: "Local demo workspace",
  });
}

export async function rememberPortalOrigin(workspaceId: string, origin: string): Promise<void> {
  await sql("update workspaces set portal_origin = $2 where id = $1", [workspaceId, origin]);
}

export async function rememberNotifyEmail(workspaceId: string, email: string): Promise<void> {
  const trimmed = email.trim();
  if (!trimmed) return;
  await sql("update workspaces set notify_email = $2 where id = $1", [workspaceId, trimmed]);
}

export async function getWorkspaceById(workspaceId: string): Promise<Workspace | null> {
  const row = await sqlOne<WorkspaceRow>(`${WORKSPACE_SELECT} where id = $1`, [workspaceId]);
  return row ? hydrate(row) : null;
}

export async function setWorkspacePlan(input: {
  workspaceId: string;
  plan: WorkspacePlan;
  customerId?: string | null;
  subscriptionId?: string | null;
  status?: string | null;
}): Promise<void> {
  await sql(
    `update workspaces
     set plan = $2,
         polar_customer_id = coalesce($3, polar_customer_id),
         polar_subscription_id = coalesce($4, polar_subscription_id),
         subscription_status = coalesce($5, subscription_status)
     where id = $1`,
    [input.workspaceId, input.plan, input.customerId ?? null, input.subscriptionId ?? null, input.status ?? null],
  );
}

async function adoptLocalLegacyRows(workspaceId: string): Promise<void> {
  if (!localDevFallbackEnabled()) return;
  await sql("update templates set workspace_id = $1 where workspace_id is null", [workspaceId]);
  await sql("update requests set workspace_id = $1 where workspace_id is null", [workspaceId]);
  await sql(
    `update uploads set workspace_id = $1
     where workspace_id is null
       and request_id in (select id from requests where workspace_id = $1)`,
    [workspaceId],
  );
  await sql(
    `update reminder_logs set workspace_id = $1
     where workspace_id is null
       and request_id in (select id from requests where workspace_id = $1)`,
    [workspaceId],
  );
}
