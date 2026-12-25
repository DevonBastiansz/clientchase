import { writeAudit } from "./audit";
import { sql, sqlOne } from "./db";
import { newId, newToken } from "./ids";
import { PLAN_LIMITS, planLimitMessage, withinPlanLimit } from "./plans";
import { computeStatus, progressCounts } from "./status";
import { deleteStoredUpload, readUpload, storeUpload } from "./storage";
import { magicLinkState } from "./tokens";
import { getWorkspaceById } from "./workspace";
import type {
  DocumentRequest,
  EmailLogKind,
  EmailLogStatus,
  PortalRequest,
  ReminderLog,
  RequestItem,
  RequestStatus,
  RequestSummary,
  Template,
  TemplateItem,
  UploadMeta,
} from "./types";

type TemplateRow = Omit<Template, "items">;
type RequestRow = Omit<
  DocumentRequest,
  | "items"
  | "reminder_logs"
  | "due_date"
  | "status"
  | "token_expires_at"
  | "token_revoked_at"
  | "archived_at"
  | "completion_notified_at"
  | "last_reminder_at"
  | "created_at"
  | "updated_at"
> & {
  due_date: string | Date | null;
  status: string;
  workspace_id: string;
  token_expires_at: string | Date | null;
  token_revoked_at: string | Date | null;
  archived_at: string | Date | null;
  completion_notified_at: string | Date | null;
  last_reminder_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
};
type ItemRow = Omit<RequestItem, "uploads">;
type UploadRow = UploadMeta;
type LogRow = Omit<ReminderLog, "kind" | "status"> & {
  kind: string | null;
  status: string | null;
};

function asIsoDate(value: string | Date | null): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function asIso(value: string | Date | null): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

async function loadItems(requestId: string): Promise<RequestItem[]> {
  const items = await sql<ItemRow>(
    "select id, request_id, label, required, sort_order, client_note, completed from request_items where request_id = $1 order by sort_order asc",
    [requestId],
  );
  const uploads = await sql<UploadRow>(
    "select id, item_id, request_id, filename, mime_type, size_bytes, created_at from uploads where request_id = $1 order by created_at asc",
    [requestId],
  );
  return items.map((item) => ({
    ...item,
    uploads: uploads
      .filter((upload) => upload.item_id === item.id)
      .map((upload) => ({ ...upload, created_at: asIso(upload.created_at) ?? "" })),
  }));
}

async function loadLogs(requestId: string): Promise<ReminderLog[]> {
  const logs = await sql<LogRow>(
    `select id, request_id, day_offset, subject, body, simulated, kind, status,
            provider_message_id, error_message, recipient, created_at
     from reminder_logs where request_id = $1 order by created_at desc`,
    [requestId],
  );
  return logs.map((log) => ({
    ...log,
    kind: log.kind === "magic_link" ? "magic_link" : "reminder",
    status: normalizeStatus(log.status, log.simulated),
    provider_message_id: log.provider_message_id,
    error_message: log.error_message,
    recipient: log.recipient,
    created_at: asIso(log.created_at) ?? "",
  }));
}

function normalizeStatus(status: string | null, simulated: boolean): EmailLogStatus {
  if (status === "pending" || status === "simulated" || status === "sent" || status === "error") return status;
  return simulated ? "simulated" : "sent";
}

function hydrateRequest(row: RequestRow, items: RequestItem[], logs: ReminderLog[]): DocumentRequest {
  return {
    id: row.id,
    token: row.token,
    title: row.title,
    client_name: row.client_name,
    client_email: row.client_email,
    due_date: asIsoDate(row.due_date),
    status: row.status as RequestStatus,
    marked_complete: row.marked_complete,
    last_reminder_at: asIso(row.last_reminder_at),
    last_reminder_day: row.last_reminder_day,
    reminders_stopped: row.reminders_stopped,
    is_demo: row.is_demo,
    token_expires_at: asIso(row.token_expires_at),
    token_revoked_at: asIso(row.token_revoked_at),
    archived_at: asIso(row.archived_at),
    completion_notified_at: asIso(row.completion_notified_at),
    created_at: asIso(row.created_at) ?? "",
    updated_at: asIso(row.updated_at) ?? "",
    items,
    reminder_logs: logs,
  };
}

