import {
  MAX_EMAIL_LENGTH,
  MAX_LABEL_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
} from "./files";
import { isValidDate, isValidEmail } from "./format";

export function parseItems(value: unknown): { label: string; required: boolean }[] | string {
  if (!Array.isArray(value) || value.length === 0) return "Add at least one checklist item.";
  if (value.length > 40) return "A checklist can have at most 40 items.";
  const items: { label: string; required: boolean }[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return "Each checklist item needs a name.";
    const label = String((entry as { label?: unknown }).label ?? "").trim();
    if (!label) return "Each checklist item needs a name.";
    if (label.length > MAX_LABEL_LENGTH) return "Checklist item names are too long.";
    items.push({ label, required: Boolean((entry as { required?: unknown }).required) });
  }
  return items;
}

export function parseRequestBody(body: unknown):
  | {
      title: string;
      client_name: string;
      client_email: string;
      due_date: string | null;
      token_expires_at: string | null;
      items: { label: string; required: boolean }[];
    }
  | string {
  if (!body || typeof body !== "object") return "Invalid request.";
  const data = body as Record<string, unknown>;
  const title = String(data.title ?? "").trim();
  const client_name = String(data.client_name ?? "").trim();
  const client_email = String(data.client_email ?? "").trim();
  const dueRaw = data.due_date == null || data.due_date === "" ? null : String(data.due_date);
  if (!title) return "Enter a request title.";
  if (title.length > MAX_TITLE_LENGTH) return "The request title is too long.";
  if (!client_name) return "Enter the client name.";
  if (client_name.length > MAX_NAME_LENGTH) return "The client name is too long.";
  if (!client_email || !isValidEmail(client_email) || client_email.length > MAX_EMAIL_LENGTH) {
    return "Enter a valid client email.";
  }
  if (dueRaw && !isValidDate(dueRaw)) return "Use a valid due date.";
  const expiryRaw =
    data.token_expires_at == null || data.token_expires_at === "" ? null : String(data.token_expires_at);
  if (expiryRaw && !isValidDate(expiryRaw)) return "Use a valid magic-link expiration date.";
  const items = parseItems(data.items);
  if (typeof items === "string") return items;
  return {
    title,
    client_name,
    client_email,
    due_date: dueRaw,
    token_expires_at: expiryRaw ? `${expiryRaw}T23:59:59.000Z` : null,
    items,
  };
}

export function parseTemplateBody(body: unknown):
  | { name: string; description: string; items: { label: string; required: boolean }[] }
  | string {
  if (!body || typeof body !== "object") return "Invalid template.";
  const data = body as Record<string, unknown>;
  const name = String(data.name ?? "").trim();
  const description = String(data.description ?? "").trim();
  if (!name) return "Enter a template name.";
  if (name.length > MAX_TITLE_LENGTH) return "The template name is too long.";
  if (description.length > 400) return "The template description is too long.";
  const items = parseItems(data.items);
  if (typeof items === "string") return items;
  return { name, description, items };
}

export function parseNote(value: unknown): string | { error: string } {
  const note = String(value ?? "");
  if (note.length > MAX_NOTE_LENGTH) return { error: "Notes must be 1,000 characters or fewer." };
  return note;
}
