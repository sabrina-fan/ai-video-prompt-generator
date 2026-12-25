import {
  OpenAICompatibleClient,
  type CompatReasoningEffort,
  type CompatJsonSchema,
  type CompatResponseFormat,
  type CompatRuntimeConfig,
  type GenerateJsonResult,
} from "../../src/lib/server/compat-ai/providers.ts";
import {
  readRunConfig,
  recordModelUsage,
  type ModelRole,
} from "./common.ts";

export const EXPECTED_CANDIDATE_MODEL = "deepseek-flash";

let usageWriteQueue: Promise<void> = Promise.resolve();

export interface OfflineModelCallInput<T> {
  role: ModelRole;
  purpose: string;
  sampleId?: string;
  run?: number;
  systemPrompt: string;
  userPrompt: string;
  validate: (value: unknown) => T;
  schema?: CompatJsonSchema;
  temperatureOverride?: number;
  maxTokensOverride?: number;
}

function normalizedResponseFormat(value: string): CompatResponseFormat {
  if (value === "json_object" || value === "json_schema" || value === "none") {
    return value;
  }
  throw new Error(`unsupported response format in run config: ${value}`);
}

function resolveReasoningEffort(
  value: string | null | undefined,
  fallback: CompatReasoningEffort,
): CompatReasoningEffort | undefined {
  if (value === "none") return undefined;
  if (value === undefined || value === null || value === "") return fallback;
  if (
    value === "low" ||
    value === "medium" ||
    value === "high" ||
    value === "max"
  ) {
    return value;
  }
  throw new Error(
    `unsupported reasoning effort in run config: ${value} (expected low, medium, high, max, or none)`,
  );
}

function readModelApiKey(): string {
  const apiKey =
    process.env.XYCAI_API_KEY?.trim() ||
    process.env.AI_COMPAT_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "XYCAI_API_KEY or AI_COMPAT_API_KEY is required for model calls",
    );
  }
  return apiKey;
}

export async function callOfflineModelJson<T>(
  input: OfflineModelCallInput<T>,
): Promise<GenerateJsonResult<T>> {
  const runConfig = await readRunConfig();
  if (
    input.role === "candidate" &&
    runConfig.candidate.model !== EXPECTED_CANDIDATE_MODEL
  ) {
    throw new Error(
      `candidate model must be ${EXPECTED_CANDIDATE_MODEL}, got ${runConfig.candidate.model}`,
    );
  }

  const selected =
    input.role === "candidate" ? runConfig.candidate : runConfig.judge;
  const reasoningEffort = resolveReasoningEffort(
    selected.reasoningEffort,
    input.role === "candidate" ? "high" : "max",
  );
  const client = new OpenAICompatibleClient({
    baseUrl: selected.baseUrl,
    apiKey: readModelApiKey(),
    model: selected.model,
    timeoutMs: 180_000,
    maxTokens: selected.maxTokens,
    temperature: selected.temperature,
    topP: selected.topP,
    seed: selected.seed ?? undefined,
    responseFormat: normalizedResponseFormat(selected.responseFormat),
    reasoningEffort,
  });

  const result = await client.generateJson({
    systemPrompt: input.systemPrompt,
    userPrompt: input.userPrompt,
    validate: input.validate,
    schema: input.schema,
    temperatureOverride: input.temperatureOverride,
    maxTokensOverride: input.maxTokensOverride,
  });

  const usageWrite = usageWriteQueue.then(() =>
    recordModelUsage({
      role: input.role,
      model: selected.model,
      purpose: input.purpose,
      sampleId: input.sampleId,
      run: input.run,
      usage: result.usage,
    }),
  );
  usageWriteQueue = usageWrite.then(
    () => undefined,
    () => undefined,
  );
  await usageWrite;
  return result;
}

export async function readRoleRuntimeConfig(
  role: ModelRole,
): Promise<CompatRuntimeConfig> {
  const runConfig = await readRunConfig();
  if (
    role === "candidate" &&
    runConfig.candidate.model !== EXPECTED_CANDIDATE_MODEL
  ) {
    throw new Error(
      `candidate model must be ${EXPECTED_CANDIDATE_MODEL}, got ${runConfig.candidate.model}`,
    );
  }
  const selected =
    role === "candidate" ? runConfig.candidate : runConfig.judge;
  return {
    baseUrl: selected.baseUrl,
    apiKey: readModelApiKey(),
    model: selected.model,
    timeoutMs: 180_000,
    maxTokens: selected.maxTokens,
    temperature: selected.temperature,
    topP: selected.topP,
    seed: selected.seed ?? undefined,
    responseFormat: normalizedResponseFormat(selected.responseFormat),
    reasoningEffort: resolveReasoningEffort(
      selected.reasoningEffort,
      role === "candidate" ? "high" : "max",
    ),
  };
}
