import { NextRequest, NextResponse } from "next/server";
import { emailReportSchema, formatZodIssues } from "@/lib/validation/schemas";
import { getReport } from "@/lib/db/repository";
import { sendReportEmail } from "@/lib/email/resend";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";
import { addAnalyticsEvent } from "@/lib/db/repository";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`email:${ip}`, 5, 60);
  if (!limit.success) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = emailReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email.", issues: formatZodIssues(parsed.error) }, { status: 400 });
  }

  const stored = await getReport(id);
  if (!stored) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const result = await sendReportEmail({
    to: parsed.data.email,
    reportId: id,
    reportUrl: `${baseUrl}/report/${id}`,
    baselineMonthlyMicros: stored.report.totals.baselineMonthlyMicros,
    optimizedMonthlyMicros: stored.report.totals.optimizedMonthlyMicros,
    savingsMonthlyMicros: stored.report.totals.totalMonthlySavingsMicros,
    savingsPercentBps: stored.report.totals.savingsPercentBps,
  });

  if (!result.success) {
    return NextResponse.json({ error: result.error ?? "Email delivery failed." }, { status: 503 });
  }

  await addAnalyticsEvent({
    id: randomUUID(),
    name: "report_emailed",
    anonymousId: "server",
    path: `/report/${id}`,
    properties: {},
    createdAt: new Date().toISOString(),
  }).catch(() => undefined);

  return NextResponse.json({ success: true });
}
