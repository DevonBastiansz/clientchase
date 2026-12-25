import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <Link href="/" className="font-semibold tracking-tight">
        ClientChase
      </Link>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-2 text-[var(--muted)]">Open your workspace to collect client files.</p>
      <AuthForm mode="login" />
      <p className="mt-4 text-sm text-[var(--muted)]">
        Need an account?{" "}
        <Link href="/signup" className="text-[var(--accent)] underline-offset-2 hover:underline">
          Create one
        </Link>
      </p>
    </main>
  );
}
