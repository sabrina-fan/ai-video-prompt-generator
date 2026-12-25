import { originalApiUnavailable } from "../original-api-unavailable.ts";
import { generateAudioCompat } from "./audio.ts";
import { generateCharacterCompat } from "./character.ts";
import { generateConstraintsCompat } from "./constraints.ts";
import {
  ContractError,
  validateRequest,
  type AudioRequest,
  type CharacterRequest,
  type CompatApi,
  type CompatRequest,
  type CompatResponse,
  type ConstraintsRequest,
  type TimelineRequest,
} from "./contracts.ts";
import { generateTimelineCompat } from "./timeline.ts";
import {
  CompatConfigError,
  CompatProviderError,
  isCompatModeEnabled,
} from "./providers.ts";
import { PROMPT_VERSION as AUDIO_PROMPT_VERSION } from "./prompts/audio.ts";
import { PROMPT_VERSION as CHARACTER_PROMPT_VERSION } from "./prompts/character.ts";
import { PROMPT_VERSION as CONSTRAINTS_PROMPT_VERSION } from "./prompts/constraints.ts";
import { PROMPT_VERSION as TIMELINE_PROMPT_VERSION } from "./prompts/timeline.ts";
import type { CompatGenerationResult } from "./runtime.ts";

const ENDPOINTS: Record<CompatApi, string> = {
  character: "/api/generate-character",
  timeline: "/api/generate-timeline",
  audio: "/api/generate-audio",
  constraints: "/api/generate-constraints",
};

const PROMPT_VERSIONS: Record<CompatApi, string> = {
  character: CHARACTER_PROMPT_VERSION,
  timeline: TIMELINE_PROMPT_VERSION,
  audio: AUDIO_PROMPT_VERSION,
  constraints: CONSTRAINTS_PROMPT_VERSION,
};

function errorResponse(
  endpoint: string,
  status: number,
  code: string,
  error: string,
): Response {
  return Response.json(
    { success: false, code, error, endpoint },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function logEvent(
  level: "info" | "error",
  payload: Record<string, unknown>,
): void {
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else {
    console.info(line);
  }
}

async function generate(
  api: CompatApi,
  request: CompatRequest,
): Promise<CompatGenerationResult<CompatResponse>> {
  switch (api) {
    case "character":
      return generateCharacterCompat(request as CharacterRequest);
    case "timeline":
      return generateTimelineCompat(request as TimelineRequest);
    case "audio":
      return generateAudioCompat(request as AudioRequest);
    case "constraints":
      return generateConstraintsCompat(request as ConstraintsRequest);
  }
}

function mapGenerationError(error: unknown): {
  status: number;
  code: string;
  message: string;
} {
  if (error instanceof CompatConfigError) {
    return {
      status: 500,
      code: error.code,
      message: "兼容模式配置不完整，请检查服务端环境变量。",
    };
  }
  if (error instanceof CompatProviderError) {
    if (error.code === "AI_COMPAT_TIMEOUT") {
      return {
        status: 504,
        code: error.code,
        message: "模型服务响应超时，请稍后重试。",
      };
    }
    if (error.code === "AI_COMPAT_TRUNCATED") {
      return {
        status: 502,
        code: error.code,
        message: "模型输出被截断，请重试。",
      };
    }
    if (error.code === "AI_COMPAT_OUTPUT_INVALID") {
      return {
        status: 502,
        code: error.code,
        message: "模型输出未通过结构或约束校验，请重试。",
      };
    }
    return {
      status: 502,
      code: error.code,
      message: "模型服务暂时不可用，请稍后重试。",
    };
  }
  if (error instanceof ContractError) {
    return {
      status: 502,
      code: "AI_COMPAT_OUTPUT_INVALID",
      message: "模型输出未通过契约校验，请重试。",
    };
  }
  return {
    status: 500,
    code: "AI_COMPAT_INTERNAL_ERROR",
    message: "兼容服务内部错误，请稍后重试。",
  };
}

export async function handleCompatApiRequest(
  api: CompatApi,
  request: Request,
): Promise<Response> {
  const endpoint = ENDPOINTS[api];
  if (!isCompatModeEnabled()) {
    return originalApiUnavailable(endpoint);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return errorResponse(
      endpoint,
      400,
      "INVALID_JSON",
      "请求体不是合法 JSON。",
    );
  }

  let normalizedRequest: CompatRequest;
  try {
    normalizedRequest = validateRequest(api, rawBody);
  } catch (error) {
    return errorResponse(
      endpoint,
      400,
      "INVALID_REQUEST",
      error instanceof ContractError ? error.message : "请求参数校验失败。",
    );
  }

  const startedAt = Date.now();
  try {
    const result = await generate(api, normalizedRequest);
    logEvent("info", {
      event: "compat_api_success",
      endpoint,
      api,
      promptVersion: result.meta.promptVersion,
      model: result.meta.responseModel ?? result.meta.requestedModel,
      reasoningEffort: result.meta.reasoningEffort ?? null,
      responseFormat: result.meta.responseFormat,
      attempts: result.meta.attempts,
      finishReason: result.meta.finishReason ?? null,
      elapsedMs: result.meta.elapsedMs,
    });
    return Response.json(result.response, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Prompt-Source": result.meta.promptSource,
        "X-Prompt-Version": result.meta.promptVersion,
      },
    });
  } catch (error) {
    const mapped = mapGenerationError(error);
    logEvent("error", {
      event: "compat_api_error",
      endpoint,
      api,
      promptVersion: PROMPT_VERSIONS[api],
      model: process.env.AI_COMPAT_MODEL?.trim() || null,
      code: mapped.code,
      status: mapped.status,
      attempts:
        error instanceof CompatProviderError ? error.attempts ?? null : null,
      elapsedMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : String(error),
    });
    return errorResponse(
      endpoint,
      mapped.status,
      mapped.code,
      mapped.message,
    );
  }
}
