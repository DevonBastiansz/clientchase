import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { ProgressBar } from "@/components/ProgressBar";
import { ReminderPanel } from "@/components/ReminderPanel";
import { RequestLifecycle } from "@/components/RequestLifecycle";
import { SendLinkButton } from "@/components/SendLinkButton";
import { listAudit } from "@/lib/audit";
import { StatusBadge } from "@/components/StatusBadge";
import { WorkspaceOrigin } from "@/components/WorkspaceOrigin";
import { emailMode } from "@/lib/email";
import { formatBytes } from "@/lib/files";
import { formatDate, formatDateTime } from "@/lib/format";
import { loadOwnerPage } from "@/lib/owner";
import { getRequest } from "@/lib/queries";
import { progressCounts } from "@/lib/status";

export const dynamic = "force-dynamic";

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const owner = await loadOwnerPage();
  const { id } = await params;
  const request = await getRequest(owner.workspace.id, id);
  if (!request) notFound();
  const counts = progressCounts(request.items);
  const live = emailMode() === "live";
  const audit = await listAudit(owner.workspace.id, request.id, 12);

  return (
    <div className="min-h-screen">
      <AppHeader
        current="dashboard"
        viewer={{ name: owner.displayName, plan: owner.workspace.plan }}
      />
      <WorkspaceOrigin />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link href="/dashboard" className="text-sm text-[var(--muted)]">
          ← Back to dashboard
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-semibold tracking-tight">{request.title}</h1>
              <StatusBadge status={request.status} />
            </div>
            <p className="mt-2 text-[var(--muted)]">
              {request.client_name} · {request.client_email} · Due {formatDate(request.due_date)}
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
          <ProgressBar done={counts.required_done} total={counts.required_total} />
          <p className="mt-3 text-sm text-[var(--muted)]">
            Last reminder:{" "}
            {request.last_reminder_at
              ? `Day ${request.last_reminder_day ?? "—"} · ${formatDateTime(request.last_reminder_at)}`
              : "None yet"}
          </p>
          <div className="mt-4 flex flex-wrap items-start gap-2">
            <CopyLinkButton path={`/r/${request.token}`} />
            <Link
              href={`/r/${request.token}`}
              className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm hover:border-[var(--accent)]"
            >
              Open client portal
            </Link>
            <SendLinkButton requestId={request.id} emailLive={live} />
            {request.status !== "complete" ? (
              <form action={`/api/requests/${request.id}/complete`} method="post">
                <button type="submit" className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm">
                  Mark complete
                </button>
              </form>
            ) : null}
          </div>
          <p className="mt-3 text-sm text-[var(--muted)]">
            Magic link {request.token_revoked_at ? "revoked" : "active"}
            {request.token_expires_at ? ` · expires ${formatDate(request.token_expires_at)}` : " · no expiration"}
          </p>
          <RequestLifecycle
            requestId={request.id}
            revoked={Boolean(request.token_revoked_at)}
            archived={Boolean(request.archived_at)}
          />
        </div>

        <section className="mt-6 rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Checklist</h2>
          <ul className="mt-4 space-y-3">
            {request.items.map((item) => (
              <li key={item.id} className="rounded-md bg-[var(--background)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{item.label}</p>
                  <span className="text-xs text-[var(--muted)]">{item.required ? "Required" : "Optional"}</span>
                </div>
                {item.uploads.length === 0 ? (
                  <p className="mt-2 text-sm text-[var(--muted)]">No file yet</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm">
                    {item.uploads.map((upload) => (
                      <li key={upload.id}>
                        <a
                          className="text-[var(--accent-text)] underline-offset-2 hover:underline"
                          href={`/api/files/${upload.id}?requestId=${request.id}`}
                        >
                          {upload.filename}
                        </a>{" "}
                        <span className="text-[var(--muted)]">({formatBytes(upload.size_bytes)})</span>
                      </li>
                    ))}
                  </ul>
                )}
                {item.client_note ? (
                  <p className="mt-2 text-sm text-[var(--muted)]">Client note: {item.client_note}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-6">
          <ReminderPanel request={request} emailLive={live} />
        </div>

        <section className="mt-6 rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Audit log</h2>
          {audit.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--muted)]">No events recorded for this request yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {audit.map((entry) => (
                <li key={entry.id} className="rounded-md bg-[var(--background)] p-3 text-sm">
                  <p className="font-medium">{entry.action}</p>
                  <p className="text-[var(--muted)]">
                    {formatDateTime(entry.created_at)}
                    {entry.detail ? ` · ${entry.detail}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
