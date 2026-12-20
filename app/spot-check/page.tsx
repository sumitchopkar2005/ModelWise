"use client";

import { useEffect, useState } from "react";
import { PlayCircle, Clock, Coins, Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatMicros } from "@/lib/utils";
import type { Model } from "@/lib/types";

type SpotResult = {
  response: string;
  promptTokens: number;
  completionTokens: number;
  costMicros: number;
  latencyMs: number;
  displayName: string;
};

export default function SpotCheckPage() {
  const [models, setModels] = useState<Model[]>([]);
  const [modelId, setModelId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<SpotResult | null>(null);

  useEffect(() => {
    fetch("/api/models")
      .then((res) => res.json())
      .then((data) => {
        const googleModels = (data.models ?? []).filter((model: Model) => model.providerId === "google");
        setModels(googleModels);
        if (googleModels.length) setModelId(googleModels[0].id);
      })
      .catch(() => setError("Could not load models."));
  }, []);

  const run = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/spot-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, modelId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Spot-check failed.");
      setResult(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Spot-check failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Live spot-check</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Test a model with a real prompt.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">
            Run a prompt against a supported Gemini model and inspect the actual output, token usage, latency, and
            estimated cost. Requests count against the shared daily AI budget.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1240px] gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
          <p className="eyebrow-muted">Request</p>
          <div className="mt-4 space-y-5">
            <div>
              <Label htmlFor="model">Model</Label>
              <Select id="model" value={modelId} onChange={(e) => setModelId(e.target.value)}>
                {models.map((model) => <option key={model.id} value={model.id}>{model.displayName}</option>)}
              </Select>
              <p className="mt-1.5 text-[0.68rem] leading-relaxed text-[#7c7d73]">
                Spot-check is available for Gemini models when GEMINI_API_KEY is configured.
              </p>
            </div>
            <div>
              <Label htmlFor="prompt">Prompt</Label>
              <Textarea id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={7} placeholder="Write a short prompt that reflects a real task from your workload..." maxLength={2000} />
              <p className="mt-1 text-right font-data text-[0.65rem] text-[#7c7d73]">{prompt.length} / 2000</p>
            </div>
            {error && (
              <div role="alert" className="border border-[#e0b9b2] bg-[#faeeec] px-4 py-3 text-sm text-[#8d3023]">{error}</div>
            )}
            <Button onClick={run} disabled={loading || !prompt.trim() || !modelId} size="lg" className="w-full">
              <PlayCircle className="h-4 w-4" /> {loading ? "Running spot-check..." : "Run spot-check"}
            </Button>
            <p className="text-[0.68rem] leading-relaxed text-[#7c7d73]">
              Output is limited to 512 tokens and requests time out after 20 seconds. The request fails cleanly if the
              daily budget is exhausted.
            </p>
          </div>
        </div>

        <div className="min-h-[300px] border border-[#d8d2c4] bg-[#fffdf8]">
          {loading && (
            <div className="space-y-4 p-5 sm:p-6">
              <div className="h-4 w-40 animate-pulse bg-[#e6e0d3]" />
              <div className="h-24 animate-pulse bg-[#f6f3ec]" />
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((item) => <div key={item} className="h-14 animate-pulse bg-[#f6f3ec]" />)}
              </div>
            </div>
          )}
          {!loading && !result && !error && (
            <div className="flex min-h-[300px] flex-col items-center justify-center p-8 text-center">
              <p className="eyebrow-muted">No run yet</p>
              <p className="mt-2 font-display text-2xl text-[#171815]">Send a prompt to see actual usage.</p>
              <p className="mt-2 max-w-xs text-sm text-[#7c7d73]">The response, token counts, latency, and cost will appear here.</p>
            </div>
          )}
          {result && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6e0d3] px-5 py-4 sm:px-6">
                <div>
                  <p className="eyebrow-muted">Response</p>
                  <p className="mt-0.5 font-display text-lg text-[#171815]">{result.displayName}</p>
                </div>
                <span className="border border-[#b9d1c5] bg-[#edf5f1] px-2 py-1 text-[0.6rem] font-semibold uppercase tracking-wider text-[#1d4d3f]">Completed</span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-[#e6e0d3] border-b border-[#e6e0d3] sm:grid-cols-4">
                <div className="p-4">
                  <Clock className="h-3.5 w-3.5 text-[#7c7d73]" />
                  <p className="font-data mt-2 text-lg text-[#171815]">{result.latencyMs} ms</p>
                  <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[#7c7d73]">Latency</p>
                </div>
                <div className="p-4">
                  <Hash className="h-3.5 w-3.5 text-[#7c7d73]" />
                  <p className="font-data mt-2 text-lg text-[#171815]">{result.promptTokens.toLocaleString()}</p>
                  <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[#7c7d73]">Input tokens</p>
                </div>
                <div className="border-t border-[#e6e0d3] p-4 sm:border-t-0">
                  <Hash className="h-3.5 w-3.5 text-[#7c7d73]" />
                  <p className="font-data mt-2 text-lg text-[#171815]">{result.completionTokens.toLocaleString()}</p>
                  <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[#7c7d73]">Output tokens</p>
                </div>
                <div className="border-t border-[#e6e0d3] p-4 sm:border-t-0">
                  <Coins className="h-3.5 w-3.5 text-[#7c7d73]" />
                  <p className="font-data mt-2 text-lg text-[#171815]">{formatMicros(result.costMicros)}</p>
                  <p className="text-[0.62rem] uppercase tracking-[0.1em] text-[#7c7d73]">Estimated cost</p>
                </div>
              </div>
              <div className="p-5 sm:p-6">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#2f302c]">{result.response || "The model returned no text."}</p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
