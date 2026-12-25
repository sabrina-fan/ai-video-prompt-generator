import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import {
  validateRequest,
  type AudioRequest,
  type CharacterRequest,
  type CompatApi,
  type CompatRequest,
  type CompatResponse,
  type ConstraintsRequest,
  type TimelineRequest,
} from "../../src/lib/server/compat-ai/contracts.ts";
import { generateAudioCompat } from "../../src/lib/server/compat-ai/audio.ts";
import { generateCharacterCompat } from "../../src/lib/server/compat-ai/character.ts";
import { generateConstraintsCompat } from "../../src/lib/server/compat-ai/constraints.ts";
import {
  runL1,
  type L1Result,
} from "../../src/lib/server/compat-ai/l1.ts";
import {
  type CompatRuntimeConfig,
  type GenerateJsonInput,
} from "../../src/lib/server/compat-ai/providers.ts";
import { generateTimelineCompat } from "../../src/lib/server/compat-ai/timeline.ts";
import {
  resolveCompatRuntime,
  type CompatClient,
  type GenerationMeta,
} from "../../src/lib/server/compat-ai/runtime.ts";
import {
  BEHAVIOR_DIR,
  RAW_DIR,
  ROOT_DIR,
  nowIso,
  readJson,
  readRunConfig,
  sha256,
  writeJsonAtomic,
} from "./common.ts";
import { buildSamplingMatrix, type PlannedSample } from "./matrix.ts";
import {
  callOfflineModelJson,
  readRoleRuntimeConfig,
} from "./model-client.ts";
import {
  AVOID_PRESETS,
  CONSISTENCY_PRESETS,
  JUDGE_RUBRIC_VERSION,
  JUDGE_SYSTEM_PROMPT,
  buildJudgeSchema,
  buildJudgePrompts,
  validateJudgeAssessment,
  type JudgeAssessment,
  type PresetCoverage,
} from "./rubric.ts";

type EvaluationSplit = "baseline" | "dev" | "held_out" | "repeat";

interface CliOptions {
  split: EvaluationSplit;
  api: CompatApi | "all";
  sampleId?: string;
  limit?: number;
  runs: number;
  tag: string;
  concurrency: number;
  judge: boolean;
  resume: boolean;
  unseal: boolean;
  promptFreeze?: string;
}

interface RawSampleRecord {
  sampleId: string;
  api: CompatApi;
  split: string;
  request: CompatRequest;
  response: CompatResponse;
  requestHash: string;
  responseHash: string;
  elapsedMs: number;
  isOriginalPrompt: false;
}

interface CandidateRecord {
  version: 1;
  sampleId: string;
  api: CompatApi;
  split: string;
  run: number;
  isOriginalPrompt: false;
  promptSource: typeof PROMPT_SOURCE;
  promptVersion: string;
  promptSha256: string;
  candidateRuntimeSha256: string;
  response: CompatResponse;
  meta: GenerationMeta;
  l1: L1Result;
  createdAt: string;
}

interface JudgeOrderRecord {
  version: 1;
  sampleId: string;
  api: CompatApi;
  run: number;
  order: "order1" | "order2";
  candidateIsA: boolean;
  isOriginalPrompt: false;
  promptSource: "judge";
  judgeModel: string;
  judgeReasoningEffort?: string;
  judgeResponseFormat?: string;
  judgeRuntimeSha256: string;
  responseModel?: string;
  finishReason?: string;
  attempts: number;
  judgeRubricVersion: string;
  judgePromptSha256: string;
  pairSha256: string;
  rawContent?: string;
  assessment: JudgeAssessment;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  elapsedMs: number;
  createdAt: string;
}

interface NormalizedOrder {
  order: "order1" | "order2";
  candidateIsA: boolean;
  subjectGatePass: boolean;
  referenceGatePass: boolean;
  subjectGrade: 0 | 1 | 2;
  assessment: JudgeAssessment;
}

interface PairEvaluation {
  order1: JudgeOrderRecord;
  order2: JudgeOrderRecord;
  normalized: [NormalizedOrder, NormalizedOrder];
  primary: {
    subjectGatePass: boolean;
    referenceGatePass: boolean;
    subjectGrade: 0 | 1 | 2;
    keyDisagreement: boolean;
  };
}

interface RunEvaluation {
  run: number;
  candidatePath: string;
  originalPath: string;
  candidateL1: L1Result;
  originalL1: L1Result;
  judge?: PairEvaluation;
}

interface SampleEvaluation {
  version: 1;
  sampleId: string;
  api: CompatApi;
  split: EvaluationSplit;
  originalPath: string;
  judgeEnabled: boolean;
  promptSha256: string;
  candidateRuntimeSha256: string;
  judgeRuntimeSha256?: string;
  judgeRubricVersion?: string;
  judgePromptSha256?: string;
  runs: RunEvaluation[];
  createdAt: string;
}

interface ReferencePairEvaluation {
  version: 1;
  sampleId: string;
  api: CompatApi;
  referenceSampleId: string;
  subjectSampleId: string;
  referencePath: string;
  subjectPath: string;
  referenceL1: L1Result;
  subjectL1: L1Result;
  judgeEnabled: boolean;
  judgeRuntimeSha256?: string;
  judgeRubricVersion?: string;
  judgePromptSha256?: string;
  judge?: PairEvaluation;
  createdAt: string;
}

interface PromptFreeze {
  version: 1;
  createdAt: string;
  prompts: Record<
    CompatApi,
    { path: string; sha256: string; promptVersion: string }
  >;
}

type PromptHashMap = Record<
  CompatApi,
  { path: string; sha256: string }
>;

interface BinaryStats {
  successes: number;
  n: number;
  rate: number;
  wilson95: [number, number];
}

interface GradeStats {
  evaluated: number;
  better: number;
  same: number;
  worse: number;
  atLeastSame: BinaryStats;
  l1Pass: BinaryStats;
  subjectGatePass: BinaryStats;
  referenceGateFailures: number;
  keyDisagreements: number;
}

interface CoverageStats {
  assessmentCount: number;
  candidate: {
    avoidCovered: Record<string, number>;
    avoidExact: Record<string, number>;
    consistencyCovered: Record<string, number>;
    consistencyExact: Record<string, number>;
  };
  reference: {
    avoidCovered: Record<string, number>;
    avoidExact: Record<string, number>;
    consistencyCovered: Record<string, number>;
    consistencyExact: Record<string, number>;
  };
}

