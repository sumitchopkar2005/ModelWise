import { NextRequest, NextResponse } from "next/server";
import { adminLoginSchema, formatZodIssues } from "@/lib/validation/schemas";
import { adminPassword, createAdminSession, COOKIE_NAME } from "@/lib/security/admin-auth";
import { rateLimit, clientIp } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const ip = clientIp(request.headers);
  const limit = await rateLimit(`admin-login:${ip}`, 5, 60);
  if (!limit.success) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request.", issues: formatZodIssues(parsed.error) }, { status: 400 });
  }

  const expected = adminPassword();
  if (!expected || parsed.data.password !== expected) {
    return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(COOKIE_NAME, createAdminSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return response;
}
