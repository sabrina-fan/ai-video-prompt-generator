import type { CompatCharacterData } from "./contracts.ts";

export type PersonCountMode =
  | "none"
  | "single"
  | "double"
  | "multiple"
  | "unspecified";

export type SpokenLanguageMode =
  | "chinese"
  | "non_chinese"
  | "custom"
  | "unspecified";

export type InvariantScope = "timeline" | "audio";

export interface HardInvariants {
  person: {
    mode: PersonCountMode;
    raw: string;
    maxVisiblePeople: number | null;
    rule: string;
  };
  language: {
    mode: SpokenLanguageMode;
    raw: string;
    nonChinese: boolean;
    productNameInHan: boolean;
    rule: string;
  };
  absentFields: string[];
}

const ABSENT_FIELD_LABELS: Record<string, string> = {
  targetAudience: "targetAudience（目标人群）",
  usageScenarios: "usageScenarios（使用场景）",
  timelineInstruction: "timelineInstruction（时间轴指令）",
  scene: "scene（场景）",
};

const ABSENT_FIELD_ALIASES: Record<string, string[]> = {
  targetAudience: ["targetAudience", "目标人群", "目标受众"],
  usageScenarios: ["usageScenarios", "使用场景"],
  timelineInstruction: ["timelineInstruction", "时间轴指令"],
  scene: ["scene", "场景"],
};

const EXTRA_PERSON_PATTERNS: RegExp[] = [
  /同车人/gu,
  /同行人/gu,
  /(?:第二(?:个|位)?(?:人物|角色|人(?!称)|女性|男性|博主|主播|演员|模特)|另一(?:个|位)?(?:人物|角色|人|女性|男性|博主|主播|演员|模特)|其他人物|其他角色|多余人物|背景人物)/gu,
  /(?:同伴|搭档|朋友|家人|同事|乘客)(?:协助|帮忙|递送|递|拿|调整|入镜|出镜|同框|互动|对话|交替口播|轮播|站在|坐在|出现在|参与拍摄)/gu,
  /(?:与|和)(?:家人|朋友|同事|同伴|搭档)(?:一起)?(?:出镜|入镜|同框|互动|对话|共同拍摄|交替口播)/gu,
  /(?:两人|双人|三人|多人)(?:同框|出镜|入镜|互动|对话|对播|交替口播|一起拍摄|在场)/gu,
  /(?:两位|两个|三位|三个|多位)(?:人物|女性|男性|博主|主播|演员|模特|角色)/gu,
  /(?:司机|主驾)(?:和|与|、)(?:乘客|副驾)/gu,
  /(?:路人|旁人)(?:入镜|出镜|出现|站在|坐在|经过|围观|协助)/gu,
  /一男一女/gu,
  /男女(?:对播|对唱|对话|轮播|交替口播)/gu,
  /(?:第二|另一个)(?:声线|声音|说话人)/gu,
];

const NEGATION_BEFORE =
  /(?:不得|不能|不可|不要|不应|不允许|不建议|不推荐|不主张|不宜|不必|不需要|禁止|避免|杜绝|严禁|不出现|不添加|不加入|不引入|不展示|不安排|不设置|不设|不使用|不写|不描述|不表现|没有|无(?!论|意|需|须)|并非|绝非|不是|而不是|只允许|只出现|只能有|仅有|只有|唯一|单独)(?:任何|其他|额外|多余|第二|另一个|别的|出镜|出现|添加|加入|引入|安排|设置|描述|使用|人物|角色){0,4}[^，。；;！!？?\n]{0,8}$/u;

const NEGATION_AFTER =
  /^(?:不得|不能|不可|不要|不应|禁止|避免|杜绝|严禁|不会|不存在|不出现|不在|不入镜|不出镜|不参与|不安排|不允许)/u;

const NEGATION_IMMEDIATE =
  /(?:不直接|未直接|不立即|不用|不再|无需|无须|不|未|勿|别|莫)$/u;

const SIMILE_BEFORE = /(?:像|如同|仿佛|似|犹如)[^，。；;！!？?\n]{0,6}$/u;

