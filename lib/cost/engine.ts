import { MODELS, TIER_RANK, REQUIRED_TIER_RANK } from "@/lib/catalog";
import {
  QUALITY_LABELS,
  TASK_LABELS,
  TIER_LABELS,
  type AlternativeModel,
  type Model,
  type ModelPricing,
  type ProviderId,
  type QualityRequirement,
  type ReportAssumption,
  type ReportPublic,
  type TaskType,
  type WorkloadInput,
  type WorkloadResult,
} from "@/lib/types";
import { formatMicros, formatPercent, truncate } from "@/lib/utils";

/**
 * ModelWise deterministic cost engine.
 *
 * Arithmetic rules:
 *  - Prices are converted from USD per 1M tokens to integer micro-dollars per 1M tokens.
 *  - Intermediate token costs use exact BigInt rationals, so no floating-point rounding
 *    accumulates across optimization stages.
 *  - Each workload stage total is rounded once (half-up) to integer micro-dollars.
 *  - Each stage is clamped so an optimization can never increase cost.
 *  - Incremental savings are defined as (previous stage cost - next stage cost). They
 *    therefore telescope exactly: sum(incremental savings) = baseline - final.
 */

export const ENGINE_VERSION = "1.0.0";
export const CACHE_HIT_RATE_PCT = 85;
export const METERLINE_DISCOUNT_PCT = 20;
export const MAX_WORKLOADS = 12;
export const MAX_REQUESTS_PER_MONTH = 2_000_000;
export const MAX_INPUT_TOKENS = 500_000;
export const MAX_OUTPUT_TOKENS = 100_000;

/** Task-specific share of traffic assumed simple enough for an economy-tier model. */
export const ROUTING_EASY_SHARE_PCT: Record<TaskType, number> = {
  chat: 40,
  classification: 70,
  summarization: 50,
  code: 25,
  rag: 35,
  agentic: 15,
};

export const DEFAULT_ROUTING_SPLITS: Readonly<Record<TaskType, number>> = ROUTING_EASY_SHARE_PCT;

export interface EngineOptions {
  catalog?: Model[];
  cacheHitRatePct?: number;
  meterlineDiscountPct?: number;
  routingEasySharePct?: Partial<Record<TaskType, number>>;
}

export interface EngineResult extends Omit<ReportPublic, "id" | "createdAt" | "isSample"> {
  engineVersion: string;
}

export class EngineInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineInputError";
  }
}

// ---------------------------------------------------------------------------
// Exact rational arithmetic
// ---------------------------------------------------------------------------
interface Rat {
  n: bigint;
  d: bigint;
}

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

function rat(n: bigint | number, d: bigint | number = 1n): Rat {
  let num = BigInt(n);
  let den = BigInt(d);
  if (den === 0n) throw new EngineInputError("Division by zero in cost calculation.");
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den);
  return { n: num / g, d: den / g };
}

function addRat(a: Rat, b: Rat): Rat {
  return rat(a.n * b.d + b.n * a.d, a.d * b.d);
}

function subRat(a: Rat, b: Rat): Rat {
  return rat(a.n * b.d - b.n * a.d, a.d * b.d);
}

function mulRat(a: Rat, b: Rat): Rat {
  return rat(a.n * b.n, a.d * b.d);
}

/** Round a non-negative rational half-up to the nearest integer. */
function roundRatPositive(value: Rat): bigint {
  if (value.n < 0n) throw new EngineInputError("Negative cost produced by the engine.");
  return (value.n * 2n + value.d) / (2n * value.d);
}

/** Parse a USD-per-million-token price to integer micro-dollars per million tokens. */
export function priceToMicrosPerMillion(price: number): bigint {
  if (!Number.isFinite(price) || price < 0) throw new EngineInputError("Invalid model price.");
  const text = price.toString();
  if (text.includes("e") || text.includes("E")) {
    return BigInt(Math.round(price * 1_000_000));
  }
  const [whole = "0", fraction = ""] = text.split(".");
  const micros = `${fraction}000000`.slice(0, 6);
  return BigInt(whole) * 1_000_000n + BigInt(micros);
}

function minMicros(a: number, b: number): number {
  return a < b ? a : b;
}

// ---------------------------------------------------------------------------
// Pricing helpers
// ---------------------------------------------------------------------------
export function effectivePricing(model: Model, avgInputTokens: number): ModelPricing {
  if (model.longContext && avgInputTokens > model.longContext.thresholdInputTokens) {
    return {
      ...model.pricing,
      ...model.longContext,
    };
  }
  return model.pricing;
}

export function usesLongContextPrice(model: Model, avgInputTokens: number): boolean {
  return Boolean(model.longContext && avgInputTokens > model.longContext.thresholdInputTokens);
}

export function fitsContext(model: Model, workload: Pick<WorkloadInput, "avgInputTokens" | "avgOutputTokens">): boolean {
  const { avgInputTokens, avgOutputTokens } = workload;
  if (avgInputTokens > (model.maxInputTokens ?? model.contextWindow)) return false;
  if (avgOutputTokens > model.maxOutputTokens) return false;
  if (avgInputTokens + avgOutputTokens > model.contextWindow) return false;
  return true;
}

export function meetsQuality(model: Model, task: TaskType, requirement: QualityRequirement): boolean {
  if (!model.supportedTasks.includes(task)) return false;
  return TIER_RANK[model.taskTiers[task]] >= REQUIRED_TIER_RANK[requirement];
}

