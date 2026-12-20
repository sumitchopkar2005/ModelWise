"use client";

import { useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { formatMicros } from "@/lib/utils";
import type { Model } from "@/lib/types";

const providerNames: Record<string, string> = {
  openai: "OpenAI", anthropic: "Anthropic", google: "Google Gemini",
  mistral: "Mistral AI", deepseek: "DeepSeek", groq: "Groq",
};

export default function ComparePage() {
  const [models, setModels] = useState<Model[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [requests, setRequests] = useState(100000);
  const [inputTokens, setInputTokens] = useState(1000);
  const [outputTokens, setOutputTokens] = useState(300);
  const [task, setTask] = useState("chat");

  useEffect(() => {
    fetch("/api/models")
      .then((res) => res.json())
      .then((data) => setModels(data.models ?? []));
  }, []);

  const toggleModel = (id: string) => {
    setSelected((items) => {
      if (items.includes(id)) return items.filter((item) => item !== id);
      if (items.length >= 3) return items;
      return [...items, id];
    });
  };

  const selectedModels = useMemo(
    () => selected.map((id) => models.find((m) => m.id === id)).filter(Boolean) as Model[],
    [selected, models],
  );

  const monthlyCost = (model: Model) => {
    const input = (requests * inputTokens * model.pricing.inputPerMillion) / 1_000_000;
    const output = (requests * outputTokens * model.pricing.outputPerMillion) / 1_000_000;
    return (input + output) * 1_000_000;
  };

  const sortedSelected = [...selectedModels].sort((a, b) => monthlyCost(a) - monthlyCost(b));
  const cheapest = sortedSelected[0];
  const maxCost = Math.max(...selectedModels.map(monthlyCost), 1);

  const rows: Array<[string, (model: Model) => React.ReactNode]> = [
    ["Provider", (model) => providerNames[model.providerId] ?? model.providerId],
    ["Input / 1M", (model) => <span className="font-data">{formatMicros(Math.round(model.pricing.inputPerMillion * 1_000_000))}</span>],
    ["Output / 1M", (model) => <span className="font-data">{formatMicros(Math.round(model.pricing.outputPerMillion * 1_000_000))}</span>],
    ["Est. monthly cost", (model) => <span className="font-data font-semibold">{formatMicros(monthlyCost(model))}</span>],
    ["Context window", (model) => <span className="font-data">{model.contextWindow.toLocaleString()}</span>],
    ["Max output", (model) => <span className="font-data">{model.maxOutputTokens.toLocaleString()}</span>],
    [`Quality tier (${task})`, (model) => model.taskTiers[task as keyof typeof model.taskTiers] ?? "n/a"],
    ["Prompt caching", (model) => model.promptCaching.supported ? <Check className="h-4 w-4 text-[#1d4d3f]" /> : "—"],
    ["Batch processing", (model) => model.batch.supported ? <Check className="h-4 w-4 text-[#1d4d3f]" /> : "—"],
    ["Last verified", (model) => model.lastVerified],
  ];

  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Model comparison</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Put up to three models on the same workload.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">
            Compare unit economics, limits, and capabilities using one shared traffic shape.
          </p>
          <div className="mt-8 grid gap-4 border-t border-[#d8d2c4] pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <div><Label htmlFor="req">Requests / month</Label><Input id="req" type="number" value={requests} onChange={(e) => setRequests(Math.max(0, Number(e.target.value)))} /></div>
            <div><Label htmlFor="in">Input tokens</Label><Input id="in" type="number" value={inputTokens} onChange={(e) => setInputTokens(Math.max(0, Number(e.target.value)))} /></div>
            <div><Label htmlFor="out">Output tokens</Label><Input id="out" type="number" value={outputTokens} onChange={(e) => setOutputTokens(Math.max(0, Number(e.target.value)))} /></div>
            <div>
              <Label htmlFor="task">Task type</Label>
              <Select id="task" value={task} onChange={(e) => setTask(e.target.value)}>
                {["chat", "classification", "summarization", "code", "rag", "agentic"].map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </Select>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1240px] gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[300px_1fr]">
        <aside>
          <div className="flex items-baseline justify-between">
            <p className="eyebrow-muted">Select models</p>
            <span className="font-data text-xs text-[#7c7d73]">{selected.length} / 3</span>
          </div>
          <div className="mt-4 max-h-[560px] space-y-1.5 overflow-y-auto border-y border-[#d8d2c4] py-2 pr-1">
            {models.map((model) => {
              const active = selected.includes(model.id);
              const disabled = !active && selected.length >= 3;
              return (
                <button
                  key={model.id}
                  onClick={() => toggleModel(model.id)}
                  disabled={disabled}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between gap-3 border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? "border-[#1d4d3f] bg-[#edf5f1]"
                      : "border-transparent hover:border-[#d8d2c4] hover:bg-[#fffdf8]"
                  } ${disabled ? "cursor-not-allowed opacity-35" : ""}`}
                >
                  <span>
                    <span className="block text-sm font-medium text-[#171815]">{model.displayName}</span>
                    <span className="block text-[0.68rem] text-[#7c7d73]">{providerNames[model.providerId] ?? model.providerId}</span>
                  </span>
                  {active && <span className="flex h-5 w-5 shrink-0 items-center justify-center bg-[#1d4d3f] text-[#fffdf8]"><Check className="h-3 w-3" /></span>}
                </button>
              );
            })}
          </div>
        </aside>

        <div>
          {selectedModels.length === 0 ? (
            <div className="flex min-h-[320px] flex-col items-center justify-center border border-dashed border-[#c9c2b2] bg-[#fffdf8] p-8 text-center">
              <p className="font-display text-2xl text-[#171815]">Pick a model to begin</p>
              <p className="mt-2 max-w-sm text-sm text-[#7c7d73]">Select two or three models from the list. The comparison updates as you choose.</p>
            </div>
          ) : (
            <>
              <div className="grid gap-px border border-[#d8d2c4] bg-[#d8d2c4] sm:grid-cols-3">
                {sortedSelected.map((model, index) => (
                  <div key={model.id} className="bg-[#fffdf8] p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-data text-[0.65rem] text-[#7c7d73]">0{index + 1}</span>
                      {index === 0 && <span className="border border-[#b9d1c5] bg-[#edf5f1] px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-wider text-[#1d4d3f]">Lowest cost</span>}
                    </div>
                    <p className="mt-2 font-display text-xl text-[#171815]">{model.displayName}</p>
                    <p className="font-data mt-2 text-2xl text-[#171815]">{formatMicros(monthlyCost(model))}</p>
                    <p className="text-xs text-[#7c7d73]">per month at this shape</p>
                    <div className="mt-4 h-1.5 w-full bg-[#eee9df]">
                      <div className="h-1.5 bg-[#1d4d3f]" style={{ width: `${Math.max(5, (monthlyCost(model) / maxCost) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {cheapest && sortedSelected.length > 1 && (
                <p className="mt-5 border-l-2 border-[#1d4d3f] bg-[#edf5f1] px-4 py-3 text-sm text-[#1d4d3f]">
                  {cheapest.displayName} is the lowest-cost option at this shape, saving{" "}
                  <strong className="font-data">{formatMicros(monthlyCost(sortedSelected[sortedSelected.length - 1]!) - monthlyCost(cheapest))}</strong>{" "}
                  per month versus the highest-cost selected model.
                </p>
              )}

              <div className="mt-6 overflow-x-auto border border-[#d8d2c4] bg-[#fffdf8]">
                <table className="data-table w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#d8d2c4] text-left">
                      <th className="px-4 py-3">Metric</th>
                      {selectedModels.map((model) => <th key={model.id} className="px-4 py-3 text-[#171815]">{model.displayName}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([label, render]) => (
                      <tr key={label} className="border-b border-[#e6e0d3] last:border-0">
                        <td className="px-4 py-3 font-medium text-[#4e5049]">{label}</td>
                        {selectedModels.map((model) => <td key={model.id} className="px-4 py-3 text-[#171815]">{render(model)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
