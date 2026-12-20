import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readLocal, mutateLocal, newId, nowIso } from "@/lib/db/local";
import type {
  AdminData,
  AnalyticsEventRecord,
  AuditLogRecord,
  ConsultationRecord,
  EmailLogRecord,
  LlmUsageLogRecord,
  PriceAlertRecord,
  StoredReport,
} from "@/lib/db/types";
import type { LeadRecord, ModelOverride } from "@/lib/types";

/**
 * Repository layer.
 *
 * Production: Supabase Postgres via the server-only service-role key. Every table has RLS
 * enabled and no public policies, so only server routes can read or write.
 * Local development / credential-free evaluation: a file-backed store in .data/modelwise.json.
 * The local store is not durable on serverless hosts and must not be used in production.
 */

export function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function dbMode(): "supabase" | "local" {
  return getSupabase() ? "supabase" : "local";
}

async function reportUuid(client: SupabaseClient, publicId: string | undefined): Promise<string | null> {
  if (!publicId) return null;
  const { data } = await client.from("reports").select("id").eq("public_id", publicId).maybeSingle();
  return (data as { id?: string } | null)?.id ?? null;
}

function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  const visible = local.slice(0, 1);
  return `${visible}${"*".repeat(Math.max(2, Math.min(6, local.length - 1)))}@${domain}`;
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
export async function saveReport(stored: StoredReport): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      data.reports[stored.id] = stored;
    });
    return;
  }
  const { data: inserted, error } = await client
    .from("reports")
    .insert({
      public_id: stored.id,
      created_at: stored.createdAt,
      catalog_version: stored.report.catalogVersion,
      pricing_verified_at: stored.report.pricingVerifiedAt,
      result: stored.report,
      input_workloads: stored.inputWorkloads,
      is_sample: Boolean(stored.isSample),
    })
    .select("id")
    .single();
  if (error || !inserted) throw new Error(`Could not persist report: ${error?.message ?? "unknown database error"}`);
  const uuid = (inserted as { id: string }).id;
  const workloadRows = stored.report.workloads.map((workload) => ({
    report_id: uuid,
    workload_key: workload.id,
    name: workload.name,
    task_type: workload.taskType,
    quality_requirement: workload.qualityRequirement,
    provider_id: workload.providerId,
    current_model_id: workload.currentModelId,
    selected_model_id: workload.selectedModelId,
    requests_per_month: workload.requestsPerMonth,
    avg_input_tokens: workload.avgInputTokens,
    avg_output_tokens: workload.avgOutputTokens,
    current_monthly_micros: workload.currentMonthlyMicros,
    final_monthly_micros: workload.finalMonthlyMicros,
    monthly_savings_micros: workload.monthlySavingsMicros,
  }));
  if (workloadRows.length > 0) {
    const { error: workloadError } = await client.from("report_workloads").insert(workloadRows);
    if (workloadError) throw new Error(`Could not persist report workloads: ${workloadError.message}`);
  }
  const recommendationRows = stored.report.workloads.flatMap((workload) =>
    workload.alternatives.map((alternative, index) => ({
      report_id: uuid,
      workload_key: workload.id,
      model_id: alternative.modelId,
      rank: index + 1,
      standard_monthly_micros: alternative.standardMonthlyMicros,
      savings_micros: alternative.savingsMicros,
      quality_tier: alternative.qualityTier,
      recommended: alternative.recommended,
      trade_offs: alternative.tradeOffs,
      reasoning: alternative.reasoning,
    })),
  );
  if (recommendationRows.length > 0) {
    const { error: recError } = await client.from("report_recommendations").insert(recommendationRows);
    if (recError) throw new Error(`Could not persist report recommendations: ${recError.message}`);
  }
}

export async function updateReport(stored: StoredReport): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      if (data.reports[stored.id]) data.reports[stored.id] = stored;
    });
    return;
  }
  const { error } = await client
    .from("reports")
    .update({
      result: stored.report,
      catalog_version: stored.report.catalogVersion,
      pricing_verified_at: stored.report.pricingVerifiedAt,
    })
    .eq("public_id", stored.id);
  if (error) throw new Error(`Could not update report: ${error.message}`);
}

