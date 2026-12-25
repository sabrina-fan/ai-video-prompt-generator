# 还原状态与证据边界

原则：只恢复可追溯到原始证据的代码和提示词。任何模型自行编写的提示词都不能作为原站内容，也不能由本地规则或回退逻辑代填。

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

4 个接口统一返回：

```json
{
  "success": false,
  "code": "ORIGINAL_PROMPT_UNAVAILABLE",
  "error": "原始服务端提示词未包含在公开证据中，此接口未实现，避免返回伪造内容。",
  "endpoint": "/api/generate-character"
}
```

工程中不保留自写系统提示词、本地规则回退或模型配置。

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
