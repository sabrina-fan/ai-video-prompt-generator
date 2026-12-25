import {
  OpenAICompatibleClient,
  readCompatConfig,
  type CompatRuntimeConfig,
  type CompatReasoningEffort,
  type CompatResponseFormat,
  type CompatUsage,
  type FetchLike,
  type GenerateJsonInput,
  type GenerateJsonResult,
} from "./providers.ts";

export interface CompatClient {
  generateJson<T>(
    input: GenerateJsonInput<T>,
  ): Promise<GenerateJsonResult<T>>;
}

export interface CompatGenerationOptions {
  config?: CompatRuntimeConfig;
  client?: CompatClient;
  fetchImpl?: FetchLike;
}

export interface GenerationMeta {
  promptSource: "behavior-compat";
  promptVersion: string;
  requestedModel: string;
  responseModel?: string;
  attempts: number;
  finishReason?: string;
  reasoningEffort?: CompatReasoningEffort;
  responseFormat: CompatResponseFormat;
  usage: CompatUsage;
  elapsedMs: number;
  rawContent?: string;
}

export interface CompatGenerationResult<T> {
  response: T;
  meta: GenerationMeta;
}

export function resolveCompatRuntime(
  options: CompatGenerationOptions,
  promptVersion: string,
  startedAt: number,
): {
  client: CompatClient;
  model: string;
  buildMeta: <T>(result: GenerateJsonResult<T>) => GenerationMeta;
} {
  const config = options.config ?? readCompatConfig();
  const client =
    options.client ??
    new OpenAICompatibleClient(config, { fetchImpl: options.fetchImpl });
  const model = config.model;

  return {
    client,
    model,
    buildMeta: <T>(result: GenerateJsonResult<T>): GenerationMeta => {
      const meta: GenerationMeta = {
        promptSource: "behavior-compat",
        promptVersion,
        requestedModel: result.requestedModel || model,
        responseModel: result.responseModel,
        attempts: result.attempts,
        finishReason: result.finishReason,
        responseFormat: config.responseFormat,
        usage: result.usage,
        elapsedMs: Date.now() - startedAt,
        rawContent: result.rawContent,
      };
      if (config.reasoningEffort !== undefined) {
        meta.reasoningEffort = config.reasoningEffort;
      }
      return meta;
    },
  };
}
