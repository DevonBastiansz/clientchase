import { NextResponse } from "next/server";
import { sanitizeFilename, validateUpload, validateUploadContent } from "@/lib/files";
import { addUpload, getRequestByToken, toPortalRequest } from "@/lib/queries";
import { clientIp, consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string; itemId: string }> },
) {
  const { token, itemId } = await params;
  const limited = await consumeRateLimit({
    bucket: `upload:${token}:${clientIp(request)}`,
    limit: 30,
    windowMs: 10 * 60 * 1000,
  });
  if (!limited.ok) return rateLimitResponse(limited.retryAfterSeconds);
  const existing = await getRequestByToken(token);
  if (!existing) return NextResponse.json({ error: "This upload link is not valid." }, { status: 404 });
  if (existing.status === "complete") {
    return NextResponse.json({ error: "This request is complete, so uploads are locked." }, { status: 409 });
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  }
  const problem = validateUpload({ name: file.name, type: file.type, size: file.size });
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  const buffer = Buffer.from(await file.arrayBuffer());
  const contentProblem = validateUploadContent(file.name, buffer);
  if (contentProblem) return NextResponse.json({ error: contentProblem }, { status: 400 });
  const updated = await addUpload({
    token,
    itemId,
    filename: sanitizeFilename(file.name),
    mimeType: file.type || "application/octet-stream",
    size: buffer.length,
    content: buffer,
  });
  if (!updated) return NextResponse.json({ error: "That checklist item was not found." }, { status: 404 });
  return NextResponse.json({ request: toPortalRequest(updated) });
}
