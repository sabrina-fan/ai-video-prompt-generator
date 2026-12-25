# 行为兼容版 AI 接口实施计划

- 状态：已按 DeepSeek 配置完成兼容实现、开发集与冻结盲测；原站服务端提示词仍未恢复
- 日期：2026-12-25
- 目标接口：
  - `POST /api/generate-character`
  - `POST /api/generate-timeline`
  - `POST /api/generate-audio`
  - `POST /api/generate-constraints`
- 评审记录：`.scratch/compatible-ai-clone/reviews/agy-review.md`

## 1. 目标

通过低频黑盒采样原站公开接口，整理可验证的行为规格，再独立编写提示词与实现，使 4 个接口满足两层要求：

1. **接口与行为兼容**：请求字段、响应结构、字段类型、语言、市场、人物、产品和时间轴约束与原站一致，前端能够直接使用。
2. **内容质量不退化**：在冻结盲测集上，生成内容至少达到原站同等质量，允许在没有新增事实、没有违背输入、没有破坏接口契约的前提下更好。

本计划产出的提示词统一称为“行为兼容版提示词”，不能标记为原站提示词，也不能声称已经证明二者原文相同。

“更好”只认以下可核对维度：输入覆盖更完整、结果更有用、表达更清晰、约束遵循更稳定、没有额外虚构事实。不得用单纯增加篇幅、堆砌形容词或引入未提供的信息换取“更好”评分。

## 2. 非目标

- 不恢复或宣称恢复原站服务端系统提示词原文。
- 不修改已经确认来自公开客户端 bundle 的 `src/lib/prompt.ts`。
- 不要求逐字复制原站输出，只比较可观察的接口行为与内容质量。
- 不默认替换当前返回 `501 ORIGINAL_PROMPT_UNAVAILABLE` 的接口。
- 不把本地规则、固定模板或模型输出当作原站证据。
- 不在兼容提示词中要求模型虚构原站没有提供、用户输入也没有提供的产品事实。

## 3. 原始证据边界

已确认来自公开客户端证据的事实：

- `evidence/web-bundle.json` 直接证明了 4 个接口的 `call:fetch` 路径；同文件另有 5 处未解析的 `call:fetch`。
- 4 个接口在浏览器端可见的请求字段、响应读取字段和前端写入位置，来自恢复后的 `step-*.tsx`。
- `src/lib/prompt.ts` 是原版最终视频提示词拼装逻辑。
- 上述字段不能视为服务端完整校验规则；前端没有读取的额外响应字段仍可能存在于原站。

尚未取得的事实：

- 4 个服务端路由的系统提示词原文。
- 服务端用户提示词拼接格式、模型提供方、模型名称和解码参数。
- 服务端输入校验、重试、JSON 修复和错误处理细节。

相关记录见 `evidence/RESTORATION_STATUS.md`。

## 4. 已观察接口契约

以下契约来自现有前端源码，是兼容实现的基线。

### 4.1 人物润色

- 触发位置：`src/components/steps/step-scene.tsx`
- 请求字段：
  - `characterData`
  - `videoType`
  - `scene`
  - `shootingStyle`
  - `duration`
  - `market`
  - `spokenLanguage`
- 触发条件：只有 `buildCharacterDescription(characterData)` 非空时才渲染按钮。纯“无人物出镜（纯产品展示）”不会出现该按钮，只能通过直接调用接口测试。
- 响应字段：`success`、`data.description`、可选 `data.voice`。
- 前端写入：`characterData.appearance`、`characterData.voice`。
- `data.voice` 仅在 `data.description` 为真值时才会随同写入。
- 展示条件：仅当 `characterData.appearance.length > 50` 时展示“AI 润色后的人物描述”卡片和人物声音文本。
- 既有前端缺陷：`step-scene.tsx` 连续调用 `updateCharacter("appearance", ...)` 与 `updateCharacter("voice", ...)` 时，两次更新可能基于同一份旧 `characterData`，导致 `voice` 非空时覆盖新写入的 `appearance`。在行为拟合阶段保持原版用于对照；阶段 6 以独立改动修复，并补充该项前端回归测试。

### 4.2 时间轴生成

