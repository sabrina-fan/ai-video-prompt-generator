"use client";

import { useState } from "react";
import {
  ageOptions,
  buildCharacterDescription,
  cameraPositionOptions,
  characterCountOptions,
  clothingOptions,
  customValue,
  genderOptions,
  isCustom,
  occupationOptions,
  sceneOptions,
  shootingStyleOptions,
} from "@/lib/constants";
import type { CharacterData, WizardData } from "@/lib/types";
import { OptionGrid, Section, TextField } from "./shared";

export function StepScene({
  data,
  updateData,
}: {
  data: WizardData;
  updateData: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
}) {
  const [polishing, setPolishing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const updateCharacter = <K extends keyof CharacterData>(
    key: K,
    value: CharacterData[K],
  ) => {
    updateData("characterData", { ...data.characterData, [key]: value });
  };
  const characterPreview = buildCharacterDescription(data.characterData);
  const polish = async () => {
    if (!characterPreview || polishing) return;
    setPolishing(true);
    setStatusMessage("");
    try {
      const response = await fetch("/api/generate-character", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterData: data.characterData,
          videoType: data.videoType,
          scene: data.scene,
          shootingStyle: data.shootingStyle,
          duration: data.duration,
          market: data.market,
          spokenLanguage: data.spokenLanguage,
        }),
      });
      const result = await response.json();
      if (result.success && (result.data?.description || result.data?.voice)) {
        updateData("characterData", {
          ...data.characterData,
          ...(result.data.description
            ? { appearance: result.data.description }
            : {}),
          ...(result.data.voice ? { voice: result.data.voice } : {}),
        });
      } else {
        setStatusMessage(result.error || "生成失败，请重试");
      }
    } catch {
      setStatusMessage("网络错误，请重试");
    } finally {
      setPolishing(false);
    }
  };

  return (
    <div className="space-y-5">
      <Section
        title="拍摄场景"
        description="选择或自定义拍摄场景。场景决定了视频的整体氛围和视觉基调。"
      >
        <OptionGrid
          options={sceneOptions}
          selected={data.scene}
          onSelect={(value) => updateData("scene", value)}
          columns={2}
        />
        {isCustom(data.scene, sceneOptions) && (
          <div className="mt-3">
            <TextField
              label="自定义场景"
              placeholder="描述你想要的场景，如：清晨的海边栈道，远处有灯塔..."
              value={customValue(data.scene)}
              onChange={(value) => updateData("scene", value)}
            />
          </div>
        )}
      </Section>
      <Section
        title="人物设定"
        description="通过选择题描述画面中的人物。选完后会自动生成人物描述，你也可以在下方补充细节。"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              人物数量
            </label>
            <OptionGrid
              options={characterCountOptions}
              selected={data.characterData.count}
              onSelect={(value) => updateCharacter("count", value)}
              columns={2}
            />
          </div>
          {data.characterData.count !== "无人物出镜（纯产品展示）" && (
            <>
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  性别
                </label>
                <OptionGrid
                  options={genderOptions}
                  selected={data.characterData.gender}
                  onSelect={(value) => updateCharacter("gender", value)}
                  columns={3}
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  年龄段
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ageOptions.map((option) => {
                    const isSelected =
                      data.characterData.age === option.value;
                    return (
                      <button
                        key={option.value}
                        onClick={() => updateCharacter("age", option.value)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                          isSelected
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                            : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/10 hover:text-slate-300"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  职业/身份
                </label>
                <div className="flex flex-wrap gap-2">
                  {occupationOptions.map((option) => {
                    const isSelected =
                      data.characterData.occupation === option.value;
                    return (
                      <button
                        key={option.label}
                        onClick={() =>
                          updateCharacter("occupation", option.value)
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs transition-all ${
                          isSelected
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                            : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/10 hover:text-slate-300"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {isCustom(data.characterData.occupation, occupationOptions) && (
                  <div className="mt-2">
                    <input
                      type="text"
                      placeholder="自定义职业/身份..."
                      value={customValue(data.characterData.occupation)}
                      onChange={(event) =>
                        updateCharacter("occupation", event.target.value)
                      }
                      className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/30"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  服饰风格
                </label>
                <div className="flex flex-wrap gap-2">
                  {clothingOptions.map((option) => {
                    const isSelected =
                      data.characterData.clothing === option.value;
                    return (
                      <button
                        key={option.label}
                        onClick={() => updateCharacter("clothing", option.value)}
                        className={`rounded-lg border px-3 py-1.5 text-xs transition-all ${
                          isSelected
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                            : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-white/10 hover:text-slate-300"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {isCustom(data.characterData.clothing, clothingOptions) && (
                  <div className="mt-2">
                    <input
                      type="text"
                      placeholder="自定义服饰描述..."
                      value={customValue(data.characterData.clothing)}
                      onChange={(event) =>
                        updateCharacter("clothing", event.target.value)
                      }
                      className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-slate-600 outline-none focus:border-amber-500/30"
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-300">
                  补充外貌细节（可选）
                </label>
                <input
                  type="text"
                  placeholder="如：短发、戴眼镜、面带微笑、有酒窝..."
                  value={data.characterData.appearance}
                  onChange={(event) =>
                    updateCharacter("appearance", event.target.value)
                  }
                  className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition-all focus:border-amber-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-amber-500/20"
                />
              </div>
            </>
          )}
          {characterPreview && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <p className="text-xs font-medium text-slate-400">
                  已选人物要素：
                </p>
                <button
                  onClick={polish}
                  disabled={polishing}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-400 transition-all hover:border-amber-500/50 hover:bg-amber-500/20 disabled:opacity-50"
                >
                  {polishing ? (
                    <>
                      <span className="h-3 w-3 animate-spin rounded-full border border-amber-400/30 border-t-amber-400" />
                      生成中...
                    </>
                  ) : (
                    "✨ AI 润色描述"
                  )}
                </button>
              </div>
              {statusMessage && !polishing && (
                <p className="text-xs leading-relaxed text-amber-400/70">
                  {statusMessage}
                </p>
              )}
              {data.characterData.appearance &&
              data.characterData.appearance.length > 50 ? (
                <div className="rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-amber-600/5 p-4">
                  <p className="mb-2 text-xs font-medium text-amber-400/80">
                    AI 润色后的人物描述：
                  </p>
                  <p className="text-sm leading-relaxed text-amber-100/90">
                    {data.characterData.appearance}
                  </p>
                  {data.characterData.voice?.trim() && (
                    <div className="mt-3 border-t border-amber-500/15 pt-3">
                      <p className="mb-1.5 text-xs font-medium text-amber-400/80">
                        人物声音（已写入最终提示词，语速按每秒 4—5 字预算）：
                      </p>
                      <p className="text-sm leading-relaxed text-amber-100/90">
                        {data.characterData.voice}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-amber-500/15 bg-amber-500/5 p-3">
                  <p className="mb-1 text-xs font-medium text-amber-400/70">
                    人物描述预览：
                  </p>
                  <p className="text-sm text-amber-200/80">
                    {characterPreview}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </Section>
      <Section
        title="拍摄位置与风格"
        description="选择拍摄者的位置和整体视觉风格。"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              拍摄位置
            </label>
            <OptionGrid
              options={cameraPositionOptions}
              selected={data.cameraPosition}
              onSelect={(value) => updateData("cameraPosition", value)}
              columns={3}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              视觉风格
            </label>
            <OptionGrid
              options={shootingStyleOptions}
              selected={data.shootingStyle}
              onSelect={(value) => updateData("shootingStyle", value)}
              columns={2}
            />
          </div>
        </div>
      </Section>
    </div>
  );
}
