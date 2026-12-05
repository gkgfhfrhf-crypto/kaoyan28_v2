/* 28考研全周期打卡 (v1.0.0) · 统一工具函数 */
export const EXAM_DATE = "2027-12-18";

export const SUBJECT_META = {
  math: { id: "math", name: "考研数学二", short: "数学二", color: "#2563eb" },
  signal: { id: "signal", name: "西大844信号", short: "844信号", color: "#0891b2" },
  english: { id: "english", name: "考研英语二", short: "英语二", color: "#d97706" },
  politics: { id: "politics", name: "考研政治", short: "政治", color: "#7c3aed" },
  general: { id: "general", name: "综合通用", short: "通用", color: "#475569" }
};

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function addDays(iso, delta) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function daysUntil(targetIso, fromIso = todayIso()) {
  const a = Date.parse(targetIso + "T00:00:00Z");
  const b = Date.parse(fromIso + "T00:00:00Z");
  return Math.max(0, Math.round((a - b) / 86400000));
}

export function fmtBytes(n) {
  if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
  if (n >= 1024) return Math.round(n / 1024) + " KB";
  return (n || 0) + " B";
}

export function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function formatMath(str) {
  if (typeof window.formatMathHtml === "function") return window.formatMathHtml(str);
  return esc(str);
}

export function formatMathInline(str) {
  if (typeof window.formatMathInlineHtml === "function") return window.formatMathInlineHtml(str);
  return esc(str);
}

export function speakWord(word, lang = "en-US", rate = 0.95) {
  try {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(word || ""));
    u.lang = lang;
    u.rate = Number(rate) || 0.95;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}

export function downloadText(filename, text, mime = "application/json;charset=utf-8") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
