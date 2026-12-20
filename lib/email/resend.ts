import { Resend } from "resend";
import { addEmailLog } from "@/lib/db/repository";
import { randomUUID } from "node:crypto";
import { maskEmail } from "@/lib/db/repository";

export interface ReportEmailParams {
  to: string;
  reportId: string;
  reportUrl: string;
  baselineMonthlyMicros: number;
  optimizedMonthlyMicros: number;
  savingsMonthlyMicros: number;
  savingsPercentBps: number;
}

function formatUsd(micros: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(micros / 1_000_000);
}

export interface PriceAlertEmailParams {
  to: string;
  reportId: string;
  reportUrl: string;
  unsubscribeUrl: string;
  previousSavingsMonthlyMicros: number;
  newSavingsMonthlyMicros: number;
}

export async function sendPriceAlertEmail(params: PriceAlertEmailParams): Promise<{ success: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    await addEmailLog({
      id: randomUUID(),
      reportId: params.reportId,
      recipientMasked: maskEmail(params.to),
      emailType: "price_alert",
      status: "failed",
      errorCode: "not_configured",
      createdAt: new Date().toISOString(),
    });
    return { success: false, error: "Email service is not configured." };
  }
  const resend = new Resend(apiKey);
  const delta = params.newSavingsMonthlyMicros - params.previousSavingsMonthlyMicros;
  const direction = delta >= 0 ? "increased" : "decreased";
  const subject = `ModelWise price alert: modeled savings ${direction} to ${formatUsd(params.newSavingsMonthlyMicros)}/month`;
  const html = `
    <div style="font-family: Inter, system-ui, sans-serif; color: #171815; max-width: 640px; margin: 0 auto;">
      <h1 style="font-size: 22px; margin-bottom: 8px;">Verified pricing changed</h1>
      <p style="color: #4e5049;">A model price in your subscribed ModelWise report changed. We recalculated the report with the current verified prices.</p>
      <table style="width: 100%; border-collapse: collapse; margin: 24px 0;">
        <tr><td style="padding: 8px 0; color: #7c7d73;">Previous modeled savings</td><td style="padding: 8px 0; font-weight: 600; text-align: right;">${formatUsd(params.previousSavingsMonthlyMicros)}</td></tr>
        <tr><td style="padding: 8px 0; color: #7c7d73;">New modeled savings</td><td style="padding: 8px 0; font-weight: 600; text-align: right;">${formatUsd(params.newSavingsMonthlyMicros)}</td></tr>
      </table>
      <p><a href="${params.reportUrl}" style="display: inline-block; background: #1d4d3f; color: #fff; padding: 10px 18px; border-radius: 4px; text-decoration: none;">View updated report</a></p>
      <p style="color: #7c7d73; font-size: 12px; margin-top: 24px;">Savings are estimates based on verified list prices and stated assumptions. <a href="${params.unsubscribeUrl}" style="color: #7c7d73;">Unsubscribe from price alerts</a>.</p>
    </div>
  `;
  try {
    const { data, error } = await resend.emails.send({ from, to: params.to, subject, html });
    if (error) throw new Error(error.message);
    await addEmailLog({
      id: randomUUID(),
      reportId: params.reportId,
      recipientMasked: maskEmail(params.to),
      emailType: "price_alert",
      status: "sent",
      providerId: data?.id,
      createdAt: new Date().toISOString(),
    });
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email delivery failed.";
    await addEmailLog({
      id: randomUUID(),
      reportId: params.reportId,
      recipientMasked: maskEmail(params.to),
      emailType: "price_alert",
      status: "failed",
      errorCode: message.slice(0, 80),
      createdAt: new Date().toISOString(),
    });
    return { success: false, error: message };
  }
}

export async function sendReportEmail(params: ReportEmailParams): Promise<{ success: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    await addEmailLog({
      id: randomUUID(),
      reportId: params.reportId,
      recipientMasked: maskEmail(params.to),
      emailType: "report",
      status: "failed",
      errorCode: "not_configured",
      createdAt: new Date().toISOString(),
    });
    return { success: false, error: "Email service is not configured." };
  }

  const resend = new Resend(apiKey);
  const subject = `Your ModelWise cost report: ${formatUsd(params.savingsMonthlyMicros)}/month potential savings`;
  const html = `
    <div style="font-family: Inter, system-ui, sans-serif; color: #101828; max-width: 640px; margin: 0 auto;">
      <h1 style="font-size: 22px; margin-bottom: 8px;">Your ModelWise report</h1>
      <p style="color: #475467;">Here is the summary of your LLM cost analysis.</p>
      <table style="width: 100%; border-collapse: collapse; margin: 24px 0;">
        <tr><td style="padding: 8px 0; color: #475467;">Current monthly cost</td><td style="padding: 8px 0; font-weight: 600;">${formatUsd(params.baselineMonthlyMicros)}</td></tr>
        <tr><td style="padding: 8px 0; color: #475467;">Optimized monthly cost</td><td style="padding: 8px 0; font-weight: 600;">${formatUsd(params.optimizedMonthlyMicros)}</td></tr>
        <tr><td style="padding: 8px 0; color: #475467;">Estimated monthly savings</td><td style="padding: 8px 0; font-weight: 600; color: #16A34A;">${formatUsd(params.savingsMonthlyMicros)} (${(params.savingsPercentBps / 100).toFixed(1)}%)</td></tr>
      </table>
      <p><a href="${params.reportUrl}" style="display: inline-block; background: #2563EB; color: #fff; padding: 10px 18px; border-radius: 6px; text-decoration: none;">View full report</a></p>
      <p style="color: #667085; font-size: 13px; margin-top: 24px;">Savings are estimates based on verified list prices and stated assumptions. Meterline's 20% committed-use discount is a hypothetical assumption, not a verified offer.</p>
    </div>
  `;

  try {
    const { data, error } = await resend.emails.send({
      from,
      to: params.to,
      subject,
      html,
    });
    if (error) throw new Error(error.message);
    await addEmailLog({
      id: randomUUID(),
      reportId: params.reportId,
      recipientMasked: maskEmail(params.to),
      emailType: "report",
      status: "sent",
      providerId: data?.id,
      createdAt: new Date().toISOString(),
    });
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Email delivery failed.";
    await addEmailLog({
      id: randomUUID(),
      reportId: params.reportId,
      recipientMasked: maskEmail(params.to),
      emailType: "report",
      status: "failed",
      errorCode: message.slice(0, 80),
      createdAt: new Date().toISOString(),
    });
    return { success: false, error: message };
  }
}