export function toPortalRequest(request: DocumentRequest): PortalRequest {
  return {
    id: request.id,
    token: request.token,
    title: request.title,
    client_name: request.client_name,
    due_date: request.due_date,
    status: request.status,
    marked_complete: request.marked_complete,
    last_reminder_at: request.last_reminder_at,
    last_reminder_day: request.last_reminder_day,
    reminders_stopped: request.reminders_stopped,
    is_demo: request.is_demo,
    token_expires_at: request.token_expires_at,
    token_revoked_at: request.token_revoked_at,
    archived_at: request.archived_at,
    completion_notified_at: request.completion_notified_at,
    created_at: request.created_at,
    updated_at: request.updated_at,
    items: request.items,
  };
}

const REQUEST_SELECT = `select id, workspace_id, token, title, client_name, client_email, due_date, status, marked_complete,
  last_reminder_at, last_reminder_day, reminders_stopped, is_demo, token_expires_at, token_revoked_at, archived_at,
  completion_notified_at, created_at, updated_at from requests`;

export async function listTemplates(workspaceId: string): Promise<Template[]> {
  const templates = await sql<TemplateRow>(
    "select id, name, description, created_at, updated_at from templates where workspace_id = $1 order by name asc",
    [workspaceId],
  );
  const items = await sql<TemplateItem>(
    `select i.id, i.template_id, i.label, i.required, i.sort_order
     from template_items i
     join templates t on t.id = i.template_id
     where t.workspace_id = $1
     order by i.sort_order asc, i.label asc`,
    [workspaceId],
  );
  return templates.map((template) => ({
    ...template,
    created_at: asIso(template.created_at) ?? "",
    updated_at: asIso(template.updated_at) ?? "",
    items: items.filter((item) => item.template_id === template.id),
  }));
}

export async function getTemplate(workspaceId: string, id: string): Promise<Template | null> {
  const templates = await listTemplates(workspaceId);
  return templates.find((template) => template.id === id) ?? null;
}

export async function saveTemplate(
  workspaceId: string,
  input: {
    id?: string;
    name: string;
    description: string;
    items: { label: string; required: boolean }[];
  },
): Promise<Template | null> {
  const nowName = input.name.trim();
  const id = input.id ?? newId();
  const existing = input.id
    ? await sqlOne<{ id: string }>("select id from templates where id = $1 and workspace_id = $2", [id, workspaceId])
    : null;
  if (input.id && !existing) return null;
  if (!existing) {
    const limitError = await assertCanCreateTemplate(workspaceId);
    if (limitError) throw new Error(limitError);
  }
  if (existing) {
    await sql("update templates set name = $2, description = $3, updated_at = now() where id = $1 and workspace_id = $4", [
      id,
      nowName,
      input.description.trim(),
      workspaceId,
    ]);
    await sql("delete from template_items where template_id = $1", [id]);
  } else {
    await sql("insert into templates (id, workspace_id, name, description) values ($1, $2, $3, $4)", [
      id,
      workspaceId,
      nowName,
      input.description.trim(),
    ]);
  }
  for (const [index, item] of input.items.entries()) {
    await sql(
      "insert into template_items (id, template_id, label, required, sort_order) values ($1, $2, $3, $4, $5)",
      [newId(), id, item.label.trim(), item.required, index],
    );
  }
  return getTemplate(workspaceId, id);
}

export async function duplicateTemplate(workspaceId: string, id: string): Promise<Template | null> {
  const template = await getTemplate(workspaceId, id);
  if (!template) return null;
  return saveTemplate(workspaceId, {
    name: `${template.name} (copy)`,
    description: template.description,
    items: template.items.map((item) => ({ label: item.label, required: item.required })),
  });
}

export async function deleteTemplate(workspaceId: string, id: string): Promise<boolean> {
  const existing = await sqlOne<{ id: string }>("select id from templates where id = $1 and workspace_id = $2", [
    id,
    workspaceId,
  ]);
  if (!existing) return false;
  await sql("delete from templates where id = $1 and workspace_id = $2", [id, workspaceId]);
  return true;
}

export async function refreshRequestStatus(requestId: string): Promise<RequestStatus> {
  const row = await sqlOne<RequestRow>(`${REQUEST_SELECT} where id = $1`, [requestId]);
  if (!row) throw new Error("Request not found");
  const items = await loadItems(requestId);
  const status = computeStatus(items, row.marked_complete);
  const remindersStopped = status === "complete";
  await sql("update requests set status = $2, reminders_stopped = $3, updated_at = now() where id = $1", [
    requestId,
    status,
    remindersStopped,
  ]);
  for (const item of items) {
    const done = item.uploads.length > 0;
    if (item.completed !== done) {
      await sql("update request_items set completed = $2 where id = $1", [item.id, done]);
    }
  }
  return status;
}

