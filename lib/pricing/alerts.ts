import { analyzeWorkloads } from "@/lib/cost/engine";
import { applyModelOverrides, MODELS } from "@/lib/catalog";
import { getModelOverrides, getReport, listActivePriceAlerts, updatePriceAlert, updateReport } from "@/lib/db/repository";
import { sendPriceAlertEmail } from "@/lib/email/resend";
import type { ReportPublic } from "@/lib/types";

export interface PriceChange {
  changed: boolean;
  baselineChanged: boolean;
  savingsChanged: boolean;
  optimizedChanged: boolean;
}

export function detectReportPriceChange(before: ReportPublic, after: ReportPublic): PriceChange {
  const baselineChanged = before.totals.baselineMonthlyMicros !== after.totals.baselineMonthlyMicros;
  const savingsChanged = before.totals.totalMonthlySavingsMicros !== after.totals.totalMonthlySavingsMicros;
  const optimizedChanged = before.totals.optimizedMonthlyMicros !== after.totals.optimizedMonthlyMicros;
  return {
    changed: baselineChanged || savingsChanged || optimizedChanged,
    baselineChanged,
    savingsChanged,
    optimizedChanged,
  };
}

export interface PriceAlertRunSummary {
  checked: number;
  changed: number;
  notified: number;
  deduplicated: number;
  failed: number;
  skipped: number;
}

export async function processPriceAlerts(origin: string, now = new Date()): Promise<PriceAlertRunSummary> {
  const summary: PriceAlertRunSummary = { checked: 0, changed: 0, notified: 0, deduplicated: 0, failed: 0, skipped: 0 };
  const alerts = await listActivePriceAlerts();
  if (alerts.length === 0) return summary;

  const overrides = await getModelOverrides();
  const catalog = applyModelOverrides(MODELS, overrides);

  for (const alert of alerts) {
    summary.checked += 1;
    if (!alert.reportId) {
      summary.skipped += 1;
      continue;
    }
    const stored = await getReport(alert.reportId);
    if (!stored) {
      summary.skipped += 1;
      continue;
    }

    const recalculated = analyzeWorkloads(stored.inputWorkloads, { catalog });
    const after: ReportPublic = { ...recalculated, id: stored.id, createdAt: stored.createdAt, isSample: stored.isSample };
    const change = detectReportPriceChange(stored.report, after);
    if (!change.changed) {
      summary.skipped += 1;
      continue;
    }
    summary.changed += 1;

    const previousSavings = stored.report.totals.totalMonthlySavingsMicros;
    const nextSavings = after.totals.totalMonthlySavingsMicros;

    if (alert.lastNotifiedAt && alert.lastSavingsMicros === nextSavings) {
      summary.deduplicated += 1;
      continue;
    }

    await updateReport({ ...stored, report: after });

    const result = await sendPriceAlertEmail({
      to: alert.email,
      reportId: stored.id,
      reportUrl: `${origin}/report/${stored.id}`,
      unsubscribeUrl: `${origin}/api/price-alerts/unsubscribe?token=${alert.unsubscribeToken}`,
      previousSavingsMonthlyMicros: previousSavings,
      newSavingsMonthlyMicros: nextSavings,
    });

    if (result.success) {
      await updatePriceAlert(alert.id, { lastNotifiedAt: now.toISOString(), lastSavingsMicros: nextSavings });
      summary.notified += 1;
    } else {
      summary.failed += 1;
    }
  }

  return summary;
}