export async function getReport(publicId: string): Promise<StoredReport | null> {
  const client = getSupabase();
  if (!client) {
    return readLocal((data) => data.reports[publicId] ?? null);
  }
  const { data, error } = await client
    .from("reports")
    .select("public_id, created_at, result, input_workloads, is_sample")
    .eq("public_id", publicId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { public_id: string; created_at: string; result: StoredReport["report"]; input_workloads: StoredReport["inputWorkloads"]; is_sample: boolean };
  return {
    id: row.public_id,
    createdAt: row.created_at,
    report: row.result,
    inputWorkloads: row.input_workloads,
    isSample: row.is_sample,
  };
}

// ---------------------------------------------------------------------------
// Leads
// ---------------------------------------------------------------------------
export async function addLead(record: LeadRecord): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      data.leads.push(record);
    });
    return;
  }
  const { error } = await client.from("leads").insert({
    id: record.id,
    report_id: await reportUuid(client, record.reportId),
    email: record.email,
    company_name: record.companyName || null,
    job_role: record.jobRole || null,
    spend_band: record.spendBand || null,
    marketing_consent: record.marketingConsent,
    source: record.source || null,
    created_at: record.createdAt,
  });
  if (error) throw new Error(`Could not save lead: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Consultations
// ---------------------------------------------------------------------------
export async function addConsultation(record: ConsultationRecord): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      data.consultations.push(record);
    });
    return;
  }
  const { error } = await client.from("consultation_requests").insert({
    id: record.id,
    report_id: await reportUuid(client, record.reportId),
    name: record.name,
    email: record.email,
    company_name: record.companyName || null,
    job_role: record.jobRole || null,
    spend_band: record.spendBand || null,
    message: record.message,
    consent: record.consent,
    status: record.status,
    created_at: record.createdAt,
  });
  if (error) throw new Error(`Could not save consultation request: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Price alerts
// ---------------------------------------------------------------------------
export async function addPriceAlert(record: PriceAlertRecord): Promise<PriceAlertRecord> {
  const client = getSupabase();
  if (!client) {
    return mutateLocal((data) => {
      const existing = data.priceAlerts.find(
        (alert) => alert.active && alert.email === record.email && (alert.reportId ?? null) === (record.reportId ?? null),
      );
      if (existing) return existing;
      data.priceAlerts.push(record);
      return record;
    });
  }
  let query = client.from("price_alert_subscriptions").select("*").eq("email", record.email).eq("active", true).limit(1);
  query = record.reportId ? query.eq("report_id", await reportUuid(client, record.reportId)) : query.is("report_id", null);
  const { data: existing } = await query;
  const rows = (existing ?? []) as Array<Record<string, unknown>>;
  if (rows.length > 0) return mapPriceAlert(rows[0]!);
  const { data, error } = await client
    .from("price_alert_subscriptions")
    .insert({
      id: record.id,
      report_id: await reportUuid(client, record.reportId),
      email: record.email,
      unsubscribe_token: record.unsubscribeToken,
      active: record.active,
      created_at: record.createdAt,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error(`Could not save price alert: ${error?.message ?? "unknown database error"}`);
  return mapPriceAlert(data as Record<string, unknown>);
}

function mapPriceAlert(row: Record<string, unknown>): PriceAlertRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    reportId: row.report_public_id ? String(row.report_public_id) : undefined,
    unsubscribeToken: String(row.unsubscribe_token),
    active: Boolean(row.active),
    createdAt: String(row.created_at),
    lastNotifiedAt: row.last_notified_at ? String(row.last_notified_at) : undefined,
    lastSavingsMicros: typeof row.last_savings_micros === "number" ? row.last_savings_micros : undefined,
  };
}

export async function listActivePriceAlerts(): Promise<PriceAlertRecord[]> {
  const client = getSupabase();
  if (!client) {
    return readLocal((data) => data.priceAlerts.filter((alert) => alert.active));
  }
  const { data, error } = await client.from("price_alert_subscriptions").select("*").eq("active", true).limit(5000);
  if (error || !data) return [];
  return (data as Array<Record<string, unknown>>).map(mapPriceAlert);
}

export async function getPriceAlertByToken(token: string): Promise<PriceAlertRecord | null> {
  const client = getSupabase();
  if (!client) {
    return readLocal((data) => data.priceAlerts.find((alert) => alert.unsubscribeToken === token) ?? null);
  }
  const { data } = await client.from("price_alert_subscriptions").select("*").eq("unsubscribe_token", token).maybeSingle();
  return data ? mapPriceAlert(data as Record<string, unknown>) : null;
}

export async function updatePriceAlert(id: string, patch: Partial<Pick<PriceAlertRecord, "active" | "lastNotifiedAt" | "lastSavingsMicros">>): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      const alert = data.priceAlerts.find((entry) => entry.id === id);
      if (alert) Object.assign(alert, patch);
    });
    return;
  }
  const { error } = await client
    .from("price_alert_subscriptions")
    .update({
      ...(patch.active !== undefined ? { active: patch.active } : {}),
      ...(patch.lastNotifiedAt !== undefined ? { last_notified_at: patch.lastNotifiedAt } : {}),
      ...(patch.lastSavingsMicros !== undefined ? { last_savings_micros: patch.lastSavingsMicros } : {}),
    })
    .eq("id", id);
  if (error) throw new Error(`Could not update price alert: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Logs and analytics
// ---------------------------------------------------------------------------
export async function addEmailLog(record: EmailLogRecord): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      data.emailLogs.push(record);
    });
    return;
  }
  const { error } = await client.from("email_logs").insert({
    id: record.id,
    report_id: await reportUuid(client, record.reportId),
    recipient_masked: record.recipientMasked,
    email_type: record.emailType,
    status: record.status,
    provider_id: record.providerId || null,
    error_code: record.errorCode || null,
    created_at: record.createdAt,
  });
  if (error) throw new Error(`Could not save email log: ${error.message}`);
}

export async function addLlmUsageLog(record: LlmUsageLogRecord): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      data.llmUsageLogs.push(record);
    });
    return;
  }
  const { error } = await client.from("llm_usage_logs").insert({
    id: record.id,
    endpoint: record.endpoint,
    provider: record.provider,
    model_id: record.modelId,
    prompt_tokens: record.promptTokens,
    completion_tokens: record.completionTokens,
    cost_micros: record.costMicros,
    status: record.status,
    error_code: record.errorCode || null,
    duration_ms: record.durationMs,
    created_at: record.createdAt,
  });
  if (error) throw new Error(`Could not save LLM usage log: ${error.message}`);
}

export async function addAnalyticsEvent(record: AnalyticsEventRecord): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      data.analyticsEvents.push(record);
    });
    return;
  }
  const { error } = await client.from("analytics_events").insert({
    id: record.id,
    name: record.name,
    anonymous_id: record.anonymousId,
    path: record.path,
    properties: record.properties ?? {},
    created_at: record.createdAt,
  });
  if (error) throw new Error(`Could not save analytics event: ${error.message}`);
}

export async function addAuditLog(record: AuditLogRecord): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      data.auditLogs.push(record);
    });
    return;
  }
  const { error } = await client.from("audit_logs").insert({
    id: record.id,
    actor: record.actor,
    action: record.action,
    entity_type: record.entityType,
    entity_id: record.entityId || null,
    detail: record.detail ?? {},
    created_at: record.createdAt,
  });
  if (error) throw new Error(`Could not save audit log: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Model overrides
// ---------------------------------------------------------------------------
export async function getModelOverrides(): Promise<ModelOverride[]> {
  const client = getSupabase();
  if (!client) {
    return readLocal((data) => Object.values(data.modelOverrides));
  }
  const { data, error } = await client.from("model_overrides").select("*");
  if (error || !data) return [];
  const rows = data as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    modelId: String(row.model_id),
    status: row.status ? (String(row.status) as ModelOverride["status"]) : undefined,
    pricing: (row.pricing as ModelOverride["pricing"]) ?? undefined,
    lastVerified: row.last_verified ? String(row.last_verified) : undefined,
    updatedAt: String(row.updated_at),
    updatedBy: String(row.updated_by),
    reason: row.reason ? String(row.reason) : undefined,
  }));
}

