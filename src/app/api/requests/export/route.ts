import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { listRequests } from "@/lib/queries";

export const runtime = "nodejs";

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const owner = await requireOwnerApi(request);
  if (owner instanceof Response) return owner;
  const url = new URL(request.url);
  const requests = await listRequests(owner.workspace.id, {
    q: url.searchParams.get("q") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    archived: url.searchParams.get("archived") === "1",
  });
  const lines = [
    ["title", "client_name", "client_email", "status", "due_date", "required_done", "required_total", "archived"].join(","),
    ...requests.map((request) =>
      [
        csvCell(request.title),
        csvCell(request.client_name),
        csvCell(request.client_email),
        csvCell(request.status),
        csvCell(request.due_date ?? ""),
        String(request.required_done),
        String(request.required_total),
        request.archived_at ? "yes" : "no",
      ].join(","),
    ),
  ];
  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="clientchase-requests.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
