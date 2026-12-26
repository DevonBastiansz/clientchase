import { notFound } from "next/navigation";
import { ClientPortal } from "@/components/ClientPortal";
import { PublicHeader } from "@/components/PublicHeader";
import { headers } from "next/headers";
import { describeTokenFailure, getRequestByToken, toPortalRequest } from "@/lib/queries";
import { consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export default async function ClientPortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const headerStore = await headers();
  const ip = headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limited = await consumeRateLimit({
    bucket: `portal:${token}:${ip}`,
    limit: 60,
    windowMs: 10 * 60 * 1000,
  });
  if (!limited.ok) {
    return (
      <div className="min-h-screen">
        <PublicHeader showAuthLinks={false} />
        <main className="mx-auto flex min-h-[calc(100vh-61px)] max-w-lg flex-col justify-center px-4">
          <h1 className="text-3xl font-semibold tracking-tight">Too many requests</h1>
          <p className="mt-3 text-[var(--muted)]">Wait a moment, then open this upload link again.</p>
        </main>
      </div>
    );
  }
  const request = await getRequestByToken(token);

  if (!request) {
    const reason = await describeTokenFailure(token);
    if (reason === "revoked" || reason === "expired") {
      return (
        <div className="min-h-screen">
          <PublicHeader showAuthLinks={false} />
          <main className="mx-auto flex min-h-[calc(100vh-61px)] max-w-lg flex-col justify-center px-4">
            <h1 className="text-3xl font-semibold tracking-tight">This upload link is no longer active</h1>
            <p className="mt-3 text-[var(--muted)]">
              {reason === "revoked"
                ? "The sender revoked this magic link. Ask them for a new one."
                : "This magic link has expired. Ask the sender for a new one."}
            </p>
          </main>
        </div>
      );
    }
    notFound();
  }

  return (
    <div className="min-h-screen">
      <PublicHeader showAuthLinks={false} />
      <ClientPortal initial={toPortalRequest(request)} />
    </div>
  );
}
