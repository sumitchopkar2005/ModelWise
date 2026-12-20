"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Copy, Sparkles, RotateCcw, PlayCircle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { MODELS, PROVIDERS } from "@/lib/catalog";
import { TASK_LABELS, QUALITY_LABELS, TASK_TYPES, QUALITY_REQUIREMENTS, type WorkloadInput, type TaskType, type QualityRequirement, type ProviderId } from "@/lib/types";
import { formatMicros } from "@/lib/utils";
import { analysisRequestSchema } from "@/lib/validation/schemas";

const STORAGE_KEY = "modelwise:workloads";
const PRESETS: WorkloadInput[] = [
  {
    id: "preset-chat",
    name: "Customer support chatbot",
    providerId: "openai",
    modelId: "gpt-5.2",
    requestsPerMonth: 100000,
    avgInputTokens: 1800,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 70,
    batchEligiblePct: 0,
  },
  {
    id: "preset-summarize",
    name: "Nightly document summaries",
    providerId: "anthropic",
    modelId: "claude-sonnet-5-5",
    requestsPerMonth: 20000,
    avgInputTokens: 4000,
    avgOutputTokens: 600,
    taskType: "summarization",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 10,
    batchEligiblePct: 100,
  },
];

function newWorkload(): WorkloadInput {
  return {
    id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: "New workload",
    providerId: "openai",
    modelId: "gpt-5.4-mini",
    requestsPerMonth: 10000,
    avgInputTokens: 1000,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 0,
    batchEligiblePct: 0,
  };
}

function baselineFor(workload: WorkloadInput): number {
  const model = MODELS.find((item) => item.id === workload.modelId);
  if (!model) return 0;
  const input = (workload.requestsPerMonth * workload.avgInputTokens * model.pricing.inputPerMillion) / 1_000_000;
  const output = (workload.requestsPerMonth * workload.avgOutputTokens * model.pricing.outputPerMillion) / 1_000_000;
  return (input + output) * 1_000_000;
}

