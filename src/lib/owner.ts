import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getIdentity, requireIdentity, type VerifiedIdentity } from "../../cursor/identity";
import {
  SESSION_COOKIE,
  authMode,
  ownerFromSessionToken,
  readCookie,
  type AuthUser,
} from "./auth";
import { ensureWorkspace, rememberNotifyEmail } from "./workspace";
import type { Workspace } from "./types";

export type OwnerContext = {
  identity: VerifiedIdentity | null;
  user: AuthUser | null;
  workspace: Workspace;
  simulated: boolean;
  displayName: string;
};

export async function requireOwnerApi(request: Request): Promise<OwnerContext | Response> {
  const owner = await resolveOwnerApi(request);
  if (!owner) {
    return Response.json({ error: "Sign in required." }, { status: 401 });
  }
  return owner;
}

export async function loadOwnerPage(): Promise<OwnerContext> {
  const owner = await resolveOwnerPage();
  if (!owner) redirect("/login");
  return owner;
}

async function resolveOwnerApi(request: Request): Promise<OwnerContext | null> {
  if (authMode() === "grok-bot") {
    const identity = await requireIdentity(request);
    if (identity instanceof Response) return null;
    return ownerFromIdentity(identity);
  }
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  return ownerFromStandalone(token);
}

async function resolveOwnerPage(): Promise<OwnerContext | null> {
  if (authMode() === "grok-bot") {
    const identity = await getIdentity(await headers());
    if (!identity.verified) return null;
    return ownerFromIdentity(identity);
  }
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? null;
  return ownerFromStandalone(token);
}

async function ownerFromStandalone(token: string | null): Promise<OwnerContext | null> {
  const session = await ownerFromSessionToken(token);
  if (!session) return null;
  return {
    identity: null,
    user: session.user,
    workspace: session.workspace,
    simulated: false,
    displayName: session.user.name || session.user.email,
  };
}

async function ownerFromIdentity(identity: VerifiedIdentity): Promise<OwnerContext> {
  const workspace = await ensureWorkspace({
    ownerSub: identity.sub,
    stage: identity.stage,
    name: identity.name || "My workspace",
  });
  if (identity.email) await rememberNotifyEmail(workspace.id, identity.email);
  return {
    identity,
    user: null,
    workspace,
    simulated: identity.simulated,
    displayName: identity.name || identity.email || "Signed-in owner",
  };
}
