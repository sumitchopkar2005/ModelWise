import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type {
  AnalyticsEventRecord,
  AuditLogRecord,
  ConsultationRecord,
  EmailLogRecord,
  LlmUsageLogRecord,
  PriceAlertRecord,
  StoredReport,
} from "@/lib/db/types";
import type { LeadRecord, ModelOverride } from "@/lib/types";

export interface LocalStoreData {
  reports: Record<string, StoredReport>;
  leads: LeadRecord[];
  consultations: ConsultationRecord[];
  priceAlerts: PriceAlertRecord[];
  emailLogs: EmailLogRecord[];
  llmUsageLogs: LlmUsageLogRecord[];
  analyticsEvents: AnalyticsEventRecord[];
  auditLogs: AuditLogRecord[];
  modelOverrides: Record<string, ModelOverride>;
}

function emptyStore(): LocalStoreData {
  return {
    reports: {},
    leads: [],
    consultations: [],
    priceAlerts: [],
    emailLogs: [],
    llmUsageLogs: [],
    analyticsEvents: [],
    auditLogs: [],
    modelOverrides: {},
  };
}

function dataDirectory(): string {
  return process.env.MODELWISE_DATA_DIR || path.join(process.cwd(), ".data");
}

function storeFile(): string {
  return path.join(dataDirectory(), "modelwise.json");
}

// A process-wide promise chain serializes store access. This is a local-development
// fallback only; production uses Supabase and Upstash for durable, distributed state.
const globalQueue = globalThis as unknown as { __modelwiseStoreQueue?: Promise<unknown> };

function serialize<T>(work: () => Promise<T>): Promise<T> {
  const previous = globalQueue.__modelwiseStoreQueue ?? Promise.resolve();
  const next = previous.then(work, work);
  globalQueue.__modelwiseStoreQueue = next.catch(() => undefined);
  return next;
}

async function readStore(): Promise<LocalStoreData> {
  try {
    const raw = await fs.readFile(storeFile(), "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return { ...emptyStore(), ...parsed, modelOverrides: parsed.modelOverrides ?? {} };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return emptyStore();
    throw error;
  }
}

async function writeStore(data: LocalStoreData): Promise<void> {
  await fs.mkdir(dataDirectory(), { recursive: true });
  const tmp = `${storeFile()}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, storeFile());
}

/** Read-only access to the local store, serialized with writes. */
export function readLocal<T>(reader: (data: LocalStoreData) => T | Promise<T>): Promise<T> {
  return serialize(async () => {
    const data = await readStore();
    return reader(data);
  });
}

/** Atomic read-modify-write access to the local store. */
export function mutateLocal<T>(mutator: (data: LocalStoreData) => T | Promise<T>): Promise<T> {
  return serialize(async () => {
    const data = await readStore();
    const result = await mutator(data);
    await writeStore(data);
    return result;
  });
}

export function newId(): string {
  return randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
