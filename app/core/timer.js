import { playExamBell } from "./audio.js";

/* 28考研全周期打卡 (v1.0.0) · 专注计时器与任务专注引擎（含屏幕常亮 WakeLock、临时事务暂停与考场节点轻铃） */
export const TIMER_PRESETS = [
  { id: "180m", minutes: 180, label: "3小时 (180m)", title: "3小时标准考卷", sec: 180 * 60, isWriting: false },
  { id: "120m", minutes: 120, label: "2小时 (120m)", title: "2小时专注计时", sec: 120 * 60, isWriting: false },
  { id: "60m", minutes: 60, label: "1小时 (60m)", title: "1小时专注计时", sec: 60 * 60, isWriting: false },
  { id: "30m", minutes: 30, label: "半小时 (30m)", title: "半小时专注 / 作文限时", sec: 30 * 60, isWriting: false },
  { id: "w15", minutes: 15, label: "小作文 (15m)", title: "英语小作文限时", sec: 15 * 60, isWriting: true },
  { id: "w35", minutes: 35, label: "大作文 (35m)", title: "英语大作文限时", sec: 35 * 60, isWriting: true },
  { id: "w50", minutes: 50, label: "大小作文 (50m)", title: "考研大小作文合练", sec: 50 * 60, isWriting: true }
];

export const BIOCLOCK_SLOTS = [
  { id: "math1", subject: "数学", color: "#1D4ED8", range: "08:00-11:00", note: "", label: "数学 08:00-11:00", sec: 180 * 60, full: false },
  { id: "math2", subject: "数学(初试)", color: "#1D4ED8", range: "08:30-11:30", note: "", label: "数学(初试) 08:30-11:30", sec: 180 * 60, full: false },
  { id: "sig1", subject: "信号", color: "#0891B2", range: "13:30-16:30", note: "", label: "信号 13:30-16:30", sec: 180 * 60, full: false },
  { id: "sig2", subject: "信号(初试)", color: "#0891B2", range: "14:00-17:00", note: "", label: "信号(初试) 14:00-17:00", sec: 180 * 60, full: false },
  { id: "pol1", subject: "政治(初试)", color: "#CA8A04", range: "08:30-11:30", note: "（肖八/肖四全真限时 180m）", label: "政治(初试) 08:30-11:30", sec: 180 * 60, full: true }
];