const SPOKEN_QUOTE_PATTERN =
  /(?:直接|原样|逐字|清晰地?|开口|开场|结尾|重音落在)?\s*(?:报出|说出|念出|读出|口播|朗读|喊出|台词(?:为|是)|开场句(?:为|是)|结尾句(?:为|是)|重音落在)\s*(?:中文产品名|中文产品名称|中文名称|中文名|中文台词|中文关键词|中文口号|中文短句|产品名|产品名称|品牌名|名称)?\s*[：:，,]?\s*[“"'‘《「『]([^”"'’》」』]{1,48})[”"'’》」』]/gu;

const CHINESE_SPEECH_DIRECTIVE =
  /(?:(?:用|以|使用)中文|普通话)\s*(?:说(?!明)|讲|报出|说出|念出|读出|口播|朗读|喊出)|(?:报出|说出|念出|读出|口播|朗读|喊出)\s*(?:中文产品名|中文产品名称|中文名称|中文名|中文台词|中文关键词|中文口号|中文短句|中文|普通话)/gu;

const TRANSLATION_REFERENCE_AFTER =
  /^(?:的|对应的?|对应|在[^，。；]{1,8}(?:中|里)?的?)[^，。；]{0,6}(?:译名|音译|译法|译作|译为|名称|说法|表达)/u;

export function containsHan(value: string): boolean {
  return /[\u3400-\u9fff]/u.test(value);
}

export function classifyPersonCount(value: string): PersonCountMode {
  const normalized = value.trim();
  if (!normalized) return "unspecified";
  if (normalized.includes("无人物")) return "none";
  if (normalized.includes("单人")) return "single";
  if (normalized.includes("双人")) return "double";
  if (normalized.includes("多人")) return "multiple";
  return "unspecified";
}

export function isChineseLanguage(value: string): boolean {
  const normalized = value.trim();
  if (!normalized) return true;
  if (normalized === "__custom__") return false;
  return (
    normalized.includes("中文") ||
    normalized.includes("普通话") ||
    normalized.includes("汉语") ||
    normalized.includes("粤语")
  );
}

export function classifySpokenLanguage(
  value: string,
): SpokenLanguageMode {
  const normalized = value.trim();
  if (!normalized) return "unspecified";
  if (normalized === "__custom__") return "custom";
  if (isChineseLanguage(normalized)) return "chinese";
  return "non_chinese";
}

export function collectAbsentFields(
  request: Record<string, unknown>,
  candidates: string[],
): string[] {
  return candidates.filter((field) => {
    const value = request[field];
    if (value === undefined || value === null) return true;
    if (typeof value === "string") return value.trim().length === 0;
    if (Array.isArray(value)) return value.length === 0;
    return false;
  });
}

function buildPersonRule(count: string): HardInvariants["person"] {
  const raw = count.trim();
  const mode = classifyPersonCount(raw);
  const maxVisiblePeople =
    mode === "none"
      ? 0
      : mode === "single"
        ? 1
        : mode === "double"
          ? 2
          : null;

  let rule: string;
  switch (mode) {
    case "none":
      rule =
        "无人物出镜（纯产品展示）：所有字段都不得出现出镜人物、人体部位、人物剪影或倒影，也不得安排人物出镜动作、表情或出镜口播；只能写产品、环境与镜头，以及接口允许的无人称画外音或纯声音设计。";
      break;
    case "single":
      rule =
        "单人出镜：所有字段全程只能存在同一位人物；禁止同车人、同行人、同伴、第二人物、第二角色、画外第二人、路人、背景人物等任何额外人物，也不得用“两人/双人/多人/他们”等表述把出镜人物写成复数（“他们”明确指目标人群时不在此限）。场景或使用情境（如家庭自驾、网约车、办公室）只提供环境与动作语境，绝不能生成额外人物。";
      break;
    case "double":
      rule =
        "双人出镜：所有字段只能出现两位人物，外形、服装或声音必须可区分；不得增加第三人、路人或背景人物。";
      break;
    case "multiple":
      rule =
        "多人出镜：所有字段按输入呈现多人，不得减少、虚增或编造输入之外的角色关系。";
      break;
    case "unspecified":
      rule =
        "人物数量未指定：只使用输入已给的年龄、性别、职业、服装、外貌和声音信息，不得擅自增加第二个可见人物或额外角色关系。";
      break;
  }

  return { mode, raw, maxVisiblePeople, rule };
}

