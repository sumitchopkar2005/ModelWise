import { NextRequest, NextResponse } from "next/server";
import { modelPatchSchema, formatZodIssues } from "@/lib/validation/schemas";
import { isAdminRequest } from "@/lib/security/admin-auth";
import { upsertModelOverride, addAuditLog } from "@/lib/db/repository";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = modelPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid patch.", issues: formatZodIssues(parsed.error) }, { status: 400 });
  }

  const data = parsed.data;
  try {
    await upsertModelOverride({
      modelId: id,
      status: data.status,
      pricing: data.pricing,
      lastVerified: data.lastVerified,
      updatedAt: new Date().toISOString(),
      updatedBy: "admin",
      reason: data.reason,
    });
    await addAuditLog({
      id: randomUUID(),
      actor: "admin",
      action: "model_patched",
      entityType: "model",
      entityId: id,
      detail: data as Record<string, unknown>,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not update model.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
