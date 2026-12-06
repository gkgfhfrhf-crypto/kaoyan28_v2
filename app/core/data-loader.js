import { RELEASE_ID } from "./version.js";

/* 28考研全周期打卡 · 按需懒加载引擎（词库 / 封存考卷 / 844讲义 / 知识库 / 绘图台 / 练习库） */
const scriptCache = new Map();

export function loadScriptOnce(src) {
  if (scriptCache.has(src)) return scriptCache.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => { scriptCache.delete(src); reject(new Error("加载失败: " + src)); };
    document.head.appendChild(s);
  });
  scriptCache.set(src, p);
  return p;
}

let vocabPending = null;
export async function ensureVocabData() {
  if (window.VOCAB_DATA && window.vocabBookUnits) {
    return { rows: window.VOCAB_DATA, units: window.vocabBookUnits, groups: window.vocabGroups };
  }
  if (!vocabPending) {
    vocabPending = fetch("./assets/data/vocabulary.json?v=" + RELEASE_ID).then(async res => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const categories = new Map(data.categories.map((c, i) => [c.id, { id: c.id, label: c.label, rank: data.categories.length - i }]));
      const rows = data.words.map(w => {
        const g = categories.get(w.category);
        return [w.word, "", w.meaning_zh, g.label, g.rank];
      });
      const byUnit = new Map(data.units.map((u, i) => [u.id, {
        id: u.id, category: u.category, number: i + 1, label: categories.get(u.category).label,
        source: u.list_no ? `List ${u.list_no}` : `原书第 ${u.source_print_page} 页`, words: []
      }]));
      for (const w of data.words) byUnit.get(w.unit_id).words.push(w);
      const units = Array.from(byUnit.values());
      for (const u of units) u.words.sort((a, b) => a.order_in_unit - b.order_in_unit);
      window.vocabBookUnits = units;
      window.vocabGroups = Array.from(categories.values());
      window.VOCAB_DATA = rows;
      return { rows, units, groups: window.vocabGroups };
    }).finally(() => { vocabPending = null; });
  }
  return vocabPending;
}

export async function ensureVaultSealed() {
  if (window.__EXAM_VAULT_SEALED__) return window.__EXAM_VAULT_SEALED__;
  await loadScriptOnce("./assets/data/exam-vault-sealed.js?v=" + RELEASE_ID);
  return window.__EXAM_VAULT_SEALED__ || {};
}

export async function ensureKnowledgeData() {
  if (window.KNOWLEDGE_DATA) return window.KNOWLEDGE_DATA;
  await loadScriptOnce("./assets/data/knowledge-data.js?v=" + RELEASE_ID);
  return window.KNOWLEDGE_DATA || {};
}

export async function ensureSignalPages() {
  if (window.SIGNAL_PDF_PAGES) return window.SIGNAL_PDF_PAGES;
  await loadScriptOnce("./assets/data/signal-pages.js?v=" + RELEASE_ID);
  return window.SIGNAL_PDF_PAGES || {};
}

export async function ensurePlotterHtml() {
  if (typeof PLOTTER_HTML === "string" && PLOTTER_HTML) return PLOTTER_HTML;
  if (typeof window.PLOTTER_HTML === "string" && window.PLOTTER_HTML) return window.PLOTTER_HTML;
  await loadScriptOnce("./assets/data/plotter-data.js?v=" + RELEASE_ID);
  return (typeof PLOTTER_HTML === "string" ? PLOTTER_HTML : window.PLOTTER_HTML) || "";
}

let practiceIndexPending;
export let practiceIndexFailed = false;

export async function loadBuiltinPracticeIndex({ retry = false } = {}) {
  if (!practiceIndexPending || (retry && practiceIndexFailed)) {
    practiceIndexFailed = false;
    practiceIndexPending = fetchPracticeIndex().catch(() => {
      practiceIndexFailed = true;
      return [];
    });
  }
  return practiceIndexPending;
}

async function fetchPracticeIndex() {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch("./assets/study/practice-index.json", {
        cache: "no-cache",
        signal: AbortSignal.timeout(5000)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const items = await res.json();
      if (!Array.isArray(items) || items.some(item => !item?.id || !item?.url)) {
        throw new Error("练习库索引格式错误");
      }
      return items;
    } catch (error) {
      if (attempt === 1) throw error;
    }
  }
}
