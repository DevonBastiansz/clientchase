"use client";

import { useRef, useState } from "react";
import { ACCEPT_ATTR, formatBytes, MAX_FILE_BYTES, validateUpload } from "@/lib/files";
import { formatDate } from "@/lib/format";
import type { PortalRequest, RequestItem } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";
import { ProgressBar } from "./ProgressBar";
import { progressCounts } from "@/lib/status";

export function ClientPortal({ initial }: { initial: PortalRequest }) {
  const [request, setRequest] = useState(initial);
  const counts = progressCounts(request.items);
  const locked = request.status === "complete";

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <p className="text-sm font-medium text-[var(--accent-text)]">ClientChase upload portal</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{request.title}</h1>
        <StatusBadge status={request.status} />
      </div>
      <p className="mt-2 text-[var(--muted)]">
        Hi {request.client_name.replace(/[.]+$/, "")}. Upload each item below. No account needed. Due {formatDate(request.due_date)}.
      </p>
      <div className="mt-6 rounded-lg border border-[var(--line)] bg-[var(--card)] p-5">
        <ProgressBar done={counts.required_done} total={counts.required_total} />
      </div>
      {locked ? (
        <div className="mt-4 rounded-md bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent-text)]">
          <p className="font-medium">All required files are in. Thank you.</p>
          <p className="mt-1">This request is complete, so uploads are locked.</p>
        </div>
      ) : null}
      <div className="mt-6 space-y-4">
        {request.items.map((item) => (
          <PortalItem
            key={item.id}
            token={request.token}
            item={item}
            locked={locked}
            onUpdate={setRequest}
          />
        ))}
      </div>
      <p className="mt-6 text-xs leading-5 text-[var(--muted)]">
        Accepted files: PDF, images, CSV, TXT, Word, and Excel. Maximum {formatBytes(MAX_FILE_BYTES)} per file.
      </p>
    </div>
  );
}

function PortalItem({
  token,
  item,
  locked,
  onUpdate,
}: {
  token: string;
  item: RequestItem;
  locked: boolean;
  onUpdate: (request: PortalRequest) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState(item.client_note);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const upload = item.uploads[0];

  function uploadFile(file: File) {
    setError("");
    const problem = validateUpload({ name: file.name, type: file.type, size: file.size });
    if (problem) {
      setError(problem);
      return;
    }
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file);
    xhr.open("POST", `/api/portal/${token}/items/${item.id}/upload`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      setProgress(null);
      try {
        const data = JSON.parse(xhr.responseText) as { request?: PortalRequest; error?: string };
        if (xhr.status >= 400 || !data.request) {
          setError(data.error ?? "Upload failed.");
          return;
        }
        onUpdate(data.request);
      } catch {
        setError("Upload failed.");
      }
    };
    xhr.onerror = () => {
      setProgress(null);
      setError("Upload failed. Check your connection and try again.");
    };
    setProgress(0);
    xhr.send(form);
  }

  async function removeFile() {
    setError("");
    const response = await fetch(`/api/portal/${token}/items/${item.id}/file`, { method: "DELETE" });
    const data = (await response.json()) as { request?: PortalRequest; error?: string };
    if (!response.ok || !data.request) {
      setError(data.error ?? "Could not remove the file.");
      return;
    }
    onUpdate(data.request);
  }

  async function saveNote() {
    const response = await fetch(`/api/portal/${token}/items/${item.id}/note`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note }),
    });
    const data = (await response.json()) as { request?: PortalRequest; error?: string };
    if (!response.ok || !data.request) {
      setError(data.error ?? "Could not save the note.");
      setNoteSaved(false);
      return;
    }
    setNoteSaved(true);
    onUpdate(data.request);
  }

  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--card)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{item.label}</h2>
        <span className="text-xs text-[var(--muted)]">{item.required ? "Required" : "Optional"}</span>
      </div>

      {upload ? (
        <div className="mt-3 rounded-md bg-[var(--background)] px-4 py-3 text-sm">
          <a className="font-medium text-[var(--accent-text)]" href={`/api/files/${upload.id}?token=${token}`}>
            {upload.filename}
          </a>
          <span className="text-[var(--muted)]"> · {formatBytes(upload.size_bytes)}</span>
          {!locked ? (
            <div className="mt-2 flex gap-3">
              <button type="button" onClick={() => inputRef.current?.click()} className="text-[var(--accent-text)]">
                Replace
              </button>
              <button type="button" onClick={() => void removeFile()} className="text-[var(--muted)]">
                Remove
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!locked) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            const file = event.dataTransfer.files[0];
            if (file && !locked) uploadFile(file);
          }}
          className={`mt-3 rounded-md border border-dashed px-4 py-6 text-center text-sm ${
            dragOver ? "border-[var(--accent)] bg-[var(--accent-soft)]" : "border-[var(--line)]"
          }`}
        >
          <p>Drag a file here, or choose one from your device.</p>
          {!locked ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 rounded-md bg-[var(--accent)] px-4 py-2 text-white"
            >
              Choose file
            </button>
          ) : null}
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTR}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) uploadFile(file);
          event.target.value = "";
        }}
      />

      {progress !== null ? (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-md bg-[var(--idle-soft)]">
            <div className="h-full bg-[var(--accent)]" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-xs text-[var(--muted)]">Uploading {progress}%</p>
        </div>
      ) : null}

      <label className="mt-4 block text-sm">
        Optional note
        <textarea
          value={note}
          disabled={locked}
          onChange={(event) => {
            setNote(event.target.value);
            setNoteSaved(false);
          }}
          onBlur={() => {
            if (!locked && note !== item.client_note) void saveNote();
          }}
          className="mt-1 min-h-20 w-full rounded-md border border-[var(--line)] px-3 py-2"
        />
      </label>
      {noteSaved ? <p className="mt-2 text-sm text-[var(--accent-text)]">Note saved.</p> : null}
      {error ? <p className="mt-2 text-sm text-[var(--danger)]">{error}</p> : null}
    </section>
  );
}
