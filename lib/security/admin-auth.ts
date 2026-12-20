import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "mw_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

function secret(): string {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || process.env.ADMIN_API_KEY || "dev-only-insecure-secret";
}

export function adminPassword(): string | null {
  return process.env.ADMIN_PASSWORD || process.env.ADMIN_API_KEY || null;
}

export function createAdminSession(): string {
  const expires = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `admin:${expires}`;
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyAdminSession(value: string | undefined | null): boolean {
  if (!value) return false;
  const lastDot = value.lastIndexOf(".");
  if (lastDot < 0) return false;
  const payload = value.slice(0, lastDot);
  const signature = value.slice(lastDot + 1);
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  try {
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false;
  } catch {
    return false;
  }
  const expires = Number(payload.split(":")[1]);
  if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) return false;
  return payload.startsWith("admin:");
}

export function isAdminRequest(request: Request): boolean {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  return verifyAdminSession(match ? decodeURIComponent(match[1]!) : null);
}

export { COOKIE_NAME };
