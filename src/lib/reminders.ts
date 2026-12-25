import { missingRequiredLabels } from "./status";
import type { DocumentRequest } from "./types";

export type ReminderDay = 3 | 7 | 14;

export type ReminderDraft = {
  day: ReminderDay;
  title: string;
  subject: string;
  body: string;
};

export function magicLinkPath(token: string): string {
  return `/r/${token}`;
}

export function buildReminderDrafts(
  request: DocumentRequest,
  origin: string,
): ReminderDraft[] {
  const missing = missingRequiredLabels(request.items);
  const missingList =
    missing.length === 0
      ? "All required items are already in."
      : missing.map((label) => `• ${label}`).join("\n");
  const link = `${origin.replace(/\/$/, "")}${magicLinkPath(request.token)}`;
  const due = request.due_date ? request.due_date.slice(0, 10) : "the date we agreed";
  const greetingName = request.client_name.trim() || "there";

  return [
    {
      day: 3,
      title: "Day 3 · Friendly nudge",
      subject: `Quick reminder: ${request.title}`,
      body: `Hi ${greetingName},

Just a friendly nudge from ClientChase. These required items are still missing for ${request.title}:

${missingList}

You can upload them here — no account needed:
${link}

Due ${due}. Reply to this email if anything is unclear.

Thanks`,
    },
    {
      day: 7,
      title: "Day 7 · Missing-items list",
      subject: `Still missing documents for ${request.title}`,
      body: `Hi ${greetingName},

These required items are still missing for ${request.title}:

${missingList}

Upload them here (no login):
${link}

Due ${due}.`,
    },
    {
      day: 14,
      title: "Day 14 · Final reminder",
      subject: `Final reminder: ${request.title}`,
      body: `Hi ${greetingName},

This is the last automatic reminder for ${request.title}. We still need:

${missingList}

Please upload what you can here:
${link}

If you have already sent these another way, reply and we will mark the request complete.`,
    },
  ];
}
