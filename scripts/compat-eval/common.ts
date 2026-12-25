import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT_DIR = path.resolve(
  fileURLToPath(new URL("../..", import.meta.url)),
);
export const COMPAT_CONFIG_PATH = path.join(
  ROOT_DIR,
  ".scratch/compatible-ai-clone/run-config.json",
);
export const BEHAVIOR_DIR = path.join(
  ROOT_DIR,
  ".scratch/behavior-clone",
);
export const RAW_DIR = path.join(BEHAVIOR_DIR, "raw");
export const MATRIX_PATH = path.join(BEHAVIOR_DIR, "sampling-matrix.json");
export const MANIFEST_PATH = path.join(BEHAVIOR_DIR, "manifest.json");
export const HELD_OUT_PATH = path.join(BEHAVIOR_DIR, "held-out.json");
export const BUDGET_LEDGER_PATH = path.join(BEHAVIOR_DIR, "budget-ledger.json");

export interface CompatRoleRunConfig {
  provider?: string;
  baseUrl: string;
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  reasoningEffort?: string | null;
  responseFormat: string;
  seed: number | null;
}

export interface CompatRunConfig {
  siteBaseUrl: string;
  originalCalls: {
    hardCap: number;
    planned: number;
    reserve: number;
    minDelayMs: number;
    timeoutMs: number;
  };
  executionBudget: {
    maxTotalTokens: number;
    scope: string;
  };
  candidate: CompatRoleRunConfig;
  judge: CompatRoleRunConfig;
}

export type ModelRole = "candidate" | "judge";

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ModelBudgetCall {
  id: string;
  role: ModelRole;
  model: string;
  purpose: string;
  sampleId?: string;
  run?: number;
  usage: TokenUsage;
  recordedAt: string;
}

