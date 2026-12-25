import { AppHeader } from "@/components/AppHeader";
import { TemplatesManager } from "@/components/TemplatesManager";
import { WorkspaceOrigin } from "@/components/WorkspaceOrigin";
import { loadOwnerPage } from "@/lib/owner";
import { listTemplates } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function TemplatesPage() {
  const owner = await loadOwnerPage();
  const templates = await listTemplates(owner.workspace.id);
  return (
    <div className="min-h-screen">
      <AppHeader
        current="templates"
        viewer={{ name: owner.displayName, plan: owner.workspace.plan }}
      />
      <WorkspaceOrigin />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Templates</h1>
        <p className="mt-2 text-[var(--muted)]">
          Reusable checklists for month-end books, tax intake, and website assets. Edit, duplicate, or create your own.
        </p>
        <div className="mt-8">
          <TemplatesManager templates={templates} />
        </div>
      </main>
    </div>
  );
}
