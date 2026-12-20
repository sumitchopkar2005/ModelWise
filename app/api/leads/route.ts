import { NextRequest, NextResponse } from "next/server";
import { leadSchema, formatZodIssues } from "@/lib/validation/schemas";
import { addLead } from "@/lib/db/repository";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";
import { addAnalyticsEvent } from "@/lib/db/repository";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`leads:${ip}`, 10, 60);
  if (!limit.success) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = leadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid lead data.", issues: formatZodIssues(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  const record = {
    id: randomUUID(),
    email: data.email,
    companyName: data.companyName || undefined,
    jobRole: data.jobRole || undefined,
    spendBand: data.spendBand || undefined,
    marketingConsent: data.marketingConsent,
    reportId: data.reportId,
    source: data.source,
    createdAt: new Date().toISOString(),
  };
  try {
    await addLead(record);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save lead.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  await addAnalyticsEvent({
    id: randomUUID(),
    name: "lead_captured",
    anonymousId: "server",
    path: data.reportId ? `/report/${data.reportId}` : "/contact",
    properties: {},
    createdAt: new Date().toISOString(),
  }).catch(() => undefined);

  return NextResponse.json({ success: true }, { status: 201 });
}