export function isEligible(model: Model, workload: WorkloadInput): boolean {
  return model.status === "active" && meetsQuality(model, workload.taskType, workload.qualityRequirement) && fitsContext(model, workload);
}

/** Cache eligibility shared by the engine and the report explanations. */
export function cacheEligibility(workload: WorkloadInput, model: Model, cacheHitRatePct = CACHE_HIT_RATE_PCT): {
  eligible: boolean;
  prefixTokens: number;
  hitTokensPerRequest: number;
  reason: string;
} {
  const info = model.promptCaching;
  const pricing = effectivePricing(model, workload.avgInputTokens);
  const prefixTokens = (workload.avgInputTokens * workload.repeatedPrefixPct) / 100;
  if (!info.supported || pricing.cacheReadPerMillion === undefined) {
    return { eligible: false, prefixTokens, hitTokensPerRequest: 0, reason: `${model.displayName} has no modeled cached-input price.` };
  }
  if (workload.repeatedPrefixPct <= 0) {
    return { eligible: false, prefixTokens, hitTokensPerRequest: 0, reason: "No repeated input prefix was configured." };
  }
  if (prefixTokens < info.minCacheTokens) {
    return {
      eligible: false,
      prefixTokens,
      hitTokensPerRequest: 0,
      reason: `Repeated prefix (${Math.floor(prefixTokens).toLocaleString("en-US")} tokens) is below the modeled ${info.minCacheTokens.toLocaleString("en-US")}-token minimum.`,
    };
  }
  return {
    eligible: true,
    prefixTokens,
    hitTokensPerRequest: (prefixTokens * cacheHitRatePct) / 100,
    reason: `${formatPercent(cacheHitRatePct)} of repeated prefix tokens are assumed to hit the cache.`,
  };
}

// ---------------------------------------------------------------------------
// Per-request cost
// ---------------------------------------------------------------------------
interface Segment {
  model: Model;
  /** Share of the workload's requests, in basis points (10,000 = 100%). */
  shareBps: number;
}

interface StageFlags {
  cache: boolean;
  batch: boolean;
}

interface CostContext {
  hitRatePct: number;
}

/**
 * Cost of cached input tokens for one request, in micro-dollars (rational).
 * Only called when caching is eligible for this model/workload.
 */
function cachedInputCost(
  workload: WorkloadInput,
  pricing: ModelPricing,
  inputRateMicrosPerMillion: bigint,
  hitRatePct: number,
): Rat {
  const prefix = rat(BigInt(workload.avgInputTokens) * BigInt(Math.round(workload.repeatedPrefixPct * 100)), 10_000n);
  const hit = mulRat(prefix, rat(hitRatePct, 100));
  const written = subRat(prefix, hit);
  const uncached = subRat(rat(workload.avgInputTokens), hit);
  const cacheRead = priceToMicrosPerMillion(pricing.cacheReadPerMillion ?? pricing.inputPerMillion);
  const cacheWrite = priceToMicrosPerMillion(pricing.cacheWritePerMillion ?? 0);
  const storage = priceToMicrosPerMillion(pricing.cacheStoragePerMillionPerHour ?? 0);
  const perMillion = rat(1, 1_000_000);

  const costUncached = mulRat(mulRat(uncached, rat(inputRateMicrosPerMillion)), perMillion);
  const costRead = mulRat(mulRat(hit, rat(cacheRead)), perMillion);
  const costWrite = mulRat(mulRat(written, rat(cacheWrite)), perMillion);
  // Explicit cache storage (Gemini 3.x) is approximated as one hour per cached hit token.
  const costStorage = mulRat(mulRat(hit, rat(storage)), perMillion);

  return addRat(addRat(costUncached, costRead), addRat(costWrite, costStorage));
}

/** Standard (non-cached) input-side cost for one request, used for batch scaling. */
function standardInputCost(inputTokens: number, inputRateMicrosPerMillion: bigint): Rat {
  return mulRat(rat(BigInt(inputTokens) * inputRateMicrosPerMillion), rat(1, 1_000_000));
}

function perRequestCost(
  workload: WorkloadInput,
  model: Model,
  pricing: ModelPricing,
  flags: StageFlags,
  ctx: CostContext,
): Rat {
  const perMillion = rat(1, 1_000_000);
  const inputRate = priceToMicrosPerMillion(pricing.inputPerMillion);
  const outputRate = priceToMicrosPerMillion(pricing.outputPerMillion);
  const outputCostStandard = mulRat(rat(BigInt(workload.avgOutputTokens) * outputRate), perMillion);

  const cachingInfo = flags.cache ? cacheEligibility(workload, model, ctx.hitRatePct) : { eligible: false };
  const batchSupported = Boolean(model.batch.supported && pricing.batchInputPerMillion !== undefined && pricing.batchOutputPerMillion !== undefined);

  if (!flags.batch || !batchSupported) {
    if (flags.cache && cachingInfo.eligible) {
      return addRat(cachedInputCost(workload, pricing, inputRate, ctx.hitRatePct), outputCostStandard);
    }
    return addRat(standardInputCost(workload.avgInputTokens, inputRate), outputCostStandard);
  }

  // Batch-priced request.
  const batchInputRate = priceToMicrosPerMillion(pricing.batchInputPerMillion ?? pricing.inputPerMillion);
  const batchOutputRate = priceToMicrosPerMillion(pricing.batchOutputPerMillion ?? pricing.outputPerMillion);
  const outputCostBatch = mulRat(rat(BigInt(workload.avgOutputTokens) * batchOutputRate), perMillion);

  // Groq (and any provider with canStackWithBatch=false): batch and cache discounts do not stack.
  const cacheAppliesToBatch = Boolean(flags.cache && cachingInfo.eligible && model.promptCaching.canStackWithBatch);
  if (!cacheAppliesToBatch) {
    return addRat(standardInputCost(workload.avgInputTokens, batchInputRate), outputCostBatch);
  }

  // Stackable: compute cache-adjusted input cost at standard rates, then apply the
  // provider's batch/input price ratio (50% for every stackable model in this catalog).
  const standardCacheInput = cachedInputCost(workload, pricing, inputRate, ctx.hitRatePct);
  const batchRatio = rat(batchInputRate, inputRate);
  return addRat(mulRat(standardCacheInput, batchRatio), outputCostBatch);
}

