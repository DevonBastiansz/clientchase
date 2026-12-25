import { sqlOne } from "./db";
import { planForProduct, type PolarConfig } from "./polar";
import { setWorkspacePlan } from "./workspace";
import type { WorkspacePlan } from "./types";

export type PolarEvent = {
  type?: unknown;
  data?: {
    id?: unknown;
    status?: unknown;
    product_id?: unknown;
    customer_id?: unknown;
    external_customer_id?: unknown;
    metadata?: { workspace_id?: unknown; plan?: unknown };
    product?: { id?: unknown };
    customer?: { id?: unknown; external_id?: unknown };
  };
};

export async function recordPolarWebhookEvent(input: {
  eventId: string;
  eventType: string;
  payload: string;
}): Promise<"inserted" | "duplicate"> {
  const inserted = await sqlOne<{ event_id: string }>(
    `insert into polar_webhook_events (event_id, event_type, payload)
     values ($1, $2, $3)
     on conflict (event_id) do nothing
     returning event_id`,
    [input.eventId, input.eventType, input.payload],
  );
  return inserted ? "inserted" : "duplicate";
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function workspaceIdFromPolarEvent(event: PolarEvent): string {
  return (
    asString(event.data?.metadata?.workspace_id) ||
    asString(event.data?.external_customer_id) ||
    asString(event.data?.customer?.external_id)
  );
}

export function productIdFromPolarEvent(event: PolarEvent): string {
  return asString(event.data?.product_id) || asString(event.data?.product?.id);
}

export async function applyPolarEvent(event: PolarEvent, config: PolarConfig): Promise<WorkspacePlan | null> {
  const workspaceId = workspaceIdFromPolarEvent(event);
  if (!workspaceId) return null;
  const type = asString(event.type);
  const status = asString(event.data?.status);
  const productId = productIdFromPolarEvent(event);
  const plan = planForProduct(productId, config);
  const customerId = asString(event.data?.customer_id) || asString(event.data?.customer?.id) || null;
  const subscriptionId = asString(event.data?.id) || null;

  const paid =
    Boolean(plan) &&
    (status === "active" ||
      status === "trialing" ||
      type === "subscription.active" ||
      type === "subscription.uncanceled" ||
      type === "order.paid");
  if (paid && plan) {
    await setWorkspacePlan({
      workspaceId,
      plan,
      customerId,
      subscriptionId,
      status: status || "active",
    });
    return plan;
  }

  const ended =
    status === "canceled" ||
    status === "revoked" ||
    status === "unpaid" ||
    type === "subscription.canceled" ||
    type === "subscription.revoked";
  if (ended) {
    await setWorkspacePlan({
      workspaceId,
      plan: "demo",
      customerId,
      subscriptionId,
      status: status || "canceled",
    });
    return "demo";
  }
  return null;
}
