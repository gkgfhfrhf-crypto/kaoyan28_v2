/* Pure score aggregation & statistics (excludes unconfirmed/test/history by default; zero DOM/IO). */
import { SCORE_TYPE } from "./model.js";

const DEFAULT_STAT_TYPES = new Set([SCORE_TYPE.FORMAL_EXAM, SCORE_TYPE.PRACTICE]);

export function filterStatRecords(records, { types = null, sub = null, confirmedOnly = true } = {}) {
  const allowed = types ? new Set(types) : DEFAULT_STAT_TYPES;
  return (records || []).filter(r => {
    if (!r) return false;
    if (confirmedOnly && !r.confirmed) return false;
    if (!allowed.has(r.type)) return false;
    if (sub && sub !== "all" && r.sub !== sub) return false;
    return true;
  });
}

export function summary(records, opts = {}) {
  const list = filterStatRecords(records, opts);
  if (!list.length) {
    return { count: 0, avgScore: null, avgPct: null, bestPct: null };
  }
  const totalScore = list.reduce((s, r) => s + r.score, 0);
  const pcts = list.map(r => (r.maxScore > 0 ? (r.score / r.maxScore) * 100 : 0));
  const avgPct = pcts.reduce((s, p) => s + p, 0) / pcts.length;
  return {
    count: list.length,
    avgScore: Math.round((totalScore / list.length) * 100) / 100,
    avgPct: Math.round(avgPct * 100) / 100,
    bestPct: Math.round(Math.max(...pcts) * 100) / 100
  };
}

export function series(records, opts = {}) {
  return filterStatRecords(records, opts)
    .slice()
    .sort((a, b) => String(a.date || a.updatedAt).localeCompare(String(b.date || b.updatedAt)))
    .map(r => ({
      scoreId: r.scoreId,
      date: r.date,
      sub: r.sub,
      title: r.title,
      score: r.score,
      maxScore: r.maxScore,
      pct: Math.round((r.score / r.maxScore) * 10000) / 100
    }));
}
