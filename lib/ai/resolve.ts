import { MODELS, PROVIDERS } from "@/lib/catalog";
import type { Model, ProviderId } from "@/lib/types";

const PROVIDER_ALIASES: Record<ProviderId, string[]> = {
  openai: ["openai", "open ai", "gpt", "chatgpt"],
  anthropic: ["anthropic", "claude"],
  google: ["google", "gemini", "google gemini", "google ai", "vertex"],
  mistral: ["mistral", "mistral ai", "mixtral"],
  deepseek: ["deepseek", "deep seek"],
  groq: ["groq", "groqcloud"],
};

function normalize(value: string): string {
  return value.toLowerCase().replace(/[\s_-]+/g, " ").trim();
}

/** Resolve a free-text provider name to a catalog provider ID. */
export function resolveProvider(input: string | null | undefined): ProviderId | null {
  if (!input) return null;
  const text = normalize(input);
  if (!text) return null;
  for (const provider of PROVIDERS) {
    if (normalize(provider.id) === text || normalize(provider.name) === text) return provider.id;
  }
  for (const [providerId, aliases] of Object.entries(PROVIDER_ALIASES) as Array<[ProviderId, string[]]>) {
    if (aliases.some((alias) => text === alias)) return providerId;
  }
  // Allow a known provider name inside a longer string, e.g. "OpenAI API".
  for (const [providerId, aliases] of Object.entries(PROVIDER_ALIASES) as Array<[ProviderId, string[]]>) {
    if (aliases.some((alias) => alias.length >= 4 && text.includes(alias))) return providerId;
  }
  return null;
}

export interface ModelResolution {
  model: Model | null;
  providerId: ProviderId | null;
  reason?: string;
}

/** Find catalog models whose ID or display name matches the text. */
function findModelMatches(input: string): Model[] {
  const text = normalize(input);
  if (!text) return [];
  const exact = MODELS.filter((model) => normalize(model.id) === text || normalize(model.displayName) === text);
  if (exact.length > 0) return exact;

  // Remove provider suffixes such as "on Groq" for matching display names.
  const stripped = text.replace(/\s+on\s+groq$/, "").trim();
  const strippedExact = MODELS.filter((model) => normalize(model.displayName) === stripped);
  if (strippedExact.length === 1) return strippedExact;

  // Token containment: every token of the model name appears in the input.
  return MODELS.filter((model) => {
    const name = normalize(model.displayName);
    const id = normalize(model.id);
    return text.includes(name) || text.includes(id) || name.includes(stripped) || normalize(id.replace(/\//g, " ")).includes(stripped);
  });
}

/**
 * Resolve a free-text model reference. Ambiguous or unknown references return null
 * and a reason, so the UI can highlight them instead of guessing.
 */
export function resolveModel(input: string | null | undefined, providerName?: string | null): ModelResolution {
  if (!input || !input.trim()) return { model: null, providerId: resolveProvider(providerName), reason: "No model was named." };
  const providerFromContext = resolveProvider(providerName);
  const matches = findModelMatches(input);
  if (matches.length === 0) {
    return {
      model: null,
      providerId: providerFromContext,
      reason: `Model reference "${input.slice(0, 80)}" is not in the verified catalog. Choose a catalog model manually.`,
    };
  }
  const inProvider = providerFromContext ? matches.filter((model) => model.providerId === providerFromContext) : matches;
  const candidates = inProvider.length > 0 ? inProvider : matches;
  if (candidates.length === 1) {
    const model = candidates[0]!;
    return { model, providerId: model.providerId };
  }
  // Prefer a model whose name appears explicitly in the reference.
  const text = normalize(input);
  const explicit = candidates.filter((model) => text === normalize(model.displayName) || text === normalize(model.id));
  if (explicit.length === 1) {
    const model = explicit[0]!;
    return { model, providerId: model.providerId };
  }
  return {
    model: null,
    providerId: providerFromContext,
    reason: `Model reference "${input.slice(0, 80)}" matches multiple catalog models (${candidates
      .slice(0, 3)
      .map((model) => model.displayName)
      .join(", ")}${candidates.length > 3 ? ", …" : ""}). Choose the exact model manually.`,
  };
}

export function providerLabel(providerId: ProviderId): string {
  return PROVIDERS.find((provider) => provider.id === providerId)?.name ?? providerId;
}
