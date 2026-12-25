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
