import {
  ContractError,
  validateRequest,
  validateResponse,
  type AudioRequest,
  type AudioResponse,
  type CharacterRequest,
  type CharacterResponse,
  type CompatApi,
  type CompatRequest,
  type CompatResponse,
  type ConstraintsRequest,
  type ConstraintsResponse,
  type TimelineRequest,
  type TimelineResponse,
} from "./contracts.ts";
import {
  classifyPersonCount,
  classifySpokenLanguage,
  collectAbsentFields,
  containsHan,
  findAbsentFieldLeaks,
  findExtraPersonMentions,
  findSpokenLanguageViolations,
  isChineseLanguage,
} from "./invariants.ts";

export interface L1Result {
  api: CompatApi;
  ok: boolean;
  hardFailures: string[];
  warnings: string[];
  flags: string[];
  metrics: Record<string, number | string | boolean>;
}

function countHan(value: string): number {
  return (value.match(/[\u3400-\u9fff]/gu) ?? []).length;
}

function hasLatin(value: string): boolean {
  return /[A-Za-z\u00c0-\u024f]/u.test(value);
}

function hasThai(value: string): boolean {
  return /[\u0e00-\u0e7f]/u.test(value);
}

function estimateChineseDialogueChars(value: string): number {
  return (
    value.match(/[\u3400-\u9fffA-Za-z0-9]/gu) ?? []
  ).length;
}

function checkDialogueLanguage(
  dialogue: string,
  language: string,
  path: string,
  hardFailures: string[],
  flags: string[],
): void {
  if (!dialogue.trim()) return;
  const mode = classifySpokenLanguage(language);
  if (mode === "custom") {
    flags.push(`${path}: custom spokenLanguage placeholder; language not deterministic`);
    return;
  }
  if (mode !== "non_chinese") {
    if (!containsHan(dialogue)) {
      hardFailures.push(`${path}: dialogue does not contain Chinese text`);
    }
    return;
  }
  if (containsHan(dialogue)) {
    hardFailures.push(`${path}: dialogue contains Chinese text for ${language}`);
  }
  if (language.includes("泰语")) {
    if (!hasThai(dialogue) && !hasLatin(dialogue)) {
      hardFailures.push(`${path}: dialogue has no recognizable Thai/Latin text`);
    }
  } else if (!hasLatin(dialogue)) {
    hardFailures.push(`${path}: dialogue has no recognizable Latin text`);
  }
}

function checkExtraPeople(
  request: { characterData: { count: string } },
  fields: Array<{ path: string; text: string | undefined }>,
  hardFailures: string[],
): void {
  const mode = classifyPersonCount(request.characterData.count);
  if (mode !== "single") return;
  for (const field of fields) {
    if (!field.text) continue;
    for (const term of findExtraPersonMentions(field.text, mode)) {
      hardFailures.push(
        `${field.path}: single-person input must not introduce extra person or speaker (${term})`,
      );
    }
  }
}

function checkAbsentFieldMeta(
  request: Record<string, unknown>,
  candidates: string[],
  fields: Array<{ path: string; text: string | undefined }>,
  flags: string[],
): void {
  const absentFields = collectAbsentFields(request, candidates);
  if (absentFields.length === 0) return;
  for (const field of fields) {
    if (!field.text) continue;
    for (const leak of findAbsentFieldLeaks(field.text, absentFields)) {
      flags.push(
        `${field.path}: absent request field mentioned as meta text (${leak})`,
      );
    }
  }
}

function collectInputNumbers(value: unknown, target: Set<string>): void {
  if (typeof value === "number" && Number.isFinite(value)) {
    target.add(String(value));
    return;
  }
  if (typeof value === "string") {
    for (const match of value.match(/\d+(?:\.\d+)?/g) ?? []) {
      target.add(match);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectInputNumbers(item, target);
    return;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      collectInputNumbers(item, target);
    }
  }
}

const QUANTITY_PATTERN =
  /(\d+(?:\.\d+)?)\s*(?:%|％|天|小时|分钟|秒|年|个月|周|倍|万|亿|元|块|次|ml|mL|ML|L|g|kg|W|V|mAh|℃|°C)/g;

const UNPROVIDED_CLAIM_TERMS = [
  "治疗",
  "治愈",
  "根治",
  "药效",
  "医用",
  "抗菌",
  "杀菌",
  "消炎",
  "减肥",
  "美白",
  "祛斑",
  "防癌",
  "国家级",
  "权威认证",
  "专利",
  "全网第一",
  "销量第一",
] as const;

