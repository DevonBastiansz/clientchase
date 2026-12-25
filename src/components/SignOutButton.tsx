"use client";

import { useRouter } from "next/navigation";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="rounded-full bg-transparent px-3 py-1.5 text-sm font-normal leading-5 text-[var(--muted)] hover:text-[var(--foreground)]"
      onClick={() => {
        void fetch("/api/auth/logout", { method: "POST" }).then(() => {
          router.push("/login");
          router.refresh();
        });
      }}
    >
      Sign out
    </button>
  );
}