- 触发位置：`src/components/steps/step-timeline.tsx`
- 请求字段：
  - `duration`
  - `videoType`
  - `productName`
  - `productFeatures`
  - `sellingPoints`
  - `targetAudience`
  - `usageScenarios`
  - `scene`
  - `characterData`
  - `shootingStyle`
  - `market`
  - `spokenLanguage`
  - `timelineInstruction`
- 触发条件：`productName` 或 `videoType` 为空时按钮禁用；`timelineInstruction` 非空时按钮文案变为“按自定义指令重新生成”。
- 响应字段：`success`、`data[]`、可选 `optimized`、可选 `warning`。
- 分段字段：`startTime`、`endTime`、`action`、`preEmotion`、`dialogue`、`postEmotion`。
- 前端兼容规则：`startTime`、`endTime` 接受 `string | number` 并通过 `String(...)` 转换；`data` 为空数组时也会覆盖当前时间轴；`optimized` 中读取的是 `optimized.sellingPoints` 和单数键 `optimized.usageScenario`；`preEmotion`、`postEmotion` 仅在 `dialogue` 非空时参与最终提示词拼装。
- `warning` 非字符串时前端置为空字符串；再次生成若省略 `optimized`，旧的 `optimizedSellingPoints` / `optimizedUsageScenario` 不会被清空。

### 4.3 声音方案

- 触发位置：`src/components/steps/step-audio.tsx`
- 请求字段：
  - `duration`
  - `videoType`
  - `productName`
  - `sellingPoints`
  - `targetAudience`
  - `usageScenarios`
  - `characterData`
  - `shootingStyle`
  - `market`
  - `spokenLanguage`
- 明确不包含：`scene`、`productFeatures`、`lipSync`。
- 触发条件：`productName` 或 `videoType` 为空时按钮禁用。
- 响应字段：`success`、`data.voiceDescription`、`data.ambientSound`。
- 前端写入：`voiceDescription`、`ambientSound`。即使 `data` 是空对象，只要 `success` 为真，前端也会显示“AI 已生成声音方案”，因此兼容实现应返回有内容的有效字段。

### 4.4 重点约束

- 触发位置：`src/components/steps/step-constraints.tsx`
- 请求字段：
  - `duration`
  - `videoType`
  - `productName`
  - `productFeatures`
  - `sellingPoints`
  - `targetAudience`
  - `characterData`
  - `scene`
  - `shootingStyle`
  - `market`
  - `spokenLanguage`
- 明确不包含：`usageScenarios`。
- 触发条件：`productName` 或 `videoType` 为空时按钮禁用。
- 响应字段：`success`、`data.avoidIssues[]`、`data.consistencyRequirements`。
- 前端写入：`avoidIssues`、`consistencyRequirements`。
- 前端现有预设：18 条禁止项和 5 条一致性预设；`src/lib/prompt.ts` 使用精确包含判断，采样后需核实原站返回是否会命中这些预设。

### 4.5 全局契约与边界

- 4 个接口都不发送 `productImage`、`cameraPosition`、`aspectRatio`、`lipSync`。
- 4 个前端都不检查 `response.ok`，直接读取 JSON 中的 `result.error`，因此非 2xx 错误响应也应保持 JSON 结构：`{ success: false, code?, error }`。
- 默认 `spokenLanguage` 是 `"中文"`，但选项值是 `"普通话"`；未填写自定义值时可能发送字面量 `"__custom__"`。兼容实现应把这些值按真实输入处理，不做静默纠正。
- 当前关闭态响应来自 `src/lib/server/original-api-unavailable.ts`，结构为：
  - `success`
  - `code`
  - `error`
  - `endpoint`

## 5. 采样前技术门槛

站点为同事项目，采样许可已经确认，不再把站点授权或反爬作为计划门槛。开始采样前只检查技术准备：

1. 固定 4 个接口的测试输入、虚构产品目录和 `baseline / train / dev / held_out / repeat` 标记。
2. 采样脚本支持离线 `--dry-run`，验证请求构造、响应哈希、预算预扣、超时和异常停止逻辑。
3. 串行执行，每次间隔至少 2 秒，单次请求超时 30 秒。
4. 每次请求发出前先持久化递增计数器，避免中断后重启导致超预算。
5. 遇到非预期状态码、HTML 响应、非 JSON 响应或字段结构异常时立即记录并停止，避免浪费预算。
6. 原始样本只记录请求、响应、状态码、耗时、时间和哈希，不记录无关运行凭据。

