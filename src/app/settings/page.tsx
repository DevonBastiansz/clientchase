import { AppHeader } from "@/components/AppHeader";
import { SettingsActions } from "@/components/SettingsActions";
import { WorkspaceOrigin } from "@/components/WorkspaceOrigin";
import { listAudit } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";
import { setupHealth } from "@/lib/health";
import { loadOwnerPage } from "@/lib/owner";
import { PLAN_LIMITS } from "@/lib/plans";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const owner = await loadOwnerPage();
  const health = await setupHealth(owner.workspace);
  const audit = await listAudit(owner.workspace.id);
  const limits = PLAN_LIMITS[owner.workspace.plan];

  return (
    <div className="min-h-screen">
      <AppHeader
        current="settings"
        viewer={{ name: owner.displayName, plan: owner.workspace.plan }}
      />
      <WorkspaceOrigin />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-2 text-[var(--muted)]">Live readiness for this workspace. Nothing here invents a delivery or a charge.</p>

        <section className="mt-8 grid gap-4 md:grid-cols-2">
          <HealthCard
            title="Database"
            value={health.database === "managed-postgres" ? "Managed Postgres" : "PGlite local fallback"}
          />
          <HealthCard
            title="Email"
            value={health.emailMode === "live" ? "Resend key present" : "Simulated preview mode"}
            detail={`Sender ${health.sender.from}. ${health.sender.warning ?? ""}`.trim()}
          />
          <HealthCard title="Storage" value={health.storage === "s3" ? "S3-compatible object storage" : "Postgres"} />
          <HealthCard
            title="Billing / plan"
            value={`${owner.workspace.plan} · ${health.billing === "configured" ? "Polar configured" : "Polar not configured"}`}
            detail={`${health.billing === "configured" ? "Polar checkout is connected." : "Billing not connected yet."} Limits: ${limits.activeRequests} active requests, ${limits.templates} templates.`}
          />
          <HealthCard
            title="Automated reminders"
            value={
              health.lastReminderRun
                ? `${health.lastReminderRun.trigger} · ${formatDateTime(health.lastReminderRun.created_at)}`
                : "No reminder run recorded yet"
            }
            detail={
              health.lastReminderRun
                ? `Scanned ${health.lastReminderRun.scanned}, sent ${health.lastReminderRun.sent}, simulated ${health.lastReminderRun.simulated}, skipped ${health.lastReminderRun.skipped}, errors ${health.lastReminderRun.errors}.`
                : "Netlify runs this check daily at 8:00 AM Asia/Colombo. You can also use Run due reminders now."
            }
          />
        </section>

        <div className="mt-8">
          <SettingsActions billingConnected={health.billing === "configured"} />
        </div>

        <section className="mt-8 rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Audit log</h2>
          {audit.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--muted)]">No workspace events recorded yet.</p>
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

function HealthCard({ title, value, detail }: { title: string; value: string; detail?: string }) {
  return (
    <article className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5">
      <p className="text-sm text-[var(--muted)]">{title}</p>
      <p className="mt-2 font-medium">{value}</p>
      {detail ? <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{detail}</p> : null}
    </article>
  );
}
