# 还原状态与证据边界

原则：原始服务端提示词仍只按可追溯证据恢复。行为兼容版提示词必须明确标注“非原站原文”，不能冒充原站内容，也不能由本地规则或固定模板代填。

## 已从公开客户端证据恢复

- 7 步向导页面、组件、样式和交互。
- 最终视频提示词模板与生成逻辑：`src/lib/prompt.ts`，来自公开浏览器 bundle。
- 4 个接口的调用路径、请求字段和响应结构：
  - `POST /api/generate-character`
  - `POST /api/generate-timeline`
  - `POST /api/generate-audio`
  - `POST /api/generate-constraints`

对应证据：

- `evidence/web-bundle.json`
- `evidence/web-page.json`
- `evidence/original-step1.png`

## 未恢复

- 4 个 API 路由的原始服务端实现。
- 服务端发给模型的系统提示词、用户提示词拼接方式、模型参数和错误处理。
- 原始模型服务与鉴权配置。

公开客户端 bundle 只有接口调用和响应字段，没有服务端提示词。对应脚本的
`.map` 地址返回 `404`，无法通过 source map 恢复服务端代码。

## 当前处理

默认关闭兼容模式时，4 个接口仍统一返回原版 501：

```json
{
  "success": false,
  "code": "ORIGINAL_PROMPT_UNAVAILABLE",
  "error": "原始服务端提示词未包含在公开证据中，此接口未实现，避免返回伪造内容。",
  "endpoint": "/api/generate-character"
}
```

当前仓库另外提供一条显式开启的**行为兼容模式**（`AI_COMPAT_MODE=on`）：

- 4 份提示词位于 `src/lib/server/compat-ai/prompts/`，文件头均标注“行为兼容版提示词，非原站原文”。
- 提示词版本与 SHA-256：
  - `character`：`behavior-compat-character-v1`，`2c4c59ec95572221eb864f3f427bfcbdfe1e155a5532387759048e8e83e564f4`
  - `timeline`：`behavior-compat-timeline-v4`，`dba6afef047164071e131b3d4ec413bd923b3b0cc107a8978c9620e8b8f8d801`
  - `audio`：`behavior-compat-audio-v3`，`886e6c1ed9c9a33583f88c944ef16bc5273ece1369035ad121f682b37c63baf0`
  - `constraints`：`behavior-compat-constraints-v2`，`479687fe3df7fba97e8ed46df19ae8e355e309e43936b72a67b30823468382ed`
- 运行时使用 `xycai` 网关的 `deepseek-flash`，候选 `reasoning_effort=high`，原生 `response_format: json_schema`。
- 成功响应带 `X-Prompt-Source: behavior-compat` 与 `X-Prompt-Version`；缺配置、上游失败或输出不合法时 fail-closed 返回 JSON，不使用本地规则兜底。
- 评测裁判同样使用用户指定的 `deepseek-flash`，`reasoning_effort=max`；因此本轮结果属于**同模型匿名交叉评估，不是异源盲评**。
- 评测预算硬上限 100 亿 tokens（`10,000,000,000`），评测账本累计 `3,925,483` tokens；原站采样 `130/144`。
- 单人人身约束与口播语言已改为请求派生的全局硬约束，并接入 L1 跨字段校验与带具体违规原因的模型重试。

评测摘要（冻结盲测数字来自修复前的 `timeline-v3` / `audio-v2`；`timeline-v4` / `audio-v3` 尚未在未见过的盲测集上重新验收）：

- 开发集：16 样本双跑取较差，至少同档 15/16，L1 100%，事实门禁 16/16，达到开发集门槛。
- 冻结盲测：48 样本双跑取较差，至少同档 45/48（93.8%），L1 48/48（100%），各接口均达到 ≥80%；单跑至少同档 93/96。
- 冻结盲测严格门槛未完全通过：候选有 2/48 次事实门禁失败，未达到“0 关键退化”；该批盲测结果未用于回改提示词。
- 原站 repeat 自一致性仅 18/32（56.3%），盲测关键分歧 22/48、原站对照门禁失败 39/48，说明同模型裁判噪声较大，结论需结合这些局限阅读。

以上行为兼容实现不改变原站提示词仍缺失的结论。若取得原始服务端源码或提示词，应优先按原文恢复并替换兼容版。

另外，`src/components/steps/step-scene.tsx` 修复了 `appearance` 与 `voice` 连续更新时的闭包覆盖问题，作为独立 UX 修复记录。`src/lib/prompt.ts` 未修改（SHA-256：`b7c1a50e0248ff0bdf54bc673551fe304104f86f189452c3b09bacb59235144a`）。

## GitHub 检索

站点内嵌链接指向作者 GitHub `zhengzhentao86`。已核对该作者全部公开仓库，重点包括：

- `zhengzhentao86/zhentao-product-video-prompt-writer`（提交 `bd9d4e0`）
- `zhengzhentao86/reverse-video-prompt`
- `zhengzhentao86/doubao-reverse-video-prompt`
- `zhengzhentao86/wenwen-zhentao`

这些仓库包含相关 Skill 文档，但没有本网页的 4 个 API 路由、请求处理代码或对应系统提示词。GitHub 代码搜索在未登录状态下要求登录，无法继续检索；公开仓库搜索和作者页面列出的全部公开仓库均未命中，本站网页服务端代码看起来未公开。

## 恢复所需的原始材料

满足任一条件即可继续逐字恢复：

1. Coze Coding 项目原始源码目录或导出包。
2. 4 个 API 路由的原始服务端文件。
3. 原站系统提示词的原文或包含原文的备份、日志、仓库。
4. 有权限的原项目导出入口。

## 已确认的官方获取路径

公开页面包含扣子编程项目 ID：`7679663870994317318`。如果该账号仍能访问这个项目，可按官方文档导出完整源码：

1. 登录 https://code.coze.cn/ 并打开项目 `7679663870994317318`。
2. 点击编辑器顶部的文件夹图标，展开 `Projects` 文件树。
3. 点击 `Projects` 旁的下载箭头，将整个项目保存为代码压缩包。
4. 解压后检查 `src/app/api/generate-character/route.ts`、`src/app/api/generate-timeline/route.ts`、`src/app/api/generate-audio/route.ts` 和 `src/app/api/generate-constraints/route.ts`。

官方入口说明：

- https://docs.coze.cn/guides_vibe_coding_environment
- https://docs.meoo.com/features/import-coze

## 非本人项目的访问方式

仅登录自己的账号无法访问同事的私有项目。需要同事在项目页面右上角打开分享，进入**分享完整项目**而不是**分享产物**：

1. 将项目设为只读分享。
2. 设置适当的分享有效期。
3. 原则上保持“允许复制”关闭。
4. 把分享链接发给当前用户。

官方文档说明，被分享者进入只读页面后可以查看项目状态、历史版本，并查看或下载项目代码，但不能编辑。分享完整项目会暴露开发过程、源码和环境变量等敏感信息，下载完成后应及时关闭分享。

官方说明：

- https://docs.coze.cn/guides_share_project

拿到原始材料后，只做原样恢复和证据对照，不进行自行改写。
