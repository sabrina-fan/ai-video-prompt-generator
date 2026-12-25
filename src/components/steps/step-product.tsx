"use client";

import { useRef, useState } from "react";
import { ImageUpload } from "@/components/image-upload";
import type { WizardData } from "@/lib/types";
import { Section, TextField } from "./shared";

const QUICK_FEATURES = [
  "品牌Logo清晰",
  "产品颜色准确",
  "包装完整无破损",
  "材质质感真实",
  "尺寸比例正确",
  "文字标识清晰",
];

export function StepProduct({
  data,
  updateData,
}: {
  data: WizardData;
  updateData: <K extends keyof WizardData>(key: K, value: WizardData[K]) => void;
}) {
  const [featureInput, setFeatureInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const addFeature = () => {
    const value = featureInput.trim();
    if (!value) return;
    updateData("productFeatures", [...data.productFeatures, value]);
    setFeatureInput("");
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-5">
      <Section
        title="产品名称"
        description="输入你的产品名称，这将作为提示词中的核心标识。"
      >
        <TextField
          label="产品名称"
          placeholder="如：XX品牌保湿面霜、XX智能手表..."
          value={data.productName}
          onChange={(value) => updateData("productName", value)}
        />
      </Section>
      <Section
        title="产品图片"
        description="上传产品图片作为参考。AI 会根据图片识别产品的外观特征，确保视频中产品的一致性。"
      >
        <ImageUpload
          image={data.productImage}
          onImageChange={(image) => updateData("productImage", image)}
        />
      </Section>
      <Section
        title="产品核心特征"
        description="列出产品需要保留的关键特征，如颜色、形状、材质、Logo 等。这些特征在视频中不可改变。"
      >
        <div className="space-y-3">
          {data.productFeatures.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.productFeatures.map((feature, index) => (
                <span
                  key={index}
                  className="group flex items-center gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-1.5 text-sm text-amber-300"
                >
                  {feature}
                  <button
                    onClick={() => {
                      updateData(
                        "productFeatures",
                        data.productFeatures.filter((_, i) => i !== index),
                      );
                    }}
                    className="ml-1 text-amber-400/50 transition-colors hover:text-amber-300"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={featureInput}
              onChange={(event) => setFeatureInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addFeature();
                }
              }}
              placeholder="输入产品特征，如：白色瓶身、金色瓶盖、圆形表盘..."
              className="flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition-all focus:border-amber-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-amber-500/20"
            />
            <button
              onClick={addFeature}
              disabled={!featureInput.trim()}
              className="shrink-0 rounded-xl bg-amber-500/15 px-4 py-2.5 text-sm font-medium text-amber-400 transition-all hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-30"
            >
              添加
            </button>
          </div>
          <div>
            <p className="mb-1.5 text-xs text-slate-500">快速添加常见特征：</p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_FEATURES.map((feature) => {
                const isSelected = data.productFeatures.includes(feature);
                return (
                  <button
                    key={feature}
                    onClick={() => {
                      if (!isSelected) {
                        updateData("productFeatures", [
                          ...data.productFeatures,
                          feature,
                        ]);
                      }
                    }}
                    disabled={isSelected}
                    className={`rounded-md border px-2 py-1 text-xs transition-all ${
                      isSelected
                        ? "border-white/[0.03] bg-white/[0.01] text-slate-600"
                        : "border-white/[0.06] bg-white/[0.02] text-slate-400 hover:border-amber-500/20 hover:text-amber-400"
                    }`}
                  >
                    {feature}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Section>
      <Section
        title="产品卖点"
        description="描述产品的核心卖点，这是视频要重点传达给观众的信息。"
      >
        <TextField
          label="核心卖点"
          placeholder="如：含有天然植物精华，24小时持久保湿，温和不刺激敏感肌..."
          value={data.sellingPoints}
          onChange={(value) => updateData("sellingPoints", value)}
          multiline
        />
      </Section>
      <Section
        title="目标人群"
        description="描述视频面向的目标受众，帮助AI生成更匹配的画面风格和话术。"
      >
        <TextField
          label="目标人群"
          placeholder="如：25-35岁都市女性，注重护肤品质感，有一定消费能力..."
          value={data.targetAudience}
          onChange={(value) => updateData("targetAudience", value)}
          multiline
        />
      </Section>
      <Section
        title="使用场景"
        description="描述产品的典型使用场景，帮助AI设计更贴合实际的视频画面。"
      >
        <TextField
          label="使用场景"
          placeholder="如：早晨洁面后的护肤步骤、办公室下午补妆、出差旅行随身携带..."
          value={data.usageScenarios}
          onChange={(value) => updateData("usageScenarios", value)}
          multiline
        />
      </Section>
    </div>
  );
}
