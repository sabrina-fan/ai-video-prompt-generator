export type CompatApi =
  | "character"
  | "timeline"
  | "audio"
  | "constraints";

export interface CompatCharacterData {
  count: string;
  gender: string;
  age: string;
  occupation: string;
  clothing: string;
  appearance: string;
  voice: string;
}

export interface CharacterRequest {
  characterData: CompatCharacterData;
  videoType: string;
  scene: string;
  shootingStyle: string;
  duration: number;
  market: string;
  spokenLanguage: string;
}

export interface TimelineRequest {
  duration: number;
  videoType: string;
  productName: string;
  productFeatures: string[];
  sellingPoints: string;
  targetAudience: string;
  usageScenarios: string;
  scene: string;
  characterData: CompatCharacterData;
  shootingStyle: string;
  market: string;
  spokenLanguage: string;
  timelineInstruction: string;
}

export interface AudioRequest {
  duration: number;
  videoType: string;
  productName: string;
  sellingPoints: string;
  targetAudience: string;
  usageScenarios: string;
  characterData: CompatCharacterData;
  shootingStyle: string;
  market: string;
  spokenLanguage: string;
}

export interface ConstraintsRequest {
  duration: number;
  videoType: string;
  productName: string;
  productFeatures: string[];
  sellingPoints: string;
  targetAudience: string;
  characterData: CompatCharacterData;
  scene: string;
  shootingStyle: string;
  market: string;
  spokenLanguage: string;
}

export type CompatRequest =
  | CharacterRequest
  | TimelineRequest
  | AudioRequest
  | ConstraintsRequest;

export interface CharacterDataResponse {
  description?: string;
  voice?: string;
}

export interface TimelineSegmentResponse {
  startTime: string | number;
  endTime: string | number;
  action?: string;
  preEmotion?: string;
  dialogue?: string;
  postEmotion?: string;
}

export interface TimelineOptimizedResponse {
  sellingPoints?: string;
  usageScenario?: string;
}

export interface AudioDataResponse {
  voiceDescription?: string;
  ambientSound?: string;
}

export interface ConstraintsDataResponse {
  avoidIssues?: string[];
  consistencyRequirements?: string;
}

interface SuccessEnvelope<T> {
  success: true;
  data: T;
}

export type CharacterResponse = SuccessEnvelope<CharacterDataResponse>;

export type TimelineResponse =
  | (SuccessEnvelope<TimelineSegmentResponse[]> & {
      optimized?: TimelineOptimizedResponse;
      warning?: string;
    });

export type AudioResponse = SuccessEnvelope<AudioDataResponse>;

export type ConstraintsResponse = SuccessEnvelope<ConstraintsDataResponse>;

export interface ErrorResponse {
  success: false;
  error: string;
  code?: string;
  endpoint?: string;
}

export type CompatResponse =
  | CharacterResponse
  | TimelineResponse
  | AudioResponse
  | ConstraintsResponse
  | ErrorResponse;

export class ContractError extends Error {
  readonly code = "INVALID_CONTRACT";
  readonly path: string;

  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = "ContractError";
    this.path = path;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function expectRecord(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) throw new ContractError(path, "expected an object");
  return value;
}

function expectString(
  value: unknown,
  path: string,
  optional = false,
): string | undefined {
  if (value === undefined && optional) return undefined;
  if (typeof value !== "string") throw new ContractError(path, "expected a string");
  return value;
}

function expectNumber(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ContractError(path, "expected a finite number");
  }
  return value;
}

function expectStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new ContractError(path, "expected an array of strings");
  }
  return value;
}

function expectStringOrNumber(
  value: unknown,
  path: string,
): string | number {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new ContractError(path, "expected a string or number");
  }
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new ContractError(path, "expected a finite number");
  }
  return value;
}

function parseCharacterData(value: unknown, path: string): CompatCharacterData {
  const record = expectRecord(value, path);
  return {
    count: expectString(record.count, `${path}.count`)!,
    gender: expectString(record.gender, `${path}.gender`)!,
    age: expectString(record.age, `${path}.age`)!,
    occupation: expectString(record.occupation, `${path}.occupation`)!,
    clothing: expectString(record.clothing, `${path}.clothing`)!,
    appearance: expectString(record.appearance, `${path}.appearance`)!,
    voice: expectString(record.voice, `${path}.voice`)!,
  };
}

