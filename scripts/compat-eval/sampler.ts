import { access, readFile } from "node:fs/promises";
import path from "node:path";
import {
  validateRequest,
  validateResponse,
  type CompatResponse,
} from "../../src/lib/server/compat-ai/contracts.ts";
import {
  BEHAVIOR_DIR,
  BUDGET_LEDGER_PATH,
  HELD_OUT_PATH,
  MANIFEST_PATH,
  MATRIX_PATH,
  RAW_DIR,
  createOrReadBudgetLedger,
  finishOriginalCall,
  nowIso,
  readJson,
  readRunConfig,
  reserveOriginalCall,
  sha256,
  sleep,
  writeJsonAtomic,
} from "./common.ts";
import {
  buildSamplingMatrix,
  matrixSummary,
  validateSamplingMatrix,
  type PlannedSample,
  type SampleSplit,
} from "./matrix.ts";

interface RawSampleRecord {
  version: 1;
  sampleId: string;
  api: string;
  endpoint: string;
  split: SampleSplit;
  sealed: boolean;
  repeatOf?: string;
  isOriginalPrompt: false;
  source: "live-black-box-sample";
  variables: string[];
  request: unknown;
  requestHash: string;
  sampledAt: string;
  elapsedMs: number;
  status: number;
  statusText: string;
  contentType: string;
  responseText: string;
  response: CompatResponse;
  responseHash: string;
  validation: { ok: true };
}

interface ManifestEntry {
  sampleId: string;
  api: string;
  endpoint: string;
  split: SampleSplit;
  sealed: boolean;
  repeatOf?: string;
  order: number;
  variables: string[];
  requestHash: string;
  responseHash?: string;
  rawPath?: string;
  status: "completed" | "failed";
  error?: string;
}

interface SamplingManifest {
  version: 1;
  generatedAt: string;
  isOriginalPrompt: false;
  note: string;
  matrixSummary: ReturnType<typeof matrixSummary>;
  entries: ManifestEntry[];
}

interface HeldOutRecord {
  version: 1;
  createdAt: string;
  isOriginalPrompt: false;
  note: string;
  entries: Array<{
    sampleId: string;
    api: string;
    split: "held_out" | "repeat";
    repeatOf?: string;
    requestHash: string;
    responseHash: string;
    rawPath: string;
  }>;
  contentHash: string;
}

interface CliOptions {
  dryRun: boolean;
  allowReserve: boolean;
  phase: SampleSplit | "all";
  limit?: number;
}

function parseArgs(argv: string[]): CliOptions {
  let dryRun = true;
  let allowReserve = false;
  let phase: SampleSplit | "all" = "all";
  let limit: number | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--live") {
      dryRun = false;
    } else if (arg === "--allow-reserve") {
      allowReserve = true;
    } else if (arg === "--phase") {
      const value = argv[index + 1];
      index += 1;
      if (
        value !== "baseline" &&
        value !== "train" &&
        value !== "dev" &&
        value !== "held_out" &&
        value !== "repeat" &&
        value !== "all"
      ) {
        throw new Error(`invalid --phase value: ${value}`);
      }
      phase = value;
    } else if (arg === "--limit") {
      const value = Number(argv[index + 1]);
      index += 1;
      if (!Number.isInteger(value) || value <= 0) {
        throw new Error("--limit must be a positive integer");
      }
      limit = value;
    } else if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return { dryRun, allowReserve, phase, limit };
}

