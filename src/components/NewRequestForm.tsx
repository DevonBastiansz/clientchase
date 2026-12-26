"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Template } from "@/lib/types";

type ItemDraft = { label: string; required: boolean };

export function NewRequestForm({ templates }: { templates: Template[] }) {
  const router = useRouter();
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const selected = templates.find((template) => template.id === templateId);
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [items, setItems] = useState<ItemDraft[]>(
    selected?.items.map((item) => ({ label: item.label, required: item.required })) ?? [{ label: "", required: true }],
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const canSubmit = useMemo(
    () => title.trim() && clientName.trim() && clientEmail.trim() && items.some((item) => item.label.trim()),
    [title, clientName, clientEmail, items],
  );

  function applyTemplate(id: string) {
    setTemplateId(id);
    const template = templates.find((entry) => entry.id === id);
    if (!template) return;
    setItems(template.items.map((item) => ({ label: item.label, required: item.required })));
    if (!title.trim()) setTitle(template.name);
  }

  function updateItem(index: number, patch: Partial<ItemDraft>) {
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const response = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        client_name: clientName,
        client_email: clientEmail,
        due_date: dueDate || null,
        token_expires_at: expiresOn || null,
        items: items.filter((item) => item.label.trim()),
        origin: window.location.origin,
      }),
    });
    const data = (await response.json()) as { id?: string; error?: string };
    setSaving(false);
    if (!response.ok || !data.id) {
      setError(data.error ?? "Could not create the request.");
      return;
    }
    router.push(`/dashboard/requests/${data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-6">
      <section className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Checklist template</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {templates.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => applyTemplate(template.id)}
              className={`rounded-md border p-4 text-left ${
                templateId === template.id ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--line)]"
              }`}
            >
              <p className="font-medium">{template.name}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">{template.description}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Client and due date</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-sm">
            Request title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--line)] px-3 py-2"
              required
            />
          </label>
          <label className="text-sm">
            Due date
            <input
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--line)] px-3 py-2"
            />
          </label>
          <label className="text-sm">
            Magic link expires
            <input
              type="date"
              value={expiresOn}
              onChange={(event) => setExpiresOn(event.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--line)] px-3 py-2"
            />
          </label>
          <label className="text-sm">
            Client name
            <input
              value={clientName}
              onChange={(event) => setClientName(event.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--line)] px-3 py-2"
              required
            />
          </label>
          <label className="text-sm">
            Client email
            <input
              type="email"
              value={clientEmail}
              onChange={(event) => setClientEmail(event.target.value)}
              className="mt-1 w-full rounded-md border border-[var(--line)] px-3 py-2"
              required
            />
          </label>
        </div>
      </section>

      <section className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Checklist items</h2>
          <button
            type="button"
            onClick={() => setItems((current) => [...current, { label: "", required: true }])}
            className="text-sm font-medium text-[var(--accent-text)]"
          >
            Add item
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {items.map((item, index) => (
            <div key={index} className="grid gap-2 rounded-md bg-[var(--background)] p-3 md:grid-cols-[1fr_auto_auto] md:items-center">
              <input
                value={item.label}
                onChange={(event) => updateItem(index, { label: event.target.value })}
                placeholder="Item name"
                className="w-full rounded-md border border-[var(--line)] bg-[var(--card)] px-3 py-2"
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={item.required}
                  onChange={(event) => updateItem(index, { required: event.target.checked })}
                />
                Required
              </label>
              <button
                type="button"
                onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                className="text-sm text-[var(--muted)]"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
      {!canSubmit ? (
        <p className="text-sm text-[var(--muted)]">Add a title, client name, client email, and at least one checklist item.</p>
      ) : null}

      <button
        type="submit"
        disabled={!canSubmit || saving}
        className="rounded-md bg-[var(--accent)] px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        {saving ? "Creating…" : "Create request and magic link"}
      </button>
    </form>
  );
}
