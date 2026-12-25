import assert from "node:assert/strict";
import test from "node:test";
import { handleCompatApiRequest } from "../../src/lib/server/compat-ai/route-handler.ts";

const ENV_KEYS = [
  "AI_COMPAT_MODE",
  "AI_COMPAT_API_BASE",
  "AI_COMPAT_API_KEY",
  "AI_COMPAT_MODEL",
  "AI_COMPAT_MAX_TOKENS",
  "AI_COMPAT_TIMEOUT_MS",
  "AI_COMPAT_TEMPERATURE",
  "AI_COMPAT_TOP_P",
  "AI_COMPAT_SEED",
  "AI_COMPAT_RESPONSE_FORMAT",
  "AI_COMPAT_REASONING_EFFORT",
  "XYCAI_API_KEY",
] as const;

type EnvKey = (typeof ENV_KEYS)[number];

const characterRequest = {
  characterData: {
    count: "单人出镜",
    gender: "女性",
    age: "约25-35岁的中青年",
    occupation: "美妆/时尚博主",
    clothing: "休闲装（T恤+牛仔裤）",
    appearance: "短发，戴细框眼镜，神情自然",
    voice: "",
  },
  videoType: "剧情带货",
  scene: "室内家居环境",
  shootingStyle: "手机UGC风格",
  duration: 15,
  market: "中国大陆",
  spokenLanguage: "中文",
};

const characterPayload = {
  description:
    "一位约25至35岁的女性美妆博主，短发戴细框眼镜，穿休闲T恤和牛仔裤，在明亮的室内家居环境中面对镜头亲切分享洁面产品，动作自然流畅，手部与产品始终清晰可见，镜头以手机UGC式的轻微手持感跟随人物动作，画面干净真实，光线柔和统一，重点呈现产品外观、取用动作和人物真实肤质，整体氛围轻松可信，构图稳定，没有多余人物或杂乱道具，适合剧情带货短视频拍摄使用。",
  voice:
    "采用自然清亮的中文女声，音高中等偏高，普通话标准，说话方式像与朋友日常聊天般亲切，语气松弛真实，语速控制在每秒约4至5个汉字，在核心卖点关键词前后自然停顿并留出清晰气口，句尾自然收束，情绪带有真诚分享感，与生活化UGC风格及年轻消费者沟通语境一致，背景音乐始终低于人声，整体节奏舒适清晰，避免夸张叫卖和生硬念稿。",
};

