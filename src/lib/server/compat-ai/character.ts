import {
  ContractError,
  validateSuccessResponse,
  type CharacterRequest,
  type CharacterResponse,
} from "./contracts.ts";
import { runL1 } from "./l1.ts";
import {
  buildCharacterUserPrompt,
  CHARACTER_SYSTEM_PROMPT,
  PROMPT_VERSION,
} from "./prompts/character.ts";
import {
  resolveCompatRuntime,
  type CompatGenerationOptions,
  type CompatGenerationResult,
} from "./runtime.ts";
import type { CompatJsonSchema } from "./providers.ts";

const CHARACTER_SCHEMA: CompatJsonSchema = {
  name: "character_result",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["description", "voice"],
    properties: {
      description: { type: "string", minLength: 1 },
      voice: { type: "string", minLength: 1 },
    },
  },
};

function parseCharacterPayload(
  raw: unknown,
  request: CharacterRequest,
): CharacterResponse {
  const candidate = validateSuccessResponse("character", {
    success: true,
    data: raw,
  });
  const l1 = runL1("character", request, candidate);
  if (!l1.ok) {
    throw new ContractError("response", l1.hardFailures.join("; "));
  }
  return candidate;
}

export async function generateCharacterCompat(
  request: CharacterRequest,
  options: CompatGenerationOptions = {},
): Promise<CompatGenerationResult<CharacterResponse>> {
  const startedAt = Date.now();
  const runtime = resolveCompatRuntime(
    options,
    PROMPT_VERSION,
    startedAt,
  );
  const result = await runtime.client.generateJson<CharacterResponse>({
    systemPrompt: CHARACTER_SYSTEM_PROMPT,
    userPrompt: buildCharacterUserPrompt(request),
    schema: CHARACTER_SCHEMA,
    validate: (raw) => parseCharacterPayload(raw, request),
  });
  return {
    response: result.value,
    meta: runtime.buildMeta(result),
  };
}
