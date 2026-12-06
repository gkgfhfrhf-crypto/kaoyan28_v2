import test from "node:test";
import assert from "node:assert/strict";
import { computeRubricTotal, freezeRubricMaxMap, parseRubric, validateRubric } from "../../app/domain/grading/rubric.js";

test("parseRubric and validateRubric pass on valid step rubric", () => {
  const r = parseRubric({
    paperId: "math-sample",
    totalScore: 10,
    sections: [{
      items: [{
        itemId: "q1",
        type: "step",
        max: 10,
        steps: [
          { stepId: "s1", label: "方法选择", max: 2 },
          { stepId: "s2", label: "分部积分公式", max: 2 },
          { stepId: "s3", label: "计算过程", max: 3 },
          { stepId: "s4", label: "化简", max: 1 },
          { stepId: "s5", label: "最终答案", max: 2 }
        ]
      }]
    }]
  });
  assert.equal(computeRubricTotal(r), 10);
  assert.equal(validateRubric(r).ok, true);
  const frozen = freezeRubricMaxMap(r);
  assert.equal(frozen.getItemMax("q1"), 10);
  assert.equal(frozen.getStepMax("q1", "s3"), 3);
});

test("validateRubric rejects step sum mismatch, total mismatch, and partial > max", () => {
  const bad = parseRubric({
    paperId: "bad",
    totalScore: 12,
    sections: [{
      items: [{
        itemId: "q1",
        type: "step",
        max: 10,
        partialScore: 15,
        steps: [{ stepId: "s1", max: 4 }, { stepId: "s2", max: 4 }]
      }]
    }]
  });
  const res = validateRubric(bad);
  assert.equal(res.ok, false);
  assert.ok(res.errors.length >= 3);
});
