/* Pure domain score model: 6 typed score records + legacy compatibility mappers (zero DOM/IO). */

export const SCORE_TYPE = Object.freeze({
  FORMAL_EXAM: "formal_exam",
  PRACTICE: "practice",
  UNCONFIRMED: "unconfirmed",
  PARTIAL: "partial",
  TEST: "test",
  HISTORY: "history"
});

const VALID_TYPES = new Set(Object.values(SCORE_TYPE));

export function createScoreRecord({
  scoreId,
  type = SCORE_TYPE.PRACTICE,
  paperId = null,
  attemptId = null,
  sessionId = null,
  examKey = null,
  sub = "general",
  title = "",
  score = 0,
  maxScore = 100,
  confirmed = false,
  legacy = false,
  legacyUnlocked = false,
  legacyKey = null,
  date = null,
  revision = 1,
  updatedAt = new Date().toISOString()
}) {
  if (!scoreId) throw new Error("scoreId is required");
  if (!VALID_TYPES.has(type)) throw new Error(`Invalid score type: ${type}`);
  const numScore = Number(score);
  const numMax = Number(maxScore);
  if (!Number.isFinite(numMax) || numMax <= 0) throw new Error("maxScore must be positive");
  if (!Number.isFinite(numScore) || numScore < 0 || numScore > numMax) {
    throw new Error(`score (${score}) must be within [0, ${numMax}]`);
  }
  return {
    scoreId: String(scoreId),
    type,
    paperId: paperId ? String(paperId) : null,
    attemptId: attemptId ? String(attemptId) : null,
    sessionId: sessionId ? String(sessionId) : null,
    examKey: examKey ? String(examKey) : null,
    sub: String(sub),
    title: String(title),
    score: numScore,
    maxScore: numMax,
    confirmed: Boolean(confirmed),
    legacy: Boolean(legacy),
    legacyUnlocked: Boolean(legacyUnlocked),
    legacyKey: legacyKey ? String(legacyKey) : null,
    date: date ? String(date) : null,
    revision: Number(revision) || 1,
    updatedAt
  };
}

export function toFormalRecord(rec, opts = {}) {
  if (!rec || typeof rec !== "object") throw new Error("Score record is required");
  if (!opts || opts.confirmed !== true) throw new Error("Explicit confirmed: true is required to promote to formal_exam");
  if (!opts.examKey) throw new Error("examKey is required to promote to formal_exam");
  return createScoreRecord({
    ...rec,
    type: SCORE_TYPE.FORMAL_EXAM,
    examKey: String(opts.examKey),
    confirmed: true,
    revision: (Number(rec.revision) || 1) + 1,
    updatedAt: opts.updatedAt || new Date().toISOString()
  });
}

export function fromLegacyExamEntry(recordDate, sub, entry) {
  if (!entry || typeof entry !== "object") return null;
  const hasScore = entry.score !== "" && entry.score != null && Number.isFinite(Number(entry.score));
  const examKey = entry.examKey || (String(recordDate).startsWith("exam::") ? String(recordDate).slice(6) : `${recordDate}__${sub}`);
  const maxScore = Number.isFinite(Number(entry.maxScore)) && Number(entry.maxScore) > 0 ? Number(entry.maxScore) : (sub === "math" || sub === "signal" ? 150 : 100);
  const legacyUnlocked = Boolean(entry.hasSheet && (hasScore || entry.corrected || entry.aiReport));
  if (!hasScore) return null;
  return createScoreRecord({
    scoreId: `legacy_exam::${recordDate}::${sub}`,
    type: SCORE_TYPE.FORMAL_EXAM,
    paperId: examKey,
    examKey,
    sub,
    title: entry.title || examKey,
    score: Math.min(Number(entry.score), maxScore),
    maxScore,
    confirmed: true,
    legacy: true,
    legacyUnlocked,
    legacyKey: `${recordDate}::${sub}`,
    date: entry.examDate || (String(recordDate).startsWith("exam::") ? examKey.split("__")[0] : recordDate),
    revision: 1,
    updatedAt: entry.updatedAt ? new Date(entry.updatedAt).toISOString() : new Date().toISOString()
  });
}

export function fromLegacyScoreEntry(key, entry) {
  if (!entry || typeof entry !== "object") return null;
  const score = Number(entry.score);
  const maxScore = Number.isFinite(Number(entry.maxScore)) && Number(entry.maxScore) > 0 ? Number(entry.maxScore) : 100;
  if (!Number.isFinite(score) || score < 0) return null;
  return createScoreRecord({
    scoreId: `legacy_score::${key}`,
    type: SCORE_TYPE.PRACTICE,
    sub: entry.subject || entry.sub || "general",
    title: entry.title || String(key),
    score: Math.min(score, maxScore),
    maxScore,
    confirmed: true,
    legacy: true,
    legacyKey: String(key),
    date: entry.date || null,
    revision: 1,
    updatedAt: entry.updatedAt ? new Date(entry.updatedAt).toISOString() : new Date().toISOString()
  });
}