## 6. 数据采集计划

### 6.1 存储与标记

派生样本统一保存到 `.scratch/behavior-clone/`，不放入 `evidence/`，避免与原站静态证据混合。

- `raw/*.json`：完整请求、响应、状态码、耗时和采样时间。
- `manifest.json`：接口、样本 ID、集合标记、产品品类、变量维度、`requestHash`、`responseHash`、重复来源和备注。
- `held-out.json`：冻结的盲测样本，内容哈希在提示词拟合前确定，之后不改写。
- 每条派生记录必须带 `isOriginalPrompt: false` 或等价标记。

### 6.2 采样预算

原站接口采样硬上限为 144 次，其中预先分配 128 次，保留 16 次用于技术失败后的同集合补齐。兼容模型自身的开发与评测调用单独统计，不计入原站 144 次上限。

每接口分配如下：

- 基线兼噪声样本：2 次，共 8 次；同一固定输入连续采样两次，用于了解原站输出波动。
- 训练样本：6 次，共 24 次。
- 开发样本：4 次，共 16 次。
- 冻结盲测样本：12 次，共 48 次。
- 稳定性复测：从本接口 12 个盲测输入中选 8 个，再对原站各调用一次，共 32 次；采集后立即封存，阶段 5 前不得读取或用于标定评分表。
- 预留：全局共享 16 次，每接口参考 4 次，仅用于补齐技术失败或经确认后扩充覆盖；不得用于反复重跑已失败的盲测集调参。

合计：原站计划调用 128 次，硬上限 144 次。盲测唯一输入为 48 个，占计划调用的 37.5%，占硬上限的 33.3%。

### 6.3 变量覆盖与切分

训练、开发和盲测必须使用互不重合的虚构产品品类与产品名称，避免同一产品的参数插值冒充泛化能力。

公共高风险变量：

- `duration`：5、15、30、60、120 秒边界及 15/30 秒分档附近。
- `videoType`：至少覆盖 4 种代表类型。
- `market` 与 `spokenLanguage`：中文、英语及至少 1 个其他市场组合，并包含市场与语言错配样本。
- 文本长度：极短、普通、较长输入。
- 输入完整度：能由页面产生的空值、自定义值和 `__custom__`。

接口专属变量：

- 人物：单人、双人、无人物直调；年代、性别、职业、服装、场景、拍摄风格、已有外貌和已有声音。
- 时间轴：空/非空 `timelineInstruction`、空/非空卖点、空/非空产品特征、空/非空使用场景、多卖点、120 秒边界。
- 声音：空/非空 `usageScenarios`、不同拍摄风格、市场与语言、声音描述与环境声边界。
- 约束：有无人物、空/非空产品特征、空/非空场景，并对照 18 条预设禁止项和 5 条一致性预设。

训练集每接口 6 个样本，采用高风险变量分层抽样，不承诺单因素穷举；阶段 0 的采样矩阵必须逐字段标出变量落在 train / dev / held_out 的分布。开发集用于组合验证，盲测集使用未见过的产品品类和组合输入。盲测集在提示词拟合前冻结，不参与任何提示词修改。

## 7. 评测设计

### 7.1 L1 确定性检查

以下确定性硬性检查必须 100% 通过；正则预警只产生确定性状态标记，不在 L1 直接判死：

- 响应是合法 JSON，`success` 为真，字段和数组类型符合接口契约。
- 时间轴的 `startTime`、`endTime` 先按 `Number(...)` 转换，再检查有限、非负且 `endTime > startTime`；不得把合法的字符串数字误判为失败。
- 必需字段非空，且只校验该接口实际接收的输入字段与输出是否直接冲突；例如 `generate-character` 请求不含 `productName`，不执行产品名称一致性检查。
- 对输入中未出现的认证、数字参数或功效词做确定性的 `clean | flagged` 标记；`flagged` 不在 L1 判死，统一交由 L2 事实门禁复核。
- 目标口播语言只强约束时间轴 `dialogue`；其余描述、动作、声音和约束字段默认保持中文，除非原站采样证实这些字段会随口播语言切换。
- 整体结构符合该接口用途。

