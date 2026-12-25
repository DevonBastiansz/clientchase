export default function InvalidPortalLink() {
  return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-semibold">This upload link is not valid</h1>
      <p className="mt-3 text-[var(--muted)]">
        The magic link may be mistyped or no longer available. Ask the sender for a new checklist link.
      </p>
    </main>
  );
}
