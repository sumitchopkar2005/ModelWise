import { NextRequest, NextResponse } from "next/server";
import { intakeRequestSchema, formatZodIssues } from "@/lib/validation/schemas";
import { runIntake } from "@/lib/ai/intake";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";
import { addAnalyticsEvent } from "@/lib/db/repository";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`intake:${ip}`, 10, 60);
  if (!limit.success) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = intakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request.", issues: formatZodIssues(parsed.error) }, { status: 400 });
  }

  const result = await runIntake(parsed.data.description);
  if (!result.ok) {
    await addAnalyticsEvent({
      id: randomUUID(),
      name: "ai_intake_failed",
      anonymousId: "server",
      path: "/analyze",
      properties: { code: result.code },
      createdAt: new Date().toISOString(),
    }).catch(() => undefined);
    const status =
      result.code === "budget_exceeded" ? 503 : result.code === "rate_limited" ? 429 : 422;
    return NextResponse.json({ error: result.error, code: result.code }, { status });
  }

  await addAnalyticsEvent({
    id: randomUUID(),
    name: "ai_intake_succeeded",
    anonymousId: "server",
    path: "/analyze",
    properties: { workloads: result.data.workloads.length },
    createdAt: new Date().toISOString(),
  }).catch(() => undefined);

  return NextResponse.json(result);
}
