/* Pure deterministic grading engine: objective (set vs ordered), numeric+unit, math, step (zero DOM/IO). */
import { FAILURE_OUTCOMES, ITEM_TYPE, OUTCOME_KIND, VERDICT } from "./types.js";
import { proveEquivalent } from "../math/equiv.js";

const UNIT_FACTORS = {
  hz: { dim: "freq", k: 1 }, khz: { dim: "freq", k: 1e3 }, mhz: { dim: "freq", k: 1e6 }, ghz: { dim: "freq", k: 1e9 },
  s: { dim: "time", k: 1 }, ms: { dim: "time", k: 1e-3 }, us: { dim: "time", k: 1e-6 }, ns: { dim: "time", k: 1e-9 },
  v: { dim: "volt", k: 1 }, mv: { dim: "volt", k: 1e-3 }, kv: { dim: "volt", k: 1e3 },
  a: { dim: "curr", k: 1 }, ma: { dim: "curr", k: 1e-3 }, ua: { dim: "curr", k: 1e-6 },
  ohm: { dim: "res", k: 1 }, kohm: { dim: "res", k: 1e3 }, mohm: { dim: "res", k: 1e6 },
  rad: { dim: "ang", k: 1 }, deg: { dim: "ang", k: Math.PI / 180 }
};

export function normalizeAnswer(val) {
  return String(val ?? "").trim().replace(/\s+/g, " ");
}

function parseTokenList(val) {
  if (Array.isArray(val)) return val.map(x => String(x).trim().toUpperCase()).filter(Boolean);
  const s = String(val ?? "").trim().toUpperCase();
  if (!s) return [];
  if (/[,;，、\s]/.test(s)) return s.split(/[,;，、\s]+/).filter(Boolean);
  if (/^[A-Z]+$/.test(s)) return s.split("");
  return [s];
}

export function judgeObjective(student, expected, opts = {}) {
  const { ordered = false, partialRules = null } = opts;
  const sList = parseTokenList(student);
  const eList = parseTokenList(expected);
  if (!sList.length) {
    return { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.UNANSWERED, reason: "未作答" };
  }
  if (!eList.length) {
    return { verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.UNCERTAIN, reason: "缺少参考答案" };
  }

  // Mandatory Correction I-7: strictly separate ordered comparison from multi-choice set comparison
  if (ordered) {
    const exact = sList.length === eList.length && sList.every((v, i) => v === eList[i]);
    return exact
      ? { verdict: VERDICT.MET, outcomeKind: OUTCOME_KIND.GRADED, reason: "顺序完全一致" }
      : { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.ZERO_REAL, reason: "顺序或内容不匹配" };
  }

  const sSet = new Set(sList);
  if (sSet.size !== sList.length) {
    return { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.ZERO_REAL, reason: "存在重复选项" };
  }
  const eSet = new Set(eList);
  const exact = sSet.size === eSet.size && [...eSet].every(x => sSet.has(x));
  if (exact) {
    return { verdict: VERDICT.MET, outcomeKind: OUTCOME_KIND.GRADED, reason: "选项集合完全一致" };
  }
  const isStrictSubset = sSet.size > 0 && sSet.size < eSet.size && [...sSet].every(x => eSet.has(x));
  if (isStrictSubset && partialRules && Object.hasOwn(partialRules, "subset")) {
    return {
      verdict: VERDICT.PARTIAL,
      outcomeKind: OUTCOME_KIND.GRADED,
      partialRuleId: "subset",
      reason: "漏选且符合细则部分给分规则"
    };
  }
  return { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.ZERO_REAL, reason: "选项不匹配" };
}

function parseNumWithUnit(raw) {
  const s = String(raw ?? "").trim().replace(/Ω/g, "ohm").replace(/μ/g, "u");
  const m = s.match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)\s*([a-zA-Z/]*)$/);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return null;
  return { num, unit: (m[2] || "").toLowerCase() };
}

