import type { LeadRecord, ModelOverride, ReportPublic, WorkloadInput } from "@/lib/types";

export interface StoredReport {
  id: string;
  createdAt: string;
  report: ReportPublic;
  inputWorkloads: WorkloadInput[];
  isSample?: boolean;
}

export interface ConsultationRecord {
  id: string;
  reportId?: string;
  name: string;
  email: string;
  companyName?: string;
  jobRole?: string;
  spendBand?: string;
  message: string;
  consent: boolean;
  status: "new" | "contacted" | "closed";
  createdAt: string;
}

export interface PriceAlertRecord {
  id: string;
  email: string;
  reportId?: string;
  unsubscribeToken: string;
  active: boolean;
  createdAt: string;
  lastNotifiedAt?: string;
  lastSavingsMicros?: number;
}

export interface EmailLogRecord {
  id: string;
  reportId?: string;
  recipientMasked: string;
  emailType: "report" | "consultation" | "price_alert" | "test";
  status: "sent" | "failed" | "skipped";
  providerId?: string;
  errorCode?: string;
  createdAt: string;
}

export interface LlmUsageLogRecord {
  id: string;
  endpoint: "intake" | "spot-check";
  provider: string;
  modelId: string;
  promptTokens: number;
  completionTokens: number;
  costMicros: number;
  status: "success" | "failure" | "rejected_budget" | "rejected_rate_limit" | "rejected_validation";
  errorCode?: string;
  durationMs: number;
  createdAt: string;
}

export interface AnalyticsEventRecord {
  id: string;
  name: string;
  anonymousId: string;
  path: string;
  properties?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId?: string;
  detail?: Record<string, unknown>;
  createdAt: string;
}

/** Admin-only snapshot of recent operational records. */
export interface AdminData {
  reports: StoredReport[];
  leads: LeadRecord[];
  consultations: ConsultationRecord[];
  priceAlerts: PriceAlertRecord[];
  emailLogs: EmailLogRecord[];
  llmUsageLogs: LlmUsageLogRecord[];
  analyticsEvents: AnalyticsEventRecord[];
  auditLogs: AuditLogRecord[];
  overrides: ModelOverride[];
  emailConfigured: boolean;
  aiConfigured: boolean;
  budgetSpendMicros?: number;
  budgetCapMicros?: number;
}
