/* Pure AI grading protocol validator (kaoyan28.grading.v1, zero DOM/IO).
 * Treats all AI responses as untrusted data:
 * - Rejects unknown itemId, duplicate itemId, invalid awardedStepIds, or any total/max score fields.
 * - Missing rubric items are automatically added to unresolved. */
import { flattenRubricItems } from "./rubric.js";
import { OUTCOME_KIND, VERDICT } from "./types.js";

const VALID_VERDICTS = new Set(Object.values(VERDICT));

const FORBIDDEN_SCORE_KEYS = new Set(["total", "max", "score", "finalScore", "awardedScore"]);

function hasForbiddenScoreField(node, depth = 0, seen = new WeakSet()) {
  if (node == null || typeof node !== "object") return false;
  if (depth > 32) return true; // Reject excessively nested untrusted AI payloads
  if (seen.has(node)) return true;
  seen.add(node);
  if (Array.isArray(node)) return node.some(x => hasForbiddenScoreField(x, depth + 1, seen));
  for (const [k, v] of Object.entries(node)) {
    if (FORBIDDEN_SCORE_KEYS.has(k) || hasForbiddenScoreField(v, depth + 1, seen)) return true;
  }
  return false;
}

export function validateAiGradingResponse(rawPayload, rubric) {
  let payload = rawPayload;
  if (typeof rawPayload === "string") {
    try {
      payload = JSON.parse(rawPayload);
    } catch (_) {
      return { ok: false, code: OUTCOME_KIND.AI_INVALID, errors: ["Invalid JSON response"], items: [], unresolved: [] };
    }
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, code: OUTCOME_KIND.AI_INVALID, errors: ["Payload must be a JSON object"], items: [], unresolved: [] };
  }
  if (payload.schema !== "kaoyan28.grading.v1") {
    return { ok: false, code: OUTCOME_KIND.AI_INVALID, errors: [`Unsupported schema: ${payload.schema}`], items: [], unresolved: [] };
  }
  if (hasForbiddenScoreField(payload)) {
    return { ok: false, code: OUTCOME_KIND.AI_INVALID, errors: ["AI response must not include score/total/max/finalScore fields"], items: [], unresolved: [] };
  }

  const rubricItems = flattenRubricItems(rubric);
  const rubricById = new Map(rubricItems.map(it => [it.itemId, it]));
  const seen = new Set();
  const errors = [];
  const normalizedItems = [];

  for (const it of Array.isArray(payload.items) ? payload.items : []) {
    if (!it || typeof it !== "object") { errors.push("Invalid item entry"); continue; }
    if ("total" in it || "max" in it || "score" in it) {
      errors.push(`AI item ${it.itemId} must not set total/max/score`);
      continue;
    }
    const def = rubricById.get(it.itemId);
    if (!def) { errors.push(`Unknown itemId: ${it.itemId}`); continue; }
    if (seen.has(it.itemId)) { errors.push(`Duplicate itemId: ${it.itemId}`); continue; }
    seen.add(it.itemId);

    if (!VALID_VERDICTS.has(it.verdict)) {
      errors.push(`Invalid verdict for ${it.itemId}: ${it.verdict}`);
      continue;
    }
    if (Array.isArray(it.awardedStepIds)) {
      const validSteps = new Set((def.steps || []).map(s => s.stepId));
      for (const sid of it.awardedStepIds) {
        if (!validSteps.has(sid)) errors.push(`Unknown stepId ${sid} in ${it.itemId}`);
      }
    }
    normalizedItems.push({
      itemId: it.itemId,
      verdict: it.verdict,
      outcomeKind: it.verdict === VERDICT.UNCERTAIN ? OUTCOME_KIND.UNCERTAIN : OUTCOME_KIND.GRADED,
      awardedStepIds: Array.isArray(it.awardedStepIds) ? it.awardedStepIds : null,
      evidence: Array.isArray(it.evidence) ? it.evidence : [],
      confidence: Number.isFinite(Number(it.confidence)) ? Number(it.confidence) : 0,
      reason: String(it.reason || "")
    });
  }

  if (errors.length) {
    return { ok: false, code: OUTCOME_KIND.AI_INVALID, errors, items: [], unresolved: rubricItems.map(i => i.itemId) };
  }

  const unresolved = new Set(Array.isArray(payload.unresolved) ? payload.unresolved.map(String) : []);
  for (const it of rubricItems) {
    if (!seen.has(it.itemId)) unresolved.add(it.itemId);
  }

  return { ok: true, code: "OK", errors: [], items: normalizedItems, unresolved: [...unresolved] };
}
