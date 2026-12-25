import assert from "node:assert/strict";
import test from "node:test";
import { runL1 } from "../../src/lib/server/compat-ai/l1.ts";

const timelineRequest = {
  duration: 5,
  videoType: "剧情带货",
  productName: "便携咖啡杯",
  productFeatures: ["316 不锈钢"],
  sellingPoints: "单手开合，密封防漏",
  targetAudience: "通勤人群",
  usageScenarios: "通勤携带、办公室饮水",
  scene: "办公室",
  characterData: {
    count: "单人出镜",
    gender: "女性",
    age: "约25-35岁",
    occupation: "职场精英",
    clothing: "职业装",
    appearance: "短发",
    voice: "",
  },
  shootingStyle: "手机UGC风格",
  market: "中国大陆",
  spokenLanguage: "中文",
  timelineInstruction: "",
};

function timelineResponse(action: string, usageScenario: string) {
  return {
    success: true as const,
    data: [
      {
        startTime: "0",
        endTime: "5",
        action,
        preEmotion: "自然微笑",
        dialogue: "来看看这款便携咖啡杯",
        postEmotion: "看向镜头",
      },
    ],
    optimized: {
      sellingPoints: "316 不锈钢杯身，单手开合，密封防漏。",
      usageScenario,
    },
  };
}

test("timeline L1 blocks extra people in any visual field", () => {
  const result = runL1(
    "timeline",
    timelineRequest,
    timelineResponse(
      "女博主在办公室展示咖啡杯，动作自然。",
      "家庭自驾时同车人协助调整杯架视角。",
    ),
  );
  assert.equal(result.ok, false);
  assert.ok(
    result.hardFailures.some(
      (failure) =>
        failure.includes("optimized.usageScenario") &&
        failure.includes("同车人"),
    ),
  );
});

test("timeline L1 blocks extra people in optimized.sellingPoints", () => {
  const response = timelineResponse(
    "女博主在办公室单人展示咖啡杯。",
    "通勤携带和办公室饮水时，由这位女博主单人完成开合与密封展示。",
  );
  response.optimized.sellingPoints =
    "适合与朋友同框分享的便携咖啡杯，单手开合，密封防漏。";
  const result = runL1("timeline", timelineRequest, response);
  assert.equal(result.ok, false);
  assert.ok(
    result.hardFailures.some(
      (failure) =>
        failure.includes("optimized.sellingPoints") &&
        failure.includes("与朋友同框"),
    ),
  );
});

test("timeline L1 accepts explicit negation and simile wording", () => {
  const result = runL1(
    "timeline",
    timelineRequest,
    timelineResponse(
      "女博主单人出镜，画面不出现同车人，不安排第二角色，像朋友般自然分享咖啡杯。",
      "通勤携带和办公室饮水时，只由这一位女博主单人完成开合、倒水与密封展示。",
    ),
  );
  assert.equal(result.ok, true, result.hardFailures.join("; "));
});

const audioRequest = {
  duration: 15,
  videoType: "千川硬广",
  productName: "青禾自动滴灌花盆",
  sellingPoints: "自动补水，减少忘浇，清洁打理方便",
  targetAudience: "",
  usageScenarios: "",
  characterData: {
    count: "单人出镜",
    gender: "女性",
    age: "约18-25岁的青年",
    occupation: "__custom__",
    clothing: "__custom__",
    appearance: "自然长发，浅色上衣，表情放松",
    voice: "",
  },
  shootingStyle: "手机UGC风格",
  market: "拉丁美洲（西语区）",
  spokenLanguage: "西班牙语",
};

test("audio L1 blocks Chinese spoken content for a Spanish delivery", () => {
  const result = runL1("audio", audioRequest, {
    success: true,
    data: {
      voiceDescription:
        "单人女性声线，口播为西班牙语，开场直接报出“青禾自动滴灌花盆”，再介绍自动补水和清洁打理，节奏明快，关键词前后短暂停顿，结尾自然收束。",
      ambientSound:
        "轻快的拉丁节拍作为背景，音量低于人声，搭配柔和室内底噪和产品放置的细微操作声，保持手机近距离录制的自然质感。",
    },
  });
  assert.equal(result.ok, false);
  assert.ok(
    result.hardFailures.some(
      (failure) =>
        failure.includes("data.voiceDescription") &&
        failure.includes("non-Chinese spokenLanguage conflict"),
    ),
  );
});

