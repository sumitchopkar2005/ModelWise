import { NextRequest, NextResponse } from "next/server";
import { MODELS, PROVIDERS } from "@/lib/catalog/models";
import { applyModelOverrides } from "@/lib/catalog";
import { getModelOverrides } from "@/lib/db/repository";
import { z } from "zod";

export const runtime = "nodejs";

const querySchema = z.object({
  provider: z.string().optional(),
  task: z.string().optional(),
  quality: z.string().optional(),
  caching: z.enum(["true", "false"]).optional(),
  batch: z.enum(["true", "false"]).optional(),
  sort: z.enum(["price", "name", "context"]).optional(),
  q: z.string().max(80).optional(),
});

export async function GET(request: NextRequest) {
  const params = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query parameters." }, { status: 400 });
  }
  const overrides = await getModelOverrides();
  let models = applyModelOverrides(MODELS, overrides);

  const { provider, task, quality, caching, batch, sort, q } = parsed.data;
  if (provider) models = models.filter((model) => model.providerId === provider);
  if (task) models = models.filter((model) => model.supportedTasks.includes(task as never));
  if (quality) {
    if (task) {
      models = models.filter((model) => model.taskTiers[task as keyof typeof model.taskTiers] === quality);
    } else {
      models = models.filter((model) => Object.values(model.taskTiers).includes(quality as never));
    }
  }
  if (caching === "true") models = models.filter((model) => model.promptCaching.supported);
  if (caching === "false") models = models.filter((model) => !model.promptCaching.supported);
  if (batch === "true") models = models.filter((model) => model.batch.supported);
  if (batch === "false") models = models.filter((model) => !model.batch.supported);
  if (q) {
    const needle = q.toLowerCase();
    models = models.filter(
      (model) =>
        model.displayName.toLowerCase().includes(needle) ||
        model.id.toLowerCase().includes(needle) ||
        model.family.toLowerCase().includes(needle),
    );
  }

  const sorted = [...models].sort((a, b) => {
    if (sort === "name") return a.displayName.localeCompare(b.displayName);
    if (sort === "context") return b.contextWindow - a.contextWindow;
    // price: blended input+output at 1M each? Use input price then output.
    if (a.pricing.inputPerMillion !== b.pricing.inputPerMillion) return a.pricing.inputPerMillion - b.pricing.inputPerMillion;
    return a.pricing.outputPerMillion - b.pricing.outputPerMillion;
  });

  return NextResponse.json({
    models: sorted,
    providers: PROVIDERS,
    total: sorted.length,
  });
}
