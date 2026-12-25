export type CompatResponseFormat = "json_object" | "json_schema" | "none";
export type CompatReasoningEffort = "low" | "medium" | "high" | "max";

export interface CompatRuntimeConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxTokens: number;
  temperature: number;
  topP?: number;
  seed?: number;
  responseFormat: CompatResponseFormat;
  reasoningEffort?: CompatReasoningEffort;
}

export interface CompatUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface CompatJsonSchema {
  name: string;
  schema: Record<string, unknown>;
}

export interface GenerateJsonInput<T> {
  systemPrompt: string;
  userPrompt: string;
  validate: (value: unknown) => T;
  schema?: CompatJsonSchema;
  temperatureOverride?: number;
  maxTokensOverride?: number;
}

export interface GenerateJsonResult<T> {
  value: T;
  usage: CompatUsage;
  attempts: number;
  requestedModel: string;
  responseModel?: string;
  finishReason?: string;
  rawContent?: string;
}

export type FetchLike = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

export class CompatConfigError extends Error {
  readonly code = "AI_COMPAT_CONFIG_INVALID";

  constructor(message: string) {
    super(message);
    this.name = "CompatConfigError";
  }
}

export class CompatProviderError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly retryable: boolean;
  readonly attempts?: number;

  constructor(
    code: string,
    message: string,
    options: {
      status?: number;
      retryable?: boolean;
      attempts?: number;
      cause?: unknown;
    } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "CompatProviderError";
    this.code = code;
    this.status = options.status;
    this.retryable = options.retryable ?? false;
    this.attempts = options.attempts;
  }
}

function parseNumberEnv(
  value: string | undefined,
  fallback: number,
  name: string,
): number {
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new CompatConfigError(`${name} must be a finite number`);
  }
  return parsed;
}

function parseOptionalNumberEnv(
  value: string | undefined,
  name: string,
): number | undefined {
  if (value === undefined || value === "") return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new CompatConfigError(`${name} must be a finite number`);
  }
  return parsed;
}

function parseResponseFormat(
  value: string | undefined,
): CompatResponseFormat {
  if (!value) return "json_schema";
  if (
    value === "json_object" ||
    value === "json_schema" ||
    value === "none"
  ) {
    return value;
  }
  throw new CompatConfigError(
    "AI_COMPAT_RESPONSE_FORMAT must be json_object, json_schema, or none",
  );
}

function parseReasoningEffort(
  value: string | undefined,
  fallback: CompatReasoningEffort | undefined,
): CompatReasoningEffort | undefined {
  if (value === undefined || value === "") return fallback;
  if (value === "none") return undefined;
  if (
    value === "low" ||
    value === "medium" ||
    value === "high" ||
    value === "max"
  ) {
    return value;
  }
  throw new CompatConfigError(
    "AI_COMPAT_REASONING_EFFORT must be low, medium, high, max, or none",
  );
}

export function isCompatModeEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.AI_COMPAT_MODE === "on";
}

export function readCompatConfig(
  env: Record<string, string | undefined> = process.env,
): CompatRuntimeConfig {
  const baseUrl = env.AI_COMPAT_API_BASE?.trim();
  const apiKey =
    env.AI_COMPAT_API_KEY?.trim() || env.XYCAI_API_KEY?.trim();
  const model = env.AI_COMPAT_MODEL?.trim();

  if (!baseUrl) throw new CompatConfigError("AI_COMPAT_API_BASE is required");
  if (!apiKey) throw new CompatConfigError("AI_COMPAT_API_KEY is required");
  if (!model) throw new CompatConfigError("AI_COMPAT_MODEL is required");

  const maxTokens = parseNumberEnv(
    env.AI_COMPAT_MAX_TOKENS,
    32768,
    "AI_COMPAT_MAX_TOKENS",
  );
  const timeoutMs = parseNumberEnv(
    env.AI_COMPAT_TIMEOUT_MS,
    120000,
    "AI_COMPAT_TIMEOUT_MS",
  );
  const temperature = parseNumberEnv(
    env.AI_COMPAT_TEMPERATURE,
    0.2,
    "AI_COMPAT_TEMPERATURE",
  );

  if (maxTokens <= 0) {
    throw new CompatConfigError("AI_COMPAT_MAX_TOKENS must be positive");
  }
  if (timeoutMs <= 0) {
    throw new CompatConfigError("AI_COMPAT_TIMEOUT_MS must be positive");
  }
  if (temperature < 0 || temperature > 2) {
    throw new CompatConfigError("AI_COMPAT_TEMPERATURE must be between 0 and 2");
  }

  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    apiKey,
    model,
    timeoutMs,
    maxTokens,
    temperature,
    topP: parseOptionalNumberEnv(
      env.AI_COMPAT_TOP_P,
      "AI_COMPAT_TOP_P",
    ),
    seed: parseOptionalNumberEnv(env.AI_COMPAT_SEED, "AI_COMPAT_SEED"),
    responseFormat: parseResponseFormat(env.AI_COMPAT_RESPONSE_FORMAT),
    reasoningEffort: parseReasoningEffort(
      env.AI_COMPAT_REASONING_EFFORT?.trim(),
      "high",
    ),
  };
}

