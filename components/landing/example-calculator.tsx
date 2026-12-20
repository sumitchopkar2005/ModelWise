"use client";

import { useMemo, useState } from "react";
import { MODELS } from "@/lib/catalog/models";
import { formatMicros } from "@/lib/utils";

const providerNames: Record<string, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq",
};

export function ExampleCalculator() {
  const [requests, setRequests] = useState(100000);
  const [inputTokens, setInputTokens] = useState(1200);
  const [outputTokens, setOutputTokens] = useState(300);
  const [modelId, setModelId] = useState("gpt-5.4-mini");

  const activeModels = MODELS.filter((item) => item.status === "active");
  const model = activeModels.find((item) => item.id === modelId) ?? activeModels[0]!;

  const monthly = useMemo(() => {
    const input = (requests * inputTokens * model.pricing.inputPerMillion) / 1_000_000;
    const output = (requests * outputTokens * model.pricing.outputPerMillion) / 1_000_000;
    return (input + output) * 1_000_000;
  }, [requests, inputTokens, outputTokens, model]);

  const comparison = useMemo(() => {
    return activeModels
      .map((item) => {
        const input = (requests * inputTokens * item.pricing.inputPerMillion) / 1_000_000;
        const output = (requests * outputTokens * item.pricing.outputPerMillion) / 1_000_000;
        return { model: item, cost: (input + output) * 1_000_000 };
      })
      .sort((a, b) => a.cost - b.cost)
      .slice(0, 4);
  }, [activeModels, requests, inputTokens, outputTokens]);

  const maxCost = Math.max(...comparison.map((item) => item.cost), 1);

  return (
    <div className="relative border border-[#d8d2c4] bg-[#171815] p-6 text-[#f6f3ec] shadow-[14px_14px_0_0_#e6e0d3] sm:p-8">
      <div className="flex items-start justify-between border-b border-white/15 pb-5">
        <div>
          <p className="eyebrow text-[#9bb8aa]">Instant estimate</p>
          <h2 className="mt-2 font-display text-2xl">One workload. Four models.</h2>
        </div>
        <span className="border border-white/20 px-2 py-1 font-data text-[0.65rem] uppercase tracking-wider text-[#c9c5b9]">
          Live calc
        </span>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <label className="col-span-3 block sm:col-span-1">
          <span className="block text-[0.65rem] uppercase tracking-[0.14em] text-[#9b988d]">Model</span>
          <select
            value={modelId}
            onChange={(event) => setModelId(event.target.value)}
            className="mt-1.5 w-full border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#f6f3ec] outline-none focus:border-[#9bb8aa]"
          >
            {activeModels.slice(0, 12).map((item) => (
              <option key={item.id} value={item.id} className="bg-[#171815]">
                {item.displayName}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-[0.65rem] uppercase tracking-[0.14em] text-[#9b988d]">Requests / mo</span>
          <input
            type="number"
            value={requests}
            onChange={(e) => setRequests(Math.max(0, Number(e.target.value)))}
            className="font-data mt-1.5 w-full border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#f6f3ec] outline-none focus:border-[#9bb8aa]"
          />
        </label>
        <label className="block">
          <span className="block text-[0.65rem] uppercase tracking-[0.14em] text-[#9b988d]">Input tokens</span>
          <input
            type="number"
            value={inputTokens}
            onChange={(e) => setInputTokens(Math.max(0, Number(e.target.value)))}
            className="font-data mt-1.5 w-full border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#f6f3ec] outline-none focus:border-[#9bb8aa]"
          />
        </label>
        <label className="block">
          <span className="block text-[0.65rem] uppercase tracking-[0.14em] text-[#9b988d]">Output tokens</span>
          <input
            type="number"
            value={outputTokens}
            onChange={(e) => setOutputTokens(Math.max(0, Number(e.target.value)))}
            className="font-data mt-1.5 w-full border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#f6f3ec] outline-none focus:border-[#9bb8aa]"
          />
        </label>
      </div>

      <div className="mt-7 flex items-end justify-between gap-4 border-b border-white/15 pb-6">
        <div>
          <p className="text-[0.65rem] uppercase tracking-[0.14em] text-[#9b988d]">Estimated monthly spend</p>
          <p className="font-data mt-1 text-4xl tracking-tight text-white sm:text-5xl">{formatMicros(monthly)}</p>
        </div>
        <p className="hidden text-right text-xs leading-relaxed text-[#9b988d] sm:block">
          {providerNames[model.providerId] ?? model.providerId}
          <br />
          input {formatMicros(Math.round(model.pricing.inputPerMillion * 1_000_000))} / 1M
          <br />
          output {formatMicros(Math.round(model.pricing.outputPerMillion * 1_000_000))} / 1M
        </p>
      </div>

      <div className="mt-5">
        <p className="text-[0.65rem] uppercase tracking-[0.14em] text-[#9b988d]">Lowest-cost eligible models for this shape</p>
        <div className="mt-4 space-y-3">
          {comparison.map((item, index) => (
            <div key={item.model.id}>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="flex items-center gap-2">
                  <span className="font-data text-[#9b988d]">0{index + 1}</span>
                  <span className={item.model.id === model.id ? "font-semibold text-white" : "text-[#d8d4c9]"}>
                    {item.model.displayName}
                  </span>
                </span>
                <span className="font-data text-[#d8d4c9]">{formatMicros(item.cost)}</span>
              </div>
              <div className="mt-1.5 h-1 w-full bg-white/10">
                <div
                  className={item.model.id === model.id ? "h-1 bg-[#9bb8aa]" : "h-1 bg-white/35"}
                  style={{ width: `${Math.max(4, (item.cost / maxCost) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-6 text-[0.65rem] leading-relaxed text-[#8d8b81]">
        Demonstration only. Full analysis includes caching, batching, routing, quality gates, and source links.
      </p>
    </div>
  );
}