时间轴分段数量、建议长度等规则必须先从样本归纳，再写入验证器，不能提前凭经验假定。

### 7.2 L2 相对质量盲评

每个盲测样本使用原站响应作为对照，对候选响应进行盲评。评测时隐藏来源，并对每个 A/B 对执行交换顺序双评：`(Original, Candidate)` 与 `(Candidate, Original)`；两次结论不一致时记为“关键分歧”，交由人工复核。

有 `orig1` / `orig2` 的原站重复样本固定以 `orig1` 作为主对照；`orig2` 仅用于计算“原站对原站”自一致性基线或在阶段 5 双评时补充报告。若原站对照自身未通过 L1 或事实门禁，候选通过时判为 `2`，并单列原站失败数。

采用二维判定：

1. **一致性与事实门禁**：通过 / 不通过。出现契约错误、关键事实冲突、虚构产品功效、错误语言或错误人物数量即不通过。
2. **相对质量**：
   - `0`：明显比原站差，包括关键退化或内容不可用。
   - `1`：与原站同档。
   - `2`：在原站基础上更好，且没有新增未提供事实、没有违背输入、没有破坏契约。

“至少同档”判定为：一致性与事实门禁通过，且相对质量为 `1` 或 `2`。

盲评使用固定评分表；裁判版本、评分表和原始输出全部保存。关键分歧应由主线程或人工复核。

原计划要求裁判与兼容实现使用不同模型；2026-12-25 用户明确指定候选与裁判均使用 xycai 网关的 `deepseek-flash`，候选 `reasoning_effort=high`、裁判 `reasoning_effort=max`。因此本轮实际执行的是**同模型匿名交叉评估，不是异源盲评**；报告必须披露该限制与关键分歧。

`generate-constraints` 的评分表必须包含 18 条禁止项和 5 条一致性预设的语义覆盖与精确匹配检查，不能用自由文本“更详细”抵消预设项缺失。

阶段 3 只使用 baseline 重复对做初版评分表校准；完整的“原站对原站”噪声基线在阶段 5 与盲测结果并列输出。若原站自身波动较大，要单独报告，不能把原站随机波动全部归因于兼容实现。

### 7.3 防过拟合与稳定性

- 训练、开发和盲测集使用不同产品品类与名称；盲测集物理隔离并记录哈希。
- 开发集与盲测集均让兼容模型对每个输入生成两次。两次都必须通过 L1 和事实门禁。
- 单样本最终等级取两次生成中较差的一次，避免用偶然一次“更好”掩盖另一次退化。
- 原站每个接口复测 8 个盲测输入，用于报告原站自身重复一致性。
- 盲测同时报告 96 次单跑与 48 组双跑取较差两套“同档/更优/更差率”和 95% Wilson 置信区间，不能只给其中一套。
- 达到开发集门槛后，冻结盲测只运行一次。失败后不得用这批盲测结果调参；若要继续，只能新建未见过的盲测集并重新登记预算。

### 7.4 验收门槛

#### 开发集门槛

- 开发集按每样本双跑取较差口径验收。
- L1 确定性检查 100% 通过。
- 关键事实与契约退化 0 个。
- 至少同档率不低于 85%（16 个开发样本中至少 14 个）。
- 每个单一接口至少 3/4 样本同档或更优。

#### 冻结盲测门槛

- 候选输出 L1 确定性检查 100% 通过。
- 关键事实与契约退化 0 个。
- 按 48 组“双跑取较差”主口径，至少同档率不低于 90%（48 个盲测样本中至少 44 个）。
- 按 48 组主口径，每个单一接口至少同档率不低于 80%（每接口 12 个中至少 10 个）。
- 同时报告 96 次单跑的“同档率”“更优率”“更差率”和 95% Wilson 置信区间；若原站自身存在 L1 或门禁失败，补充报告候选单跑失误数是否不高于原站。
- 记录提示词版本与 SHA-256、模型快照、温度、`top_p`、`max_tokens`、`seed`、`response_format`、裁判版本及原始输出路径。

