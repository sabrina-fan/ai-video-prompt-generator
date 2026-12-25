"use client";

import {
  aspectRatioOptions,
  customValue,
  durationBucket,
  isCustom,
  marketOptions,
  spokenLanguageOptions,
  videoTypeOptions,
} from "@/lib/constants";
import type { WizardData } from "@/lib/types";
import { OptionGrid, Section } from "./shared";

export function StepBasics({
  data,
  updateData,
}: {
  data: WizardData;
  updateData: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
}) {
  const bucket = durationBucket(data.duration);
  return (
    <div className="space-y-5">
      <Section
        title="视频时长"
        description="拖动滑块选择视频时长（5~120秒）。不同时长的视频节奏和分段策略不同。"
      >
        <div className="space-y-3">
          <div className="flex items-center gap-4">
            <span className="w-8 text-right text-xs text-slate-500">5s</span>
            <div className="relative flex-1">
              <input
                type="range"
                min={5}
                max={120}
                value={data.duration}
                onChange={(event) =>
                  updateData("duration", Number(event.target.value))
                }
                className="duration-slider w-full"
              />
            </div>
            <span className="w-8 text-xs text-slate-500">120s</span>
          </div>
          <div className="flex items-center justify-center">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-6 py-3 text-center">
              <span className="text-2xl font-bold text-white">
                {data.duration}
              </span>
              <span className="ml-1 text-sm text-slate-400">秒</span>
            </div>
          </div>
          {bucket === "short" && (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-2.5 text-sm text-emerald-400">
              短视频，适合快速展示单一卖点，节奏紧凑。
            </div>
          )}
          {bucket === "medium" && (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-2.5">
              <p className="text-sm font-medium text-amber-400">
                超过15秒，需要使用 Seedance 2.5 才能制作
              </p>
              <p className="mt-1 text-xs text-amber-400/60">
                较长的视频可以展开更多卖点，建议分2~3个时间段来组织节奏。
              </p>
            </div>
          )}
          {bucket === "long" && (
            <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 px-4 py-2.5">
              <p className="text-sm font-medium text-orange-400">
                超过30秒，需要提供对应的参考图
              </p>
              <p className="mt-1 text-xs text-orange-400/60">
                长视频必须提供参考图来锁定人物一致性和场景一致性，否则AI生成的画面容易出现人物/场景跳变。建议提供多角度产品图、人物参考图、场景参考图。
              </p>
            </div>
          )}
        </div>
      </Section>
      <Section
        title="画面比例"
        description="根据投放平台选择合适的画面比例。竖屏适合短视频平台，横屏适合长视频或品牌宣传。"
      >
        <OptionGrid
          options={aspectRatioOptions}
          selected={data.aspectRatio}
          onSelect={(value) => updateData("aspectRatio", value)}
        />
      </Section>
      <Section
        title="视频类型"
        description="选择电商带货视频的类型，不同类型有不同的叙事结构和节奏。"
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {videoTypeOptions.map((option) => {
            const isSelected = data.videoType === option.value;
            return (
              <button
                key={option.value}
                onClick={() => updateData("videoType", option.value)}
                className={`rounded-xl border px-4 py-3 text-left transition-all ${
                  isSelected
                    ? "border-amber-500/40 bg-amber-500/10 shadow-sm shadow-amber-500/5"
                    : "border-white/[0.06] bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.04]"
                }`}
              >
                <span
                  className={`text-sm font-medium ${
                    isSelected ? "text-amber-300" : "text-slate-300"
                  }`}
                >
                  {option.label}
                </span>
                <p
                  className={`mt-0.5 text-xs ${
                    isSelected ? "text-amber-400/60" : "text-slate-500"
                  }`}
                >
                  {option.desc}
                </p>
              </button>
            );
          })}
        </div>
      </Section>
      <Section
        title="目标市场与口播语言"
        description="选择视频投放的国家/地区与口播语言。提示词结构仍为中文，但口播台词会用所选语言表达，人物形象与措辞也会贴合当地市场。"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              目标市场 / 国家
            </label>
            <div className="grid grid-cols-2 gap-2">
              {marketOptions.map((option) => {
                const isSelected = data.market === option.value;
                return (
                  <button
                    key={option.value}
                    onClick={() => updateData("market", option.value)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-sm transition-all ${
                      isSelected
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                        : "border-white/[0.06] bg-white/[0.02] text-slate-300 hover:border-white/10 hover:bg-white/[0.04]"
                    }`}
                  >
                    {option.label.replace(/^[^\s]+\s/, "")}
                  </button>
                );
              })}
            </div>
            {isCustom(data.market, marketOptions) && (
              <div className="mt-2">
                <input
                  type="text"
                  placeholder="自定义目标市场/国家，如：韩国"
                  value={customValue(data.market)}
                  onChange={(event) =>
                    updateData("market", event.target.value)
                  }
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/30"
                />
              </div>
            )}
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              口播语言
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {spokenLanguageOptions.map((option) => {
                const isSelected = data.spokenLanguage === option.value;
                return (
                  <button
                    key={option.value}
                    onClick={() => updateData("spokenLanguage", option.value)}
                    className={`rounded-xl border px-3 py-2 text-left text-sm transition-all ${
                      isSelected
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                        : "border-white/[0.06] bg-white/[0.02] text-slate-300 hover:border-white/10 hover:bg-white/[0.04]"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            {isCustom(data.spokenLanguage, spokenLanguageOptions) && (
              <div className="mt-2">
                <input
                  type="text"
                  placeholder="自定义口播语言，如：韩语"
                  value={customValue(data.spokenLanguage)}
                  onChange={(event) =>
                    updateData("spokenLanguage", event.target.value)
                  }
                  className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/30"
                />
              </div>
            )}
          </div>
        </div>
      </Section>
    </div>
  );
}
