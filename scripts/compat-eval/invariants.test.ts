import assert from "node:assert/strict";
import test from "node:test";
import {
  buildHardInvariants,
  findAbsentFieldLeaks,
  findExtraPersonMentions,
  findSpokenLanguageViolations,
  renderHardInvariants,
} from "../../src/lib/server/compat-ai/invariants.ts";

test("request invariants derive one shared rule set and keep person counts distinct", () => {
  const single = buildHardInvariants({
    characterData: { count: "单人出镜" },
    spokenLanguage: "西班牙语",
    productName: "青禾自动滴灌花盆",
    absentFields: ["targetAudience", "usageScenarios"],
  });
  assert.equal(single.person.mode, "single");
  assert.equal(single.person.maxVisiblePeople, 1);
  assert.equal(single.language.mode, "non_chinese");
  assert.match(single.person.rule, /同车人/);
  assert.match(single.language.rule, /禁止直接报出中文产品名/);
  const rendered = renderHardInvariants(single, "timeline");
  assert.match(rendered, /targetAudience/);
  assert.match(rendered, /usageScenarios/);

  const unspecified = buildHardInvariants({
    characterData: { count: "" },
    spokenLanguage: "中文",
  });
  assert.equal(unspecified.person.mode, "unspecified");
  const none = buildHardInvariants({
    characterData: { count: "无人物出镜（纯产品展示）" },
    spokenLanguage: "中文",
  });
  assert.equal(none.person.mode, "none");
  assert.equal(none.person.maxVisiblePeople, 0);
  assert.match(none.person.rule, /无人称画外音/);
});

test("semantic detectors cover equivalent phrasings without flagging negations", () => {
  assert.deepEqual(
    findExtraPersonMentions("画面不出现同车人，像朋友般自然分享。", "single"),
    [],
  );
  assert.ok(
    findExtraPersonMentions("家庭自驾时同车人协助调整视角。", "single").includes(
      "同车人",
    ),
  );
  assert.deepEqual(
    findSpokenLanguageViolations({
      text: "开场用西语说出产品名，不直接报出“青禾自动滴灌花盆”。",
      spokenLanguage: "西班牙语",
      productName: "青禾自动滴灌花盆",
    }),
    [],
  );
  assert.deepEqual(
    findSpokenLanguageViolations({
      text: "开场用西语说出产品名“青禾自动滴灌花盆”的译名，不建议用中文说“青禾自动滴灌花盆”。",
      spokenLanguage: "西班牙语",
      productName: "青禾自动滴灌花盆",
    }),
    [],
  );
  assert.ok(
    findSpokenLanguageViolations({
      text: "开场直接说出产品名“青禾自动滴灌花盆”。",
      spokenLanguage: "西班牙语",
      productName: "青禾自动滴灌花盆",
    }).length > 0,
  );
  assert.ok(
    findAbsentFieldLeaks("未指定目标人群，也未提供使用场景。", [
      "targetAudience",
      "usageScenarios",
    ]).length >= 2,
  );
});
