import { MODELS } from "@/lib/catalog";
import type { WorkloadInput } from "@/lib/types";

export function parseUsageCsv(text: string): WorkloadInput[] {
  const lines = text.trim().split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0]!.split(",").map((item) => item.trim().toLowerCase().replace(/^"|"$/g, ""));
  const modelIndex = headers.findIndex((h) => h.includes("model"));
  const inputIndex = headers.findIndex((h) => h.includes("input") || h.includes("prompt"));
  const outputIndex = headers.findIndex((h) => h.includes("output") || h.includes("completion"));
  const requestIndex = headers.findIndex((h) => h.includes("request") || h.includes("call"));
  if (modelIndex === -1) return [];
  const rows: Array<Record<string, string>> = [];
  for (const line of lines.slice(1)) {
    const values = line.split(",").map((item) => item.trim().replace(/^"|"$/g, ""));
    rows.push(Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
  }
  const aggregates = new Map<string, { requests: number; input: number; output: number }>();
  for (const row of rows) {
    const modelHeader = headers[modelIndex]!;
    const requestHeader = requestIndex >= 0 ? headers[requestIndex]! : "";
    const inputHeader = inputIndex >= 0 ? headers[inputIndex]! : "";
    const outputHeader = outputIndex >= 0 ? headers[outputIndex]! : "";
    const model = (row[modelHeader] || "unknown").trim();
    const requests = Number(row[requestHeader] ?? 1) || 1;
    const input = Number(row[inputHeader] ?? 0) || 0;
    const output = Number(row[outputHeader] ?? 0) || 0;
    if (requests <= 0 || input < 0 || output < 0) continue;
    const current = aggregates.get(model) ?? { requests: 0, input: 0, output: 0 };
    current.requests += requests;
    current.input += input;
    current.output += output;
    aggregates.set(model, current);
  }
  return [...aggregates.entries()].map(([model, value], index) => {
    const catalogModel = MODELS.find(
      (item) => item.displayName.toLowerCase() === model.toLowerCase() || item.id.toLowerCase() === model.toLowerCase(),
    );
    return {
      id: `import-${Date.now()}-${index}`,
      name: `${model} imported usage`,
      providerId: catalogModel?.providerId ?? "openai",
      modelId: catalogModel?.id ?? "gpt-5.4-mini",
      requestsPerMonth: Math.max(1, Math.round(value.requests)),
      avgInputTokens: value.requests > 0 ? Math.max(1, Math.round(value.input / value.requests)) : 1000,
      avgOutputTokens: value.requests > 0 ? Math.max(1, Math.round(value.output / value.requests)) : 300,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    } as WorkloadInput;
  });
}
