/* 28考研打卡 2.0 · 统一状态中心（100% 兼容原有 kaoyan28_tracker_v1 与所有学习进度） */
import { todayIso } from "./utils.js";

export const STORAGE_KEY = "kaoyan28_tracker_v1";
export const SYNC_CFG_KEY = "kaoyan28_sync_cfg_v1";
export const THEME_KEY = "kaoyan28_theme_v2";
export const VOCAB_SRS_KEY = "kaoyan28_v95_vocab_srs";
export const VOCAB_MARKS_KEY = "kaoyan28_v95_meaning_marks";
export const TREE_MASTERY_KEY = "kaoyan28_v95_tree_mastery";
export const RESCHED_KEY = "kaoyan28_v152_rescheduled";
export const UNSEALED_KEY = "kaoyan28_v152_unsealed";
export const RETEST_GATE_KEY = "kaoyan28_retest_gate_v94";
export const RETEST_STATE_KEY = "kaoyan28_retest_v68";

const DEFAULT_TARGETS = { math: 125, signal: 130, english: 75, politics: 75 };

export const SCHEDULE_DAYS = Array.isArray(window.SCHEDULE_DATA) ? window.SCHEDULE_DATA : [];
export const SCHEDULE_MAP = Object.create(null);
for (const d of SCHEDULE_DAYS) SCHEDULE_MAP[d.date] = d;

// 每日四单元 6026 词库排期（与 1.x 完全一致，自 2026-12-02 起 40 天一轮 160 单元）
const VOCAB_FIRST_DAY = Date.UTC(2026, 11, 2);
export function getDailyVocabPlan(date) {
  const day = (Date.parse(date + "T00:00:00Z") - VOCAB_FIRST_DAY) / 86400000;
  if (!Number.isInteger(day) || day < 0) return null;
  const start = (day % 40) * 4;
  return { start, end: start + 4, dayNo: (day % 40) + 1, round: Math.floor(day / 40) + 1, pdfUrl: `./vocab-pdf-v7/day-${(day % 40) + 1}.pdf?v=217` };
}

export function lsGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

export function lsSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch (_) {
    return false;
  }
}

function clampInitialDate() {
  const t = todayIso();
  if (SCHEDULE_MAP[t]) return t;
  return SCHEDULE_DAYS[0]?.date || "2026-11-23";
}

function loadState() {
  const raw = lsGet(STORAGE_KEY, {});
  const s = raw && typeof raw === "object" ? raw : {};
  return {
    selectedDate: SCHEDULE_MAP[s.selectedDate] ? s.selectedDate : clampInitialDate(),
    checkins: s.checkins && typeof s.checkins === "object" ? s.checkins : {},
    exams: s.exams && typeof s.exams === "object" ? s.exams : {},
    scores: s.scores && typeof s.scores === "object" ? s.scores : {},
    scoreTargets: Object.assign({}, DEFAULT_TARGETS, s.scoreTargets || {}),
    customTasks: s.customTasks && typeof s.customTasks === "object" ? s.customTasks : {},
    skippedTasks: s.skippedTasks && typeof s.skippedTasks === "object" ? s.skippedTasks : {},
    swappedTasks: s.swappedTasks && typeof s.swappedTasks === "object" ? s.swappedTasks : {},
    restDays: s.restDays && typeof s.restDays === "object" ? s.restDays : {},
    quickNotes: s.quickNotes && typeof s.quickNotes === "object" ? s.quickNotes : {},
    updatedAt: s.updatedAt || new Date().toISOString()
  };
}

export const store = {
  state: loadState(),
  listeners: new Set(),
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { for (const fn of this.listeners) try { fn(this.state); } catch (_) {} },
  save(silentSync = false) {
    this.state.updatedAt = new Date().toISOString();
    lsSet(STORAGE_KEY, this.state);
    this.emit();
    if (!silentSync) window.dispatchEvent(new CustomEvent("kaoyan28:state-saved"));
  },
  setDate(iso) {
    if (!SCHEDULE_MAP[iso]) return;
    this.state.selectedDate = iso;
    this.save(true);
  },
  toggleTask(date, taskId, done) {
    const day = (this.state.checkins[date] ||= {});
    const prev = day[taskId] || {};
    day[taskId] = Object.assign({}, prev, { done: Boolean(done), updatedAt: new Date().toISOString() });
    this.save();
  },
  setTaskNote(date, taskId, note) {
    const day = (this.state.checkins[date] ||= {});
    const prev = day[taskId] || {};
    day[taskId] = Object.assign({}, prev, { note: String(note || "") });
    this.save();
  }
};

