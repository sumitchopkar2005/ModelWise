"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, ArrowUpRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatMicros } from "@/lib/utils";
import type { Model, Provider } from "@/lib/types";

const providerNames: Record<string, string> = {
  openai: "OpenAI", anthropic: "Anthropic", google: "Google Gemini",
  mistral: "Mistral AI", deepseek: "DeepSeek", groq: "Groq",
};

export default function ModelsPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [q, setQ] = useState("");
  const [provider, setProvider] = useState("");
  const [task, setTask] = useState("");
  const [quality, setQuality] = useState("");
  const [caching, setCaching] = useState("");
  const [batch, setBatch] = useState("");
  const [sort, setSort] = useState("price");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (provider) params.set("provider", provider);
    if (task) params.set("task", task);
    if (quality) params.set("quality", quality);
    if (caching) params.set("caching", caching);
    if (batch) params.set("batch", batch);
    if (sort) params.set("sort", sort);
    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/models?${params.toString()}`)
        .then((res) => res.json())
        .then((data) => {
          setModels(data.models ?? []);
          setProviders(data.providers ?? []);
        })
        .finally(() => setLoading(false));
    }, 120);
    return () => clearTimeout(timer);
  }, [q, provider, task, quality, caching, batch, sort]);

  const activeFilterCount = [provider, task, quality, caching, batch].filter(Boolean).length;

  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow">Model catalog</p>
              <h1 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Twenty models. Verified prices. Clear trade-offs.</h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">
                Filter by provider, task, quality floor, caching, and batch support. Every row links to its source price.
              </p>
            </div>
            <Link href="/compare" className="inline-flex items-center gap-2 border border-[#171815] px-4 py-3 text-sm font-semibold text-[#171815] hover:bg-[#eee9df]">
              Open side-by-side compare <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 py-8 sm:px-8">
        <div className="border border-[#d8d2c4] bg-[#fffdf8] p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-3 h-4 w-4 text-[#7c7d73]" />
              <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search models or families" aria-label="Search models" />
            </div>
            <Select value={provider} onChange={(e) => setProvider(e.target.value)} aria-label="Filter by provider">
              <option value="">All providers</option>
              {providers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
            <Select value={task} onChange={(e) => setTask(e.target.value)} aria-label="Filter by task">
              <option value="">All tasks</option>
              {["chat", "classification", "summarization", "code", "rag", "agentic"].map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
            <Select value={quality} onChange={(e) => setQuality(e.target.value)} aria-label="Filter by quality tier">
              <option value="">Quality: any</option>
              <option value="frontier">Frontier</option>
              <option value="mid">Mid-tier</option>
              <option value="economy">Economy</option>
            </Select>
            <Select value={caching} onChange={(e) => setCaching(e.target.value)} aria-label="Filter by caching">
              <option value="">Caching: any</option>
              <option value="true">Caching: yes</option>
              <option value="false">Caching: no</option>
            </Select>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Select value={batch} onChange={(e) => setBatch(e.target.value)} className="w-40" aria-label="Filter by batch">
                <option value="">Batch: any</option>
                <option value="true">Batch: yes</option>
                <option value="false">Batch: no</option>
              </Select>
              <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-48" aria-label="Sort models">
                <option value="price">Sort: lowest input price</option>
                <option value="name">Sort: name</option>
                <option value="context">Sort: context window</option>
              </Select>
              {activeFilterCount > 0 && (
                <button
                  onClick={() => { setProvider(""); setTask(""); setQuality(""); setCaching(""); setBatch(""); }}
                  className="link-underline px-2 text-xs font-semibold text-[#1d4d3f]"
                >
                  Clear {activeFilterCount} filter{activeFilterCount === 1 ? "" : "s"}
                </button>
              )}
            </div>
            <p className="font-data text-xs text-[#7c7d73]">{loading ? "Loading…" : `${models.length} model${models.length === 1 ? "" : "s"}`}</p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto border border-[#d8d2c4] bg-[#fffdf8]">
          <table className="data-table w-full min-w-[960px] text-sm">
            <thead>
              <tr className="border-b border-[#d8d2c4] text-left">
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Input / 1M</th>
                <th className="px-4 py-3">Output / 1M</th>
                <th className="px-4 py-3">Context</th>
                <th className="px-4 py-3">Capabilities</th>
                <th className="px-4 py-3">Verified</th>
              </tr>
            </thead>
            <tbody>
              {!loading && models.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#7c7d73]">
                    No models match these filters. Clear a filter and try again.
                  </td>
                </tr>
              )}
              {models.map((model) => (
                <tr key={model.id} className="border-b border-[#e6e0d3] last:border-0 hover:bg-[#faf7ef]">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#d8d2c4] bg-[#f6f3ec] font-data text-[0.6rem] font-semibold uppercase text-[#171815]">
                        {(providerNames[model.providerId] ?? model.providerId).slice(0, 2)}
                      </span>
                      <div>
                        <p className="font-semibold text-[#171815]">{model.displayName}</p>
                        <p className="text-xs text-[#7c7d73]">{model.family} · {model.tierLabel}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-[#4e5049]">{providerNames[model.providerId] ?? model.providerId}</td>
                  <td className="font-data px-4 py-3.5 text-[#171815]">{formatMicros(Math.round(model.pricing.inputPerMillion * 1_000_000))}</td>
                  <td className="font-data px-4 py-3.5 text-[#171815]">{formatMicros(Math.round(model.pricing.outputPerMillion * 1_000_000))}</td>
                  <td className="font-data px-4 py-3.5 text-[#4e5049]">{model.contextWindow.toLocaleString()}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      <span className={`border px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider ${model.promptCaching.supported ? "border-[#b9d1c5] bg-[#edf5f1] text-[#1d4d3f]" : "border-[#e6e0d3] text-[#9b988d]"}`}>
                        Cache {model.promptCaching.supported ? "yes" : "no"}
                      </span>
                      <span className={`border px-1.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-wider ${model.batch.supported ? "border-[#b9d1c5] bg-[#edf5f1] text-[#1d4d3f]" : "border-[#e6e0d3] text-[#9b988d]"}`}>
                        Batch {model.batch.supported ? "yes" : "no"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <a className="link-underline text-xs font-semibold text-[#1d4d3f]" href={model.pricingSourceUrl} target="_blank" rel="noreferrer">
                      {model.lastVerified} ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
