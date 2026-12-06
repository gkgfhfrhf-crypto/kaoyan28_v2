import test from "node:test";
import assert from "node:assert/strict";
import { parseRubric } from "../../app/domain/grading/rubric.js";
import { applyManual, finalize, scoreSession } from "../../app/domain/grading/scoring.js";
import { mergeSessions } from "../../app/domain/grading/merge.js";
import { createManualOverride, createRunItem, OUTCOME_KIND, SESSION_STATUS, VERDICT } from "../../app/domain/grading/types.js";

const simpleRubric = parseRubric({
  paperId: "p1",
  totalScore: 10,
  sections: [{
    items: [
      { itemId: "q1", type: "objective", max: 5, expected: "AB", partialRules: { subset: 2 } },
      { itemId: "q2", type: "text", max: 5 }
    ]
  }]
});

test("undefined partial escalates to uncertain and blocks finalize", () => {
  const res = scoreSession({
    rubric: simpleRubric,
    runItems: [
      createRunItem({ itemId: "q1", verdict: VERDICT.PARTIAL, partialRuleId: "subset" }),
      createRunItem({ itemId: "q2", verdict: VERDICT.PARTIAL }) // no partialScore defined -> uncertain
    ]
  });
  assert.equal(res.status, SESSION_STATUS.NEEDS_REVIEW);
  assert.equal(res.unresolved.length, 1);
  assert.equal(res.resolved.total, null);
  assert.deepEqual(res.resolved.scoreRange, [2, 7]);
  assert.equal(finalize(res).ok, false);
});

test("manual override resolves uncertain and clamps score <= max", () => {
  const manuals = applyManual([], createManualOverride({ itemId: "q2", score: 99, reason: "人工复核满分" }));
  const res = scoreSession({
    rubric: simpleRubric,
    runItems: [
      createRunItem({ itemId: "q1", verdict: VERDICT.PARTIAL, partialRuleId: "subset" }),
      createRunItem({ itemId: "q2", verdict: VERDICT.UNCERTAIN })
    ],
    manualOverrides: manuals
  });
  assert.equal(res.resolved.total, 7); // 2 + clamped(5) = 7 != 10 (allowed!)
  assert.equal(finalize(res).ok, true);
  assert.equal(finalize(res).finalScore, 7);
});

test("manual.pending & manual uncertain are never overwritten by old AI; conflicting met/uncertain blocked", () => {
  const manuals = applyManual(
    applyManual([], createManualOverride({ itemId: "q1", verdict: VERDICT.UNCERTAIN, reason: "人工存疑" })),
    createManualOverride({ itemId: "q2", pending: false })
  );
  const res = scoreSession({
    rubric: simpleRubric,
    runItems: [
      createRunItem({ itemId: "q1", verdict: VERDICT.MET, outcomeKind: OUTCOME_KIND.GRADED }),
      createRunItem({ itemId: "q2", verdict: VERDICT.MET, outcomeKind: OUTCOME_KIND.UNCERTAIN })
    ],
    manualOverrides: manuals
  });
  assert.equal(res.unresolved.length, 2);
  assert.equal(res.resolved.items[0].resolved.source, "manual_uncertain");
  assert.equal(res.resolved.items[1].resolved.source, "state_conflict_or_failure");
  assert.equal(finalize(res).ok, false);
});

test("mergeSessions preserves confirmed + draft coexistence and divergent conflicts", () => {
  const confirmed = { sessionId: "s1", status: SESSION_STATUS.CONFIRMED, revision: 2, contentHash: "aaa" };
  const draft = { sessionId: "s1", status: SESSION_STATUS.DRAFT, revision: 3, contentHash: "bbb" };
  const m1 = mergeSessions(confirmed, draft);
  assert.equal(m1.merged, confirmed);
  assert.equal(m1.draftPreserved, draft);

  const c2 = { sessionId: "s1", status: SESSION_STATUS.CONFIRMED, revision: 2, contentHash: "ccc" };
  const m2 = mergeSessions(confirmed, c2);
  assert.ok(m2.conflict);
  assert.equal(m2.conflict.remote, c2);
});
