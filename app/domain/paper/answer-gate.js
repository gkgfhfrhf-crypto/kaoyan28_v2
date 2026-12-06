/* Pure answer-gate state machine (zero DOM/IO).
 * Mandatory Correction V-1..V-4:
 * - aiReport, unconfirmed reports, or partial grading NEVER unlock full paper answers.
 * - Legacy unlocked records (legacyUnlocked: true) remain unlocked.
 * - Formal submission does NOT force photo upload (supports offline manual score confirmation). */

export const GATE_REASON = Object.freeze({
  NOT_SUBMITTED: "not_submitted",
  NOT_CONFIRMED: "not_confirmed",
  CLOSED_PERIOD: "closed_period",
  LEGACY_UNLOCKED: "legacy_unlocked",
  PARTIAL_ONLY: "partial_only"
});

export function gateStatus(ctx = {}) {
  const closed = Boolean(ctx?.closedPeriod);
  if (closed) {
    return {
      unlocked: false,
      reasons: [GATE_REASON.CLOSED_PERIOD],
      submitted: Boolean(ctx?.submitted),
      graded: Boolean(ctx?.confirmedScore),
      closed: true
    };
  }

  const legacyUnlocked = Boolean(ctx?.legacyUnlocked);
  if (legacyUnlocked) {
    return {
      unlocked: true,
      reasons: [GATE_REASON.LEGACY_UNLOCKED],
      submitted: true,
      graded: true,
      closed: false
    };
  }

  const submitted = Boolean(ctx?.submitted);
  // Explicitly ignore ctx.aiReport: ONLY confirmedScore counts!
  const confirmedScore = Boolean(ctx?.confirmedScore);
  const partialOnly = Boolean(ctx?.partialOnly);

  const reasons = [];
  if (!submitted) reasons.push(GATE_REASON.NOT_SUBMITTED);
  if (!confirmedScore) reasons.push(GATE_REASON.NOT_CONFIRMED);
  if (partialOnly) reasons.push(GATE_REASON.PARTIAL_ONLY);

  return {
    unlocked: reasons.length === 0,
    reasons,
    submitted,
    graded: confirmedScore,
    closed: false
  };
}

export function assertCanView(ctx = {}) {
  const st = gateStatus(ctx);
  if (st.unlocked) return { ok: true, code: "UNLOCKED", status: st };
  return { ok: false, code: st.reasons[0] || GATE_REASON.NOT_CONFIRMED, status: st };
}
