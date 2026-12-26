import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { BrandLogo } from "@/components/BrandLogo";
import { PublicHeader } from "@/components/PublicHeader";
import { publicSignupAllowed } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  const open = publicSignupAllowed();
  return (
    <div className="min-h-screen">
      <PublicHeader showAuthLinks={false} />
      <main className="mx-auto flex min-h-[calc(100vh-61px)] max-w-md flex-col justify-center px-4 py-10">
        <BrandLogo variant="stacked" />
        <h1 className="mt-6 text-3xl font-semibold tracking-tight">Create an account</h1>
        {open ? (
          <>
            <p className="mt-2 text-[var(--muted)]">Each account gets its own workspace.</p>
            <AuthForm mode="signup" />
          </>
        ) : (
          <p className="mt-2 text-[var(--muted)]">Public sign-up is closed. Ask the workspace owner for access.</p>
        )}
        <p className="mt-4 text-sm text-[var(--muted)]">
          Already have an account?{" "}
          <Link href="/login" className="text-[var(--accent-text)] underline-offset-2 hover:underline">
            Sign in
          </Link>
        </p>
      </main>
    </div>
  );
}