export default function AnalyzePage() {
  const router = useRouter();
  const [workloads, setWorkloads] = useState<WorkloadInput[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{ data?: { workloads?: Array<Record<string, unknown>>; ambiguities?: string[] } } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) setWorkloads(JSON.parse(raw));
    } catch {
      // Ignore corrupted local storage.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workloads));
  }, [workloads, loaded]);

  const totalBaseline = useMemo(() => workloads.reduce((sum, workload) => sum + baselineFor(workload), 0), [workloads]);
  const totalRequests = useMemo(() => workloads.reduce((sum, workload) => sum + workload.requestsPerMonth, 0), [workloads]);

  const updateWorkload = (id: string, patch: Partial<WorkloadInput>) => {
    setWorkloads((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const addWorkload = () => setWorkloads((items) => [...items, newWorkload()]);
  const duplicateWorkload = (workload: WorkloadInput) =>
    setWorkloads((items) => [...items, { ...workload, id: `w-${Date.now()}`, name: `${workload.name} (copy)` }]);
  const removeWorkload = (id: string) => setWorkloads((items) => items.filter((item) => item.id !== id));

  const loadPreset = (preset: WorkloadInput) => {
    setWorkloads((items) => [...items, { ...preset, id: `w-${Date.now()}`, name: items.some((item) => item.name === preset.name) ? `${preset.name} (copy)` : preset.name }]);
  };

  const resetAll = () => {
    setWorkloads([]);
    window.localStorage.removeItem(STORAGE_KEY);
    setShowResetConfirm(false);
    toast.success("Workload form reset.");
  };

  const runAiIntake = async () => {
    if (aiText.trim().length < 20) {
      toast.error("Describe your workloads in at least 20 characters.");
      return;
    }
    setAiLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: aiText }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error ?? "AI intake failed.");
        return;
      }
      setAiResult(data);
      toast.success("AI extraction complete. Review the results below.");
    } catch {
      toast.error("Network error during AI intake.");
    } finally {
      setAiLoading(false);
    }
  };

  const adoptAiResult = () => {
    if (!(aiResult?.data as { workloads?: unknown[] } | undefined)?.workloads) return;
    const extracted = (aiResult?.data as { workloads?: Record<string, unknown>[] } | undefined)?.workloads ?? [];
    const converted: WorkloadInput[] = extracted.map((item, index) => {
      const providerText = typeof item.provider === "string" ? item.provider : null;
      const provider = providerText ? (MODELS.find((m) => m.providerId === providerText.toLowerCase())?.providerId ?? "openai") : "openai";
      const modelText = typeof item.model === "string" ? item.model : null;
      const model = modelText ? MODELS.find((m) => m.displayName.toLowerCase() === modelText.toLowerCase()) : undefined;
      return {
        id: `ai-${Date.now()}-${index}`,
        name: typeof item.name === "string" ? item.name : `Workload ${index + 1}`,
        providerId: (model?.providerId ?? provider) as ProviderId,
        modelId: model?.id ?? "gpt-5.4-mini",
        requestsPerMonth: typeof item.requestsPerMonth === "number" ? item.requestsPerMonth : 1000,
        avgInputTokens: typeof item.avgInputTokens === "number" ? item.avgInputTokens : 1000,
        avgOutputTokens: typeof item.avgOutputTokens === "number" ? item.avgOutputTokens : 300,
        taskType: (typeof item.taskType === "string" ? item.taskType : "chat") as TaskType,
        qualityRequirement: (typeof item.qualityRequirement === "string" ? item.qualityRequirement : "good_enough") as QualityRequirement,
        repeatedPrefixPct: typeof item.repeatedPrefixPct === "number" ? item.repeatedPrefixPct : 0,
        batchEligiblePct: typeof item.batchEligiblePct === "number" ? item.batchEligiblePct : 0,
      };
    });
    setWorkloads((items) => [...items, ...converted]);
    setAiResult(null);
    setAiText("");
    toast.success("Extracted workloads added. Review missing fields before analyzing.");
  };

  const analyze = async () => {
    const parsed = analysisRequestSchema.safeParse({ workloads });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Fix validation errors before analyzing.");
      return;
    }
    setAnalyzing(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workloads: parsed.data.workloads }),
      });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error ?? "Analysis failed.");
        return;
      }
      router.push(`/report/${data.id}`);
    } catch {
      toast.error("Network error during analysis.");
    } finally {
      setAnalyzing(false);
    }
  };

  if (!loaded) {
    return (
      <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8">
        <div className="h-8 w-56 animate-pulse bg-[#e6e0d3]" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="h-72 animate-pulse border border-[#e6e0d3] bg-[#fffdf8]" />
          <div className="h-56 animate-pulse border border-[#e6e0d3] bg-[#fffdf8]" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-6 px-5 py-10 sm:px-8">
          <div>
            <p className="eyebrow">Workload analyzer</p>
            <h1 className="mt-3 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Build your cost model.</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5c5e56]">
              Describe each workload in the shape your billing actually uses. Everything is editable before analysis.
            </p>
          </div>
          <div className="flex gap-8 border-l border-[#d8d2c4] pl-6">
            <div>
              <p className="eyebrow-muted">Workloads</p>
              <p className="font-data mt-1 text-2xl text-[#171815]">{workloads.length}</p>
            </div>
            <div>
              <p className="eyebrow-muted">Baseline / mo</p>
              <p className="font-data mt-1 text-2xl text-[#171815]">{formatMicros(totalBaseline)}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-5 py-10 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <div className="border border-[#d8d2c4] bg-[#fffdf8]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e0d3] px-5 py-4">
                <div>
                  <p className="eyebrow-muted">Start from a template</p>
                  <p className="mt-0.5 text-sm text-[#4e5049]">Add a common workload shape, then adjust every field.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => loadPreset(preset)}
                      className="border border-[#cfc8b8] px-3 py-1.5 text-xs font-semibold text-[#171815] transition-colors hover:border-[#1d4d3f] hover:bg-[#edf5f1]"
                    >
                      + {preset.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex gap-2">
                  <Button onClick={addWorkload}><Plus className="h-4 w-4" /> Add workload</Button>
                  <Button variant="outline" onClick={() => setShowResetConfirm(true)}><RotateCcw className="h-4 w-4" /> Reset</Button>
                </div>
                <Link href="/import" className="link-underline inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d4d3f]">
                  Import usage CSV <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {workloads.length === 0 && (
              <div className="flex flex-col items-center justify-center border border-dashed border-[#c9c2b2] bg-[#fffdf8] px-6 py-14 text-center">
                <span className="font-data text-xs text-[#1d4d3f]">01 / CONFIGURE</span>
                <p className="mt-3 font-display text-2xl text-[#171815]">No workloads yet.</p>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#7c7d73]">
                  Add one manually, start from a preset, import a usage CSV, or describe your stack with AI intake.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <Button onClick={addWorkload}><Plus className="h-4 w-4" /> Add first workload</Button>
                  <Button variant="outline" onClick={() => loadPreset(PRESETS[0]!)}>Use chatbot template</Button>
                </div>
              </div>
            )}

            {workloads.map((workload, index) => {
              const modelsForProvider = MODELS.filter((model) => model.providerId === workload.providerId && model.status === "active");
              return (
                <section key={workload.id} className="border border-[#d8d2c4] bg-[#fffdf8]">
                  <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e0d3] bg-[#f6f3ec] px-5 py-3">
                    <div className="flex items-center gap-3">
                      <span className="font-data text-xs text-[#1d4d3f]">{String(index + 1).padStart(2, "0")}</span>
                      <span className="text-sm font-semibold text-[#171815]">Workload</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => duplicateWorkload(workload)} aria-label="Duplicate workload"><Copy className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => removeWorkload(workload.id)} aria-label="Remove workload"><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  </header>

                  <div className="space-y-5 p-5">
                    <div>
                      <Label htmlFor={`name-${workload.id}`}>Workload name</Label>
                      <Input
                        id={`name-${workload.id}`}
                        value={workload.name}
                        onChange={(e) => updateWorkload(workload.id, { name: e.target.value })}
                        placeholder="Workload name"
                      />
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <Label htmlFor={`provider-${workload.id}`}>Current provider</Label>
                        <Select
                          id={`provider-${workload.id}`}
                          value={workload.providerId}
                          onChange={(e) => {
                            const providerId = e.target.value as ProviderId;
                            const firstModel = MODELS.find((m) => m.providerId === providerId && m.status === "active");
                            updateWorkload(workload.id, { providerId, modelId: firstModel?.id ?? workload.modelId });
                          }}
                        >
                          {PROVIDERS.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor={`model-${workload.id}`}>Current model</Label>
                        <Select
                          id={`model-${workload.id}`}
                          value={workload.modelId}
                          onChange={(e) => updateWorkload(workload.id, { modelId: e.target.value })}
                        >
                          {modelsForProvider.map((model) => <option key={model.id} value={model.id}>{model.displayName}</option>)}
                        </Select>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <Label htmlFor={`req-${workload.id}`}>Requests / month</Label>
                        <Input id={`req-${workload.id}`} type="number" min={1} value={workload.requestsPerMonth} onChange={(e) => updateWorkload(workload.id, { requestsPerMonth: Number(e.target.value) })} />
                      </div>
                      <div>
                        <Label htmlFor={`in-${workload.id}`}>Avg input tokens</Label>
                        <Input id={`in-${workload.id}`} type="number" min={1} value={workload.avgInputTokens} onChange={(e) => updateWorkload(workload.id, { avgInputTokens: Number(e.target.value) })} />
                      </div>
                      <div>
                        <Label htmlFor={`out-${workload.id}`}>Avg output tokens</Label>
                        <Input id={`out-${workload.id}`} type="number" min={1} value={workload.avgOutputTokens} onChange={(e) => updateWorkload(workload.id, { avgOutputTokens: Number(e.target.value) })} />
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <Label htmlFor={`task-${workload.id}`}>Task type</Label>
                        <Select id={`task-${workload.id}`} value={workload.taskType} onChange={(e) => updateWorkload(workload.id, { taskType: e.target.value as TaskType })}>
                          {TASK_TYPES.map((task) => <option key={task} value={task}>{TASK_LABELS[task]}</option>)}
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor={`quality-${workload.id}`}>Quality floor</Label>
                        <Select id={`quality-${workload.id}`} value={workload.qualityRequirement} onChange={(e) => updateWorkload(workload.id, { qualityRequirement: e.target.value as QualityRequirement })}>
                          {QUALITY_REQUIREMENTS.map((quality) => <option key={quality} value={quality}>{QUALITY_LABELS[quality]}</option>)}
                        </Select>
                      </div>
                    </div>

                    <div className="grid gap-6 border-t border-[#e6e0d3] pt-5 md:grid-cols-2">
                      <div>
                        <div className="mb-2 flex items-baseline justify-between">
                          <Label className="mb-0">Repeated prefix</Label>
                          <span className="font-data text-xs text-[#1d4d3f]">{workload.repeatedPrefixPct}%</span>
                        </div>
                        <Slider min={0} max={100} step={1} value={[workload.repeatedPrefixPct]} onValueChange={(value) => updateWorkload(workload.id, { repeatedPrefixPct: value[0] ?? 0 })} />
                      </div>
                      <div>
                        <div className="mb-2 flex items-baseline justify-between">
                          <Label className="mb-0">Batch-eligible traffic</Label>
                          <span className="font-data text-xs text-[#1d4d3f]">{workload.batchEligiblePct}%</span>
                        </div>
                        <Slider min={0} max={100} step={1} value={[workload.batchEligiblePct]} onValueChange={(value) => updateWorkload(workload.id, { batchEligiblePct: value[0] ?? 0 })} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#e6e0d3] pt-4">
                      <span className="text-xs uppercase tracking-[0.12em] text-[#7c7d73]">Current baseline</span>
                      <span className="font-data text-base font-semibold text-[#171815]">{formatMicros(baselineFor(workload))} <span className="text-xs font-normal text-[#7c7d73]">/ month</span></span>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <div className="border border-[#171815] bg-[#171815] p-5 text-[#f6f3ec] sm:p-6">
              <p className="eyebrow text-[#9bb8aa]">Current baseline</p>
              <p className="font-data mt-2 text-3xl text-white">{formatMicros(totalBaseline)}</p>
              <p className="mt-1 text-xs text-[#b7b3a8]">per month across {workloads.length} workload{workloads.length === 1 ? "" : "s"}</p>
              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/15 pt-4">
                <div>
                  <p className="text-[0.62rem] uppercase tracking-[0.12em] text-[#9b988d]">Requests / mo</p>
                  <p className="font-data mt-1 text-sm text-[#f6f3ec]">{totalRequests.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-[0.62rem] uppercase tracking-[0.12em] text-[#9b988d]">Annual baseline</p>
                  <p className="font-data mt-1 text-sm text-[#f6f3ec]">{formatMicros(totalBaseline * 12)}</p>
                </div>
              </div>
              <Button onClick={analyze} disabled={analyzing || workloads.length === 0} size="lg" className="mt-5 w-full bg-[#f6f3ec] text-[#171815] hover:bg-white">
                <PlayCircle className="h-4 w-4" /> {analyzing ? "Analyzing..." : "Analyze workloads"}
              </Button>
              {workloads.length === 0 && <p className="mt-2 text-center text-[0.68rem] text-[#9b988d]">Add a workload to run the analysis.</p>}
            </div>

            <div className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#1d4d3f]" />
                <p className="eyebrow">AI intake</p>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#5c5e56]">
                Describe your workloads in plain English. AI drafts the fields. You review and edit before any cost math runs.
              </p>
              <Textarea
                className="mt-4"
                value={aiText}
                onChange={(e) => setAiText(e.target.value)}
                rows={5}
                placeholder="Example: We run a support chatbot on gpt-5.2 with 90k messages a month, about 1,500 input tokens and 350 output tokens each, shared system prompt of around 1,100 tokens..."
              />
              <Button onClick={runAiIntake} disabled={aiLoading} className="mt-3 w-full">
                <Sparkles className="h-4 w-4" /> {aiLoading ? "Extracting..." : "Extract workloads"}
              </Button>
              <p className="mt-2 text-[0.68rem] leading-relaxed text-[#7c7d73]">
                AI is used only for intake. Cost calculations are deterministic and run elsewhere.
              </p>

              {aiResult?.data && (
                <div className="mt-4 space-y-3 border-t border-[#e6e0d3] pt-4">
                  <p className="text-sm font-semibold text-[#171815]">
                    Extracted {(aiResult?.data as { workloads?: unknown[] } | undefined)?.workloads?.length ?? 0} workload(s)
                  </p>
                  {(aiResult?.data as { ambiguities?: string[] } | undefined)?.ambiguities?.length ? (
                    <div className="border border-[#e3c9a5] bg-[#fbf1e2] p-2.5 text-xs text-[#8f5216]">
                      {(aiResult?.data as { ambiguities?: string[] } | undefined)?.ambiguities?.map((item: string, i: number) => (
                        <p key={i}>• {item}</p>
                      ))}
                    </div>
                  ) : null}
                  {(aiResult?.data as { workloads?: Record<string, unknown>[] } | undefined)?.workloads?.map((item, i) => (
                    <div key={i} className="border border-[#e6e0d3] bg-[#f6f3ec] p-2.5 text-xs">
                      <p className="font-semibold text-[#171815]">{String(item.name ?? "Untitled")}</p>
                      <p className="mt-0.5 text-[#7c7d73]">{String(item.provider ?? "provider missing")} · {String(item.model ?? "model missing")}</p>
                      {Array.isArray(item.missingFields) && (item.missingFields as unknown[]).length > 0 && (
                        <p className="mt-1 text-[#8d3023]">Missing: {(item.missingFields as string[]).join(", ")}</p>
                      )}
                      {Array.isArray(item.inferredFields) && (item.inferredFields as unknown[]).length > 0 && (
                        <p className="mt-1 text-[#8f5216]">Inferred: {(item.inferredFields as string[]).join(", ")}</p>
                      )}
                    </div>
                  ))}
                  <Button onClick={adoptAiResult} className="w-full" size="sm">Use extracted workloads</Button>
                </div>
              )}
            </div>

            <div className="border border-[#d8d2c4] bg-[#fffdf8] p-5">
              <p className="eyebrow-muted">Before you analyze</p>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#5c5e56]">
                <li>• Token counts are averages. Real spend varies by request.</li>
                <li>• Caching and batch savings apply only where you declare eligible traffic.</li>
                <li>• Quality floors exclude models that are too weak for the task.</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>

      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171815]/50 p-4">
          <div className="w-full max-w-sm border border-[#d8d2c4] bg-[#fffdf8] p-6">
            <p className="font-display text-xl text-[#171815]">Reset all workloads?</p>
            <p className="mt-2 text-sm text-[#5c5e56]">This clears the form and the local saved copy.</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowResetConfirm(false)}>Cancel</Button>
              <Button variant="danger" onClick={resetAll}>Reset</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
