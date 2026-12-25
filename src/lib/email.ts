export type EmailMode = "live" | "preview";

export type SendEmailResult =
  | { ok: true; mode: "live"; messageId: string }
  | { ok: true; mode: "preview"; messageId: null }
  | { ok: false; mode: "live"; error: string };

export const RESEND_SANDBOX_FROM = "ClientChase <onboarding@resend.dev>";

export type SenderStatus = {
  from: string;
  customDomain: boolean;
  sandbox: boolean;
  warning: string | null;
};

function senderAddress(from: string): string {
  const match = from.match(/<([^>]+)>/);
  return (match?.[1] ?? from).trim().toLowerCase();
}

function senderDomain(from: string): string {
  return senderAddress(from).split("@")[1] ?? "";
}

export function emailMode(): EmailMode {
  return process.env.RESEND_API_KEY?.trim() ? "live" : "preview";
}

export function senderStatus(): SenderStatus {
  const custom = process.env.EMAIL_FROM?.trim() ?? "";
  if (!custom) {
    return {
      from: RESEND_SANDBOX_FROM,
      customDomain: false,
      sandbox: true,
      warning:
        "EMAIL_FROM is not set, so ClientChase uses Resend's sandbox sender ClientChase <onboarding@resend.dev>. That sender has no verified custom domain and can only deliver to the Resend account owner until a domain is verified.",
    };
  }

  const domain = senderDomain(custom);
  if (domain === "resend.dev") {
    return {
      from: custom,
      customDomain: false,
      sandbox: true,
      warning:
        "EMAIL_FROM uses Resend's sandbox domain resend.dev. That sender has no verified custom domain and can only deliver to the Resend account owner until a domain is verified.",
    };
  }
  if (domain === "example.com" || domain === "example.org" || domain === "example.net" || domain.endsWith(".example")) {
    return {
      from: custom,
      customDomain: false,
      sandbox: false,
      warning:
        "EMAIL_FROM is set to a placeholder domain, which Resend will reject. Set EMAIL_FROM to an address on a domain you have verified in Resend.",
    };
  }

  return {
    from: custom,
    customDomain: true,
    sandbox: false,
    warning: `EMAIL_FROM is set to ${custom}. Resend will only deliver if that domain is verified.`,
  };
}

export function emailFrom(): string {
  return senderStatus().from;
}

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const sender = senderStatus();
  if (sender.warning) {
    console.warn(`[clientchase:email] ${sender.warning}`);
  }
  if (!apiKey) {
    return { ok: true, mode: "preview", messageId: null };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: sender.from,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
    });
    const payload = (await response.json().catch(() => null)) as
      | { id?: unknown; message?: unknown; name?: unknown }
      | null;
    if (!response.ok) {
      const detail =
        typeof payload?.message === "string"
          ? payload.message
          : `Resend returned HTTP ${response.status}`;
      return { ok: false, mode: "live", error: detail.slice(0, 500) };
    }
    const messageId = typeof payload?.id === "string" ? payload.id : "";
    if (!messageId) {
      return { ok: false, mode: "live", error: "Resend accepted the request but returned no message id." };
    }
    return { ok: true, mode: "live", messageId };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not reach Resend.";
    return { ok: false, mode: "live", error: message.slice(0, 500) };
  }
}
