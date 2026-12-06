/* Pure rubric parser, validator, and immutable max-score guard (zero DOM/IO). */
import { ITEM_TYPE } from "./types.js";

const VALID_TYPES = new Set(Object.values(ITEM_TYPE));

function toFiniteNum(v, fallback = NaN) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function parseRubric(raw) {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid rubric object");
  }
  const sections = (Array.isArray(raw.sections) ? raw.sections : []).map((sec, si) => ({
    sectionId: String(sec?.sectionId || `sec_${si + 1}`),
    title: String(sec?.title || `第 ${si + 1} 部分`),
    items: (Array.isArray(sec?.items) ? sec.items : []).map((it, ii) => {
      const steps = Array.isArray(it?.steps)
        ? it.steps.map((st, sti) => ({
            stepId: String(st?.stepId || `${it?.itemId || `q_${si + 1}_${ii + 1}`}_s${sti + 1}`),
            label: String(st?.label || `步骤 ${sti + 1}`),
            type: st?.type ? String(st.type) : null,
            expected: st?.expected ?? null,
            ordered: Boolean(st?.ordered),
            requireConstant: Boolean(st?.requireConstant),
            isEquationSet: Boolean(st?.isEquationSet),
            unit: st?.unit == null ? null : String(st.unit),
            tolerance: st?.tolerance == null ? null : toFiniteNum(st.tolerance, NaN),
            max: toFiniteNum(st?.max, 0),
            partialScore: st?.partialScore == null ? null : toFiniteNum(st.partialScore, NaN),
            allowErrorCarry: Boolean(st?.allowErrorCarry),
            carryCap: st?.carryCap == null ? null : toFiniteNum(st.carryCap, NaN),
            dependsOn: Array.isArray(st?.dependsOn) ? st.dependsOn.map(String) : []
          }))
        : [];
      const partialRules = it?.partialRules && typeof it.partialRules === "object"
        ? Object.fromEntries(
            Object.entries(it.partialRules).map(([k, v]) => [String(k), toFiniteNum(v, NaN)])
          )
        : null;
      return {
        itemId: String(it?.itemId || `q_${si + 1}_${ii + 1}`),
        no: String(it?.no ?? ii + 1),
        subNo: it?.subNo == null ? null : String(it.subNo),
        type: String(it?.type || ITEM_TYPE.STEP),
        max: toFiniteNum(it?.max, 0),
        answerRef: it?.answerRef ?? null,
        expected: it?.expected ?? null,
        ordered: Boolean(it?.ordered),
        tolerance: it?.tolerance == null ? null : toFiniteNum(it.tolerance, NaN),
        relTolerance: it?.relTolerance == null ? null : toFiniteNum(it.relTolerance, NaN),
        unit: it?.unit == null ? null : String(it.unit),
        requireConstant: Boolean(it?.requireConstant),
        isEquationSet: Boolean(it?.isEquationSet),
        partialScore: it?.partialScore == null ? null : toFiniteNum(it.partialScore, NaN),
        partialRules,
        steps
      };
    })
  }));

  const computedTotal = computeRubricTotal({ sections });
  const totalScore = raw.totalScore == null ? computedTotal : toFiniteNum(raw.totalScore, NaN);

  return {
    rubricId: String(raw.rubricId || `rub_${raw.paperId || "custom"}`),
    paperId: String(raw.paperId || ""),
    version: String(raw.version || "r1"),
    totalScore,
    source: String(raw.source || "manual"),
    status: String(raw.status || "draft"),
    sections,
    hash: String(raw.hash || "")
  };
}

export function flattenRubricItems(rubric) {
  const out = [];
  for (const sec of rubric?.sections || []) {
    for (const it of sec?.items || []) out.push(it);
  }
  return out;
}

export function computeRubricTotal(rubric) {
  const sum = flattenRubricItems(rubric).reduce((acc, it) => acc + (Number.isFinite(it.max) ? it.max : 0), 0);
  return Math.round(sum * 1000) / 1000;
}

export function validateRubric(rubric) {
  const errors = [];
  if (!rubric || typeof rubric !== "object") {
    return { ok: false, errors: ["Rubric must be an object"] };
  }
  if (!Number.isFinite(rubric.totalScore) || rubric.totalScore < 0) {
    errors.push("rubric.totalScore must be a non-negative finite number");
  }
  const items = flattenRubricItems(rubric);
  const seenItems = new Set();
  for (const it of items) {
    if (!it.itemId) errors.push("Rubric item missing itemId");
    if (seenItems.has(it.itemId)) errors.push(`Duplicate itemId: ${it.itemId}`);
    seenItems.add(it.itemId);
    if (!VALID_TYPES.has(it.type)) errors.push(`Invalid item type for ${it.itemId}: ${it.type}`);
    if (!Number.isFinite(it.max) || it.max < 0) errors.push(`Invalid max score for ${it.itemId}`);
    if (it.partialScore != null && (!Number.isFinite(it.partialScore) || it.partialScore < 0 || it.partialScore > it.max)) {
      errors.push(`Invalid partialScore for ${it.itemId}: must be within [0, ${it.max}]`);
    }
    if (it.partialRules) {
      for (const [ruleId, val] of Object.entries(it.partialRules)) {
        if (!Number.isFinite(val) || val < 0 || val > it.max) {
          errors.push(`Invalid partialRule ${ruleId} for ${it.itemId}: must be within [0, ${it.max}]`);
        }
      }
    }
    if (it.steps && it.steps.length) {
      const seenSteps = new Set();
      let stepSum = 0;
      for (const st of it.steps) {
        if (!st.stepId) errors.push(`Missing stepId in ${it.itemId}`);
        if (seenSteps.has(st.stepId)) errors.push(`Duplicate stepId ${st.stepId} in ${it.itemId}`);
        seenSteps.add(st.stepId);
        if (!Number.isFinite(st.max) || st.max < 0) errors.push(`Invalid step max ${st.stepId}`);
        if (st.partialScore != null && (!Number.isFinite(st.partialScore) || st.partialScore < 0 || st.partialScore > st.max)) {
          errors.push(`Invalid step partialScore ${st.stepId}`);
        }
        if (st.carryCap != null && (!Number.isFinite(st.carryCap) || st.carryCap < 0 || st.carryCap > st.max)) {
          errors.push(`Invalid step carryCap ${st.stepId}`);
        }
        stepSum += st.max;
      }
      if (Math.abs(stepSum - it.max) > 1e-6) {
        errors.push(`Step max sum (${stepSum}) != item max (${it.max}) for ${it.itemId}`);
      }
    }
  }
  const total = computeRubricTotal(rubric);
  if (Number.isFinite(rubric.totalScore) && Math.abs(total - rubric.totalScore) > 1e-6) {
    errors.push(`Item max sum (${total}) != rubric.totalScore (${rubric.totalScore})`);
  }
  return { ok: errors.length === 0, errors };
}

export function freezeRubricMaxMap(rubric) {
  const itemMax = new Map();
  const stepMax = new Map();
  for (const it of flattenRubricItems(rubric)) {
    itemMax.set(it.itemId, it.max);
    for (const st of it.steps || []) {
      stepMax.set(`${it.itemId}::${st.stepId}`, st.max);
    }
  }
  return Object.freeze({
    getItemMax: id => itemMax.get(id),
    getStepMax: (itemId, stepId) => stepMax.get(`${itemId}::${stepId}`)
  });
}
