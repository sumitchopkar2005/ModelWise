/**
 * Shared domain types for ModelWise.
 * Money values in calculation results are integer micro-dollars (1 USD = 1,000,000 micros)
 * so the engine never relies on floating-point arithmetic for totals.
 */

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarization",
  "code",
  "rag",
  "agentic",
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = ["frontier", "good_enough", "cheapest"] as const;
export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const QUALITY_TIERS = ["frontier", "mid", "economy"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export const TASK_LABELS: Record<TaskType, string> = {
  chat: "Chat & conversation",
  classification: "Classification & extraction",
  summarization: "Summarization",
  code: "Code generation",
  rag: "RAG & question answering",
  agentic: "Agentic & multi-step",
};

export const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

export const TIER_LABELS: Record<QualityTier, string> = {
  frontier: "Frontier",
  mid: "Mid-tier",
  economy: "Economy",
};

export interface Provider {
  id: ProviderId;
  name: string;
  mark: string;
  color: string;
  homepage: string;
  pricingUrl: string;
  notes: string;
}

export interface ModelPricing {
  /** USD per 1M input tokens (standard on-demand). */
  inputPerMillion: number;
  /** USD per 1M output tokens (standard on-demand). */
  outputPerMillion: number;
  cacheReadPerMillion?: number;
  cacheWritePerMillion?: number;
  cacheStoragePerMillionPerHour?: number;
  batchInputPerMillion?: number;
  batchOutputPerMillion?: number;
}

export interface LongContextPricing {
  /** The higher price band applies when average input tokens exceed this value. */
  thresholdInputTokens: number;
  inputPerMillion: number;
  outputPerMillion: number;
  cacheReadPerMillion?: number;
  cacheWritePerMillion?: number;
  cacheStoragePerMillionPerHour?: number;
  batchInputPerMillion?: number;
  batchOutputPerMillion?: number;
}

export interface PromptCachingInfo {
  supported: boolean;
  /** Minimum prefix tokens required before a cache can be used. */
  minCacheTokens: number;
  /** True when the provider does not publish an exact minimum and the value is a planning assumption. */
  minimumIsAssumption: boolean;
  mode: "automatic" | "explicit" | "implicit" | "automatic-or-explicit" | "none";
  ttl: string;
  canStackWithBatch: boolean;
  notes: string;
}

export interface BatchInfo {
  supported: boolean;
  maxDelayHours: number;
  notes: string;
}

export interface Model {
  id: string;
  providerId: ProviderId;
  displayName: string;
  family: string;
  tierLabel: "flagship" | "mid" | "small";
  pricing: ModelPricing;
  longContext?: LongContextPricing;
  contextWindow: number;
  maxInputTokens?: number;
  maxOutputTokens: number;
  maxOutputNote?: string;
  supportedTasks: TaskType[];
  /** Task-specific quality tier. A model can be frontier at one task and mid at another. */
  taskTiers: Record<TaskType, QualityTier>;
  capabilities: string[];
  promptCaching: PromptCachingInfo;
  batch: BatchInfo;
  pricingSourceUrl: string;
  qualitySourceUrl: string;
  lastVerified: string;
  status: "active" | "deprecated" | "preview";
  currency: "USD";
  pricingVersion: string;
  committedUseEligible: boolean;
  notes?: string;
}

export interface ModelOverride {
  modelId: string;
  status?: Model["status"];
  pricing?: Partial<ModelPricing>;
  lastVerified?: string;
  updatedAt: string;
  updatedBy: string;
  reason?: string;
}

export interface WorkloadInput {
  id: string;
  name: string;
  providerId: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPct: number;
  batchEligiblePct: number;
}

/** Metadata attached to a workload extracted by the AI intake. Not persisted in public reports. */
export interface ExtractionMeta {
  suppliedFields: string[];
  inferredFields: string[];
  missingFields: string[];
  ambiguities: string[];
}

export interface ExtractedWorkload {
  workload: Partial<WorkloadInput> & { name: string };
  meta: ExtractionMeta;
}

export interface AlternativeModel {
  modelId: string;
  displayName: string;
  providerId: ProviderId;
  providerName: string;
  standardMonthlyMicros: number;
  currentBaselineMonthlyMicros: number;
  savingsMicros: number;
  qualityTier: QualityTier;
  tradeOffs: string[];
  reasoning: string;
  pricingSourceUrl: string;
  qualitySourceUrl: string;
  recommended: boolean;
}

export interface WorkloadResult {
  id: string;
  name: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  providerId: ProviderId;
  providerName: string;
  currentModelId: string;
  currentModelName: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  repeatedPrefixPct: number;
  batchEligiblePct: number;
  currentMonthlyMicros: number;
  selectedModelId: string;
  selectedModelName: string;
  selectedProviderName: string;
  finalMonthlyMicros: number;
  monthlySavingsMicros: number;
  savingsPercentBps: number;
  costPerRequestCurrentMicros: number;
  costPerRequestFinalMicros: number;
  // Incremental stage costs for this workload (each stage is <= the previous stage).
  afterModelReplacementMicros: number;
  afterRoutingMicros: number;
  afterCachingMicros: number;
  afterBatchMicros: number;
  finalAfterMeterlineMicros: number;
  modelReplacementSavingMicros: number;
  routingSavingMicros: number;
  cachingSavingMicros: number;
  batchSavingMicros: number;
  committedUseSavingMicros: number;
  alternatives: AlternativeModel[];
  alternativeNote: string;
  routing?: {
    applied: boolean;
    easySharePct: number;
    easyModelId: string | null;
    easyModelName: string | null;
    explanation: string;
  };
  cachingAssumptions: string[];
  limitations: string[];
  selectedModelTaskTier: QualityTier;
}

export interface OptimizationStage {
  key: "baseline" | "modelReplacement" | "routing" | "caching" | "batch" | "committedUse";
  label: string;
  costMicros: number;
  incrementalSavingMicros: number;
  description: string;
}

export interface ReportAssumption {
  title: string;
  detail: string;
}

export interface ReportPublic {
  id: string;
  createdAt: string;
  catalogVersion: string;
  pricingVerifiedAt: string;
  isSample?: boolean;
  workloads: WorkloadResult[];
  totals: {
    totalRequestsPerMonth: number;
    baselineMonthlyMicros: number;
    baselineAnnualMicros: number;
    afterModelReplacementMicros: number;
    afterRoutingMicros: number;
    afterCachingMicros: number;
    afterBatchMicros: number;
    optimizedMonthlyMicros: number;
    optimizedAnnualMicros: number;
    modelReplacementSavingsMicros: number;
    routingSavingsMicros: number;
    cachingSavingsMicros: number;
    batchSavingsMicros: number;
    committedUseSavingsMicros: number;
    savingsBeforeMeterlineMonthlyMicros: number;
    totalMonthlySavingsMicros: number;
    totalAnnualSavingsMicros: number;
    savingsPercentBps: number;
    costPerRequestBeforeMicros: number;
    costPerRequestAfterMicros: number;
  };
  stages: OptimizationStage[];
  assumptions: ReportAssumption[];
  limitations: string[];
  pricingSnapshot: Record<
    string,
    {
      displayName: string;
      providerId: ProviderId;
      pricing: ModelPricing;
      longContext?: LongContextPricing;
      pricingVersion: string;
      lastVerified: string;
      pricingSourceUrl: string;
    }
  >;
}

export interface LeadInput {
  email: string;
  companyName?: string;
  jobRole?: string;
  spendBand?: string;
  marketingConsent: boolean;
  reportId?: string;
  source?: string;
}

export interface LeadRecord extends LeadInput {
  id: string;
  createdAt: string;
  marketingConsent: boolean;
}

export const SPEND_BANDS = [
  "Prefer not to say",
  "Under $500 / month",
  "$500 – $2,000 / month",
  "$2,000 – $10,000 / month",
  "$10,000 – $50,000 / month",
  "Over $50,000 / month",
] as const;

export type SpendBand = (typeof SPEND_BANDS)[number];

export const JOB_ROLES = [
  "Developer",
  "Engineering manager",
  "CTO / VP Engineering",
  "Founder / CEO",
  "Product manager",
  "Data / AI lead",
  "Finance / procurement",
  "Other",
] as const;

export type JobRole = (typeof JOB_ROLES)[number];