const PROMPT_FILES: Record<CompatApi, string> = {
  character: path.join(
    ROOT_DIR,
    "src/lib/server/compat-ai/prompts/character.ts",
  ),
  timeline: path.join(
    ROOT_DIR,
    "src/lib/server/compat-ai/prompts/timeline.ts",
  ),
  audio: path.join(
    ROOT_DIR,
    "src/lib/server/compat-ai/prompts/audio.ts",
  ),
  constraints: path.join(
    ROOT_DIR,
    "src/lib/server/compat-ai/prompts/constraints.ts",
  ),
};

const EVAL_DIR = path.join(BEHAVIOR_DIR, "evaluations");
const CANDIDATE_DIR = path.join(BEHAVIOR_DIR, "candidates");
const JUDGE_DIR = path.join(BEHAVIOR_DIR, "judges");
const PROMPT_SOURCE = "behavior-compat" as const;

function printHelp(): void {
  console.log(`Usage:
  node scripts/compat-eval/evaluate.ts --split baseline [--api all]
  node scripts/compat-eval/evaluate.ts --split dev [--api all] [--sample ID] [--limit N] [--runs 2] [--concurrency 2]
  node scripts/compat-eval/evaluate.ts --split held_out --unseal --prompt-freeze FILE [--runs 2] [--concurrency 2]
  node scripts/compat-eval/evaluate.ts --split repeat --unseal --prompt-freeze FILE [--concurrency 2]

Options:
  --tag NAME         output filename under .scratch/behavior-clone/evaluations/
  --no-judge         generate and L1-check candidates without judge calls
  --no-resume        ignore existing sample/candidate/judge records
  --runs N           candidate runs per sample for dev/held_out (default 2)`);
}

function parseArgs(argv: string[]): CliOptions {
  let split: EvaluationSplit = "dev";
  let api: CompatApi | "all" = "all";
  let sampleId: string | undefined;
  let limit: number | undefined;
  let runs = 2;
  let tag: string | undefined;
  let concurrency = 2;
  let judge = true;
  let resume = true;
  let unseal = false;
  let promptFreeze: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else if (arg === "--split") {
      const value = argv[++index];
      if (
        value !== "baseline" &&
        value !== "dev" &&
        value !== "held_out" &&
        value !== "repeat"
      ) {
        throw new Error(`invalid --split value: ${value}`);
      }
      split = value;
    } else if (arg === "--api") {
      const value = argv[++index];
      if (
        value !== "all" &&
        value !== "character" &&
        value !== "timeline" &&
        value !== "audio" &&
        value !== "constraints"
      ) {
        throw new Error(`invalid --api value: ${value}`);
      }
      api = value;
    } else if (arg === "--sample") {
      sampleId = argv[++index];
    } else if (arg === "--limit") {
      limit = Number(argv[++index]);
      if (!Number.isInteger(limit) || limit <= 0) {
        throw new Error("--limit must be a positive integer");
      }
    } else if (arg === "--runs") {
      runs = Number(argv[++index]);
      if (!Number.isInteger(runs) || runs <= 0 || runs > 4) {
        throw new Error("--runs must be an integer from 1 to 4");
      }
    } else if (arg === "--tag") {
      tag = argv[++index];
    } else if (arg === "--concurrency") {
      concurrency = Number(argv[++index]);
      if (!Number.isInteger(concurrency) || concurrency <= 0 || concurrency > 4) {
        throw new Error("--concurrency must be an integer from 1 to 4");
      }
    } else if (arg === "--no-judge") {
      judge = false;
    } else if (arg === "--no-resume") {
      resume = false;
    } else if (arg === "--unseal") {
      unseal = true;
    } else if (arg === "--prompt-freeze") {
      promptFreeze = argv[++index];
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }

  return {
    split,
    api,
    sampleId,
    limit,
    runs,
    tag:
      tag ??
      `${split}-${new Date().toISOString().replace(/[:.]/g, "-")}`,
    concurrency,
    judge,
    resume,
    unseal,
    promptFreeze,
  };
}

async function readIfExists<T>(filePath: string): Promise<T | undefined> {
  try {
    return await readJson<T>(filePath);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return undefined;
    }
    throw error;
  }
}

function rawPath(sampleId: string): string {
  return path.join(RAW_DIR, `${sampleId}.json`);
}

async function readRawSample(sampleId: string): Promise<RawSampleRecord> {
  const record = await readJson<RawSampleRecord>(rawPath(sampleId));
  if (!record.response) {
    throw new Error(`raw sample ${sampleId} has no response`);
  }
  return record;
}

async function computePromptHashes(): Promise<PromptHashMap> {
  const result = {} as PromptHashMap;
  for (const [api, filePath] of Object.entries(PROMPT_FILES) as Array<
    [CompatApi, string]
  >) {
    const content = await readFile(filePath, "utf8");
    result[api] = { path: filePath, sha256: sha256(content) };
  }
  return result;
}

let promptHashesPromise: Promise<PromptHashMap> | undefined;

function getPromptHashes(): Promise<PromptHashMap> {
  promptHashesPromise ??= computePromptHashes();
  return promptHashesPromise;
}

async function getCandidateRuntimeHash(
  config: CompatRuntimeConfig,
): Promise<string> {
  return runtimeConfigHash(config);
}

function runtimeConfigHash(config: CompatRuntimeConfig): string {
  return sha256({
    baseUrl: config.baseUrl,
    model: config.model,
    timeoutMs: config.timeoutMs,
    maxTokens: config.maxTokens,
    temperature: config.temperature,
    topP: config.topP,
    seed: config.seed,
    responseFormat: config.responseFormat,
    reasoningEffort: config.reasoningEffort,
  });
}

let judgeConfigPromise: Promise<CompatRuntimeConfig> | undefined;

function getJudgeConfig(): Promise<CompatRuntimeConfig> {
  judgeConfigPromise ??= readRoleRuntimeConfig("judge");
  return judgeConfigPromise;
}

