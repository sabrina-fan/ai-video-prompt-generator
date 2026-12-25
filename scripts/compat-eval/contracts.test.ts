import assert from "node:assert/strict";
import test from "node:test";
import {
  ContractError,
  validateRequest,
  validateResponse,
} from "../../src/lib/server/compat-ai/contracts.ts";
import type { AudioRequest } from "../../src/lib/server/compat-ai/contracts.ts";

const characterData = {
  count: "单人出镜",
  gender: "女性",
  age: "约25-35岁的中青年",
  occupation: "__custom__",
  clothing: "休闲装（T恤+牛仔裤）",
  appearance: "",
  voice: "",
};

test("validateRequest accepts the four public request contracts", () => {
  assert.equal(
    validateRequest("character", {
      characterData,
      videoType: "剧情带货",
      scene: "室内家居环境",
      shootingStyle: "手机UGC风格",
      duration: 15,
      market: "中国大陆",
      spokenLanguage: "__custom__",
    }).duration,
    15,
  );
  const audioRequest = validateRequest("audio", {
      duration: 15,
      videoType: "剧情带货",
      productName: "测试产品",
      sellingPoints: "",
      targetAudience: "",
      usageScenarios: "",
      characterData,
      shootingStyle: "手机UGC风格",
      market: "中国大陆",
      spokenLanguage: "中文",
    }) as AudioRequest;
  assert.equal(audioRequest.productName, "测试产品");
});

test("timeline response accepts string and number times", () => {
  const response = validateResponse("timeline", {
    success: true,
    data: [
      {
        startTime: 0,
        endTime: "5",
        action: "展示产品",
        dialogue: "",
      },
      {
        startTime: "5",
        endTime: 15,
        action: "解释卖点",
        dialogue: "现在下单更方便。",
        preEmotion: "自然微笑",
        postEmotion: "看向镜头",
      },
    ],
    optimized: {
      sellingPoints: "更清晰的卖点",
      usageScenario: "通勤和居家",
    },
    warning: "请检查节奏",
  });
  assert.equal(response.success, true);
  if (response.success) {
    assert.ok(Array.isArray(response.data));
  }
});

test("timeline response accepts empty arrays and omits optional fields", () => {
  const response = validateResponse("timeline", {
    success: true,
    data: [],
  });
  assert.equal(response.success, true);
});

test("constraints response accepts string consistencyRequirements", () => {
  const response = validateResponse("constraints", {
    success: true,
    data: {
      avoidIssues: ["产品变形、换色、换款或标识错误"],
      consistencyRequirements: "人物面部特征一致，产品外观不变",
    },
  });
  assert.equal(response.success, true);
});

test("error response keeps the front-end compatible shape", () => {
  const response = validateResponse("character", {
    success: false,
    error: "模型暂不可用",
    code: "UPSTREAM_ERROR",
    endpoint: "/api/generate-character",
  });
  assert.equal(response.success, false);
  if (!response.success) {
    assert.equal(response.code, "UPSTREAM_ERROR");
  }
});

test("invalid response types are rejected", () => {
  assert.throws(
    () =>
      validateResponse("audio", {
        success: true,
        data: { voiceDescription: 1 },
      }),
    ContractError,
  );
  assert.throws(
    () =>
      validateResponse("timeline", {
        success: true,
        data: [{ startTime: true, endTime: 5 }],
      }),
    ContractError,
  );
});
