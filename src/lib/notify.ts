import { sendTransactionalEmail } from "./email";
import { sql, sqlOne } from "./db";
import { getWorkspaceById } from "./workspace";

export async function notifyOwnerIfComplete(workspaceId: string, requestId: string): Promise<void> {
  const request = await sqlOne<{
    title: string;
    client_name: string;
    status: string;
    completion_notified_at: string | Date | null;
  }>(
    "select title, client_name, status, completion_notified_at from requests where id = $1 and workspace_id = $2",
    [requestId, workspaceId],
  );
  if (!request || request.status !== "complete" || request.completion_notified_at) return;
  const workspace = await getWorkspaceById(workspaceId);
  const to = workspace?.notify_email?.trim() ?? "";
  if (!to) return;

  const result = await sendTransactionalEmail({
    to,
    subject: `Client files complete: ${request.title}`,
    text: `${request.client_name} has uploaded every required item for ${request.title}.`,
  });
  if (!result.ok) return;
  await sql("update requests set completion_notified_at = now() where id = $1 and completion_notified_at is null", [
    requestId,
  ]);
}
