import { describe, it, expect } from "vitest";
import { parseUsageCsv } from "@/lib/import/csv";

describe("usage CSV import", () => {
  it("aggregates rows by model and converts to average tokens per request", () => {
    const csv = [
      "model,input_tokens,output_tokens,requests",
      "gpt-5.2,100000,20000,10",
      "gpt-5.2,50000,10000,5",
      "claude-sonnet-5-5,30000,3000,3",
    ].join("\n");
    const result = parseUsageCsv(csv);
    expect(result).toHaveLength(2);
    const gpt = result.find((item) => item.modelId === "gpt-5.2");
    expect(gpt?.requestsPerMonth).toBe(15);
    expect(gpt?.avgInputTokens).toBe(10000);
    expect(gpt?.avgOutputTokens).toBe(2000);
  });

  it("supports alternate headers for prompts, completions, and calls", () => {
    const csv = [
      "model,prompt tokens,completion tokens,calls",
      "gpt-5.4-mini,1200,400,6",
    ].join("\n");
    const result = parseUsageCsv(csv);
    expect(result).toHaveLength(1);
    expect(result[0]!.requestsPerMonth).toBe(6);
    expect(result[0]!.avgInputTokens).toBe(200);
    expect(result[0]!.avgOutputTokens).toBe(67);
  });

  it("falls back to a known model when the CSV model is unknown", () => {
    const csv = "model,input,output,requests\nunknown-model,1000,300,1";
    const result = parseUsageCsv(csv);
    expect(result[0]!.modelId).toBe("gpt-5.4-mini");
    expect(result[0]!.name).toContain("unknown-model");
  });

  it("returns an empty list when required headers are missing or file has one line", () => {
    expect(parseUsageCsv("provider,tokens\nopenai,100")).toEqual([]);
    expect(parseUsageCsv("model,input,output,requests")).toEqual([]);
    expect(parseUsageCsv("")).toEqual([]);
  });

  it("skips rows with negative token values", () => {
    const csv = "model,input,output,requests\nmistral-small-4,-100,50,1";
    expect(parseUsageCsv(csv)).toEqual([]);
  });
});
