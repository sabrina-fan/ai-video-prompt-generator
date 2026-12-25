import assert from "node:assert/strict";
import test from "node:test";
import { buildSamplingMatrix, matrixSummary, validateSamplingMatrix } from "./matrix.ts";

test("sampling matrix matches the 128-call plan", () => {
  const matrix = buildSamplingMatrix();
  validateSamplingMatrix(matrix);
  const summary = matrixSummary(matrix);
  assert.equal(summary.total, 128);
  assert.deepEqual(summary.byApi, {
    character: 32,
    timeline: 32,
    audio: 32,
    constraints: 32,
  });
  assert.deepEqual(summary.bySplit, {
    baseline: 8,
    train: 24,
    dev: 16,
    held_out: 48,
    repeat: 32,
  });
});

test("held-out and repeat samples are sealed", () => {
  const matrix = buildSamplingMatrix();
  for (const sample of matrix) {
    if (sample.split === "held_out" || sample.split === "repeat") {
      assert.equal(sample.sealed, true);
    } else {
      assert.equal(sample.sealed, false);
    }
  }
});

test("repeat samples reuse held-out requests", () => {
  const matrix = buildSamplingMatrix();
  const byId = new Map(matrix.map((sample) => [sample.id, sample]));
  const repeats = matrix.filter((sample) => sample.split === "repeat");
  assert.equal(repeats.length, 32);
  for (const repeat of repeats) {
    const source = byId.get(repeat.repeatOf!);
    assert.ok(source);
    assert.deepEqual(repeat.request, source.request);
  }
});

test("audio omits scene and constraints omits usageScenarios", () => {
  const matrix = buildSamplingMatrix();
  for (const sample of matrix.filter((item) => item.api === "audio")) {
    assert.equal("scene" in sample.request, false);
    assert.equal("productFeatures" in sample.request, false);
  }
  for (const sample of matrix.filter((item) => item.api === "constraints")) {
    assert.equal("usageScenarios" in sample.request, false);
  }
});
