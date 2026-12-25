import { safeOrigin } from "./origin";

export function configuredAppBaseUrl(): string | null {
  return safeOrigin(process.env.APP_BASE_URL);
}

export function originFromRequest(request: Request): string | null {
  const configured = configuredAppBaseUrl();
  if (configured) return configured;
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  if (forwardedProto && host) {
    const fromForwarded = safeOrigin(`${forwardedProto}://${host}`);
    if (fromForwarded) return fromForwarded;
  }
  try {
    return safeOrigin(new URL(request.url).origin);
  } catch {
    return null;
  }
}

export function resolveAppOrigin(request: Request, candidate?: unknown, stored?: string | null): string | null {
  return configuredAppBaseUrl() || safeOrigin(candidate) || safeOrigin(stored) || originFromRequest(request);
}