async function getJudgeFingerprint(): Promise<{
  runtimeSha256: string;
  rubricVersion: string;
  promptSha256: string;
}> {
  const config = await getJudgeConfig();
  return {
    runtimeSha256: runtimeConfigHash(config),
    rubricVersion: JUDGE_RUBRIC_VERSION,
    promptSha256: sha256(JUDGE_SYSTEM_PROMPT),
  };
}

async function assertPromptFreeze(filePath: string): Promise<PromptFreeze> {
  const freeze = await readJson<PromptFreeze>(filePath);
  const current = await computePromptHashes();
  for (const api of Object.keys(PROMPT_FILES) as CompatApi[]) {
    if (freeze.prompts[api]?.sha256 !== current[api].sha256) {
      throw new Error(
        `prompt freeze mismatch for ${api}: expected ${freeze.prompts[api]?.sha256}, got ${current[api].sha256}`,
      );
    }
  }
  return freeze;
}

function wilson95(successes: number, n: number): [number, number] {
  if (n === 0) return [0, 0];
  const z = 1.96;
  const p = successes / n;
  const denominator = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denominator;
  const margin =
    (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denominator;
  return [
    Math.max(0, center - margin),
    Math.min(1, center + margin),
  ];
}

function binaryStats(successes: number, n: number): BinaryStats {
  return {
    successes,
    n,
    rate: n === 0 ? 0 : successes / n,
    wilson95: wilson95(successes, n),
  };
}

function emptyCoverageBucket(): CoverageStats["candidate"] {
  return {
    avoidCovered: Object.fromEntries(
      AVOID_PRESETS.map((label) => [label, 0]),
    ),
    avoidExact: Object.fromEntries(
      AVOID_PRESETS.map((label) => [label, 0]),
    ),
    consistencyCovered: Object.fromEntries(
      CONSISTENCY_PRESETS.map((label) => [label, 0]),
    ),
    consistencyExact: Object.fromEntries(
      CONSISTENCY_PRESETS.map((label) => [label, 0]),
    ),
  };
}

function accumulateCoverage(
  bucket: CoverageStats["candidate"],
  coverage: PresetCoverage | undefined,
): void {
  if (!coverage) return;
  for (const id of new Set(coverage.avoidCovered)) {
    const label = AVOID_PRESETS[id - 1];
    if (label) bucket.avoidCovered[label] += 1;
  }
  for (const id of new Set(coverage.avoidExact)) {
    const label = AVOID_PRESETS[id - 1];
    if (label) bucket.avoidExact[label] += 1;
  }
  for (const id of new Set(coverage.consistencyCovered)) {
    const label = CONSISTENCY_PRESETS[id - 1];
    if (label) bucket.consistencyCovered[label] += 1;
  }
  for (const id of new Set(coverage.consistencyExact)) {
    const label = CONSISTENCY_PRESETS[id - 1];
    if (label) bucket.consistencyExact[label] += 1;
  }
}

function normalizeJudgeOrder(
  record: JudgeOrderRecord,
): NormalizedOrder {
  const subjectGate = record.candidateIsA
    ? record.assessment.responseA
    : record.assessment.responseB;
  const referenceGate = record.candidateIsA
    ? record.assessment.responseB
    : record.assessment.responseA;
  let subjectGrade: 0 | 1 | 2;
  if (!subjectGate.factGatePass) {
    subjectGrade = 0;
  } else if (!referenceGate.factGatePass) {
    subjectGrade = 2;
  } else if (record.assessment.relativeQuality === "same") {
    subjectGrade = 1;
  } else if (record.candidateIsA) {
    subjectGrade =
      record.assessment.relativeQuality === "A_better" ? 2 : 0;
  } else {
    subjectGrade =
      record.assessment.relativeQuality === "A_worse" ? 2 : 0;
  }
  return {
    order: record.order,
    candidateIsA: record.candidateIsA,
    subjectGatePass: subjectGate.factGatePass,
    referenceGatePass: referenceGate.factGatePass,
    subjectGrade,
    assessment: record.assessment,
  };
}

function candidateGateViolations(
  record: JudgeOrderRecord,
): string[] {
  return (
    record.candidateIsA
      ? record.assessment.responseA
      : record.assessment.responseB
  ).gateViolations;
}

function combinePair(
  order1: JudgeOrderRecord,
  order2: JudgeOrderRecord,
): PairEvaluation {
  const normalized: [NormalizedOrder, NormalizedOrder] = [
    normalizeJudgeOrder(order1),
    normalizeJudgeOrder(order2),
  ];
  const first = normalized[0];
  const second = normalized[1];
  const keyDisagreement =
    first.subjectGrade !== second.subjectGrade ||
    first.subjectGatePass !== second.subjectGatePass ||
    first.referenceGatePass !== second.referenceGatePass;
  return {
    order1,
    order2,
    normalized,
    primary: {
      subjectGatePass:
        first.subjectGatePass && second.subjectGatePass,
      referenceGatePass:
        first.referenceGatePass && second.referenceGatePass,
      subjectGrade: Math.min(
        first.subjectGrade,
        second.subjectGrade,
      ) as 0 | 1 | 2,
      keyDisagreement,
    },
  };
}

let candidateConfigPromise: Promise<CompatRuntimeConfig> | undefined;

function getCandidateConfig(): Promise<CompatRuntimeConfig> {
  candidateConfigPromise ??= readRoleRuntimeConfig("candidate");
  return candidateConfigPromise;
}

function makeCandidateClient(
  sampleId: string,
  api: CompatApi,
  run: number,
): CompatClient {
  return {
    generateJson: <T>(input: GenerateJsonInput<T>) =>
      callOfflineModelJson<T>({
        role: "candidate",
        purpose: `candidate:${api}`,
        sampleId,
        run,
        systemPrompt: input.systemPrompt,
        userPrompt: input.userPrompt,
        validate: input.validate,
        schema: input.schema,
        temperatureOverride: input.temperatureOverride,
        maxTokensOverride: input.maxTokensOverride,
      }),
  };
}

async function generateCandidateForApi(
  api: CompatApi,
  sample: PlannedSample,
  run: number,
  config: CompatRuntimeConfig,
): Promise<{ response: CompatResponse; meta: GenerationMeta }> {
  const options = {
    config,
    client: makeCandidateClient(sample.id, api, run),
  };
  const request = validateRequest(api, sample.request);
  switch (api) {
    case "character": {
      const result = await generateCharacterCompat(
        request as CharacterRequest,
        options,
      );
      return { response: result.response, meta: result.meta };
    }
    case "timeline": {
      const result = await generateTimelineCompat(
        request as TimelineRequest,
        options,
      );
      return { response: result.response, meta: result.meta };
    }
    case "audio": {
      const result = await generateAudioCompat(
        request as AudioRequest,
        options,
      );
      return { response: result.response, meta: result.meta };
    }
    case "constraints": {
      const result = await generateConstraintsCompat(
        request as ConstraintsRequest,
        options,
      );
      return { response: result.response, meta: result.meta };
    }
  }
}

function candidateFilePath(
  split: string,
  sampleId: string,
  run: number,
): string {
  return path.join(CANDIDATE_DIR, split, `${sampleId}-run${run}.json`);
}

async function ensureCandidate(
  sample: PlannedSample,
  run: number,
  options: CliOptions,
): Promise<CandidateRecord> {
  const filePath = candidateFilePath(sample.split, sample.id, run);
  const promptHashes = await getPromptHashes();
  const promptSha256 = promptHashes[sample.api].sha256;
  const config = await getCandidateConfig();
  const candidateRuntimeSha256 =
    await getCandidateRuntimeHash(config);
  if (options.resume) {
    const existing = await readIfExists<CandidateRecord>(filePath);
    if (
      existing &&
      existing.promptSha256 === promptSha256 &&
      existing.candidateRuntimeSha256 === candidateRuntimeSha256
    ) {
      return existing;
    }
  }

  const generated = await generateCandidateForApi(
    sample.api,
    sample,
    run,
    config,
  );
  const l1 = runL1(
    sample.api,
    sample.request,
    generated.response,
  );
  const record: CandidateRecord = {
    version: 1,
    sampleId: sample.id,
    api: sample.api,
    split: sample.split,
    run,
    isOriginalPrompt: false,
    promptSource: PROMPT_SOURCE,
    promptVersion: generated.meta.promptVersion,
    promptSha256,
    candidateRuntimeSha256,
    response: generated.response,
    meta: generated.meta,
    l1,
    createdAt: nowIso(),
  };
  await writeJsonAtomic(filePath, record);
  return record;
}

function judgeFilePath(
  tag: string,
  sampleId: string,
  run: number,
  order: "order1" | "order2",
): string {
  return path.join(
    JUDGE_DIR,
    tag,
    `${sampleId}-run${run}-${order}.json`,
  );
}

async function ensureJudgeOrder(input: {
  api: CompatApi;
  request: CompatRequest;
  sampleId: string;
  run: number;
  order: "order1" | "order2";
  candidateIsA: boolean;
  responseA: CompatResponse;
  responseB: CompatResponse;
  l1A: { ok: boolean; hardFailures: string[] };
  l1B: { ok: boolean; hardFailures: string[] };
  options: CliOptions;
}): Promise<JudgeOrderRecord> {
  const filePath = judgeFilePath(
    input.options.tag,
    input.sampleId,
    input.run,
    input.order,
  );

  const runConfig = await readRunConfig();
  const judgeConfig = await getJudgeConfig();
  const judgeFingerprint = await getJudgeFingerprint();
  const judgePromptSha256 = judgeFingerprint.promptSha256;
  const prompts = buildJudgePrompts({
    api: input.api,
    request: input.request,
    responseA: input.responseA,
    responseB: input.responseB,
    l1A: input.l1A,
    l1B: input.l1B,
  });
  const pairSha256 = sha256({
    api: input.api,
    request: input.request,
    order: input.order,
    candidateIsA: input.candidateIsA,
    responseA: input.responseA,
    responseB: input.responseB,
    l1A: input.l1A,
    l1B: input.l1B,
    judgeModel: runConfig.judge.model,
    judgeRuntimeSha256: judgeFingerprint.runtimeSha256,
    judgeRubricVersion: JUDGE_RUBRIC_VERSION,
    systemPrompt: prompts.systemPrompt,
    userPrompt: prompts.userPrompt,
  });
  if (input.options.resume) {
    const existing = await readIfExists<JudgeOrderRecord>(filePath);
    if (
      existing &&
      existing.pairSha256 === pairSha256 &&
      existing.judgeModel === runConfig.judge.model &&
      existing.judgeRuntimeSha256 === judgeFingerprint.runtimeSha256 &&
      existing.judgeRubricVersion === JUDGE_RUBRIC_VERSION &&
      existing.judgePromptSha256 === judgePromptSha256
    ) {
      return existing;
    }
  }

  const startedAt = Date.now();
  const result = await callOfflineModelJson<JudgeAssessment>({
    role: "judge",
    purpose: `judge:${input.api}`,
    sampleId: `${input.sampleId}-run${input.run}-${input.order}`,
    systemPrompt: prompts.systemPrompt,
    userPrompt: prompts.userPrompt,
    schema: buildJudgeSchema(input.api),
    validate: validateJudgeAssessment,
  });
  const record: JudgeOrderRecord = {
    version: 1,
    sampleId: input.sampleId,
    api: input.api,
    run: input.run,
    order: input.order,
    candidateIsA: input.candidateIsA,
    isOriginalPrompt: false,
    promptSource: "judge",
    judgeModel: runConfig.judge.model,
    judgeReasoningEffort: judgeConfig.reasoningEffort,
    judgeResponseFormat: judgeConfig.responseFormat,
    judgeRuntimeSha256: judgeFingerprint.runtimeSha256,
    responseModel: result.responseModel,
    finishReason: result.finishReason,
    attempts: result.attempts,
    judgeRubricVersion: JUDGE_RUBRIC_VERSION,
    judgePromptSha256,
    pairSha256,
    rawContent: result.rawContent,
    assessment: result.value,
    usage: result.usage,
    elapsedMs: Date.now() - startedAt,
    createdAt: nowIso(),
  };
  await writeJsonAtomic(filePath, record);
  return record;
}

async function judgePair(input: {
  api: CompatApi;
  request: CompatRequest;
  referenceResponse: CompatResponse;
  subjectResponse: CompatResponse;
  referenceL1: L1Result;
  subjectL1: L1Result;
  sampleId: string;
  run: number;
  options: CliOptions;
}): Promise<PairEvaluation> {
  const order1 = await ensureJudgeOrder({
    api: input.api,
    request: input.request,
    sampleId: input.sampleId,
    run: input.run,
    order: "order1",
    candidateIsA: false,
    responseA: input.referenceResponse,
    responseB: input.subjectResponse,
    l1A: input.referenceL1,
    l1B: input.subjectL1,
    options: input.options,
  });
  const order2 = await ensureJudgeOrder({
    api: input.api,
    request: input.request,
    sampleId: input.sampleId,
    run: input.run,
    order: "order2",
    candidateIsA: true,
    responseA: input.subjectResponse,
    responseB: input.referenceResponse,
    l1A: input.subjectL1,
    l1B: input.referenceL1,
    options: input.options,
  });
  return combinePair(order1, order2);
}

function sampleEvaluationPath(tag: string, sampleId: string): string {
  return path.join(EVAL_DIR, tag, "samples", `${sampleId}.json`);
}

async function evaluateCandidateSample(
  sample: PlannedSample,
  options: CliOptions,
): Promise<SampleEvaluation> {
  const samplePath = sampleEvaluationPath(options.tag, sample.id);
  const promptHashes = await getPromptHashes();
  const promptSha256 = promptHashes[sample.api].sha256;
  const candidateRuntimeSha256 = await getCandidateRuntimeHash(
    await getCandidateConfig(),
  );
  const judgeFingerprint = options.judge
    ? await getJudgeFingerprint()
    : undefined;
  if (options.resume) {
    const existing = await readIfExists<SampleEvaluation>(samplePath);
    if (
      existing &&
      existing.split === options.split &&
      existing.judgeEnabled === options.judge &&
      existing.runs.length === options.runs &&
      existing.promptSha256 === promptSha256 &&
      existing.candidateRuntimeSha256 === candidateRuntimeSha256 &&
      existing.judgeRuntimeSha256 === judgeFingerprint?.runtimeSha256 &&
      existing.judgeRubricVersion === judgeFingerprint?.rubricVersion &&
      existing.judgePromptSha256 === judgeFingerprint?.promptSha256
    ) {
      return existing;
    }
  }

  const original = await readRawSample(sample.id);
  const request = validateRequest(sample.api, sample.request);
  const originalL1 = runL1(
    sample.api,
    request,
    original.response,
  );
  const runs: RunEvaluation[] = [];

  for (let run = 1; run <= options.runs; run += 1) {
    const candidate = await ensureCandidate(sample, run, options);
    const candidateL1 = runL1(
      sample.api,
      request,
      candidate.response,
    );
    let judge: PairEvaluation | undefined;
    if (options.judge) {
      judge = await judgePair({
        api: sample.api,
        request,
        referenceResponse: original.response,
        subjectResponse: candidate.response,
        referenceL1: originalL1,
        subjectL1: candidateL1,
        sampleId: sample.id,
        run,
        options,
      });
    }
    runs.push({
      run,
      candidatePath: candidateFilePath(sample.split, sample.id, run),
      originalPath: rawPath(sample.id),
      candidateL1,
      originalL1,
      judge,
    });
    console.log(
      `[candidate] ${sample.id} run=${run} l1=${candidateL1.ok ? "ok" : "FAIL"}${
        judge
          ? ` grade=${judge.primary.subjectGrade} gate=${judge.primary.subjectGatePass ? "pass" : "fail"} refGate=${judge.primary.referenceGatePass ? "pass" : "fail"}${judge.primary.keyDisagreement ? " DISAGREE" : ""}`
          : ""
      }`,
    );
  }

  const record: SampleEvaluation = {
    version: 1,
    sampleId: sample.id,
    api: sample.api,
    split: options.split,
    originalPath: rawPath(sample.id),
    judgeEnabled: options.judge,
    promptSha256,
    candidateRuntimeSha256,
    judgeRuntimeSha256: judgeFingerprint?.runtimeSha256,
    judgeRubricVersion: judgeFingerprint?.rubricVersion,
    judgePromptSha256: judgeFingerprint?.promptSha256,
    runs,
    createdAt: nowIso(),
  };
  await writeJsonAtomic(samplePath, record);
  return record;
}

async function evaluateReferencePair(input: {
  sampleId: string;
  api: CompatApi;
  referenceSampleId: string;
  subjectSampleId: string;
  options: CliOptions;
}): Promise<ReferencePairEvaluation> {
  const filePath = path.join(
    EVAL_DIR,
    input.options.tag,
    "samples",
    `${input.sampleId}.json`,
  );
  const judgeFingerprint = input.options.judge
    ? await getJudgeFingerprint()
    : undefined;
  if (input.options.resume) {
    const existing = await readIfExists<ReferencePairEvaluation>(filePath);
    if (
      existing &&
      existing.judgeEnabled === input.options.judge &&
      existing.referenceSampleId === input.referenceSampleId &&
      existing.subjectSampleId === input.subjectSampleId &&
      existing.judgeRuntimeSha256 === judgeFingerprint?.runtimeSha256 &&
      existing.judgeRubricVersion === judgeFingerprint?.rubricVersion &&
      existing.judgePromptSha256 === judgeFingerprint?.promptSha256
    ) {
      return existing;
    }
  }

  const reference = await readRawSample(input.referenceSampleId);
  const subject = await readRawSample(input.subjectSampleId);
  const request = validateRequest(input.api, reference.request);
  if (sha256(reference.request) !== sha256(subject.request)) {
    throw new Error(
      `reference pair request mismatch: ${input.referenceSampleId} vs ${input.subjectSampleId}`,
    );
  }
  const referenceL1 = runL1(input.api, request, reference.response);
  const subjectL1 = runL1(input.api, request, subject.response);
  const judge = input.options.judge
    ? await judgePair({
        api: input.api,
        request,
        referenceResponse: reference.response,
        subjectResponse: subject.response,
        referenceL1,
        subjectL1,
        sampleId: input.sampleId,
        run: 0,
        options: input.options,
      })
    : undefined;

  const record: ReferencePairEvaluation = {
    version: 1,
    sampleId: input.sampleId,
    api: input.api,
    referenceSampleId: input.referenceSampleId,
    subjectSampleId: input.subjectSampleId,
    referencePath: rawPath(input.referenceSampleId),
    subjectPath: rawPath(input.subjectSampleId),
    referenceL1,
    subjectL1,
    judgeEnabled: input.options.judge,
    judgeRuntimeSha256: judgeFingerprint?.runtimeSha256,
    judgeRubricVersion: judgeFingerprint?.rubricVersion,
    judgePromptSha256: judgeFingerprint?.promptSha256,
    judge,
    createdAt: nowIso(),
  };
  await writeJsonAtomic(filePath, record);
  console.log(
    `[reference-pair] ${input.sampleId}${
      judge
        ? ` grade=${judge.primary.subjectGrade} gate=${judge.primary.subjectGatePass ? "pass" : "fail"}${judge.primary.keyDisagreement ? " DISAGREE" : ""}`
        : ""
    }`,
  );
  return record;
}

function summarizeGrades(
  rows: Array<{
    l1Ok: boolean;
    subjectGatePass: boolean;
    referenceGatePass: boolean;
    subjectGrade: 0 | 1 | 2;
    keyDisagreement: boolean;
  }>,
): GradeStats {
  const evaluated = rows.length;
  const better = rows.filter((row) => row.subjectGrade === 2).length;
  const same = rows.filter((row) => row.subjectGrade === 1).length;
  const worse = rows.filter((row) => row.subjectGrade === 0).length;
  const atLeastSame = rows.filter(
    (row) =>
      row.l1Ok &&
      row.subjectGatePass &&
      row.subjectGrade >= 1,
  ).length;
  return {
    evaluated,
    better,
    same,
    worse,
    atLeastSame: binaryStats(atLeastSame, evaluated),
    l1Pass: binaryStats(
      rows.filter((row) => row.l1Ok).length,
      evaluated,
    ),
    subjectGatePass: binaryStats(
      rows.filter((row) => row.subjectGatePass).length,
      evaluated,
    ),
    referenceGateFailures: rows.filter(
      (row) => !row.referenceGatePass,
    ).length,
    keyDisagreements: rows.filter(
      (row) => row.keyDisagreement,
    ).length,
  };
}

function sampleWorstRows(samples: SampleEvaluation[]) {
  return samples
    .filter((sample) => sample.judgeEnabled)
    .map((sample) => {
      const rows = sample.runs.filter(
        (run): run is RunEvaluation & { judge: PairEvaluation } =>
          Boolean(run.judge),
      );
      if (rows.length !== sample.runs.length) {
        throw new Error(
          `sample ${sample.sampleId} has missing judge runs`,
        );
      }
      const l1Ok = rows.every((run) => run.candidateL1.ok);
      const subjectGatePass = rows.every(
        (run) => run.judge.primary.subjectGatePass,
      );
      const referenceGatePass = rows.every(
        (run) => run.judge.primary.referenceGatePass,
      );
      const subjectGrade = Math.min(
        ...rows.map((run) => run.judge.primary.subjectGrade),
      ) as 0 | 1 | 2;
      return {
        sampleId: sample.sampleId,
        api: sample.api,
        l1Ok,
        subjectGatePass,
        referenceGatePass,
        subjectGrade,
        keyDisagreement: rows.some(
          (run) => run.judge.primary.keyDisagreement,
        ),
      };
    });
}

function sampleSingleRunRows(samples: SampleEvaluation[]) {
  const rows: Array<{
    sampleId: string;
    api: CompatApi;
    run: number;
    l1Ok: boolean;
    subjectGatePass: boolean;
    referenceGatePass: boolean;
    subjectGrade: 0 | 1 | 2;
    keyDisagreement: boolean;
  }> = [];
  for (const sample of samples) {
    for (const run of sample.runs) {
      if (!run.judge) continue;
      rows.push({
        sampleId: sample.sampleId,
        api: sample.api,
        run: run.run,
        l1Ok: run.candidateL1.ok,
        subjectGatePass: run.judge.primary.subjectGatePass,
        referenceGatePass: run.judge.primary.referenceGatePass,
        subjectGrade: run.judge.primary.subjectGrade,
        keyDisagreement: run.judge.primary.keyDisagreement,
      });
    }
  }
  return rows;
}

function aggregateConstraintCoverage(
  samples: SampleEvaluation[],
): CoverageStats | undefined {
  const candidate = emptyCoverageBucket();
  const reference = emptyCoverageBucket();
  let assessmentCount = 0;

  for (const sample of samples) {
    if (sample.api !== "constraints") continue;
    for (const run of sample.runs) {
      if (!run.judge) continue;
      for (const order of run.judge.normalized) {
        const coverage = order.assessment.presetCoverage;
        if (!coverage) continue;
        assessmentCount += 1;
        const candidateCoverage = order.candidateIsA
          ? coverage.A
          : coverage.B;
        const referenceCoverage = order.candidateIsA
          ? coverage.B
          : coverage.A;
        accumulateCoverage(candidate, candidateCoverage);
        accumulateCoverage(reference, referenceCoverage);
      }
    }
  }
  if (assessmentCount === 0) return undefined;

  const toRates = (bucket: CoverageStats["candidate"]) => ({
    avoidCovered: Object.fromEntries(
      Object.entries(bucket.avoidCovered).map(([key, count]) => [
        key,
        count / assessmentCount,
      ]),
    ),
    avoidExact: Object.fromEntries(
      Object.entries(bucket.avoidExact).map(([key, count]) => [
        key,
        count / assessmentCount,
      ]),
    ),
    consistencyCovered: Object.fromEntries(
      Object.entries(bucket.consistencyCovered).map(([key, count]) => [
        key,
        count / assessmentCount,
      ]),
    ),
    consistencyExact: Object.fromEntries(
      Object.entries(bucket.consistencyExact).map(([key, count]) => [
        key,
        count / assessmentCount,
      ]),
    ),
  });

  return {
    assessmentCount,
    candidate: toRates(candidate),
    reference: toRates(reference),
  };
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const runners = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (true) {
        const current = nextIndex;
        nextIndex += 1;
        if (current >= items.length) return;
        results[current] = await worker(items[current], current);
      }
    },
  );
  await Promise.all(runners);
  return results;
}