export function validateCharacterRequest(raw: unknown): CharacterRequest {
  const record = expectRecord(raw, "request");
  return {
    characterData: parseCharacterData(
      record.characterData,
      "request.characterData",
    ),
    videoType: expectString(record.videoType, "request.videoType")!,
    scene: expectString(record.scene, "request.scene")!,
    shootingStyle: expectString(record.shootingStyle, "request.shootingStyle")!,
    duration: expectNumber(record.duration, "request.duration"),
    market: expectString(record.market, "request.market")!,
    spokenLanguage: expectString(record.spokenLanguage, "request.spokenLanguage")!,
  };
}

export function validateTimelineRequest(raw: unknown): TimelineRequest {
  const record = expectRecord(raw, "request");
  return {
    duration: expectNumber(record.duration, "request.duration"),
    videoType: expectString(record.videoType, "request.videoType")!,
    productName: expectString(record.productName, "request.productName")!,
    productFeatures: expectStringArray(
      record.productFeatures,
      "request.productFeatures",
    ),
    sellingPoints: expectString(record.sellingPoints, "request.sellingPoints")!,
    targetAudience: expectString(
      record.targetAudience,
      "request.targetAudience",
    )!,
    usageScenarios: expectString(record.usageScenarios, "request.usageScenarios")!,
    scene: expectString(record.scene, "request.scene")!,
    characterData: parseCharacterData(
      record.characterData,
      "request.characterData",
    ),
    shootingStyle: expectString(record.shootingStyle, "request.shootingStyle")!,
    market: expectString(record.market, "request.market")!,
    spokenLanguage: expectString(record.spokenLanguage, "request.spokenLanguage")!,
    timelineInstruction: expectString(
      record.timelineInstruction,
      "request.timelineInstruction",
    )!,
  };
}

export function validateAudioRequest(raw: unknown): AudioRequest {
  const record = expectRecord(raw, "request");
  return {
    duration: expectNumber(record.duration, "request.duration"),
    videoType: expectString(record.videoType, "request.videoType")!,
    productName: expectString(record.productName, "request.productName")!,
    sellingPoints: expectString(record.sellingPoints, "request.sellingPoints")!,
    targetAudience: expectString(
      record.targetAudience,
      "request.targetAudience",
    )!,
    usageScenarios: expectString(record.usageScenarios, "request.usageScenarios")!,
    characterData: parseCharacterData(
      record.characterData,
      "request.characterData",
    ),
    shootingStyle: expectString(record.shootingStyle, "request.shootingStyle")!,
    market: expectString(record.market, "request.market")!,
    spokenLanguage: expectString(record.spokenLanguage, "request.spokenLanguage")!,
  };
}

export function validateConstraintsRequest(raw: unknown): ConstraintsRequest {
  const record = expectRecord(raw, "request");
  return {
    duration: expectNumber(record.duration, "request.duration"),
    videoType: expectString(record.videoType, "request.videoType")!,
    productName: expectString(record.productName, "request.productName")!,
    productFeatures: expectStringArray(
      record.productFeatures,
      "request.productFeatures",
    ),
    sellingPoints: expectString(record.sellingPoints, "request.sellingPoints")!,
    targetAudience: expectString(
      record.targetAudience,
      "request.targetAudience",
    )!,
    characterData: parseCharacterData(
      record.characterData,
      "request.characterData",
    ),
    scene: expectString(record.scene, "request.scene")!,
    shootingStyle: expectString(record.shootingStyle, "request.shootingStyle")!,
    market: expectString(record.market, "request.market")!,
    spokenLanguage: expectString(record.spokenLanguage, "request.spokenLanguage")!,
  };
}

export function validateRequest(
  api: CompatApi,
  raw: unknown,
): CompatRequest {
  switch (api) {
    case "character":
      return validateCharacterRequest(raw);
    case "timeline":
      return validateTimelineRequest(raw);
    case "audio":
      return validateAudioRequest(raw);
    case "constraints":
      return validateConstraintsRequest(raw);
  }
}

