import { sql } from "./db";
import { newId } from "./ids";

export type AuditEntry = {
  id: string;
  workspace_id: string;
  request_id: string | null;
  action: string;
  detail: string;
  created_at: string;
};

export async function writeAudit(input: {
  workspaceId: string;
  requestId?: string | null;
  action: string;
  detail?: string;
}): Promise<void> {
  await sql(
    `insert into audit_logs (id, workspace_id, request_id, action, detail)
     values ($1, $2, $3, $4, $5)`,
    [newId(), input.workspaceId, input.requestId ?? null, input.action, input.detail ?? ""],
  );
}

export async function listAudit(workspaceId: string, requestId?: string, limit = 40): Promise<AuditEntry[]> {
  const rows = requestId
    ? await sql<Omit<AuditEntry, "created_at"> & { created_at: string | Date }>(
        `select id, workspace_id, request_id, action, detail, created_at
         from audit_logs where workspace_id = $1 and request_id = $2
         order by created_at desc limit $3`,
        [workspaceId, requestId, limit],
      )
    : await sql<Omit<AuditEntry, "created_at"> & { created_at: string | Date }>(
        `select id, workspace_id, request_id, action, detail, created_at
         from audit_logs where workspace_id = $1
         order by created_at desc limit $2`,
        [workspaceId, limit],
      );
  return rows.map((row) => ({
    ...row,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ""),
  }));
}
