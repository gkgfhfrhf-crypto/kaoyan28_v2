/* Pure domain enums, constants, and factories for grading core (zero DOM/IO). */

export const VERDICT = Object.freeze({
  MET: "met",
  PARTIAL: "partial",
  NOT_MET: "not_met",
  UNCERTAIN: "uncertain"
});

export const OUTCOME_KIND = Object.freeze({
  GRADED: "graded",
  ZERO_REAL: "zero_real",
  UNANSWERED: "unanswered",
  OCR_FAILED: "ocr_failed",
  NETWORK_FAILED: "network_failed",
  PARSE_FAILED: "parse_failed",
  AI_INVALID: "ai_invalid",
  UNCERTAIN: "uncertain"
});

export const SESSION_STATUS = Object.freeze({
  DRAFT: "draft",
  OCR_DONE: "ocr_done",
  GRADING: "grading",
  NEEDS_REVIEW: "needs_review",
  CONFIRMED: "confirmed",
  ARCHIVED: "archived"
});

export const RUN_STATUS = Object.freeze({
  QUEUED: "queued",
  RUNNING: "running",
  DONE: "done",
  FAILED: "failed",
  CANCELLED: "cancelled"
});

export const GRADING_MODE = Object.freeze({
  FAST: "fast",
  STANDARD: "standard",
  FINE: "fine",
  MANUAL: "manual"
});

export const ITEM_TYPE = Object.freeze({
  OBJECTIVE: "objective",
  NUMERIC: "numeric",
  MATH: "math",
  TEXT: "text",
  STEP: "step"
});

export const FAILURE_OUTCOMES = new Set([
  OUTCOME_KIND.OCR_FAILED,
  OUTCOME_KIND.NETWORK_FAILED,
  OUTCOME_KIND.PARSE_FAILED,
  OUTCOME_KIND.AI_INVALID,
  OUTCOME_KIND.UNCERTAIN
]);

export function createSession({
  sessionId,
  attemptId,
  paperId,
  entry = "manual",
  rubricVersion = "r1",
  mode = GRADING_MODE.STANDARD,
  createdAt = new Date().toISOString()
}) {
  return {
    sessionId,
    attemptId,
    paperId,
    entry,
    mode,
    rubricVersion,
    activeRunId: null,
    runIds: [],
    manual: [],
    status: SESSION_STATUS.DRAFT,
    revision: 1,
    createdAt,
    updatedAt: createdAt
  };
}

export function createRun({
  runId,
  sessionId,
  type = "engine",
  rubricVersion = "r1",
  modelId = null,
  promptVersion = null,
  items = [],
  status = RUN_STATUS.QUEUED,
  error = null
}) {
  return {
    runId,
    sessionId,
    type,
    rubricVersion,
    modelId,
    promptVersion,
    status,
    items,
    error
  };
}

export function createRunItem({
  itemId,
  verdict = VERDICT.UNCERTAIN,
  outcomeKind = OUTCOME_KIND.GRADED,
  stepVerdicts = null,
  awardedStepIds = null,
  partialRuleId = null,
  evidence = [],
  confidence = 1,
  reason = "",
  rootCause = null
}) {
  return {
    itemId,
    verdict,
    outcomeKind,
    stepVerdicts,
    awardedStepIds,
    partialRuleId,
    evidence,
    confidence,
    reason,
    rootCause
  };
}

export function createManualOverride({
  itemId,
  stepId = null,
  verdict = null,
  score = null,
  pending = false,
  reason = "",
  updatedAt = new Date().toISOString()
}) {
  return { itemId, stepId, verdict, score, pending, reason, updatedAt };
}
