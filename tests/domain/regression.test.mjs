import test from "node:test";
import assert from "node:assert/strict";
import { parseRubric } from "../../app/domain/grading/rubric.js";
import { applyManual, finalize, scoreSession } from "../../app/domain/grading/scoring.js";
import { judgeItem } from "../../app/domain/grading/engine.js";
import { fromLegacyRecord } from "../../app/domain/grading/legacy.js";
import { createManualOverride, createRunItem, OUTCOME_KIND, VERDICT } from "../../app/domain/grading/types.js";

// Mandatory Correction I-1: Restored 8/10 integral regression case
const integralRubric = parseRubric({
  paperId: "regression-integral-xex",
  totalScore: 10,
  sections: [{
    items: [{
      itemId: "q_int",
      type: "step",
      max: 10,
      steps: [
        { stepId: "method", label: "方法选择", max: 2 },
        { stepId: "formula", label: "分部积分公式", max: 2 },
        { stepId: "calc", label: "计算过程", max: 3 },
        { stepId: "simplify", label: "化简", max: 1 },
        { stepId: "final", label: "最终答案", max: 2 }
      ]
    }]
  }]
});

test("Regression: ∫xe^x dx final-line typo (x+1)e^x+C scores exactly 8/10", () => {
  const scored = scoreSession({
    rubric: integralRubric,
    runItems: [createRunItem({
      itemId: "q_int",
      stepVerdicts: {
        method: VERDICT.MET,
        formula: VERDICT.MET,
        calc: VERDICT.MET,
        simplify: VERDICT.MET,
        final: VERDICT.NOT_MET
      },
      rootCause: { ownerStepId: "final", reason: "最后一行符号笔误写为 (x+1)e^x+C" }
    })]
  });
  const fin = finalize(scored);
  assert.equal(fin.ok, true);
  assert.equal(fin.finalScore, 8);
  assert.equal(fin.maxTotal, 10);
});

test("Regression: ∫xe^x dx fully correct (x-1)e^x+C scores 10/10", () => {
  const scored = scoreSession({
    rubric: integralRubric,
    runItems: [createRunItem({
      itemId: "q_int",
      awardedStepIds: ["method", "formula", "calc", "simplify", "final"]
    })]
  });
  const fin = finalize(scored);
  assert.equal(fin.ok, true);
  assert.equal(fin.finalScore, 10);
});

test("Objective duplicate-option rejection, set vs ordered, and numeric unit semantics (Hz/kHz vs rad/s)", () => {
  const multi = { itemId: "m1", type: "objective", max: 2, expected: "AB", ordered: false };
  const ordered = { itemId: "o1", type: "objective", max: 2, expected: "A,C,D", ordered: true };
  assert.equal(judgeItem(multi, { answer: "BA" }).verdict, VERDICT.MET);
  assert.equal(judgeItem(multi, { answer: "AAB" }).verdict, VERDICT.NOT_MET);
  assert.equal(judgeItem(ordered, { answer: "D,C,A" }).verdict, VERDICT.NOT_MET);
  assert.equal(judgeItem(ordered, { answer: "A,C,D" }).verdict, VERDICT.MET);

  // Unitless expected "1" interpreted via rubric unit "kHz"
  const numKHz = { itemId: "n1", type: "numeric", max: 3, expected: "1", unit: "kHz", tolerance: 1e-6 };
  assert.equal(judgeItem(numKHz, { answer: "1000Hz" }).verdict, VERDICT.MET);
  assert.equal(judgeItem(numKHz, { answer: "1Hz" }).verdict, VERDICT.NOT_MET);
  assert.equal(judgeItem(numKHz, { answer: "1000" }).verdict, VERDICT.NOT_MET);
  assert.equal(judgeItem(numKHz, { answer: "6283.185rad/s" }).verdict, VERDICT.NOT_MET);
  assert.equal(judgeItem(numKHz, { answer: "" }).outcomeKind, OUTCOME_KIND.UNANSWERED);
});

test("End-to-end Stage 1 pipeline: actual answers -> judgeItem -> scoreSession -> finalize", () => {
  const miniExam = parseRubric({
    paperId: "e2e-stage1",
    totalScore: 10,
    sections: [{
      items: [
        { itemId: "q1", type: "objective", max: 2, expected: "AC" },
        { itemId: "q2", type: "numeric", max: 3, expected: "1", unit: "kHz", tolerance: 1e-6 },
        { itemId: "q3", type: "math", max: 5, expected: "(x - 1)e^x + C", requireConstant: true }
      ]
    }]
  });
  const runItems = [
    judgeItem(miniExam.sections[0].items[0], { answer: "CA" }),
    judgeItem(miniExam.sections[0].items[1], { answer: "1000Hz" }),
    judgeItem(miniExam.sections[0].items[2], { answer: "(x + 1)e^x + C" }) // typo -> not_met
  ];
  const scored = scoreSession({ rubric: miniExam, runItems });
  const fin = finalize(scored);
  assert.equal(fin.ok, true);
  assert.equal(fin.finalScore, 5); // 2 + 3 + 0
  assert.equal(fin.maxTotal, 10);
});