function stageCostRat(
  workload: WorkloadInput,
  segments: Segment[],
  flags: StageFlags,
  ctx: CostContext,
): Rat {
  const billingPeriods = 10_000n;
  const batchBps = flags.batch ? BigInt(Math.round(workload.batchEligiblePct * 100)) : 0n;

  let total = rat(0);
  for (const segment of segments) {
    const pricing = effectivePricing(segment.model, workload.avgInputTokens);
    const share = BigInt(segment.shareBps);
    const canBatch = flags.batch && segment.model.batch.supported && pricing.batchInputPerMillion !== undefined;
    const batchShare = canBatch ? batchBps : 0n;
    const syncShare = billingPeriods - batchShare;

    let segmentCost = rat(0);
    if (syncShare > 0n) {
      const perReq = perRequestCost(workload, segment.model, pricing, { cache: flags.cache, batch: false }, ctx);
      segmentCost = addRat(segmentCost, mulRat(perReq, rat(syncShare, billingPeriods)));
    }
    if (batchShare > 0n) {
      const perReq = perRequestCost(workload, segment.model, pricing, { cache: flags.cache, batch: true }, ctx);
      segmentCost = addRat(segmentCost, mulRat(perReq, rat(batchShare, billingPeriods)));
    }
    // segmentCost is per request; multiply by monthly requests and the segment's traffic share.
    const monthly = mulRat(segmentCost, rat(BigInt(workload.requestsPerMonth)));
    total = addRat(total, mulRat(monthly, rat(share, billingPeriods)));
  }
  return total;
}

function stageCostMicros(
  workload: WorkloadInput,
  segments: Segment[],
  flags: StageFlags,
  ctx: CostContext,
): number {
  const value = roundRatPositive(stageCostRat(workload, segments, flags, ctx));
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new EngineInputError("Calculated cost exceeds the safe numeric range.");
  return Number(value);
}

function standardCostMicros(workload: WorkloadInput, model: Model, ctx: CostContext): number {
  return stageCostMicros(workload, [{ model, shareBps: 10_000 }], { cache: false, batch: false }, ctx);
}

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------
function assertWorkload(workload: WorkloadInput, catalog: Model[]): Model {
  const fail = (message: string): never => {
    throw new EngineInputError(`${truncate(workload.name || "Workload", 60)}: ${message}`);
  };
  if (!workload.name || !workload.name.trim()) fail("name is required.");
  if (!Number.isInteger(workload.requestsPerMonth) || workload.requestsPerMonth < 1 || workload.requestsPerMonth > MAX_REQUESTS_PER_MONTH) {
    fail(`requests per month must be a whole number from 1 to ${MAX_REQUESTS_PER_MONTH.toLocaleString("en-US")}.`);
  }
  if (!Number.isInteger(workload.avgInputTokens) || workload.avgInputTokens < 1 || workload.avgInputTokens > MAX_INPUT_TOKENS) {
    fail(`average input tokens must be a whole number from 1 to ${MAX_INPUT_TOKENS.toLocaleString("en-US")}.`);
  }
  if (!Number.isInteger(workload.avgOutputTokens) || workload.avgOutputTokens < 1 || workload.avgOutputTokens > MAX_OUTPUT_TOKENS) {
    fail(`average output tokens must be a whole number from 1 to ${MAX_OUTPUT_TOKENS.toLocaleString("en-US")}.`);
  }
  for (const [label, value] of [
    ["repeated prefix percentage", workload.repeatedPrefixPct],
    ["batch-eligible percentage", workload.batchEligiblePct],
  ] as const) {
    if (!Number.isFinite(value) || value < 0 || value > 100) fail(`${label} must be between 0 and 100.`);
  }
  const model = catalog.find((entry) => entry.id === workload.modelId);
  if (!model) fail(`unknown model "${workload.modelId}".`);
  if (model && model.providerId !== workload.providerId) fail("provider does not match the selected model.");
  if (model && model.status !== "active") fail(`model ${model.displayName} is not active.`);
  const found = model as Model;
  if (!found.supportedTasks.includes(workload.taskType)) fail(`${found.displayName} does not support ${TASK_LABELS[workload.taskType]}.`);
  if (found.taskTiers[workload.taskType] === undefined) fail("task tier is missing.");
  if (TIER_RANK[found.taskTiers[workload.taskType]] < REQUIRED_TIER_RANK[workload.qualityRequirement]) {
    fail(
      `the current model is ${TIER_LABELS[found.taskTiers[workload.taskType]].toLowerCase()} for this task and does not satisfy "${QUALITY_LABELS[workload.qualityRequirement]}". Choose a compatible model or lower the requirement.`,
    );
  }
  if (!fitsContext(found, workload)) {
    fail(
      `average input + output tokens must fit the model's context and output limits (${found.contextWindow.toLocaleString("en-US")} context, ${found.maxOutputTokens.toLocaleString("en-US")} output).`,
    );
  }
  return found;
}

