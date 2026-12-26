"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { buildReminderDrafts, type ReminderDay } from "@/lib/reminders";
import type { DocumentRequest } from "@/lib/types";
import { formatDateTime } from "@/lib/format";

function logLabel(log: DocumentRequest["reminder_logs"][number]): string {
  if (log.status === "sent") {
    return log.provider_message_id ? `sent · ${log.provider_message_id}` : "sent";
  }
  if (log.status === "error") return `not sent · ${log.error_message ?? "delivery failed"}`;
  if (log.status === "pending") return "sending";
  return "simulated, not sent";
}

export function ReminderPanel({ request, emailLive }: { request: DocumentRequest; emailLive: boolean }) {
  const router = useRouter();
  const [origin, setOrigin] = useState("");
  const drafts = useMemo(() => buildReminderDrafts(request, origin), [request, origin]);
  const [day, setDay] = useState<ReminderDay>(3);
  const [message, setMessage] = useState("");
  const selected = drafts.find((draft) => draft.day === day) ?? drafts[0];
  const stopped = request.status === "complete" || request.reminders_stopped;

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  async function sendReminder() {
    setMessage("");
    const response = await fetch(`/api/requests/${request.id}/reminders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ day, origin: window.location.origin }),
    });
    const data = (await response.json()) as { error?: string; message?: string };
    if (!response.ok) {
      setMessage(data.error ?? "Could not send the reminder.");
      return;
    }
    setMessage(data.message ?? (emailLive ? "Reminder email sent." : "Simulated reminder logged. No email was sent."));
    router.refresh();
  }

  return (
    <section id="reminders" className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Reminder sequence</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
        {emailLive
          ? "Resend is connected. Sending a reminder delivers a real email and stores the provider message id."
          : "Outbound email is in preview mode because RESEND_API_KEY is not set. Logging a reminder does not send mail."}
      </p>
      {stopped ? (
        <p className="mt-3 rounded-md bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent-text)]">
          Reminders stopped because this request is complete.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {drafts.map((draft) => (
          <button
            key={draft.day}
            type="button"
            onClick={() => setDay(draft.day)}
            className={`rounded-md px-3 py-1.5 text-sm ${
              day === draft.day ? "bg-[var(--accent)] text-white" : "border border-[var(--line)]"
            }`}
          >
            {draft.title}
          </button>
        ))}
      </div>

      {selected ? (
        <div className="mt-4 rounded-md bg-[var(--background)] p-4">
          <p className="text-sm text-[var(--muted)]">Subject</p>
          <p className="font-medium">{selected.subject}</p>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words font-sans text-sm leading-6 [overflow-wrap:anywhere]">{selected.body}</pre>
        </div>
      ) : null}

      <button
        type="button"
        disabled={stopped}
        onClick={() => void sendReminder()}
        className="mt-4 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {emailLive ? "Send reminder email" : "Preview & log simulated reminder"}
      </button>
      {message ? <p className="mt-2 text-sm text-[var(--muted)]">{message}</p> : null}

      <div className="mt-6">
        <h3 className="font-medium">Email log</h3>
        {request.reminder_logs.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--muted)]">No reminder or magic-link emails logged yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {request.reminder_logs.map((log) => (
              <li key={log.id} className="rounded-md border border-[var(--line)] p-3 text-sm">
                <p className="font-medium">
                  {log.kind === "magic_link" ? "Magic link" : `Day ${log.day_offset}`} · {log.subject}
                </p>
                <p className="text-[var(--muted)]">
                  {formatDateTime(log.created_at)} · {logLabel(log)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
