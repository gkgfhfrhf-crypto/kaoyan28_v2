import test from "node:test";
import assert from "node:assert/strict";
import { parseRubric } from "../../app/domain/grading/rubric.js";
import { createGradingService } from "../../app/services/grading-service.js";
import { createAttemptService } from "../../app/services/attempt-service.js";
import { createScoreService } from "../../app/services/score-service.js";
import { createManualOverride, VERDICT } from "../../app/domain/grading/types.js";

function createMemRepo() {
  const stores = new Map();
  const gm = n => { if (!stores.has(n)) stores.set(n, new Map()); return stores.get(n); };
  const k = (s, v) => (s === "runs" ? v.runId : s === "sessions" ? v.sessionId : s === "attempts" ? v.attemptId : v.scoreId || v.id);
  return {
    async get(s, id) { return gm(s).get(id) ?? null; },
    async getAll(s) { return [...gm(s).values()]; },
    async put(s, v) { gm(s).set(k(s, v), structuredClone(v)); return true; },
    async delete(s, id) { gm(s).delete(id); return true; }
  };
}

test("grading-service end-to-end: runAuto -> unresolved block -> manual override -> finalize writes score", async () => {
  const repo = createMemRepo();
  const scoreSvc = createScoreService({ repo });
  const grading = createGradingService({ repo, scoreService: scoreSvc });
  const rubric = parseRubric({
    paperId: "p_s5", totalScore: 10,
    sections: [{
      items: [
        { itemId: "q1", type: "objective", max: 4, expected: "AB" },
        { itemId: "q2", type: "text", max: 6 }
      ]
    }]
  });

  const ses = await grading.createSession({ paperId: "p_s5", entry: "exam" });
  const run1 = await grading.runAuto(ses.sessionId, {
    rubric,
    submissions: { q1: { answer: "BA" }, q2: { answer: "essay text" } }
  });
  assert.equal(run1.unresolved.length, 1); // q2 is text -> uncertain

  const blocked = await grading.finalize(ses.sessionId, { rubric });
  assert.equal(blocked.ok, false);

  await grading.applyManual(ses.sessionId, createManualOverride({ itemId: "q2", score: 5, verdict: VERDICT.PARTIAL }), rubric);
  const fin = await grading.finalize(ses.sessionId, { rubric, sub: "math", title: "测试卷" });
  assert.equal(fin.ok, true);
  assert.equal(fin.finalScore, 9);

  const savedScores = await scoreSvc.getForPaper("p_s5");
  assert.equal(savedScores.length, 1);
  assert.equal(savedScores[0].score, 9);
});

test("attempt-service regradeItem only regrades target item and diffRuns reports exact delta", async () => {
  const repo = createMemRepo();
  const grading = createGradingService({ repo });
  const attempts = createAttemptService({ repo });
  const rubric = parseRubric({
    paperId: "p_re", totalScore: 6,
    sections: [{
      items: [
        { itemId: "q1", type: "objective", max: 3, expected: "A" },
        { itemId: "q2", type: "objective", max: 3, expected: "B" }
      ]
    }]
  });

  const ses = await grading.createSession({ paperId: "p_re" });
  const r1 = await grading.runAuto(ses.sessionId, { rubric, submissions: { q1: { answer: "A" }, q2: { answer: "C" } } });
  const r2 = await attempts.regradeItem(ses.sessionId, "q2", { rubric, submission: { answer: "B" } });
  const runA = await repo.get("runs", r1.runId);
  const runB = await repo.get("runs", r2.runId);
  const diff = attempts.diffRuns(runA, runB);
  assert.deepEqual(diff, [{ itemId: "q2", before: VERDICT.NOT_MET, after: VERDICT.MET }]);
});
