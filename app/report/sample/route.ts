import { NextResponse } from "next/server";
import { analyzeWorkloads } from "@/lib/cost/engine";
import { MODELS } from "@/lib/catalog/models";
import { applyModelOverrides } from "@/lib/catalog";
import type { WorkloadInput } from "@/lib/types";
import { getModelOverrides, saveReport } from "@/lib/db/repository";
import { randomBytes } from "node:crypto";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const overrides = await getModelOverrides();
  const catalog = applyModelOverrides(MODELS, overrides);
  const workloads: WorkloadInput[] = [
    {
      id: "sample-chat",
      name: "Customer support chatbot",
      providerId: "openai" as const,
      modelId: "gpt-5.2",
      requestsPerMonth: 100000,
      avgInputTokens: 1800,
      avgOutputTokens: 400,
      taskType: "chat" as const,
      qualityRequirement: "good_enough" as const,
      repeatedPrefixPct: 70,
      batchEligiblePct: 0,
    },
    {
      id: "sample-summary",
      name: "Nightly document summaries",
      providerId: "anthropic" as const,
      modelId: "claude-sonnet-5-5",
      requestsPerMonth: 20000,
      avgInputTokens: 4000,
      avgOutputTokens: 600,
      taskType: "summarization" as const,
      qualityRequirement: "good_enough" as const,
      repeatedPrefixPct: 10,
      batchEligiblePct: 100,
    },
  ];
  const result = analyzeWorkloads(workloads, { catalog });
  const id = randomBytes(16).toString("base64url");
  const createdAt = new Date().toISOString();
  await saveReport({ id, createdAt, report: { ...result, id, createdAt, isSample: true }, inputWorkloads: workloads, isSample: true });
  return NextResponse.redirect(new URL(`/report/${id}`, request.url));
}
