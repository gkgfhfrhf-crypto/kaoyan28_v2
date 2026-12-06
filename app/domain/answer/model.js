/* Pure answer domain models, question/sub-question matcher, and coverage auditor (zero DOM/IO). */

export const ANSWER_KIND = Object.freeze({
  SEALED: "sealed",
  PDF: "pdf",
  PRACTICE_SOLUTION: "practice_solution",
  USER: "user",
  AI_UNVERIFIED: "ai_unverified"
});

export const ANSWER_STATUS = Object.freeze({
  READY: "ready",
  NEEDS_EXTRACT: "needs_extract",
  UNVERIFIED: "unverified",
  MISSING: "missing"
});

export function normalizeQuestionNo(raw) {
  return String(raw ?? "")
    .trim()
    .replace(/[（(]/g, "(")
    .replace(/[）)]/g, ")")
    .replace(/^[第\s]+|[题、.\s]+$/g, "")
    .toLowerCase();
}

export function matchItems(rubricItems = [], answerItems = []) {
  const byKey = new Map();
  for (const a of answerItems || []) {
    const k = normalizeQuestionNo(a.subNo ? `${a.no}(${a.subNo})` : a.no);
    if (k) byKey.set(k, a);
    if (a.itemId) byKey.set(String(a.itemId), a);
  }
  const matched = [];
  const unmatched = [];
  for (const it of rubricItems || []) {
    const k1 = it.itemId ? String(it.itemId) : "";
    const k2 = normalizeQuestionNo(it.subNo ? `${it.no}(${it.subNo})` : it.no);
    const hit = (k1 && byKey.get(k1)) || (k2 && byKey.get(k2)) || null;
    if (hit) matched.push({ itemId: it.itemId, answer: hit });
    else unmatched.push(it.itemId);
  }
  return { matched, unmatched };
}

export function auditCoverage(catalog = []) {
  const summary = {
    total: catalog.length,
    resourceExists: 0,
    structuredReady: 0,
    needsExtract: 0,
    missingOrShell: 0,
    humanVerified: 0
  };
  for (const p of catalog || []) {
    const refs = p.answerRefs || [];
    if (!refs.length) {
      summary.missingOrShell++;
      continue;
    }
    summary.resourceExists++;
    if (refs.some(r => r.status === ANSWER_STATUS.READY)) summary.structuredReady++;
    else if (refs.some(r => r.status === ANSWER_STATUS.NEEDS_EXTRACT)) summary.needsExtract++;
    if (refs.some(r => r.humanVerified === true)) summary.humanVerified++;
  }
  return summary;
}
