/* Pure scoring authority: ONLY module permitted to compute and write resolved.* and total (zero DOM/IO).
 * Enforces Mandatory Corrections I-1 through I-12:
 * - No step or item score may exceed its fixed rubric max.
 * - actualTotal = sum(item.resolvedScore); maxTotal = sum(item.max). Never requires actualTotal === maxTotal.
 * - partial requires a pre-defined partial rule/score; otherwise escalates to uncertain.
 * - unresolved items block finalize (no confirmUncertain bypass).
 * - manual overrides & manual.pending are never overwritten by older AI/engine results. */
import { FAILURE_OUTCOMES, OUTCOME_KIND, SESSION_STATUS, VERDICT } from "./types.js";
import { computeRubricTotal, flattenRubricItems, freezeRubricMaxMap } from "./rubric.js";
import { applyRootCause } from "./root-cause.js";

function clampScore(val, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(n, max));
}

function resolvePartialScore(def, partialRuleId) {
  if (partialRuleId && def.partialRules && Object.hasOwn(def.partialRules, partialRuleId)) {
    const v = def.partialRules[partialRuleId];
    if (Number.isFinite(v) && v >= 0 && v <= def.max) return v;
  }
  if (def.partialScore != null && Number.isFinite(def.partialScore) && def.partialScore >= 0 && def.partialScore <= def.max) {
    return def.partialScore;
  }
  return null;
}

