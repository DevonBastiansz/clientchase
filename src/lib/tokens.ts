export type MagicLinkState = "ok" | "revoked" | "expired";

export function magicLinkState(input: {
  revokedAt: string | Date | null;
  expiresAt: string | Date | null;
  now?: Date;
}): MagicLinkState {
  if (input.revokedAt) return "revoked";
  if (!input.expiresAt) return "ok";
  const expires = input.expiresAt instanceof Date ? input.expiresAt : new Date(input.expiresAt);
  if (Number.isNaN(expires.getTime())) return "expired";
  const now = input.now ?? new Date();
  return expires.getTime() <= now.getTime() ? "expired" : "ok";
}
