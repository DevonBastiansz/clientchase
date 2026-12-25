import type { WorkspacePlan } from "./types";

export type PlanLimits = {
  activeRequests: number;
  templates: number;
};

export const PLAN_LIMITS: Record<WorkspacePlan, PlanLimits> = {
  demo: { activeRequests: 10, templates: 10 },
  solo: { activeRequests: 75, templates: 30 },
  firm: { activeRequests: 400, templates: 150 },
};

export function planLimitMessage(plan: WorkspacePlan, kind: "requests" | "templates", limit: number): string {
  const noun = kind === "requests" ? "active requests" : "templates";
  return `The ${plan} plan allows ${limit} ${noun}. Archive a request or move to a higher plan to add more.`;
}

export function withinPlanLimit(count: number, limit: number): boolean {
  return count < limit;
}
