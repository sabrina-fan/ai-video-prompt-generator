import {
  ContractError,
  validateSuccessResponse,
  type AudioRequest,
  type AudioResponse,
} from "./contracts.ts";
import { runL1 } from "./l1.ts";
import {
  buildAudioUserPrompt,
  buildAudioSystemPrompt,
  PROMPT_VERSION,
} from "./prompts/audio.ts";
import {
  resolveCompatRuntime,
  type CompatGenerationOptions,
  type CompatGenerationResult,
} from "./runtime.ts";
import type { CompatJsonSchema } from "./providers.ts";

const AUDIO_SCHEMA: CompatJsonSchema = {
  name: "audio_result",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["voiceDescription", "ambientSound"],
    properties: {
      voiceDescription: { type: "string", minLength: 1 },
      ambientSound: { type: "string", minLength: 1 },
    },
  },
};

function parseAudioPayload(
  raw: unknown,
  request: AudioRequest,
): AudioResponse {
  const candidate = validateSuccessResponse("audio", {
    success: true,
    data: raw,
  });
  const l1 = runL1("audio", request, candidate);
  if (!l1.ok) {
    throw new ContractError("response", l1.hardFailures.join("; "));
  }
  return candidate;
}

export async function generateAudioCompat(
  request: AudioRequest,
  options: CompatGenerationOptions = {},
): Promise<CompatGenerationResult<AudioResponse>> {
  const startedAt = Date.now();
  const runtime = resolveCompatRuntime(options, PROMPT_VERSION, startedAt);
  const result = await runtime.client.generateJson<AudioResponse>({
    systemPrompt: buildAudioSystemPrompt(request),
    userPrompt: buildAudioUserPrompt(request),
    schema: AUDIO_SCHEMA,
    validate: (raw) => parseAudioPayload(raw, request),
  });
  return {
    response: result.value,
    meta: runtime.buildMeta(result),
  };
}
