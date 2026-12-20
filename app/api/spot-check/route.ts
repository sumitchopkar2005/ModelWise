import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getModel } from "@/lib/catalog";
import { reserveBudget, reconcileBudget, releaseBudget } from "@/lib/security/budget";
import { addLlmUsageLog } from "@/lib/db/repository";
import { nowIso } from "@/lib/db/local";
import { randomUUID } from "node:crypto";

const schema = z.object({
  prompt: z.string().min(1).max(2000),
  modelId: z.string().min(1),
});

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const model = getModel(parsed.data.modelId);
  if (!model || model.providerId !== "google") {
    return NextResponse.json({ error: "Spot-check is only available for Google Gemini models." }, { status: 501 });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "AI spot-check is not configured." }, { status: 503 });
  }

  const maxOutputTokens = 512;
  const pricing = { input: model.pricing.inputPerMillion, output: model.pricing.outputPerMillion };
  const maxPromptTokens = Math.ceil(parsed.data.prompt.length / 3.5) + 200;
  const maxCostMicros = Math.ceil((maxPromptTokens * pricing.input + maxOutputTokens * pricing.output) / 1_000_000 * 1_000_000);
  const reservation = await reserveBudget(maxCostMicros);
  if (!reservation.ok) {
    return NextResponse.json({ error: "Daily AI budget reached." }, { status: 429 });
  }

  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(parsed.data.modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: parsed.data.prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens },
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) {
      await releaseBudget(reservation.reservedMicros);
      await addLlmUsageLog({
        id: randomUUID(),
        endpoint: "spot-check",
        provider: "google",
        modelId: parsed.data.modelId,
        promptTokens: 0,
        completionTokens: 0,
        costMicros: 0,
        status: "failure",
        errorCode: `http_${response.status}`,
        durationMs: Date.now() - started,
        createdAt: nowIso(),
      });
      return NextResponse.json({ error: "Spot-check failed." }, { status: 502 });
    }
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    const promptTokens = payload.usageMetadata?.promptTokenCount ?? maxPromptTokens;
    const completionTokens = payload.usageMetadata?.candidatesTokenCount ?? 0;
    const actualCostMicros = Math.ceil((promptTokens * pricing.input + completionTokens * pricing.output) / 1_000_000 * 1_000_000);
    await reconcileBudget(reservation.reservedMicros, actualCostMicros);
    await addLlmUsageLog({
      id: randomUUID(),
      endpoint: "spot-check",
      provider: "google",
      modelId: parsed.data.modelId,
      promptTokens,
      completionTokens,
      costMicros: actualCostMicros,
      status: "success",
      durationMs: Date.now() - started,
      createdAt: nowIso(),
    });
    return NextResponse.json({
      modelId: parsed.data.modelId,
      displayName: model.displayName,
      response: text,
      promptTokens,
      completionTokens,
      costMicros: actualCostMicros,
      latencyMs: Date.now() - started,
    });
  } catch (error) {
    clearTimeout(timeout);
    await releaseBudget(reservation.reservedMicros);
    const aborted = error instanceof Error && error.name === "AbortError";
    return NextResponse.json({ error: aborted ? "Spot-check timed out." : "Spot-check failed." }, { status: 504 });
  }
}