function installEnv(values: Partial<Record<EnvKey, string>>): () => void {
  const previous = new Map<EnvKey, string | undefined>();
  for (const key of ENV_KEYS) {
    previous.set(key, process.env[key]);
    delete process.env[key];
  }
  for (const key of ENV_KEYS) {
    const value = values[key];
    if (value !== undefined) process.env[key] = value;
  }
  return () => {
    for (const key of ENV_KEYS) {
      const value = previous.get(key);
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  };
}

function compatEnv(): Partial<Record<EnvKey, string>> {
  return {
    AI_COMPAT_MODE: "on",
    AI_COMPAT_API_BASE: "https://example.invalid/v1",
    AI_COMPAT_API_KEY: "test-key",
    AI_COMPAT_MODEL: "deepseek-flash",
    AI_COMPAT_MAX_TOKENS: "32768",
    AI_COMPAT_TEMPERATURE: "0.2",
    AI_COMPAT_TOP_P: "0.95",
    AI_COMPAT_RESPONSE_FORMAT: "json_schema",
    AI_COMPAT_REASONING_EFFORT: "high",
  };
}

function captureConsole(): {
  info: string[];
  error: string[];
  restore: () => void;
} {
  const originalInfo = console.info;
  const originalError = console.error;
  const info: string[] = [];
  const error: string[] = [];
  console.info = (...args: unknown[]) => {
    info.push(args.map(String).join(" "));
  };
  console.error = (...args: unknown[]) => {
    error.push(args.map(String).join(" "));
  };
  return {
    info,
    error,
    restore: () => {
      console.info = originalInfo;
      console.error = originalError;
    },
  };
}

function postRequest(body: string): Request {
  return new Request("http://localhost/api/generate-character", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

test("compat routes keep the exact 501 behavior when disabled", async () => {
  const restoreEnv = installEnv({});
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error("fetch must not be called when compat mode is off");
  }) as typeof fetch;
  try {
    const response = await handleCompatApiRequest(
      "character",
      postRequest(JSON.stringify(characterRequest)),
    );
    assert.equal(response.status, 501);
    assert.deepEqual(await response.json(), {
      success: false,
      code: "ORIGINAL_PROMPT_UNAVAILABLE",
      error:
        "原始服务端提示词未包含在公开证据中，此接口未实现，避免返回伪造内容。",
      endpoint: "/api/generate-character",
    });
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("compat routes reject invalid JSON and invalid requests as JSON", async () => {
  const restoreEnv = installEnv(compatEnv());
  try {
    const invalidJson = await handleCompatApiRequest(
      "character",
      postRequest("{not-json"),
    );
    assert.equal(invalidJson.status, 400);
    assert.equal((await invalidJson.json()).code, "INVALID_JSON");

    const invalidRequest = await handleCompatApiRequest(
      "character",
      postRequest("{}"),
    );
    assert.equal(invalidRequest.status, 400);
    const body = await invalidRequest.json();
    assert.equal(body.success, false);
    assert.equal(body.code, "INVALID_REQUEST");
    assert.equal(body.endpoint, "/api/generate-character");
  } finally {
    restoreEnv();
  }
});

test("compat routes fail closed when configuration is missing", async () => {
  const restoreEnv = installEnv({
    AI_COMPAT_MODE: "on",
    AI_COMPAT_MODEL: "deepseek-flash",
  });
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error("fetch must not be called without config");
  }) as typeof fetch;
  const logs = captureConsole();
  try {
    const response = await handleCompatApiRequest(
      "character",
      postRequest(JSON.stringify(characterRequest)),
    );
    assert.equal(response.status, 500);
    const body = await response.json();
    assert.equal(body.success, false);
    assert.equal(body.code, "AI_COMPAT_CONFIG_INVALID");
    assert.equal(fetchCalls, 0);
    assert.equal(logs.error.length, 1);
  } finally {
    logs.restore();
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("compat routes send high reasoning and native json_schema", async () => {
  const restoreEnv = installEnv(compatEnv());
  const originalFetch = globalThis.fetch;
  let requestBody: Record<string, unknown> | undefined;
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    requestBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return Response.json({
      model: "deepseek-flash",
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify(characterPayload) },
        },
      ],
      usage: {
        prompt_tokens: 100,
        completion_tokens: 200,
        total_tokens: 300,
      },
    });
  }) as typeof fetch;
  const logs = captureConsole();
  try {
    const response = await handleCompatApiRequest(
      "character",
      postRequest(JSON.stringify(characterRequest)),
    );
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-prompt-source"), "behavior-compat");
    assert.equal(
      response.headers.get("x-prompt-version"),
      "behavior-compat-character-v1",
    );
    const body = await response.json();
    assert.equal(body.success, true);
    assert.equal(body.data.description, characterPayload.description);
    assert.equal(body.data.voice, characterPayload.voice);

    assert.equal(requestBody?.model, "deepseek-flash");
    assert.equal(requestBody?.reasoning_effort, "high");
    assert.equal(requestBody?.max_tokens, 32768);
    assert.equal(requestBody?.temperature, 0.2);
    assert.equal(requestBody?.top_p, 0.95);
    const responseFormat = requestBody?.response_format as {
      type?: string;
      json_schema?: {
        name?: string;
        strict?: boolean;
        schema?: Record<string, unknown>;
      };
    };
    assert.equal(responseFormat.type, "json_schema");
    assert.equal(responseFormat.json_schema?.name, "character_result");
    assert.equal(responseFormat.json_schema?.strict, true);
    assert.ok(responseFormat.json_schema?.schema);

    assert.equal(logs.info.length, 1);
    const log = JSON.parse(logs.info[0]) as Record<string, unknown>;
    assert.equal(log.reasoningEffort, "high");
    assert.equal(log.responseFormat, "json_schema");
    assert.equal(log.model, "deepseek-flash");
  } finally {
    logs.restore();
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("compat routes fail closed when model output is invalid or truncated", async () => {
  const restoreEnv = installEnv(compatEnv());
  const originalFetch = globalThis.fetch;
  const logs = captureConsole();
  try {
    let fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return Response.json({
        model: "deepseek-flash",
        choices: [
          {
            finish_reason: "stop",
            message: { content: "not a JSON object" },
          },
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 10,
          total_tokens: 20,
        },
      });
    }) as typeof fetch;
    const invalid = await handleCompatApiRequest(
      "character",
      postRequest(JSON.stringify(characterRequest)),
    );
    assert.equal(invalid.status, 502);
    assert.equal((await invalid.json()).code, "AI_COMPAT_OUTPUT_INVALID");
    assert.equal(fetchCalls, 2);

    fetchCalls = 0;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return Response.json({
        model: "deepseek-flash",
        choices: [
          {
            finish_reason: "length",
            message: { content: "{}" },
          },
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 10,
          total_tokens: 20,
        },
      });
    }) as typeof fetch;
    const truncated = await handleCompatApiRequest(
      "character",
      postRequest(JSON.stringify(characterRequest)),
    );
    assert.equal(truncated.status, 502);
    assert.equal((await truncated.json()).code, "AI_COMPAT_TRUNCATED");
    assert.equal(fetchCalls, 1);
  } finally {
    logs.restore();
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

type CapturedCompletionRequest = {
  messages: Array<{ role: string; content: string }>;
};

test("timeline retry carries request invariants and the concrete extra-person violation", async () => {
  const restoreEnv = installEnv(compatEnv());
  const originalFetch = globalThis.fetch;
  const captured: CapturedCompletionRequest[] = [];
  const logs = captureConsole();
  const request = {
    duration: 5,
    videoType: "千川硬广",
    productName: "磁吸车载支架",
    productFeatures: ["强磁吸附", "360°旋转"],
    sellingPoints: "单手取放，视角可调，不挡出风口",
    targetAudience: "经常通勤的车主",
    usageScenarios: "通勤导航、家庭自驾",
    scene: "车内",
    characterData: {
      count: "单人出镜",
      gender: "女性",
      age: "约25-35岁",
      occupation: "职场精英",
      clothing: "休闲装",
      appearance: "短发，神情自然",
      voice: "",
    },
    shootingStyle: "手机UGC风格",
    market: "拉丁美洲（西语区）",
    spokenLanguage: "西班牙语",
    timelineInstruction: "",
  };
  const invalidPayload = {
    data: [
      {
        startTime: "0",
        endTime: "5",
        action:
          "单人女博主在车内展示磁吸支架，家庭自驾时同车人调整视角，单手取放手机。",
        preEmotion: "自然微笑",
        dialogue: "Imán fuerte, gira 360°.",
        postEmotion: "看向镜头",
      },
    ],
    optimized: {
      sellingPoints: "强磁吸附、360°旋转，单手取放且不挡出风口。",
      usageScenario: "通勤导航时单人取放手机；家庭自驾时同车人协助调整视角。",
    },
  };
  const validPayload = {
    data: [
      {
        startTime: "0",
        endTime: "5",
        action:
          "单人女博主坐在车内，展示磁吸支架的强磁吸附与360°旋转，单手取放手机且不挡出风口。",
        preEmotion: "自然微笑",
        dialogue: "Imán fuerte, gira 360°.",
        postEmotion: "看向镜头",
      },
    ],
    optimized: {
      sellingPoints: "强磁吸附、360°旋转，单手取放且不挡出风口。",
      usageScenario:
        "通勤导航与家庭自驾时，仅由这一位女博主在车内单人完成支架安装、旋转调角和单手取放手机。",
    },
  };

  globalThis.fetch = (async (
    _input: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    captured.push(
      JSON.parse(String(init?.body)) as CapturedCompletionRequest,
    );
    const content = captured.length === 1 ? invalidPayload : validPayload;
    return Response.json({
      model: "deepseek-flash",
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify(content) },
        },
      ],
      usage: {
        prompt_tokens: 100,
        completion_tokens: 200,
        total_tokens: 300,
      },
    });
  }) as typeof fetch;

  try {
    const response = await handleCompatApiRequest(
      "timeline",
      new Request("http://localhost/api/generate-timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      }),
    );
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("x-prompt-version"),
      "behavior-compat-timeline-v4",
    );
    assert.equal(captured.length, 2);

    const firstSystem = captured[0].messages[0].content;
    const retriedUser = captured[1].messages[1].content;
    assert.match(firstSystem, /本次请求硬约束/);
    assert.match(firstSystem, /单人出镜/);
    assert.match(firstSystem, /同车人/);
    assert.match(firstSystem, /optimized\.usageScenario/);
    assert.match(retriedUser, /上一次输出未通过校验/);
    assert.match(retriedUser, /同车人/);

    const body = await response.json();
    assert.equal(body.success, true);
    assert.deepEqual(body.optimized, validPayload.optimized);
  } finally {
    logs.restore();
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});

