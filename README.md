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

这 4 个接口的原始服务端提示词没有出现在公开浏览器 bundle 中。当前接口只返回
`501 ORIGINAL_PROMPT_UNAVAILABLE`，不提供本地规则、模型猜测或自写提示词替代。
取得原始服务端代码后再逐字恢复。

## 还原范围

- 前端页面、组件、最终提示词生成逻辑和视觉样式来自公开浏览器 bundle。
- 最终预览提示词由原始客户端代码 `src/lib/prompt.ts` 生成，不含服务端猜测内容。
- 原站 bundle 使用 Next.js 16.1.1；工程采用同主版本安全更新 16.5.3，界面与业务逻辑保持一致。
- 原始静态证据保存在 `evidence/web-bundle.json`、`evidence/web-page.json` 和 `evidence/original-step1.png`。
- 原始服务端源码和 4 个接口的系统提示词不在浏览器 bundle 中，目前明确标记为缺失。
- GitHub 检索结果和缺失项清单见 `evidence/RESTORATION_STATUS.md`。
- 产品图片通过浏览器本地 `FileReader` 处理，不上传到第三方服务。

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
