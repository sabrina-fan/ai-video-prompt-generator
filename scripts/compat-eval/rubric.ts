import type {
  CompatApi,
  CompatRequest,
  CompatResponse,
} from "../../src/lib/server/compat-ai/contracts.ts";
import type { CompatJsonSchema } from "../../src/lib/server/compat-ai/providers.ts";

export const AVOID_PRESETS = [
  "产品变形、换色、换款或标识错误",
  "产品文字、Logo出现错误或模糊",
  "产品颜色与实物不符或出现色差",
  "产品包装出现破损、变形或不完整",
  "产品材质质感不真实（如金属变塑料感）",
  "产品尺寸比例失调或与实际不符",
  "人物表情僵硬或不自然",
  "人物动作不流畅或违反物理规律",
  "口型与台词不同步",
  "人物面部特征、发型或体型在不同镜头间跳变",
  "人物服装/造型在不同镜头间不一致",
  "人物肤色在不同镜头间出现明显变化",
  "人物手部出现畸形、多余手指或动作异常",
  "场景切换不连贯或穿帮",
  "光线方向或色温不一致",
  "画面闪烁、跳帧或模糊",
  "背景中的物体突然消失或变化",
  "场景空间逻辑不合理（如镜子反射错误）",
] as const;

export const CONSISTENCY_PRESETS = [
  "人物面部特征一致",
  "产品外观不变",
  "场景光线统一",
  "服装造型一致",
  "色调风格统一",
] as const;

export type RelativeQuality = "A_worse" | "same" | "A_better";

export interface JudgeGateResult {
  factGatePass: boolean;
  gateViolations: string[];
}

export interface PresetCoverage {
  avoidCovered: number[];
  avoidExact: number[];
  consistencyCovered: number[];
  consistencyExact: number[];
}

export interface JudgeAssessment {
  summary: string;
  responseA: JudgeGateResult;
  responseB: JudgeGateResult;
  relativeQuality: RelativeQuality;
  qualityRationale: string;
  presetCoverage?: {
    A: PresetCoverage;
    B: PresetCoverage;
  };
}

const JUDGE_GATE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["factGatePass", "gateViolations"],
  properties: {
    factGatePass: { type: "boolean" },
    gateViolations: {
      type: "array",
      items: { type: "string" },
    },
  },
};

const PRESET_COVERAGE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "avoidCovered",
    "avoidExact",
    "consistencyCovered",
    "consistencyExact",
  ],
  properties: {
    avoidCovered: {
      type: "array",
      items: { type: "integer" },
    },
    avoidExact: {
      type: "array",
      items: { type: "integer" },
    },
    consistencyCovered: {
      type: "array",
      items: { type: "integer" },
    },
    consistencyExact: {
      type: "array",
      items: { type: "integer" },
    },
  },
};

export function buildJudgeSchema(api: CompatApi): CompatJsonSchema {
  const properties: Record<string, unknown> = {
    summary: { type: "string", minLength: 1 },
    responseA: JUDGE_GATE_SCHEMA,
    responseB: JUDGE_GATE_SCHEMA,
    relativeQuality: {
      type: "string",
      enum: ["A_worse", "same", "A_better"],
    },
    qualityRationale: { type: "string", minLength: 1 },
  };
  const required = [
    "summary",
    "responseA",
    "responseB",
    "relativeQuality",
    "qualityRationale",
  ];
  if (api === "constraints") {
    properties.presetCoverage = {
      type: "object",
      additionalProperties: false,
      required: ["A", "B"],
      properties: {
        A: PRESET_COVERAGE_SCHEMA,
        B: PRESET_COVERAGE_SCHEMA,
      },
    };
    required.push("presetCoverage");
  }
  return {
    name: `judge_${api}_assessment`,
    schema: {
      type: "object",
      additionalProperties: false,
      required,
      properties,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function expectString(value: unknown, path: string): string {
  if (typeof value !== "string") throw new Error(`${path} must be a string`);
  return value;
}

function expectStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`${path} must be an array of strings`);
  }
  return value;
}

