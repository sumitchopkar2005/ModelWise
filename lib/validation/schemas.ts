import { z } from "zod";
import {
  MAX_INPUT_TOKENS,
  MAX_OUTPUT_TOKENS,
  MAX_REQUESTS_PER_MONTH,
  MAX_WORKLOADS,
  fitsContext,
} from "@/lib/cost/engine";
import { MODELS, getModel } from "@/lib/catalog";
import {
  JOB_ROLES,
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  SPEND_BANDS,
  TASK_TYPES,
  type Model,
} from "@/lib/types";

export const providerIdSchema = z.enum(PROVIDER_IDS);
export const taskTypeSchema = z.enum(TASK_TYPES);
export const qualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS);

const requiredNumber = (label: string) =>
  z.number({
    required_error: `${label} is required.`,
    invalid_type_error: `${label} must be a number.`,
  });

export interface WorkloadValidationContext {
  catalog?: Model[];
  /** Skip compatibility checks when restoring a partially edited form. */
  skipCatalogChecks?: boolean;
}

/** Workload rules shared by the browser form, API routes, and tests. */
export const workloadBaseSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().trim().min(2, "Workload name must be at least 2 characters.").max(80, "Use 80 characters or fewer."),
  providerId: providerIdSchema,
  modelId: z.string().min(1, "Choose a model.").max(120),
  requestsPerMonth: requiredNumber("Requests per month")
    .int("Use a whole number of requests.")
    .min(1, "At least 1 request per month.")
    .max(MAX_REQUESTS_PER_MONTH, `Maximum ${MAX_REQUESTS_PER_MONTH.toLocaleString("en-US")} requests per month.`),
  avgInputTokens: requiredNumber("Average input tokens")
    .int("Use a whole number of input tokens.")
    .min(1, "At least 1 input token.")
    .max(MAX_INPUT_TOKENS, `Maximum ${MAX_INPUT_TOKENS.toLocaleString("en-US")} input tokens.`),
  avgOutputTokens: requiredNumber("Average output tokens")
    .int("Use a whole number of output tokens.")
    .min(1, "At least 1 output token.")
    .max(MAX_OUTPUT_TOKENS, `Maximum ${MAX_OUTPUT_TOKENS.toLocaleString("en-US")} output tokens.`),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPrefixPct: requiredNumber("Repeated prefix percentage")
    .min(0, "Cannot be below 0%.")
    .max(100, "Cannot exceed 100%."),
  batchEligiblePct: requiredNumber("Batch-eligible percentage")
    .min(0, "Cannot be below 0%.")
    .max(100, "Cannot exceed 100%."),
});

export type WorkloadFormValues = z.infer<typeof workloadBaseSchema>;

export function superRefineWorkload(
  workload: z.infer<typeof workloadBaseSchema>,
  ctx: z.RefinementCtx,
  context: WorkloadValidationContext = {},
) {
  const catalog = context.catalog ?? MODELS;
  const model = getModel(workload.modelId, catalog);
  if (!model) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["modelId"], message: "Choose a model from the verified catalog." });
    return;
  }
  if (model.providerId !== workload.providerId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["modelId"],
      message: `This model belongs to ${model.providerId === "google" ? "Google Gemini" : model.providerId === "groq" ? "Groq" : model.providerId === "openai" ? "OpenAI" : model.providerId === "anthropic" ? "Anthropic" : model.providerId === "mistral" ? "Mistral AI" : "DeepSeek"}. Choose a matching provider or model.`,
    });
  }
  if (model.status !== "active") {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["modelId"], message: `${model.displayName} is not active in the verified catalog.` });
  }
  if (!model.supportedTasks.includes(workload.taskType)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["taskType"],
      message: `${model.displayName} does not support this task type. Choose another task or model.`,
    });
  } else if (!context.skipCatalogChecks) {
    const requiredTier = workload.qualityRequirement === "frontier" ? 3 : workload.qualityRequirement === "good_enough" ? 2 : 1;
    const tierRank = model.taskTiers[workload.taskType] === "frontier" ? 3 : model.taskTiers[workload.taskType] === "mid" ? 2 : 1;
    if (tierRank < requiredTier) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["qualityRequirement"],
        message: `${model.displayName} is ${model.taskTiers[workload.taskType]}-tier for this task and does not meet this quality requirement. Lower the requirement or choose a different model.`,
      });
    }
  }
  if (
    !context.skipCatalogChecks &&
    Number.isFinite(workload.avgInputTokens) &&
    Number.isFinite(workload.avgOutputTokens) &&
    !fitsContext(model, workload)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["avgInputTokens"],
      message: `Input + output must fit ${model.displayName}: ${model.contextWindow.toLocaleString("en-US")} context tokens and ${model.maxOutputTokens.toLocaleString("en-US")} max output tokens.`,
    });
  }
}

export const workloadSchema = workloadBaseSchema.superRefine((value, ctx) => superRefineWorkload(value, ctx));

export const analysisRequestSchema = z
  .object({
    workloads: z
      .array(workloadSchema)
      .min(1, "Add at least one workload.")
      .max(MAX_WORKLOADS, `A maximum of ${MAX_WORKLOADS} workloads is supported.`),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.workloads.forEach((workload, index) => {
      if (seen.has(workload.id)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["workloads", index, "id"], message: "Workload IDs must be unique." });
      }
      seen.add(workload.id);
    });
  });

export type AnalysisRequest = z.infer<typeof analysisRequestSchema>;

