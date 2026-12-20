import { MODELS, PROVIDERS, CATALOG_VERSION, PRICING_VERIFIED_AT } from "@/lib/catalog/models";
import type { Model, ModelOverride, Provider, ProviderId, QualityRequirement, QualityTier, TaskType } from "@/lib/types";

export { MODELS, PROVIDERS, CATALOG_VERSION, PRICING_VERIFIED_AT };

export function getProviders(): Provider[] {
  return PROVIDERS;
}

export function getProvider(id: ProviderId | string): Provider | undefined {
  return PROVIDERS.find((provider) => provider.id === id);
}

export function getModel(id: string, catalog: Model[] = MODELS): Model | undefined {
  return catalog.find((model) => model.id === id);
}

export function getModelsByProvider(providerId: ProviderId | string, catalog: Model[] = MODELS): Model[] {
  return catalog.filter((model) => model.providerId === providerId);
}

export function getProviderName(id: ProviderId | string): string {
  return getProvider(id)?.name ?? "Unknown provider";
}

export const TIER_RANK: Record<QualityTier, number> = { economy: 1, mid: 2, frontier: 3 };

export const REQUIRED_TIER_RANK: Record<QualityRequirement, number> = {
  frontier: 3,
  good_enough: 2,
  cheapest: 1,
};

/**
 * A model meets a requirement when its task-specific tier is at least the tier the
 * requirement asks for. "Must stay frontier" never accepts a lower tier.
 */
export function meetsQualityRequirement(
  model: Model,
  task: TaskType,
  requirement: QualityRequirement,
): boolean {
  if (!model.supportedTasks.includes(task)) return false;
  const tier = model.taskTiers[task];
  return TIER_RANK[tier] >= REQUIRED_TIER_RANK[requirement];
}

export function tierForTask(model: Model, task: TaskType): QualityTier {
  return model.taskTiers[task];
}

export function isEligibleForRequirement(
  model: Model,
  task: TaskType,
  requirement: QualityRequirement,
): boolean {
  return model.status === "active" && meetsQualityRequirement(model, task, requirement);
}

/**
 * Merge admin price/status overrides onto the verified static catalog.
 * Pricing overrides are shallow-merged per pricing field.
 */
export function applyModelOverrides(base: Model[] = MODELS, overrides: ModelOverride[] = []): Model[] {
  if (overrides.length === 0) return base.map((model) => ({ ...model, pricing: { ...model.pricing } }));
  const byId = new Map(overrides.map((override) => [override.modelId, override]));

  return base.map((model) => {
    const override = byId.get(model.id);
    if (!override) return { ...model, pricing: { ...model.pricing } };
    return {
      ...model,
      status: override.status ?? model.status,
      lastVerified: override.lastVerified ?? model.lastVerified,
      pricing: { ...model.pricing, ...(override.pricing ?? {}) },
    };
  });
}

export function countActiveModels(catalog: Model[] = MODELS): number {
  return catalog.filter((model) => model.status === "active").length;
}

export function providerLogoLetter(providerId: ProviderId): string {
  return getProvider(providerId)?.mark ?? "?";
}
