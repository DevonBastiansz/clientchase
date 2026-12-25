import Link from "next/link";
import { polarConfigured } from "@/lib/polar";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const billingConnected = polarConfigured();
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <div className="font-semibold tracking-tight">ClientChase</div>
        <div className="flex items-center gap-2">
          <Link href="/login" className="rounded-full px-3 py-2 text-sm text-[var(--muted)] hover:text-[var(--foreground)]">
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-dark)]"
          >
            Create account
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <section className="grid gap-10 py-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-16">
          <div>
            <p className="mb-4 text-sm font-medium uppercase tracking-[0.16em] text-[var(--accent)]">
              For bookkeepers, accountants, and web designers
            </p>
            <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Stop chasing client files across email and WhatsApp.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-[var(--muted)]">
              Send one checklist link. Clients upload without logging in, and automatic Day 3, Day 7, and Day 14
              reminders chase what is still missing.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="rounded-full bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white hover:bg-[var(--accent-dark)]"
              >
                Create account
              </Link>
              <a
                href="#pricing"
                className="rounded-full border border-[var(--line)] bg-white px-5 py-3 text-sm font-medium hover:border-[var(--accent)]"
              >
                See pricing
              </a>
            </div>
            <p className="mt-4 text-sm text-[var(--muted)]">
              {billingConnected
                ? "Paid plans open Polar checkout for the signed-in workspace. The demo dashboard stays available."
                : "Billing not connected yet. Create an account to open your workspace. No charges are created."}
            </p>
          </div>

          <div className="rounded-3xl border border-[var(--line)] bg-white p-6 shadow-sm">
            <p className="text-sm font-medium text-[var(--muted)]">What the client sees</p>
            <h2 className="mt-2 text-xl font-semibold">Month-end books checklist</h2>
            <ul className="mt-5 space-y-3 text-sm">
              {[
                ["Bank statements for the month", "Uploaded"],
                ["Credit card statements", "Uploaded"],
                ["Sales invoices issued", "Waiting"],
                ["Expense receipts", "Waiting"],
              ].map(([label, state]) => (
                <li key={label} className="flex items-center justify-between rounded-2xl bg-[var(--background)] px-4 py-3">
                  <span>{label}</span>
                  <span className={state === "Uploaded" ? "text-[var(--accent)]" : "text-[var(--muted)]"}>{state}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-[var(--muted)]">Illustrative preview of the no-login client portal.</p>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[
            ["One link", "Share a magic link. Clients open it on a phone and upload PDFs, images, CSVs, and docs."],
            ["Clear status", "See Complete, Partial, or Not started, with a progress bar and the last reminder sent."],
            ["Reminders that stop", "Day 3, 7, and 14 reminders fill in the missing items. Reminders stop when the request is complete."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-3xl border border-[var(--line)] bg-white p-6">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{body}</p>
            </article>
          ))}
        </section>

        <section id="pricing" className="mt-16">
          <h2 className="text-2xl font-semibold tracking-tight">Simple pricing</h2>
          <p className="mt-2 max-w-2xl text-[var(--muted)]">
            {billingConnected
              ? "Two plans. Checkout opens Polar for the signed-in workspace."
              : "Two plans. Billing not connected yet, so both buttons open account sign-up."}
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="rounded-3xl border border-[var(--line)] bg-white p-6">
              <p className="text-sm font-medium text-[var(--muted)]">Solo</p>
              <p className="mt-2 text-4xl font-semibold">
                $15<span className="text-base font-medium text-[var(--muted)]">/mo</span>
              </p>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                For a solo bookkeeper, accountant, or designer collecting files from a smaller client list.
              </p>
              <Link
                href={billingConnected ? "/settings?checkout=solo" : "/signup"}
                className="mt-6 inline-flex rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
              >
                {billingConnected ? "Checkout Solo" : "Create account"}
              </Link>
            </article>
            <article className="rounded-3xl border border-[var(--accent)] bg-white p-6">
              <p className="text-sm font-medium text-[var(--accent)]">Firm</p>
              <p className="mt-2 text-4xl font-semibold">
                $29<span className="text-base font-medium text-[var(--muted)]">/mo</span>
              </p>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
                For a small firm that wants the same checklist, portal, and reminder workflow across more clients.
              </p>
              <Link
                href={billingConnected ? "/settings?checkout=firm" : "/signup"}
                className="mt-6 inline-flex rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
              >
                {billingConnected ? "Checkout Firm" : "Create account"}
              </Link>
            </article>
          </div>
        </section>
      </main>
    </div>
  );
}