function scanUnprovidedClaims(
  request: CompatRequest,
  responseText: string,
  segmentTimes: Set<string>,
  flags: string[],
): void {
  const inputNumbers = new Set<string>();
  collectInputNumbers(request, inputNumbers);
  for (const value of segmentTimes) inputNumbers.add(value);

  for (const match of responseText.matchAll(QUANTITY_PATTERN)) {
    const full = match[0];
    const number = match[1];
    if (full.includes("每秒4") || full.includes("4—5") || full.includes("4-5")) {
      continue;
    }
    if (!inputNumbers.has(number)) {
      flags.push(`unprovided_quantity:${full}`);
    }
  }

  const loweredInput = JSON.stringify(request);
  for (const term of UNPROVIDED_CLAIM_TERMS) {
    let searchFrom = 0;
    while (true) {
      const index = responseText.indexOf(term, searchFrom);
      if (index < 0) break;
      searchFrom = index + term.length;
      if (loweredInput.includes(term)) continue;
      const context = responseText.slice(
        Math.max(0, index - 8),
        index + term.length,
      );
      if (
        /(?:不得|禁止|避免|不能|不可|不要|并非|不是|无|没有|防止|杜绝)/u.test(
          context.slice(0, -term.length + 2),
        )
      ) {
        continue;
      }
      flags.push(`unprovided_claim:${term}`);
    }
  }
}

function checkChineseNarrative(
  value: string,
  path: string,
  hardFailures: string[],
  warnings: string[],
): void {
  const trimmed = value.trim();
  if (!trimmed) {
    hardFailures.push(`${path}: must not be empty`);
    return;
  }
  const han = countHan(trimmed);
  if (han === 0) {
    hardFailures.push(`${path}: expected Chinese narrative text`);
  } else if (han / trimmed.length < 0.25) {
    warnings.push(`${path}: low Chinese text ratio`);
  }
}

function noCharacter(request: { characterData: { count: string } }): boolean {
  return request.characterData.count.includes("无人物");
}

function checkCharacter(
  request: CharacterRequest,
  response: CharacterResponse,
  hardFailures: string[],
  warnings: string[],
  flags: string[],
  metrics: L1Result["metrics"],
): void {
  const description = response.data.description ?? "";
  const voice = response.data.voice ?? "";
  checkChineseNarrative(description, "data.description", hardFailures, warnings);
  checkChineseNarrative(voice, "data.voice", hardFailures, warnings);
  if (description.trim().length < 60) {
    warnings.push("data.description: shorter than observed original range");
  }
  if (voice.trim().length < 40) {
    warnings.push("data.voice: shorter than observed original range");
  }
  metrics.descriptionLength = description.length;
  metrics.voiceLength = voice.length;

  if (noCharacter(request) && /(两位|三位|多人出镜|双人出镜)/u.test(description)) {
    hardFailures.push("data.description: describes visible people for no-character input");
  }
  if (
    classifyPersonCount(request.characterData.count) === "single" &&
    /(两位|三位|双人出镜|多人出镜)/u.test(description)
  ) {
    flags.push("character_count: description appears to include multiple people");
  }
  if (
    request.characterData.gender === "女性" &&
    /(男性|男声|先生)/u.test(`${description}${voice}`)
  ) {
    flags.push("character_gender: female input has male wording");
  }
  if (
    request.characterData.gender === "男性" &&
    /(女性|女声|女士)/u.test(`${description}${voice}`)
  ) {
    flags.push("character_gender: male input has female wording");
  }
  checkExtraPeople(
    request,
    [
      { path: "data.description", text: description },
      { path: "data.voice", text: voice },
    ],
    hardFailures,
  );
}

