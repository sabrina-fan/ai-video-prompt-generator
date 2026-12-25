"use client";

import { useState } from "react";
import { makeId } from "@/lib/constants";
import type { TimelineSegment, WizardData } from "@/lib/types";
import { Section, TextField } from "./shared";

export function StepTimeline({
  data,
  updateData,
  addSegment,
  updateSegment,
  removeSegment,
}: {
  data: WizardData;
  updateData: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
  addSegment: () => void;
  updateSegment: (
    id: string,
    field: keyof TimelineSegment,
    value: string,
  ) => void;
  removeSegment: (id: string) => void;
}) {
  const [generating, setGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [warning, setWarning] = useState("");

  const generateTimeline = async () => {
    setGenerating(true);
    setStatusMessage(
      data.timelineInstruction
        ? "AI 正在按你的自定义指令生成时间轴..."
        : "AI 正在根据产品信息生成时间轴...",
    );
    setWarning("");
    try {
      const response = await fetch("/api/generate-timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          duration: data.duration,
          videoType: data.videoType,
          productName: data.productName,
          productFeatures: data.productFeatures,
          sellingPoints: data.sellingPoints,
          targetAudience: data.targetAudience,
          usageScenarios: data.usageScenarios,
          scene: data.scene,
          characterData: data.characterData,
          shootingStyle: data.shootingStyle,
          market: data.market,
          spokenLanguage: data.spokenLanguage,
          timelineInstruction: data.timelineInstruction || "",
        }),
      });
      const result = await response.json();
      if (result.success && Array.isArray(result.data)) {
        const segments: TimelineSegment[] = result.data.map(
          (item: {
            startTime: string | number;
            endTime: string | number;
            action?: string;
            preEmotion?: string;
            dialogue?: string;
            postEmotion?: string;
          }) => ({
            id: makeId(),
            startTime: String(item.startTime),
            endTime: String(item.endTime),
            action: item.action || "",
            preEmotion: item.preEmotion || "",
            dialogue: item.dialogue || "",
            postEmotion: item.postEmotion || "",
          }),
        );
        updateData("timeline", segments);
        const optimized = result.optimized || {};
        if (optimized.sellingPoints) {
          updateData("optimizedSellingPoints", optimized.sellingPoints);
        }
        if (optimized.usageScenario) {
          updateData("optimizedUsageScenario", optimized.usageScenario);
        }
        setWarning(
          typeof result.warning === "string" ? result.warning : "",
        );
        setStatusMessage("AI 已生成时间轴，你可以继续微调每个时间段的细节");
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
        title="时间轴分段"
        description="将视频拆分为多个时间段，为每个时间段设计人物动作、产品动作、镜头画面和台词。也可以让 AI 根据产品信息自动生成。"
      >
        <div className="mb-4">
          <label className="mb-1.5 block text-sm font-medium text-slate-300">
            自定义分镜与节奏指令（选填）
          </label>
          <textarea
            value={data.timelineInstruction || ""}
            onChange={(event) =>
              updateData("timelineInstruction", event.target.value)
            }
            placeholder="可输入你想指定的开头钩子、镜头节奏或关键画面，不填则由 AI 自动规划。示例：0-3秒先拍痛点特写；中间加入使用前后对比；结尾人物手持产品自然展示，整体节奏偏快。"
            rows={3}
            className="w-full resize-none rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors focus:border-amber-500/30"
          />
        </div>
        <div className="mb-4">
          <button
            onClick={generateTimeline}
            disabled={
              generating || !data.productName || !data.videoType
            }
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
                {data.timelineInstruction
                  ? "按自定义指令重新生成"
                  : "AI 智能生成时间轴"}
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
          {warning && !generating && (
            <div className="mt-2 rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2">
              <p className="text-xs leading-relaxed text-orange-300">
                {warning}
              </p>
            </div>
          )}
        </div>
        <div className="space-y-4">
          {data.timeline.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/10 py-8 text-center">
              <p className="text-sm text-slate-500">还没有添加时间轴分段</p>
              <p className="mt-1 text-xs text-slate-600">
                点击上方 AI 生成按钮，或手动添加时间段
              </p>
            </div>
          )}
          {data.timeline.map((segment, index) => (
            <div
              key={segment.id}
              className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/15 text-xs font-semibold text-amber-400">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium text-slate-300">
                    时间段 {index + 1}
                  </span>
                </div>
                <button
                  onClick={() => removeSegment(segment.id)}
                  className="rounded-lg px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                >
                  删除
                </button>
              </div>
              <div className="mb-3 flex items-center gap-2">
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-slate-500">
                    开始时间（秒）
                  </label>
                  <input
                    type="text"
                    value={segment.startTime}
                    onChange={(event) =>
                      updateSegment(
                        segment.id,
                        "startTime",
                        event.target.value,
                      )
                    }
                    placeholder="0"
                    className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/30"
                  />
                </div>
                <span className="mt-5 text-slate-500">—</span>
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-slate-500">
                    结束时间（秒）
                  </label>
                  <input
                    type="text"
                    value={segment.endTime}
                    onChange={(event) =>
                      updateSegment(segment.id, "endTime", event.target.value)
                    }
                    placeholder="5"
                    className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/30"
                  />
                </div>
              </div>
              <div className="mb-3">
                <TextField
                  label="动作与画面描述"
                  placeholder="描述人物动作、产品动作和镜头画面..."
                  value={segment.action}
                  onChange={(value) =>
                    updateSegment(segment.id, "action", value)
                  }
                  multiline
                />
              </div>
              {segment.dialogue && (
                <div className="mb-3 space-y-3 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                  <p className="text-xs text-slate-500">
                    情绪表演说明（不会念出口，仅指导表演；口播语速按每秒 4—5 字预算）
                  </p>
                  <TextField
                    label="【开口前情绪与状态】"
                    placeholder="如：抿了下嘴，眉头微皱，手指轻敲桌面，带着一点不耐烦的期待..."
                    value={segment.preEmotion || ""}
                    onChange={(value) =>
                      updateSegment(segment.id, "preEmotion", value)
                    }
                  />
                  <TextField
                    label="【说完后的情绪与反应】"
                    placeholder="如：说完挑眉看向镜头，把杯子朝镜头递近半掌，露出放松的笑..."
                    value={segment.postEmotion || ""}
                    onChange={(value) =>
                      updateSegment(segment.id, "postEmotion", value)
                    }
                  />
                </div>
              )}
              <div>
                <TextField
                  label="台词（可选）"
                  placeholder="如：这款面霜真的太好用了..."
                  value={segment.dialogue}
                  onChange={(value) =>
                    updateSegment(segment.id, "dialogue", value)
                  }
                />
              </div>
            </div>
          ))}
          <button
            onClick={addSegment}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 py-3 text-sm text-slate-400 transition-all hover:border-amber-500/30 hover:bg-amber-500/5 hover:text-amber-400"
          >
            <span className="text-lg leading-none">+</span>
            手动添加时间段
          </button>
        </div>
      </Section>
    </div>
  );
}
