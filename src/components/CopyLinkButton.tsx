"use client";

import { useState } from "react";

export function CopyLinkButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}${path}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="rounded-md border border-[var(--line)] bg-[var(--card)] px-3 py-1.5 text-sm hover:border-[var(--accent)]"
    >
      {copied ? "Copied" : "Copy magic link"}
    </button>
  );
}