function checkTimeline(
  request: TimelineRequest,
  response: TimelineResponse,
  hardFailures: string[],
  warnings: string[],
  flags: string[],
  metrics: L1Result["metrics"],
  segmentTimes: Set<string>,
): void {
  const segments = response.data;
  if (segments.length === 0) {
    hardFailures.push("response.data: timeline must not be empty");
    return;
  }
  metrics.segmentCount = segments.length;

  let previousEnd = -1;
  let totalDialogueChars = 0;
  let longestDialogue = 0;
  let dialogueSegmentCount = 0;
  const visualFields: Array<{ path: string; text: string | undefined }> = [];

  segments.forEach((segment, index) => {
    const path = `data[${index}]`;
    visualFields.push(
      { path: `${path}.action`, text: segment.action },
      { path: `${path}.preEmotion`, text: segment.preEmotion },
      { path: `${path}.postEmotion`, text: segment.postEmotion },
    );
    const start = Number(segment.startTime);
    const end = Number(segment.endTime);
    segmentTimes.add(String(segment.startTime));
    segmentTimes.add(String(segment.endTime));
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      hardFailures.push(`${path}: startTime/endTime must be finite numbers`);
      return;
    }
    if (start < 0 || end < 0) {
      hardFailures.push(`${path}: time must be non-negative`);
    }
    if (end <= start) {
      hardFailures.push(`${path}: endTime must be greater than startTime`);
    }
    if (end > request.duration + 0.01) {
      hardFailures.push(
        `${path}: endTime ${end} exceeds requested duration ${request.duration}`,
      );
    }
    if (index === 0 && Math.abs(start) > 0.001) {
      hardFailures.push(`${path}: first segment must start at 0`);
    }
    if (index > 0 && Math.abs(start - previousEnd) > 0.01) {
      if (start < previousEnd) {
        hardFailures.push(`${path}: segments overlap (${start} < ${previousEnd})`);
      } else {
        warnings.push(`${path}: gap between previous end and ${start}`);
      }
    }
    if (!segment.action?.trim()) {
      hardFailures.push(`${path}.action: must not be empty`);
    }

    const dialogue = segment.dialogue ?? "";
    if (dialogue.trim()) {
      checkDialogueLanguage(
        dialogue,
        request.spokenLanguage,
        `${path}.dialogue`,
        hardFailures,
        flags,
      );
      dialogueSegmentCount += 1;
      const seconds = Math.max(0, end - start);
      if (isChineseLanguage(request.spokenLanguage)) {
        const chars = estimateChineseDialogueChars(dialogue);
        totalDialogueChars += chars;
        longestDialogue = Math.max(longestDialogue, chars);
        const secondsBudget = seconds * 5.5 + 2;
        if (chars > secondsBudget) {
          flags.push(
            `${path}.dialogue: ${chars} chars exceeds ~4-5 chars/sec budget (${seconds}s)`,
          );
        }
      }
    }
    previousEnd = end;
  });

  const last = segments[segments.length - 1];
  if (last) {
    const lastEnd = Number(last.endTime);
    if (Number.isFinite(lastEnd) && Math.abs(lastEnd - request.duration) > 0.01) {
      hardFailures.push(
        `data[${segments.length - 1}]: last segment must end at ${request.duration}`,
      );
    }
  }

  if (!response.optimized) {
    hardFailures.push("response.optimized: missing optimized selling points/usage scenario");
  } else {
    if (!response.optimized.sellingPoints?.trim()) {
      hardFailures.push("response.optimized.sellingPoints: must not be empty");
    }
    if (!response.optimized.usageScenario?.trim()) {
      hardFailures.push("response.optimized.usageScenario: must not be empty");
    }
  }

  const optimizedFields = response.optimized
    ? [
        {
          path: "optimized.sellingPoints",
          text: response.optimized.sellingPoints,
        },
        {
          path: "optimized.usageScenario",
          text: response.optimized.usageScenario,
        },
      ]
    : [];
  const scopedFields = [...visualFields, ...optimizedFields];

  checkExtraPeople(request, scopedFields, hardFailures);
  checkAbsentFieldMeta(
    request as unknown as Record<string, unknown>,
    ["targetAudience", "usageScenarios", "timelineInstruction"],
    [
      ...scopedFields,
      {
        path: "data.dialogue",
        text: segments.map((segment) => segment.dialogue ?? "").join("\n"),
      },
      { path: "warning", text: response.warning },
    ],
    flags,
  );

  metrics.totalDialogueChars = totalDialogueChars;
  metrics.longestDialogue = longestDialogue;
  if (request.duration >= 15 && dialogueSegmentCount === 0) {
    warnings.push("data: no dialogue across a multi-second timeline");
  }
}

function checkAudio(
  request: AudioRequest,
  response: AudioResponse,
  hardFailures: string[],
  warnings: string[],
  flags: string[],
  metrics: L1Result["metrics"],
): void {
  const voiceDescription = response.data.voiceDescription ?? "";
  const ambientSound = response.data.ambientSound ?? "";
  checkChineseNarrative(
    voiceDescription,
    "data.voiceDescription",
    hardFailures,
    warnings,
  );
  checkChineseNarrative(
    ambientSound,
    "data.ambientSound",
    hardFailures,
    warnings,
  );
  if (voiceDescription.trim().length < 80) {
    warnings.push("data.voiceDescription: shorter than observed original range");
  }
  if (ambientSound.trim().length < 60) {
    warnings.push("data.ambientSound: shorter than observed original range");
  }
  metrics.voiceDescriptionLength = voiceDescription.length;
  metrics.ambientSoundLength = ambientSound.length;

  const fields = [
    { path: "data.voiceDescription", text: voiceDescription },
    { path: "data.ambientSound", text: ambientSound },
  ];
  checkExtraPeople(request, fields, hardFailures);
  checkAbsentFieldMeta(
    request as unknown as Record<string, unknown>,
    ["targetAudience", "usageScenarios"],
    fields,
    flags,
  );
  for (const field of fields) {
    const violations = findSpokenLanguageViolations({
      text: field.text,
      spokenLanguage: request.spokenLanguage,
      productName: request.productName,
    });
    if (violations.length > 0) {
      hardFailures.push(
        `${field.path}: non-Chinese spokenLanguage conflict (${violations.join("; ")})`,
      );
    }
  }
}

