import { AppHeader } from "@/components/AppHeader";
import { NewRequestForm } from "@/components/NewRequestForm";
import { WorkspaceOrigin } from "@/components/WorkspaceOrigin";
import { loadOwnerPage } from "@/lib/owner";
import { listTemplates } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function NewRequestPage() {
  const owner = await loadOwnerPage();
  const templates = await listTemplates(owner.workspace.id);
  return (
    <div className="min-h-screen">
      <AppHeader
        current="new"
        viewer={{ name: owner.displayName, plan: owner.workspace.plan }}
      />
      <WorkspaceOrigin />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">New request</h1>
        <p className="mt-2 text-[var(--muted)]">
          Start from a reusable checklist, then rename, add, or remove items before you create the magic link.
        </p>
        <div className="mt-8">
          <NewRequestForm templates={templates} />
        </div>
      </main>
    </div>
  );
}
