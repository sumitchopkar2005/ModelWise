import { describe, it, expect } from "vitest";
import { analyzeWorkloads } from "@/lib/cost/engine";
import type { WorkloadInput } from "@/lib/types";

const workload: WorkloadInput = {
  id: "w1",
  name: "Support",
  providerId: "openai",
  modelId: "gpt-5.2",
  requestsPerMonth: 10000,
  avgInputTokens: 1200,
  avgOutputTokens: 300,
  taskType: "chat",
  qualityRequirement: "good_enough",
  repeatedPrefixPct: 50,
  batchEligiblePct: 0,
};

describe("public report privacy", () => {
  it("does not include private lead fields in generated report data", () => {
    const report = analyzeWorkloads([workload]);
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain("email");
    expect(serialized).not.toContain("companyName");
    expect(serialized).not.toContain("marketingConsent");
    expect(serialized).not.toContain("jobRole");
  });

  it("keeps public reports deterministic for identical inputs", () => {
    const first = analyzeWorkloads([workload]);
    const second = analyzeWorkloads([workload]);
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });
});