export interface ModelBudgetBucket {
  calls: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface OriginalBudgetCall {
  id: string;
  api: string;
  endpoint: string;
  split: string;
  sampleId: string;
  status: "pending" | "succeeded" | "failed" | "invalid";
  reservedAt: string;
  finishedAt?: string;
  httpStatus?: number;
  elapsedMs?: number;
  requestHash?: string;
  responseHash?: string;
  error?: string;
}

export interface BudgetLedger {
  version: 1;
  original: {
    planned: number;
    hardCap: number;
    reserve: number;
    used: number;
    byApi: Record<string, number>;
    bySplit: Record<string, number>;
    calls: OriginalBudgetCall[];
  };
  models: {
    maxTotalTokens: number;
    totalTokens: number;
    byRole: Record<ModelRole, ModelBudgetBucket>;
    byModel: Record<string, ModelBudgetBucket>;
    calls: ModelBudgetCall[];
  };
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
    .join(",")}}`;
}

export function sha256(value: unknown): string {
  const input = typeof value === "string" ? value : canonicalJson(value);
  return createHash("sha256").update(input).digest("hex");
}

export async function readJson<T>(filePath: string): Promise<T> {
  return JSON.parse(await readFile(filePath, "utf8")) as T;
}

export async function writeJsonAtomic(
  filePath: string,
  value: unknown,
): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(tempPath, filePath);
}

export async function readRunConfig(): Promise<CompatRunConfig> {
  return readJson<CompatRunConfig>(COMPAT_CONFIG_PATH);
}

export async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export function emptyModelBucket(): ModelBudgetBucket {
  return {
    calls: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
  };
}

export async function createOrReadBudgetLedger(
  filePath = BUDGET_LEDGER_PATH,
): Promise<BudgetLedger> {
  try {
    return await readJson<BudgetLedger>(filePath);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code !== "ENOENT"
    ) {
      throw error;
    }
  }

  const config = await readRunConfig();
  const ledger: BudgetLedger = {
    version: 1,
    original: {
      planned: config.originalCalls.planned,
      hardCap: config.originalCalls.hardCap,
      reserve: config.originalCalls.reserve,
      used: 0,
      byApi: {},
      bySplit: {},
      calls: [],
    },
    models: {
      maxTotalTokens: config.executionBudget.maxTotalTokens,
      totalTokens: 0,
      byRole: {
        candidate: emptyModelBucket(),
        judge: emptyModelBucket(),
      },
      byModel: {},
      calls: [],
    },
  };
  await writeJsonAtomic(filePath, ledger);
  return ledger;
}

export async function reserveOriginalCall(
  input: {
    id: string;
    api: string;
    endpoint: string;
    split: string;
    sampleId: string;
    requestHash: string;
    allowReserve: boolean;
  },
  filePath = BUDGET_LEDGER_PATH,
): Promise<{ ledger: BudgetLedger; call: OriginalBudgetCall }> {
  const ledger = await createOrReadBudgetLedger(filePath);
  const permitted = input.allowReserve
    ? ledger.original.hardCap
    : ledger.original.planned;

  if (ledger.original.used >= permitted) {
    throw new Error(
      `original sampling budget exhausted: ${ledger.original.used}/${permitted}`,
    );
  }

  const call: OriginalBudgetCall = {
    id: input.id,
    api: input.api,
    endpoint: input.endpoint,
    split: input.split,
    sampleId: input.sampleId,
    status: "pending",
    reservedAt: nowIso(),
    requestHash: input.requestHash,
  };
  ledger.original.used += 1;
  ledger.original.byApi[input.api] =
    (ledger.original.byApi[input.api] ?? 0) + 1;
  ledger.original.bySplit[input.split] =
    (ledger.original.bySplit[input.split] ?? 0) + 1;
  ledger.original.calls.push(call);
  await writeJsonAtomic(filePath, ledger);
  return { ledger, call };
}

export async function finishOriginalCall(
  callId: string,
  patch: Partial<OriginalBudgetCall>,
  filePath = BUDGET_LEDGER_PATH,
): Promise<BudgetLedger> {
  const ledger = await createOrReadBudgetLedger(filePath);
  const call = ledger.original.calls.find((item) => item.id === callId);
  if (!call) throw new Error(`original budget call not found: ${callId}`);
  Object.assign(call, patch, { finishedAt: nowIso() });
  await writeJsonAtomic(filePath, ledger);
  return ledger;
}

export async function recordModelUsage(
  input: {
    role: ModelRole;
    model: string;
    purpose: string;
    sampleId?: string;
    run?: number;
    usage: TokenUsage;
  },
  filePath = BUDGET_LEDGER_PATH,
): Promise<BudgetLedger> {
  const ledger = await createOrReadBudgetLedger(filePath);
  const totalTokens = Math.max(0, Math.trunc(input.usage.totalTokens));
  if (ledger.models.totalTokens + totalTokens > ledger.models.maxTotalTokens) {
    throw new Error(
      `model token budget exceeded: ${ledger.models.totalTokens + totalTokens}/${ledger.models.maxTotalTokens}`,
    );
  }

  const roleBucket = ledger.models.byRole[input.role];
  const modelBucket =
    ledger.models.byModel[input.model] ?? emptyModelBucket();
  for (const bucket of [roleBucket, modelBucket]) {
    bucket.calls += 1;
    bucket.promptTokens += Math.max(
      0,
      Math.trunc(input.usage.promptTokens),
    );
    bucket.completionTokens += Math.max(
      0,
      Math.trunc(input.usage.completionTokens),
    );
    bucket.totalTokens += totalTokens;
  }

  ledger.models.byModel[input.model] = modelBucket;
  ledger.models.totalTokens += totalTokens;
  ledger.models.calls.push({
    id: randomUUID(),
    role: input.role,
    model: input.model,
    purpose: input.purpose,
    sampleId: input.sampleId,
    run: input.run,
    usage: {
      promptTokens: Math.max(0, Math.trunc(input.usage.promptTokens)),
      completionTokens: Math.max(0, Math.trunc(input.usage.completionTokens)),
      totalTokens,
    },
    recordedAt: nowIso(),
  });
  await writeJsonAtomic(filePath, ledger);
  return ledger;
}
