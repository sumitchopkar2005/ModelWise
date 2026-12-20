"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
} from "recharts";
import { Copy, Mail, Download, FileText, Pencil, RefreshCw, ArrowUpRight, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { formatMicros, formatBps, formatDate } from "@/lib/utils";
import type { StoredReport } from "@/lib/db/types";
import { SPEND_BANDS, JOB_ROLES } from "@/lib/types";

const CHART_COLORS = ["#1d4d3f", "#5c8a76", "#b86b1e", "#8d3023", "#7c7d73", "#a9a497"];

export function ReportDashboard({ stored }: { stored: StoredReport }) {
  const router = useRouter();
  const report = stored.report;

  const [email, setEmail] = useState("");
  const [emailing, setEmailing] = useState(false);
  const [leadEmail, setLeadEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobRole, setJobRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [consultation, setConsultation] = useState({ name: "", email: "", companyName: "", jobRole: "", spendBand: "", message: "", consent: false });
  const [consultSubmitting, setConsultSubmitting] = useState(false);
  const [priceAlertEmail, setPriceAlertEmail] = useState("");
  const [priceAlertSubmitting, setPriceAlertSubmitting] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  const editWorkload = () => {
    try {
      window.localStorage.setItem("modelwise:workloads", JSON.stringify(stored.inputWorkloads));
      router.push("/analyze");
      toast.success("Workloads restored in the analyzer.");
    } catch {
      toast.error("Unable to restore workloads.");
    }
  };

  const recalculate = async () => {
    setRecalculating(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workloads: stored.inputWorkloads }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Recalculation failed.");
      router.push(`/report/${data.id}`);
      toast.success("Analysis recalculated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Recalculation failed.");
    } finally {
      setRecalculating(false);
    }
  };

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const reportUrl = `${baseUrl}/report/${stored.id}`;
  const savings = report.totals.totalMonthlySavingsMicros;
  const highSavings = savings > 1_000_000;
  const shareText = encodeURIComponent(`I found ${formatMicros(savings)}/month in potential LLM cost savings with ModelWise.`);

  const copyLink = async () => {
    await navigator.clipboard.writeText(reportUrl);
    toast.success("Report link copied.");
  };

  const sendEmail = async () => {
    if (!email) return;
    setEmailing(true);
    try {
      const response = await fetch(`/api/reports/${stored.id}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Email failed.");
      toast.success("Report emailed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Email failed.");
    } finally {
      setEmailing(false);
    }
  };

  const downloadPdf = async () => {
    try {
      const response = await fetch(`/api/reports/${stored.id}/pdf`);
      if (!response.ok) throw new Error("PDF export failed.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `modelwise-report-${stored.id}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("PDF export failed.");
    }
  };

  const submitLead = async () => {
    if (!leadEmail) return;
    setLeadSubmitting(true);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: leadEmail, companyName, jobRole, spendBand, marketingConsent, reportId: stored.id, source: "report" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Lead capture failed.");
      toast.success("Thanks — we will be in touch.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Lead capture failed.");
    } finally {
      setLeadSubmitting(false);
    }
  };

  const submitConsultation = async () => {
    if (!consultation.consent) {
      toast.error("Please agree to be contacted.");
      return;
    }
    setConsultSubmitting(true);
    try {
      const response = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...consultation, reportId: stored.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Consultation request failed.");
      toast.success("Consultation request submitted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Consultation request failed.");
    } finally {
      setConsultSubmitting(false);
    }
  };

  const subscribePriceAlert = async () => {
    if (!priceAlertEmail) return;
    setPriceAlertSubmitting(true);
    try {
      const response = await fetch("/api/price-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: priceAlertEmail, reportId: stored.id, consent: true }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Subscription failed.");
      toast.success("Subscribed to price alerts.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Subscription failed.");
    } finally {
      setPriceAlertSubmitting(false);
    }
  };

  const downloadCsv = () => {
    const rows: string[] = [];
    rows.push("Workload,Provider,Current model,Selected model,Requests/month,Current monthly,Optimized monthly,Savings monthly");
    report.workloads.forEach((workload) => {
      rows.push([
        `"${workload.name}"`, workload.providerName, workload.currentModelName, workload.selectedModelName,
        workload.requestsPerMonth, workload.currentMonthlyMicros / 1_000_000,
        workload.finalMonthlyMicros / 1_000_000, workload.monthlySavingsMicros / 1_000_000,
      ].join(","));
    });
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `modelwise-report-${stored.id}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const comparisonData = report.workloads.map((workload) => ({
    name: workload.name.length > 22 ? `${workload.name.slice(0, 22)}…` : workload.name,
    current: workload.currentMonthlyMicros / 1_000_000,
    optimized: workload.finalMonthlyMicros / 1_000_000,
  }));

  const stageData = report.stages.map((stage) => ({
    name: stage.label,
    cost: stage.costMicros / 1_000_000,
    saving: stage.incrementalSavingMicros / 1_000_000,
  }));

  const savingsBreakdown = [
    { name: "Model replacement", value: report.totals.modelReplacementSavingsMicros },
    { name: "Routing", value: report.totals.routingSavingsMicros },
    { name: "Caching", value: report.totals.cachingSavingsMicros },
    { name: "Batch", value: report.totals.batchSavingsMicros },
    { name: "Committed use", value: report.totals.committedUseSavingsMicros },
  ].filter((item) => item.value > 0);

  const totalBreakdown = savingsBreakdown.reduce((sum, item) => sum + item.value, 0) || 1;

  return (
    <div>
      {/* Report header */}
      <section className="no-print border-b border-[#d8d2c4] bg-[#171815] text-[#f6f3ec]">
        <div className="mx-auto max-w-[1240px] px-5 py-10 sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="eyebrow text-[#9bb8aa]">Cost report</p>
                {stored.isSample && <span className="border border-[#b86b1e] px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-wider text-[#e8b27a]">Sample data</span>}
              </div>
              <h1 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">
                {formatMicros(savings)} <span className="text-[#c9c5b9]">/ month in modeled savings.</span>
              </h1>
              <p className="mt-3 text-xs text-[#9b988d]">
                Created {formatDate(stored.createdAt)} · Catalog {report.catalogVersion} · Prices verified {report.pricingVerifiedAt}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={editWorkload}><Pencil className="h-3.5 w-3.5" /> Edit workload</Button>
              <Button size="sm" variant="outline" onClick={recalculate} disabled={recalculating}><RefreshCw className={`h-3.5 w-3.5 ${recalculating ? "animate-spin" : ""}`} /> {recalculating ? "Recalculating" : "Recalculate"}</Button>
              <Button size="sm" variant="outline" onClick={copyLink}><Copy className="h-3.5 w-3.5" /> Copy link</Button>
              <Button size="sm" variant="outline" onClick={downloadCsv}><Download className="h-3.5 w-3.5" /> CSV</Button>
              <Button size="sm" variant="outline" onClick={downloadPdf}><FileText className="h-3.5 w-3.5" /> PDF</Button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-px border border-white/15 bg-white/15 md:grid-cols-4">
            {[
              ["Current monthly", formatMicros(report.totals.baselineMonthlyMicros)],
              ["Optimized monthly", formatMicros(report.totals.optimizedMonthlyMicros)],
              ["Monthly savings", formatMicros(report.totals.totalMonthlySavingsMicros)],
              ["Savings", formatBps(report.totals.savingsPercentBps)],
            ].map(([label, value]) => (
              <div key={label} className="bg-[#171815] p-4 sm:p-5">
                <p className="text-[0.62rem] uppercase tracking-[0.14em] text-[#9b988d]">{label}</p>
                <p className="font-data mt-2 text-2xl text-white sm:text-3xl">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-xs text-[#b7b3a8]">
            <span>Annual savings <strong className="font-data text-[#f6f3ec]">{formatMicros(report.totals.totalAnnualSavingsMicros)}</strong></span>
            <span>Baseline annual <strong className="font-data text-[#f6f3ec]">{formatMicros(report.totals.baselineAnnualMicros)}</strong></span>
            <span>Optimized annual <strong className="font-data text-[#f6f3ec]">{formatMicros(report.totals.optimizedAnnualMicros)}</strong></span>
            <span>Cost per request <strong className="font-data text-[#f6f3ec]">{formatMicros(report.totals.costPerRequestBeforeMicros)} → {formatMicros(report.totals.costPerRequestAfterMicros)}</strong></span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-5 py-10 sm:px-8">
        {/* Charts */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="eyebrow-muted">Per workload</p>
                <h2 className="mt-1 font-display text-2xl text-[#171815]">Current vs optimized</h2>
              </div>
              <span className="font-data text-xs text-[#7c7d73]">USD / month</span>
            </div>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 8, right: 8, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#e6e0d3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#7c7d73" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#7c7d73" }} axisLine={false} tickLine={false} />
                  <RechartsTooltip contentStyle={{ border: "1px solid #d8d2c4", borderRadius: 0, background: "#fffdf8", fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="current" fill="#c9c2b2" name="Current" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="optimized" fill="#1d4d3f" name="Optimized" radius={[0, 0, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="eyebrow-muted">Step by step</p>
                <h2 className="mt-1 font-display text-2xl text-[#171815]">Cost after each lever</h2>
              </div>
              <span className="font-data text-xs text-[#7c7d73]">USD / month</span>
            </div>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageData} margin={{ top: 8, right: 8, left: -12, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#e6e0d3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#7c7d73" }} axisLine={false} tickLine={false} interval={0} angle={-18} textAnchor="end" height={60} />
                  <YAxis tick={{ fontSize: 11, fill: "#7c7d73" }} axisLine={false} tickLine={false} />
                  <RechartsTooltip contentStyle={{ border: "1px solid #d8d2c4", borderRadius: 0, background: "#fffdf8", fontSize: 12 }} />
                  <Bar dataKey="cost" fill="#1d4d3f" name="Remaining cost" radius={[0, 0, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        {/* Savings breakdown + optimization order */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
            <p className="eyebrow-muted">Contribution</p>
            <h2 className="mt-1 font-display text-2xl text-[#171815]">Where the savings come from</h2>
            {savingsBreakdown.length === 0 ? (
              <p className="mt-4 text-sm text-[#7c7d73]">No positive savings components. Try lowering the quality floor or checking batch and caching eligibility.</p>
            ) : (
              <div className="mt-5 space-y-4">
                {savingsBreakdown.map((item, index) => (
                  <div key={item.name}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-[#2f302c]">{item.name}</span>
                      <span className="font-data text-[#171815]">{formatMicros(item.value)} <span className="text-xs text-[#7c7d73]">({Math.round((item.value / totalBreakdown) * 100)}%)</span></span>
                    </div>
                    <div className="mt-2 h-2 w-full bg-[#eee9df]">
                      <div className="h-2" style={{ width: `${Math.max(3, (item.value / totalBreakdown) * 100)}%`, backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
            <p className="eyebrow-muted">Optimization order</p>
            <h2 className="mt-1 font-display text-2xl text-[#171815]">Lever-by-lever ledger</h2>
            <ol className="mt-4 divide-y divide-[#e6e0d3] border-y border-[#e6e0d3]">
              {report.stages.map((stage, index) => (
                <li key={stage.key} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="flex gap-3">
                    <span className="font-data text-xs text-[#1d4d3f]">{String(index + 1).padStart(2, "0")}</span>
                    <span className="text-[#2f302c]">{stage.label}</span>
                  </div>
                  <div className="text-right">
                    <p className="font-data text-[#171815]">{formatMicros(stage.costMicros)}</p>
                    <p className="font-data text-[0.68rem] text-[#1d4d3f]">− {formatMicros(stage.incrementalSavingMicros)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Per workload table */}
        <section className="mt-6 border border-[#d8d2c4] bg-[#fffdf8]">
          <div className="border-b border-[#e6e0d3] px-5 py-4 sm:px-6">
            <p className="eyebrow-muted">Workload detail</p>
            <h2 className="mt-1 font-display text-2xl text-[#171815]">Per-workload breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-[#e6e0d3] text-left">
                  <th className="px-5 py-3 sm:px-6">Workload</th>
                  <th className="px-4 py-3">Current model</th>
                  <th className="px-4 py-3">Recommended</th>
                  <th className="px-4 py-3 text-right">Current</th>
                  <th className="px-4 py-3 text-right">Optimized</th>
                  <th className="px-4 py-3 text-right">Savings</th>
                </tr>
              </thead>
              <tbody>
                {report.workloads.map((workload) => (
                  <tr key={workload.id} className="border-b border-[#e6e0d3] last:border-0">
                    <td className="px-5 py-3.5 font-semibold text-[#171815] sm:px-6">{workload.name}</td>
                    <td className="px-4 py-3.5 text-[#4e5049]">{workload.currentModelName}</td>
                    <td className="px-4 py-3.5 text-[#1d4d3f]">{workload.selectedModelName}</td>
                    <td className="font-data px-4 py-3.5 text-right">{formatMicros(workload.currentMonthlyMicros)}</td>
                    <td className="font-data px-4 py-3.5 text-right">{formatMicros(workload.finalMonthlyMicros)}</td>
                    <td className="font-data px-4 py-3.5 text-right font-semibold text-[#1d4d3f]">{formatMicros(workload.monthlySavingsMicros)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Alternatives */}
        <div className="mt-10">
          <p className="eyebrow-muted">Alternatives</p>
          <h2 className="mt-1 font-display text-3xl text-[#171815]">Eligible options per workload</h2>
          <div className="mt-6 space-y-6">
            {report.workloads.map((workload) => (
              <section key={workload.id} className="border border-[#d8d2c4] bg-[#fffdf8]">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#e6e0d3] px-5 py-4 sm:px-6">
                  <h3 className="font-display text-xl text-[#171815]">{workload.name}</h3>
                  <p className="text-xs text-[#7c7d73]">{workload.alternativeNote}</p>
                </div>
                <div className="p-5 sm:p-6">
                  {workload.alternatives.length === 0 ? (
                    <p className="text-sm text-[#7c7d73]">No cheaper eligible alternatives found. The current model may already be the best fit for this quality floor.</p>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                      {workload.alternatives.map((alt) => (
                        <article key={alt.modelId} className="border border-[#e6e0d3] p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold text-[#171815]">{alt.displayName}</p>
                              <p className="text-xs text-[#7c7d73]">{alt.providerName}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-data font-semibold text-[#171815]">{formatMicros(alt.standardMonthlyMicros)}</p>
                              <p className="font-data text-xs text-[#1d4d3f]">Saves {formatMicros(alt.savingsMicros)}</p>
                            </div>
                          </div>
                          <p className="mt-3 text-sm leading-relaxed text-[#5c5e56]">{alt.reasoning}</p>
                          <ul className="mt-3 space-y-1 text-xs leading-relaxed text-[#7c7d73]">
                            {alt.tradeOffs.map((tradeoff, index) => <li key={index}>• {tradeoff}</li>)}
                          </ul>
                          <div className="mt-3 flex gap-4 text-xs">
                            <a className="link-underline font-semibold text-[#1d4d3f]" href={alt.pricingSourceUrl} target="_blank" rel="noreferrer">Pricing source ↗</a>
                            <a className="link-underline font-semibold text-[#1d4d3f]" href={alt.qualitySourceUrl} target="_blank" rel="noreferrer">Quality source ↗</a>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  <div className="mt-5 border-t border-[#e6e0d3] pt-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7c7d73]">Limitations</p>
                    <ul className="mt-2 space-y-1 text-xs leading-relaxed text-[#7c7d73]">
                      {workload.limitations.map((item, index) => <li key={index}>• {item}</li>)}
                    </ul>
                  </div>
                </div>
              </section>
            ))}
          </div>
        </div>

        {/* Assumptions */}
        <section className="mt-10 border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[#b86b1e]" />
            <p className="eyebrow">Assumptions and methodology</p>
          </div>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div className="space-y-4">
              {report.assumptions.map((item, index) => (
                <div key={index}>
                  <p className="text-sm font-semibold text-[#171815]">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#5c5e56]">{item.detail}</p>
                </div>
              ))}
            </div>
            <div>
              <p className="text-sm font-semibold text-[#171815]">Global limitations</p>
              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#5c5e56]">
                {report.limitations.map((item, index) => <li key={index}>• {item}</li>)}
              </ul>
            </div>
          </div>
        </section>

        {/* Sharing and lead capture */}
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <section className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
            <p className="eyebrow-muted">Share</p>
            <h2 className="mt-1 font-display text-2xl text-[#171815]">Send this report</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5c5e56]">
              Shared reports show model choices, workload volumes, and savings. They never show email, company, or lead details.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(reportUrl)}`} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm">LinkedIn <ArrowUpRight className="h-3.5 w-3.5" /></Button>
              </a>
              <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(reportUrl)}&text=${shareText}`} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm">X <ArrowUpRight className="h-3.5 w-3.5" /></Button>
              </a>
              <a href={`https://wa.me/?text=${shareText}%20${encodeURIComponent(reportUrl)}`} target="_blank" rel="noreferrer">
                <Button variant="outline" size="sm">WhatsApp <ArrowUpRight className="h-3.5 w-3.5" /></Button>
              </a>
            </div>
            <div className="mt-5 border-t border-[#e6e0d3] pt-5">
              <Label htmlFor="email-report">Email this report</Label>
              <div className="flex gap-2">
                <Input id="email-report" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
                <Button onClick={sendEmail} disabled={emailing || !email}>
                  <Mail className="h-4 w-4" /> {emailing ? "Sending..." : "Send"}
                </Button>
              </div>
            </div>
            <div className="mt-5 border-t border-[#e6e0d3] pt-5">
              <Label htmlFor="alert-email">Price-drop alerts</Label>
              <div className="flex gap-2">
                <Input id="alert-email" type="email" value={priceAlertEmail} onChange={(e) => setPriceAlertEmail(e.target.value)} placeholder="Email for price alerts" />
                <Button variant="outline" onClick={subscribePriceAlert} disabled={priceAlertSubmitting || !priceAlertEmail}>
                  {priceAlertSubmitting ? "Subscribing..." : "Subscribe"}
                </Button>
              </div>
              <p className="mt-1.5 text-[0.68rem] text-[#7c7d73]">We email only when a verified price changes for a model in this report.</p>
            </div>
          </section>

          <section className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
            <p className="eyebrow-muted">Next step</p>
            <h2 className="mt-1 font-display text-2xl text-[#171815]">Save this analysis</h2>
            {highSavings ? (
              <div className="mt-3 border-l-2 border-[#1d4d3f] bg-[#edf5f1] px-4 py-3 text-sm text-[#1d4d3f]">
                You could save more than $1,000 per month. Add your details to discuss a review with Meterline.
              </div>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-[#5c5e56]">
                Add your details to save this report to your record. We only use them to follow up on this analysis.
              </p>
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="lead-email">Email</Label><Input id="lead-email" type="email" value={leadEmail} onChange={(e) => setLeadEmail(e.target.value)} /></div>
              <div><Label htmlFor="lead-company">Company</Label><Input id="lead-company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} /></div>
              <div>
                <Label htmlFor="lead-role">Role</Label>
                <Select id="lead-role" value={jobRole} onChange={(e) => setJobRole(e.target.value)}>
                  <option value="">Select role</option>
                  {JOB_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                </Select>
              </div>
              <div>
                <Label htmlFor="lead-spend">Monthly LLM spend</Label>
                <Select id="lead-spend" value={spendBand} onChange={(e) => setSpendBand(e.target.value)}>
                  <option value="">Select band</option>
                  {SPEND_BANDS.map((band) => <option key={band} value={band}>{band}</option>)}
                </Select>
              </div>
            </div>
            <label className="mt-4 flex items-start gap-2 text-sm text-[#4e5049]">
              <input className="mt-1" type="checkbox" checked={marketingConsent} onChange={(e) => setMarketingConsent(e.target.checked)} />
              Send me occasional Meterline product updates.
            </label>
            <Button onClick={submitLead} disabled={leadSubmitting || !leadEmail} className="mt-4">
              {leadSubmitting ? "Submitting..." : "Save my details"}
            </Button>
          </section>
        </div>

        {highSavings && (
          <section className="mt-6 border border-[#171815] bg-[#171815] p-5 text-[#f6f3ec] sm:p-6">
            <p className="eyebrow text-[#9bb8aa]">Meterline consultation</p>
            <h2 className="mt-1 font-display text-2xl">Want a second pass on this model?</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="text-[#b7b3a8]" htmlFor="c-name">Name</Label>
                <Input id="c-name" className="border-white/25 bg-transparent text-[#f6f3ec]" value={consultation.name} onChange={(e) => setConsultation({ ...consultation, name: e.target.value })} />
              </div>
              <div>
                <Label className="text-[#b7b3a8]" htmlFor="c-email">Email</Label>
                <Input id="c-email" type="email" className="border-white/25 bg-transparent text-[#f6f3ec]" value={consultation.email} onChange={(e) => setConsultation({ ...consultation, email: e.target.value })} />
              </div>
              <div>
                <Label className="text-[#b7b3a8]" htmlFor="c-company">Company</Label>
                <Input id="c-company" className="border-white/25 bg-transparent text-[#f6f3ec]" value={consultation.companyName} onChange={(e) => setConsultation({ ...consultation, companyName: e.target.value })} />
              </div>
              <div>
                <Label className="text-[#b7b3a8]" htmlFor="c-role">Role</Label>
                <Select id="c-role" className="border-white/25 bg-[#22231f] text-[#f6f3ec]" value={consultation.jobRole} onChange={(e) => setConsultation({ ...consultation, jobRole: e.target.value })}>
                  <option value="">Select role</option>
                  {JOB_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label className="text-[#b7b3a8]" htmlFor="c-spend">Monthly LLM spend</Label>
                <Select id="c-spend" className="border-white/25 bg-[#22231f] text-[#f6f3ec]" value={consultation.spendBand} onChange={(e) => setConsultation({ ...consultation, spendBand: e.target.value })}>
                  <option value="">Select band</option>
                  {SPEND_BANDS.map((band) => <option key={band} value={band}>{band}</option>)}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label className="text-[#b7b3a8]" htmlFor="c-message">Message</Label>
                <Textarea id="c-message" className="border-white/25 bg-transparent text-[#f6f3ec]" value={consultation.message} onChange={(e) => setConsultation({ ...consultation, message: e.target.value })} />
              </div>
            </div>
            <label className="mt-4 flex items-start gap-2 text-sm text-[#d8d4c9]">
              <input className="mt-1" type="checkbox" checked={consultation.consent} onChange={(e) => setConsultation({ ...consultation, consent: e.target.checked })} />
              I agree to be contacted about this request.
            </label>
            <Button onClick={submitConsultation} disabled={consultSubmitting} className="mt-4 bg-[#f6f3ec] text-[#171815] hover:bg-white">
              {consultSubmitting ? "Submitting..." : "Request consultation"}
            </Button>
          </section>
        )}
      </div>
    </div>
  );
}
