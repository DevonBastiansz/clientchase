import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { sql, sqlOne } from "./db";
import { newId } from "./ids";
import { ensureWorkspace, rememberNotifyEmail } from "./workspace";
import { SESSION_COOKIE } from "./session-cookie";
import type { Workspace } from "./types";

export { SESSION_COOKIE };

const scrypt = promisify(scryptCallback);

const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const SCRYPT_KEYLEN = 64;

export type AuthUser = {
  id: string;
  email: string;
  name: string;
};

export type SessionOwner = {
  user: AuthUser;
  workspace: Workspace;
};

export function authMode(): "standalone" | "grok-bot" {
  return process.env.AUTH_MODE?.trim() === "grok-bot" ? "grok-bot" : "standalone";
}

export function publicSignupAllowed(): boolean {
  const value = process.env.ALLOW_PUBLIC_SIGNUP?.trim().toLowerCase() ?? "";
  return value !== "false" && value !== "0" && value !== "off";
}

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim() ?? "";
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET is required in production.");
  }
  return "clientchase-dev-session-secret";
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scrypt(password, salt, SCRYPT_KEYLEN)) as Buffer;
  return `scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltPart, hashPart] = stored.split("$");
  if (scheme !== "scrypt" || !saltPart || !hashPart) return false;
  const salt = Buffer.from(saltPart, "base64url");
  const expected = Buffer.from(hashPart, "base64url");
  const derived = (await scrypt(password, salt, expected.length || SCRYPT_KEYLEN)) as Buffer;
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

export function hashSessionToken(token: string): string {
  return createHmac("sha256", sessionSecret()).update(token).digest("hex");
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function sessionCookie(token: string, request: Request, maxAgeSeconds = SESSION_TTL_MS / 1000): string {
  const secure = cookieSecure(request);
  return [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export function clearSessionCookie(request: Request): string {
  return sessionCookie("", request, 0);
}

function cookieSecure(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwarded) return forwarded === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export async function createUser(input: {
  email: string;
  password: string;
  name?: string;
}): Promise<AuthUser> {
  const email = normalizeEmail(input.email);
  const existing = await sqlOne<{ id: string }>("select id from users where email = $1", [email]);
  if (existing) throw new Error("An account with that email already exists.");
  const user: AuthUser = {
    id: newId(),
    email,
    name: input.name?.trim() || email.split("@")[0] || "Owner",
  };
  await sql("insert into users (id, email, name, password_hash) values ($1, $2, $3, $4)", [
    user.id,
    user.email,
    user.name,
    await hashPassword(input.password),
  ]);
  const workspace = await ensureWorkspace({
    ownerSub: user.id,
    stage: "standalone",
    name: `${user.name}'s workspace`,
  });
  await rememberNotifyEmail(workspace.id, user.email);
  return user;
}

export async function authenticateUser(email: string, password: string): Promise<AuthUser | null> {
  const row = await sqlOne<AuthUser & { password_hash: string }>(
    "select id, email, name, password_hash from users where email = $1",
    [normalizeEmail(email)],
  );
  if (!row) {
    await hashPassword(password);
    return null;
  }
  if (!(await verifyPassword(password, row.password_hash))) return null;
  return { id: row.id, email: row.email, name: row.name };
}

export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await sql("delete from sessions where expires_at <= now()");
  await sql("insert into sessions (id, user_id, token_hash, expires_at) values ($1, $2, $3, $4)", [
    newId(),
    userId,
    hashSessionToken(token),
    new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  ]);
  return token;
}

export async function destroySession(token: string | null): Promise<void> {
  if (!token) return;
  await sql("delete from sessions where token_hash = $1", [hashSessionToken(token)]);
}

export async function ownerFromSessionToken(token: string | null): Promise<SessionOwner | null> {
  if (!token) return null;
  const row = await sqlOne<AuthUser & { expires_at: string | Date }>(
    `select u.id, u.email, u.name, s.expires_at
     from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = $1`,
    [hashSessionToken(token)],
  );
  if (!row) return null;
  const expires = row.expires_at instanceof Date ? row.expires_at : new Date(row.expires_at);
  if (Number.isNaN(expires.getTime()) || expires.getTime() <= Date.now()) {
    await destroySession(token);
    return null;
  }
  const workspace = await ensureWorkspace({
    ownerSub: row.id,
    stage: "standalone",
    name: `${row.name || "Owner"}'s workspace`,
  });
  await rememberNotifyEmail(workspace.id, row.email);
  return {
    user: { id: row.id, email: row.email, name: row.name },
    workspace,
  };
}