test("audio retry carries spoken-language rules and the concrete Chinese-name violation", async () => {
  const restoreEnv = installEnv(compatEnv());
  const originalFetch = globalThis.fetch;
  const captured: CapturedCompletionRequest[] = [];
  const logs = captureConsole();
  const request = {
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
  const invalidPayload = {
    voiceDescription:
      "单人女性声线，口播为西班牙语，开场直接说出产品名“青禾自动滴灌花盆”，再介绍自动补水和清洁打理，节奏明快，关键词处短暂停顿，结尾自然收束。",
    ambientSound:
      "轻快的拉丁节拍作为背景，音量低于人声，加入柔和室内底噪和产品放置的细微操作声，整体保持手机近距离录制的自然质感。",
  };
  const validPayload = {
    voiceDescription:
      "单人女性声线，音色清亮，口播使用拉丁美洲西班牙语，开场用西语说出产品名，再自然带出自动补水与清洁打理两项卖点，语速明快，关键词处短暂停顿，结尾自然收束。",
    ambientSound:
      "背景为轻快的拉丁节拍，音量低于人声，加入柔和室内底噪和产品放置的细微操作声，整体保持手机近距离录制的自然质感。",
  };

  globalThis.fetch = (async (
    _input: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    captured.push(
      JSON.parse(String(init?.body)) as CapturedCompletionRequest,
    );
    const content = captured.length === 1 ? invalidPayload : validPayload;
    return Response.json({
      model: "deepseek-flash",
      choices: [
        {
          finish_reason: "stop",
          message: { content: JSON.stringify(content) },
        },
      ],
      usage: {
        prompt_tokens: 100,
        completion_tokens: 200,
        total_tokens: 300,
      },
    });
  }) as typeof fetch;

  try {
    const response = await handleCompatApiRequest(
      "audio",
      new Request("http://localhost/api/generate-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      }),
    );
    assert.equal(response.status, 200);
    assert.equal(
      response.headers.get("x-prompt-version"),
      "behavior-compat-audio-v3",
    );
    assert.equal(captured.length, 2);

    const firstSystem = captured[0].messages[0].content;
    const firstUser = captured[0].messages[1].content;
    const retriedUser = captured[1].messages[1].content;
    assert.match(firstSystem, /禁止直接报出中文产品名/);
    assert.match(firstSystem, /青禾自动滴灌花盆/);
    assert.match(firstSystem, /未提供字段/);
    assert.match(
      firstUser,
      /必须显式覆盖：duration、videoType、shootingStyle；未提供字段保持中性/,
    );
    assert.match(retriedUser, /上一次输出未通过校验/);
    assert.match(retriedUser, /non-Chinese spokenLanguage conflict/);
    assert.match(retriedUser, /青禾自动滴灌花盆/);

    const body = await response.json();
    assert.equal(body.success, true);
    assert.deepEqual(body.data, validPayload);
  } finally {
    logs.restore();
    globalThis.fetch = originalFetch;
    restoreEnv();
  }
});
