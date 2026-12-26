import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { CopyLinkButton } from "@/components/CopyLinkButton";
import { ProgressBar } from "@/components/ProgressBar";
import { StatusBadge } from "@/components/StatusBadge";
import { WorkspaceOrigin } from "@/components/WorkspaceOrigin";
import { emailMode, senderStatus } from "@/lib/email";
import { formatDate, formatDateTime } from "@/lib/format";
import { loadOwnerPage } from "@/lib/owner";
import { listRequests } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; archived?: string }>;
}) {
  const owner = await loadOwnerPage();
  const params = await searchParams;
  const archived = params.archived === "1";
  const requests = await listRequests(owner.workspace.id, {
    q: params.q,
    status: params.status,
    archived,
  });
  const live = emailMode() === "live";
  const sender = senderStatus();
  const exportQuery = new URLSearchParams();
  if (params.q) exportQuery.set("q", params.q);
  if (params.status) exportQuery.set("status", params.status);
  if (archived) exportQuery.set("archived", "1");

  return (
    <div className="min-h-screen">
      <AppHeader
        current="dashboard"
        viewer={{ name: owner.displayName, plan: owner.workspace.plan }}
      />
      <WorkspaceOrigin />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Requests</h1>
            <p className="mt-2 text-[var(--muted)]">
              Sample requests are labeled Demo so you can try the portal, uploads, and reminder preview immediately.
            </p>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {live
                ? "Resend is connected. Magic-link and reminder emails are sent for real."
                : "Email is in preview mode. Nothing is delivered until RESEND_API_KEY is set."}
            </p>
            {sender.warning ? <p className="mt-1 text-sm text-[var(--muted)]">{sender.warning}</p> : null}
          </div>
          <Link
            href="/dashboard/requests/new"
            className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
          >
            New request
          </Link>
        </div>

        <form className="mt-6 grid gap-3 rounded-lg border border-[var(--line)] bg-[var(--card)] p-4 md:grid-cols-[1fr_auto_auto_auto]" method="get">
          <input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Search title, client, or email"
            className="rounded-md border border-[var(--line)] px-3 py-2 text-sm"
          />
          <select name="status" defaultValue={params.status ?? ""} className="rounded-md border border-[var(--line)] px-3 py-2 text-sm">
            <option value="">All statuses</option>
            <option value="not_started">Not started</option>
            <option value="partial">Partial</option>
            <option value="complete">Complete</option>
          </select>
          <select name="archived" defaultValue={archived ? "1" : "0"} className="rounded-md border border-[var(--line)] px-3 py-2 text-sm">
            <option value="0">Active</option>
            <option value="1">Archived</option>
          </select>
          <button type="submit" className="rounded-md border border-[var(--line)] px-4 py-2 text-sm">
            Filter
          </button>
        </form>
        <p className="mt-3 text-sm">
          <a className="text-[var(--accent-text)] underline-offset-2 hover:underline" href={`/api/requests/export?${exportQuery.toString()}`}>
            Export CSV
          </a>
        </p>

        <div className="mt-8 grid gap-4">
          {requests.length === 0 ? <p className="text-sm text-[var(--muted)]">No requests match this filter.</p> : null}
          {requests.map((request) => (
            <article key={request.id} className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{request.title}</h2>
                    <StatusBadge status={request.status} />
                    {request.is_demo ? (
                      <span className="rounded-md bg-[var(--idle-soft)] px-2.5 py-1 text-xs text-[var(--muted)]">
                        Sample data
                      </span>
                    ) : null}
                    {request.token_revoked_at ? (
                      <span className="rounded-md bg-[var(--idle-soft)] px-2.5 py-1 text-xs text-[var(--muted)]">
                        Link revoked
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {request.client_name} · {request.client_email}
                  </p>
                </div>
                <Link href={`/dashboard/requests/${request.id}`} className="text-sm font-medium text-[var(--accent-text)] underline-offset-2 hover:underline">
                  Open request
                </Link>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-[1.2fr_0.8fr]">
                <ProgressBar done={request.required_done} total={request.required_total} />
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-[var(--muted)]">Due</dt>
                    <dd>{formatDate(request.due_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">Last reminder</dt>
                    <dd>
                      {request.last_reminder_at
                        ? `Day ${request.last_reminder_day ?? "—"} · ${formatDateTime(request.last_reminder_at)}`
                        : "None yet"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <CopyLinkButton path={`/r/${request.token}`} />
                <Link
                  href={`/r/${request.token}`}
                  className="rounded-md border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-sm hover:border-[var(--accent)]"
                >
                  Open client portal
                </Link>
                <Link
                  href={`/dashboard/requests/${request.id}#reminders`}
                  className="rounded-md border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-sm hover:border-[var(--accent)]"
                >
                  Preview reminders
                </Link>
                {request.status !== "complete" ? (
                  <form action={`/api/requests/${request.id}/complete`} method="post">
                    <button
                      type="submit"
                      className="rounded-md border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-sm hover:border-[var(--accent)]"
                    >
                      Mark complete
                    </button>
                  </form>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
