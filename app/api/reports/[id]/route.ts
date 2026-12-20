import { NextRequest, NextResponse } from "next/server";
import { getReport } from "@/lib/db/repository";
import { reportIdSchema } from "@/lib/validation/schemas";

export const runtime = "nodejs";

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = reportIdSchema.safeParse(id);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid report identifier." }, { status: 400 });
  }
  const stored = await getReport(parsed.data);
  if (!stored) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }
  // Public report excludes input workloads? The requirement says public read-only report exposing
  // model info, workload volumes, savings. Input workloads are needed for reproducibility; keep them.
  // Never expose email/company (none are stored here).
  return NextResponse.json({ id: stored.id, createdAt: stored.createdAt, report: stored.report, isSample: stored.isSample });
}
