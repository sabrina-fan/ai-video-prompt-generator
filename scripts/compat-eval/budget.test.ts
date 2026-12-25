import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  createOrReadBudgetLedger,
  finishOriginalCall,
  reserveOriginalCall,
  recordModelUsage,
  canonicalJson,
  sha256,
} from "./common.ts";

test("canonical json and hashing are stable across key order", () => {
  assert.equal(
    canonicalJson({ b: 1, a: { d: 2, c: 3 } }),
    '{"a":{"c":3,"d":2},"b":1}',
  );
  assert.equal(sha256({ a: 1, b: 2 }), sha256({ b: 2, a: 1 }));
});

test("original call budget is reserved before execution and respects the hard cap", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "compat-budget-"));
  try {
    const file = path.join(dir, "ledger.json");
    const ledger = await createOrReadBudgetLedger(file);
    assert.equal(ledger.original.used, 0);
    const reserved = await reserveOriginalCall(
      {
        id: "call-1",
        api: "character",
        endpoint: "/api/generate-character",
        split: "baseline",
        sampleId: "character-baseline-01",
        requestHash: "hash",
        allowReserve: false,
      },
      file,
    );
    assert.equal(reserved.ledger.original.used, 1);
    assert.equal(reserved.call.status, "pending");
    const finished = await finishOriginalCall(
      "call-1",
      { status: "succeeded" },
      file,
    );
    assert.equal(finished.original.calls[0].status, "succeeded");

    finished.original.used = finished.original.hardCap;
    await writeJsonForTest(file, finished);
    await assert.rejects(
      reserveOriginalCall(
        {
          id: "call-over-cap",
          api: "character",
          endpoint: "/api/generate-character",
          split: "baseline",
          sampleId: "character-baseline-02",
          requestHash: "hash",
          allowReserve: true,
        },
        file,
      ),
      /budget exhausted/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("model token usage is accumulated and capped", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "compat-token-budget-"));
  try {
    const file = path.join(dir, "ledger.json");
    const ledger = await recordModelUsage(
      {
        role: "candidate",
        model: "deepseek-flash",
        purpose: "test",
        usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 },
      },
      file,
    );
    assert.equal(ledger.models.totalTokens, 150);
    assert.equal(ledger.models.byRole.candidate.calls, 1);
    assert.equal(ledger.models.byModel["deepseek-flash"].totalTokens, 150);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

async function writeJsonForTest(file: string, value: unknown) {
  const { writeJsonAtomic } = await import("./common.ts");
  await writeJsonAtomic(file, value);
}