function selectedApis(api: CompatApi | "all"): CompatApi[] {
  return api === "all"
    ? ["character", "timeline", "audio", "constraints"]
    : [api];
}

function selectCandidateSamples(options: CliOptions): PlannedSample[] {
  const matrix = buildSamplingMatrix();
  let samples = matrix.filter(
    (sample) =>
      sample.split === options.split &&
      (options.api === "all" || sample.api === options.api),
  );
  if (options.sampleId) {
    samples = samples.filter((sample) => sample.id === options.sampleId);
  }
  if (options.limit !== undefined) {
    const grouped = new Map<CompatApi, PlannedSample[]>();
    for (const sample of samples) {
      const list = grouped.get(sample.api) ?? [];
      list.push(sample);
      grouped.set(sample.api, list);
    }
    samples = [...grouped.values()].flatMap((list) =>
      list.slice(0, options.limit),
    );
  }
  return samples;
}

function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

function renderGradeStats(stats: GradeStats): string[] {
  return [
    `evaluated=${stats.evaluated}`,
    `atLeastSame=${formatRate(stats.atLeastSame.rate)} (${stats.atLeastSame.successes}/${stats.atLeastSame.n}, 95% CI ${formatRate(stats.atLeastSame.wilson95[0])}–${formatRate(stats.atLeastSame.wilson95[1])})`,
    `better=${stats.better} same=${stats.same} worse=${stats.worse}`,
    `L1=${formatRate(stats.l1Pass.rate)} subjectGate=${formatRate(stats.subjectGatePass.rate)} referenceGateFailures=${stats.referenceGateFailures}`,
    `keyDisagreements=${stats.keyDisagreements}`,
  ];
}