function buildLanguageRule(
  language: string,
  productName: string,
): HardInvariants["language"] {
  const raw = language.trim();
  const mode = classifySpokenLanguage(raw);
  const nonChinese = mode === "non_chinese";
  const productNameInHan = containsHan(productName);
  const languageLabel = raw || "中文";

  let rule: string;
  if (nonChinese) {
    const productNameInstruction = productNameInHan
      ? `禁止直接报出中文产品名「${productName}」、中文口号或中文短句；提到该产品名时必须给出${languageLabel}译名或音译，或只用“产品名”指代，不得把中文原文当作口头台词。`
      : `提到产品名时必须使用${languageLabel}表达，不得使用中文口号或中文短句代替。`;
    rule = `口播语言为${languageLabel}：说明文字仍使用简体中文，但凡是要求实际说出的台词、产品名、卖点关键词、开场句、收尾句都必须使用${languageLabel}表达。${productNameInstruction}`;
  } else if (mode === "chinese" && raw.includes("粤语")) {
    rule =
      "口播语言为粤语：说明文字可使用简体中文，但凡是要求实际说出的台词、产品名与关键词都必须使用自然粤语口语书写，不得改成普通话书面语。";
  } else if (mode === "chinese") {
    rule = `口播语言为${languageLabel}：说明文字和需要实际说出的台词、产品名与关键词使用自然中文，并与 videoType 和 characterData.voice 保持一致。`;
  } else if (mode === "custom") {
    rule =
      "口播语言标为自定义但未填写：不得输出“__custom__”；说明文字使用简体中文，实际口播语言按用户补充信息处理，未指定时以自然普通话为基准，不要编造具体外语。";
  } else {
    rule =
      "请求未指定口播语言：不要编造具体外语；说明文字使用简体中文，实际口播以自然普通话为基准。";
  }

  return {
    mode,
    raw,
    nonChinese,
    productNameInHan,
    rule,
  };
}

export function buildHardInvariants(input: {
  characterData: Pick<CompatCharacterData, "count">;
  spokenLanguage: string;
  productName?: string;
  absentFields?: string[];
}): HardInvariants {
  return {
    person: buildPersonRule(input.characterData.count),
    language: buildLanguageRule(
      input.spokenLanguage,
      input.productName?.trim() ?? "",
    ),
    absentFields: [...new Set(input.absentFields ?? [])],
  };
}

export function renderHardInvariants(
  invariants: HardInvariants,
  scope: InvariantScope,
): string {
  const scopeRule =
    scope === "timeline"
      ? "作用范围：data[].action、data[].preEmotion、data[].postEmotion、data[].dialogue 与 optimized.sellingPoints、optimized.usageScenario 全部同时遵守；场景、使用场景、视频类型、职业与市场只能解释环境和动作，不能改变人物数量、人物身份或口播语言。"
      : "作用范围：voiceDescription 与 ambientSound 全部同时遵守；配乐、和声、环境声、画外音和口播说明都不得隐含额外人物、第二说话人或冲突的声音角色。";

  const lines = [
    "【本次请求硬约束（最高优先级，优先于后文所有一般规则）】",
    `1. ${invariants.person.rule}`,
    `2. ${invariants.language.rule}`,
    `3. ${scopeRule}`,
  ];

  if (invariants.absentFields.length > 0) {
    const labels = invariants.absentFields.map(
      (field) => ABSENT_FIELD_LABELS[field] ?? field,
    );
    lines.push(
      `4. 未提供字段：${labels.join("、")}。输出中不得出现这些字段名或“未指定/为空/未提供”等元说明，也不得虚构具体值；相关部分保持中性自然。`,
    );
  }

  return lines.join("\n");
}

function isNegated(
  segment: string,
  matchStart: number,
  matchEnd: number,
): boolean {
  const before = segment.slice(Math.max(0, matchStart - 16), matchStart);
  const after = segment.slice(matchEnd, Math.min(segment.length, matchEnd + 12));
  return (
    NEGATION_IMMEDIATE.test(before.trimEnd()) ||
    NEGATION_BEFORE.test(before) ||
    NEGATION_AFTER.test(after)
  );
}

