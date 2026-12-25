import { emailMode, sendTransactionalEmail } from "./email";
import {
  claimReminderStage,
  finishEmailLog,
  getRequest,
  insertEmailLog,
} from "./queries";
import { buildReminderDrafts, magicLinkPath, type ReminderDay } from "./reminders";
import type { DocumentRequest } from "./types";

export type DeliveryOutcome = {
  ok: boolean;
  simulated: boolean;
  status: "simulated" | "sent" | "error";
  message: string;
  request: DocumentRequest | null;
};

function magicLinkEmail(request: DocumentRequest, origin: string): { subject: string; body: string } {
  const link = `${origin.replace(/\/$/, "")}${magicLinkPath(request.token)}`;
  const due = request.due_date ? request.due_date.slice(0, 10) : "the date we agreed";
  return {
    subject: `Please upload documents for ${request.title}`,
    body: `Hi ${request.client_name.trim() || "there"},

Please upload the requested files for ${request.title}. No account is needed:
${link}

Due ${due}.

Thanks`,
  };
}

async function deliver(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ status: "simulated" | "sent" | "error"; simulated: boolean; messageId: string | null; error: string | null }> {
  const result = await sendTransactionalEmail(input);
  if (result.ok && result.mode === "preview") {
    return { status: "simulated", simulated: true, messageId: null, error: null };
  }
  if (result.ok) {
    return { status: "sent", simulated: false, messageId: result.messageId, error: null };
  }
  return { status: "error", simulated: false, messageId: null, error: result.error };
}

export async function sendMagicLink(input: {
  workspaceId: string;
  requestId: string;
  origin: string;
}): Promise<DeliveryOutcome> {
  const request = await getRequest(input.workspaceId, input.requestId);
  if (!request) {
    return { ok: false, simulated: emailMode() === "preview", status: "error", message: "Request not found.", request: null };
  }
  const draft = magicLinkEmail(request, input.origin);
  const delivered = await deliver({ to: request.client_email, subject: draft.subject, text: draft.body });
  await insertEmailLog({
    workspaceId: input.workspaceId,
    requestId: request.id,
    day: 0,
    subject: draft.subject,
    body: draft.body,
    recipient: request.client_email,
    kind: "magic_link",
    status: delivered.status,
    simulated: delivered.simulated,
    providerMessageId: delivered.messageId,
    errorMessage: delivered.error,
  });
  const updated = await getRequest(input.workspaceId, request.id);
  if (delivered.status === "error") {
    return {
      ok: false,
      simulated: false,
      status: "error",
      message: delivered.error ?? "The magic-link email could not be sent.",
      request: updated,
    };
  }
  return {
    ok: true,
    simulated: delivered.simulated,
    status: delivered.status,
    message: delivered.simulated
      ? "Magic link logged in preview mode. No email was sent."
      : "Magic link email sent.",
    request: updated,
  };
}

export async function sendReminderStage(input: {
  workspaceId: string;
  requestId: string;
  day: ReminderDay;
  origin: string;
  claim?: boolean;
}): Promise<DeliveryOutcome> {
  const request = await getRequest(input.workspaceId, input.requestId);
  if (!request) {
    return { ok: false, simulated: emailMode() === "preview", status: "error", message: "Request not found.", request: null };
  }
  if (request.status === "complete" || request.reminders_stopped) {
    return {
      ok: false,
      simulated: emailMode() === "preview",
      status: "error",
      message: "Reminders are stopped because this request is complete.",
      request,
    };
  }
  const draft = buildReminderDrafts(request, input.origin).find((entry) => entry.day === input.day);
  if (!draft) {
    return { ok: false, simulated: emailMode() === "preview", status: "error", message: "Unknown reminder stage.", request };
  }

  let logId: string | null = null;
  if (input.claim !== false) {
    logId = await claimReminderStage({
      workspaceId: input.workspaceId,
      requestId: request.id,
      day: draft.day,
      subject: draft.subject,
      body: draft.body,
      recipient: request.client_email,
    });
    if (!logId) {
      return {
        ok: true,
        simulated: emailMode() === "preview",
        status: emailMode() === "preview" ? "simulated" : "sent",
        message: "This reminder stage was already logged.",
        request: await getRequest(input.workspaceId, request.id),
      };
    }
  }

  const delivered = await deliver({
    to: request.client_email,
    subject: draft.subject,
    text: draft.body,
  });

  if (logId) {
    await finishEmailLog({
      logId,
      requestId: request.id,
      day: draft.day,
      status: delivered.status,
      simulated: delivered.simulated,
      providerMessageId: delivered.messageId,
      errorMessage: delivered.error,
    });
  } else {
    await insertEmailLog({
      workspaceId: input.workspaceId,
      requestId: request.id,
      day: draft.day,
      subject: draft.subject,
      body: draft.body,
      recipient: request.client_email,
      kind: "reminder",
      status: delivered.status,
      simulated: delivered.simulated,
      providerMessageId: delivered.messageId,
      errorMessage: delivered.error,
    });
  }

  const updated = await getRequest(input.workspaceId, request.id);
  if (delivered.status === "error") {
    return {
      ok: false,
      simulated: false,
      status: "error",
      message: delivered.error ?? "The reminder email could not be sent.",
      request: updated,
    };
  }
  return {
    ok: true,
    simulated: delivered.simulated,
    status: delivered.status,
    message: delivered.simulated
      ? "Simulated reminder logged. No email was sent."
      : "Reminder email sent.",
    request: updated,
  };
}
