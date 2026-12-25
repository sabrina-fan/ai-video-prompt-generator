"use client";

import { useState } from "react";

const USAGE_TIPS = [
  "将生成的提示词配合产品图片一起输入给 AI 视频生成工具，效果更佳",
  "如果首次生成效果不理想，可以微调提示词中的细节描述后重试",
  "时间轴分段越详细，AI 生成的视频节奏越可控",
  "重点约束部分能有效减少 AI 常见的生成错误",
];

export function StepPreview({
  prompt,
  onReset,
}: {
  prompt: string;
  onReset: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = prompt;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-b from-amber-500/[0.05] to-transparent p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">生成完成</h3>
            <p className="mt-0.5 text-sm text-slate-400">
              以下是根据你的描述生成的视频提示词，可以直接复制使用
            </p>
          </div>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
              copied
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-amber-500/15 text-amber-400 hover:bg-amber-500/20"
            }`}
          >
            {copied ? (
              <>
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                已复制
              </>
            ) : (
              <>
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                  />
                </svg>
                复制提示词
              </>
            )}
          </button>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-[#0B1120] p-5">
          <pre className="whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-slate-200">
            {prompt || "暂无内容，请完成前面的步骤后生成提示词。"}
          </pre>
        </div>
      </div>
      <div className="rounded-2xl border border-white/[0.06] bg-[#131C31]/80 p-5">
        <h4 className="mb-3 text-sm font-semibold text-white">使用建议</h4>
        <ul className="space-y-2 text-sm text-slate-400">
          {USAGE_TIPS.map((tip) => (
            <li key={tip} className="flex items-start gap-2">
              <span className="mt-0.5 text-amber-400">•</span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex justify-center">
        <button
          onClick={onReset}
          className="rounded-xl border border-white/10 px-6 py-2.5 text-sm font-medium text-slate-300 transition-all hover:border-white/20 hover:bg-white/5"
        >
          创建新的提示词
        </button>
      </div>
    </div>
  );
}