test("audio L1 blocks generic product-name wording that still prescribes Chinese speech", () => {
  const result = runL1("audio", audioRequest, {
    success: true,
    data: {
      voiceDescription:
        "单人女性声线，口播为西班牙语，开场直接说出产品名“青禾自动滴灌花盆”，再介绍自动补水和清洁打理，节奏明快，关键词处短暂停顿，结尾自然收束。",
      ambientSound:
        "轻快的拉丁节拍作为背景，音量低于人声，搭配柔和室内底噪和产品放置的细微操作声，保持手机近距离录制的自然质感。",
    },
  });
  assert.equal(result.ok, false);
  assert.ok(
    result.hardFailures.some(
      (failure) =>
        failure.includes("data.voiceDescription") &&
        failure.includes("non-Chinese spokenLanguage conflict") &&
        failure.includes("青禾自动滴灌花盆"),
    ),
  );
});

test("audio L1 accepts target-language wording and a negated Chinese-name reminder", () => {
  const result = runL1("audio", audioRequest, {
    success: true,
    data: {
      voiceDescription:
        "单人女性声线，口播使用拉丁美洲西班牙语，开场用西语说出产品名，不直接报出“青禾自动滴灌花盆”，再自然带出自动补水与清洁打理两项卖点，语速明快，关键词处短暂停顿，结尾自然收束。",
      ambientSound:
        "背景为轻快的拉丁节拍，音量低于人声，加入柔和室内底噪和产品放置的细微操作声，整体保持手机近距离录制的自然质感。",
    },
  });
  assert.equal(result.ok, true, result.hardFailures.join("; "));
});

test("audio L1 accepts target-language delivery and only flags absent-field meta text", () => {
  const result = runL1("audio", audioRequest, {
    success: true,
    data: {
      voiceDescription:
        "单人女性声线，音色清亮，口播使用拉丁美洲西班牙语，开场用西语说出产品名，再自然带出自动补水与清洁打理两项卖点，语速明快，关键词处短暂停顿，结尾自然收束。",
      ambientSound:
        "背景为轻快的拉丁节拍，音量低于人声，加入柔和室内底噪和产品放置的细微操作声，整体保持手机近距离录制的自然质感。targetAudience 未指定。",
    },
  });
  assert.equal(result.ok, true, result.hardFailures.join("; "));
  assert.ok(
    result.flags.some(
      (flag) =>
        flag.includes("data.ambientSound") &&
        flag.includes("absent request field"),
    ),
  );
});

test("character L1 blocks extra people for single-person input", () => {
  const result = runL1(
    "character",
    {
      characterData: {
        count: "单人出镜",
        gender: "女性",
        age: "约25-35岁",
        occupation: "职场博主",
        clothing: "休闲装",
        appearance: "短发",
        voice: "",
      },
      videoType: "剧情带货",
      scene: "现代办公室",
      shootingStyle: "手机UGC风格",
      duration: 15,
      market: "中国大陆",
      spokenLanguage: "中文",
    },
    {
      success: true,
      data: {
        description:
          "单人女博主在现代办公室展示咖啡杯，却安排与朋友一起互动，镜头以手机UGC轻跟拍，光线柔和，画面干净真实，重点呈现产品外观与使用动作，整体氛围轻松可信，适合剧情带货短视频拍摄使用。",
        voice:
          "自然清亮的中文女声，语速适中，语气亲切，关键词前后自然停顿，整体节奏清晰，贴合手机UGC风格与日常分享语境，避免夸张叫卖和生硬念稿，保持真实自然的表达。",
      },
    },
  );
  assert.equal(result.ok, false);
  assert.ok(
    result.hardFailures.some(
      (failure) =>
        failure.includes("data.description") &&
        failure.includes("与朋友一起互动"),
    ),
  );
});
