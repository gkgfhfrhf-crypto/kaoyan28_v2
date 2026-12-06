import { withoutCetSchedule } from "./cet.js";
/* 28考研全周期打卡 · 统一状态中心（内置计划 / AI重排覆盖 / 双向改期联动 / 本地持久化） */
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
export const EXAM_DAY2_KEY = "kaoyan28_exam_day2_v200";
export const PLAN_OVERRIDE_KEY = "kaoyan28_plan_override_v1";

const DEFAULT_TARGETS = { math: 125, signal: 130, english: 75, politics: 75 };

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

export const SCHEDULE_DAYS = [];
export const SCHEDULE_MAP = Object.create(null);

function isPlanDate(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function validatePlan(days) {
  if (!Array.isArray(days) || !days.length) throw new Error("计划需要至少一个日期");
  const dates = new Set();
  for (const [index, day] of days.entries()) {
    if (!isPlanDate(day?.date) || !Array.isArray(day.tasks)) {
      throw new Error(`第 ${index + 1} 天的日期或任务列表无效`);
    }
    if (dates.has(day.date)) throw new Error(`日期重复：${day.date}`);
    dates.add(day.date);
    if (day.tasks.some(task => !task || typeof task.id !== "string" || !task.id.trim() ||
        typeof task.title !== "string" || !task.title.trim())) {
      throw new Error(`${day.date} 存在缺少编号或标题的任务`);
    }
    if (new Set(day.tasks.map(task => task.id)).size !== day.tasks.length) {
      throw new Error(`${day.date} 存在重复任务编号`);
    }
  }
  return [...days].sort((a, b) => a.date.localeCompare(b.date));
}

export function rebuildScheduleIndex() {
  const override = lsGet(PLAN_OVERRIDE_KEY, null);
  let src = Array.isArray(window.SCHEDULE_DATA) ? window.SCHEDULE_DATA : [];
  if (Array.isArray(override) && override.length) {
    try { src = validatePlan(override); } catch { /* Keep the imported data available for correction. */ }
  }
  SCHEDULE_DAYS.length = 0;
  for (const k of Object.keys(SCHEDULE_MAP)) delete SCHEDULE_MAP[k];
  for (const d of src) {
    if (!d || !d.date) continue;
    const day = withoutCetSchedule(d);
    SCHEDULE_DAYS.push(day);
    SCHEDULE_MAP[d.date] = day;
  }
}
rebuildScheduleIndex();

export function hasCustomPlanOverride() {
  const ov = lsGet(PLAN_OVERRIDE_KEY, null);
  return Array.isArray(ov) && ov.length > 0;
}

export function applyPlanOverride(days) {
  lsSet(PLAN_OVERRIDE_KEY, validatePlan(days));
  rebuildScheduleIndex();
  store.reconcileSelectedDate();
}

export function resetPlanOverride() {
  try { localStorage.removeItem(PLAN_OVERRIDE_KEY); } catch (_) {}
  rebuildScheduleIndex();
  store.reconcileSelectedDate();
}

// 每日四单元 6026 词库排期（自 2026-12-02 起 40 天一轮 160 单元循环）
const VOCAB_FIRST_DAY = Date.UTC(2026, 11, 2);
export function getDailyVocabPlan(date) {
  const day = (Date.parse(date + "T00:00:00Z") - VOCAB_FIRST_DAY) / 86400000;
  if (!Number.isInteger(day) || day < 0) return null;
  const start = (day % 40) * 4;
  return {
    start,
    end: start + 4,
    dayNo: (day % 40) + 1,
    round: Math.floor(day / 40) + 1,
    pdfUrl: `./assets/study/vocabulary/day-${(day % 40) + 1}.pdf`
  };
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
    ...s,
    selectedDate: SCHEDULE_MAP[s.selectedDate] ? s.selectedDate : clampInitialDate(),
    checkins: s.checkins && typeof s.checkins === "object" ? s.checkins : {},
    exams: s.exams && typeof s.exams === "object" ? s.exams : {},
    scores: s.scores && typeof s.scores === "object" ? s.scores : {},
    scoreTargets: Object.assign({}, DEFAULT_TARGETS, s.scoreTargets || {}),
    customTasks: s.customTasks && typeof s.customTasks === "object" ? s.customTasks : {},
    skippedTasks: s.skippedTasks && typeof s.skippedTasks === "object" ? s.skippedTasks : {},
    swappedTasks: s.swappedTasks && typeof s.swappedTasks === "object" ? s.swappedTasks : {},
    quickNotes: s.quickNotes && typeof s.quickNotes === "object" ? s.quickNotes : {},
    updatedAt: s.updatedAt || new Date().toISOString()
  };
}