export async function countActiveRequests(workspaceId: string): Promise<number> {
  const row = await sqlOne<{ count: number }>(
    "select count(*)::int as count from requests where workspace_id = $1 and archived_at is null",
    [workspaceId],
  );
  return Number(row?.count ?? 0);
}

export async function countTemplates(workspaceId: string): Promise<number> {
  const row = await sqlOne<{ count: number }>(
    "select count(*)::int as count from templates where workspace_id = $1",
    [workspaceId],
  );
  return Number(row?.count ?? 0);
}

export async function assertCanCreateRequest(workspaceId: string): Promise<string | null> {
  const workspace = await getWorkspaceById(workspaceId);
  const plan = workspace?.plan ?? "demo";
  const limit = PLAN_LIMITS[plan].activeRequests;
  if (!withinPlanLimit(await countActiveRequests(workspaceId), limit)) {
    return planLimitMessage(plan, "requests", limit);
  }
  return null;
}

export async function assertCanCreateTemplate(workspaceId: string): Promise<string | null> {
  const workspace = await getWorkspaceById(workspaceId);
  const plan = workspace?.plan ?? "demo";
  const limit = PLAN_LIMITS[plan].templates;
  if (!withinPlanLimit(await countTemplates(workspaceId), limit)) {
    return planLimitMessage(plan, "templates", limit);
  }
  return null;
}

export async function listRequests(
  workspaceId: string,
  filters: { q?: string; status?: string; archived?: boolean } = {},
): Promise<RequestSummary[]> {
  const clauses = ["workspace_id = $1"];
  const params: unknown[] = [workspaceId];
  if (filters.archived) clauses.push("archived_at is not null");
  else clauses.push("archived_at is null");
  if (filters.status && ["not_started", "partial", "complete"].includes(filters.status)) {
    params.push(filters.status);
    clauses.push(`status = $${params.length}`);
  }
  if (filters.q?.trim()) {
    params.push(`%${filters.q.trim()}%`);
    clauses.push(`(title ilike $${params.length} or client_name ilike $${params.length} or client_email ilike $${params.length})`);
  }
  const rows = await sql<RequestRow>(
    `${REQUEST_SELECT} where ${clauses.join(" and ")} order by created_at desc`,
    params,
  );
  const summaries: RequestSummary[] = [];
  for (const row of rows) {
    const items = await loadItems(row.id);
    const counts = progressCounts(items);
    summaries.push({
      ...hydrateRequest(row, items, []),
      ...counts,
    });
  }
  return summaries;
}

export async function getRequest(workspaceId: string, id: string): Promise<DocumentRequest | null> {
  const row = await sqlOne<RequestRow>(`${REQUEST_SELECT} where id = $1 and workspace_id = $2`, [id, workspaceId]);
  if (!row) return null;
  return hydrateRequest(row, await loadItems(id), await loadLogs(id));
}

export async function getRequestByToken(token: string): Promise<DocumentRequest | null> {
  if (!token || token.length < 16 || token.length > 80) return null;
  const row = await sqlOne<RequestRow>(`${REQUEST_SELECT} where token = $1`, [token]);
  if (!row) return null;
  if (magicLinkState({ revokedAt: row.token_revoked_at, expiresAt: row.token_expires_at }) !== "ok") return null;
  return hydrateRequest(row, await loadItems(row.id), await loadLogs(row.id));
}

export async function describeTokenFailure(token: string): Promise<"missing" | "revoked" | "expired"> {
  if (!token || token.length < 16 || token.length > 80) return "missing";
  const row = await sqlOne<RequestRow>(`${REQUEST_SELECT} where token = $1`, [token]);
  if (!row) return "missing";
  const state = magicLinkState({ revokedAt: row.token_revoked_at, expiresAt: row.token_expires_at });
  return state === "ok" ? "missing" : state;
}

export async function getRequestWorkspaceId(requestId: string): Promise<string | null> {
  const row = await sqlOne<{ workspace_id: string | null }>("select workspace_id from requests where id = $1", [
    requestId,
  ]);
  return row?.workspace_id ?? null;
}