function checkConstraints(
  request: ConstraintsRequest,
  response: ConstraintsResponse,
  hardFailures: string[],
  warnings: string[],
  flags: string[],
  metrics: L1Result["metrics"],
): void {
  if (!Array.isArray(response.data.avoidIssues)) {
    hardFailures.push("data.avoidIssues: expected string array");
  }
  const avoidIssues = response.data.avoidIssues ?? [];
  const consistency = response.data.consistencyRequirements ?? "";
  if (!Array.isArray(avoidIssues)) {
    hardFailures.push("data.avoidIssues: expected string array");
  } else {
    if (avoidIssues.length === 0) {
      hardFailures.push("data.avoidIssues: must not be empty");
    } else if (avoidIssues.length < 5) {
      warnings.push("data.avoidIssues: fewer items than observed original range");
    }
    avoidIssues.forEach((issue, index) => {
      if (!issue.trim()) {
        hardFailures.push(`data.avoidIssues[${index}]: must not be empty`);
      }
    });
  }
  checkChineseNarrative(
    consistency,
    "data.consistencyRequirements",
    hardFailures,
    warnings,
  );
  metrics.avoidIssueCount = Array.isArray(avoidIssues) ? avoidIssues.length : 0;
  metrics.consistencyLength = consistency.length;

  const text = `${(avoidIssues ?? []).join("\n")}\n${consistency}`;
  if (text.includes("__custom__")) {
    flags.push("custom_placeholder: response repeats __custom__ literally");
  }
  if (
    noCharacter(request) &&
    (avoidIssues ?? []).some((issue) => /(人物|口播|表情|服装|肤色|手部|发型)/u.test(issue))
  ) {
    flags.push("no_character_constraint: character-specific avoid issue for no-character input");
  }
}

export function runL1(
  api: CompatApi,
  rawRequest: unknown,
  rawResponse: unknown,
): L1Result {
  const hardFailures: string[] = [];
  const warnings: string[] = [];
  const flags: string[] = [];
  const metrics: L1Result["metrics"] = {};
  const segmentTimes = new Set<string>();

  let request: CompatRequest;
  try {
    request = validateRequest(api, rawRequest);
  } catch (error) {
    return {
      api,
      ok: false,
      hardFailures: [
        `request: ${error instanceof ContractError ? error.message : String(error)}`,
      ],
      warnings,
      flags,
      metrics,
    };
  }

  let response: CompatResponse;
  try {
    response = validateResponse(api, rawResponse);
  } catch (error) {
    return {
      api,
      ok: false,
      hardFailures: [
        `response: ${error instanceof ContractError ? error.message : String(error)}`,
      ],
      warnings,
      flags,
      metrics,
    };
  }

  if (!response.success) {
    return {
      api,
      ok: false,
      hardFailures: [`response.error: ${response.error}`],
      warnings,
      flags,
      metrics,
    };
  }

  switch (api) {
    case "character":
      checkCharacter(
        request as CharacterRequest,
        response as CharacterResponse,
        hardFailures,
        warnings,
        flags,
        metrics,
      );
      break;
    case "timeline":
      checkTimeline(
        request as TimelineRequest,
        response as TimelineResponse,
        hardFailures,
        warnings,
        flags,
        metrics,
        segmentTimes,
      );
      break;
    case "audio":
      checkAudio(
        request as AudioRequest,
        response as AudioResponse,
        hardFailures,
        warnings,
        flags,
        metrics,
      );
      break;
    case "constraints":
      checkConstraints(
        request as ConstraintsRequest,
        response as ConstraintsResponse,
        hardFailures,
        warnings,
        flags,
        metrics,
      );
      break;
  }

  scanUnprovidedClaims(
    request,
    JSON.stringify(response),
    segmentTimes,
    flags,
  );

  return {
    api,
    ok: hardFailures.length === 0,
    hardFailures: [...new Set(hardFailures)],
    warnings: [...new Set(warnings)],
    flags: [...new Set(flags)],
    metrics,
  };
}