// ---------------------------------------------------------------------------
// Recommendation helpers
// ---------------------------------------------------------------------------
function compareByCostThenId(a: { cost: number; model: Model }, b: { cost: number; model: Model }): number {
  if (a.cost !== b.cost) return a.cost - b.cost;
  return a.model.id.localeCompare(b.model.id);
}

function buildReasoning(
  alt: Model,
  workload: WorkloadInput,
  savingsMicros: number,
  currentModel: Model,
): string {
  const tier = alt.taskTiers[workload.taskType];
  const currentTier = currentModel.taskTiers[workload.taskType];
  const qualityClause =
    TIER_RANK[tier] > TIER_RANK[currentTier]
      ? `Its ${TIER_LABELS[tier].toLowerCase()} tier is higher than the current model's ${TIER_LABELS[currentTier].toLowerCase()} tier for this task.`
      : TIER_RANK[tier] === TIER_RANK[currentTier]
        ? `It matches the current model's ${TIER_LABELS[tier].toLowerCase()} tier for this task.`
        : `It steps down to ${TIER_LABELS[tier].toLowerCase()} for this task; validate it against real examples.`;
  return `${alt.displayName} meets "${QUALITY_LABELS[workload.qualityRequirement]}" for ${TASK_LABELS[workload.taskType].toLowerCase()} at ${TIER_LABELS[tier].toLowerCase()} quality. At standard list prices it costs about ${formatMicros(savingsMicros)} less per month. ${qualityClause}`;
}

function buildTradeOffs(alt: Model, current: Model, workload: WorkloadInput): string[] {
  const out: string[] = [];
  const altTier = alt.taskTiers[workload.taskType];
  const currentTier = current.taskTiers[workload.taskType];
  if (TIER_RANK[altTier] < TIER_RANK[currentTier]) {
    out.push(`Quality tier drops from ${TIER_LABELS[currentTier].toLowerCase()} to ${TIER_LABELS[altTier].toLowerCase()} for this task. Validate on representative samples before switching.`);
  }
  if (alt.contextWindow < current.contextWindow) {
    out.push(`Smaller context window: ${alt.contextWindow.toLocaleString("en-US")} versus ${current.contextWindow.toLocaleString("en-US")} tokens.`);
  } else if (alt.contextWindow > current.contextWindow) {
    out.push(`Larger context window: ${alt.contextWindow.toLocaleString("en-US")} versus ${current.contextWindow.toLocaleString("en-US")} tokens.`);
  }
  if (alt.maxOutputTokens < current.maxOutputTokens) {
    out.push(`Lower output cap: ${alt.maxOutputTokens.toLocaleString("en-US")} versus ${current.maxOutputTokens.toLocaleString("en-US")} tokens per response.`);
  }
  if (current.promptCaching.supported && !alt.promptCaching.supported) {
    out.push("No modeled prompt-caching discount; repeated-prefix savings may be lower than with the current model.");
  } else if (!current.promptCaching.supported && alt.promptCaching.supported) {
    out.push("Adds prompt-caching eligibility that the current model does not have.");
  }
  if (current.batch.supported && !alt.batch.supported) {
    out.push("No published batch API; requests that can wait cannot receive a batch discount.");
  } else if (!current.batch.supported && alt.batch.supported) {
    out.push("Adds a 50% batch option for work that can wait.");
  }
  if (alt.providerId !== current.providerId) {
    out.push(`Requires a new provider integration: ${alt.providerId === "groq" ? "Groq" : alt.providerId === "openai" ? "OpenAI" : alt.providerId === "anthropic" ? "Anthropic" : alt.providerId === "google" ? "Google Gemini" : alt.providerId === "mistral" ? "Mistral AI" : "DeepSeek"}.`);
  }
  if (alt.longContext) {
    out.push(`A higher price band applies above ${alt.longContext.thresholdInputTokens.toLocaleString("en-US")} average input tokens.`);
  }
  if (out.length === 0) {
    out.push("Same provider family and quality tier; the main trade-off is model behavior on edge cases, which list prices do not capture.");
  }
  return out;
}