export const intakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(20, "Describe your workloads in at least 20 characters.")
    .max(4000, "Keep the description under 4,000 characters."),
});

const AI_FIELDS = [
  "name",
  "provider",
  "model",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixPct",
  "batchEligiblePct",
] as const;
export const aiFieldSchema = z.enum(AI_FIELDS);
export type AiField = (typeof AI_FIELDS)[number];

/**
 * Schema for the exact JSON object the intake model must return.
 * Validation happens before any AI value can reach the form or database.
 */
export const aiIntakeResponseSchema = z.object({
  workloads: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        provider: z.string().trim().max(60).nullable(),
        model: z.string().trim().max(120).nullable(),
        requestsPerMonth: z.number().int().min(1).max(MAX_REQUESTS_PER_MONTH).nullable(),
        avgInputTokens: z.number().int().min(1).max(MAX_INPUT_TOKENS).nullable(),
        avgOutputTokens: z.number().int().min(1).max(MAX_OUTPUT_TOKENS).nullable(),
        taskType: taskTypeSchema.nullable(),
        qualityRequirement: qualityRequirementSchema.nullable(),
        repeatedPrefixPct: z.number().min(0).max(100).nullable(),
        batchEligiblePct: z.number().min(0).max(100).nullable(),
        suppliedFields: z.array(aiFieldSchema).max(20),
        inferredFields: z.array(aiFieldSchema).max(20),
        missingFields: z.array(aiFieldSchema).max(20),
      }),
    )
    .min(1, "The description must contain at least one LLM workload.")
    .max(6, "Describe no more than six workloads at a time."),
  ambiguities: z.array(z.string().trim().min(1).max(300)).max(12).default([]),
  summary: z.string().trim().max(500).optional().default(""),
});

export type AiIntakeResponse = z.infer<typeof aiIntakeResponseSchema>;

export const reportIdSchema = z.string().regex(/^[A-Za-z0-9_-]{4,64}$/, "Invalid report identifier.");

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.").max(254, "Email is too long.");

export const leadSchema = z.object({
  email: emailSchema,
  companyName: z.string().trim().max(120, "Company name is too long.").optional().or(z.literal("")),
  jobRole: z.enum(JOB_ROLES).optional().or(z.literal("")),
  spendBand: z.enum(SPEND_BANDS).optional().or(z.literal("")),
  marketingConsent: z.boolean().default(false),
  reportId: reportIdSchema.optional(),
  source: z.string().trim().max(40).optional(),
});

export const emailReportSchema = z.object({
  email: emailSchema,
});

export const consultationSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email: emailSchema,
  companyName: z.string().trim().max(120).optional().or(z.literal("")),
  jobRole: z.enum(JOB_ROLES).optional().or(z.literal("")),
  spendBand: z.enum(SPEND_BANDS).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Tell us a little about your workload (10+ characters).").max(2000),
  reportId: reportIdSchema.optional(),
  consent: z.literal(true, { errorMap: () => ({ message: "Please agree to be contacted about this request." }) }),
});

export const priceAlertSchema = z.object({
  email: emailSchema,
  reportId: reportIdSchema.optional(),
  consent: z.literal(true, { errorMap: () => ({ message: "Please agree to receive price-change alerts." }) }),
});

export const analyticsEventSchema = z.object({
  name: z.enum([
    "landing_viewed",
    "analysis_started",
    "analysis_completed",
    "ai_intake_succeeded",
    "ai_intake_failed",
    "manual_fallback_used",
    "report_generated",
    "report_shared",
    "report_emailed",
    "lead_captured",
    "consultation_requested",
    "price_alert_subscribed",
  ]),
  anonymousId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, "Invalid anonymous ID."),
  path: z.string().max(200).regex(/^\/[A-Za-z0-9/_-]*$/, "Invalid path."),
  properties: z
    .record(z.union([z.string().max(120), z.number(), z.boolean()]))
    .refine((value) => Object.keys(value).length <= 10, "Too many event properties.")
    .optional(),
});

export const adminLoginSchema = z.object({
  password: z.string().min(1, "Enter the admin password.").max(200),
});

const pricingPatchSchema = z
  .object({
    inputPerMillion: z.number().min(0).max(1000).optional(),
    outputPerMillion: z.number().min(0).max(1000).optional(),
    cacheReadPerMillion: z.number().min(0).max(1000).optional(),
    cacheWritePerMillion: z.number().min(0).max(1000).optional(),
    cacheStoragePerMillionPerHour: z.number().min(0).max(1000).optional(),
    batchInputPerMillion: z.number().min(0).max(1000).optional(),
    batchOutputPerMillion: z.number().min(0).max(1000).optional(),
  })
  .strict();

export const modelPatchSchema = z
  .object({
    status: z.enum(["active", "deprecated", "preview"]).optional(),
    pricing: pricingPatchSchema.optional(),
    lastVerified: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.").optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .refine((value) => value.status !== undefined || value.pricing !== undefined || value.lastVerified !== undefined, {
    message: "Provide a status, a pricing change, or a verification date.",
  });

export const spotCheckSchema = z.object({
  workload: workloadSchema,
  prompt: z.string().trim().min(5, "Enter a real prompt (5+ characters).").max(2000, "Keep the test prompt under 2,000 characters."),
});

export function formatZodIssues(error: z.ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({ path: issue.path.join(".") || "request", message: issue.message }));
}