该门槛是对冻结盲测集的验收标准，不承诺任意随机输出在任意时刻都绝对不低于原站；通过增加样本、双跑和盲评来降低随机性与过拟合风险。

## 8. 提示词拟合流程

1. 先完成接口契约校验器、采样脚本和样本登记，不提前编写提示词。
2. 每个接口只基于训练与开发样本独立建立兼容提示词，文件头必须标注“行为兼容版，非原站原文”。
3. 提示词必须包含：输出结构、输入边界、忠实度规则、禁止虚构、语言与市场规则、质量清单。
4. 每轮只改一个维度：结构约束、覆盖度、语言规则、长度控制、风格对齐或事实边界。
5. 只使用训练集和开发集迭代；每轮记录失败样例、改动原因和验证器结果。
6. 达到开发集门槛后冻结提示词，再执行一次盲测。
7. 允许在清晰度、覆盖度和实用性上优于原站，但不得以更长输出、更多夸张措辞或新增事实替代。

## 9. 实现方案

计划新增：

- `src/lib/server/compat-ai/validators.ts`：运行时请求/响应校验。
- `src/lib/server/compat-ai/providers.ts`：可注入 `fetch` 的极简 OpenAI 兼容适配器。
- `src/lib/server/compat-ai/character.ts`：人物兼容生成。
- `src/lib/server/compat-ai/timeline.ts`：时间轴兼容生成。
- `src/lib/server/compat-ai/audio.ts`：声音兼容生成。
- `src/lib/server/compat-ai/constraints.ts`：约束兼容生成。
- `src/lib/server/compat-ai/prompts/*.ts`：以 TypeScript 常量保存的版本化行为兼容提示词。
- `scripts/compat-eval/`：离线采样、盲测、评分与报告脚本，不被 Next.js 路由导入。

接口边界：

- 路由层只解析请求、调用领域函数、转换响应。
- 外部响应在边界校验一次，错误映射为明确 JSON 错误。
- 模型配置通过环境变量提供，例如：
  - `AI_COMPAT_MODE`
  - `AI_COMPAT_API_BASE`
  - `AI_COMPAT_API_KEY`
  - `AI_COMPAT_MODEL`
  - `AI_COMPAT_TIMEOUT_MS`
  - `AI_COMPAT_MAX_TOKENS`
  - `AI_COMPAT_TEMPERATURE`
  - `AI_COMPAT_TOP_P`
  - `AI_COMPAT_SEED`
  - `AI_COMPAT_RESPONSE_FORMAT`
  - `AI_COMPAT_REASONING_EFFORT`
- 默认值：`AI_COMPAT_RESPONSE_FORMAT=json_schema`、`AI_COMPAT_REASONING_EFFORT=high`、`AI_COMPAT_MAX_TOKENS=32768`、`AI_COMPAT_TIMEOUT_MS=120000`。
- 默认关闭，4 个接口保持返回原版 `501 ORIGINAL_PROMPT_UNAVAILABLE`（含 `endpoint`）。
- 只有 `AI_COMPAT_MODE=on` 才启用兼容实现，并在响应中增加 `X-Prompt-Source: behavior-compat`。
- 兼容模式缺配置、上游失败或模型输出不合法时 fail-closed 返回 JSON，不返回 HTML，不使用本地规则或固定模板兜底。
- 保持零新增运行时依赖，手写 TypeScript 校验器；离线脚本和测试使用 Node 内置能力或已确认的开发工具，不把评测代码打入运行时。
- 仅对非截断的非法 JSON / Schema 失败最多重试一次；`finish_reason === "length"` 与非预期 HTTP 错误不重试。
- 检查 `finish_reason === "length"`，截断输出直接按失败处理。
- 日志默认记录提示词版本、模型、耗时、重试和错误类别。
- 阶段 6 修复 `step-scene.tsx` 的 `appearance` 被 `voice` 覆盖问题，并把它记录为独立的用户体验改进，不冒充原版行为。
- 任何阶段都不得修改 `src/lib/prompt.ts`。

## 10. 分阶段计划与验收

