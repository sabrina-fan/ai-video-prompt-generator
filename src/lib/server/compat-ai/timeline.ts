import {
  ContractError,
  validateSuccessResponse,
  type TimelineRequest,
  type TimelineResponse,
} from "./contracts.ts";
import { runL1 } from "./l1.ts";
import {
  buildTimelineUserPrompt,
  buildTimelineSystemPrompt,
  PROMPT_VERSION,
} from "./prompts/timeline.ts";
import {
  resolveCompatRuntime,
  type CompatGenerationOptions,
  type CompatGenerationResult,
} from "./runtime.ts";
import type { CompatJsonSchema } from "./providers.ts";

const TIMELINE_SCHEMA: CompatJsonSchema = {
  name: "timeline_result",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["data", "optimized"],
    properties: {
      data: {
        type: "array",
        minItems: 1,
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "startTime",
            "endTime",
            "action",
            "preEmotion",
            "dialogue",
            "postEmotion",
          ],
          properties: {
            startTime: { type: ["string", "number"] },
            endTime: { type: ["string", "number"] },
            action: { type: "string", minLength: 1 },
            preEmotion: { type: "string" },
            dialogue: { type: "string" },
            postEmotion: { type: "string" },
          },
        },
      },
      optimized: {
        type: "object",
        additionalProperties: false,
        required: ["sellingPoints", "usageScenario"],
        properties: {
          sellingPoints: { type: "string", minLength: 1 },
          usageScenario: { type: "string", minLength: 1 },
        },
      },
      warning: { type: "string" },
    },
  },
};

function parseTimelinePayload(
  raw: unknown,
  request: TimelineRequest,
): TimelineResponse {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ContractError("response", "expected a JSON object");
  }
  const payload = raw as Record<string, unknown>;
  const envelope: Record<string, unknown> = {
    success: true,
    data: payload.data,
  };
  if (payload.optimized !== undefined) envelope.optimized = payload.optimized;
  if (payload.warning !== undefined) envelope.warning = payload.warning;

  const candidate = validateSuccessResponse("timeline", envelope);
  const l1 = runL1("timeline", request, candidate);
  if (!l1.ok) {
    throw new ContractError("response", l1.hardFailures.join("; "));
  }
  return candidate;
}

export async function generateTimelineCompat(
  request: TimelineRequest,
  options: CompatGenerationOptions = {},
): Promise<CompatGenerationResult<TimelineResponse>> {
  const startedAt = Date.now();
  const runtime = resolveCompatRuntime(options, PROMPT_VERSION, startedAt);
  const result = await runtime.client.generateJson<TimelineResponse>({
    systemPrompt: buildTimelineSystemPrompt(request),
    userPrompt: buildTimelineUserPrompt(request),
    schema: TIMELINE_SCHEMA,
    validate: (raw) => parseTimelinePayload(raw, request),
  });
  return {
    response: result.value,
    meta: runtime.buildMeta(result),
  };
}