// ---------------------------------------------------------------------------
// Public engine entry point
// ---------------------------------------------------------------------------
export function analyzeWorkloads(workloads: WorkloadInput[], options: EngineOptions = {}): EngineResult {
  if (!Array.isArray(workloads) || workloads.length === 0) throw new EngineInputError("Add at least one workload.");
  if (workloads.length > MAX_WORKLOADS) throw new EngineInputError(`A maximum of ${MAX_WORKLOADS} workloads is supported per analysis.`);

  const catalog = options.catalog ?? MODELS;
  const cacheHitRatePct = options.cacheHitRatePct ?? CACHE_HIT_RATE_PCT;
  const meterlineDiscountPct = options.meterlineDiscountPct ?? METERLINE_DISCOUNT_PCT;
  if (!Number.isFinite(cacheHitRatePct) || cacheHitRatePct < 0 || cacheHitRatePct > 100) throw new EngineInputError("Cache hit rate must be between 0 and 100.");
  if (!Number.isFinite(meterlineDiscountPct) || meterlineDiscountPct < 0 || meterlineDiscountPct > 100) throw new EngineInputError("Meterline discount must be between 0 and 100.");
  const routingSplits: Record<TaskType, number> = { ...DEFAULT_ROUTING_SPLITS, ...(options.routingEasySharePct ?? {}) };
  for (const task of Object.keys(routingSplits) as TaskType[]) {
    const value = routingSplits[task];
    if (!Number.isFinite(value) || value < 0 || value > 100) throw new EngineInputError("Routing split must be between 0 and 100.");
  }
  const ctx: CostContext = { hitRatePct: cacheHitRatePct };

  const results: WorkloadResult[] = [];
  const snapshotIds = new Set<string>();

  for (const workload of workloads) {
    const currentModel = assertWorkload(workload, catalog);
    snapshotIds.add(currentModel.id);

    const baseline = standardCostMicros(workload, currentModel, ctx);
    if (baseline < 0 || !Number.isSafeInteger(baseline)) throw new EngineInputError("Baseline cost is outside the supported numeric range.");

    // 1. Eligible alternatives, ranked by standard list cost.
    const ranked = catalog
      .filter((model) => isEligible(model, workload))
      .map((model) => ({ model, cost: standardCostMicros(workload, model, ctx) }))
      .sort(compareByCostThenId);

    const currentRanked = ranked.find((entry) => entry.model.id === currentModel.id) ?? { model: currentModel, cost: baseline };
    const selected = ranked[0] ?? currentRanked;
    const selectedModel = selected.model;
    snapshotIds.add(selectedModel.id);

    // 2. Model replacement: all traffic runs on the cheapest eligible model.
    const afterModelReplacement = minMicros(baseline, selected.cost);
    const modelSegments: Segment[] = [{ model: selectedModel, shareBps: 10_000 }];

    // 3. Routing: only for "Good enough is fine". The complex share stays on the selected
    //    eligible model; the task-specific easy share moves to the cheapest economy-tier
    //    model that fits the context. "Must stay frontier" never routes below frontier.
    let routingSegments: Segment[] = modelSegments;
    let routingApplied = false;
    let easyModel: Model | undefined;
    let easySharePct = 0;
    let routingExplanation = "Routing is not applied: it is modeled only for \"Good enough is fine\" workloads.";
    if (workload.qualityRequirement === "good_enough" && routingSplits[workload.taskType] > 0) {
      const economyCandidates = ranked.filter(
        (entry) => entry.model.taskTiers[workload.taskType] === "economy" && entry.cost < selected.cost,
      );
      easyModel = economyCandidates[0]?.model;
      easySharePct = routingSplits[workload.taskType];
      if (easyModel && easySharePct > 0) {
        const easyBps = Math.round(easySharePct * 100);
        routingSegments = [
          { model: selectedModel, shareBps: 10_000 - easyBps },
          { model: easyModel, shareBps: easyBps },
        ];
        routingApplied = true;
        snapshotIds.add(easyModel.id);
        routingExplanation = `Assumes ${formatPercent(easySharePct)} of requests are simple enough for ${easyModel.displayName} (${TIER_LABELS.economy.toLowerCase()} tier). The remaining ${formatPercent(100 - easySharePct)} stay on ${selectedModel.displayName}.`;
      } else {
        routingExplanation = "Routing is not applied because no cheaper economy-tier model fits this task and context, or the task split is zero.";
      }
    }
    const afterRouting = minMicros(afterModelReplacement, stageCostMicros(workload, routingSegments, { cache: false, batch: false }, ctx));

    // 4. Prompt caching is recalculated for the selected routing configuration.
    const afterCaching = minMicros(afterRouting, stageCostMicros(workload, routingSegments, { cache: true, batch: false }, ctx));

    // 5. Batch pricing for the batch-eligible share, respecting stacking rules.
    const afterBatch = minMicros(afterCaching, stageCostMicros(workload, routingSegments, { cache: true, batch: true }, ctx));

    // 6. Assumed Meterline discount on all remaining modeled token spend.
    const finalCost = roundRatPositive(mulRat(rat(afterBatch), rat(100 - meterlineDiscountPct, 100)));
    const finalMicros = Number(finalCost);

    const alternatives: AlternativeModel[] = ranked
      .filter((entry) => entry.model.id !== currentModel.id && entry.cost < baseline)
      .slice(0, 3)
      .map((entry) => {
        snapshotIds.add(entry.model.id);
        return {
          modelId: entry.model.id,
          displayName: entry.model.displayName,
          providerId: entry.model.providerId,
          providerName: rankedProviderName(entry.model.providerId, catalog),
          standardMonthlyMicros: entry.cost,
          currentBaselineMonthlyMicros: baseline,
          savingsMicros: baseline - entry.cost,
          qualityTier: entry.model.taskTiers[workload.taskType],
          tradeOffs: buildTradeOffs(entry.model, currentModel, workload),
          reasoning: buildReasoning(entry.model, workload, baseline - entry.cost, currentModel),
          pricingSourceUrl: entry.model.pricingSourceUrl,
          qualitySourceUrl: entry.model.qualitySourceUrl,
          recommended: entry.model.id === selectedModel.id,
        };
      });
    const cheaperCount = ranked.filter((entry) => entry.model.id !== currentModel.id && entry.cost < baseline).length;
    const alternativeNote =
      cheaperCount === 0
        ? "No cheaper eligible model meets this workload's task, quality, context, and output requirements in the verified catalog."
        : cheaperCount < 3
          ? `Only ${cheaperCount} cheaper eligible model${cheaperCount === 1 ? "" : "s"} found; fewer than three suitable cheaper alternatives exist.`
          : `Top 3 of ${cheaperCount} cheaper eligible models, ranked by standard monthly list cost.`;

    const cachingInfo = cacheEligibility(workload, selectedModel, cacheHitRatePct);
    const cachingAssumptions: string[] = [];
    if (cachingInfo.eligible) {
      cachingAssumptions.push(
        `Caching is modeled on ${selectedModel.displayName}: repeated prefix is ${formatPercent(workload.repeatedPrefixPct)} of input, and ${formatPercent(cacheHitRatePct)} of that prefix is assumed to hit the cache.`,
        `Cache metrics use ${selectedModel.promptCaching.notes}`,
      );
      if (selectedModel.promptCaching.minimumIsAssumption) {
        cachingAssumptions.push(`The ${selectedModel.promptCaching.minCacheTokens.toLocaleString("en-US")}-token minimum is a conservative planning assumption; the provider publishes a range or does not state an exact value on the pricing page.`);
      }
      if (!selectedModel.promptCaching.canStackWithBatch && workload.batchEligiblePct > 0) {
        cachingAssumptions.push("Batch-eligible requests receive batch pricing without the cache discount, because this provider does not stack the two discounts.");
      }
    } else {
      cachingAssumptions.push(`No cache saving is applied on ${selectedModel.displayName}: ${cachingInfo.reason}`);
    }

    const limitations: string[] = [];
    if (afterModelReplacement === baseline) {
      limitations.push("The current model is already the cheapest eligible option at standard list prices.");
    }
    if (routingApplied && easyModel) {
      limitations.push(`Routing depends on reliably separating the ${formatPercent(easySharePct)} easy share from complex requests. Misclassified requests may reduce quality.`);
      limitations.push(`Assumed easy-share splits are fixed planning values by task (chat 40%, classification 70%, summarization 50%, code 25%, RAG 35%, agentic 15%) and are not measured from your traffic.`);
    } else if (workload.qualityRequirement === "frontier") {
      limitations.push("Routing to lower tiers is disabled because this workload must stay on frontier-quality models.");
    }
    if (workload.batchEligiblePct > 0) {
      if (selectedModel.batch.supported) {
        limitations.push(`Batch saving assumes ${formatPercent(workload.batchEligiblePct)} of requests can wait for asynchronous results. ${selectedModel.batch.notes}`);
      } else {
        limitations.push(`${selectedModel.displayName} has no published batch API, so batch-eligible requests stay on standard pricing.`);
      }
    }
    if (selectedModel.maxOutputNote) limitations.push(selectedModel.maxOutputNote);
    if (usesLongContextPrice(selectedModel, workload.avgInputTokens)) {
      limitations.push(`Average input tokens (${workload.avgInputTokens.toLocaleString("en-US")}) exceed the ${selectedModel.longContext?.thresholdInputTokens.toLocaleString("en-US")}-token threshold, so the higher long-context price band is applied.`);
    }
    if (selectedModel.notes) limitations.push(selectedModel.notes);
    if (finalMicros === 0) limitations.push("Modeled savings are zero: this workload is already cost-efficient under the configured requirements.");

    results.push({
      id: workload.id,
      name: workload.name,
      taskType: workload.taskType,
      qualityRequirement: workload.qualityRequirement,
      providerId: workload.providerId,
      providerName: rankedProviderName(workload.providerId, catalog),
      currentModelId: currentModel.id,
      currentModelName: currentModel.displayName,
      requestsPerMonth: workload.requestsPerMonth,
      avgInputTokens: workload.avgInputTokens,
      avgOutputTokens: workload.avgOutputTokens,
      repeatedPrefixPct: workload.repeatedPrefixPct,
      batchEligiblePct: workload.batchEligiblePct,
      currentMonthlyMicros: baseline,
      selectedModelId: selectedModel.id,
      selectedModelName: selectedModel.displayName,
      selectedProviderName: rankedProviderName(selectedModel.providerId, catalog),
      selectedModelTaskTier: selectedModel.taskTiers[workload.taskType],
      finalMonthlyMicros: finalMicros,
      monthlySavingsMicros: baseline - finalMicros,
      savingsPercentBps: baseline > 0 ? Number((BigInt(baseline - finalMicros) * 10_000n * 2n + BigInt(baseline)) / (2n * BigInt(baseline))) : 0,
      costPerRequestCurrentMicros: Number((BigInt(baseline) * 2n + BigInt(workload.requestsPerMonth)) / (2n * BigInt(workload.requestsPerMonth))),
      costPerRequestFinalMicros: Number((BigInt(finalMicros) * 2n + BigInt(workload.requestsPerMonth)) / (2n * BigInt(workload.requestsPerMonth))),
      afterModelReplacementMicros: afterModelReplacement,
      afterRoutingMicros: afterRouting,
      afterCachingMicros: afterCaching,
      afterBatchMicros: afterBatch,
      finalAfterMeterlineMicros: finalMicros,
      modelReplacementSavingMicros: baseline - afterModelReplacement,
      routingSavingMicros: afterModelReplacement - afterRouting,
      cachingSavingMicros: afterRouting - afterCaching,
      batchSavingMicros: afterCaching - afterBatch,
      committedUseSavingMicros: afterBatch - finalMicros,
      alternatives,
      alternativeNote,
      routing: {
        applied: routingApplied,
        easySharePct,
        easyModelId: easyModel?.id ?? null,
        easyModelName: easyModel?.displayName ?? null,
        explanation: routingExplanation,
      },
      cachingAssumptions,
      limitations,
    });
  }

  // Aggregate per-workload rounded stage costs. This keeps totals exactly equal to the
  // sum of workload rows and preserves the telescoping savings identity.
  const totals = {
    totalRequestsPerMonth: 0,
    baselineMonthlyMicros: 0,
    baselineAnnualMicros: 0,
    afterModelReplacementMicros: 0,
    afterRoutingMicros: 0,
    afterCachingMicros: 0,
    afterBatchMicros: 0,
    optimizedMonthlyMicros: 0,
    optimizedAnnualMicros: 0,
    modelReplacementSavingsMicros: 0,
    routingSavingsMicros: 0,
    cachingSavingsMicros: 0,
    batchSavingsMicros: 0,
    committedUseSavingsMicros: 0,
    savingsBeforeMeterlineMonthlyMicros: 0,
    totalMonthlySavingsMicros: 0,
    totalAnnualSavingsMicros: 0,
    savingsPercentBps: 0,
    costPerRequestBeforeMicros: 0,
    costPerRequestAfterMicros: 0,
  };

  for (const result of results) {
    totals.totalRequestsPerMonth += result.requestsPerMonth;
    totals.baselineMonthlyMicros += result.currentMonthlyMicros;
    totals.afterModelReplacementMicros += result.afterModelReplacementMicros;
    totals.afterRoutingMicros += result.afterRoutingMicros;
    totals.afterCachingMicros += result.afterCachingMicros;
    totals.afterBatchMicros += result.afterBatchMicros;
    totals.optimizedMonthlyMicros += result.finalMonthlyMicros;
    totals.modelReplacementSavingsMicros += result.modelReplacementSavingMicros;
    totals.routingSavingsMicros += result.routingSavingMicros;
    totals.cachingSavingsMicros += result.cachingSavingMicros;
    totals.batchSavingsMicros += result.batchSavingMicros;
    totals.committedUseSavingsMicros += result.committedUseSavingMicros;
    totals.totalMonthlySavingsMicros += result.monthlySavingsMicros;
  }
  totals.baselineAnnualMicros = totals.baselineMonthlyMicros * 12;
  totals.optimizedAnnualMicros = totals.optimizedMonthlyMicros * 12;
  totals.totalAnnualSavingsMicros = totals.baselineAnnualMicros - totals.optimizedAnnualMicros;
  totals.savingsBeforeMeterlineMonthlyMicros = totals.totalMonthlySavingsMicros - totals.committedUseSavingsMicros;
  totals.savingsPercentBps =
    totals.baselineMonthlyMicros > 0
      ? Number((BigInt(totals.totalMonthlySavingsMicros) * 10_000n * 2n + BigInt(totals.baselineMonthlyMicros)) / (2n * BigInt(totals.baselineMonthlyMicros)))
      : 0;
  totals.costPerRequestBeforeMicros =
    totals.totalRequestsPerMonth > 0
      ? Number((BigInt(totals.baselineMonthlyMicros) * 2n + BigInt(totals.totalRequestsPerMonth)) / (2n * BigInt(totals.totalRequestsPerMonth)))
      : 0;
  totals.costPerRequestAfterMicros =
    totals.totalRequestsPerMonth > 0
      ? Number((BigInt(totals.optimizedMonthlyMicros) * 2n + BigInt(totals.totalRequestsPerMonth)) / (2n * BigInt(totals.totalRequestsPerMonth)))
      : 0;

  for (const value of [
    totals.baselineAnnualMicros,
    totals.optimizedAnnualMicros,
    totals.totalAnnualSavingsMicros,
    totals.baselineMonthlyMicros,
    totals.optimizedMonthlyMicros,
  ]) {
    if (!Number.isSafeInteger(value)) throw new EngineInputError("Calculated totals exceed the safe numeric range. Reduce request volumes or token counts.");
  }
  if (
    totals.optimizedMonthlyMicros < 0 ||
    totals.totalMonthlySavingsMicros > totals.baselineMonthlyMicros ||
    totals.totalMonthlySavingsMicros !== totals.baselineMonthlyMicros - totals.optimizedMonthlyMicros ||
    totals.afterBatchMicros < totals.optimizedMonthlyMicros
  ) {
    throw new EngineInputError("Internal consistency check failed: optimization totals are inconsistent.");
  }

  const stageSavingSum =
    totals.modelReplacementSavingsMicros +
    totals.routingSavingsMicros +
    totals.cachingSavingsMicros +
    totals.batchSavingsMicros +
    totals.committedUseSavingsMicros;
  if (stageSavingSum !== totals.totalMonthlySavingsMicros) {
    throw new EngineInputError("Internal consistency check failed: incremental savings do not add up.");
  }

  const stages = [
    {
      key: "baseline" as const,
      label: "Current spend",
      costMicros: totals.baselineMonthlyMicros,
      incrementalSavingMicros: 0,
      description: "Current models at standard on-demand list prices, with no caching or batch discounts.",
    },
    {
      key: "modelReplacement" as const,
      label: "Model replacement",
      costMicros: totals.afterModelReplacementMicros,
      incrementalSavingMicros: totals.modelReplacementSavingsMicros,
      description: "Cheapest eligible model for each workload after task quality, context, output, and capability checks.",
    },
    {
      key: "routing" as const,
      label: "Intelligent routing",
      costMicros: totals.afterRoutingMicros,
      incrementalSavingMicros: totals.routingSavingsMicros,
      description: "Task-specific easy traffic moves to the cheapest economy-tier model for \"Good enough is fine\" workloads.",
    },
    {
      key: "caching" as const,
      label: "Prompt caching",
      costMicros: totals.afterCachingMicros,
      incrementalSavingMicros: totals.cachingSavingsMicros,
      description: "Repeated-prefix tokens are re-priced with provider cache read/write rates and an 85% hit-rate assumption.",
    },
    {
      key: "batch" as const,
      label: "Batch processing",
      costMicros: totals.afterBatchMicros,
      incrementalSavingMicros: totals.batchSavingsMicros,
      description: "Batch-eligible traffic is re-priced with provider batch rates; non-stacking cache rules are respected.",
    },
    {
      key: "committedUse" as const,
      label: "Meterline committed use (assumed)",
      costMicros: totals.optimizedMonthlyMicros,
      incrementalSavingMicros: totals.committedUseSavingsMicros,
      description: "Hypothetical 20% discount on remaining modeled list-price token spend. Not a verified commercial offer.",
    },
  ];

  const assumptions: ReportAssumption[] = [
    {
      title: "Pricing basis",
      detail: `USD list prices per million tokens, verified ${catalog.find((m) => m.id === currentModelIdOf(results[0]))?.lastVerified ?? "2026-12-16"} from official provider pricing pages. Peak DeepSeek prices and the current Gemini 3.8 Flash promotional price are used.`,
    },
    {
      title: "Cache hit rate",
      detail: "85% of repeated prefix tokens are assumed to hit the cache once the prefix reaches the modeled minimum. Cache writes occur on the remaining share; unbilled cache storage is excluded except for Gemini 3.x explicit caching, which is modeled as one hour of storage per cached hit token.",
    },
    {
      title: "Batch eligibility",
      detail: "Only the percentage of requests you mark as able to wait up to 24 hours receives batch pricing. Actual queue times can be longer; Groq's Batch API allows up to 7 days. Batch and cache discounts are not stacked where the provider forbids it (Groq).",
    },
    {
      title: "Routing split",
      detail: "Routing uses fixed, explicit task-specific easy-share assumptions: chat 40%, classification 70%, summarization 50%, code 25%, RAG 35%, agentic 15%. It applies only to \"Good enough is fine\" workloads: the easy share uses the cheapest economy model and the rest stays on the selected eligible model. It is an estimate, not a guarantee.",
    },
    {
      title: "Meterline discount",
      detail: "The 20% committed-use discount is a hypothetical commercial assumption from the assignment. It is applied to all remaining modeled token spend after batch processing. It assumes 100% eligibility and excludes taxes, negotiated rates, peak overage, and non-token fees. It is reported separately from optimization savings.",
    },
    {
      title: "Not modeled",
      detail: "Thinking-token variability beyond your output estimate, retries, failed calls, tool-use fees, web search, audio/image tokens, cache storage for other providers, free tiers, negotiated discounts, and regional price uplifts are excluded. Quality changes and latency are not measured by the cost engine.",
    },
  ];

  const limitations = [
    "Savings are estimates from list-price rules, not quotes. Validate model quality, latency, and provider limits on representative traffic before switching.",
    "Meterline's 20% committed-use discount is a hypothetical assumption, not a verified commercial offer.",
    "Pricing changes over time. Reports keep a pricing snapshot and catalog version so historical calculations remain reproducible.",
  ];

  const pricingSnapshot: ReportPublic["pricingSnapshot"] = {};
  for (const id of Array.from(snapshotIds).sort()) {
    const model = catalog.find((entry) => entry.id === id);
    if (!model) continue;
    pricingSnapshot[id] = {
      displayName: model.displayName,
      providerId: model.providerId,
      pricing: { ...model.pricing },
      ...(model.longContext ? { longContext: { ...model.longContext } } : {}),
      pricingVersion: model.pricingVersion,
      lastVerified: model.lastVerified,
      pricingSourceUrl: model.pricingSourceUrl,
    };
  }

  return {
    engineVersion: ENGINE_VERSION,
    catalogVersion: catalog.find((m) => m.id === currentModelIdOf(results[0]))?.pricingVersion ?? "2026.12.16",
    pricingVerifiedAt: catalog.find((m) => m.id === currentModelIdOf(results[0]))?.lastVerified ?? "2026-12-16",
    workloads: results,
    totals,
    stages,
    assumptions,
    limitations,
    pricingSnapshot,
  };

  function currentModelIdOf(result: WorkloadResult | undefined): string {
    return result?.currentModelId ?? "";
  }
}

function rankedProviderName(providerId: ProviderId, _catalog: Model[]): string {
  const names: Record<ProviderId, string> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    google: "Google Gemini",
    mistral: "Mistral AI",
    deepseek: "DeepSeek",
    groq: "Groq",
  };
  return names[providerId];
}
