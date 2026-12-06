/* Pure rootCause attribution & optional rubric-authorized error carry-over (zero DOM/IO).
 * Mandatory Correction I-4:
 * - rootCause is primarily for error attribution & explanation.
 * - NEVER alters fixed rubric step/item max scores.
 * - NEVER defaults dependent steps to 0.
 * - ONLY applies error carry-over when the rubric step explicitly sets allowErrorCarry: true. */
import { VERDICT } from "./types.js";

export function applyRootCause(stepEvaluations, rubricItem, rootCause = null) {
  const stepsById = new Map((rubricItem?.steps || []).map(s => [s.stepId, s]));
  const ownerStepId = rootCause?.ownerStepId || null;

  return (stepEvaluations || []).map(ev => {
    const def = stepsById.get(ev.stepId);
    const fixedMax = def ? def.max : ev.max;
    const result = {
      ...ev,
      max: fixedMax,
      attribution: null
    };

    if (!rootCause || !def) return result;

    if (ownerStepId && ev.stepId === ownerStepId) {
      result.attribution = {
        role: "owner",
        reason: rootCause.reason || "错误根源步骤"
      };
      return result;
    }

    const isAffected = Array.isArray(rootCause.affectedStepIds)
      ? rootCause.affectedStepIds.includes(ev.stepId)
      : (def.dependsOn || []).includes(ownerStepId);

    if (!isAffected) return result;

    // Only apply carry-over credit when rubric explicitly permits allowErrorCarry
    // AND the student's method on this step is valid (carriedMethodCorrect === true)
    if (def.allowErrorCarry && ev.carriedMethodCorrect && ev.verdict === VERDICT.NOT_MET) {
      const cap = def.carryCap == null ? fixedMax : Math.min(def.carryCap, fixedMax);
      result.verdict = cap >= fixedMax ? VERDICT.MET : VERDICT.PARTIAL;
      result.carryScore = Math.max(0, Math.min(cap, fixedMax));
      result.attribution = {
        role: "carried",
        ownerStepId,
        carryCap: cap,
        reason: rootCause.reason || "依据评分细则实施错误延续给分"
      };
    } else {
      result.attribution = {
        role: "downstream",
        ownerStepId,
        reason: rootCause.reason || "受前置步骤影响（按细则原判定计分，不自动清零）"
      };
    }
    return result;
  });
}