export async function createRequest(
  workspaceId: string,
  input: {
    title: string;
    client_name: string;
    client_email: string;
    due_date: string | null;
    token_expires_at?: string | null;
    items: { label: string; required: boolean }[];
    is_demo?: boolean;
  },
): Promise<DocumentRequest> {
  const limitError = await assertCanCreateRequest(workspaceId);
  if (limitError) throw new Error(limitError);
  const id = newId();
  const token = newToken();
  await sql(
    `insert into requests (id, workspace_id, token, title, client_name, client_email, due_date, status, is_demo, token_expires_at)
     values ($1, $2, $3, $4, $5, $6, $7, 'not_started', $8, $9)`,
    [
      id,
      workspaceId,
      token,
      input.title.trim(),
      input.client_name.trim(),
      input.client_email.trim(),
      input.due_date,
      Boolean(input.is_demo),
      input.token_expires_at ?? null,
    ],
  );
  for (const [index, item] of input.items.entries()) {
    await sql(
      "insert into request_items (id, request_id, label, required, sort_order) values ($1, $2, $3, $4, $5)",
      [newId(), id, item.label.trim(), item.required, index],
    );
  }
  const created = await getRequest(workspaceId, id);
  if (!created) throw new Error("Request was not created");
  await writeAudit({
    workspaceId,
    requestId: id,
    action: "request_created",
    detail: created.title,
  });
  return created;
}

export async function markRequestComplete(workspaceId: string, id: string): Promise<DocumentRequest | null> {
  const existing = await getRequest(workspaceId, id);
  if (!existing) return null;
  await sql(
    "update requests set marked_complete = true, status = 'complete', reminders_stopped = true, updated_at = now() where id = $1 and workspace_id = $2",
    [id, workspaceId],
  );
  await writeAudit({ workspaceId, requestId: id, action: "request_completed", detail: "Marked complete by owner." });
  const { notifyOwnerIfComplete } = await import("./notify");
  await notifyOwnerIfComplete(workspaceId, id);
  return getRequest(workspaceId, id);
}

export async function setRequestArchived(workspaceId: string, id: string, archived: boolean): Promise<DocumentRequest | null> {
  const existing = await getRequest(workspaceId, id);
  if (!existing) return null;
  await sql(
    `update requests
     set archived_at = case when $3 then now() else null end, updated_at = now()
     where id = $1 and workspace_id = $2`,
    [id, workspaceId, archived],
  );
  await writeAudit({
    workspaceId,
    requestId: id,
    action: archived ? "request_archived" : "request_unarchived",
    detail: existing.title,
  });
  return getRequest(workspaceId, id);
}

export async function revokeMagicLink(workspaceId: string, id: string): Promise<DocumentRequest | null> {
  const existing = await getRequest(workspaceId, id);
  if (!existing) return null;
  await sql(
    "update requests set token_revoked_at = now(), updated_at = now() where id = $1 and workspace_id = $2",
    [id, workspaceId],
  );
  await writeAudit({ workspaceId, requestId: id, action: "magic_link_revoked", detail: "Magic link revoked." });
  return getRequest(workspaceId, id);
}

export async function regenerateMagicLink(
  workspaceId: string,
  id: string,
  expiresAt: string | null,
): Promise<DocumentRequest | null> {
  const existing = await getRequest(workspaceId, id);
  if (!existing) return null;
  await sql(
    `update requests
     set token = $3, token_revoked_at = null, token_expires_at = $4, updated_at = now()
     where id = $1 and workspace_id = $2`,
    [id, workspaceId, newToken(), expiresAt],
  );
  await writeAudit({ workspaceId, requestId: id, action: "magic_link_regenerated", detail: "Magic link regenerated." });
  return getRequest(workspaceId, id);
}

export async function saveItemNote(token: string, itemId: string, note: string): Promise<DocumentRequest | null> {
  const request = await getRequestByToken(token);
  if (!request) return null;
  if (request.status === "complete") return request;
  const item = request.items.find((entry) => entry.id === itemId);
  if (!item) return null;
  await sql("update request_items set client_note = $2 where id = $1 and request_id = $3", [itemId, note, request.id]);
  await refreshRequestStatus(request.id);
  return getRequestByToken(token);
}

