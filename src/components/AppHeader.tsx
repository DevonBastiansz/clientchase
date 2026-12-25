import Link from "next/link";
import { SignOutButton } from "./SignOutButton";

export function AppHeader({
  current,
  viewer,
}: {
  current?: "dashboard" | "templates" | "new" | "settings";
  viewer?: { name: string; plan: string };
}) {
  const link = (href: string, key: typeof current, label: string) => (
    <Link
      href={href}
      className={`rounded-full px-3 py-1.5 text-sm ${
        current === key ? "bg-[var(--accent-soft)] text-[var(--accent-dark)]" : "text-[var(--muted)] hover:text-[var(--foreground)]"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="border-b border-[var(--line)] bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="font-semibold tracking-tight">
          ClientChase
        </Link>
        <nav className="flex flex-wrap items-center gap-1">
          {link("/dashboard", "dashboard", "Dashboard")}
          {link("/templates", "templates", "Templates")}
          {link("/settings", "settings", "Settings")}
          <Link
            href="/dashboard/requests/new"
            className="rounded-full bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white hover:bg-[var(--accent-dark)]"
          >
            New request
          </Link>
          {viewer ? <SignOutButton /> : null}
        </nav>
      </div>
      {viewer ? (
        <div className="mx-auto max-w-6xl px-4 pb-3 text-xs text-[var(--muted)] sm:px-6">
          <p>
            {viewer.name} · Plan {viewer.plan}
          </p>
        </div>
      ) : null}
    </header>
  );
}