async function writeReport(
  options: CliOptions,
  report: Record<string, unknown>,
  markdown: string,
): Promise<string> {
  const jsonPath = path.join(EVAL_DIR, `${options.tag}.json`);
  const mdPath = path.join(EVAL_DIR, `${options.tag}.md`);
  await writeJsonAtomic(jsonPath, report);
  await mkdir(path.dirname(mdPath), { recursive: true });
  await import("node:fs/promises").then(({ writeFile }) =>
    writeFile(mdPath, markdown, "utf8"),
  );
  return jsonPath;
}

async function runBaselineOrRepeat(
  options: CliOptions,
): Promise<void> {
  if (options.split === "repeat") {
    if (!options.unseal || !options.promptFreeze) {
      throw new Error(
        "repeat evaluation is sealed until stage 5; pass --unseal --prompt-freeze FILE",
      );
    }
    await assertPromptFreeze(options.promptFreeze);
  }

  const matrix = buildSamplingMatrix();
  const apis = selectedApis(options.api);
  const pairs: Array<{
    sampleId: string;
    api: CompatApi;
    referenceSampleId: string;
    subjectSampleId: string;
  }> = [];

  if (options.split === "baseline") {
    for (const api of apis) {
      pairs.push({
        sampleId: `${api}-baseline-calibration`,
        api,
        referenceSampleId: `${api}-baseline-01`,
        subjectSampleId: `${api}-baseline-02`,
      });
    }
  } else {
    const repeats = matrix.filter(
      (sample) =>
        sample.split === "repeat" &&
        (options.api === "all" || sample.api === options.api),
    );
    for (const repeat of repeats) {
      pairs.push({
        sampleId: `${repeat.api}-repeat-calibration-${repeat.id.split("-").pop()}`,
        api: repeat.api,
        referenceSampleId: repeat.repeatOf!,
        subjectSampleId: repeat.id,
      });
    }
  }

  const selected =
    options.sampleId !== undefined
      ? pairs.filter(
          (pair) =>
            pair.sampleId === options.sampleId ||
            pair.subjectSampleId === options.sampleId,
        )
      : pairs;
  const limited =
    options.limit !== undefined
      ? selected.slice(0, options.limit)
      : selected;

  const evaluations = await mapLimit(
    limited,
    options.concurrency,
    (pair) =>
      evaluateReferencePair({
        sampleId: pair.sampleId,
        api: pair.api,
        referenceSampleId: pair.referenceSampleId,
        subjectSampleId: pair.subjectSampleId,
        options,
      }),
  );

  const rows = evaluations
    .filter(
      (evaluation): evaluation is ReferencePairEvaluation & {
        judge: PairEvaluation;
      } => Boolean(evaluation.judge),
    )
    .map((evaluation) => ({
      api: evaluation.api,
      l1Ok: evaluation.subjectL1.ok,
      subjectGatePass: evaluation.judge.primary.subjectGatePass,
      referenceGatePass: evaluation.judge.primary.referenceGatePass,
      subjectGrade: evaluation.judge.primary.subjectGrade,
      keyDisagreement: evaluation.judge.primary.keyDisagreement,
    }));
  const overall = summarizeGrades(rows);
  const byApi = Object.fromEntries(
    apis.map((api) => [
      api,
      summarizeGrades(rows.filter((row) => row.api === api)),
    ]),
  );

  const prompts = await getPromptHashes();
  const report = {
    version: 1,
    generatedAt: nowIso(),
    split: options.split,
    tag: options.tag,
    isOriginalPrompt: false,
    note:
      options.split === "baseline"
        ? "Baseline calibration compares two original outputs for the same request."
        : "Sealed repeat self-consistency compares a held-out original output with its repeat.",
    promptHashes: prompts,
    judgeModel: (await readRunConfig()).judge.model,
    judgeRubricVersion: JUDGE_RUBRIC_VERSION,
    judgePromptSha256: sha256(JUDGE_SYSTEM_PROMPT),
    overall,
    byApi,
  };
  const markdown = [
    `# ${options.split} 自一致性评估`,
    "",
    `- 标签：\`${options.tag}\``,
    `- 裁判评分表：\`${JUDGE_RUBRIC_VERSION}\``,
    `- 评估对数：${overall.evaluated}`,
    `- 至少同档：${formatRate(overall.atLeastSame.rate)}（${overall.atLeastSame.successes}/${overall.atLeastSame.n}，95% CI ${formatRate(overall.atLeastSame.wilson95[0])}–${formatRate(overall.atLeastSame.wilson95[1])}）`,
    `- 分布：better=${overall.better}, same=${overall.same}, worse=${overall.worse}`,
    `- L1 通过率：${formatRate(overall.l1Pass.rate)}`,
    `- 关键分歧：${overall.keyDisagreements}`,
    "",
  ].join("\n");
  const out = await writeReport(options, report, markdown);
  console.log(JSON.stringify({ report: out, overall }, null, 2));
}