export async function addUpload(input: {
  token: string;
  itemId: string;
  filename: string;
  mimeType: string;
  size: number;
  content: Buffer;
}): Promise<DocumentRequest | null> {
  const request = await getRequestByToken(input.token);
  if (!request) return null;
  if (request.status === "complete") return request;
  const item = request.items.find((entry) => entry.id === input.itemId);
  if (!item) return null;
  const workspaceId = await getRequestWorkspaceId(request.id);
  if (!workspaceId) return null;
  const previous = await sql<{ id: string; storage_backend: string | null; storage_key: string | null }>(
    "select id, storage_backend, storage_key from uploads where item_id = $1",
    [input.itemId],
  );
  for (const upload of previous) {
    await deleteStoredUpload({ backend: upload.storage_backend, key: upload.storage_key });
  }
  await sql("delete from uploads where item_id = $1", [input.itemId]);
  const uploadId = newId();
  const stored = await storeUpload({ workspaceId, uploadId, content: input.content });
  await sql(
    `insert into uploads (id, workspace_id, item_id, request_id, filename, mime_type, size_bytes, content, storage_backend, storage_key)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      uploadId,
      workspaceId,
      input.itemId,
      request.id,
      input.filename,
      input.mimeType,
      input.size,
      stored.content,
      stored.backend,
      stored.key,
    ],
  );
  await writeAudit({
    workspaceId,
    requestId: request.id,
    action: previous.length > 0 ? "file_replaced" : "file_uploaded",
    detail: input.filename,
  });
  const status = await refreshRequestStatus(request.id);
  if (status !== request.status) {
    await writeAudit({
      workspaceId,
      requestId: request.id,
      action: "request_status_changed",
      detail: `${request.status} → ${status}`,
    });
  }
  if (status === "complete") {
    await writeAudit({
      workspaceId,
      requestId: request.id,
      action: "request_completed",
      detail: "All required items uploaded.",
    });
    const { notifyOwnerIfComplete } = await import("./notify");
    await notifyOwnerIfComplete(workspaceId, request.id);
  }
  return getRequestByToken(input.token);
}

export async function removeUpload(token: string, itemId: string): Promise<DocumentRequest | null> {
  const request = await getRequestByToken(token);
  if (!request) return null;
  if (request.status === "complete") return request;
  const item = request.items.find((entry) => entry.id === itemId);
  if (!item) return null;
  const existing = await sql<{ storage_backend: string | null; storage_key: string | null; filename: string }>(
    "select storage_backend, storage_key, filename from uploads where item_id = $1",
    [itemId],
  );
  for (const upload of existing) {
    await deleteStoredUpload({ backend: upload.storage_backend, key: upload.storage_key });
  }
  await sql("delete from uploads where item_id = $1", [itemId]);
  await sql("update request_items set completed = false where id = $1", [itemId]);
  const workspaceId = await getRequestWorkspaceId(request.id);
  if (workspaceId) {
    await writeAudit({
      workspaceId,
      requestId: request.id,
      action: "file_removed",
      detail: existing[0]?.filename ?? item.label,
    });
  }
  const status = await refreshRequestStatus(request.id);
  if (workspaceId && status !== request.status) {
    await writeAudit({
      workspaceId,
      requestId: request.id,
      action: "request_status_changed",
      detail: `${request.status} → ${status}`,
    });
  }
  return getRequestByToken(token);
}

export async function getUploadForDownload(input: {
  uploadId: string;
  token?: string;
  requestId?: string;
  workspaceId?: string;
}): Promise<{ filename: string; mime_type: string; content: Buffer } | null> {
  const row = await sqlOne<{
    filename: string;
    mime_type: string;
    content: Buffer | Uint8Array;
    request_id: string;
    token: string;
    workspace_id: string | null;
    storage_backend: string | null;
    storage_key: string | null;
    token_revoked_at: string | Date | null;
    token_expires_at: string | Date | null;
  }>(
    `select u.filename, u.mime_type, u.content, u.request_id, u.storage_backend, u.storage_key,
            r.token, r.workspace_id, r.token_revoked_at, r.token_expires_at
     from uploads u join requests r on r.id = u.request_id
     where u.id = $1`,
    [input.uploadId],
  );
  if (!row) return null;
  if (input.token) {
    if (row.token !== input.token) return null;
    if (magicLinkState({ revokedAt: row.token_revoked_at, expiresAt: row.token_expires_at }) !== "ok") return null;
  }
  if (input.requestId && row.request_id !== input.requestId) return null;
  if (input.workspaceId && row.workspace_id !== input.workspaceId) return null;
  if (!input.token && !(input.requestId && input.workspaceId)) return null;
  const content = await readUpload({
    backend: row.storage_backend,
    key: row.storage_key,
    content: row.content,
  });
  return { filename: row.filename, mime_type: row.mime_type, content };
}

export async function listOpenRequestsForReminders(
  limit = 50,
  workspaceId?: string,
): Promise<{ id: string; workspace_id: string; created_at: string; portal_origin: string | null }[]> {
  const rows = await sql<{
    id: string;
    workspace_id: string;
    created_at: string | Date;
    portal_origin: string | null;
  }>(
    `select r.id, r.workspace_id, r.created_at, w.portal_origin
     from requests r
     join workspaces w on w.id = r.workspace_id
     where r.status in ('not_started', 'partial')
       and r.reminders_stopped = false
       and r.archived_at is null
       and r.workspace_id is not null
       and ($2::text is null or r.workspace_id = $2)
     order by r.created_at asc
     limit $1`,
    [limit, workspaceId ?? null],
  );
  return rows.map((row) => ({
    id: row.id,
    workspace_id: row.workspace_id,
    created_at: asIso(row.created_at) ?? "",
    portal_origin: row.portal_origin,
  }));
}

export async function sentReminderDays(requestId: string): Promise<number[]> {
  const rows = await sql<{ day_offset: number }>(
    `select day_offset from reminder_logs
     where request_id = $1 and kind = 'reminder' and status in ('pending', 'sent', 'simulated')`,
    [requestId],
  );
  return rows.map((row) => row.day_offset);
}

export async function claimReminderStage(input: {
  workspaceId: string;
  requestId: string;
  day: number;
  subject: string;
  body: string;
  recipient: string;
}): Promise<string | null> {
  await sql(
    `update reminder_logs
     set status = 'error', error_message = 'Timed out before delivery finished.'
     where request_id = $1 and day_offset = $2 and kind = 'reminder' and status = 'pending'
       and created_at < now() - interval '10 minutes'`,
    [input.requestId, input.day],
  );
  const id = newId();
  try {
    await sql(
      `insert into reminder_logs
        (id, workspace_id, request_id, day_offset, subject, body, simulated, kind, status, recipient)
       values ($1, $2, $3, $4, $5, $6, true, 'reminder', 'pending', $7)`,
      [id, input.workspaceId, input.requestId, input.day, input.subject, input.body, input.recipient],
    );
    return id;
  } catch {
    return null;
  }
}

export async function finishEmailLog(input: {
  logId: string;
  requestId: string;
  day: number | null;
  status: EmailLogStatus;
  simulated: boolean;
  providerMessageId: string | null;
  errorMessage: string | null;
}): Promise<void> {
  await sql(
    `update reminder_logs
     set status = $2, simulated = $3, provider_message_id = $4, error_message = $5
     where id = $1`,
    [input.logId, input.status, input.simulated, input.providerMessageId, input.errorMessage],
  );
  if (input.day && (input.status === "sent" || input.status === "simulated")) {
    await sql(
      "update requests set last_reminder_at = now(), last_reminder_day = $2, updated_at = now() where id = $1",
      [input.requestId, input.day],
    );
  }
}

export async function insertEmailLog(input: {
  workspaceId: string;
  requestId: string;
  day: number;
  subject: string;
  body: string;
  recipient: string;
  kind: EmailLogKind;
  status: EmailLogStatus;
  simulated: boolean;
  providerMessageId: string | null;
  errorMessage: string | null;
}): Promise<void> {
  await sql(
    `insert into reminder_logs
      (id, workspace_id, request_id, day_offset, subject, body, simulated, kind, status, provider_message_id, error_message, recipient)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      newId(),
      input.workspaceId,
      input.requestId,
      input.day,
      input.subject,
      input.body,
      input.simulated,
      input.kind,
      input.status,
      input.providerMessageId,
      input.errorMessage,
      input.recipient,
    ],
  );
  if (input.kind === "reminder" && (input.status === "sent" || input.status === "simulated")) {
    await sql(
      "update requests set last_reminder_at = now(), last_reminder_day = $2, updated_at = now() where id = $1",
      [input.requestId, input.day],
    );
  }
}

export async function readAppSetting(key: string): Promise<string | null> {
  const row = await sqlOne<{ value: string }>("select value from app_settings where key = $1", [key]);
  return row?.value ?? null;
}

export async function writeAppSetting(key: string, value: string): Promise<void> {
  await sql(
    `insert into app_settings (key, value, updated_at) values ($1, $2, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [key, value],
  );
}
