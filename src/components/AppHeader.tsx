import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import { SignOutButton } from "./SignOutButton";
import { ThemeToggle } from "./ThemeToggle";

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
      className={`rounded-md px-3 py-1.5 text-sm ${
        current === key
          ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
          : "text-[var(--muted)] hover:text-[var(--foreground)]"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="border-b border-[var(--line)] bg-[var(--header)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <BrandLogo href="/dashboard" />
        <nav className="flex flex-wrap items-center gap-1">
          {link("/dashboard", "dashboard", "Dashboard")}
          {link("/templates", "templates", "Templates")}
          {link("/settings", "settings", "Settings")}
          <Link
            href="/dashboard/requests/new"
            className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-white hover:bg-[var(--accent-dark)]"
          >
            New request
          </Link>
          {viewer ? <SignOutButton /> : null}
          <ThemeToggle />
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