function validateCharacterDataResponse(
  value: unknown,
  path: string,
): CharacterDataResponse {
  const record = expectRecord(value, path);
  return {
    description: expectString(
      record.description,
      `${path}.description`,
      true,
    ),
    voice: expectString(record.voice, `${path}.voice`, true),
  };
}

function validateTimelineSegments(
  value: unknown,
  path: string,
): TimelineSegmentResponse[] {
  if (!Array.isArray(value)) {
    throw new ContractError(path, "expected an array");
  }
  return value.map((item, index) => {
    const itemPath = `${path}[${index}]`;
    const record = expectRecord(item, itemPath);
    return {
      startTime: expectStringOrNumber(record.startTime, `${itemPath}.startTime`),
      endTime: expectStringOrNumber(record.endTime, `${itemPath}.endTime`),
      action: expectString(record.action, `${itemPath}.action`, true),
      preEmotion: expectString(
        record.preEmotion,
        `${itemPath}.preEmotion`,
        true,
      ),
      dialogue: expectString(record.dialogue, `${itemPath}.dialogue`, true),
      postEmotion: expectString(
        record.postEmotion,
        `${itemPath}.postEmotion`,
        true,
      ),
    };
  });
}

function validateTimelineOptimized(
  value: unknown,
  path: string,
): TimelineOptimizedResponse {
  const record = expectRecord(value, path);
  return {
    sellingPoints: expectString(
      record.sellingPoints,
      `${path}.sellingPoints`,
      true,
    ),
    usageScenario: expectString(
      record.usageScenario,
      `${path}.usageScenario`,
      true,
    ),
  };
}

function validateAudioDataResponse(
  value: unknown,
  path: string,
): AudioDataResponse {
  const record = expectRecord(value, path);
  return {
    voiceDescription: expectString(
      record.voiceDescription,
      `${path}.voiceDescription`,
      true,
    ),
    ambientSound: expectString(
      record.ambientSound,
      `${path}.ambientSound`,
      true,
    ),
  };
}

function validateConstraintsDataResponse(
  value: unknown,
  path: string,
): ConstraintsDataResponse {
  const record = expectRecord(value, path);
  return {
    avoidIssues:
      record.avoidIssues === undefined
        ? undefined
        : expectStringArray(record.avoidIssues, `${path}.avoidIssues`),
    consistencyRequirements: expectString(
      record.consistencyRequirements,
      `${path}.consistencyRequirements`,
      true,
    ),
  };
}

export function validateSuccessResponse(
  api: "character",
  raw: unknown,
): CharacterResponse;
export function validateSuccessResponse(
  api: "timeline",
  raw: unknown,
): TimelineResponse;
export function validateSuccessResponse(api: "audio", raw: unknown): AudioResponse;
export function validateSuccessResponse(
  api: "constraints",
  raw: unknown,
): ConstraintsResponse;
export function validateSuccessResponse(
  api: CompatApi,
  raw: unknown,
): CompatResponse;
export function validateSuccessResponse(
  api: CompatApi,
  raw: unknown,
): CompatResponse {
  const record = expectRecord(raw, "response");
  if (record.success !== true) {
    throw new ContractError("response.success", "expected true");
  }

  switch (api) {
    case "character":
      return {
        success: true,
        data: validateCharacterDataResponse(record.data, "response.data"),
      };
    case "timeline": {
      const response: TimelineResponse = {
        success: true,
        data: validateTimelineSegments(record.data, "response.data"),
      };
      if (record.optimized !== undefined) {
        response.optimized = validateTimelineOptimized(
          record.optimized,
          "response.optimized",
        );
      }
      if (record.warning !== undefined) {
        response.warning = expectString(
          record.warning,
          "response.warning",
        )!;
      }
      return response;
    }
    case "audio":
      return {
        success: true,
        data: validateAudioDataResponse(record.data, "response.data"),
      };
    case "constraints":
      return {
        success: true,
        data: validateConstraintsDataResponse(record.data, "response.data"),
      };
  }
}

export function validateResponse(api: CompatApi, raw: unknown): CompatResponse {
  const record = expectRecord(raw, "response");
  if (record.success === false) {
    return {
      success: false,
      error: expectString(record.error, "response.error")!,
      code: expectString(record.code, "response.code", true),
      endpoint: expectString(record.endpoint, "response.endpoint", true),
    };
  }
  return validateSuccessResponse(api, raw);
}
