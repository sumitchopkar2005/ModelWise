import { describe, it, expect } from "vitest";
import { aiIntakeResponseSchema } from "@/lib/validation/schemas";

const valid = {
  workloads: [
    {
      name: "Support chatbot",
      provider: "OpenAI",
      model: "gpt-5.2",
      requestsPerMonth: 100000,
      avgInputTokens: 1800,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 70,
      batchEligiblePct: 0,
      suppliedFields: ["name", "provider", "requestsPerMonth"],
      inferredFields: ["taskType"],
      missingFields: ["model"],
    },
  ],
  ambiguities: ["Model not specified; assumed GPT-5.4."],
  summary: "One workload.",
};

describe("AI intake validation", () => {
  it("accepts valid structured output", () => {
    const result = aiIntakeResponseSchema.safeParse(valid);
    expect(result.success).toBe(true);
  });

  it("rejects invalid JSON shape", () => {
    const result = aiIntakeResponseSchema.safeParse({ workloads: "not an array" });
    expect(result.success).toBe(false);
  });

  it("rejects schema validation failure", () => {
    const bad = { ...valid, workloads: [{ ...valid.workloads[0], requestsPerMonth: -5 }] };
    const result = aiIntakeResponseSchema.safeParse(bad);
    expect(result.success).toBe(false);
  });

  it("tracks missing and inferred values", () => {
    const result = aiIntakeResponseSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data?.workloads?.[0]?.missingFields).toContain("model");
      expect(result.data?.workloads?.[0]?.inferredFields).toContain("taskType");
    }
  });
});
