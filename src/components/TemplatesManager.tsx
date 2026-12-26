"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Template } from "@/lib/types";

type ItemDraft = { label: string; required: boolean };

export function TemplatesManager({ templates }: { templates: Template[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [items, setItems] = useState<ItemDraft[]>([{ label: "", required: true }]);
  const [error, setError] = useState("");

  function startCreate() {
    setEditingId("new");
    setName("");
    setDescription("");
    setItems([{ label: "", required: true }]);
    setError("");
  }

  function startEdit(template: Template) {
    setEditingId(template.id);
    setName(template.name);
    setDescription(template.description);
    setItems(template.items.map((item) => ({ label: item.label, required: item.required })));
    setError("");
  }

  async function save() {
    setError("");
    const payload = {
      name,
      description,
      items: items.filter((item) => item.label.trim()),
    };
    const url = editingId === "new" ? "/api/templates" : `/api/templates/${editingId}`;
    const response = await fetch(url, {
      method: editingId === "new" ? "POST" : "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error ?? "Could not save the template.");
      return;
    }
    setEditingId(null);
    router.refresh();
  }

  async function duplicate(id: string) {
    await fetch(`/api/templates/${id}/duplicate`, { method: "POST" });
    router.refresh();
  }

  async function remove(id: string) {
    await fetch(`/api/templates/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={startCreate}
        className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
      >
        Create template
      </button>

      {editingId ? (
        <section className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
          <h2 className="text-lg font-semibold">{editingId === "new" ? "New template" : "Edit template"}</h2>
          <div className="mt-4 grid gap-4">
            <label className="text-sm">
              Name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--line)] px-3 py-2"
              />
            </label>
            <label className="text-sm">
              Description
              <input
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="mt-1 w-full rounded-md border border-[var(--line)] px-3 py-2"
              />
            </label>
            {items.map((item, index) => (
              <div key={index} className="grid gap-2 md:grid-cols-[1fr_auto_auto] md:items-center">
                <input
                  value={item.label}
                  onChange={(event) =>
                    setItems((current) =>
                      current.map((entry, i) => (i === index ? { ...entry, label: event.target.value } : entry)),
                    )
                  }
                  className="rounded-md border border-[var(--line)] px-3 py-2"
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={item.required}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((entry, i) => (i === index ? { ...entry, required: event.target.checked } : entry)),
                      )
                    }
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
            <button
              type="button"
              onClick={() => setItems((current) => [...current, { label: "", required: true }])}
              className="text-left text-sm font-medium text-[var(--accent-text)]"
            >
              Add item
            </button>
            {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void save()}
                className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white"
              >
                Save template
              </button>
              <button type="button" onClick={() => setEditingId(null)} className="rounded-md border border-[var(--line)] px-4 py-2 text-sm">
                Cancel
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {templates.map((template) => (
        <article key={template.id} className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{template.name}</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">{template.description}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => startEdit(template)} className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm">
                Edit
              </button>
              <button type="button" onClick={() => void duplicate(template.id)} className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm">
                Duplicate
              </button>
              <button type="button" onClick={() => void remove(template.id)} className="rounded-md border border-[var(--line)] px-3 py-1.5 text-sm">
                Delete
              </button>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {template.items.map((item) => (
              <li key={item.id} className="flex justify-between rounded-md bg-[var(--background)] px-3 py-2">
                <span>{item.label}</span>
                <span className="text-[var(--muted)]">{item.required ? "Required" : "Optional"}</span>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
