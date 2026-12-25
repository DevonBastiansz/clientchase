import { NextResponse } from "next/server";
import { pingDatabase } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const database = (await pingDatabase()) ? "up" : "down";
  const ok = database === "up";
  return NextResponse.json(
    { ok, database },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
