import {
  buildCharacterDescription,
  durationBucket,
  videoTypeNarratives,
} from "./constants";
import type { WizardData } from "./types";

export function generateVideoPrompt(data: WizardData): string {
  const lines: string[] = [];
  const characterDescription = buildCharacterDescription(data.characterData);
  const bucket = durationBucket(data.duration);
  const orientation =
    data.aspectRatio === "9:16"
      ? "竖屏"
      : data.aspectRatio === "16:9" || data.aspectRatio === "21:9"
        ? "横屏"
        : data.aspectRatio || "自适应";
  const narrative = videoTypeNarratives[data.videoType] || {
    narrative:
      "按电商带货逻辑推进，先制造吸引力，再清楚展示产品卖点，自然引导下单",
    hook: "用一个有力或自然的开场抓住注意力",
    cta: "自然发出购买号召，推动转化",
  };
  const features = data.productFeatures.length
    ? data.productFeatures
        .map((feature, index) => `特征${index + 1}：${feature}`)
        .join("、")
    : "___";
  const sellingPoints =
    data.optimizedSellingPoints?.trim() || data.sellingPoints;
  const usageScenario =
    data.optimizedUsageScenario?.trim() || data.usageScenarios;

  lines.push(
    `${data.productName || "产品"}｜${data.duration}秒${orientation}${data.videoType || ""}带货视频提示词`,
  );
  lines.push("");
  lines.push("1. 基础属性");
  lines.push(
    `${orientation} ${data.aspectRatio || "___"}，时长 ${data.duration} 秒，原生手机手持拍摄的${data.shootingStyle || "电商UGC"}带货短视频，一镜到底无花哨转场${bucket === "long" ? "，需保证人物与场景全程一致性" : ""}。`,
  );
  lines.push(`视频叙事逻辑：${narrative.narrative}。`);
  const marketLine = `目标市场：${data.market || "___"}；口播语言：${data.spokenLanguage || "___"}（整体提示词框架为中文，口播台词需用 ${data.spokenLanguage || "当地语言"} 表达，措辞与语感符合 ${data.market || "当地"} 市场的表达习惯）。`;
  lines.push(marketLine);
  lines.push("");
  lines.push("2. 拍摄关系");
  lines.push(
    `拍摄者位于${data.cameraPosition || "___"}手持手机进行拍摄，全程${
      characterDescription &&
      !data.characterData.count?.includes("无人物")
        ? `仅允许 ${data.characterData.count || "指定"} 名可见人物（博主）出镜`
        : "以产品为核心展示"
    }，禁止多余人影或拍摄者肢体入镜。`,
  );
  lines.push("");
  lines.push("3. 场景");
  lines.push(
    `拍摄地点为${data.scene || "___"}${
      usageScenario ? `（贴合产品典型使用场景：${usageScenario}）` : ""
    }，保持真实、生活化的环境质感，无刻意带货布景。`,
  );
  lines.push("");
  lines.push("4. 人物");
  lines.push(characterDescription ? characterDescription + "。" : "___。");
  if (data.characterData.voice?.trim()) {
    lines.push(`人物声音：${data.characterData.voice.trim()}。`);
  }
  if (data.market && data.spokenLanguage) {
    lines.push(
      `人物形象需符合 ${data.market} 市场的审美偏好与人种特征，口播语言为 ${data.spokenLanguage}。`,
    );
  }
  lines.push("");
  lines.push("5. 主体产品");
  lines.push(
    `视频中的核心产品是【${data.productName || "___"}】，${
      data.productImage ? "严格参考上传的产品图片" : "参照产品实物"
    }还原，全程作为画面焦点${data.productFeatures.length ? "，0 秒即出镜" : ""}。`,
  );
  if (features) lines.push(`必须保留${features}。`);
  if (sellingPoints) lines.push(`核心卖点：${sellingPoints}。`);
  if (data.targetAudience) lines.push(`目标人群：${data.targetAudience}。`);
  if (usageScenario) lines.push(`典型使用场景：${usageScenario}。`);
  lines.push("");
  lines.push("6. 镜头运动");
  lines.push(
    `以${data.cameraPosition || "中近景"}为主，焦点锁定博主${
      data.productFeatures.length ? "与手中的产品" : ""
    }，${
      data.shootingStyle === "电影质感风格"
        ? "运镜平稳克制，构图讲究，带轻微推拉"
        : data.shootingStyle === "专业广告风格"
          ? "运镜干净利落，移动平滑，构图严谨"
          : "手持拍摄带自然轻微抖动，手机自动对焦、自动曝光随光线有极自然的轻微波动，无大范围推拉摇移"
    }。`,
  );
  lines.push("");
  lines.push("7. 动作顺序（严格按时间推进）");
  if (data.timeline.length > 0) {
    data.timeline.forEach((segment) => {
      lines.push(`${segment.startTime}—${segment.endTime}秒：`);
      lines.push(segment.action || "【待补充人物动作＋产品动作＋镜头画面】");
      if (segment.dialogue) {
        if (segment.preEmotion?.trim()) {
          lines.push(`【开口前情绪与状态】${segment.preEmotion.trim()}`);
        }
        lines.push(`台词："${segment.dialogue}"`);
        if (segment.postEmotion?.trim()) {
          lines.push(`【说完后的情绪与反应】${segment.postEmotion.trim()}`);
        }
      }
      lines.push("");
    });
  } else {
    lines.push("0—【 】秒：");
    lines.push("【人物动作＋产品动作＋镜头画面】");
    lines.push("【开口前情绪与状态】（表演说明，不念出）");
    lines.push('台词："【 】"');
    lines.push("【说完后的情绪与反应】（表演说明，不念出）");
    lines.push("");
  }
  lines.push("8. 声音要求");
  lines.push(
    `全程${
      data.voiceDescription ||
      `人物声音清晰靠前，${data.spokenLanguage || "中文"}口播，语气贴合视频类型`
    }。`,
  );
  lines.push(
    `说话时口型${data.lipSync ? "与台词完全同步" : "与台词严格匹配（AI生成语气口型）"}，保留${data.ambientSound || "自然的场景环境声"}。`,
  );
  lines.push(
    `口播语速按每秒 4—5 个字的文本预算控制：总时长 ${data.duration} 秒需扣除无口播片段、停顿与留白后分配到各分镜，逐段核对台词字数（只计算真正说出口的内容，情绪与镜头说明、标点不计入；数字与英文按中文读法估算），不得堆砌废话、机械截断或强行加速。`,
  );
  lines.push("");
  lines.push("9. 台词严格对应画面");
  const dialogueSegments = data.timeline.filter((s) => s.dialogue);
  if (dialogueSegments.length > 0) {
    dialogueSegments.forEach((segment) => {
      lines.push(
        `${segment.startTime}—${segment.endTime}秒：“${segment.dialogue}”`,
      );
    });
  } else {
    lines.push("各分镜台词需与画面动作一一对应，声画完全同步。");
  }
  lines.push("");
  lines.push("10. 真实质感");
  lines.push(
    data.shootingStyle === "专业广告风格"
      ? "保持广告级画质与光影质感，画面干净、细节锐利，人物皮肤自然构图规整。"
      : data.shootingStyle === "电影质感风格"
        ? "保留电影感光影、景深与色彩，画面质感细腻、氛围浓重，符合叙事情绪。"
        : "保留普通手机拍摄的原生质感：中低码率轻微压缩感，画面边缘略微柔和，无过度锐化；人物皮肤保留自然纹理、无过度磨皮美白；场景保留日常自然使用感，构图略有真实感、无完美居中的广告式构图，无电影级调色。",
  );
  lines.push("");
  lines.push("11. 物理与连续性逻辑");
  if (data.consistencyRequirements) {
    lines.push(`${data.consistencyRequirements}。`);
  } else {
    const consistency = [
      characterDescription &&
        "人物全程形象、穿着、配饰保持完全一致，无跳变",
      data.productFeatures.length > 0 &&
        "产品全程形状、配色、Logo保持完全一致，无变型、无凭空消失/出现",
      data.scene && "场景全程保持统一，无环境跳变",
    ]
      .filter(Boolean)
      .join("；");
    lines.push(`确保${consistency || "人物、产品、动作与场景的一致性"}。`);
  }
  lines.push("");
  lines.push("12. 负面约束");
  const avoidIssues = [...data.avoidIssues];
  if (!avoidIssues.includes("产品变形、换色、换款或标识错误")) {
    avoidIssues.push("产品变形、换色、换款或标识错误");
  }
  avoidIssues.forEach((issue) => {
    lines.push(`禁止${issue}；`);
  });
  if (!data.avoidIssues.some((issue) => issue.includes("口型"))) {
    lines.push(
      "禁止口型与台词不同步、声音延迟、仅配旁白无说话动作、吵闹背景音乐盖过人声；",
    );
  }
  lines.push("禁止画面中出现任何字幕、花字、屏幕文字、价格标签或促销角标；");
  lines.push(
    "禁止画面中出现任何弹窗、商品购买卡片、购买链接按钮、购物车图标或 UI 贴片；",
  );
  lines.push("禁止出现任何贴图、特效贴纸、二维码或多余水印；");
  lines.push("全程保持纯净原生视频画面，所有字幕和商品组件均由后期添加；");
  lines.push("");
  const lastSegment =
    data.timeline.length > 0 &&
    data.timeline[data.timeline.length - 1].dialogue
      ? data.timeline[data.timeline.length - 1]
      : null;
  lines.push("13. 结尾转化");
  lines.push(
    lastSegment
      ? `最后一段在展示产品的同时，借台词自然完成转化收尾（可沿用上图台词${lastSegment.startTime}—${lastSegment.endTime}秒："${lastSegment.dialogue}"），画面停留在博主与产品同框、神情自然的状态。口播结尾同样使用 ${data.spokenLanguage || "当地语言"} 表达，语气自然符合 ${data.market || "当地"} 市场。`
      : `结尾在博主与产品同框时，借自然口播完成转化号召（${narrative.cta}）；口播使用 ${data.spokenLanguage || "当地语言"}，语感符合 ${data.market || "当地"} 市场。`,
  );
  return lines.join("\n");
}
