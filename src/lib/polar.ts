import { createHmac, timingSafeEqual } from "node:crypto";
import type { WorkspacePlan } from "./types";

export type PolarConfig = {
  accessToken: string;
  webhookSecret: string;
  soloProductId: string;
  firmProductId: string;
  server: "production" | "sandbox";
};

export function polarConfig(): PolarConfig | null {
  const accessToken = process.env.POLAR_ACCESS_TOKEN?.trim() ?? "";
  const webhookSecret = process.env.POLAR_WEBHOOK_SECRET?.trim() ?? "";
  const soloProductId = process.env.POLAR_PRODUCT_SOLO_ID?.trim() ?? "";
  const firmProductId = process.env.POLAR_PRODUCT_FIRM_ID?.trim() ?? "";
  if (!accessToken || !webhookSecret || !soloProductId || !firmProductId) return null;
  const server = process.env.POLAR_SERVER?.trim() === "sandbox" ? "sandbox" : "production";
  return { accessToken, webhookSecret, soloProductId, firmProductId, server };
}

export function polarConfigured(): boolean {
  return polarConfig() !== null;
}

export function polarApiBase(server: PolarConfig["server"]): string {
  return server === "sandbox" ? "https://sandbox-api.polar.sh" : "https://api.polar.sh";
}

export function planForProduct(productId: string, config: PolarConfig): WorkspacePlan | null {
  if (productId === config.soloProductId) return "solo";
  if (productId === config.firmProductId) return "firm";
  return null;
}

function webhookKeys(secret: string): Buffer[] {
  const trimmed = secret.trim();
  const withoutPrefix = trimmed.startsWith("whsec_") ? trimmed.slice("whsec_".length) : trimmed;
  const keys: Buffer[] = [];
  const decoded = Buffer.from(withoutPrefix, "base64");
  if (decoded.length > 0 && decoded.toString("base64").replace(/=+$/, "") === withoutPrefix.replace(/=+$/, "")) {
    keys.push(decoded);
  }
  keys.push(Buffer.from(trimmed, "utf8"));
  return keys;
}

function signaturesMatch(candidate: string, expected: string): boolean {
  const left = Buffer.from(candidate);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyPolarWebhook(input: {
  secret: string;
  payload: string;
  webhookId: string;
  webhookTimestamp: string;
  webhookSignature: string;
  nowSeconds?: number;
}): boolean {
  const timestamp = Number(input.webhookTimestamp);
  if (!input.webhookId || !Number.isFinite(timestamp)) return false;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > 300) return false;
  const signed = `${input.webhookId}.${input.webhookTimestamp}.${input.payload}`;
  const candidates = input.webhookSignature
    .split(" ")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (part.startsWith("v1,") ? part.slice(3) : part));
  return webhookKeys(input.secret).some((key) => {
    const expected = createHmac("sha256", key).update(signed).digest("base64");
    return candidates.some((candidate) => signaturesMatch(candidate, expected));
  });
}

export async function createPolarCheckout(input: {
  plan: "solo" | "firm";
  workspaceId: string;
  successUrl: string;
}): Promise<{ url: string } | { error: string }> {
  const config = polarConfig();
  if (!config) return { error: "Billing not connected yet." };
  const productId = input.plan === "solo" ? config.soloProductId : config.firmProductId;
  try {
    const response = await fetch(`${polarApiBase(config.server)}/v1/checkouts/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
        "Polar-Version": "2026-10",
      },
      body: JSON.stringify({
        products: [productId],
        success_url: input.successUrl,
        external_customer_id: input.workspaceId,
        metadata: { workspace_id: input.workspaceId, plan: input.plan },
      }),
    });
    const payload = (await response.json().catch(() => null)) as { url?: unknown; detail?: unknown } | null;
    if (!response.ok || typeof payload?.url !== "string") {
      const detail = typeof payload?.detail === "string" ? payload.detail : `Polar returned HTTP ${response.status}`;
      return { error: detail.slice(0, 300) };
    }
    return { url: payload.url };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not reach Polar." };
  }
}
