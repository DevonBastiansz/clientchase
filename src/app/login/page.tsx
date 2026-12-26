import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { BrandLogo } from "@/components/BrandLogo";
import { PublicHeader } from "@/components/PublicHeader";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <div className="min-h-screen">
      <PublicHeader showAuthLinks={false} />
      <main className="mx-auto flex min-h-[calc(100vh-61px)] max-w-md flex-col justify-center px-4 py-10">
        <BrandLogo variant="stacked" />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-2 text-[var(--muted)]">Open your workspace to collect client files.</p>
        <AuthForm mode="login" />
        <p className="mt-4 text-sm text-[var(--muted)]">
          Need an account?{" "}
          <Link href="/signup" className="text-[var(--accent-text)] underline-offset-2 hover:underline">
            Create one
          </Link>
        </p>
      </main>
    </div>
  );
}