export function scoreSession({ rubric, runItems = [], manualOverrides = [] }) {
  const maxMap = freezeRubricMaxMap(rubric);
  const items = flattenRubricItems(rubric);
  const runById = new Map(runItems.map(r => [r.itemId, r]));

  // Index manual overrides: item-level and step-level
  const manualItemMap = new Map();
  const manualStepMap = new Map();
  for (const m of manualOverrides || []) {
    if (!m || !m.itemId) continue;
    if (m.stepId) manualStepMap.set(`${m.itemId}::${m.stepId}`, m);
    else manualItemMap.set(m.itemId, m);
  }

  const resolvedItems = [];
  const unresolved = [];
  let minTotal = 0;
  let maxPossibleTotal = 0;
  let actualTotal = 0;

  for (const it of items) {
    const fixedItemMax = maxMap.getItemMax(it.itemId);
    const runItem = runById.get(it.itemId) || null;
    const itemManual = manualItemMap.get(it.itemId) || null;

    // Case 1: Manual pending OR explicit manual uncertain protection (never ignored, never falls back to old AI!)
    if (itemManual && (itemManual.pending || itemManual.verdict === VERDICT.UNCERTAIN)) {
      unresolved.push({ itemId: it.itemId, reason: itemManual.reason || "人工标记待核对" });
      maxPossibleTotal += fixedItemMax;
      resolvedItems.push({
        itemId: it.itemId,
        max: fixedItemMax,
        resolved: { score: null, verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.UNCERTAIN, source: "manual_uncertain" },
        steps: []
      });
      continue;
    }

    // Case 2: Direct item-level manual override (final human authority)
    if (itemManual && itemManual.score != null && !itemManual.pending && itemManual.verdict !== VERDICT.UNCERTAIN) {
      const sc = clampScore(itemManual.score, fixedItemMax);
      const verdict = itemManual.verdict || (sc >= fixedItemMax ? VERDICT.MET : sc > 0 ? VERDICT.PARTIAL : VERDICT.NOT_MET);
      actualTotal += sc;
      minTotal += sc;
      maxPossibleTotal += sc;
      resolvedItems.push({
        itemId: it.itemId,
        max: fixedItemMax,
        resolved: { score: sc, verdict, outcomeKind: sc === 0 ? OUTCOME_KIND.ZERO_REAL : OUTCOME_KIND.GRADED, source: "manual" },
        steps: []
      });
      continue;
    }

    // Case 3: Whole-item failure outcomes OR conflicting verdict/outcomeKind states -> strictly unresolved
    const isStepDetailed = Boolean(it.steps && it.steps.length && runItem?.stepVerdicts);
    const hasStateConflict = runItem && !isStepDetailed && (
      FAILURE_OUTCOMES.has(runItem.outcomeKind) ||
      (runItem.verdict === VERDICT.MET && runItem.outcomeKind && runItem.outcomeKind !== OUTCOME_KIND.GRADED) ||
      (runItem.verdict === VERDICT.PARTIAL && runItem.outcomeKind && runItem.outcomeKind !== OUTCOME_KIND.GRADED)
    );
    if (hasStateConflict) {
      unresolved.push({ itemId: it.itemId, reason: runItem.reason || `状态冲突或失败 (${runItem.verdict}/${runItem.outcomeKind})` });
      maxPossibleTotal += fixedItemMax;
      resolvedItems.push({
        itemId: it.itemId,
        max: fixedItemMax,
        resolved: { score: null, verdict: VERDICT.UNCERTAIN, outcomeKind: runItem.outcomeKind || OUTCOME_KIND.UNCERTAIN, source: "state_conflict_or_failure" },
        steps: []
      });
      continue;
    }

    // Case 4: Step-based rubric item
    if (it.steps && it.steps.length) {
      const rawStepEvals = it.steps.map(st => {
        const sv = runItem?.stepVerdicts?.[st.stepId];
        const awardedByList = Array.isArray(runItem?.awardedStepIds)
          ? (runItem.awardedStepIds.includes(st.stepId) ? VERDICT.MET : VERDICT.NOT_MET)
          : null;
        const verdict = (typeof sv === "string" ? sv : sv?.verdict) ?? awardedByList ?? VERDICT.UNCERTAIN;
        return {
          stepId: st.stepId,
          max: maxMap.getStepMax(it.itemId, st.stepId),
          verdict,
          partialRuleId: sv?.partialRuleId ?? null,
          carriedMethodCorrect: Boolean(sv?.carriedMethodCorrect)
        };
      });

      const withAttr = applyRootCause(rawStepEvals, it, runItem?.rootCause || null);
      let itemScore = 0;
      let itemMin = 0;
      let itemMaxPossible = 0;
      let itemUnresolved = false;
      const resolvedSteps = [];

      for (const st of withAttr) {
        const stepDef = it.steps.find(x => x.stepId === st.stepId);
        const fixedStepMax = maxMap.getStepMax(it.itemId, st.stepId);
        const stManual = manualStepMap.get(`${it.itemId}::${st.stepId}`);

        if (stManual && (stManual.pending || stManual.verdict === VERDICT.UNCERTAIN)) {
          itemUnresolved = true;
          itemMaxPossible += fixedStepMax;
          unresolved.push({ itemId: it.itemId, stepId: st.stepId, reason: stManual.reason || "步骤人工待核对" });
          resolvedSteps.push({ stepId: st.stepId, max: fixedStepMax, score: null, verdict: VERDICT.UNCERTAIN, attribution: st.attribution });
          continue;
        }
        if (stManual && stManual.score != null && !stManual.pending && stManual.verdict !== VERDICT.UNCERTAIN) {
          const sc = clampScore(stManual.score, fixedStepMax);
          itemScore += sc;
          itemMin += sc;
          itemMaxPossible += sc;
          resolvedSteps.push({ stepId: st.stepId, max: fixedStepMax, score: sc, verdict: stManual.verdict || VERDICT.GRADED, source: "manual", attribution: st.attribution });
          continue;
        }

        if (st.carryScore != null) {
          const sc = clampScore(st.carryScore, fixedStepMax);
          itemScore += sc;
          itemMin += sc;
          itemMaxPossible += sc;
          resolvedSteps.push({ stepId: st.stepId, max: fixedStepMax, score: sc, verdict: st.verdict, attribution: st.attribution });
        } else if (st.verdict === VERDICT.MET) {
          itemScore += fixedStepMax;
          itemMin += fixedStepMax;
          itemMaxPossible += fixedStepMax;
          resolvedSteps.push({ stepId: st.stepId, max: fixedStepMax, score: fixedStepMax, verdict: VERDICT.MET, attribution: st.attribution });
        } else if (st.verdict === VERDICT.NOT_MET) {
          resolvedSteps.push({ stepId: st.stepId, max: fixedStepMax, score: 0, verdict: VERDICT.NOT_MET, attribution: st.attribution });
        } else if (st.verdict === VERDICT.PARTIAL) {
          const pScore = resolvePartialScore(stepDef, st.partialRuleId);
          if (pScore == null) {
            itemUnresolved = true;
            itemMaxPossible += fixedStepMax;
            unresolved.push({ itemId: it.itemId, stepId: st.stepId, reason: "partial 缺少预定义分值规则，转入待核对" });
            resolvedSteps.push({ stepId: st.stepId, max: fixedStepMax, score: null, verdict: VERDICT.UNCERTAIN, attribution: st.attribution });
          } else {
            const sc = clampScore(pScore, fixedStepMax);
            itemScore += sc;
            itemMin += sc;
            itemMaxPossible += sc;
            resolvedSteps.push({ stepId: st.stepId, max: fixedStepMax, score: sc, verdict: VERDICT.PARTIAL, attribution: st.attribution });
          }
        } else {
          itemUnresolved = true;
          itemMaxPossible += fixedStepMax;
          unresolved.push({ itemId: it.itemId, stepId: st.stepId, reason: "步骤判定不确定" });
          resolvedSteps.push({ stepId: st.stepId, max: fixedStepMax, score: null, verdict: VERDICT.UNCERTAIN, attribution: st.attribution });
        }
      }

      const clampedItem = clampScore(itemScore, fixedItemMax);
      minTotal += clampScore(itemMin, fixedItemMax);
      maxPossibleTotal += clampScore(itemMaxPossible, fixedItemMax);
      if (!itemUnresolved) actualTotal += clampedItem;

      resolvedItems.push({
        itemId: it.itemId,
        max: fixedItemMax,
        resolved: {
          score: itemUnresolved ? null : clampedItem,
          verdict: itemUnresolved ? VERDICT.UNCERTAIN : (clampedItem >= fixedItemMax ? VERDICT.MET : clampedItem > 0 ? VERDICT.PARTIAL : VERDICT.NOT_MET),
          outcomeKind: itemUnresolved ? OUTCOME_KIND.UNCERTAIN : (clampedItem === 0 ? OUTCOME_KIND.ZERO_REAL : OUTCOME_KIND.GRADED),
          source: "steps"
        },
        steps: resolvedSteps
      });
      continue;
    }

    // Case 5: Single-item rubric (objective / numeric / math / text)
    if (!runItem) {
      unresolved.push({ itemId: it.itemId, reason: "缺少该题评分结果" });
      maxPossibleTotal += fixedItemMax;
      resolvedItems.push({
        itemId: it.itemId,
        max: fixedItemMax,
        resolved: { score: null, verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.UNCERTAIN, source: "missing" },
        steps: []
      });
      continue;
    }

    if (runItem.verdict === VERDICT.MET) {
      actualTotal += fixedItemMax;
      minTotal += fixedItemMax;
      maxPossibleTotal += fixedItemMax;
      resolvedItems.push({
        itemId: it.itemId,
        max: fixedItemMax,
        resolved: { score: fixedItemMax, verdict: VERDICT.MET, outcomeKind: OUTCOME_KIND.GRADED, source: "engine" },
        steps: []
      });
    } else if (runItem.verdict === VERDICT.NOT_MET) {
      const ok = runItem.outcomeKind === OUTCOME_KIND.UNANSWERED ? OUTCOME_KIND.UNANSWERED : OUTCOME_KIND.ZERO_REAL;
      resolvedItems.push({
        itemId: it.itemId,
        max: fixedItemMax,
        resolved: { score: 0, verdict: VERDICT.NOT_MET, outcomeKind: ok, source: "engine" },
        steps: []
      });
    } else if (runItem.verdict === VERDICT.PARTIAL) {
      const pScore = resolvePartialScore(it, runItem.partialRuleId);
      if (pScore == null) {
        unresolved.push({ itemId: it.itemId, reason: "partial 缺少预定义分值规则，转入待核对" });
        maxPossibleTotal += fixedItemMax;
        resolvedItems.push({
          itemId: it.itemId,
          max: fixedItemMax,
          resolved: { score: null, verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.UNCERTAIN, source: "partial_undefined" },
          steps: []
        });
      } else {
        const sc = clampScore(pScore, fixedItemMax);
        actualTotal += sc;
        minTotal += sc;
        maxPossibleTotal += sc;
        resolvedItems.push({
          itemId: it.itemId,
          max: fixedItemMax,
          resolved: { score: sc, verdict: VERDICT.PARTIAL, outcomeKind: OUTCOME_KIND.GRADED, source: "engine" },
          steps: []
        });
      }
    } else {
      unresolved.push({ itemId: it.itemId, reason: runItem.reason || "判定不确定" });
      maxPossibleTotal += fixedItemMax;
      resolvedItems.push({
        itemId: it.itemId,
        max: fixedItemMax,
        resolved: { score: null, verdict: VERDICT.UNCERTAIN, outcomeKind: OUTCOME_KIND.UNCERTAIN, source: "engine" },
        steps: []
      });
    }
  }

  const maxTotal = computeRubricTotal(rubric);
  const roundedActual = Math.round(actualTotal * 1000) / 1000;

  return {
    resolved: {
      total: unresolved.length ? null : roundedActual,
      maxTotal,
      scoreRange: [Math.round(minTotal * 1000) / 1000, Math.round(maxPossibleTotal * 1000) / 1000],
      items: resolvedItems
    },
    unresolved,
    status: unresolved.length ? SESSION_STATUS.NEEDS_REVIEW : SESSION_STATUS.CONFIRMED
  };
}

export function applyManual(manualOverrides, override) {
  const list = Array.isArray(manualOverrides) ? [...manualOverrides] : [];
  const idx = list.findIndex(m => m.itemId === override.itemId && (m.stepId || null) === (override.stepId || null));
  if (idx >= 0) list[idx] = { ...list[idx], ...override };
  else list.push({ ...override });
  return list;
}

export function finalize(scoredResult) {
  if (!scoredResult || !scoredResult.resolved) {
    return { ok: false, code: "INVALID_RESULT", finalScore: null, unresolved: [] };
  }
  if (scoredResult.unresolved && scoredResult.unresolved.length > 0) {
    return {
      ok: false,
      code: "UNRESOLVED_ITEMS",
      finalScore: null,
      unresolved: scoredResult.unresolved
    };
  }
  return {
    ok: true,
    code: "CONFIRMED",
    finalScore: scoredResult.resolved.total,
    maxTotal: scoredResult.resolved.maxTotal,
    status: SESSION_STATUS.CONFIRMED
  };
}