### 阶段 0：技术配置

- 交付：模型与运行时配置、采样集清单、预算和日志字段约定。
- 验收：采样矩阵、集合标签和 144 次硬上限均可由脚本检查。

### 阶段 1：契约与验证器 v0

- 交付：4 个接口的请求/响应类型、L1 校验器、离线 `--dry-run` 采样器和合成测试样例。
- 验收：覆盖成功、缺字段、错误类型、空数组、`string | number` 时间和 `__custom__`；预算计数器与 2 秒串行间隔在演练中生效。

### 阶段 2：受控采样

- 交付：baseline、train、dev、held-out、repeat 原始样本和 manifest。
- 验收：总调用不超过 144；每接口 12 个盲测唯一输入、8 个复测样本；`requestHash`、`responseHash` 和集合标签完整。

### 阶段 3：基线标定

- 交付：L1 校验器 v1、仅基于 baseline / train / dev 校准的盲评评分表、baseline 噪声初测。
- 验收：同一批样本重复运行确定性检查结果一致；阶段 3 不读取 32 条封存盲测复测；裁判版本可追溯。

### 阶段 4：离线兼容实现与提示词 v1

- 交付：4 份标注为兼容版的提示词、离线领域函数和评测脚本；不接入正式 API 路由。
- 验收：达到开发集门槛；默认启动配置下正式接口仍返回 501。

### 阶段 5：冻结盲测

- 交付：解封并报告完整的原站自一致性基线、96 次单跑与 48 组双跑取较差两套同档/更优/更差统计、Wilson 置信区间和稳定性报告。
- 验收：达到第 7.4 节冻结盲测门槛，且 blind 结果未回流调参。

### 阶段 6：可选启用与回归

- 交付：环境变量说明、README 与状态文档更新、启用和回滚说明、`step-scene.tsx` 修复及测试。
- 验收：默认关闭时 4 个接口精确返回原版 501；显式开启后 4 个页面回归通过；关闭后立即恢复 501；`src/lib/prompt.ts` 无改动。

## 11. 主要风险与处置

- 原站与本地使用不同模型：以盲测相对质量兜底，不承诺逐字一致。
- 模型输出有随机性：候选双跑取较差、原站复测、冻结盲测和置信区间共同控制。
- 样本规模仍有不确定性：盲测每接口 12 个，报告置信区间，不把结果包装成全局保证。
- 过度拟合：训练、开发、盲测使用不同产品品类；盲测物理隔离且只跑一次。
- 原站提示词或模型发生变化：记录采样日期、响应哈希和原始输出，出现漂移时重新采样。
- 误标为原始提示词：文件头、响应头、README 和计划记录统一标注“行为兼容版”。
- 服务端原文始终不可得：兼容版完成后仍保留缺失说明，不修改证据结论。

## 12. 已确认事项与待确认事项

已确认：

- 站点为同事项目，允许低频采样。
- 原站采样预算可扩大；本计划采用 144 次硬上限。
- 验收标准为接口行为兼容且内容质量至少同档，允许合规前提下更好。
- `step-scene.tsx` 的既有覆盖问题在阶段 6 修复，作为独立 UX 改进。
- 模型与运行时：xycai 网关 `deepseek-flash`，候选 `reasoning_effort=high`，裁判 `reasoning_effort=max`，双方 `response_format=json_schema`。
- 兼容模式默认关闭；显式设置 `AI_COMPAT_MODE=on` 才启用，4 个接口已完成本机回归。
- 阶段 5 已执行一次冻结盲测；盲测结果未用于回改提示词。

仍待确认：

1. 是否能取得原站服务端提示词原文并替换当前行为兼容版。
2. 是否新建未见过的盲测集（当前原站调用已用 130/144），在“0 事实门禁退化”口径下重新验收。
3. 是否在部署环境正式启用兼容模式（当前默认关闭）。

## 13. 执行结果（2026-12-25）

模型与运行时：

