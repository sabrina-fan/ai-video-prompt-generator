"use client";

import { useCallback, useState } from "react";
import { StepIndicator } from "@/components/step-indicator";
import { StepAudio } from "@/components/steps/step-audio";
import { StepBasics } from "@/components/steps/step-basics";
import { StepConstraints } from "@/components/steps/step-constraints";
import { StepPreview } from "@/components/steps/step-preview";
import { StepProduct } from "@/components/steps/step-product";
import { StepScene } from "@/components/steps/step-scene";
import { StepTimeline } from "@/components/steps/step-timeline";
import {
  emptyCharacterData,
  initialWizardData,
  makeId,
} from "@/lib/constants";
import { generateVideoPrompt } from "@/lib/prompt";
import type { TimelineSegment, WizardData } from "@/lib/types";

const STEPS = [
  { id: 0, title: "基础设置", icon: "🎬" },
  { id: 1, title: "产品信息", icon: "📦" },
  { id: 2, title: "场景人物", icon: "🎭" },
  { id: 3, title: "时间轴", icon: "🎞️" },
  { id: 4, title: "声音设计", icon: "🔊" },
  { id: 5, title: "重点约束", icon: "🛡️" },
  { id: 6, title: "生成预览", icon: "✨" },
];

const WORKSHOP_URL =
  "https://bvvp9yto7k.feishu.cn/wiki/Q5JswQwfgiDRYPkGPL5cb4iHnyh?from=from_copylink";
const KNOWLEDGE_BASE_URL =
  "https://bvvp9yto7k.feishu.cn/wiki/ZIbrwShfkirvVok3hIHcUz5nnTc?from=from_copylink";
const WORKSHOP_BANNER =
  "镇涛 AI 实战 · AI带货视频实战工作坊 \u00a0|\u00a0 广州场｜2027年1月7日—8日";

export function PromptWizard() {
  const [currentStep, setCurrentStep] = useState(0);
  const [data, setData] = useState<WizardData>({ ...initialWizardData });
  const [prompt, setPrompt] = useState("");

  const updateData = useCallback(
    <K extends keyof WizardData>(key: K, value: WizardData[K]) => {
      setData((previous) => ({ ...previous, [key]: value }));
    },
    [],
  );

  const addSegment = useCallback(() => {
    const segment: TimelineSegment = {
      id: makeId(),
      startTime: "0",
      endTime: "",
      action: "",
      dialogue: "",
    };
    setData((previous) => ({
      ...previous,
      timeline: [...previous.timeline, segment],
    }));
  }, []);

  const updateSegment = useCallback(
    (id: string, field: keyof TimelineSegment, value: string) => {
      setData((previous) => ({
        ...previous,
        timeline: previous.timeline.map((segment) =>
          segment.id === id ? { ...segment, [field]: value } : segment,
        ),
      }));
    },
    [],
  );

  const removeSegment = useCallback((id: string) => {
    setData((previous) => ({
      ...previous,
      timeline: previous.timeline.filter((segment) => segment.id !== id),
    }));
  }, []);

  const reset = () => {
    setData({ ...initialWizardData, characterData: { ...emptyCharacterData } });
    setPrompt("");
    setCurrentStep(0);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B1120]">
      <div className="shrink-0 border-b border-amber-500/15 bg-amber-500/[0.04] px-6 py-1.5">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <a
            href={WORKSHOP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-amber-400/70 transition-colors hover:text-amber-300"
          >
            {WORKSHOP_BANNER}
          </a>
          <a
            href={KNOWLEDGE_BASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border border-amber-500/15 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-400 transition-all hover:border-amber-500/25 hover:bg-amber-500/15"
          >
            AI 电商知识库
          </a>
        </div>
      </div>
      <header className="shrink-0 border-b border-white/5 bg-[#0B1120]/80 px-6 py-3 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-base">
              🎬
            </div>
            <div>
              <h1 className="text-base font-semibold text-white">
                AI 视频提示词生成器
              </h1>
            </div>
          </div>
          {currentStep < STEPS.length - 1 && (
            <button
              onClick={reset}
              className="rounded-lg px-3 py-1.5 text-xs text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
            >
              重新开始
            </button>
          )}
        </div>
      </header>
      <div className="shrink-0 border-b border-white/5 bg-[#0D1526]/60 px-6 py-2.5">
        <div className="mx-auto max-w-6xl">
          <StepIndicator
            steps={STEPS}
            currentStep={currentStep}
            onStepClick={(step) => {
              if (step < currentStep) setCurrentStep(step);
            }}
          />
        </div>
      </div>
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl px-6 py-6">
          <div className="mb-4">
            <div className="flex items-center gap-2 text-sm text-amber-400/80">
              <span>{STEPS[currentStep].icon}</span>
              <span>
                步骤 {currentStep + 1} / {STEPS.length}
              </span>
            </div>
            <h2 className="mt-1 text-xl font-semibold text-white">
              {STEPS[currentStep].title}
            </h2>
          </div>
          {currentStep === 0 && (
            <StepBasics data={data} updateData={updateData} />
          )}
          {currentStep === 1 && (
            <StepProduct data={data} updateData={updateData} />
          )}
          {currentStep === 2 && <StepScene data={data} updateData={updateData} />}
          {currentStep === 3 && (
            <StepTimeline
              data={data}
              updateData={updateData}
              addSegment={addSegment}
              updateSegment={updateSegment}
              removeSegment={removeSegment}
            />
          )}
          {currentStep === 4 && <StepAudio data={data} updateData={updateData} />}
          {currentStep === 5 && (
            <StepConstraints data={data} updateData={updateData} />
          )}
          {currentStep === 6 && (
            <StepPreview prompt={prompt} onReset={reset} />
          )}
          {currentStep < STEPS.length - 1 && (
            <div className="mt-8 flex items-center justify-between border-t border-white/5 pt-5">
              <button
                onClick={() => {
                  if (currentStep > 0) setCurrentStep((step) => step - 1);
                }}
                disabled={currentStep === 0}
                className="rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-slate-300 transition-all hover:border-white/20 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
              >
                上一步
              </button>
              {currentStep === STEPS.length - 2 ? (
                <button
                  onClick={() => {
                    setPrompt(generateVideoPrompt(data));
                    setCurrentStep(STEPS.length - 1);
                  }}
                  className="rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-amber-500/20 transition-all hover:from-amber-400 hover:to-amber-500 hover:shadow-amber-500/30"
                >
                  生成提示词
                </button>
              ) : (
                <button
                  onClick={() => {
                    if (currentStep < STEPS.length - 1) {
                      setCurrentStep((step) => step + 1);
                    }
                  }}
                  className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-all hover:bg-white/15"
                >
                  下一步
                </button>
              )}
            </div>
          )}
          <div className="mt-12 border-t border-amber-500/10 pt-6 pb-4 text-center">
            <a
              href={WORKSHOP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-amber-400/50 transition-colors hover:text-amber-300"
            >
              {WORKSHOP_BANNER}
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
