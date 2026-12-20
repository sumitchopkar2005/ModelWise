"use client";

import { useMemo, useState } from "react";
import { MODELS } from "@/lib/catalog";
import { formatMicros } from "@/lib/utils";

export default function EmbedCalculatorPage() {
  const active = MODELS.filter((item) => item.status === "active");
  const [modelId, setModelId] = useState(active[0]?.id ?? "");
  const [requests, setRequests] = useState(100000);
  const [input, setInput] = useState(1000);
  const [output, setOutput] = useState(300);

  const model = active.find((item) => item.id === modelId) ?? active[0];
  const cost = useMemo(() => {
    if (!model) return 0;
    return (
      ((requests * input * model.pricing.inputPerMillion) / 1_000_000 +
        (requests * output * model.pricing.outputPerMillion) / 1_000_000) * 1_000_000
    );
  }, [model, requests, input, output]);

  return (
    <div className="min-h-screen bg-[#f6f3ec] p-4 text-[#171815]">
      <div className="mx-auto max-w-md border border-[#d8d2c4] bg-[#fffdf8] p-5">
        <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-[#1d4d3f]">ModelWise estimate</p>
        <h1 className="mt-2 font-display text-2xl leading-tight">What should this workload cost?</h1>
        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-[#7c7d73]">Model</span>
            <select value={modelId} onChange={(e) => setModelId(e.target.value)} className="h-9 w-full rounded-sm border border-[#cfc8b8] bg-[#fffdf8] px-2 text-sm">
              {active.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="block">
              <span className="mb-1 block text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#7c7d73]">Req / mo</span>
              <input type="number" value={requests} onChange={(e) => setRequests(Math.max(0, Number(e.target.value)))} className="font-data h-9 w-full rounded-sm border border-[#cfc8b8] bg-[#fffdf8] px-2 text-xs" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#7c7d73]">In tokens</span>
              <input type="number" value={input} onChange={(e) => setInput(Math.max(0, Number(e.target.value)))} className="font-data h-9 w-full rounded-sm border border-[#cfc8b8] bg-[#fffdf8] px-2 text-xs" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-[#7c7d73]">Out tokens</span>
              <input type="number" value={output} onChange={(e) => setOutput(Math.max(0, Number(e.target.value)))} className="font-data h-9 w-full rounded-sm border border-[#cfc8b8] bg-[#fffdf8] px-2 text-xs" />
            </label>
          </div>
        </div>
        <div className="mt-4 border-t border-[#e6e0d3] pt-4">
          <p className="text-[0.62rem] uppercase tracking-[0.12em] text-[#7c7d73]">Estimated monthly cost</p>
          <p className="font-data mt-1 text-3xl">{formatMicros(cost)}</p>
          <p className="mt-1 text-[0.65rem] text-[#7c7d73]">Standard list rates only. Not a quote.</p>
        </div>
        <a href="/analyze" target="_blank" rel="noreferrer" className="mt-4 inline-block text-xs font-semibold text-[#1d4d3f] underline">
          Run a full workload analysis →
        </a>
      </div>
    </div>
  );
}
