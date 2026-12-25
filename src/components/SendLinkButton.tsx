"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SendLinkButton({ requestId, emailLive }: { requestId: string; emailLive: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/requests/${requestId}/send-link`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ origin: window.location.origin }),
    });
    const data = (await response.json()) as { error?: string; message?: string };
    setBusy(false);
    if (!response.ok) {
      setMessage(data.error ?? "Could not send the magic link.");
      return;
    }
    setMessage(data.message ?? (emailLive ? "Magic link email sent." : "Magic link logged in preview mode."));
    router.refresh();
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => void send()}
        className="rounded-full border border-[var(--line)] px-3 py-1.5 text-sm hover:border-[var(--accent)] disabled:opacity-50"
      >
        {emailLive ? "Send magic link to client" : "Log magic link email (preview)"}
      </button>
      {message ? <p className="mt-2 text-sm text-[var(--muted)]">{message}</p> : null}
    </div>
  );
}