// 获取某天的有效任务列表（合并原排期 + 临时换任务 + 顺延任务 - 已跳过任务）
export function getEffectiveTasks(date) {
  const baseDay = SCHEDULE_MAP[date];
  const baseTasks = baseDay ? baseDay.tasks : [];
  const skipped = new Set(store.state.skippedTasks[date] || []);
  const swaps = store.state.swappedTasks[date] || {};
  const custom = store.state.customTasks[date] || [];
  const plan = getDailyVocabPlan(date);

  const list = [];
  for (const t of baseTasks) {
    if (skipped.has(t.id)) continue;
    if (swaps[t.id]) {
      list.push(Object.assign({}, t, swaps[t.id], { _swappedFrom: t.title, _origTask: t }));
      continue;
    }
    const copy = Object.assign({}, t);
    if (plan && copy.id === "english" && !copy.is_exam) {
      const range = `词汇单元 ${plan.start + 1}–${plan.end}`;
      copy.title = String(copy.title || "").replace(/(?:5500|6026)核心词(?:List\s*\d+)?|(?:5500|6026)词一轮/g, range);
      copy.detail = String(copy.detail || "").replace(/(?:5500|6026)核心词(?:List\s*\d+)?|背诵50核心词/g, range);
    }
    list.push(copy);
  }
  for (const ct of custom) list.push(Object.assign({ _isCustom: true }, ct));
  return list;
}

export function computeOverviewStats() {
  let partialDays = 0;
  const subDays = { math: 0, signal: 0, english: 0, politics: 0 };
  const subTotal = { math: 0, signal: 0, english: 0, politics: 0 };
  for (const d of SCHEDULE_DAYS) {
    const ck = store.state.checkins[d.date] || {};
    let anyDone = false;
    for (const t of d.tasks) {
      if (subTotal[t.id] != null) subTotal[t.id]++;
      if (ck[t.id]?.done) {
        anyDone = true;
        if (subDays[t.id] != null) subDays[t.id]++;
      }
    }
    if (ck.vocab6026?.done) anyDone = true;
    if (anyDone) partialDays++;
  }
  return { partialDays, totalDays: SCHEDULE_DAYS.length, subDays, subTotal };
}

/* ==================== 统一 IndexedDB：自由练习库 + PDF手写批注 + 阅读页码 ==================== */
const V2_DB = "kaoyan28_v2_vault";
function openV2Db() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(V2_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("practice_files")) db.createObjectStore("practice_files", { keyPath: "id" });
      if (!db.objectStoreNames.contains("pdf_notes")) db.createObjectStore("pdf_notes", { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbGetAll(storeName) {
  try {
    const db = await openV2Db();
    return await new Promise(res => {
      const r = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
      r.onsuccess = () => { db.close(); res(r.result || []); };
      r.onerror = () => { db.close(); res([]); };
    });
  } catch (_) { return []; }
}

export async function idbGet(storeName, key) {
  try {
    const db = await openV2Db();
    return await new Promise(res => {
      const r = db.transaction(storeName, "readonly").objectStore(storeName).get(key);
      r.onsuccess = () => { db.close(); res(r.result || null); };
      r.onerror = () => { db.close(); res(null); };
    });
  } catch (_) { return null; }
}

export async function idbPut(storeName, val) {
  const db = await openV2Db();
  return new Promise((res, rej) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(val);
    tx.oncomplete = () => { db.close(); res(true); };
    tx.onerror = () => { db.close(); rej(tx.error); };
  });
}

export async function idbDelete(storeName, key) {
  const db = await openV2Db();
  return new Promise((res, rej) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => { db.close(); res(true); };
    tx.onerror = () => { db.close(); rej(tx.error); };
  });
}
