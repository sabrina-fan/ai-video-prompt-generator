"use client";

import { useState } from "react";
import {
  characterIssueOptions,
  productIssueOptions,
  sceneIssueOptions,
} from "@/lib/constants";
import type { Option, WizardData } from "@/lib/types";
import { Section, TextField } from "./shared";

const CONSISTENCY_PRESETS = [
  "人物面部特征一致",
  "产品外观不变",
  "场景光线统一",
  "服装造型一致",
  "色调风格统一",
];

function IssueGroup({
  title,
  icon,
  issues,
  selected,
  onToggle,
}: {
  title: string;
  icon: string;
  issues: Option[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-1.5">
        <span className="text-sm">{icon}</span>
        <span className="text-sm font-medium text-slate-300">{title}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {issues.map((issue) => {
          const active = selected.includes(issue.value);
          return (
            <button
              key={issue.value}
              onClick={() => onToggle(issue.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                active
                  ? "border-red-500/30 bg-red-500/10 text-red-300"
                  : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/10 hover:text-slate-300"
              }`}
            >
              {issue.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function StepConstraints({
  data,
  updateData,
}: {
  data: WizardData;
  updateData: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
}) {
  const [generating, setGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const toggleIssue = (issue: string) => {
    const current = data.avoidIssues;
    if (current.includes(issue)) {
      updateData(
        "avoidIssues",
        current.filter((item) => item !== issue),
      );
    } else {
      updateData("avoidIssues", [...current, issue]);
    }
  };

  const generateConstraints = async () => {
    setGenerating(true);
    setStatusMessage("AI 正在分析视频信息，生成重点约束...");
    try {
      const response = await fetch("/api/generate-constraints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          duration: data.duration,
          videoType: data.videoType,
          productName: data.productName,
          productFeatures: data.productFeatures,
          sellingPoints: data.sellingPoints,
          targetAudience: data.targetAudience,
          characterData: data.characterData,
          scene: data.scene,
          shootingStyle: data.shootingStyle,
          market: data.market,
          spokenLanguage: data.spokenLanguage,
        }),
      });
      const result = await response.json();
      if (result.success && result.data) {
        if (Array.isArray(result.data.avoidIssues)) {
          updateData("avoidIssues", result.data.avoidIssues);
        }
        if (result.data.consistencyRequirements) {
          updateData(
            "consistencyRequirements",
            result.data.consistencyRequirements,
          );
        }
        setStatusMessage("AI 已生成约束建议，你可以根据需要调整");
      } else {
        setStatusMessage(result.error || "生成失败，请重试");
      }
    } catch {
      setStatusMessage("网络错误，请重试");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      <Section
        title="重点约束"
        description="这里集中了所有需要避免的问题（产品、人物、场景），确保 AI 生成质量。可以手动选择，也可以让 AI 自动生成。"
      >
        <div className="mb-4">
          <button
            onClick={generateConstraints}
            disabled={generating || !data.productName || !data.videoType}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/20 bg-gradient-to-r from-amber-500/10 to-orange-500/10 py-3 text-sm font-medium text-amber-400 transition-all hover:from-amber-500/15 hover:to-orange-500/15 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {generating ? (
              <>
                <svg
                  className="h-4 w-4 animate-spin"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                AI 正在生成...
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
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
                AI 智能生成约束建议
              </>
            )}
          </button>
          {(!data.productName || !data.videoType) && (
            <p className="mt-1.5 text-center text-xs text-slate-500">
              请先填写产品名称和视频类型
            </p>
          )}
          {statusMessage && !generating && (
            <p className="mt-2 text-center text-xs text-amber-400/70">
              {statusMessage}
            </p>
          )}
        </div>
      </Section>
      {data.avoidIssues.length > 0 && (
        <div className="rounded-2xl border border-red-500/15 bg-red-500/[0.03] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-red-300">
              已选择的禁止项（{data.avoidIssues.length}）
            </h3>
            <button
              onClick={() => updateData("avoidIssues", [])}
              className="rounded-lg px-2 py-1 text-xs text-red-400/60 transition-colors hover:bg-red-500/10 hover:text-red-400"
            >
              清空全部
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {data.avoidIssues.map((issue) => (
              <span
                key={issue}
                className="flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-1 text-xs text-red-300"
              >
                {issue}
                <button
                  onClick={() => toggleIssue(issue)}
                  className="text-red-400/50 hover:text-red-300"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
      <Section
        title="产品相关禁止项"
        description="与产品外观、标识、质感相关的问题。"
      >
        <IssueGroup
          title=""
          icon=""
          issues={productIssueOptions}
          selected={data.avoidIssues}
          onToggle={toggleIssue}
        />
      </Section>
      <Section
        title="人物相关禁止项"
        description="与人物表情、动作、形象一致性相关的问题。"
      >
        <IssueGroup
          title=""
          icon=""
          issues={characterIssueOptions}
          selected={data.avoidIssues}
          onToggle={toggleIssue}
        />
      </Section>
      <Section
        title="场景相关禁止项"
        description="与画面质量、场景连贯性、光线相关的问题。"
      >
        <IssueGroup
          title=""
          icon=""
          issues={sceneIssueOptions}
          selected={data.avoidIssues}
          onToggle={toggleIssue}
        />
      </Section>
      <Section
        title="一致性要求"
        description="描述需要保持一致的元素，确保视频各片段之间的连贯性。"
      >
        <TextField
          label="一致性描述"
          placeholder="如：人物面部特征全程保持一致，产品Logo始终清晰可见..."
          value={data.consistencyRequirements}
          onChange={(value) => updateData("consistencyRequirements", value)}
          multiline
        />
        <div className="mt-3">
          <p className="mb-1.5 text-xs text-slate-500">常见一致性要求：</p>
          <div className="flex flex-wrap gap-1.5">
            {CONSISTENCY_PRESETS.map((preset) => {
              const active = data.consistencyRequirements.includes(preset);
              return (
                <button
                  key={preset}
                  onClick={() => {
                    const current = data.consistencyRequirements;
                    if (active) {
                      updateData(
                        "consistencyRequirements",
                        current
                          .replace(preset, "")
                          .replace(/，+/g, "，")
                          .replace(/^，|，$/g, "")
                          .trim(),
                      );
                    } else {
                      const prefix = current ? "，" : "";
                      updateData(
                        "consistencyRequirements",
                        current + prefix + preset,
                      );
                    }
                  }}
                  className={`rounded-md border px-2 py-1 text-xs transition-all ${
                    active
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                      : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-amber-500/20 hover:text-amber-400"
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>
      </Section>
    </div>
  );
}