function printHelp(): void {
  console.log(`Usage:
  node scripts/compat-eval/sampler.ts --dry-run
  node scripts/compat-eval/sampler.ts --live [--phase baseline|train|dev|held_out|repeat|all] [--limit N] [--allow-reserve]

Defaults:
  --dry-run is used when neither --dry-run nor --live is passed.
  --phase defaults to all.
  The planned cap is 128 calls; --allow-reserve raises the cap to 144.
  Requests are serial and separated by at least 2 seconds.`);
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function rawPathFor(sampleId: string): string {
  return path.join(RAW_DIR, `${sampleId}.json`);
}

async function isSampleCompleted(sampleId: string): Promise<boolean> {
  const rawPath = rawPathFor(sampleId);
  if (!(await fileExists(rawPath))) return false;
  try {
    const record = await readJson<RawSampleRecord>(rawPath);
    return record.validation?.ok === true && record.status === 200;
  } catch {
    return false;
  }
}

function selectedForPhase(
  sample: PlannedSample,
  phase: SampleSplit | "all",
): boolean {
  return phase === "all" || sample.split === phase;
}

async function loadManifest(
  matrix: PlannedSample[],
): Promise<SamplingManifest> {
  try {
    return await readJson<SamplingManifest>(MANIFEST_PATH);
  } catch {
    return {
      version: 1,
      generatedAt: nowIso(),
      isOriginalPrompt: false,
      note: "Black-box samples from the public site. These files contain requests and outputs, not server system prompts.",
      matrixSummary: matrixSummary(matrix),
      entries: [],
    };
  }
}

function updateManifestEntry(
  manifest: SamplingManifest,
  entry: ManifestEntry,
): void {
  const index = manifest.entries.findIndex(
    (item) => item.sampleId === entry.sampleId,
  );
  if (index >= 0) {
    manifest.entries[index] = entry;
  } else {
    manifest.entries.push(entry);
  }
  manifest.entries.sort((left, right) => left.order - right.order);
}

async function writeHeldOutSealIfReady(
  matrix: PlannedSample[],
  manifest: SamplingManifest,
): Promise<void> {
  const sealedSamples = matrix.filter((sample) => sample.sealed);
  const complete = sealedSamples.every((sample) =>
    manifest.entries.some(
      (entry) =>
        entry.sampleId === sample.id &&
        entry.status === "completed" &&
        entry.responseHash &&
        entry.rawPath,
    ),
  );
  if (!complete) return;
  if (await fileExists(HELD_OUT_PATH)) return;

  const entries = sealedSamples.map((sample) => {
    const entry = manifest.entries.find(
      (item) => item.sampleId === sample.id,
    )!;
    return {
      sampleId: sample.id,
      api: sample.api,
      split: sample.split as "held_out" | "repeat",
      repeatOf: sample.repeatOf,
      requestHash: entry.requestHash,
      responseHash: entry.responseHash!,
      rawPath: entry.rawPath!,
    };
  });
  const record: HeldOutRecord = {
    version: 1,
    createdAt: nowIso(),
    isOriginalPrompt: false,
    note: "Frozen held-out requests and repeat responses. Do not read during the baseline calibration phase.",
    entries,
    contentHash: sha256(entries),
  };
  await writeJsonAtomic(HELD_OUT_PATH, record);
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

async function runDryRun(options: CliOptions): Promise<void> {
  const matrix = buildSamplingMatrix();
  validateSamplingMatrix(matrix);
  const config = await readRunConfig();
  await writeJsonAtomic(MATRIX_PATH, {
    version: 1,
    generatedAt: nowIso(),
    isOriginalPrompt: false,
    planned: config.originalCalls.planned,
    hardCap: config.originalCalls.hardCap,
    reserve: config.originalCalls.reserve,
    minDelayMs: config.originalCalls.minDelayMs,
    timeoutMs: config.originalCalls.timeoutMs,
    samples: matrix,
  });

  const summary = matrixSummary(matrix);
  console.log(
    JSON.stringify(
      {
        mode: "dry-run",
        networkCalls: 0,
        plannedCap: config.originalCalls.planned,
        hardCap: config.originalCalls.hardCap,
        reserve: config.originalCalls.reserve,
        minDelayMs: config.originalCalls.minDelayMs,
        timeoutMs: config.originalCalls.timeoutMs,
        phase: options.phase,
        limit: options.limit ?? null,
        summary,
        matrixPath: MATRIX_PATH,
      },
      null,
      2,
    ),
  );
}

async function runLive(options: CliOptions): Promise<number> {
  const config = await readRunConfig();
  const matrix = buildSamplingMatrix();
  validateSamplingMatrix(matrix);
  await writeJsonAtomic(MATRIX_PATH, {
    version: 1,
    generatedAt: nowIso(),
    isOriginalPrompt: false,
    planned: config.originalCalls.planned,
    hardCap: config.originalCalls.hardCap,
    reserve: config.originalCalls.reserve,
    minDelayMs: config.originalCalls.minDelayMs,
    timeoutMs: config.originalCalls.timeoutMs,
    samples: matrix,
  });
  await createOrReadBudgetLedger();

  const manifest = await loadManifest(matrix);
  const scheduled = matrix.filter((sample) =>
    selectedForPhase(sample, options.phase),
  );
  let executed = 0;
  let lastFinishedAt = 0;

  for (const sample of scheduled) {
    if (options.limit !== undefined && executed >= options.limit) break;
    if (await isSampleCompleted(sample.id)) {
      console.log(`[skip] ${sample.id} already collected`);
      continue;
    }

    const request = validateRequest(sample.api, sample.request);
    const requestHash = sha256(request);
    const ledgerBefore = await createOrReadBudgetLedger();
    const cap = options.allowReserve
      ? ledgerBefore.original.hardCap
      : ledgerBefore.original.planned;
    if (ledgerBefore.original.used >= cap) {
      console.error(
        `[stop] original sampling budget exhausted: ${ledgerBefore.original.used}/${cap}`,
      );
      return 1;
    }

    const elapsedSinceLast = Date.now() - lastFinishedAt;
    if (lastFinishedAt > 0 && elapsedSinceLast < config.originalCalls.minDelayMs) {
      await sleep(config.originalCalls.minDelayMs - elapsedSinceLast);
    }

    const attemptId = `${sample.id}-attempt-${ledgerBefore.original.used + 1}`;
    await reserveOriginalCall({
      id: attemptId,
      api: sample.api,
      endpoint: sample.endpoint,
      split: sample.split,
      sampleId: sample.id,
      requestHash,
      allowReserve: options.allowReserve,
    });

    const url = `${config.siteBaseUrl.replace(/\/+$/, "")}${sample.endpoint}`;
    const startedAt = Date.now();
    let rawRecord: RawSampleRecord | undefined;
    let errorMessage: string | undefined;
    let httpStatus: number | undefined;
    let responseHash: string | undefined;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Origin: config.siteBaseUrl.replace(/\/+$/, ""),
          Referer: `${config.siteBaseUrl.replace(/\/+$/, "")}/`,
          "User-Agent": "compat-eval-sampler/1.0",
        },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(config.originalCalls.timeoutMs),
      });
      httpStatus = response.status;
      const responseText = await response.text();
      const contentType = response.headers.get("content-type") ?? "";
      const elapsedMs = Date.now() - startedAt;

      if (response.status !== 200) {
        throw new Error(`unexpected HTTP status ${response.status}`);
      }
      if (!contentType.toLowerCase().includes("application/json")) {
        throw new Error(`unexpected content-type: ${contentType || "(empty)"}`);
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(responseText);
      } catch {
        throw new Error("response body is not valid JSON");
      }
      const validated = validateResponse(sample.api, parsed);
      if (!validated.success) {
        throw new Error(
          `unexpected error response: ${validated.code ?? "UNKNOWN"}: ${validated.error}`,
        );
      }
      responseHash = sha256(responseText);
      rawRecord = {
        version: 1,
        sampleId: sample.id,
        api: sample.api,
        endpoint: sample.endpoint,
        split: sample.split,
        sealed: sample.sealed,
        repeatOf: sample.repeatOf,
        isOriginalPrompt: false,
        source: "live-black-box-sample",
        variables: sample.variables,
        request,
        requestHash,
        sampledAt: nowIso(),
        elapsedMs,
        status: response.status,
        statusText: response.statusText,
        contentType,
        responseText,
        response: validated,
        responseHash,
        validation: { ok: true },
      };
      await writeJsonAtomic(rawPathFor(sample.id), rawRecord);
      updateManifestEntry(manifest, {
        sampleId: sample.id,
        api: sample.api,
        endpoint: sample.endpoint,
        split: sample.split,
        sealed: sample.sealed,
        repeatOf: sample.repeatOf,
        order: sample.order,
        variables: sample.variables,
        requestHash,
        responseHash,
        rawPath: rawPathFor(sample.id),
        status: "completed",
      });
      await finishOriginalCall(attemptId, {
        status: "succeeded",
        httpStatus: response.status,
        elapsedMs,
        responseHash,
      });
      manifest.generatedAt = nowIso();
      await writeJsonAtomic(MANIFEST_PATH, manifest);
      console.log(
        `[ok ${sample.order.toString().padStart(3, "0")}/128] ${sample.id} status=${response.status} elapsed=${elapsedMs}ms hash=${responseHash.slice(0, 12)}`,
      );
    } catch (error) {
      errorMessage = describeError(error);
      const elapsedMs = Date.now() - startedAt;
      await finishOriginalCall(attemptId, {
        status: httpStatus === 200 ? "invalid" : "failed",
        httpStatus,
        elapsedMs,
        responseHash,
        error: errorMessage,
      });
      updateManifestEntry(manifest, {
        sampleId: sample.id,
        api: sample.api,
        endpoint: sample.endpoint,
        split: sample.split,
        sealed: sample.sealed,
        repeatOf: sample.repeatOf,
        order: sample.order,
        variables: sample.variables,
        requestHash,
        responseHash,
        rawPath: rawRecord ? rawPathFor(sample.id) : undefined,
        status: "failed",
        error: errorMessage,
      });
      await materializeFailureRecord(sample, {
        request,
        requestHash,
        attemptId,
        errorMessage,
        httpStatus,
        elapsedMs,
      });
      manifest.generatedAt = nowIso();
      await writeJsonAtomic(MANIFEST_PATH, manifest);
      console.error(
        `[stop] ${sample.id} failed: ${errorMessage}. No further requests were sent.`,
      );
      return 1;
    } finally {
      lastFinishedAt = Date.now();
    }
    executed += 1;
  }

  await writeHeldOutSealIfReady(matrix, manifest);
  const ledger = await createOrReadBudgetLedger();
  console.log(
    JSON.stringify(
      {
        mode: "live",
        phase: options.phase,
        executed,
        originalUsed: ledger.original.used,
        plannedCap: ledger.original.planned,
        hardCap: ledger.original.hardCap,
        manifestPath: MANIFEST_PATH,
        rawDirectory: RAW_DIR,
        heldOutSeal: (await fileExists(HELD_OUT_PATH))
          ? HELD_OUT_PATH
          : null,
      },
      null,
      2,
    ),
  );
  return 0;
}

async function materializeFailureRecord(
  sample: PlannedSample,
  details: {
    request: unknown;
    requestHash: string;
    attemptId: string;
    errorMessage: string;
    httpStatus?: number;
    elapsedMs: number;
  },
): Promise<void> {
  const failurePath = path.join(
    BEHAVIOR_DIR,
    "failures",
    `${sample.id}.json`,
  );
  await writeJsonAtomic(failurePath, {
    version: 1,
    sampleId: sample.id,
    attemptId: details.attemptId,
    api: sample.api,
    split: sample.split,
    isOriginalPrompt: false,
    request: details.request,
    requestHash: details.requestHash,
    httpStatus: details.httpStatus,
    elapsedMs: details.elapsedMs,
    error: details.errorMessage,
    failedAt: nowIso(),
  });
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.dryRun) {
    await runDryRun(options);
    return;
  }
  const exitCode = await runLive(options);
  process.exitCode = exitCode;
}

main().catch((error) => {
  console.error(`[fatal] ${describeError(error)}`);
  process.exitCode = 1;
});