export const timerEngine = {
  totalSec: 180 * 60,
  remSec: 180 * 60,
  running: false,
  modeId: "180m",
  slotId: "math1",
  modeLabel: "3小时标准考卷",
  slotDisplay: "数学 08:00-11:00",
  autoDone: true,
  bell30: true,
  bell15: true,
  bellEnd: true,
  _fired30: false,
  _fired15: false,
  viewMode: "exam", // "exam" | "focus"
  focusTask: null, // { date, id, subject, timeRange, title, minutes }
  activeAffair: null, // { name, startedAt }
  affairLogs: [], // [{ name, startStr, endStr, durSec }]
  endAt: 0,
  tid: 0,
  affairTid: 0,
  wakeLock: null,
  listeners: new Set(),

  async acquireWake() {
    try {
      if ("wakeLock" in navigator && !this.wakeLock) {
        this.wakeLock = await navigator.wakeLock.request("screen");
        this.wakeLock.addEventListener("release", () => { this.wakeLock = null; });
      }
    } catch (_) {}
  },
  releaseWake() {
    try { if (this.wakeLock) { this.wakeLock.release().catch(() => {}); this.wakeLock = null; } } catch (_) {}
  },

  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  getSnapshot() {
    return {
      remainingSec: this.remSec,
      totalSec: this.totalSec,
      running: this.running,
      label: this.viewMode === "focus" && this.focusTask ? this.focusTask.title : this.slotDisplay
    };
  },
  emit() {
    this.syncMiniPill();
    for (const fn of this.listeners) try { fn(this); } catch (_) {}
  },
  fmt(sec) {
    const s = Math.max(0, Math.floor(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  },
  fmtMinSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  },
  setPreset(sec, label, meta = {}) {
    this.pause();
    this.clearActiveAffair(false);
    this.totalSec = sec;
    this.remSec = sec;
    this._fired30 = false;
    this._fired15 = false;
    this.modeLabel = label;
    if (meta.modeId !== undefined) this.modeId = meta.modeId;
    if (meta.slotId !== undefined) this.slotId = meta.slotId;
    if (meta.slotDisplay !== undefined) this.slotDisplay = meta.slotDisplay;
    if (meta.viewMode) this.viewMode = meta.viewMode;
    this.emit();
  },
  startFocusTask(taskInfo) {
    this.pause();
    this.clearActiveAffair(false);
    const mins = Math.max(5, Number(taskInfo.minutes) || 60);
    this.viewMode = "focus";
    this.focusTask = { ...taskInfo, minutes: mins };
    this.affairLogs = [];
    this.totalSec = mins * 60;
    this.remSec = mins * 60;
    this.modeLabel = taskInfo.title || `任务专注 (${mins}m)`;
    this.slotDisplay = `${taskInfo.subject || "学习任务"} ${taskInfo.timeRange || ""}`.trim();
    this.start();
  },
  startAffair(name) {
    if (this.running) this.pause();
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    this.activeAffair = { name: String(name || "临时有事").trim(), startedAt: Date.now(), startStr: hhmm };
    if (this.affairTid) clearInterval(this.affairTid);
    this.affairTid = setInterval(() => this.emit(), 1000);
    this.emit();
  },
  clearActiveAffair(resumeTimer = true) {
    if (this.affairTid) { clearInterval(this.affairTid); this.affairTid = 0; }
    if (this.activeAffair) {
      const now = new Date();
      const endStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const durSec = Math.max(1, Math.round((Date.now() - this.activeAffair.startedAt) / 1000));
      this.affairLogs.unshift({ name: this.activeAffair.name, startStr: this.activeAffair.startStr, endStr, durSec });
      this.activeAffair = null;
    }
    if (resumeTimer && this.remSec > 0) this.start();
    else this.emit();
  },
  adjustMinutes(deltaMin) {
    const addSec = Math.round(Number(deltaMin) || 0) * 60;
    if (!addSec) return;
    this.totalSec = Math.max(60, this.totalSec + addSec);
    this.remSec = Math.max(60, this.remSec + addSec);
    if (this.running) this.endAt = Date.now() + this.remSec * 1000;
    this.emit();
  },
  start() {
    if (this.running) return;
    if (this.activeAffair) this.clearActiveAffair(false);
    if (this.remSec <= 0) this.remSec = this.totalSec;
    this.running = true;
    this.acquireWake();
    this.endAt = Date.now() + this.remSec * 1000;
    this.tid = setInterval(() => {
      const left = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000));
      this.remSec = left;
      if (this.bell30 && !this._fired30 && this.totalSec > 1800 && left <= 1800 && left > 1790) {
        this._fired30 = true;
        playExamBell("checkpoint");
      }
      if (this.bell15 && !this._fired15 && this.totalSec > 900 && left <= 900 && left > 890) {
        this._fired15 = true;
        playExamBell("checkpoint");
      }
      if (left <= 0) {
        this.pause();
        if (this.bellEnd) playExamBell("end");
        window.dispatchEvent(new CustomEvent("kaoyan28:timer-done", {
          detail: { label: this.modeLabel, focusTask: this.focusTask, autoDone: this.autoDone }
        }));
      }
      this.emit();
    }, 500);
    this.emit();
  },
  pause() {
    this.running = false;
    this.releaseWake();
    if (this.tid) clearInterval(this.tid);
    this.tid = 0;
    this.emit();
  },
  reset() {
    this.pause();
    this.clearActiveAffair(false);
    this.remSec = this.totalSec;
    this.emit();
  },
  syncMiniPill() {
    const pill = document.getElementById("miniTimerPill");
    const txt = document.getElementById("miniTimerText");
    if (!pill || !txt) return;
    const active = this.running || Boolean(this.activeAffair) || (this.remSec > 0 && this.remSec < this.totalSec);
    pill.classList.toggle("hidden", !active);
    txt.textContent = this.activeAffair ? `⏸ ${this.fmt(this.remSec)}` : this.fmt(this.remSec);
  }
};