test("Structured-evidence step grading: ∫xe^x dx actual step answers -> judgeItem -> scoreSession -> 8/10 & 10/10", () => {
  const structuredIntegral = parseRubric({
    paperId: "regression-integral-structured",
    totalScore: 10,
    sections: [{
      items: [{
        itemId: "q_int",
        type: "step",
        max: 10,
        steps: [
          { stepId: "method", label: "方法选择", type: "objective", expected: "IBP", max: 2 },
          { stepId: "formula", label: "分部积分公式", type: "math", expected: "u*v - I", max: 2 },
          { stepId: "calc", label: "计算过程", type: "math", expected: "x*e^x - e^x", max: 3 },
          { stepId: "simplify", label: "化简", type: "math", expected: "(x - 1)e^x", max: 1 },
          { stepId: "final", label: "最终答案", type: "math", expected: "(x - 1)e^x + C", requireConstant: true, max: 2 }
        ]
      }]
    }]
  });
  const qItem = structuredIntegral.sections[0].items[0];

  // Case A: final-line typo (x+1)e^x + C -> 8/10
  const judged8 = judgeItem(qItem, {
    steps: {
      method: "IBP",
      formula: "v*u - I",
      calc: "x*e^x - e^x",
      simplify: "x*e^x - e^x",
      final: "(x + 1)e^x + C"
    }
  });
  const fin8 = finalize(scoreSession({ rubric: structuredIntegral, runItems: [judged8] }));
  assert.equal(fin8.ok, true);
  assert.equal(fin8.finalScore, 8);

  // Case B: fully correct (x-1)e^x + D -> 10/10
  const judged10 = judgeItem(qItem, {
    steps: {
      method: "IBP",
      formula: "u*v - I",
      calc: "x*e^x - e^x",
      simplify: "(x - 1)e^x",
      final: "(x - 1)e^x + D"
    }
  });
  const fin10 = finalize(scoreSession({ rubric: structuredIntegral, runItems: [judged10] }));
  assert.equal(fin10.ok, true);
  assert.equal(fin10.finalScore, 10);
});

test("Step evidence missing vs confirmed unanswered vs manual resolution", () => {
  const stepRubric = parseRubric({
    paperId: "step-missing-check",
    totalScore: 3,
    sections: [{
      items: [{
        itemId: "q_s",
        type: "step",
        max: 3,
        steps: [
          { stepId: "s1", type: "objective", expected: "A", max: 1 },
          { stepId: "s2", type: "objective", expected: "B", max: 2 }
        ]
      }]
    }]
  });
  const qItem = stepRubric.sections[0].items[0];

  // 1. Only s1 submitted, s2 evidence missing -> outer uncertain, blocks finalize, preserves s1=1 in scoreRange
  const jMissing = judgeItem(qItem, { steps: { s1: "A" } });
  assert.equal(jMissing.verdict, VERDICT.UNCERTAIN);
  assert.equal(jMissing.outcomeKind, OUTCOME_KIND.UNCERTAIN);
  const sMissing = scoreSession({ rubric: stepRubric, runItems: [jMissing] });
  assert.equal(finalize(sMissing).ok, false);
  assert.deepEqual(sMissing.resolved.scoreRange, [1, 3]);

  // 2. s2 explicitly confirmed unanswered -> allows finalize with 1/3
  const jUnanswered = judgeItem(qItem, { steps: { s1: "A", s2: { status: OUTCOME_KIND.UNANSWERED } } });
  assert.equal(jUnanswered.outcomeKind, OUTCOME_KIND.GRADED);
  const finUnans = finalize(scoreSession({ rubric: stepRubric, runItems: [jUnanswered] }));
  assert.equal(finUnans.ok, true);
  assert.equal(finUnans.finalScore, 1);

  // 3. Missing evidence resolved by manual override -> allows finalize
  const manuals = applyManual([], createManualOverride({ itemId: "q_s", stepId: "s2", score: 2, verdict: VERDICT.MET }));
  const finManual = finalize(scoreSession({ rubric: stepRubric, runItems: [jMissing], manualOverrides: manuals }));
  assert.equal(finManual.ok, true);
  assert.equal(finManual.finalScore, 3);
});

test("Legacy record read-only adapter", () => {
  const leg = fromLegacyRecord({ refId: "2026-12-25__math", score: 118, maxScore: 150, report: "ok" });
  assert.equal(leg.legacy, true);
  assert.equal(leg.score, 118);
  assert.equal(leg.maxScore, 150);
});