function emptyUsage(): CompatUsage {
  return { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
}

function addUsage(target: CompatUsage, value: unknown): void {
  if (!value || typeof value !== "object") return;
  const usage = value as Record<string, unknown>;
  const promptTokens = Number(usage.prompt_tokens ?? 0);
  const completionTokens = Number(usage.completion_tokens ?? 0);
  const totalTokens = Number(
    usage.total_tokens ?? promptTokens + completionTokens,
  );
  if (Number.isFinite(promptTokens)) target.promptTokens += promptTokens;
  if (Number.isFinite(completionTokens)) {
    target.completionTokens += completionTokens;
  }
  if (Number.isFinite(totalTokens)) target.totalTokens += totalTokens;
}

function extractMessageContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === "string") return part;
        if (
          part &&
          typeof part === "object" &&
          typeof (part as { text?: unknown }).text === "string"
        ) {
          return (part as { text: string }).text;
        }
        return "";
      })
      .join("");
  }
  return "";
}

export function parseJsonObject(content: string): Record<string, unknown> {
  let text = content.replace(/^\uFEFF/, "").trim();
  if (text.startsWith("```")) {
    const firstNewline = text.indexOf("\n");
    if (firstNewline >= 0) text = text.slice(firstNewline + 1);
    text = text.replace(/```\s*$/, "").trim();
  }

  const attempts = [text];
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    attempts.push(text.slice(firstBrace, lastBrace + 1));
  }

  let lastError: unknown;
  for (const candidate of attempts) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("expected a JSON object");
      }
      return parsed as Record<string, unknown>;
    } catch (error) {
      lastError = error;
    }
  }

  throw new CompatProviderError(
    "AI_COMPAT_OUTPUT_INVALID",
    "model response was not a valid JSON object",
    { retryable: true, cause: lastError },
  );
}

function errorMessageFromBody(text: string): string {
  try {
    const body = JSON.parse(text) as { error?: { message?: unknown } | string };
    if (body.error && typeof body.error === "object") {
      if (typeof body.error.message === "string") return body.error.message;
    }
    if (typeof body.error === "string") return body.error;
  } catch {
    // Keep a short raw body below when it is not JSON.
  }
  return text.slice(0, 500) || "upstream returned an empty error body";
}

function buildRetrySuffix(error: unknown): string {
  const detail =
    error instanceof Error
      ? error.message.replace(/\s+/g, " ").trim().slice(0, 800)
      : "";
  const diagnosis = detail
    ? `上一次输出未通过校验：${detail}。请针对上述问题完整重写，并核对全部硬约束。`
    : "上一次输出未通过 JSON 或 Schema 校验。请重新输出，并核对全部硬约束。";
  return `\n\n${diagnosis}\n只返回一个符合 JSON Schema 的合法 JSON 对象，不要添加 Markdown 代码围栏或额外说明。`;
}

export class OpenAICompatibleClient {
  private readonly config: CompatRuntimeConfig;
  private readonly fetchImpl: FetchLike;

  constructor(
    config: CompatRuntimeConfig,
    options: { fetchImpl?: FetchLike } = {},
  ) {
    this.config = config;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async generateJson<T>(input: GenerateJsonInput<T>): Promise<GenerateJsonResult<T>> {
    const totalUsage = emptyUsage();
    let lastError: unknown;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const retrySuffix = attempt === 1 ? "" : buildRetrySuffix(lastError);
      const completion = await this.requestCompletion(
        input.systemPrompt,
        `${input.userPrompt}${retrySuffix}`,
        input,
      );
      addUsage(totalUsage, completion.body.usage);

      const finishReason = completion.finishReason;
      if (finishReason === "length") {
        throw new CompatProviderError(
          "AI_COMPAT_TRUNCATED",
          "model output reached max_tokens and was truncated",
          { attempts: attempt },
        );
      }

      if (!completion.content) {
        lastError = new Error("model returned empty content");
        continue;
      }

      try {
        const parsed = parseJsonObject(completion.content);
        const value = input.validate(parsed);
        return {
          value,
          usage: totalUsage,
          attempts: attempt,
          requestedModel: this.config.model,
          responseModel: completion.responseModel,
          finishReason,
          rawContent: completion.content,
        };
      } catch (error) {
        lastError = error;
      }
    }

    throw new CompatProviderError(
      "AI_COMPAT_OUTPUT_INVALID",
      "model output failed validation after one retry",
      { attempts: 2, retryable: false, cause: lastError },
    );
  }

  private async requestCompletion<T>(
    systemPrompt: string,
    userPrompt: string,
    input: GenerateJsonInput<T>,
  ): Promise<{
    body: Record<string, unknown>;
    finishReason?: string;
    content: string;
    responseModel?: string;
  }> {
    const responseFormat = this.buildResponseFormat(input.schema);
    const body: Record<string, unknown> = {
      model: this.config.model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: input.temperatureOverride ?? this.config.temperature,
      max_tokens: input.maxTokensOverride ?? this.config.maxTokens,
      stream: false,
    };
    if (this.config.topP !== undefined) body.top_p = this.config.topP;
    if (this.config.seed !== undefined) body.seed = this.config.seed;
    if (responseFormat !== undefined) body.response_format = responseFormat;
    if (this.config.reasoningEffort !== undefined) {
      body.reasoning_effort = this.config.reasoningEffort;
    }

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === "AbortError" || error.name === "TimeoutError");
      throw new CompatProviderError(
        isTimeout ? "AI_COMPAT_TIMEOUT" : "AI_COMPAT_UPSTREAM_ERROR",
        isTimeout ? "model request timed out" : "model request failed",
        { retryable: false, cause: error },
      );
    }

    const text = await response.text();
    if (!response.ok) {
      throw new CompatProviderError(
        "AI_COMPAT_UPSTREAM_ERROR",
        `model request failed with HTTP ${response.status}: ${errorMessageFromBody(text)}`,
        { status: response.status, retryable: false },
      );
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch (error) {
      throw new CompatProviderError(
        "AI_COMPAT_UPSTREAM_ERROR",
        "model gateway returned non-JSON body",
        { status: response.status, retryable: false, cause: error },
      );
    }

    const choices = Array.isArray(parsed.choices) ? parsed.choices : [];
    const choice = choices[0] as
      | {
          finish_reason?: unknown;
          message?: { content?: unknown };
        }
      | undefined;
    const finishReason =
      typeof choice?.finish_reason === "string" ? choice.finish_reason : undefined;
    const content = extractMessageContent(choice?.message?.content);
    const responseModel =
      typeof parsed.model === "string" ? parsed.model : undefined;

    return { body: parsed, finishReason, content, responseModel };
  }

  private buildResponseFormat(
    schema: CompatJsonSchema | undefined,
  ): Record<string, unknown> | undefined {
    switch (this.config.responseFormat) {
      case "none":
        return undefined;
      case "json_object":
        return { type: "json_object" };
      case "json_schema":
        if (!schema) {
          throw new CompatConfigError(
            "AI_COMPAT_RESPONSE_FORMAT=json_schema requires a schema for this call",
          );
        }
        return {
          type: "json_schema",
          json_schema: {
            name: schema.name,
            schema: schema.schema,
            strict: true,
          },
        };
    }
  }
}
