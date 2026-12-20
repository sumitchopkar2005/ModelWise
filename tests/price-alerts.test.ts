import { describe, it, expect } from "vitest";
import { analyzeWorkloads } from "@/lib/cost/engine";
import { applyModelOverrides, MODELS } from "@/lib/catalog";
import { detectReportPriceChange } from "@/lib/pricing/alerts";
import type { WorkloadInput } from "@/lib/types";

const workloads: WorkloadInput[] = [
  {
    id: "w1",
    name: "Support",
    providerId: "openai",
    modelId: "gpt-5.2",
    requestsPerMonth: 100000,
    avgInputTokens: 1500,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 60,
    batchEligiblePct: 0,
  },
];

describe("price change detection", () => {
  it("detects no change when the catalog is unchanged", () => {
    const before = { ...analyzeWorkloads(workloads, { catalog: MODELS }), id: "r1", createdAt: new Date().toISOString(), isSample: false };
    const after = { ...analyzeWorkloads(workloads, { catalog: MODELS }), id: "r1", createdAt: new Date().toISOString(), isSample: false };
    const change = detectReportPriceChange(before, after);
    expect(change.changed).toBe(false);
  });

  it("detects a change when a verified model price is updated", () => {
    const before = { ...analyzeWorkloads(workloads, { catalog: MODELS }), id: "r1", createdAt: new Date().toISOString(), isSample: false };
    const updatedCatalog = applyModelOverrides(MODELS, [
      {
        modelId: "gpt-5.2",
        pricing: { inputPerMillion: 9.5, outputPerMillion: 38 },
        updatedAt: new Date().toISOString(),
        updatedBy: "test",
        reason: "verified price test",
      },
    ]);
    const after = { ...analyzeWorkloads(workloads, { catalog: updatedCatalog }), id: "r1", createdAt: new Date().toISOString(), isSample: false };
    const change = detectReportPriceChange(before, after);
    expect(change.changed).toBe(true);
    expect(change.baselineChanged).toBe(true);
  });
});
