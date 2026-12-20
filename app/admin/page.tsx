"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { MODELS, applyModelOverrides } from "@/lib/catalog";
import { formatMicros } from "@/lib/utils";
import type { AdminData } from "@/lib/db/types";

type Tab = "overview" | "leads" | "pricing" | "monitoring" | "audit";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "leads", label: "Leads" },
  { id: "pricing", label: "Pricing" },
  { id: "monitoring", label: "Monitoring" },
  { id: "audit", label: "Audit log" },
];

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [highSavingsOnly, setHighSavingsOnly] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, { input: string; output: string; status: string }>>({});
  const [savingModel, setSavingModel] = useState<string | null>(null);
  const [runningAlerts, setRunningAlerts] = useState(false);

  const exportLeads = () => {
    if (!data?.leads?.length) return;
    const rows = ["Email,Company,Role,Spend band,Created"];
    for (const lead of data.leads) {
      rows.push([
        `"${lead.email}"`, `"${lead.companyName ?? ""}"`, `"${lead.jobRole ?? ""}"`,
        `"${lead.spendBand ?? ""}"`, `"${lead.createdAt}"`,
      ].join(","));
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "modelwise-leads.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/admin/analytics");
      if (response.status === 401) { setAuthed(false); return; }
      const json = await response.json();
      setData(json);
    } catch {
      toast.error("Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  };

  const login = async () => {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!response.ok) { toast.error("Invalid credentials."); return; }
    setAuthed(true);
    await load();
  };

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthed(false);
    setData(null);
  };

  useEffect(() => { load(); }, []);

  const effectiveModels = useMemo(() => {
    if (!data) return MODELS;
    return applyModelOverrides(MODELS, data.overrides ?? []);
  }, [data]);

  useEffect(() => {
    if (!data) return;
    const drafts: Record<string, { input: string; output: string; status: string }> = {};
    for (const model of effectiveModels) {
      drafts[model.id] = {
        input: String(model.pricing.inputPerMillion),
        output: String(model.pricing.outputPerMillion),
        status: model.status,
      };
    }
    setPriceDrafts(drafts);
  }, [data, effectiveModels]);

  const saveModel = async (modelId: string) => {
    const draft = priceDrafts[modelId];
    if (!draft) return;
    setSavingModel(modelId);
    try {
      const response = await fetch(`/api/admin/models/${encodeURIComponent(modelId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: draft.status,
          pricing: { inputPerMillion: Number(draft.input), outputPerMillion: Number(draft.output) },
          reason: "Admin pricing update from dashboard",
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Update failed.");
      toast.success("Model pricing updated.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed.");
    } finally {
      setSavingModel(null);
    }
  };

  const runPriceAlerts = async () => {
    setRunningAlerts(true);
    try {
      const response = await fetch("/api/cron/price-alerts", { method: "POST" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Price alert run failed.");
      toast.success(`Checked ${json.checked}, changed ${json.changed}, notified ${json.notified}.`);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Price alert run failed.");
    } finally {
      setRunningAlerts(false);
    }
  };

  if (!authed && !data) {
    return (
      <div className="mx-auto flex max-w-md flex-col justify-center px-5 py-20 sm:px-8">
        <p className="eyebrow">Admin</p>
        <h1 className="mt-3 font-display text-4xl text-[#171815]">Operations sign-in</h1>
        <p className="mt-2 text-sm text-[#5c5e56]">Enter the admin password to view reports, leads, pricing, and monitoring.</p>
        <form className="mt-6 border border-[#d8d2c4] bg-[#fffdf8] p-6" onSubmit={(e) => { e.preventDefault(); login(); }}>
          <Label htmlFor="admin-password">Password</Label>
          <Input id="admin-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          <Button type="submit" className="mt-5 w-full">Sign in</Button>
        </form>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8">
        <div className="h-8 w-48 animate-pulse bg-[#e6e0d3]" />
        <div className="mt-8 grid gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((item) => <div key={item} className="h-28 animate-pulse border border-[#e6e0d3] bg-[#fffdf8]" />)}
        </div>
      </div>
    );
  }

  const reports = data.reports ?? [];
  const leads = data.leads ?? [];
  const consultations = data.consultations ?? [];
  const llmLogs = data.llmUsageLogs ?? [];
  const emailLogs = data.emailLogs ?? [];
  const auditLogs = data.auditLogs ?? [];
  const highSavingsReportIds = new Set(
    reports.filter((report) => report.report.totals.totalMonthlySavingsMicros > 1_000_000).map((report) => report.id),
  );
  const visibleLeads = highSavingsOnly ? leads.filter((lead) => lead.reportId && highSavingsReportIds.has(lead.reportId)) : leads;
  const highSavingsLeadCount = leads.filter((lead) => lead.reportId && highSavingsReportIds.has(lead.reportId)).length;

  const providerUsage = Object.entries(
    reports.reduce<Record<string, number>>((acc, report) => {
      for (const workload of report.report.workloads) acc[workload.providerName] = (acc[workload.providerName] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  const modelUsage = Object.entries(
    reports.reduce<Record<string, number>>((acc, report) => {
      for (const workload of report.report.workloads) acc[workload.selectedModelName] = (acc[workload.selectedModelName] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  const conversion = reports.length > 0 ? (leads.length / reports.length) * 100 : 0;
  const estimatedSavings = reports.reduce((sum, report) => sum + (report.report.totals.totalMonthlySavingsMicros ?? 0), 0);
  const failedLlm = llmLogs.filter((log) => log.status !== "success");
  const failedEmails = emailLogs.filter((log) => log.status === "failed");
  const budgetSpend = data.budgetSpendMicros ?? 0;
  const budgetCap = data.budgetCapMicros ?? 5_000_000;
  const budgetPct = Math.min(100, budgetCap > 0 ? (budgetSpend / budgetCap) * 100 : 0);

  const providerMax = Math.max(...providerUsage.map((item) => item[1]), 1);

  return (
    <div>
      <section className="border-b border-[#d8d2c4] bg-[#fffdf8]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-4 px-5 py-10 sm:px-8">
          <div>
            <p className="eyebrow">Operations</p>
            <h1 className="mt-3 font-display text-4xl leading-tight text-[#171815]">Admin dashboard</h1>
            <p className="mt-2 text-sm text-[#5c5e56]">Reports, leads, pricing controls, AI spend, and system health.</p>
          </div>
          <Button variant="outline" onClick={logout}>Log out</Button>
        </div>
      </section>

      <div className="mx-auto max-w-[1240px] px-5 py-8 sm:px-8">
        <div className="flex flex-wrap gap-1 border-b border-[#d8d2c4]">
          {TABS.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                tab === item.id ? "border-[#1d4d3f] text-[#171815]" : "border-transparent text-[#7c7d73] hover:text-[#171815]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="mt-8 space-y-8">
            <div className="grid gap-px border border-[#d8d2c4] bg-[#d8d2c4] sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Reports", reports.length],
                ["Leads", leads.length],
                ["Consultations", consultations.length],
                ["Report-to-lead", `${conversion.toFixed(1)}%`],
              ].map(([label, value]) => (
                <div key={label} className="bg-[#fffdf8] p-5">
                  <p className="eyebrow-muted">{label}</p>
                  <p className="font-data mt-2 text-3xl text-[#171815]">{value}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
                <p className="eyebrow-muted">Catalog usage</p>
                <h2 className="mt-1 font-display text-2xl text-[#171815]">Providers selected in analyzed workloads</h2>
                {providerUsage.length === 0 ? (
                  <p className="mt-4 text-sm text-[#7c7d73]">No analyzed reports yet.</p>
                ) : (
                  <div className="mt-5 space-y-4">
                    {providerUsage.map(([name, count], index) => (
                      <div key={name}>
                        <div className="flex items-baseline justify-between text-sm">
                          <span className="text-[#2f302c]">{name}</span>
                          <span className="font-data text-[#171815]">{count}</span>
                        </div>
                        <div className="mt-2 h-2 w-full bg-[#eee9df]">
                          <div className="h-2 bg-[#1d4d3f]" style={{ width: `${Math.max(4, (count / providerMax) * 100)}%`, opacity: 1 - index * 0.12 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-6 border-t border-[#e6e0d3] pt-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#7c7d73]">Most selected models</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {modelUsage.slice(0, 10).map(([name, count]) => (
                      <span key={name} className="border border-[#d8d2c4] px-2.5 py-1 text-xs text-[#4e5049]">
                        {name} <span className="font-data text-[#1d4d3f]">×{count}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <div className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
                  <p className="eyebrow-muted">Identified savings</p>
                  <p className="font-data mt-2 text-3xl text-[#171815]">{formatMicros(estimatedSavings)}</p>
                  <p className="mt-1 text-xs text-[#7c7d73]">Sum across all saved reports, monthly.</p>
                </div>
                <div className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
                  <p className="eyebrow-muted">Daily AI budget</p>
                  <div className="mt-2 flex items-baseline justify-between">
                    <p className="font-data text-2xl text-[#171815]">{formatMicros(budgetSpend)}</p>
                    <p className="font-data text-xs text-[#7c7d73]">of {formatMicros(budgetCap)}</p>
                  </div>
                  <div className="mt-3 h-2 w-full bg-[#eee9df]">
                    <div className={`h-2 ${budgetPct > 80 ? "bg-[#a63a2b]" : "bg-[#1d4d3f]"}`} style={{ width: `${budgetPct}%` }} />
                  </div>
                  <div className="mt-4 flex gap-4 text-xs text-[#5c5e56]">
                    <span>AI: <strong className={data.aiConfigured ? "text-[#1d4d3f]" : "text-[#8d3023]"}>{data.aiConfigured ? "configured" : "not configured"}</strong></span>
                    <span>Email: <strong className={data.emailConfigured ? "text-[#1d4d3f]" : "text-[#8d3023]"}>{data.emailConfigured ? "configured" : "not configured"}</strong></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "leads" && (
          <div className="mt-8">
            <div className="border border-[#d8d2c4] bg-[#fffdf8]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e6e0d3] px-5 py-4">
                <div>
                  <p className="eyebrow-muted">Leads</p>
                  <p className="mt-0.5 text-sm text-[#5c5e56]">{visibleLeads.length} shown · {highSavingsLeadCount} high-savings leads</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant={highSavingsOnly ? "primary" : "outline"} size="sm" onClick={() => setHighSavingsOnly((value) => !value)}>
                    {highSavingsOnly ? "Showing high-savings" : "Filter high-savings"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={exportLeads}>Export CSV</Button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="data-table w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="border-b border-[#e6e0d3] text-left">
                      <th className="px-5 py-3">Email</th>
                      <th className="px-4 py-3">Company</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Spend band</th>
                      <th className="px-4 py-3">Report</th>
                      <th className="px-4 py-3">Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLeads.slice(0, 50).map((lead) => (
                      <tr key={lead.id} className="border-b border-[#e6e0d3] last:border-0">
                        <td className="px-5 py-3 font-medium text-[#171815]">{lead.email}</td>
                        <td className="px-4 py-3 text-[#4e5049]">{lead.companyName ?? "—"}</td>
                        <td className="px-4 py-3 text-[#4e5049]">{lead.jobRole ?? "—"}</td>
                        <td className="px-4 py-3 text-[#4e5049]">{lead.spendBand ?? "—"}</td>
                        <td className="px-4 py-3 text-[#4e5049]">{lead.reportId ? (highSavingsReportIds.has(lead.reportId) ? "High savings" : "Report") : "—"}</td>
                        <td className="px-4 py-3 text-xs text-[#7c7d73]">{new Date(lead.createdAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {visibleLeads.length === 0 && (
                      <tr><td colSpan={6} className="px-5 py-10 text-center text-sm text-[#7c7d73]">No leads match this filter.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === "pricing" && (
          <div className="mt-8">
            <div className="border border-[#d8d2c4] bg-[#fffdf8]">
              <div className="border-b border-[#e6e0d3] px-5 py-4">
                <p className="eyebrow-muted">Pricing management</p>
                <p className="mt-0.5 text-sm text-[#5c5e56]">Edit list prices and status. Each change creates an override record and an audit entry.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="data-table w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="border-b border-[#e6e0d3] text-left">
                      <th className="px-5 py-3">Model</th>
                      <th className="px-4 py-3">Input / 1M</th>
                      <th className="px-4 py-3">Output / 1M</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {effectiveModels.map((model) => {
                      const draft = priceDrafts[model.id];
                      if (!draft) return null;
                      return (
                        <tr key={model.id} className="border-b border-[#e6e0d3] last:border-0">
                          <td className="px-5 py-3">
                            <p className="font-semibold text-[#171815]">{model.displayName}</p>
                            <p className="text-xs text-[#7c7d73]">{model.providerId} · {model.id}</p>
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              className="h-8 w-24 font-data"
                              type="number"
                              step="0.01"
                              aria-label={`${model.displayName} input price`}
                              value={draft.input}
                              onChange={(e) => setPriceDrafts({ ...priceDrafts, [model.id]: { ...draft, input: e.target.value } })}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Input
                              className="h-8 w-24 font-data"
                              type="number"
                              step="0.01"
                              aria-label={`${model.displayName} output price`}
                              value={draft.output}
                              onChange={(e) => setPriceDrafts({ ...priceDrafts, [model.id]: { ...draft, output: e.target.value } })}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <Select
                              className="h-8 w-32"
                              aria-label={`${model.displayName} status`}
                              value={draft.status}
                              onChange={(e) => setPriceDrafts({ ...priceDrafts, [model.id]: { ...draft, status: e.target.value } })}
                            >
                              <option value="active">active</option>
                              <option value="preview">preview</option>
                              <option value="deprecated">deprecated</option>
                            </Select>
                          </td>
                          <td className="px-4 py-3">
                            <Button size="sm" onClick={() => saveModel(model.id)} disabled={savingModel === model.id}>
                              {savingModel === model.id ? "Saving..." : "Save"}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-[#e6e0d3] px-5 py-4 text-xs text-[#7c7d73]">
                {data.overrides?.length ?? 0} active override record{data.overrides?.length === 1 ? "" : "s"}.
                {data.overrides?.length ? (
                  <ul className="mt-2 space-y-1">
                    {data.overrides.slice(-5).reverse().map((override) => (
                      <li key={override.modelId}>
                        {override.modelId}: {override.status ?? "unchanged"} · updated {new Date(override.updatedAt).toLocaleString()}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {tab === "monitoring" && (
          <div className="mt-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border border-[#d8d2c4] bg-[#fffdf8] px-5 py-4">
              <div>
                <p className="eyebrow-muted">Price alerts</p>
                <p className="mt-0.5 text-sm text-[#5c5e56]">Recalculate subscribed reports with current verified prices and email changed savings.</p>
              </div>
              <Button variant="outline" onClick={runPriceAlerts} disabled={runningAlerts}>
                {runningAlerts ? "Running..." : "Run price alerts now"}
              </Button>
            </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
              <p className="eyebrow-muted">API health</p>
              <h2 className="mt-1 font-display text-2xl text-[#171815]">AI requests</h2>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="border border-[#e6e0d3] p-3"><p className="font-data text-2xl text-[#171815]">{llmLogs.length}</p><p className="text-[0.62rem] uppercase tracking-wider text-[#7c7d73]">Total</p></div>
                <div className="border border-[#e6e0d3] p-3"><p className="font-data text-2xl text-[#1d4d3f]">{llmLogs.length - failedLlm.length}</p><p className="text-[0.62rem] uppercase tracking-wider text-[#7c7d73]">Success</p></div>
                <div className="border border-[#e6e0d3] p-3"><p className="font-data text-2xl text-[#8d3023]">{failedLlm.length}</p><p className="text-[0.62rem] uppercase tracking-wider text-[#7c7d73]">Failed</p></div>
              </div>
              <div className="mt-4 max-h-72 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead><tr className="border-b border-[#e6e0d3] text-left text-[#7c7d73]"><th className="py-2">Time</th><th className="py-2">Endpoint</th><th className="py-2">Status</th><th className="py-2 text-right">Cost</th></tr></thead>
                  <tbody>
                    {llmLogs.slice(0, 30).map((log) => (
                      <tr key={log.id} className="border-b border-[#f0ebe0]">
                        <td className="py-2 text-[#7c7d73]">{new Date(log.createdAt).toLocaleTimeString()}</td>
                        <td className="py-2 text-[#2f302c]">{log.endpoint}</td>
                        <td className={`py-2 font-medium ${log.status === "success" ? "text-[#1d4d3f]" : "text-[#8d3023]"}`}>{log.status}</td>
                        <td className="font-data py-2 text-right">{formatMicros(log.costMicros)}</td>
                      </tr>
                    ))}
                    {llmLogs.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-[#7c7d73]">No AI requests logged yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="border border-[#d8d2c4] bg-[#fffdf8] p-5 sm:p-6">
              <p className="eyebrow-muted">Email delivery</p>
              <h2 className="mt-1 font-display text-2xl text-[#171815]">Transactional email</h2>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="border border-[#e6e0d3] p-3"><p className="font-data text-2xl text-[#171815]">{emailLogs.length}</p><p className="text-[0.62rem] uppercase tracking-wider text-[#7c7d73]">Total</p></div>
                <div className="border border-[#e6e0d3] p-3"><p className="font-data text-2xl text-[#1d4d3f]">{emailLogs.filter((log) => log.status === "sent").length}</p><p className="text-[0.62rem] uppercase tracking-wider text-[#7c7d73]">Sent</p></div>
                <div className="border border-[#e6e0d3] p-3"><p className="font-data text-2xl text-[#8d3023]">{failedEmails.length}</p><p className="text-[0.62rem] uppercase tracking-wider text-[#7c7d73]">Failed</p></div>
              </div>
              <div className="mt-4 max-h-72 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead><tr className="border-b border-[#e6e0d3] text-left text-[#7c7d73]"><th className="py-2">Time</th><th className="py-2">Recipient</th><th className="py-2">Type</th><th className="py-2">Status</th></tr></thead>
                  <tbody>
                    {emailLogs.slice(0, 30).map((log) => (
                      <tr key={log.id} className="border-b border-[#f0ebe0]">
                        <td className="py-2 text-[#7c7d73]">{new Date(log.createdAt).toLocaleTimeString()}</td>
                        <td className="py-2 text-[#2f302c]">{log.recipientMasked}</td>
                        <td className="py-2 text-[#2f302c]">{log.emailType}</td>
                        <td className={`py-2 font-medium ${log.status === "sent" ? "text-[#1d4d3f]" : log.status === "failed" ? "text-[#8d3023]" : "text-[#8f5216]"}`}>{log.status}</td>
                      </tr>
                    ))}
                    {emailLogs.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-[#7c7d73]">No email attempts logged yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          </div>
        )}

        {tab === "audit" && (
          <div className="mt-8">
            <div className="border border-[#d8d2c4] bg-[#fffdf8]">
              <div className="border-b border-[#e6e0d3] px-5 py-4">
                <p className="eyebrow-muted">Audit trail</p>
                <p className="mt-0.5 text-sm text-[#5c5e56]">{auditLogs.length} recorded action{auditLogs.length === 1 ? "" : "s"}.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="data-table w-full min-w-[680px] text-sm">
                  <thead>
                    <tr className="border-b border-[#e6e0d3] text-left">
                      <th className="px-5 py-3">Time</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Entity</th>
                      <th className="px-4 py-3">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.slice(0, 80).map((log) => (
                      <tr key={log.id} className="border-b border-[#e6e0d3] last:border-0">
                        <td className="px-5 py-3 text-xs text-[#7c7d73]">{new Date(log.createdAt).toLocaleString()}</td>
                        <td className="px-4 py-3 text-[#4e5049]">{log.actor}</td>
                        <td className="px-4 py-3 font-medium text-[#171815]">{log.action}</td>
                        <td className="px-4 py-3 text-[#4e5049]">{log.entityType}{log.entityId ? `: ${log.entityId}` : ""}</td>
                        <td className="max-w-xs truncate px-4 py-3 font-data text-xs text-[#7c7d73]">{log.detail ? JSON.stringify(log.detail) : "—"}</td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && (
                      <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-[#7c7d73]">No audit entries yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