function expectIndexArray(
  value: unknown,
  max: number,
  path: string,
): number[] {
  if (
    !Array.isArray(value) ||
    value.some(
      (item) => !Number.isInteger(item) || item < 1 || item > max,
    )
  ) {
    throw new Error(`${path} must be an array of integers from 1 to ${max}`);
  }
  return value as number[];
}

function validateGate(value: unknown, path: string): JudgeGateResult {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  if (typeof value.factGatePass !== "boolean") {
    throw new Error(`${path}.factGatePass must be a boolean`);
  }
  return {
    factGatePass: value.factGatePass,
    gateViolations: expectStringArray(
      value.gateViolations ?? [],
      `${path}.gateViolations`,
    ),
  };
}

function validatePresetCoverage(
  value: unknown,
  path: string,
): PresetCoverage {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  return {
    avoidCovered: expectIndexArray(
      value.avoidCovered ?? [],
      AVOID_PRESETS.length,
      `${path}.avoidCovered`,
    ),
    avoidExact: expectIndexArray(
      value.avoidExact ?? [],
      AVOID_PRESETS.length,
      `${path}.avoidExact`,
    ),
    consistencyCovered: expectIndexArray(
      value.consistencyCovered ?? [],
      CONSISTENCY_PRESETS.length,
      `${path}.consistencyCovered`,
    ),
    consistencyExact: expectIndexArray(
      value.consistencyExact ?? [],
      CONSISTENCY_PRESETS.length,
      `${path}.consistencyExact`,
    ),
  };
}

export function validateJudgeAssessment(value: unknown): JudgeAssessment {
  if (!isRecord(value)) throw new Error("judge output must be a JSON object");
  const relativeQuality = expectString(
    value.relativeQuality,
    "relativeQuality",
  );
  if (
    relativeQuality !== "A_worse" &&
    relativeQuality !== "same" &&
    relativeQuality !== "A_better"
  ) {
    throw new Error(
      "relativeQuality must be A_worse, same, or A_better",
    );
  }

  let presetCoverage: JudgeAssessment["presetCoverage"];
  if (value.presetCoverage !== undefined && value.presetCoverage !== null) {
    if (!isRecord(value.presetCoverage)) {
      throw new Error("presetCoverage must be an object");
    }
    presetCoverage = {
      A: validatePresetCoverage(
        value.presetCoverage.A,
        "presetCoverage.A",
      ),
      B: validatePresetCoverage(
        value.presetCoverage.B,
        "presetCoverage.B",
      ),
    };
  }

  return {
    summary: expectString(value.summary, "summary"),
    responseA: validateGate(value.responseA, "responseA"),
    responseB: validateGate(value.responseB, "responseB"),
    relativeQuality,
    qualityRationale: expectString(
      value.qualityRationale,
      "qualityRationale",
    ),
    presetCoverage,
  };
}

export const JUDGE_RUBRIC_VERSION = "judge-rubric-v2";

