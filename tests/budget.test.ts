import { describe, it, expect, beforeEach } from "vitest";
import { reserveBudget, reconcileBudget, releaseBudget } from "@/lib/security/budget";

describe("budget guard", () => {
  beforeEach(() => {
    process.env.DAILY_LLM_BUDGET_MICROS = "1000";
    delete process.env.UPSTASH_REDIS_REST_URL;
  });

  it("rejects calls that exceed the daily cap", async () => {
    const first = await reserveBudget(600);
    expect(first.ok).toBe(true);
    const second = await reserveBudget(600);
    expect(second.ok).toBe(false);
    if (first.ok) await releaseBudget(first.reservedMicros);
  });

  it("reconciles actual usage", async () => {
    const reservation = await reserveBudget(500);
    expect(reservation.ok).toBe(true);
    if (reservation.ok) {
      await reconcileBudget(reservation.reservedMicros, 200);
    }
  });
});
