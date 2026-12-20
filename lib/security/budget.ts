import { getRedis } from "@/lib/security/rate-limit";

export const DEFAULT_DAILY_BUDGET_MICROS = 5_000_000; // $5.00

function dailyBudgetMicros(): number {
  const raw = process.env.DAILY_LLM_BUDGET_MICROS ?? process.env.DAILY_LLM_BUDGET_USD;
  if (!raw) return DEFAULT_DAILY_BUDGET_MICROS;
  if (raw.includes(".")) {
    const dollars = Number(raw);
    if (Number.isFinite(dollars) && dollars > 0) return Math.round(dollars * 1_000_000);
  }
  const micros = Number(raw);
  if (Number.isFinite(micros) && micros > 0) return Math.round(micros);
  return DEFAULT_DAILY_BUDGET_MICROS;
}

function budgetKey(date = new Date()): string {
  return `modelwise:budget:${date.toISOString().slice(0, 10)}`;
}

function secondsUntilUtcMidnight(now = new Date()): number {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return Math.max(60, Math.ceil((next.getTime() - now.getTime()) / 1000));
}

const memorySpend = new Map<string, number>();

export type ReservationResult = { ok: true; reservedMicros: number } | { ok: false; reason: string; currentMicros: number };

const RESERVE_SCRIPT = `
local current = tonumber(redis.call('GET', KEYS[1])) or 0
local amount = tonumber(ARGV[1])
local cap = tonumber(ARGV[2])
if current + amount > cap then
  return 0
end
redis.call('INCRBY', KEYS[1], amount)
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1
`;

export async function reserveBudget(reservedMicros: number): Promise<ReservationResult> {
  const cap = dailyBudgetMicros();
  const amount = Math.max(1, Math.ceil(reservedMicros));
  const redis = getRedis();
  if (!redis) {
    if (process.env.NODE_ENV === "production") {
      return { ok: false, reason: "budget_storage_unavailable", currentMicros: 0 };
    }
    const key = budgetKey();
    const current = memorySpend.get(key) ?? 0;
    if (current + amount > cap) {
      return { ok: false, reason: "daily_budget_exceeded", currentMicros: current };
    }
    memorySpend.set(key, current + amount);
    return { ok: true, reservedMicros: amount };
  }
  const key = budgetKey();
  const ttl = secondsUntilUtcMidnight();
  let result: unknown;
  try {
    result = await redis.eval(RESERVE_SCRIPT, [key], [amount, cap, ttl]);
  } catch {
    return { ok: false, reason: "budget_storage_error", currentMicros: 0 };
  }
  if (result !== 1) {
    const current = Number((await redis.get<number>(key)) ?? 0);
    return { ok: false, reason: "daily_budget_exceeded", currentMicros: current };
  }
  return { ok: true, reservedMicros: amount };
}

export async function reconcileBudget(reservedMicros: number, actualMicros: number): Promise<void> {
  const delta = Math.round(actualMicros) - Math.round(reservedMicros);
  if (delta === 0) return;
  const redis = getRedis();
  if (!redis) {
    if (process.env.NODE_ENV === "production") return;
    const key = budgetKey();
    const current = memorySpend.get(key) ?? 0;
    memorySpend.set(key, Math.max(0, current + delta));
    return;
  }
  const key = budgetKey();
  try {
    await redis.incrby(key, delta);
  } catch {
    // Conservative: leave reservation in place if reconciliation fails.
  }
}

export async function releaseBudget(reservedMicros: number): Promise<void> {
  await reconcileBudget(reservedMicros, 0);
}

export async function currentBudgetSpend(): Promise<number> {
  const redis = getRedis();
  if (!redis) {
    if (process.env.NODE_ENV === "production") return 0;
    return memorySpend.get(budgetKey()) ?? 0;
  }
  try {
    return Number((await redis.get<number>(budgetKey())) ?? 0);
  } catch {
    return 0;
  }
}