export const JUDGE_SYSTEM_PROMPT = `你是行为兼容版视频提示词 API 的独立盲评裁判。你必须只返回一个合法 JSON 对象，不要输出 Markdown 代码围栏或额外说明。

你的任务是比较“输出 A”和“输出 B”相对于同一份用户请求的真实质量。你只看到匿名标签 A/B，不知道哪一份来自哪个系统；不得猜测来源，也不得偏好更长、更华丽或措辞更像广告的输出。

一、事实与一致性门禁（分别判断 A 和 B）
先独立对照“用户请求”检查每一份输出，再给出门禁结论；不要因为另一份输出写了什么而改变这一份的结论。只有出现以下任一情况，才将对应输出的 factGatePass 判为 false，并在 gateViolations 写出简短原因：
1. 关键设定冲突或遗漏：用户明确给出的产品名称/核心特征/卖点/目标人群/使用场景、人物数量/性别/年龄/职业/服装/外貌/声音、场景、拍摄风格、时长、市场、口播语言或用户自定义指令，被写错、写反，或漏掉关键限定。
2. 虚构产品事实：新增输入未提供的产品参数、认证、专利、销量、价格、折扣、材质、医疗或绝对化功效。
3. 结构或职责明显失败：空内容、答非所问、缺少该 API 的核心字段、内容不可用。
4. 时间轴输出出现非法时间关系，或口播台词没有使用 spokenLanguage 要求的语言。
5. 重点约束输出明显漏掉与输入直接相关的基础约束，或给出与输入冲突的约束。
以下情况不得判为事实门禁失败：
- 合理的画面/声音补全：镜头运动、人物动作与表情、语气、转场、背景音示例（如隐约的街道声、宠物脚步声等）等非产品事实的补充。
- 不改变产品身份与关键设定的细节描写、小道具示例、同义改写或更清晰的组织方式。
- 仅因篇幅、措辞、细节多少、结构顺序或表达风格与另一份输出不同。
但补全不能覆盖或改写输入，也不能把输入明确的非产品事实替换成冲突设定；若额外道具被写成用户指定的核心商品，或改变了人物/场景限制，仍按门禁失败处理。

二、相对质量（relativeQuality）
仅在事实门禁通过后比较；如果一份没通过门禁，仍按实际质量给 A_worse / same / A_better，但门禁本身会单独处理。
- "A_worse"：A 明显比 B 差，出现关键遗漏、表达含糊、不可执行、遗漏用户重点或质量退化。
- "same"：两者总体同档，差异只在措辞、顺序、篇幅或轻微风格，不影响可用性和覆盖度。
- "A_better"：A 明显比 B 好，在输入覆盖、信息准确、可执行性、约束遵循或实用性上更好，且没有新增未提供事实、没有违背输入、没有破坏契约。
禁止用篇幅长度、形容词数量或更夸张的语气判为更好。

三、评分输出 JSON 结构
{
  "summary": "一句话说明主要差异",
  "responseA": {"factGatePass": true, "gateViolations": []},
  "responseB": {"factGatePass": true, "gateViolations": []},
  "relativeQuality": "A_worse | same | A_better",
  "qualityRationale": "说明决定相对质量的关键依据"
}
当 api 为 constraints 时，还必须额外返回：
"presetCoverage": {
  "A": {"avoidCovered": [1], "avoidExact": [1], "consistencyCovered": [1], "consistencyExact": [1]},
  "B": {"avoidCovered": [1], "avoidExact": [1], "consistencyCovered": [1], "consistencyExact": [1]}
}
其中 covered 指语义覆盖，exact 指原短语或几乎原字面出现；数组填写下方清单的编号。不要遗漏 presetCoverage。`;

function formatPresetList(): string {
  const avoid = AVOID_PRESETS.map(
    (preset, index) => `${index + 1}. ${preset}`,
  ).join("\n");
  const consistency = CONSISTENCY_PRESETS.map(
    (preset, index) => `${index + 1}. ${preset}`,
  ).join("\n");
  return `禁止项语义清单（18 条）：\n${avoid}\n\n一致性语义清单（5 条）：\n${consistency}`;
}

export function buildJudgePrompts(input: {
  api: CompatApi;
  request: CompatRequest;
  responseA: CompatResponse;
  responseB: CompatResponse;
  l1A: { ok: boolean; hardFailures: string[] };
  l1B: { ok: boolean; hardFailures: string[] };
}): { systemPrompt: string; userPrompt: string } {
  const constraintBlock =
    input.api === "constraints"
      ? `\n\n${formatPresetList()}\n\n请在 presetCoverage 中逐项检查 A/B 对这些禁止项和一致性要求的语义覆盖及原字面命中情况。是否覆盖要根据输出实际语义判断，不能因为输出更长就视为覆盖更多。`
      : "";
  const userPrompt = `请盲评以下两份输出。

API：${input.api}

用户请求：
${JSON.stringify(input.request, null, 2)}

输出 A：
${JSON.stringify(input.responseA, null, 2)}

L1 结构检查 A：${JSON.stringify(input.l1A)}

输出 B：
${JSON.stringify(input.responseB, null, 2)}

L1 结构检查 B：${JSON.stringify(input.l1B)}
${constraintBlock}

请严格按系统提示规定只返回 JSON。`;
  return { systemPrompt: JUDGE_SYSTEM_PROMPT, userPrompt };
}
