/* 28考研全周期打卡 · 纯手动查词与句翻译（0ms 离线 6026 词库 + 手动触发在线句译） */
import { ensureVocabData } from "./data-loader.js";

export async function manualTranslate(text) {
  const q = String(text || "").trim();
  if (!q) return { ok: false, msg: "请输入要查询的单词或句子" };

  // 1. 单词优先秒查本地 6026 词库
  if (!/\s/.test(q)) {
    try {
      const data = await ensureVocabData();
      const lower = q.toLowerCase();
      const hit = data.rows.find(r => String(r[0]).toLowerCase() === lower);
      if (hit) {
        return { ok: true, source: "6026 离线词库", word: hit[0], category: hit[3], meaning: hit[2] };
      }
    } catch (_) {}
  }

  // 2. 整句或词库外词汇：仅在用户主动点击「翻译」时请求在线翻译
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=en|zh-CN`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    const translated = j?.responseData?.translatedText;
    if (translated) {
      return { ok: true, source: "在线翻译", word: q, meaning: translated };
    }
  } catch (_) {}

  return { ok: false, msg: "离线词库未收录该词，且当前网络无法连接在线翻译" };
}
