import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import { ThemeToggle } from "./ThemeToggle";

export function PublicHeader({
  showAuthLinks = true,
}: {
  showAuthLinks?: boolean;
}) {
  return (
    <header className="border-b border-[var(--line)] bg-[var(--header)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <BrandLogo />
        <div className="flex items-center gap-2">
          {showAuthLinks ? (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-2 text-sm text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="rounded-md bg-[var(--accent)] px-3.5 py-2 text-sm font-medium text-white hover:bg-[var(--accent-dark)]"
              >
                Create account
              </Link>
            </>
          ) : null}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
