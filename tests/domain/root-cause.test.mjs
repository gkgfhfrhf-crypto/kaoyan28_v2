import test from "node:test";
import assert from "node:assert/strict";
import { applyRootCause } from "../../app/domain/grading/root-cause.js";
import { VERDICT } from "../../app/domain/grading/types.js";

test("rootCause never mutates fixed max and never defaults downstream steps to 0", () => {
  const item = {
    itemId: "q1",
    max: 10,
    steps: [
      { stepId: "s1", max: 4, allowErrorCarry: false, dependsOn: [] },
      { stepId: "s2", max: 3, allowErrorCarry: false, dependsOn: ["s1"] },
      { stepId: "s3", max: 3, allowErrorCarry: true, carryCap: 2, dependsOn: ["s2"] }
    ]
  };
  const evals = [
    { stepId: "s1", max: 99, verdict: VERDICT.MET },
    { stepId: "s2", max: 99, verdict: VERDICT.NOT_MET },
    { stepId: "s3", max: 99, verdict: VERDICT.NOT_MET, carriedMethodCorrect: true }
  ];
  const out = applyRootCause(evals, item, { ownerStepId: "s2", reason: "计算笔误" });
  assert.equal(out[0].max, 4);
  assert.equal(out[1].max, 3);
  assert.equal(out[1].attribution.role, "owner");
  assert.equal(out[2].max, 3);
  assert.equal(out[2].carryScore, 2); // capped by carryCap=2 <= max=3
  assert.equal(out[2].attribution.role, "carried");
});