export const store = {
  state: loadState(),
  listeners: new Set(),
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { for (const fn of this.listeners) try { fn(this.state); } catch (_) {} },
  reloadFromStorage() {
    rebuildScheduleIndex();
    this.state = loadState();
    this.emit();
  },
  reconcileSelectedDate() {
    if (!SCHEDULE_MAP[this.state.selectedDate]) this.setDate(clampInitialDate());
    else this.emit();
  },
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

// 获取某天的有效任务列表（合并原排期 + 考卷改期实时同步 + 临时换任务 + 顺延任务 - 已跳过任务）
export function getEffectiveTasks(date) {
  const baseDay = SCHEDULE_MAP[date];
  const baseTasks = baseDay ? baseDay.tasks : [];
  const skipped = new Set(store.state.skippedTasks[date] || []);
  const swaps = store.state.swappedTasks[date] || {};
  const custom = store.state.customTasks[date] || [];
  const reschedMap = lsGet(RESCHED_KEY, {});
  const plan = getDailyVocabPlan(date);

  const list = [];
  for (const t of baseTasks) {
    if (skipped.has(t.id)) continue;
    if (t.is_exam) {
      const origKey = t.vault_orig_key || `${date}__${t.id}`;
      const rs = reschedMap[origKey];
      if (rs && rs.date && rs.date !== date) continue;
      if (rs && rs.date === date && rs.timeRange) {
        list.push(Object.assign({}, t, { time_range: rs.timeRange, _rescheduled: true }));
        continue;
      }
    }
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
  // 将改期到当前日期的考卷实时并入当日任务时间轴
  for (const [origKey, rs] of Object.entries(reschedMap || {})) {
    if (!rs || rs.date !== date) continue;
    const already = list.some(t => t.is_exam && (t.vault_orig_key || `${date}__${t.id}`) === origKey);
    if (already) continue;
    let srcTask = null;
    for (const d of SCHEDULE_DAYS) {
      const hit = d.tasks.find(x => x.is_exam && (x.vault_orig_key || `${d.date}__${x.id}`) === origKey);
      if (hit) { srcTask = hit; break; }
    }
    if (!srcTask && Array.isArray(window.__EXT_EXAMS__)) {
      const hit = window.__EXT_EXAMS__.find(x => `${x.date}__${x.task.id}` === origKey);
      if (hit) srcTask = hit.task;
    }
    if (srcTask) {
      const sameSubject = list.some(task => task.id === srcTask.id);
      list.push(Object.assign({}, srcTask, {
        id: sameSubject ? `exam_${origKey}` : srcTask.id,
        subKey: srcTask.subKey || srcTask.id,
        time_range: rs.timeRange || srcTask.time_range || "08:30-11:30",
        vault_orig_key: origKey,
        _rescheduled: true
      }));
    }
  }
  for (const ct of custom) list.push(Object.assign({ _isCustom: true }, ct));
  return list;
}

export function computeOverviewStats() {
  let partialDays = 0;
  let streak = 0;
  let curStreak = 0;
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
    if (anyDone) {
      partialDays++;
      curStreak++;
      if (curStreak > streak) streak = curStreak;
    } else {
      curStreak = 0;
    }
  }
  return { partialDays, maxStreak: streak, totalDays: SCHEDULE_DAYS.length, subDays, subTotal };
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
