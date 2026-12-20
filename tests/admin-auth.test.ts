import { describe, it, expect, beforeEach } from "vitest";
import { createAdminSession, isAdminRequest, COOKIE_NAME } from "@/lib/security/admin-auth";

describe("admin authorization", () => {
  beforeEach(() => {
    process.env.ADMIN_SESSION_SECRET = "test-secret-value";
  });

  it("rejects requests without an admin cookie", () => {
    const request = new Request("http://localhost/api/admin/analytics");
    expect(isAdminRequest(request)).toBe(false);
  });

  it("accepts a valid signed admin session cookie", () => {
    const token = createAdminSession();
    const request = new Request("http://localhost/api/admin/analytics", {
      headers: { cookie: `${COOKIE_NAME}=${token}` },
    });
    expect(isAdminRequest(request)).toBe(true);
  });

  it("rejects a tampered session cookie", () => {
    const token = createAdminSession();
    const request = new Request("http://localhost/api/admin/analytics", {
      headers: { cookie: `${COOKIE_NAME}=${token}x` },
    });
    expect(isAdminRequest(request)).toBe(false);
  });
});
