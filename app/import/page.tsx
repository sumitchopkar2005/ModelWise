"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Upload, FileText, ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { MODELS } from "@/lib/catalog";
import { formatMicros } from "@/lib/utils";
import { parseUsageCsv } from "@/lib/import/csv";
import type { WorkloadInput } from "@/lib/types";

const STORAGE_KEY = "modelwise:workloads";
const MAX_FILE_BYTES = 2_000_000;

export default function ImportPage() {
  const router = useRouter();
  const [workloads, setWorkloads] = useState<WorkloadInput[]>([]);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");

  const handleFile = async (file: File) => {
    setError("");
    setFileName(file.name);
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setError("Choose a .csv file.");
      setWorkloads([]);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("CSV is too large. Keep it under 2 MB.");
      setWorkloads([]);
      return;
    }
    try {
      const text = await file.text();
      const imported = parseUsageCsv(text);
      setWorkloads(imported);
      if (imported.length === 0) setError("No usable rows found. Check the headers and values.");
      else toast.success(`Imported ${imported.length} workload${imported.length === 1 ? "" : "s"}.`);
    } catch {
      setError("Could not read the file.");
    }
  };

  const useImported = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workloads));
      router.push("/analyze");
    } catch {
      toast.error("Unable to store imported workloads.");
    }
  };

  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="eyebrow">Usage import</p>
          <h1 className="mt-4 font-display text-4xl leading-tight text-[#171815] sm:text-5xl">Turn a usage CSV into editable workloads.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c5e56]">
            Upload an OpenAI or Anthropic usage export. ModelWise aggregates rows by model and converts totals into
            average tokens per request. Review every row before analysis.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1240px] gap-8 px-5 py-12 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
        <aside>
          <p className="eyebrow-muted">Expected columns</p>
          <div className="mt-4 divide-y divide-[#d8d2c4] border-y border-[#d8d2c4] text-sm">
            {[
              ["model", "Model name or identifier. Required."],
              ["input_tokens", "Total input tokens for the row. Also accepts prompt, input."],
              ["output_tokens", "Total output tokens. Also accepts completion, output."],
              ["requests", "Number of requests or calls. Defaults to 1 if missing."],
            ].map(([column, note]) => (
              <div key={column} className="grid grid-cols-[130px_1fr] gap-3 py-3">
                <code className="font-data text-xs text-[#1d4d3f]">{column}</code>
                <span className="text-xs leading-relaxed text-[#5c5e56]">{note}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#7c7d73]">
            Rows with unknown models fall back to gpt-5.4-mini so you can correct them in the analyzer. The CSV is
            parsed in your browser and is not uploaded.
          </p>
        </aside>

        <div className="space-y-5">
          <label className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-[#bfb8a8] bg-[#fffdf8] px-6 py-12 text-center transition-colors hover:border-[#1d4d3f] hover:bg-[#faf7ef]">
            <Upload className="h-6 w-6 text-[#1d4d3f]" />
            <span className="mt-3 text-sm font-semibold text-[#171815]">Choose a CSV file</span>
            <span className="mt-1 text-xs text-[#7c7d73]">Up to 2 MB. Parsed locally in your browser.</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFile(file);
              }}
            />
          </label>

          {fileName && (
            <div className="flex items-center gap-2 text-xs text-[#5c5e56]">
              <FileText className="h-4 w-4 text-[#1d4d3f]" /> {fileName}
            </div>
          )}

          {error && (
            <div role="alert" className="border border-[#e0b9b2] bg-[#faeeec] px-4 py-3 text-sm text-[#8d3023]">
              {error}
            </div>
          )}

          {workloads.length > 0 && (
            <div className="border border-[#d8d2c4] bg-[#fffdf8]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6e0d3] px-5 py-4">
                <div>
                  <p className="eyebrow-muted">Review before analysis</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#171815]">{workloads.length} workload{workloads.length === 1 ? "" : "s"} ready</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => { setWorkloads([]); setFileName(""); setError(""); }}>
                  <RotateCcw className="h-3.5 w-3.5" /> Start over
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="data-table w-full min-w-[600px] text-sm">
                  <thead>
                    <tr className="border-b border-[#e6e0d3] text-left">
                      <th className="px-4 py-3">Model</th>
                      <th className="px-4 py-3">Requests / mo</th>
                      <th className="px-4 py-3">Avg input</th>
                      <th className="px-4 py-3">Avg output</th>
                      <th className="px-4 py-3">Est. baseline / mo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workloads.map((workload) => {
                      const model = MODELS.find((item) => item.id === workload.modelId);
                      const cost = model
                        ? ((workload.requestsPerMonth * workload.avgInputTokens * model.pricing.inputPerMillion) / 1_000_000 +
                            (workload.requestsPerMonth * workload.avgOutputTokens * model.pricing.outputPerMillion) / 1_000_000) * 1_000_000
                        : 0;
                      return (
                        <tr key={workload.id} className="border-b border-[#e6e0d3] last:border-0">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#171815]">{model?.displayName ?? workload.modelId}</p>
                            <p className="text-xs text-[#7c7d73]">{workload.name}</p>
                          </td>
                          <td className="font-data px-4 py-3">{workload.requestsPerMonth.toLocaleString()}</td>
                          <td className="font-data px-4 py-3">{workload.avgInputTokens.toLocaleString()}</td>
                          <td className="font-data px-4 py-3">{workload.avgOutputTokens.toLocaleString()}</td>
                          <td className="font-data px-4 py-3 font-semibold">{formatMicros(cost)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e6e0d3] px-5 py-4">
                <Link href="/analyze" className="link-underline text-xs font-semibold text-[#1d4d3f]">Open blank analyzer</Link>
                <Button onClick={useImported}>
                  Use imported workloads <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
