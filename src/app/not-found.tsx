import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-3 text-[var(--muted)]">That request or page is not available.</p>
      <Link href="/dashboard" className="mt-6 inline-flex rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white">
        Go to dashboard
      </Link>
    </main>
  );
}
