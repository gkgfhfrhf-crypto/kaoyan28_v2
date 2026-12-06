import test from "node:test";
import assert from "node:assert/strict";
import { checkImageQuality, detectMissingPages, ingestImages } from "../../app/domain/paper-image/pipeline.js";
import { validateAiGradingResponse } from "../../app/domain/grading/protocol.js";
import { parseRubric } from "../../app/domain/grading/rubric.js";
import { createLlmAdapter, describeTransferScope } from "../../app/adapters/net/llm.js";
import { OUTCOME_KIND, VERDICT } from "../../app/domain/grading/types.js";

test("image pipeline warns without rejecting and detects duplicates/missing pages", () => {
  const q = checkImageQuality({ width: 320, height: 240, blurScore: 0.1, glareScore: 0.9 });
  assert.equal(q.accepted, true);
  assert.equal(q.warnings.length, 3);

  const ing = ingestImages([
    { name: "p1.jpg", size: 100, hash: "h1", pageNo: 1 },
    { name: "p1_copy.jpg", size: 100, hash: "h1", pageNo: 3 }
  ]);
  assert.equal(ing.accepted.length, 2);
  assert.equal(ing.accepted[0].immutableOriginal, true);
  assert.equal(ing.accepted[1].duplicateHint, true);
  assert.deepEqual(detectMissingPages(ing.accepted, 3), [2]);
});

test("AI protocol rejects unknown itemId, duplicates, and forbidden total/max fields", () => {
  const rubric = parseRubric({
    paperId: "p1", totalScore: 10,
    sections: [{ items: [{ itemId: "q1", type: "step", max: 10, steps: [{ stepId: "s1", max: 10 }] }] }]
  });
  assert.equal(validateAiGradingResponse({ schema: "kaoyan28.grading.v1", total: 10, items: [] }, rubric).ok, false);
  assert.equal(validateAiGradingResponse({ schema: "kaoyan28.grading.v1", items: [{ itemId: "unknown", verdict: "met" }] }, rubric).ok, false);
  assert.equal(validateAiGradingResponse({ schema: "kaoyan28.grading.v1", items: [{ itemId: "q1", verdict: "met", score: 10 }] }, rubric).ok, false);

  const valid = validateAiGradingResponse({
    schema: "kaoyan28.grading.v1",
    items: [{ itemId: "q1", verdict: VERDICT.MET, awardedStepIds: ["s1"], evidence: [], confidence: 0.95 }]
  }, rubric);
  assert.equal(valid.ok, true);
  assert.equal(valid.unresolved.length, 0);
});

test("LLM adapter degrades cleanly without API key or on network error", async () => {
  const llm = createLlmAdapter({ fetchImpl: async () => { throw new Error("offline"); } });
  const noKey = await llm.chat({ apiUrl: "", apiKey: "", model: "" });
  assert.equal(noKey.ok, false);
  assert.equal(noKey.outcomeKind, OUTCOME_KIND.NETWORK_FAILED);

  const netErr = await llm.chat({ apiUrl: "https://x", apiKey: "k", model: "m" });
  assert.equal(netErr.ok, false);
  assert.equal(netErr.outcomeKind, OUTCOME_KIND.NETWORK_FAILED);
  assert.ok(describeTransferScope({ imageCount: 2, textLength: 50, model: "m" }).includes("2 张图片"));
});
