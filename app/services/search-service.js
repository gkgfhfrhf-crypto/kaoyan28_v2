/* Unified search service with strict answer-gate filtering (never leaks locked answer content). */
import { assertCanView } from "../domain/paper/answer-gate.js";

export function createSearchService({ catalog = [], getGateCtx = null } = {}) {
  return {
    search(query = "", { includeAnswers = false } = {}) {
      const q = String(query || "").trim().toLowerCase();
      if (!q) return [];
      const hits = [];
      for (const p of catalog || []) {
        const hay = `${p.displayTitle || p.title || ""} ${p.paperId || ""} ${p.sub || ""}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            type: "paper",
            paperId: p.paperId,
            title: p.displayTitle || p.title,
            sub: p.sub,
            canonicalType: p.canonicalType
          });
        }
        if (includeAnswers && Array.isArray(p.answerPreview)) {
          const ctx = typeof getGateCtx === "function" ? getGateCtx(p.paperId) : null;
          if (!assertCanView(ctx || {}).ok) continue; // Strictly filter out locked answers!
          for (const ans of p.answerPreview) {
            if (String(ans).toLowerCase().includes(q)) {
              hits.push({ type: "answer", paperId: p.paperId, title: p.displayTitle || p.title, snippet: String(ans).slice(0, 80) });
            }
          }
        }
      }
      return hits;
    }
  };
}