export async function upsertModelOverride(override: ModelOverride): Promise<void> {
  const client = getSupabase();
  if (!client) {
    await mutateLocal((data) => {
      data.modelOverrides[override.modelId] = override;
    });
    return;
  }
  const { error } = await client.from("model_overrides").upsert({
    model_id: override.modelId,
    status: override.status ?? null,
    pricing: override.pricing ?? null,
    last_verified: override.lastVerified ?? null,
    updated_at: override.updatedAt,
    updated_by: override.updatedBy,
    reason: override.reason ?? null,
  });
  if (error) throw new Error(`Could not update model override: ${error.message}`);
}

// ---------------------------------------------------------------------------
// Admin snapshot
// ---------------------------------------------------------------------------
function reverseLimit<T>(items: T[], limit = 500): T[] {
  return items.slice(-limit).reverse();
}

export async function getAdminData(): Promise<AdminData> {
  const emailConfigured = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  const aiConfigured = Boolean(process.env.GEMINI_API_KEY);
  const client = getSupabase();
  if (!client) {
    return readLocal((data) => ({
      reports: reverseLimit(Object.values(data.reports).sort((a, b) => a.createdAt.localeCompare(b.createdAt)), 500),
      leads: reverseLimit(data.leads, 500),
      consultations: reverseLimit(data.consultations, 500),
      priceAlerts: reverseLimit(data.priceAlerts, 500),
      emailLogs: reverseLimit(data.emailLogs, 500),
      llmUsageLogs: reverseLimit(data.llmUsageLogs, 1000),
      analyticsEvents: reverseLimit(data.analyticsEvents, 2000),
      auditLogs: reverseLimit(data.auditLogs, 500),
      overrides: Object.values(data.modelOverrides),
      emailConfigured,
      aiConfigured,
    }));
  }
  const [reports, leads, consultations, priceAlerts, emailLogs, llmUsageLogs, analyticsEvents, auditLogs, overrides] = await Promise.all([
    client.from("reports").select("public_id, created_at, result, input_workloads, is_sample").order("created_at", { ascending: false }).limit(500),
    client.from("leads").select("*").order("created_at", { ascending: false }).limit(500),
    client.from("consultation_requests").select("*").order("created_at", { ascending: false }).limit(500),
    client.from("price_alert_subscriptions").select("*").order("created_at", { ascending: false }).limit(500),
    client.from("email_logs").select("*").order("created_at", { ascending: false }).limit(500),
    client.from("llm_usage_logs").select("*").order("created_at", { ascending: false }).limit(1000),
    client.from("analytics_events").select("*").order("created_at", { ascending: false }).limit(2000),
    client.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(500),
    getModelOverrides(),
  ]);

  return {
    reports: ((reports.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.public_id),
      createdAt: String(row.created_at),
      report: row.result as StoredReport["report"],
      inputWorkloads: row.input_workloads as StoredReport["inputWorkloads"],
      isSample: Boolean(row.is_sample),
    })),
    leads: ((leads.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      email: String(row.email),
      companyName: row.company_name ? String(row.company_name) : undefined,
      jobRole: row.job_role ? String(row.job_role) : undefined,
      spendBand: row.spend_band ? String(row.spend_band) : undefined,
      marketingConsent: Boolean(row.marketing_consent),
      source: row.source ? String(row.source) : undefined,
      createdAt: String(row.created_at),
    })),
    consultations: ((consultations.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      name: String(row.name),
      email: String(row.email),
      companyName: row.company_name ? String(row.company_name) : undefined,
      jobRole: row.job_role ? String(row.job_role) : undefined,
      spendBand: row.spend_band ? String(row.spend_band) : undefined,
      message: String(row.message),
      consent: Boolean(row.consent),
      status: (String(row.status) as ConsultationRecord["status"]) || "new",
      createdAt: String(row.created_at),
    })),
    priceAlerts: ((priceAlerts.data ?? []) as Array<Record<string, unknown>>).map(mapPriceAlert),
    emailLogs: ((emailLogs.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      recipientMasked: String(row.recipient_masked),
      emailType: String(row.email_type) as EmailLogRecord["emailType"],
      status: String(row.status) as EmailLogRecord["status"],
      providerId: row.provider_id ? String(row.provider_id) : undefined,
      errorCode: row.error_code ? String(row.error_code) : undefined,
      createdAt: String(row.created_at),
    })),
    llmUsageLogs: ((llmUsageLogs.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      endpoint: String(row.endpoint) as LlmUsageLogRecord["endpoint"],
      provider: String(row.provider),
      modelId: String(row.model_id),
      promptTokens: Number(row.prompt_tokens ?? 0),
      completionTokens: Number(row.completion_tokens ?? 0),
      costMicros: Number(row.cost_micros ?? 0),
      status: String(row.status) as LlmUsageLogRecord["status"],
      errorCode: row.error_code ? String(row.error_code) : undefined,
      durationMs: Number(row.duration_ms ?? 0),
      createdAt: String(row.created_at),
    })),
    analyticsEvents: ((analyticsEvents.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      name: String(row.name),
      anonymousId: String(row.anonymous_id),
      path: String(row.path),
      properties: (row.properties as Record<string, string | number | boolean>) ?? {},
      createdAt: String(row.created_at),
    })),
    auditLogs: ((auditLogs.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      actor: String(row.actor),
      action: String(row.action),
      entityType: String(row.entity_type),
      entityId: row.entity_id ? String(row.entity_id) : undefined,
      detail: (row.detail as Record<string, unknown>) ?? {},
      createdAt: String(row.created_at),
    })),
    overrides,
    emailConfigured,
    aiConfigured,
  };
}

export { newId, nowIso, maskEmail };
