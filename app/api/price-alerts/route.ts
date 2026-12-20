import { NextRequest, NextResponse } from "next/server";
import { priceAlertSchema, formatZodIssues } from "@/lib/validation/schemas";
import { addPriceAlert } from "@/lib/db/repository";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";
import { addAnalyticsEvent } from "@/lib/db/repository";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`price-alerts:${ip}`, 10, 60);
  if (!limit.success) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const parsed = priceAlertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subscription.", issues: formatZodIssues(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  const unsubscribeToken = randomUUID().replace(/-/g, "");
  const record = {
    id: randomUUID(),
    email: data.email,
    reportId: data.reportId,
    unsubscribeToken,
    active: true,
    createdAt: new Date().toISOString(),
  };
  try {
    await addPriceAlert(record);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save subscription.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  await addAnalyticsEvent({
    id: randomUUID(),
    name: "price_alert_subscribed",
    anonymousId: "server",
    path: data.reportId ? `/report/${data.reportId}` : "/",
    properties: {},
    createdAt: new Date().toISOString(),
  }).catch(() => undefined);

  return NextResponse.json({ success: true, unsubscribeToken }, { status: 201 });
}