- 候选：`xycai` / `deepseek-flash`，`reasoning_effort=high`，`response_format=json_schema`，温度 0.2，`top_p=0.95`，`max_tokens=32768`。
- 裁判：同为 `xycai` / `deepseek-flash`，`reasoning_effort=max`，`response_format=json_schema`；属于用户指定的同模型匿名交叉评估，不是异源盲评。
- 评测预算硬上限 100 亿 tokens（`10,000,000,000`，候选与裁判合计）；实际累计 `3,925,483` tokens（候选 `766,726`、裁判 `3,158,757`），未超限；原站采样 `130/144`。
- 冻结盲测时使用的提示词版本：`character-v1`、`timeline-v3`、`audio-v2`、`constraints-v2`，SHA-256 记录在 `.scratch/behavior-clone/prompt-freeze.json`、README 和 `evidence/RESTORATION_STATUS.md`。

评测结果（双跑取较差为主口径）：

- 开发集：至少同档 15/16（93.8%），L1 100%，事实门禁 16/16；分接口 character 4/4、timeline 3/4、audio 4/4、constraints 4/4，达到开发集门槛。
- 冻结盲测：至少同档 45/48（93.8%，95% CI 83.2%–97.9%），L1 48/48（100%），分接口 character 12/12、timeline 11/12、audio 10/12、constraints 12/12，均达到 ≥80%。
- 冻结盲测严格门槛未完全通过：候选有 2/48 次事实门禁失败，未达到“0 关键退化”；按协议未使用该批盲测结果回改提示词。
- 单跑统计：至少同档 93/96（96.9%，95% CI 91.2%–98.9%）。
- 原站 repeat 自一致性：32 对中至少同档 18/32（56.3%），关键分歧 11 对；盲测关键分歧 22/48、原站对照门禁失败 39/48。同模型裁判噪声较大，是当前评测的重要限制。

阶段 6：已接入 4 个 API 路由、补齐 JSON 错误映射与 fail-closed、修复 `step-scene.tsx` 的 `characterData` 连续更新覆盖问题，并完成类型检查、单元测试、构建及默认 501/兼容模式 4 接口回归。

## 14. 根因修复（2026-12-25）

针对冻结盲测中暴露的 2 个候选约束违规，按根因修复而非输出后修补：

1. `timeline-heldout-07` run 1：单人出镜请求在 `action` 与 `optimized.usageScenario` 中出现“同车人”，说明场景上下文被错误扩展为额外人物。
2. `audio-heldout-12` run 1：西班牙语口播请求出现“直接报出中文产品名”，说明“中文说明文字”和“目标语言口播内容”的边界未被强制；同时空的 `targetAudience` / `usageScenarios` 被写成元信息说明。

修复结构：

- 新增请求派生的全局硬约束模块 `src/lib/server/compat-ai/invariants.ts`，统一生成人物数量、口播语言、未提供字段三类约束，并渲染进 system/user prompt。
- `timeline-v4` 与 `audio-v3` 明确“场景/使用场景只提供环境与动作语境，不能扩展人物数量”，并将所有实际说出的产品名、关键词和短句统一绑定到 `spokenLanguage`；空字段不再要求显式覆盖成元说明。
- L1 增加跨字段额外人物检测与非中文口播中的中文内容检测；失败信息由 provider 原样反馈给模型，模型获得一次针对性重试机会；仍不合法则 fail-closed。
- 新增 12 项回归测试（总计 30 项），覆盖正面、否定/比喻/译名引用不误报、提示词动态约束、跨字段人物校验、非中文口播校验、违规感知重试和最终成功。

验证结果：

- `npx tsc --noEmit`、30 项测试和 `npm run build` 通过。
- 回放旧 128 次开发集与盲测候选：命中原始 2 个硬失败，并额外识别 `audio-heldout-05` run 2 中一条原 L1 漏检的同类“直接说出产品名中文原文”违规；无其他误判。
- 当前版本新合成场景真实模型冒烟（非冻结盲测样本）：timeline（英语、单人、家庭聚会/办公室午休）与 audio（西班牙语、单人、空 `targetAudience`/`usageScenarios`）均首次通过 L1；timeline 未引入额外人物，audio 使用西语产品名且未写空字段元说明。
- 未超原站采样硬上限（仍为 `130/144`）；旧 `heldout-v1` 继续保留为修复前版本的历史盲测记录，未用于宣称新版本盲测通过。
