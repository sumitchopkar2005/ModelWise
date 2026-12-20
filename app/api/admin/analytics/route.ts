import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/security/admin-auth";
import { getAdminData } from "@/lib/db/repository";
import { currentBudgetSpend, DEFAULT_DAILY_BUDGET_MICROS } from "@/lib/security/budget";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const data = await getAdminData();
  const spend = await currentBudgetSpend();
  const rawCap = process.env.DAILY_LLM_BUDGET_MICROS ?? process.env.DAILY_LLM_BUDGET_USD;
  let cap = DEFAULT_DAILY_BUDGET_MICROS;
  if (rawCap) {
    if (rawCap.includes(".")) {
      const dollars = Number(rawCap);
      if (Number.isFinite(dollars) && dollars > 0) cap = Math.round(dollars * 1_000_000);
    } else {
      const micros = Number(rawCap);
      if (Number.isFinite(micros) && micros > 0) cap = Math.round(micros);
    }
  }
  return NextResponse.json({ ...data, budgetSpendMicros: spend, budgetCapMicros: cap });
}