async function runCandidateEvaluation(
  options: CliOptions,
): Promise<void> {
  if (options.split === "held_out") {
    if (!options.unseal || !options.promptFreeze) {
      throw new Error(
        "held_out evaluation requires --unseal --prompt-freeze FILE",
      );
    }
    await assertPromptFreeze(options.promptFreeze);
  }

  const samples = selectCandidateSamples(options);
  if (samples.length === 0) {
    throw new Error("no samples selected");
  }

  const evaluations = await mapLimit(
    samples,
    options.concurrency,
    (sample) => evaluateCandidateSample(sample, options),
  );

  const worstRows = sampleWorstRows(evaluations);
  const singleRows = sampleSingleRunRows(evaluations);
  const overallWorst = summarizeGrades(worstRows);
  const overallSingle = summarizeGrades(singleRows);
  const byApiWorst = Object.fromEntries(
    selectedApis(options.api).map((api) => [
      api,
      summarizeGrades(worstRows.filter((row) => row.api === api)),
    ]),
  );
  const byApiSingle = Object.fromEntries(
    selectedApis(options.api).map((api) => [
      api,
      summarizeGrades(singleRows.filter((row) => row.api === api)),
    ]),
  );
  const coverage = aggregateConstraintCoverage(evaluations);
  const prompts = await getPromptHashes();
  const runConfig = await readRunConfig();

  const report = {
    version: 1,
    generatedAt: nowIso(),
    split: options.split,
    tag: options.tag,
    isOriginalPrompt: false,
    model: {
      candidate: runConfig.candidate.model,
      judge: runConfig.judge.model,
      sameModelJudge:
        runConfig.candidate.model === runConfig.judge.model,
      candidateConfig: runConfig.candidate,
      judgeConfig: runConfig.judge,
    },
    promptHashes: prompts,
    judgeRubricVersion: JUDGE_RUBRIC_VERSION,
    judgePromptSha256: sha256(JUDGE_SYSTEM_PROMPT),
    runsPerSample: options.runs,
    judgeEnabled: options.judge,
    sampleCount: evaluations.length,
    overallWorstOfRuns: overallWorst,
    overallSingleRun: overallSingle,
    byApiWorstOfRuns: byApiWorst,
    byApiSingleRun: byApiSingle,
    constraintPresetCoverage: coverage,
    samples: evaluations.map((evaluation) => ({
      sampleId: evaluation.sampleId,
      api: evaluation.api,
      runs: evaluation.runs.map((run) => ({
        run: run.run,
        candidatePath: run.candidatePath,
        candidateL1: run.candidateL1,
        judge: run.judge
          ? {
              subjectGatePass: run.judge.primary.subjectGatePass,
              referenceGatePass: run.judge.primary.referenceGatePass,
              subjectGrade: run.judge.primary.subjectGrade,
              keyDisagreement: run.judge.primary.keyDisagreement,
              order1Summary: run.judge.order1.assessment.summary,
              order2Summary: run.judge.order2.assessment.summary,
              order1Violations: candidateGateViolations(run.judge.order1),
              order2Violations: candidateGateViolations(run.judge.order2),
              judgePaths: [
                judgeFilePath(options.tag, evaluation.sampleId, run.run, "order1"),
                judgeFilePath(options.tag, evaluation.sampleId, run.run, "order2"),
              ],
            }
          : null,
      })),
    })),
  };

  const lines = [
    `# ${options.split} 兼容评估`,
    "",
    `- 标签：\`${options.tag}\``,
    `- 候选模型：\`${runConfig.candidate.model}\`，\`reasoning_effort=${runConfig.candidate.reasoningEffort ?? "high"}\`，\`response_format=${runConfig.candidate.responseFormat}\``,
    `- 裁判模型：\`${runConfig.judge.model}\`，\`reasoning_effort=${runConfig.judge.reasoningEffort ?? "max"}\`，\`response_format=${runConfig.judge.responseFormat}\``,
    ...(runConfig.candidate.model === runConfig.judge.model
      ? [
          "- 裁判说明：裁判与候选同模型，是用户指定的同模型匿名交叉评估，不是异源盲评。",
        ]
      : []),
    `- 裁判评分表：\`${JUDGE_RUBRIC_VERSION}\``,
    `- 样本数：${evaluations.length}，每样本生成 ${options.runs} 次`,
    `- 提示词 SHA-256：`,
    ...Object.entries(prompts).map(
      ([api, value]) => `  - ${api}: \`${value.sha256}\``,
    ),
    "",
    "## 双跑取较差（主口径）",
    ...renderGradeStats(overallWorst).map((line) => `- ${line}`),
    "",
    "## 单跑统计",
    ...renderGradeStats(overallSingle).map((line) => `- ${line}`),
    "",
    "## 分接口（双跑取较差）",
    ...Object.entries(byApiWorst).flatMap(([api, stats]) => [
      `### ${api}`,
      ...renderGradeStats(stats).map((line) => `- ${line}`),
      "",
    ]),
  ];
  if (coverage) {
    lines.push("## 重点约束预设覆盖", "");
    for (const label of AVOID_PRESETS) {
      lines.push(
        `- ${label}：候选 ${formatRate(coverage.candidate.avoidCovered[label])} / 原站 ${formatRate(coverage.reference.avoidCovered[label])}`,
      );
    }
    for (const label of CONSISTENCY_PRESETS) {
      lines.push(
        `- ${label}：候选 ${formatRate(coverage.candidate.consistencyCovered[label])} / 原站 ${formatRate(coverage.reference.consistencyCovered[label])}`,
      );
    }
    lines.push("");
  }

  const out = await writeReport(options, report, `${lines.join("\n")}\n`);
  console.log(
    JSON.stringify(
      {
        report: out,
        sampleCount: evaluations.length,
        overallWorstOfRuns: overallWorst,
        overallSingleRun: overallSingle,
        byApiWorstOfRuns: byApiWorst,
        keyDisagreements: overallWorst.keyDisagreements,
      },
      null,
      2,
    ),
  );
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.split === "baseline" || options.split === "repeat") {
    await runBaselineOrRepeat(options);
  } else {
    await runCandidateEvaluation(options);
  }
}

main().catch((error) => {
  console.error(
    `[fatal] ${error instanceof Error ? error.stack ?? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
