/* Pure entry context inheritance for grading & exam flows (zero DOM/IO). */

export function buildContext({
  paper = null,
  entry = "topbar",
  submitted = false,
  confirmedScore = false,
  closedPeriod = false,
  legacyUnlocked = false,
  overrideMaxScore = null
} = {}) {
  return {
    entry,
    paperId: paper?.paperId || null,
    sub: paper?.sub || "general",
    title: paper?.displayTitle || paper?.title || "",
    year: paper?.year || null,
    // Always preserve real paper totalScore over any inferred fallback
    totalScore: paper?.totalScore ?? overrideMaxScore ?? null,
    answerRefs: paper?.answerRefs || [],
    submitted: Boolean(submitted),
    confirmedScore: Boolean(confirmedScore),
    closedPeriod: Boolean(closedPeriod),
    legacyUnlocked: Boolean(legacyUnlocked)
  };
}
