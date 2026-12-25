"use client";

import { useState } from "react";
import type { WizardData } from "@/lib/types";
import { Section, TextField } from "./shared";

const AMBIENT_PRESETS = [
  "轻柔背景音乐",
  "自然环境音",
  "城市白噪音",
  "室内安静氛围",
  "欢快节奏音乐",
  "无额外环境声",
];

export function StepAudio({
  data,
  updateData,
}: {
  data: WizardData;
  updateData: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
}) {
  const [generating, setGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const generateAudio = async () => {
    setGenerating(true);
    setStatusMessage("AI 正在生成声音方案...");
    try {
      const response = await fetch("/api/generate-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          duration: data.duration,
          videoType: data.videoType,
          productName: data.productName,
          sellingPoints: data.sellingPoints,
          targetAudience: data.targetAudience,
          usageScenarios: data.usageScenarios,
          characterData: data.characterData,
          shootingStyle: data.shootingStyle,
          market: data.market,
          spokenLanguage: data.spokenLanguage,
        }),
      });
      const result = await response.json();
      if (result.success && result.data) {
        if (result.data.voiceDescription) {
          updateData("voiceDescription", result.data.voiceDescription);
        }
        if (result.data.ambientSound) {
          updateData("ambientSound", result.data.ambientSound);
        }
        setStatusMessage("AI 已生成声音方案，你可以根据需要微调");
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
        title="声音设计"
        description="描述人物的声音特征和环境音效。也可以让 AI 根据视频信息自动生成声音方案。"
      >
        <div className="mb-4">
          <button
            onClick={generateAudio}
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
                AI 智能生成声音方案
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
      <Section
        title="人物声音"
        description="描述人物的声音特征，包括语言、语气、语速等。"
      >
        <TextField
          label="声音描述"
          placeholder="如：年轻女性的声音，普通话标准，语气温柔亲切，语速适中..."
          value={data.voiceDescription}
          onChange={(value) => updateData("voiceDescription", value)}
          multiline
        />
      </Section>
      <Section
        title="口型同步"
        description="是否需要确保人物口型与台词同步。"
      >
        <div className="flex gap-3">
          <button
            onClick={() => updateData("lipSync", true)}
            className={`flex-1 rounded-xl border px-4 py-3 text-sm font-medium transition-all ${
              data.lipSync
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/10"
            }`}
          >
            需要口型同步
          </button>
          <button
            onClick={() => updateData("lipSync", false)}
            className={`flex-1 rounded-xl border px-4 py-3 text-sm font-medium transition-all ${
              !data.lipSync
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/10"
            }`}
          >
            不需要
          </button>
        </div>
      </Section>
      <Section
        title="环境音效"
        description="描述需要保留或添加的环境声音，增强视频的真实感和氛围。"
      >
        <TextField
          label="环境声描述"
          placeholder="如：轻柔的背景音乐、咖啡馆的环境白噪音..."
          value={data.ambientSound}
          onChange={(value) => updateData("ambientSound", value)}
        />
        <div className="mt-3">
          <p className="mb-1.5 text-xs text-slate-500">常见环境声推荐：</p>
          <div className="flex flex-wrap gap-1.5">
            {AMBIENT_PRESETS.map((preset) => (
              <button
                key={preset}
                onClick={() => updateData("ambientSound", preset)}
                className={`rounded-md border px-2 py-1 text-xs transition-all ${
                  data.ambientSound === preset
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                    : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-amber-500/20 hover:text-amber-400"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </Section>
    </div>
  );
}
