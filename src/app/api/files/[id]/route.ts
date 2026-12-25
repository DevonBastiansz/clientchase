import { NextResponse } from "next/server";
import { requireOwnerApi } from "@/lib/owner";
import { getUploadForDownload } from "@/lib/queries";

export const runtime = "nodejs";

function downloadHeaders(filename: string, mimeType: string): HeadersInit {
  const safe = filename.replace(/"/g, "").replace(/[\r\n]/g, "");
  const encoded = encodeURIComponent(safe);
  return {
    "Content-Type": mimeType || "application/octet-stream",
    "Content-Disposition": `attachment; filename="${safe}"; filename*=UTF-8''${encoded}`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  };
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? undefined;
  const requestId = url.searchParams.get("requestId") ?? undefined;

  let file = null;
  if (token) {
    file = await getUploadForDownload({ uploadId: id, token });
  } else if (requestId) {
    const owner = await requireOwnerApi(request);
    if (owner instanceof Response) return owner;
    file = await getUploadForDownload({
      uploadId: id,
      requestId,
      workspaceId: owner.workspace.id,
    });
  }

  if (!file) return NextResponse.json({ error: "File not found." }, { status: 404 });
  return new NextResponse(new Uint8Array(file.content), {
    headers: downloadHeaders(file.filename, file.mime_type),
  });
}
