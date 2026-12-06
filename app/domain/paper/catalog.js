/* Pure paper catalog normalizer (zero DOM/IO).
 * Dual-reads paperType (meta) & paper_type (ext); preserves original fields; adds canonicalType & displayTitle. */

export const CANONICAL_TYPE = Object.freeze({
  REAL_EXAM: "real_exam",
  MOCK: "mock",
  CHAPTER: "chapter",
  TRAINING_PLAN: "training_plan",
  USER_CUSTOM: "user_custom",
  UNCLASSIFIED: "unclassified"
});

export function normalize844DisplayTitle(originalTitle, rawPaperType) {
  const t = String(originalTitle || "").trim();
  if (rawPaperType === "real_shell") {
    if (/同源名校/.test(t)) return t.replace(/同源名校真题/g, "844拓展训练计划");
    return t.replace(/西大\s*844\s*\/\s*891\s*历年真题/g, "844综合训练计划")
            .replace(/844\s*\/\s*891/g, "844");
  }
  return t
    .replace(/西大\s*844\s*\/\s*891/g, "844")
    .replace(/西大\s*844\s*原创模拟/g, "844原创模拟卷")
    .replace(/西大\s*844\s*模拟试卷/g, "844模拟卷")
    .replace(/844\s*章节测试/g, "844章节专项卷");
}

function mapCanonicalType(rawType, source) {
  if (rawType === "real_pdf" || rawType === "real_full") return CANONICAL_TYPE.REAL_EXAM;
  if (rawType === "mock" || source === "practice_swu844") return CANONICAL_TYPE.MOCK;
  if (rawType === "chapter") return CANONICAL_TYPE.CHAPTER;
  if (rawType === "real_shell") return CANONICAL_TYPE.TRAINING_PLAN;
  if (rawType === "user_custom") return CANONICAL_TYPE.USER_CUSTOM;
  return CANONICAL_TYPE.UNCLASSIFIED;
}

function buildAnswerRefs(paperId, rawType, entry, isPractice = false) {
  const refs = [];
  if (!isPractice && (rawType === "mock" || rawType === "chapter" || rawType === "real_full")) {
    refs.push({ kind: "sealed", key: paperId, version: "v1", status: "ready" });
  }
  if ((rawType === "real_pdf" || rawType === "real_full") && entry.sub === "math" && entry.examYear) {
    refs.push({
      kind: "pdf",
      url: `./assets/study/real-exams/sol-${entry.examYear}.pdf`,
      year: Number(entry.examYear),
      version: "v1",
      status: "needs_extract"
    });
  }
  if (entry.answerUrl) {
    refs.push({
      kind: "practice_solution",
      url: entry.answerUrl,
      version: "v1",
      status: "needs_extract"
    });
  }
  return refs;
}

export function buildCatalog({ vaultMeta = {}, extExams = [], practiceItems = [] } = {}) {
  const extByKey = new Map();
  for (const ex of extExams || []) {
    const key = ex?.task?.vault_orig_key || ex?.key || (ex?.date && ex?.task?.id ? `${ex.date}__${ex.task.id}` : null);
    if (key) extByKey.set(key, ex);
  }

  const out = [];
  for (const [key, meta] of Object.entries(vaultMeta || {})) {
    const ext = extByKey.get(key);
    const metaPaperType = meta.paperType ?? null;
    const extPaperType = ext?.task?.paper_type ?? null;
    const rawType = metaPaperType || extPaperType || "unclassified";
    const sub = meta.sub || "general";
    const isExt = String(key).startsWith("ext-");
    const originalTitle = meta.title || ext?.task?.title || key;
    const displayTitle = sub === "signal" ? normalize844DisplayTitle(originalTitle, rawType) : originalTitle;
    const totalScore = Number.isFinite(Number(meta.totalScore)) && Number(meta.totalScore) > 0
      ? Number(meta.totalScore)
      : (Number.isFinite(Number(ext?.task?.totalScore)) && Number(ext?.task?.totalScore) > 0 ? Number(ext.task.totalScore) : null);

    out.push({
      paperId: key,
      legacyKey: key,
      sub,
      originalPaperType: rawType,
      paperType: metaPaperType,
      paper_type: extPaperType,
      canonicalType: mapCanonicalType(rawType, isExt ? "ext" : "standard"),
      originalTitle,
      displayTitle,
      title: displayTitle,
      year: meta.examYear ? Number(meta.examYear) : null,
      totalScore,
      durationMin: Number(meta.durationMin || 180),
      source: isExt ? "ext" : "standard",
      hasPaperFace: rawType !== "real_shell",
      answerRefs: buildAnswerRefs(key, rawType, meta),
      schedule: meta.date ? { date: meta.date, timeRange: meta.timeRange || "08:30-11:30", vaultOrigKey: key } : null
    });
  }

  for (const it of practiceItems || []) {
    if (!it?.id) continue;
    const sub = it.subject || "general";
    const rawType = it.category === "paper" ? "mock" : (it.category || "unclassified");
    const originalTitle = it.title || it.name || it.id;
    const displayTitle = sub === "signal" ? normalize844DisplayTitle(originalTitle, rawType) : originalTitle;
    const totalScore = Number.isFinite(Number(it.totalScore)) && Number(it.totalScore) > 0 ? Number(it.totalScore) : null;

    out.push({
      paperId: it.id,
      legacyKey: it.id,
      sub,
      originalPaperType: rawType,
      paperType: rawType,
      canonicalType: mapCanonicalType(rawType, it.collection === "swu844" ? "practice_swu844" : "practice"),
      originalTitle,
      displayTitle,
      title: displayTitle,
      year: null,
      totalScore,
      durationMin: 180,
      source: "practice",
      hasPaperFace: true,
      url: it.url || null,
      answerUrl: it.answerUrl || null,
      answerRefs: buildAnswerRefs(it.id, rawType, it, true),
      schedule: null
    });
  }

  return out;
}

export function listCatalog(catalog, filter = {}) {
  return (catalog || []).filter(p => {
    if (filter.sub && filter.sub !== "all" && p.sub !== filter.sub) return false;
    if (filter.canonicalType && p.canonicalType !== filter.canonicalType) return false;
    if (filter.source && p.source !== filter.source) return false;
    if (filter.hasPaperFace != null && p.hasPaperFace !== Boolean(filter.hasPaperFace)) return false;
    return true;
  });
}

export function getPaper(catalog, paperId) {
  return (catalog || []).find(p => p.paperId === paperId || p.legacyKey === paperId) || null;
}

export function resolvePaper(catalog, paperId, override = {}) {
  const base = getPaper(catalog, paperId);
  if (!base) return null;
  // Never overwrite real totalScore with a guessed subject default
  return {
    ...base,
    ...override,
    totalScore: base.totalScore ?? override.totalScore ?? null
  };
}
