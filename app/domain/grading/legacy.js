/* Pure read-only legacy adapter for historical auto-grade & exam records (zero DOM/IO). */
import { OUTCOME_KIND, SESSION_STATUS } from "./types.js";

export function fromLegacyRecord(rec) {
  if (!rec || typeof rec !== "object") return null;
  const hasScore = rec.score !== "" && rec.score != null && Number.isFinite(Number(rec.score));
  return Object.freeze({
    legacy: true,
    paperId: String(rec.refId || rec.examKey || rec.id || ""),
    title: String(rec.title || "历史阅卷记录"),
    sub: String(rec.subject || rec.sub || "general"),
    score: hasScore ? Number(rec.score) : null,
    maxScore: Number.isFinite(Number(rec.maxScore)) ? Number(rec.maxScore) : 100,
    report: String(rec.report || rec.aiReport || ""),
    status: hasScore ? SESSION_STATUS.CONFIRMED : SESSION_STATUS.NEEDS_REVIEW,
    outcomeKind: hasScore ? (Number(rec.score) === 0 ? OUTCOME_KIND.ZERO_REAL : OUTCOME_KIND.GRADED) : OUTCOME_KIND.UNCERTAIN,
    createdAt: rec.at || rec.updatedAt || null
  });
}
