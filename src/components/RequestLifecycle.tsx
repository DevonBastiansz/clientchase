"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RequestLifecycle({
  requestId,
  revoked,
  archived,
}: {
  requestId: string;
  revoked: boolean;
  archived: boolean;
}) {
  const router = useRouter();
  const [expiresOn, setExpiresOn] = useState("");
  const [message, setMessage] = useState("");

  async function linkAction(action: "revoke" | "regenerate") {
    setMessage("");
    const response = await fetch(`/api/requests/${requestId}/link`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, expires_on: expiresOn || null }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setMessage(data.error ?? "Could not update the magic link.");
      return;
    }
    setMessage(action === "revoke" ? "Magic link revoked." : "Magic link regenerated. The old link no longer works.");
    router.refresh();
  }

  async function archive(next: boolean) {
    const response = await fetch(`/api/requests/${requestId}/archive`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived: next }),
    });
    if (!response.ok) {
      setMessage("Could not update archive state.");
      return;
    }
    router.push(next ? "/dashboard" : `/dashboard/requests/${requestId}`);
    router.refresh();
  }

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          New link expires
          <input
            type="date"
            value={expiresOn}
            onChange={(event) => setExpiresOn(event.target.value)}
            className="mt-1 block rounded-xl border border-[var(--line)] px-3 py-2"
          />
        </label>
        <button
          type="button"
          onClick={() => void linkAction("regenerate")}
          className="rounded-full border border-[var(--line)] px-3 py-1.5 text-sm"
        >
          Regenerate magic link
        </button>
        <button
          type="button"
          disabled={revoked}
          onClick={() => void linkAction("revoke")}
          className="rounded-full border border-[var(--line)] px-3 py-1.5 text-sm disabled:opacity-50"
        >
          {revoked ? "Magic link revoked" : "Revoke magic link"}
        </button>
        <button
          type="button"
          onClick={() => void archive(!archived)}
          className="rounded-full border border-[var(--line)] px-3 py-1.5 text-sm"
        >
          {archived ? "Unarchive" : "Archive"}
        </button>
      </div>
      {message ? <p className="text-sm text-[var(--muted)]">{message}</p> : null}
    </div>
  );
}
