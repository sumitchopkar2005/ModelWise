import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

async function freshBudget() {
  vi.resetModules();
  return import("@/lib/security/budget");
}

describe("budget guard expanded", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows only the number of concurrent reservations that fit the cap", async () => {
    process.env.DAILY_LLM_BUDGET_MICROS = "1000";
    const { reserveBudget } = await freshBudget();
    const results = await Promise.all(Array.from({ length: 10 }, () => reserveBudget(200)));
    expect(results.filter((result) => result.ok)).toHaveLength(5);
    expect(results.filter((result) => !result.ok)).toHaveLength(5);
  });

  it("reports daily_budget_exceeded when the cap is exhausted", async () => {
    process.env.DAILY_LLM_BUDGET_MICROS = "100";
    const { reserveBudget } = await freshBudget();
    expect((await reserveBudget(100)).ok).toBe(true);
    const rejected = await reserveBudget(1);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.reason).toBe("daily_budget_exceeded");
  });

  it("fails closed in production when budget storage is unavailable", async () => {
    vi.stubEnv("NODE_ENV", "production");
    process.env.DAILY_LLM_BUDGET_MICROS = "1000";
    const { reserveBudget } = await freshBudget();
    const result = await reserveBudget(100);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("budget_storage_unavailable");
  });
});