export function judgeNumeric(student, expected, opts = {}) {
  const { tolerance = 1e-6, relTolerance = 0, unit = null } = opts;
  const sRaw = normalizeAnswer(student);
  if (!sRaw) return { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.UNANSWERED, reason: "未作答" };
  const sParsed = parseNumWithUnit(sRaw);
  const eParsed = parseNumWithUnit(expected);
  if (!sParsed || !eParsed) {
    return { verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.PARSE_FAILED, reason: "数值或单位解析失败" };
  }

  let sVal = sParsed.num;
  let eVal = eParsed.num;
  // Unitless expected value is interpreted in rubric's expected unit
  const expUnit = (eParsed.unit || unit || "").toLowerCase();
  if (expUnit) {
    const sU = sParsed.unit;
    if (!sU) {
      return { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.ZERO_REAL, reason: `缺少单位 (${expUnit})` };
    }
    if (sU !== expUnit) {
      const sf = UNIT_FACTORS[sU];
      const ef = UNIT_FACTORS[expUnit];
      // Strictly reject cross-dimension conversions (e.g. Hz vs rad/s)
      if (!sf || !ef || sf.dim !== ef.dim) {
        return { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.ZERO_REAL, reason: `单位维度不匹配：${sU} vs ${expUnit}` };
      }
      sVal = sVal * sf.k;
      eVal = eVal * ef.k;
    }
  }

  const diff = Math.abs(sVal - eVal);
  const tol = Math.max(tolerance ?? 1e-6, (relTolerance || 0) * Math.abs(eVal));
  return diff <= tol
    ? { verdict: VERDICT.MET, outcomeKind: OUTCOME_KIND.GRADED, reason: "数值及单位匹配" }
    : { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.ZERO_REAL, reason: `数值偏差超出容差 (${diff})` };
}

export function judgeMath(student, expected, opts = {}) {
  const sRaw = normalizeAnswer(student);
  if (!sRaw) return { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.UNANSWERED, reason: "未作答" };
  const res = proveEquivalent(sRaw, expected, opts);
  const outcomeKind = res.verdict === VERDICT.MET
    ? OUTCOME_KIND.GRADED
    : res.verdict === VERDICT.NOT_MET
      ? OUTCOME_KIND.ZERO_REAL
      : OUTCOME_KIND.UNCERTAIN;
  return { ...res, outcomeKind };
}

