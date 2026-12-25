# AI 视频提示词生成器

根据公开站点 `https://7pk359nstk.coze.site/` 逆向恢复的 Next.js 工程。页面包含 7 步向导：

1. 基础设置
2. 产品信息
3. 场景人物
4. 时间轴
5. 声音设计
6. 重点约束
7. 生成预览

## 本地运行

```bash
npm install
npm run dev
```

打开 `http://localhost:3000`。

生产构建：

```bash
npm run build
npm start
```

## AI 接口状态

工程包含以下服务端接口：

- `POST /api/generate-character`
- `POST /api/generate-timeline`
- `POST /api/generate-audio`
- `POST /api/generate-constraints`

这 4 个接口的**原始服务端提示词没有出现在公开浏览器 bundle 中，仍未恢复**。仓库内的 4 份提示词均明确标注为“行为兼容版提示词，非原站原文”，不宣称与原站服务端提示词相同。

### 默认关闭：保持原版 501

未设置 `AI_COMPAT_MODE=on` 时，4 个接口精确返回原版 501：

```json
{
  "success": false,
  "code": "ORIGINAL_PROMPT_UNAVAILABLE",
  "error": "原始服务端提示词未包含在公开证据中，此接口未实现，避免返回伪造内容。",
  "endpoint": "/api/generate-character"
}
```

### 启用行为兼容模式

在本地环境（不要把密钥写入仓库）配置：

```bash
export AI_COMPAT_MODE=on
export AI_COMPAT_API_BASE=https://cn1.xycai.cn/v1
export AI_COMPAT_API_KEY=your_api_key
export AI_COMPAT_MODEL=deepseek-flash
export AI_COMPAT_MAX_TOKENS=32768
export AI_COMPAT_TIMEOUT_MS=120000
export AI_COMPAT_TEMPERATURE=0.2
export AI_COMPAT_TOP_P=0.95
export AI_COMPAT_RESPONSE_FORMAT=json_schema
export AI_COMPAT_REASONING_EFFORT=high
npm run dev
```

配置说明：

- 成功响应会带 `X-Prompt-Source: behavior-compat` 与 `X-Prompt-Version`。
- 请求使用原生 `response_format: json_schema`（`strict: true`），候选默认 `reasoning_effort=high`、`max_tokens=32768`、超时 120 秒。
- 非法 JSON、非法请求、缺少配置、上游失败、截断或模型输出未通过校验时一律返回 JSON 错误，不使用本地规则或固定模板兜底。
- 关闭 `AI_COMPAT_MODE` 后立即恢复 501。
- 密钥只放在本地环境变量或已被 `.gitignore` 忽略的 `.env*` 文件中；`.scratch/compatible-ai-clone/run-config.json` 不包含密钥。

## 行为兼容提示词与评测

离线评测与原始采样记录位于被忽略的 `.scratch/behavior-clone/`，提示词版本与 SHA-256 如下：

- `character`：`behavior-compat-character-v1`，`2c4c59ec95572221eb864f3f427bfcbdfe1e155a5532387759048e8e83e564f4`
- `timeline`：`behavior-compat-timeline-v4`，`dba6afef047164071e131b3d4ec413bd923b3b0cc107a8978c9620e8b8f8d801`
- `audio`：`behavior-compat-audio-v3`，`886e6c1ed9c9a33583f88c944ef16bc5273ece1369035ad121f682b37c63baf0`
- `constraints`：`behavior-compat-constraints-v2`，`479687fe3df7fba97e8ed46df19ae8e355e309e43936b72a67b30823468382ed`

单人人身约束与口播语言现由请求派生为全局硬约束，同时注入 system/user prompt；L1 会跨字段检查额外人物和跨语言口播，校验失败时把具体违规原因反馈给模型执行一次重试。该修复针对约束穿透根因，不依赖固定模板兜底或关键词替换。

评测模型为 `xycai` 网关的 `deepseek-flash`：候选 `reasoning_effort=high`，裁判 `reasoning_effort=max`，双方均使用原生 `json_schema`。按用户要求，**裁判与候选为同一模型，因此这是同模型匿名交叉评估，不是异源盲评**。

以下评测数字是根因修复前的 `timeline-v3` / `audio-v2` 冻结记录；当前 `timeline-v4` / `audio-v3` 未复用该批盲测回改或再报成绩。要正式验证新版本，需要新建未见过的盲测集。

- 评测预算硬上限为 `10,000,000,000` tokens（100 亿，候选与裁判合计）；当前评测账本累计 `3,925,483` tokens（候选 `766,726`、裁判 `3,158,757`），未超限。原站采样调用 `130/144`。
- 开发集（16 样本双跑取较差）：至少同档 15/16（93.8%），L1 100%，事实门禁 16/16；各接口 character 4/4、timeline 3/4、audio 4/4、constraints 4/4，达到开发集门槛。
- 冻结盲测（48 样本双跑取较差）：至少同档 45/48（93.8%），L1 48/48（100%），各接口均达到 ≥80%；单跑至少同档 93/96（96.9%，95% CI 91.2%–98.9%）。
- 冻结盲测严格门槛未完全通过：候选有 2/48 次事实门禁失败，因此未达到“0 关键退化”要求；该批盲测结果未用于回改提示词。
- 原站 repeat 自一致性（32 对）：至少同档 18/32（56.3%），关键分歧 11 对，说明当前同模型裁判噪声较大；盲测关键分歧 22/48，原站对照门禁失败 39/48。完整记录与原始输出保存在 `.scratch/behavior-clone/evaluations/`。

## 还原范围

- 前端页面、组件、最终提示词生成逻辑和视觉样式来自公开浏览器 bundle。
- 最终预览提示词由原始客户端代码 `src/lib/prompt.ts` 生成，不含服务端猜测内容。
- 4 个 AI 接口提供独立的“行为兼容版”实现；其提示词、响应头与文档均与原始提示词区分。
- `src/components/steps/step-scene.tsx` 修复了 `appearance` 被 `voice` 连续更新覆盖的闭包问题，属于独立 UX 改进，不冒充原版行为。
- 原站 bundle 使用 Next.js 16.1.1；工程采用同主版本安全更新 16.5.3，界面与业务逻辑保持一致。
- 原始静态证据保存在 `evidence/web-bundle.json`、`evidence/web-page.json` 和 `evidence/original-step1.png`。
- 原始服务端源码和 4 个接口的系统提示词不在浏览器 bundle 中，目前明确标记为缺失。
- GitHub 检索结果和缺失项清单见 `evidence/RESTORATION_STATUS.md`。
- 产品图片通过浏览器本地 `FileReader` 处理，不上传到第三方服务。

## 验证命令

```bash
npx tsc --noEmit
node --test scripts/compat-eval/*.test.ts
npm run build
```

## REA 逆向环境

项目已配置 REA MCP：

```toml
[mcp_servers.rea]
command = "npx"
args = ["-y", "rea-agents@7.2.0", "mcp"]
```

对应技能位于 `.agents/skills/reverse-engineer-anything/`。验证命令：

```bash
npx -y rea-agents@7.2.0 mcp doctor
```
