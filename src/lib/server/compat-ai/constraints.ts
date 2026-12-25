import {
  ContractError,
  validateSuccessResponse,
  type ConstraintsRequest,
  type ConstraintsResponse,
} from "./contracts.ts";
import { runL1 } from "./l1.ts";
import {
  buildConstraintsUserPrompt,
  CONSTRAINTS_SYSTEM_PROMPT,
  PROMPT_VERSION,
} from "./prompts/constraints.ts";
import {
  resolveCompatRuntime,
  type CompatGenerationOptions,
  type CompatGenerationResult,
} from "./runtime.ts";
import type { CompatJsonSchema } from "./providers.ts";

const CONSTRAINTS_SCHEMA: CompatJsonSchema = {
  name: "constraints_result",
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["avoidIssues", "consistencyRequirements"],
    properties: {
      avoidIssues: {
        type: "array",
        minItems: 1,
        items: { type: "string", minLength: 1 },
      },
      consistencyRequirements: { type: "string", minLength: 1 },
    },
  },
};

function parseConstraintsPayload(
  raw: unknown,
  request: ConstraintsRequest,
): ConstraintsResponse {
  const candidate = validateSuccessResponse("constraints", {
    success: true,
    data: raw,
  });
  const l1 = runL1("constraints", request, candidate);
  if (!l1.ok) {
    throw new ContractError("response", l1.hardFailures.join("; "));
  }
  return candidate;
}

export async function generateConstraintsCompat(
  request: ConstraintsRequest,
  options: CompatGenerationOptions = {},
): Promise<CompatGenerationResult<ConstraintsResponse>> {
  const startedAt = Date.now();
  const runtime = resolveCompatRuntime(options, PROMPT_VERSION, startedAt);
  const result = await runtime.client.generateJson<ConstraintsResponse>({
    systemPrompt: CONSTRAINTS_SYSTEM_PROMPT,
    userPrompt: buildConstraintsUserPrompt(request),
    schema: CONSTRAINTS_SCHEMA,
    validate: (raw) => parseConstraintsPayload(raw, request),
  });
  return {
    response: result.value,
    meta: runtime.buildMeta(result),
  };
}
