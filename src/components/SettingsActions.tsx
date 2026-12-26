"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function SettingsActions({ billingConnected }: { billingConnected: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [billingMessage, setBillingMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const checkoutStarted = useRef(false);

  useEffect(() => {
    const plan = new URLSearchParams(window.location.search).get("checkout");
    if (!checkoutStarted.current && billingConnected && (plan === "solo" || plan === "firm")) {
      checkoutStarted.current = true;
      void checkout(plan);
    }
  }, [billingConnected]);

  async function sendTest() {
    setBusy(true);
    setEmailMessage("");
    const response = await fetch("/api/settings/test-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to: email }),
    });
    const data = (await response.json()) as { error?: string; message?: string; senderWarning?: string | null };
    setBusy(false);
    setEmailMessage(data.error ?? [data.message, data.senderWarning].filter(Boolean).join(" "));
    router.refresh();
  }

  async function runReminders() {
    setBusy(true);
    setReminderMessage("");
    const response = await fetch("/api/settings/reminders/run", { method: "POST" });
    const data = (await response.json()) as {
      error?: string;
      mode?: string;
      scanned?: number;
      sent?: number;
      simulated?: number;
      skipped?: number;
      errors?: number;
    };
    setBusy(false);
    if (!response.ok) {
      setReminderMessage(data.error ?? "Could not run reminders.");
      return;
    }
    setReminderMessage(
      `Reminder run finished in ${data.mode === "live" ? "live" : "preview"} mode. Scanned ${data.scanned}, sent ${data.sent}, simulated ${data.simulated}, skipped ${data.skipped}, errors ${data.errors}.`,
    );
    router.refresh();
  }

  async function checkout(plan: "solo" | "firm") {
    setBusy(true);
    setBillingMessage("");
    const response = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan, origin: window.location.origin }),
    });
    const data = (await response.json()) as { error?: string; url?: string };
    setBusy(false);
    if (!response.ok || !data.url) {
      setBillingMessage(data.error ?? "Billing not connected yet.");
      return;
    }
    window.location.href = data.url;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Send test email</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Sends one message through the same mailer used for magic links and reminders.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            className="min-w-64 flex-1 rounded-md border border-[var(--line)] px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={busy || !email.trim()}
            onClick={() => void sendTest()}
            className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Send test email
          </button>
        </div>
        {emailMessage ? <p className="mt-3 text-sm text-[var(--muted)]">{emailMessage}</p> : null}
      </section>

      <section className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Automated reminders</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Runs the same Day 3, 7, and 14 check as the daily Netlify schedule at 8:00 AM Asia/Colombo, limited to this workspace.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void runReminders()}
          className="mt-4 rounded-md border border-[var(--line)] px-4 py-2 text-sm disabled:opacity-50"
        >
          Run due reminders now
        </button>
        {reminderMessage ? <p className="mt-3 text-sm text-[var(--muted)]">{reminderMessage}</p> : null}
      </section>

      <section id="billing" className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Billing</h2>
        {billingConnected ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void checkout("solo")}
              className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              Checkout Solo
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void checkout("firm")}
              className="rounded-md border border-[var(--line)] px-4 py-2 text-sm disabled:opacity-50"
            >
              Checkout Firm
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-[var(--muted)]">Billing not connected yet. No charges are created.</p>
        )}
        {billingMessage ? <p className="mt-3 text-sm text-[var(--muted)]">{billingMessage}</p> : null}
      </section>
    </div>
  );
}
