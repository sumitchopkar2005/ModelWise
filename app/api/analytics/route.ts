import { NextRequest, NextResponse } from "next/server";
import { analyticsEventSchema, formatZodIssues } from "@/lib/validation/schemas";
import { addAnalyticsEvent } from "@/lib/db/repository";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`analytics:${ip}`, 60, 60);
  if (!limit.success) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = analyticsEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event.", issues: formatZodIssues(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  await addAnalyticsEvent({
    id: randomUUID(),
    name: data.name,
    anonymousId: data.anonymousId,
    path: data.path,
    properties: data.properties,
    createdAt: new Date().toISOString(),
  }).catch(() => undefined);

  return NextResponse.json({ success: true });
}