function isSimile(segment: string, matchStart: number): boolean {
  const before = segment.slice(Math.max(0, matchStart - 12), matchStart);
  return SIMILE_BEFORE.test(before);
}

function isTranslationReference(segment: string, matchEnd: number): boolean {
  const tail = segment
    .slice(matchEnd, Math.min(segment.length, matchEnd + 26))
    .replace(/^[”"'’》」』]\s*/u, "");
  return TRANSLATION_REFERENCE_AFTER.test(tail);
}

export function findExtraPersonMentions(
  text: string,
  mode: PersonCountMode,
): string[] {
  if (mode !== "single") return [];
  const found: string[] = [];
  const segments = text.split(/[。；;！!？?\n，,]/u);
  for (const segment of segments) {
    for (const pattern of EXTRA_PERSON_PATTERNS) {
      for (const match of segment.matchAll(
        new RegExp(pattern.source, pattern.flags),
      )) {
        const term = match[0];
        const start = match.index ?? 0;
        const end = start + term.length;
        if (isNegated(segment, start, end) || isSimile(segment, start)) {
          continue;
        }
        found.push(term);
      }
    }
  }
  return [...new Set(found)];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findSpokenLanguageViolations(input: {
  text: string;
  spokenLanguage: string;
  productName?: string;
}): string[] {
  if (classifySpokenLanguage(input.spokenLanguage) !== "non_chinese") {
    return [];
  }

  const sentences = input.text.split(/[。；;！!？?\n]/u);
  const productName = input.productName?.trim() ?? "";
  const found: string[] = [];

  for (const sentence of sentences) {
    for (const match of sentence.matchAll(
      new RegExp(SPOKEN_QUOTE_PATTERN.source, SPOKEN_QUOTE_PATTERN.flags),
    )) {
      const start = match.index ?? 0;
      if (isNegated(sentence, start, start + match[0].length)) continue;
      const quoted = match[1] ?? "";
      if (
        containsHan(quoted) &&
        !isTranslationReference(sentence, start + match[0].length)
      ) {
        found.push(`直接口播中文内容“${quoted.slice(0, 24)}”`);
      }
    }

    for (const match of sentence.matchAll(
      new RegExp(
        CHINESE_SPEECH_DIRECTIVE.source,
        CHINESE_SPEECH_DIRECTIVE.flags,
      ),
    )) {
      const start = match.index ?? 0;
      if (isNegated(sentence, start, start + match[0].length)) continue;
      found.push("直接要求说出中文产品名或中文内容");
    }
  }

  if (productName && containsHan(productName)) {
    const productPattern = new RegExp(
      `(?:报出|说出|念出|读出|口播|朗读|喊出|台词(?:为|是)|开场句(?:为|是)|结尾句(?:为|是)|重音落在)\\s*(?:中文产品名|中文产品名称|中文名称|中文名|产品名|产品名称|品牌名|名称)?\\s*[：:，,]?\\s*[“"'‘《「『]?${escapeRegExp(productName)}`,
      "gu",
    );
    for (const sentence of sentences) {
      for (const match of sentence.matchAll(productPattern)) {
        const start = match.index ?? 0;
        const end = start + match[0].length;
        if (
          isNegated(sentence, start, end) ||
          isTranslationReference(sentence, end)
        ) {
          continue;
        }
        found.push(`直接报出中文产品名“${productName}”`);
      }
    }
  }

  return [...new Set(found)];
}

export function findAbsentFieldLeaks(
  text: string,
  absentFields: string[],
): string[] {
  const found: string[] = [];
  for (const field of absentFields) {
    const aliases = ABSENT_FIELD_ALIASES[field] ?? [field];
    for (const alias of aliases) {
      const escapedAlias = escapeRegExp(alias);
      const patterns = [
        `${escapedAlias}\\s*(?:未指定|为空|未提供|缺失|暂无|未填写|not specified|unspecified)`,
        `(?:未指定|未提供|为空|缺失|暂无|未填写)\\s*(?:的)?${escapedAlias}`,
      ];
      for (const source of patterns) {
        for (const match of text.matchAll(new RegExp(source, "gu"))) {
          found.push(match[0]);
        }
      }
    }
  }
  return [...new Set(found)];
}
