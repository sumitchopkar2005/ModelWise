import { NextRequest, NextResponse } from "next/server";
import { analysisRequestSchema, formatZodIssues } from "@/lib/validation/schemas";
import { analyzeWorkloads } from "@/lib/cost/engine";
import { MODELS } from "@/lib/catalog/models";
import { applyModelOverrides } from "@/lib/catalog";
import { getModelOverrides } from "@/lib/db/repository";
import { saveReport } from "@/lib/db/repository";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";
import { addAnalyticsEvent } from "@/lib/db/repository";
import { randomBytes, randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`analyze:${ip}`, 30, 60);
  if (!limit.success) {
    return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const parsed = analysisRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid workload data.", issues: formatZodIssues(parsed.error) }, { status: 400 });
  }

  const overrides = await getModelOverrides();
  const catalog = applyModelOverrides(MODELS, overrides);

  let result;
  try {
    result = analyzeWorkloads(parsed.data.workloads, { catalog });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed.";
    return NextResponse.json({ error: message }, { status: 422 });
  }

  const id = randomBytes(16).toString("base64url");
  const createdAt = new Date().toISOString();
  const stored = {
    id,
    createdAt,
    report: { ...result, id, createdAt },
    inputWorkloads: parsed.data.workloads,
  };

  try {
    await saveReport(stored);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save report.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  await addAnalyticsEvent({
    id: randomUUID(),
    name: "analysis_completed",
    anonymousId: "server",
    path: "/analyze",
    properties: { workloads: parsed.data.workloads.length },
    createdAt,
  }).catch(() => undefined);
  await addAnalyticsEvent({
    id: randomUUID(),
    name: "report_generated",
    anonymousId: "server",
    path: `/report/${id}`,
    properties: {},
    createdAt,
  }).catch(() => undefined);

  return NextResponse.json({ id, report: stored.report }, { status: 201 });
}