export function judgeItem(rubricItem, submission) {
  if (!submission || submission.status === OUTCOME_KIND.UNANSWERED || (submission.answer == null && !submission.steps)) {
    return { itemId: rubricItem.itemId, verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.UNANSWERED, reason: "未作答" };
  }
  if (
    submission.status === OUTCOME_KIND.OCR_FAILED ||
    submission.status === OUTCOME_KIND.NETWORK_FAILED ||
    submission.status === OUTCOME_KIND.PARSE_FAILED ||
    submission.status === OUTCOME_KIND.AI_INVALID
  ) {
    return { itemId: rubricItem.itemId, verdict: VERDICT.UNCERTAIN, outcomeKind: submission.status, reason: submission.reason || "识别或调用失败" };
  }

  if (rubricItem.type === ITEM_TYPE.OBJECTIVE) {
    return {
      itemId: rubricItem.itemId,
      ...judgeObjective(submission.answer, rubricItem.expected, {
        ordered: rubricItem.ordered,
        partialRules: rubricItem.partialRules
      })
    };
  }
  if (rubricItem.type === ITEM_TYPE.NUMERIC) {
    return {
      itemId: rubricItem.itemId,
      ...judgeNumeric(submission.answer, rubricItem.expected, {
        tolerance: rubricItem.tolerance ?? 1e-6,
        relTolerance: rubricItem.relTolerance ?? 0,
        unit: rubricItem.unit
      })
    };
  }
  if (rubricItem.type === ITEM_TYPE.MATH) {
    return {
      itemId: rubricItem.itemId,
      ...judgeMath(submission.answer, rubricItem.expected, {
        requireConstant: rubricItem.requireConstant,
        isEquationSet: rubricItem.isEquationSet
      })
    };
  }
  if (rubricItem.type === ITEM_TYPE.STEP && Array.isArray(rubricItem.steps) && rubricItem.steps.length && submission.steps) {
    const stepVerdicts = {};
    const evidence = [];
    let hasUncertainStep = false;
    let metCount = 0;
    for (const st of rubricItem.steps) {
      const hasKey = Object.hasOwn(submission.steps, st.stepId);
      const stSub = hasKey ? submission.steps[st.stepId] : undefined;

      // 1. Missing evidence -> uncertain/unresolved (blocks finalize)
      if (!hasKey || stSub === undefined || stSub === null) {
        hasUncertainStep = true;
        stepVerdicts[st.stepId] = { verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.UNCERTAIN };
        evidence.push({ stepId: st.stepId, kind: "step", verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.UNCERTAIN, reason: "步骤证据缺失" });
        continue;
      }
      // 2. Explicitly confirmed unanswered -> 0 per rubric (does not block finalize)
      if (stSub === "" || (typeof stSub === "object" && stSub.status === OUTCOME_KIND.UNANSWERED)) {
        stepVerdicts[st.stepId] = { verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.UNANSWERED };
        evidence.push({ stepId: st.stepId, kind: "step", verdict: VERDICT.NOT_MET, outcomeKind: OUTCOME_KIND.UNANSWERED, reason: "确认未作答" });
        continue;
      }
      // 3. Recognition/network/parse failure -> uncertain/unresolved (blocks finalize)
      if (typeof stSub === "object" && FAILURE_OUTCOMES.has(stSub.status)) {
        hasUncertainStep = true;
        stepVerdicts[st.stepId] = { verdict: VERDICT.UNCERTAIN, outcomeKind: stSub.status };
        evidence.push({ stepId: st.stepId, kind: "step", verdict: VERDICT.UNCERTAIN, outcomeKind: stSub.status, reason: stSub.reason || "步骤识别失败" });
        continue;
      }

      const stAns = typeof stSub === "object" ? stSub.answer : stSub;
      let res;
      if (st.type === ITEM_TYPE.OBJECTIVE) {
        res = judgeObjective(stAns, st.expected, { ordered: st.ordered, partialRules: st.partialRules });
      } else if (st.type === ITEM_TYPE.NUMERIC) {
        res = judgeNumeric(stAns, st.expected, { tolerance: st.tolerance ?? 1e-6, unit: st.unit });
      } else if (st.type === ITEM_TYPE.MATH) {
        res = judgeMath(stAns, st.expected, { requireConstant: st.requireConstant, isEquationSet: st.isEquationSet });
      } else {
        res = { verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.UNCERTAIN, reason: "缺少确定性步骤判定类型" };
      }
      if (res.verdict === VERDICT.UNCERTAIN || FAILURE_OUTCOMES.has(res.outcomeKind)) hasUncertainStep = true;
      if (res.verdict === VERDICT.MET) metCount++;
      stepVerdicts[st.stepId] = { verdict: res.verdict, outcomeKind: res.outcomeKind };
      evidence.push({ stepId: st.stepId, kind: "step", verdict: res.verdict, outcomeKind: res.outcomeKind, reason: res.reason });
    }

    const outerVerdict = hasUncertainStep
      ? VERDICT.UNCERTAIN
      : metCount === rubricItem.steps.length
        ? VERDICT.MET
        : metCount > 0
          ? VERDICT.PARTIAL
          : VERDICT.NOT_MET;
    const outerOutcome = hasUncertainStep ? OUTCOME_KIND.UNCERTAIN : OUTCOME_KIND.GRADED;
    return {
      itemId: rubricItem.itemId,
      verdict: outerVerdict,
      outcomeKind: outerOutcome,
      stepVerdicts,
      evidence,
      rootCause: submission.rootCause || null
    };
  }
  return {
    itemId: rubricItem.itemId,
    verdict: VERDICT.UNCERTAIN,
    outcomeKind: OUTCOME_KIND.UNCERTAIN,
    reason: "主观/步骤题需结合步骤判定或人工复核"
  };
}
