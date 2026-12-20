import { NextResponse } from "next/server";
import { getProviders } from "@/lib/catalog";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ providers: getProviders() });
}
