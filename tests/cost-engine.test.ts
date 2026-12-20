import { describe, it, expect } from "vitest";
import { analyzeWorkloads } from "@/lib/cost/engine";
import type { WorkloadInput } from "@/lib/types";

function workload(overrides: Partial<WorkloadInput> = {}): WorkloadInput {
  return {
    id: "w1",
    name: "Test workload",
    providerId: "openai",
    modelId: "gpt-5.2",
    requestsPerMonth: 10000,
    avgInputTokens: 1000,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 60,
    batchEligiblePct: 50,
    ...overrides,
  };
}

describe("cost engine", () => {
  it("calculates baseline monthly and annual totals", () => {
    const result = analyzeWorkloads([workload()]);
    const baseline = result.workloads[0]!.currentMonthlyMicros;
    expect(baseline).toBeGreaterThan(0);
    expect(result.totals.baselineAnnualMicros).toBe(result.totals.baselineMonthlyMicros * 12);
  });

  it("aggregates multiple workloads", () => {
    const result = analyzeWorkloads([workload({ id: "a" }), workload({ id: "b", requestsPerMonth: 5000 })]);
    expect(result.workloads).toHaveLength(2);
    expect(result.totals.baselineMonthlyMicros).toBe(
      result.workloads[0]!.currentMonthlyMicros + result.workloads[1]!.currentMonthlyMicros,
    );
  });

  it("recommends a cheaper eligible model", () => {
    const result = analyzeWorkloads([workload()]);
    expect(result.workloads[0]!.selectedModelId).not.toBe("gpt-5.2");
    expect(result.workloads[0]!.monthlySavingsMicros).toBeGreaterThanOrEqual(0);
  });

  it("respects quality tier eligibility", () => {
    const result = analyzeWorkloads([workload({ qualityRequirement: "frontier" })]);
    const selectedTier = result.workloads[0]!.selectedModelTaskTier;
    expect(["frontier"]).toContain(selectedTier);
  });

  it("respects context window compatibility", () => {
    expect(() =>
      analyzeWorkloads([workload({ avgInputTokens: 1_000_000, avgOutputTokens: 1000 })]),
    ).toThrow();
  });

  it("applies prompt caching only when eligible", () => {
    const noPrefix = analyzeWorkloads([workload({ repeatedPrefixPct: 0 })]);
    expect(noPrefix.workloads[0]!.cachingSavingMicros).toBe(0);
  });

  it("applies batch processing to eligible share", () => {
    const noBatch = analyzeWorkloads([workload({ batchEligiblePct: 0 })]);
    expect(noBatch.workloads[0]!.batchSavingMicros).toBe(0);
  });

  it("telescopes incremental savings", () => {
    const result = analyzeWorkloads([workload()]);
    const stageSum =
      result.totals.modelReplacementSavingsMicros +
      result.totals.routingSavingsMicros +
      result.totals.cachingSavingsMicros +
      result.totals.batchSavingsMicros +
      result.totals.committedUseSavingsMicros;
    expect(stageSum).toBe(result.totals.totalMonthlySavingsMicros);
    expect(result.totals.totalMonthlySavingsMicros).toBe(
      result.totals.baselineMonthlyMicros - result.totals.optimizedMonthlyMicros,
    );
  });

  it("does not produce negative or excessive savings", () => {
    const result = analyzeWorkloads([workload()]);
    expect(result.totals.optimizedMonthlyMicros).toBeGreaterThanOrEqual(0);
    expect(result.totals.totalMonthlySavingsMicros).toBeLessThanOrEqual(result.totals.baselineMonthlyMicros);
  });

  it("throws on invalid numeric input", () => {
    expect(() => analyzeWorkloads([workload({ requestsPerMonth: 0 })])).toThrow();
  });
});
