/* 28考研全周期打卡 · 双考卷独立页面（120场标准考卷 + 61套拓展库，原卷/答案双锁 + 每日任务双向实时联动） */
import { bindGradeResultActions, gradeResultActions } from "../core/auto-grade.js";
import { ensureVaultSealed } from "../core/data-loader.js";
import { lsGet, lsSet, RESCHED_KEY, SCHEDULE_DAYS, store, UNSEALED_KEY } from "../core/storage.js";
import { openModal, openPdfReader, showToast } from "../core/modal.js";
import { timerEngine } from "../core/timer.js";
import { esc, formatMathInline, SUBJECT_META } from "../core/utils.js";
import { gateStatus } from "../domain/paper/answer-gate.js";
import { normalize844DisplayTitle } from "../domain/paper/catalog.js";
import { llmAdapter, settingsService } from "../core/services.js";

let stdState = { sub: "all", stage: "all", status: "all", q: "", _focused: false };
let extState = { sub: "all", cat: "all", status: "all", q: "", _focused: false };
let stdUnlockWatcher = null;

export function focusExamRoute(origKey) {
  if (origKey.startsWith("ext-")) {
    extState = { sub: "all", cat: "all", status: "all", q: origKey, _focused: true };
    return "ext-exams";
  }
  stdState = { sub: "all", stage: "all", status: "all", q: origKey, _focused: true };
  return "exams";
}

export function clearExamFocus(route) {
  if (route === "exams" && stdState._focused) {
    stdState = { sub: "all", stage: "all", status: "all", q: "", _focused: false };
  } else if (route === "ext-exams" && extState._focused) {
    extState = { sub: "all", cat: "all", status: "all", q: "", _focused: false };
  }
}

function parseStartHM(timeRange) {
  const m = String(timeRange || "").match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  if (!m) return [8, 30];
  return [Math.min(23, Math.max(0, Number(m[1]))), Math.min(59, Math.max(0, Number(m[2])))];
}

function fmtCountdown(ms) {
  if (ms <= 0) return "已到开考时间";
  const totalSec = Math.ceil(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad2 = n => String(n).padStart(2, "0");
  if (days > 0) return `${days} 天 ${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
  return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
}

function getVaultMeta(origKey) {
  return (window.__EXAM_VAULT_META__ || {})[origKey] || null;
}

// 动态排期绑定：1) 显式改期 RESCHED_KEY  2) 今日打卡页顺延 customTasks/skippedTasks  3) 实时对齐每日排期日期与时段
export function getEffectiveExamSchedule(origKey, fallbackDate, fallbackTimeRange, fallbackTitle = "") {
  const meta = getVaultMeta(origKey);
  const reschedMap = lsGet(RESCHED_KEY, {});
  const rs = reschedMap[origKey];

  let effDate = fallbackDate || meta?.date || origKey.split("__")[0];
  let effTime = fallbackTimeRange || meta?.timeRange || "08:30-11:30";
  let moved = false;

  if (rs && rs.date) {
    effDate = rs.date;
    if (rs.timeRange) effTime = rs.timeRange;
    moved = true;
  } else if (store.state.customTasks && fallbackDate && !/^ext-/.test(fallbackDate)) {
    const sub = meta?.sub || origKey.split("__")[1];
    const skipped = (store.state.skippedTasks || {})[fallbackDate] || [];
    if (skipped.includes(sub)) {
      const shortKey = String(meta?.shortTitle || fallbackTitle || "").slice(0, 8);
      for (const cd of Object.keys(store.state.customTasks).sort()) {
        const arr = store.state.customTasks[cd] || [];
        const hit = arr.find(ct => ct && (ct.sourceOrigKey === origKey || ct.vault_orig_key === origKey || (shortKey && String(ct.title || "").includes(shortKey))));
        if (hit) {
          effDate = cd;
          if (hit.time_range) effTime = hit.time_range;
          moved = true;
          break;
        }
      }
    }
  }

  if (/^ext-/.test(effDate)) {
    return { origKey, date: effDate, timeRange: effTime, openAt: 0, openText: "拓展库（二次确认拆封开考，亦可点改期定时上锁）", moved, isExt: true };
  }
  const parts = effDate.split("-").map(Number);
  const [hh, mm] = parseStartHM(effTime);
  const openAt = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1, hh, mm, 0).getTime();
  const pad2 = n => String(n).padStart(2, "0");
  const openText = `${parts[0]}年${pad2(parts[1])}月${pad2(parts[2])}日 ${pad2(hh)}:${pad2(mm)}`;
  return { origKey, date: effDate, timeRange: effTime, openAt, openText, moved, isExt: false };
}

function isPaperUnsealed(origKey, eff) {
  const u = lsGet(UNSEALED_KEY, {})[origKey];
  if (!u || (!u.unsealed && !u.at)) return false;
  // 若用户将已拆封的考卷改期到未来时间，则自动重新上锁！
  if (eff && eff.openAt > 0 && Date.now() < eff.openAt) return false;
  return true;
}

// 标准答案独立锁：绝不随时间自动解锁，必须同时满足 ① 已上传/填写答题卡 + ② 已完成批改录分
function getExamResult(item) {
  const { origKey, date, sub } = item;
  const recordDate = `exam::${origKey}`;
  const record = store.state.exams[recordDate]?.[sub];
  if (record) return { record, recordDate };

  // Older releases keyed results by date and subject. Recover them where only
  // one exam can own the record; keep ambiguous entries in the score history.
  const reschedules = lsGet(RESCHED_KEY, {});
  const originalDate = origKey.split("__")[0];
  for (const legacyDate of new Set([originalDate, date])) {
    const legacy = store.state.exams[legacyDate]?.[sub];
    if (!legacy || (legacy.examKey && legacy.examKey !== origKey)) continue;
    if (legacy.examKey === origKey) return { record: legacy, recordDate, legacyDate };
    const otherPlanned = SCHEDULE_DAYS.some(day => day.date === legacyDate && day.tasks.some(task =>
      task.is_exam && task.id === sub && (task.vault_orig_key || `${day.date}__${task.id}`) !== origKey
    ));
    const otherMoved = Object.entries(reschedules).some(([key, slot]) =>
      key !== origKey && key.split("__")[1] === sub && slot?.date === legacyDate
    );
    if (!otherPlanned && !otherMoved) return { record: legacy, recordDate, legacyDate };
  }
  return { recordDate };
}

function getAnswerLockStatus(item) {
  const rec = getExamResult(item).record;
  const hasSheet = Boolean(rec?.hasSheet || Object.keys(rec?.sheet || {}).length || rec?.photoCount > 0);
  const hasScore = rec?.score !== "" && rec?.score != null && Number.isFinite(Number(rec.score));
  // P0-3 fix: aiReport alone NEVER unlocks answers; only confirmed score or explicit corrected flag counts!
  const confirmedScore = Boolean(hasScore || rec?.corrected);
  const ready = item.eff.openAt <= Date.now() && (!item.pdf || isPaperUnsealed(item.origKey, item.eff));
  const st = gateStatus({
    submitted: hasSheet,
    confirmedScore,
    closedPeriod: !ready,
    legacyUnlocked: Boolean(rec?.legacyUnlocked)
  });
  return { unlocked: st.unlocked, hasSheet, hasGraded: confirmedScore, reasons: st.reasons };
}

function collectStandardExams() {
  const list = [];
  for (const d of SCHEDULE_DAYS) {
    for (const t of d.tasks) {
      if (!t.is_exam) continue;
      const origKey = t.vault_orig_key || `${d.date}__${t.id}`;
      const meta = getVaultMeta(origKey);
      const eff = getEffectiveExamSchedule(origKey, d.date, t.exam_slot_hint || t.time_range || meta?.timeRange || "08:30-11:30", t.title);
      list.push({
        origDate: d.date,
        date: eff.date,
        timeRange: eff.timeRange,
        eff,
        meta,
        phase: String(d.phase || ""),
        sub: t.id,
        title: t.id === "signal" ? normalize844DisplayTitle(t.title, meta?.paperType) : t.title,
        originalTitle: t.title,
        detail: t.detail,
        durationMin: meta?.durationMin || t.duration_min || 180,
        totalScore: meta?.totalScore || t.exam_total_score || (t.id === "english" || t.id === "politics" ? 100 : 150),
        origKey
      });
    }
  }
  list.sort((a, b) => a.date.localeCompare(b.date));
  return list;
}

function matchStdStage(phase, f) {
  if (f === "all") return true;
  if (f === "r1") return phase.includes("一轮基础");
  if (f === "r1b") return phase.includes("二轮基础");
  if (f === "r2") return phase.includes("强化");
  if (f === "r3a") return phase.includes("真题三轮");
  if (f === "r3") return phase.includes("冲刺");
  return true;
}

function cleanPaperSubText(raw) {
  let s = String(raw || "").trim();
  // Remove internal prefix like "数学第1套｜" / "844第14套｜" / "原创模拟#01｜" / "信号模拟#01｜" / "早年拓展#01｜"
  s = s.replace(/^[^｜|]+[｜|]\s*/, "");
  // Remove internal study-plan artifacts like "(P1-P67)" "(P1-完)" "(具体规则届时定)" "（3h闭卷）" "（3h）" "（150分）" "（100分）"
  s = s.replace(/[（(][^（）()]*?(?:P1-|具体规则届时定|3h闭卷|3h|150分|100分|90分钟)[^（）()]*?[）)]/g, "");
  s = s.replace(/（\s*·\s*）|\(\s*\)|（\s*）/g, "");
  s = s.replace(/^[：:\s]+|[：:\s]+$/g, "");
  return s.trim();
}

function buildOfficialPaperHeader(paper, origKey, showAns) {
  const subj = String(paper.subject || "");
  const pt = String(paper.paperType || "mock");
  const rawTitle = String(paper.title || "");
  const rawShort = String(paper.shortTitle || rawTitle);
  const phase = String(paper.phase || "");
  const year = Number(paper.examYear) || Number((rawTitle.match(/(19\d{2}|20\d{2})年/) || [])[1]) || 0;
  const isMath = subj.includes("数学");
  const isSignal = subj.includes("844") || subj.includes("信号");
  const isEnglish = subj.includes("英语");
  const totalScore = paper.totalScore || (isEnglish ? 100 : 150);
  const durationMin = paper.durationMin || (pt === "chapter" ? 90 : 180);

  const subjectCode = isMath ? "302" : isSignal ? "844" : isEnglish ? "204" : "—";
  const subjectFormal = isMath ? "数学（二）" : isSignal ? "信号与系统" : isEnglish ? "英语（二）" : subj;
  const docSuffix = showAns ? "参考答案与解析" : "试题";

  let secretTag = "全国硕士研究生招生考试";
  let kindLabel = "全真模拟试卷";
  let mainTitle = "";
  let subTitle = "";
  let editionNote = "";

  const cleanSub = cleanPaperSubText(rawShort || rawTitle);

  if (pt === "real_full" || pt === "real_pdf" || pt === "real_shell") {
    kindLabel = "历年真题";
    if (isMath || isEnglish) {
      secretTag = "绝密 ★ 启用前";
      mainTitle = year ? `${year}年全国硕士研究生招生考试` : "全国硕士研究生招生考试历年真题";
      subTitle = `${subjectFormal}${docSuffix}`;
    } else if (isSignal) {
      secretTag = "西南大学硕士研究生招生考试自命题科目";
      const isPeer = /同源名校/.test(rawTitle);
      const setMatch = rawTitle.match(/第\s*(\d+)\s*套/);
      const setTxt = setMatch ? `（第 ${setMatch[1]} 套）` : "";
      mainTitle = isPeer ? "西南大学 844 同源名校硕士研究生招生考试真题" : "西南大学硕士研究生招生考试历年真题";
      subTitle = `844 信号与系统${docSuffix}${setTxt}`;
    } else {
      secretTag = "绝密 ★ 启用前";
      mainTitle = year ? `${year}年全国硕士研究生招生考试` : "全国硕士研究生招生考试真题";
      subTitle = `${subjectFormal}${docSuffix}`;
    }
  } else if (pt === "chapter") {
    kindLabel = "章节专项测试卷";
    secretTag = isSignal ? "西南大学 844 专业课 · 章节专项测试（吴大正第5版）" : "全国硕士研究生招生考试 · 章节专项测试";
    mainTitle = isSignal
      ? "西南大学 844 信号与系统章节专项测试卷"
      : isMath
        ? "考研数学（二）章节专项测试卷"
        : `${subjectFormal}章节专项测试卷`;
    // Clean chapter subtitle e.g. "高数 Ch.1 函数、极限与连续（纯本章母题）"
    let chap = rawShort
      .replace(/^西大844\s*/, "")
      .replace(/（吴大正第5版\s*·\s*纯本章）/g, "")
      .replace(/（(?:纯本章母题|80%本章[^）]*|数二核心高频章)）/g, "")
      .trim();
    subTitle = `${chap || cleanSub}${showAns ? " · 参考答案与解析" : ""}`;
  } else {
    // mock papers: distinguish 考前冲刺预测卷 / 全真模拟试卷 / 阶段综合测试卷
    const isSprint = /冲刺|考前|终极|压轴|预测|最后3套|觉醒/.test(rawTitle + phase);
    const isFullSim = !isSprint && (/全真模拟|完整数二/.test(rawTitle) || origKey.startsWith("ext-sig-") || origKey.startsWith("ext-sim-"));
    const isStage = !isSprint && !isFullSim && /一轮基础|二轮基础|强化|验收|复盘/.test(rawTitle + phase);
    if (isSprint) {
      kindLabel = "考前冲刺预测卷";
      secretTag = isSignal ? "西南大学自命题科目 · 考前冲刺预测" : "全国硕士研究生招生考试 · 考前冲刺预测";
      mainTitle = isSignal
        ? "西南大学 2028 年硕士研究生招生考试考前冲刺预测卷"
        : "2028年全国硕士研究生招生考试考前冲刺预测卷";
    } else if (isStage) {
      kindLabel = "阶段综合测试卷";
      secretTag = isSignal ? "西南大学 844 专业课 · 阶段综合测试" : "2028年全国硕士研究生招生考试 · 阶段测试";
      mainTitle = isSignal
        ? "西南大学 844 信号与系统阶段综合测试卷"
        : isMath
          ? "2028年考研数学（二）阶段综合测试卷"
          : "2028年考研英语（二）阶段综合测试卷";
    } else {
      kindLabel = "全真模拟试卷";
      secretTag = isSignal ? "西南大学自命题科目 · 全真模拟" : "全国硕士研究生招生考试 · 全真模拟";
      mainTitle = isSignal
        ? "西南大学 2028 年硕士研究生招生考试全真模拟试卷"
        : "2028年全国硕士研究生招生考试全真模拟试卷";
    }

    // Build clean, concise subtitle & edition note without duplicated subject names
    let ed = cleanSub
      .replace(/^(?:信号强化一轮一轮强化总复盘与验收|信号强化一轮时域模块综合复盘[^：:]*)[：:]\s*/, "")
      .replace(/^(?:英语一轮强化验收卷|英语二轮强化验收卷|英语冲刺模考[①-⑩]|英语终极模考[①-⑩])/, "")
      .replace(/^(?:西大冲刺模拟[①-⑩]|考前全真模考[①-⑩]|考前终极模考[①-⑩])/, "")
      .replace(/^(?:一轮强化验收[①-⑩]|二轮强化验收[①-⑩])/, "")
      .replace(/（高数118\+线代32\s*·?\s*）|（Ch\.1–9\s*·?\s*）/g, "")
      .replace(/\s*·\s*$/, "")
      .trim();

    // Normalize edition label
    if (isMath && /^高数|^线代|^数二|^纯高数|^完整数二|^冲刺模拟|^《/.test(ed)) {
      editionNote = ed;
    } else if (isSignal) {
      editionNote = ed.replace(/^西大844/, "").replace(/^信号/, "").trim();
      if (editionNote && !/^(?:一轮|二轮|时域|全真|冲刺|基础|强化|考前)/.test(editionNote)) {
        editionNote = ed;
      }
    } else if (isEnglish) {
      editionNote = ed.replace(/^考研英语（二）/, "").trim();
    } else {
      editionNote = ed;
    }

    subTitle = `${subjectFormal}${docSuffix}`;
  }

  const instructions = isEnglish
    ? [
        "答题前，考生须认真核对科目代码（204）与试卷页数，在答题纸规定区域工整作答。",
        "客观题（完形填空、阅读理解、新题型）请在答题卡对应题号处规范填涂或标明选项字母。",
        "英译汉与写作部分须字迹工整、卷面整洁，严格控制时间分配。"
      ]
    : isSignal
      ? [
          "答题前请核对科目代码（844），按吴大正《信号与线性系统分析》（第5版）规范符号作答。",
          "计算与分析题须写清中文结论前缀（零输入响应 / 零状态响应 / 全响应）、收敛域（ROC）及末尾 ε(t) 或 u[k]。",
          "全卷闭卷限时作答，独立完成后交卷录分再对照标准解析逐题复盘。"
        ]
      : [
          "答题前请核对科目代码（302）与试卷结构，所有解答须写在答题纸指定位置。",
          "选择题每题只有一个符合题意的选项；填空题直接写出最简最终结果，不必写出演算过程。",
          "解答题（含证明题）须写出文字说明、演算步骤或推证过程，跳步或漏写前提条件将酌情扣分。"
        ];

  const modalTitle = `${kindLabel} · ${mainTitle.replace(/^2028年/, "")}${editionNote ? `（${editionNote}）` : ""}${showAns ? " · 参考答案" : ""}`;

  return {
    secretTag,
    subjectCode,
    kindLabel,
    mainTitle,
    subTitle,
    editionNote,
    totalScore,
    durationMin,
    blueprint: paper.blueprint || "",
    instructions,
    modalTitle,
    isEnglish
  };
}

function formatExamSectionHeading(heading) {
  const h = String(heading || "").trim();
  if (!h) return "";
  // Normalize Chinese exam section header punctuation & standard instruction line
  const clean = h
    .replace(/（/g, "：")
    .replace(/）$/g, "。")
    .replace(/：([^：]+)：/g, "：$1（");
  let note = "";
  if (/选择题/.test(h) && /填空题/.test(h)) {
    note = "选择题每题仅有一项符合题意；填空题请直接写出最简最终结果。";
  } else if (/选择题/.test(h) && !/下列每题/.test(h)) {
    note = "下列每题给出的四个选项中，只有一个选项是符合题目要求的。";
  } else if (/填空题/.test(h) && !/请将答案/.test(h)) {
    note = "请将最简最终答案填写在题中横线上。";
  } else if (/解答题|计算/.test(h) && !/写出文字说明/.test(h)) {
    note = "解答应写出文字说明、证明过程或演算步骤。";
  }
  return `<div class="ep-sec-hd"><span class="ep-sec-title">${esc(h)}</span>${note ? `<span class="ep-sec-note">${esc(note)}</span>` : ""}</div>`;
}

// Parse A/B/C/D options from a multiple-choice question HTML so they align in a real-exam grid
function splitChoiceQuestion(rawQ) {
  const q = String(rawQ || "");
  if (/<svg\b|<table\b/i.test(q)) return null;
  // Locate the first option marker (A. or (A)) preceded by <br> or full-width/normal space
  const mFirst = q.match(/(?:<br\s*\/?>|[\s　])(?:\(A\)|A\.)\s*/);
  if (!mFirst || mFirst.index < 6) return null;
  const stem = q.slice(0, mFirst.index).replace(/(?:<br\s*\/?>|\s)+$/i, "");
  const optRegion = q.slice(mFirst.index).replace(/^(?:<br\s*\/?>|\s)+/i, "");

  // Split into A, B, C, D chunks
  const markerRe = /(?:^|<br\s*\/?>|[\s　]{1,})(?:\(([A-D])\)|([A-D])\.)\s*/g;
  const hits = [];
  let m;
  while ((m = markerRe.exec(optRegion)) !== null) {
    const letter = m[1] || m[2];
    // Ensure strict A -> B -> C -> D progression
    const expected = ["A", "B", "C", "D"][hits.length];
    if (letter === expected) {
      hits.push({ letter, start: m.index, contentStart: markerRe.lastIndex, parenStyle: Boolean(m[1]) });
      if (hits.length === 4) break;
    }
  }
  if (hits.length !== 4) return null;

  const options = hits.map((h, idx) => {
    const rawVal = optRegion.slice(h.contentStart, idx < 3 ? hits[idx + 1].start : optRegion.length)
      .replace(/(?:<br\s*\/?>|[\s　])+$/i, "")
      .trim();
    const plain = rawVal.replace(/<[^>]+>/g, "").replace(/&[a-z]+;/gi, "x");
    return { letter: h.letter, html: rawVal, plainLen: plain.length, parenStyle: h.parenStyle };
  });

  if (options.some(o => !o.html)) return null;
  const maxLen = Math.max(...options.map(o => o.plainLen));
  const cols = maxLen <= 14 ? 4 : maxLen <= 30 ? 2 : 1;
  return { stem, options, cols };
}

function formatExamAnswerHtml(rawAns, isEnglish) {
  let html = String(rawAns || "").trim();
  if (!html) return "";
  const fmt = isEnglish ? (s => s) : formatMathInline;
  // Normalize structured solution headings into crisp real-book answer blocks
  const hasDivs = /<div\b/i.test(html);
  const rendered = fmt(html);
  return `<div class="ep-ans-panel${hasDivs ? " is-structured" : ""}">${rendered}</div>`;
}

function renderExamQuestionHtml(it, secHeading, showAns, isEnglish) {
  const no = String(it.no || "").trim();
  const pts = it.pts;
  const isEssay = /解答|计算|综合|分析|证明|翻译|写作|Translation|Writing/i.test(secHeading || "") || Number(pts) >= 10;
  let qRaw = String(it.q || "").trim();

  // Strip duplicate leading score like "（10 分）" / "（12 分）" / "（15 分）" / "（20 分）"
  qRaw = qRaw.replace(/^（\s*\d+(?:\.\d+)?\s*分\s*）\s*/, "");
  // Strip redundant inline "【单选】" / "【填空】" tag since section heading already states it
  qRaw = qRaw.replace(/^【(?:单选|填空)】\s*/, "");

  const fmt = isEnglish ? (s => s) : formatMathInline;
  const parsedChoice = !isEnglish ? splitChoiceQuestion(qRaw) : null;

  let bodyHtml = "";
  if (parsedChoice) {
    const optGridCls = `ep-opts ep-opts-${parsedChoice.cols}`;
    bodyHtml = `
      <div class="ep-q-stem">${fmt(parsedChoice.stem)}</div>
      <div class="${optGridCls}">
        ${parsedChoice.options.map(o => `
          <div class="ep-opt">
            <span class="ep-opt-key">${o.parenStyle ? `(${o.letter})` : `${o.letter}.`}</span>
            <span class="ep-opt-val">${fmt(o.html)}</span>
          </div>
        `).join("")}
      </div>
    `;
  } else {
    bodyHtml = `<div class="ep-q-stem">${fmt(qRaw)}</div>`;
  }

  const ptsTag = isEssay && pts ? `<span class="ep-q-pts">（本题满分 ${esc(pts)} 分）</span>` : "";
  const noLabel = /^\d+$/.test(no) ? `${no}.` : no;

  return `
    <div class="ep-q-item${isEssay ? " is-essay" : ""}">
      <div class="ep-q-row">
        <span class="ep-q-no">${esc(noLabel)}</span>
        <div class="ep-q-content">
          ${ptsTag ? `<div class="ep-q-meta-line">${ptsTag}</div>` : ""}
          ${bodyHtml}
          ${showAns && it.a ? formatExamAnswerHtml(it.a, isEnglish) : ""}
        </div>
      </div>
    </div>
  `;
}

async function openPaperViewer(origKey, title, showAns, pdf) {
  if (pdf) {
    return openPdfReader({
      src: showAns ? pdf.answerUrl : pdf.url,
      title: (showAns ? "标准答案与解析 · " : "电子原卷 · ") + title,
      pdfKey: `practice::${pdf.id}::${showAns ? "answer" : "paper"}`
    });
  }
  let paper;
  try {
    const sealed = await ensureVaultSealed();
    const b64 = sealed[origKey];
    if (!b64) return showToast("该场次暂无内置电子原卷，请使用纸质卷作答后直接录分");
    const bytes = Uint8Array.from(atob(b64), char => char.charCodeAt(0));
    paper = JSON.parse(new TextDecoder("utf-8").decode(bytes));
    if (!paper || typeof paper !== "object") throw new Error("试卷格式错误");
  } catch {
    return showToast("电子考卷暂时无法加载，请检查网络后重新打开。");
  }

  const year = Number(paper.examYear);
  if (showAns && paper.paperType === "real_pdf" && paper.subject === "考研数学二" &&
      Number.isInteger(year) && year >= 1987 && year <= 2026) {
    return openPdfReader({
      src: `./assets/study/real-exams/sol-${year}.pdf`,
      title: `${year} 年全国硕士研究生招生考试 · 数学（二）${year === 2024 ? "答案速查" : "参考答案与解析"}`,
      pdfKey: `exam::${origKey}::answer`
    });
  }

  const hasImgPages = Array.isArray(paper.imagePages) && paper.imagePages.length > 0;
  const hasSections = Array.isArray(paper.sections) && paper.sections.length > 0;
  const hdr = buildOfficialPaperHeader(paper, origKey, showAns);

  openModal({
    title: hdr.modalTitle,
    wide: true,
    bodyHtml: `
      <div id="examPaperPrintRoot" class="exam-paper-sheet${hdr.isEnglish ? " ep-is-english" : ""}${showAns ? " ep-is-ans" : ""}">
        <div class="ep-topbar-actions">
          <span class="ep-kind-pill">${esc(hdr.kindLabel)}</span>
          <button type="button" class="btn sm ghost" id="btnPrintExamPaper">🖨️ 打印 / 导出 A4 试卷</button>
        </div>

        <header class="ep-header">
          <div class="ep-header-top">
            <span class="ep-secret">${esc(hdr.secretTag)}</span>
            <span class="ep-code">科目代码：<strong>${esc(hdr.subjectCode)}</strong></span>
          </div>
          <h1 class="ep-main-title">${esc(hdr.mainTitle)}</h1>
          <h2 class="ep-sub-title">${esc(hdr.subTitle)}</h2>
          ${hdr.editionNote ? `<div class="ep-edition-note">—— ${esc(hdr.editionNote)} ——</div>` : ""}
          <div class="ep-double-rule"></div>
          <div class="ep-meta-bar">
            <span>考试时间：<strong>${esc(hdr.durationMin)}</strong> 分钟</span>
            <span class="ep-meta-sep">｜</span>
            <span>试卷满分：<strong>${esc(hdr.totalScore)}</strong> 分</span>
            ${hdr.blueprint ? `<span class="ep-meta-sep">｜</span><span class="ep-meta-bp">${esc(hdr.blueprint)}</span>` : ""}
          </div>
          ${hasSections ? `
            <div class="ep-notice-box">
              <div class="ep-notice-hd">考生注意事项</div>
              <ol class="ep-notice-list">
                ${hdr.instructions.map(line => `<li>${esc(line)}</li>`).join("")}
              </ol>
            </div>
          ` : ""}
        </header>

        ${showAns && paper.noBuiltInAns ? `<div class="ep-tip-banner">💡 该年官方真题暂未内置文字解析，作答完成后可使用「录分 / AI批改」拍照自动批改并生成逐题解析。</div>` : ""}

        ${hasImgPages ? `
          <div class="ep-img-pages">
            ${paper.imagePages.map((imgSrc, idx) => `
              <figure class="ep-img-page">
                <figcaption class="ep-img-cap">第 ${idx + 1} 页（共 ${paper.imagePages.length} 页）</figcaption>
                <img src="./${esc(imgSrc)}" alt="第${idx + 1}页" loading="lazy" />
              </figure>
            `).join("")}
          </div>
        ` : ""}

        ${hasSections ? `
          <div class="ep-sections">
            ${paper.sections.map(sec => `
              <section class="ep-section">
                ${formatExamSectionHeading(sec.heading || "")}
                <div class="ep-q-list">
                  ${(sec.items || []).map(it => renderExamQuestionHtml(it, sec.heading || "", showAns, hdr.isEnglish)).join("")}
                </div>
              </section>
            `).join("")}
          </div>
          <footer class="ep-footer">
            <span>—— ${showAns ? "参考答案与解析完" : "全卷试题完"} ——</span>
          </footer>
        ` : ""}

        ${paper.shellGuideHtml ? `
          <div class="ep-shell-guide">
            <div class="ep-shell-guide-hd">📋 考场实战节奏与复盘指南</div>
            <ul>${paper.shellGuideHtml}</ul>
          </div>
        ` : ""}
      </div>
    `,
    onMount(wrap) {
      wrap.querySelector("#btnPrintExamPaper")?.addEventListener("click", () => window.print());
    }
  });
}

function openReschedModal(item, rerender) {
  const { origKey, eff, meta, title } = item;
  openModal({
    title: `📅 调整考卷排期 · ${meta?.code || title}`,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:12px">
        <p class="card-sub" style="line-height:1.65">修改日期或开始时段后，<strong>今日打卡每日任务</strong>与<strong>试卷原题定时解锁门</strong>将同步实时更新（若改期至未来时间将自动重新上锁）。</p>
        <div class="grid-2">
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">新考试日期</span>
            <input id="inpReDate" type="date" class="input tabular" value="${/^ext-/.test(eff.date) ? "" : esc(eff.date)}" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">新考试时段（如 14:00-17:00）</span>
            <input id="inpReTime" type="text" class="input tabular" value="${esc(eff.timeRange || "08:30-11:30")}" />
          </label>
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn" data-close-modal>取消</button>
      ${eff.moved ? `<button type="button" class="btn warn" id="btnReReset">恢复原计划</button>` : ""}
      <button type="button" class="btn pri" id="btnReSave">保存并同步锁门</button>
    `,
    onMount(wrap, close) {
      wrap.querySelector("#btnReReset")?.addEventListener("click", () => {
        const m = lsGet(RESCHED_KEY, {});
        delete m[origKey];
        lsSet(RESCHED_KEY, m);
        store.save();
        showToast("已恢复原排期与解锁时间");
        close();
        rerender();
      });
      wrap.querySelector("#btnReSave").addEventListener("click", () => {
        const nd = wrap.querySelector("#inpReDate").value.trim();
        const nt = wrap.querySelector("#inpReTime").value.trim() || eff.timeRange || "08:30-11:30";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(nd)) return showToast("请选择有效的日期");
        const slot = nt.match(/^(\d{1,2})[:：](\d{2})\s*[-–—]\s*(\d{1,2})[:：](\d{2})$/);
        const [h1, m1, h2, m2] = slot ? slot.slice(1).map(Number) : [];
        if (!slot || h1 > 23 || h2 > 23 || m1 > 59 || m2 > 59 || h2 * 60 + m2 <= h1 * 60 + m1) {
          return showToast("请输入有效的考试时间段，例如 14:00-17:00");
        }
        const timeRange = [[h1, m1], [h2, m2]].map(pair => pair.map(n => String(n).padStart(2, "0")).join(":")).join("-");
        const m = lsGet(RESCHED_KEY, {});
        m[origKey] = { date: nd, timeRange, updatedAt: new Date().toISOString() };
        lsSet(RESCHED_KEY, m);
        // 改期到未来时间时，自动重新上锁
        const newEff = getEffectiveExamSchedule(origKey, item.origDate, nt, title);
        if (newEff.openAt > 0 && Date.now() < newEff.openAt) {
          const u = lsGet(UNSEALED_KEY, {});
          delete u[origKey];
          lsSet(UNSEALED_KEY, u);
        }
        store.save();
        showToast(`已改期至 ${nd} ${nt}，每日任务与解锁时间已同步`);
        close();
        rerender();
      });
    }
  });
}

// 原卷双锁门禁：未到开考时间锁门 / 到点后二次确认拆封 / 已拆封直接看卷
function openPaperGate(item, rerender, navigate) {
  const { origKey, eff, meta, title, durationMin, totalScore } = item;
  if (!meta && !item.isExt) {
    openModal({
      title: `🏛️ ${title}`,
      bodyHtml: `
        <div style="text-align:center;padding:6px 4px">
          <div style="width:52px;height:52px;margin:0 auto 10px;border-radius:14px;background:rgba(14,165,233,0.12);border:1px solid rgba(14,165,233,0.35);display:grid;place-items:center;font-size:24px">🏛️</div>
          <p class="card-sub" style="line-height:1.7;margin:0 auto 10px">该场次为<strong>线下正式考场 / 自备纸质卷</strong>，无内置电子原题与答案。</p>
          <div style="padding:10px 14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border);font-size:13px">
            排期时间：<strong>${esc(eff.date)} ${esc(eff.timeRange)}</strong> · 时长 ${durationMin} 分钟
          </div>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn" data-close-modal>关闭</button>
        <button type="button" class="btn soft" id="btnOfflineResched">📅 改期 / 换时段</button>
        <button type="button" class="btn pri" id="btnOfflineGrade">📝 考后录分</button>
      `,
      onMount(wrap, close) {
        wrap.querySelector("#btnOfflineResched").addEventListener("click", () => { close(); openReschedModal(item, rerender); });
        wrap.querySelector("#btnOfflineGrade").addEventListener("click", () => { close(); openScoreAndAiModal(item, rerender); });
      }
    });
    return;
  }
  if (meta?.paperType === "real_shell") {
    return openPaperViewer(origKey, title, false, item.pdf);
  }
  const now = Date.now();
  const reached = eff.openAt <= 0 || now >= eff.openAt;
  if (reached && isPaperUnsealed(origKey, eff)) {
    return openPaperViewer(origKey, title, false, item.pdf);
  }

  if (!reached) {
    const leftMs = eff.openAt - now;
    const days = Math.max(0, Math.floor(leftMs / 86400000));
    let gateTick = null;
    openModal({
      title: `🔒 ${meta?.code || "考卷"} · 未到开考时间`,
      bodyHtml: `
        <div style="text-align:center;padding:6px 4px">
          <div style="width:52px;height:52px;margin:0 auto 10px;border-radius:14px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.38);display:grid;place-items:center;font-size:24px">🔒</div>
          <p class="card-sub" style="line-height:1.7;margin:0 auto 12px">
            <strong>${esc(meta?.shortTitle || title)}</strong> 已严格密封；到达排期开考时刻 <strong>${esc(eff.openText)}</strong> 后开放二次确认拆封，考前无法提前查看试题。
          </p>
          <div style="padding:12px 16px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border);display:inline-flex;flex-direction:column;gap:4px;min-width:260px">
            <span style="font-size:12px;color:var(--text-muted)">距离开考解锁（实时倒计时）</span>
            <strong id="gateCdDays" class="tabular" style="font-size:26px;color:var(--warn)">${days > 0 ? `${days} 天` : "<1 天"}</strong>
            <span id="gateCdLive" class="tabular" style="font-size:13px;font-weight:700;color:var(--text-main)">剩余 ${esc(fmtCountdown(leftMs))}</span>
            <span style="font-size:11.5px;color:var(--text-muted)">${esc(eff.date)} ${esc(eff.timeRange)}${eff.moved ? " · 已随计划改期同步" : " · 对齐当前复习计划"}</span>
          </div>
          <p class="card-sub" style="margin-top:12px;font-size:11.5px">若当日有事需调整考试时间，点下方「📅 改期/换时段」或在今日页顺延任务，解锁时间将自动同步更新。</p>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn" data-close-modal>返回复习</button>
        <button type="button" class="btn soft" id="btnGateToResched">📅 改期 / 换时段</button>
      `,
      onMount(wrap, close) {
        const daysEl = wrap.querySelector("#gateCdDays");
        const liveEl = wrap.querySelector("#gateCdLive");
        gateTick = setInterval(() => {
          if (!wrap.isConnected) { clearInterval(gateTick); gateTick = null; return; }
          const rem = eff.openAt - Date.now();
          if (rem <= 0) {
            clearInterval(gateTick);
            gateTick = null;
            close();
            rerender();
            openPaperGate(item, rerender, navigate);
            return;
          }
          const d = Math.max(0, Math.floor(rem / 86400000));
          if (daysEl) daysEl.textContent = d > 0 ? `${d} 天` : "<1 天";
          if (liveEl) liveEl.textContent = `剩余 ${fmtCountdown(rem)}`;
        }, 1000);
        wrap.querySelector("#btnGateToResched").addEventListener("click", () => {
          close();
          openReschedModal(item, rerender);
        });
      },
      onClose() {
        if (gateTick) { clearInterval(gateTick); gateTick = null; }
      }
    });
    return;
  }

  // 已到开考时间（或拓展库） -> 强制二次确认拆封开考
  openModal({
    title: `🔓 ${meta?.code || "考卷"} · 确认拆封开考？`,
    bodyHtml: `
      <div style="text-align:center;padding:6px 4px">
        <div style="width:52px;height:52px;margin:0 auto 10px;border-radius:14px;background:rgba(14,165,233,0.14);border:1px solid rgba(14,165,233,0.38);display:grid;place-items:center;font-size:24px">🔓</div>
        <p class="card-sub" style="line-height:1.7;margin:0 auto 12px">
          <strong>${esc(meta?.title || title)}</strong><br>
          ${eff.isExt ? (item.pdf ? "独立模拟卷已就绪。" : "拓展库考卷已就绪。") : `已到达开考时间（<strong>${esc(eff.openText)}</strong>）。`}拆封前请确认已备好空白草稿纸与答题卡，准备进入闭卷限时作答。
        </p>
        <div style="padding:10px 14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border)">
          <div style="font-size:16px;font-weight:800;color:var(--brand)">${totalScore} 分 / ${durationMin} 分钟</div>
          ${meta?.blueprint ? `<div class="card-sub" style="margin-top:4px">${esc(meta.blueprint)}</div>` : ""}
        </div>
        <p class="card-sub" style="margin-top:10px;font-size:11.5px">提示：「标准答案与逐题解析」仍保持独立锁定，需提交答题卡并批改录分完成后才解锁。</p>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn" data-close-modal>暂不拆封</button>
      <button type="button" class="btn pri" id="btnConfirmUnsealOnly">确认拆封查看原卷</button>
      <button type="button" class="btn ok" id="btnConfirmUnsealTimer">⏳ 拆封并启动 ${durationMin} 分钟计时</button>
    `,
    onMount(wrap, close) {
      const doUnseal = (startTimer) => {
        const u = lsGet(UNSEALED_KEY, {});
        u[origKey] = { unsealed: true, at: new Date().toISOString() };
        lsSet(UNSEALED_KEY, u);
        store.save();
        close();
        rerender();
        if (startTimer) {
          timerEngine.setPreset((durationMin || 180) * 60, `${meta?.code || title} 闭卷模考`, {
            modeId: durationMin === 180 ? "180m" : "custom",
            slotDisplay: `${meta?.code || title} (${eff.timeRange || `${durationMin}m`})`,
            viewMode: "exam"
          });
          timerEngine.start();
          showToast(`已拆封并启动 ${durationMin} 分钟闭卷计时`);
        } else {
          showToast(`已拆封 ${meta?.code || title}`);
        }
        openPaperViewer(origKey, title, false, item.pdf);
      };
      wrap.querySelector("#btnConfirmUnsealOnly").addEventListener("click", () => doUnseal(false));
      wrap.querySelector("#btnConfirmUnsealTimer").addEventListener("click", () => doUnseal(true));
    }
  });
}

// 答案独立门禁：绝不随时间解锁，必须 提交答题卡 + 完成批改录分 后开放
function openAnswerGate(item, rerender) {
  const { origKey, meta, title } = item;
  if (item.pdf && !isPaperUnsealed(origKey, item.eff)) {
    return showToast("请先确认拆封并完成模拟试卷，再提交答题卡和成绩");
  }
  if (item.eff.openAt > Date.now()) return showToast("本场考试尚未到开考时间，标准答案保持锁定。");
  const st = getAnswerLockStatus(item);
  if (st.unlocked) {
    return openPaperViewer(origKey, title, true, item.pdf);
  }
  openModal({
    title: `🔐 ${meta?.code || "考卷"} · 标准答案与解析已锁定`,
    bodyHtml: `
      <div style="text-align:center;padding:6px 4px">
        <div style="width:52px;height:52px;margin:0 auto 10px;border-radius:14px;background:var(--bg-subtle);border:1px solid var(--border);display:grid;place-items:center;font-size:24px">🔐</div>
        <p class="card-sub" style="line-height:1.7;margin:0 auto 12px">
          为保证闭卷实战质量，<strong>标准答案与逐题步骤解析不随时间自动解锁</strong>，必须同时完成以下两项条件后自动开放：
        </p>
        <div style="text-align:left;padding:12px 14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;font-size:13px">
          <div>① 提交答题卡：${st.hasSheet ? `<strong style="color:var(--ok)">✓ 已上传 / 确认交卷答题卡</strong>` : `<strong style="color:var(--danger)">✗ 尚未上传或确认答题卡</strong>`}</div>
          <div>② 批改与录分：${st.hasGraded ? `<strong style="color:var(--ok)">✓ 已完成批改录分</strong>` : `<strong style="color:var(--danger)">✗ 尚未完成批改或录分</strong>`}</div>
        </div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn" data-close-modal>继续闭卷作答</button>
      <button type="button" class="btn pri" id="btnAnsGoGrade">📝 去上传答题卡 / 批改录分</button>
    `,
    onMount(wrap, close) {
      wrap.querySelector("#btnAnsGoGrade").addEventListener("click", () => {
        close();
        openScoreAndAiModal(item, rerender);
      });
    }
  });
}

function openScoreAndAiModal(item, rerender) {
  const { origKey, date, sub, title, totalScore: maxScore } = item;
  const { recordDate, record, legacyDate } = getExamResult(item);
  const cur = record || {};
  let aiReport = cur.aiReport || "";
  let scoring = false;
  const aiCfg = lsGet("kaoyan28_ai_cfg_v37", { apiUrl: "", apiKey: "", model: "gpt-4o-mini" });

  openModal({
    title: `📝 交卷答题卡 · 录分与 AI 批改 · ${title}`,
    wide: true,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div class="grid-2">
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">卷面得分（满分 ${maxScore}）</span>
            <input id="inpExamScore" type="number" min="0" max="${maxScore}" class="input tabular" value="${cur.score != null ? cur.score : ""}" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">复盘备注</span>
            <input id="inpExamNote" type="text" class="input" value="${esc(cur.note || "")}" placeholder="记录卡壳题型或时间分配…" />
          </label>
        </div>

        <label style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px;font-weight:700;cursor:pointer">
          <input id="chkExamHasSheet" type="checkbox" ${cur.hasSheet ? "checked" : ""} />
          我已完成纸质/电子答题卡作答并交卷（或已在下方上传答题卡照片，保存后与得分共同解锁「标准答案」）
        </label>

        <div class="card" style="padding:12px;background:var(--bg-subtle)">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
            <strong style="font-size:13px">🤖 上传答题卡照片 &amp; 一键 AI 批改</strong>
            <button type="button" class="btn sm pri" id="btnRunAiGrade">✨ 开始 AI 批改</button>
          </div>
          <input id="inpAiPhotos" type="file" multiple accept="image/*" class="input" style="margin-bottom:8px" />
          <details>
            <summary class="card-sub" style="cursor:pointer">AI 接口配置（一次填写全站互通）</summary>
            <div class="grid-3" style="margin-top:8px">
              <input id="inpAiUrl" class="input" placeholder="API Base URL" value="${esc(aiCfg.apiUrl || "")}" />
              <input id="inpAiKey" type="password" class="input" placeholder="API Key" value="${esc(aiCfg.apiKey || "")}" />
              <input id="inpAiModel" class="input" placeholder="模型名" value="${esc(aiCfg.model || "gpt-4o-mini")}" />
            </div>
          </details>
          <pre id="aiReportBox" style="white-space:pre-wrap;font-size:12.5px;margin:8px 0 0">${esc(cur.aiReport || "")}</pre>
          ${gradeResultActions}
        </div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn" data-close-modal>取消</button><button type="button" class="btn pri" id="btnSaveExamScore">保存交卷与成绩</button>`,
    onMount(wrap, close) {
      const scoreInput = wrap.querySelector("#inpExamScore");
      const gradeButton = wrap.querySelector("#btnRunAiGrade");
      const refreshActions = bindGradeResultActions(wrap, () => {
        const value = scoreInput.valueAsNumber;
        const score = Number.isFinite(value) && value >= 0 && value <= maxScore ? value : null;
        if (scoring || (score == null && !aiReport.trim())) return null;
        return { title, subject: sub, date, score, maxScore, report: aiReport, note: wrap.querySelector("#inpExamNote").value };
      });
      scoreInput.addEventListener("input", refreshActions);
      wrap.querySelector("#inpAiPhotos").addEventListener("change", e => {
        if ((e.target.files || []).length > 0) {
          wrap.querySelector("#chkExamHasSheet").checked = true;
        }
      });

      wrap.querySelector("#btnSaveExamScore").addEventListener("click", () => {
        const val = wrap.querySelector("#inpExamScore").value;
        const score = val === "" ? null : Number(val);
        if (score != null && (!Number.isFinite(score) || score < 0 || score > maxScore)) {
          return showToast(`请输入 0–${maxScore} 范围内的分数`);
        }
        const photoCount = Math.max(cur.photoCount || 0, (wrap.querySelector("#inpAiPhotos").files || []).length);
        const hasSheet = wrap.querySelector("#chkExamHasSheet").checked || photoCount > 0;
        const dayEx = (store.state.exams[recordDate] ||= {});
        dayEx[sub] = {
          ...cur, examKey: origKey, examDate: date, title,
          score,
          note: wrap.querySelector("#inpExamNote").value,
          aiReport,
          hasSheet,
          photoCount,
          corrected: score != null,
          updatedAt: new Date().toISOString()
        };
        if (legacyDate && store.state.exams[legacyDate]?.[sub] === record) {
          delete store.state.exams[legacyDate][sub];
        }
        store.save();
        showToast(getAnswerLockStatus(item).unlocked ? "交卷与成绩已保存，标准答案已解锁！" : "成绩记录已保存");
        close();
        rerender();
      });

      gradeButton.addEventListener("click", async () => {
        const apiUrl = wrap.querySelector("#inpAiUrl").value.trim();
        const apiKey = wrap.querySelector("#inpAiKey").value.trim();
        const model = wrap.querySelector("#inpAiModel").value.trim() || "gpt-4o-mini";
        // P1-1 fix: field-level patchAI preserves extra config fields
        settingsService.patchAI({ apiUrl, apiKey, model });
        if (!apiUrl || !apiKey) return showToast("请先展开并填写 AI 接口地址与 API Key");

        const repBox = wrap.querySelector("#aiReportBox");
        scoring = true;
        gradeButton.disabled = true;
        refreshActions();
        repBox.textContent = "正在调用 AI 批改…";
        try {
          const files = Array.from(wrap.querySelector("#inpAiPhotos").files || []);
          const content = [{ type: "text", text: `请批改这份《${title}》（满分 ${maxScore} 分），给出逐题诊断、扣分原因与参考建议。` }];
          for (const f of files.slice(0, 4)) {
            const dataUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
            content.push({ type: "image_url", image_url: { url: dataUrl } });
          }
          const endpoint = apiUrl.replace(/\/+$/, "") + "/chat/completions";
          const res = await llmAdapter.chat({ apiUrl: endpoint, apiKey, model, messages: [{ role: "user", content }] });
          if (!res.ok) throw new Error(res.error || "AI 调用失败");
          const txt = res.content;
          if (typeof txt !== "string" || !txt.trim()) throw new Error("未返回批改内容");
          aiReport = txt;
          repBox.textContent = txt;
          if (files.length > 0) wrap.querySelector("#chkExamHasSheet").checked = true;
          showToast("AI 辅助诊断完成，请人工核对并填写确认分数后点「保存交卷与成绩」");
        } catch (e) {
          repBox.textContent = ["批改失败：" + e.message, aiReport].filter(Boolean).join("\n\n");
        } finally {
          scoring = false;
          gradeButton.disabled = false;
          refreshActions();
        }
      });
    }
  });
}

function buildDualLockButtons(item) {
  const { eff, meta, origKey } = item;
  const reached = eff.openAt <= 0 || Date.now() >= eff.openAt;
  const unsealed = isPaperUnsealed(origKey, eff);
  const ansSt = getAnswerLockStatus(item);

  let paperBtn = "";
  if (!meta && !item.isExt) {
    paperBtn = `<button type="button" class="btn sm ghost" data-open-paper="${esc(origKey)}" title="线下考场 / 纸质作答场次">🏛️ 线下考场</button>`;
  } else if (meta?.paperType === "real_shell") {
    paperBtn = `<button type="button" class="btn sm warn" data-open-paper="${esc(origKey)}">📜 真题实战壳</button>`;
  } else if (!reached) {
    paperBtn = `<button type="button" class="btn sm warn" data-open-paper="${esc(origKey)}" title="未到开考时间：${esc(eff.openText)}">🔒 试卷原题</button>`;
  } else if (!unsealed) {
    paperBtn = `<button type="button" class="btn sm soft" data-open-paper="${esc(origKey)}" title="已就绪，点击二次确认拆封">🔓 待确认拆封</button>`;
  } else {
    paperBtn = `<button type="button" class="btn sm ok" data-open-paper="${esc(origKey)}" title="已拆封，查看完整原卷">📄 查看试卷</button>`;
  }

  const ansBtn = (!meta && !item.isExt) || meta?.paperType === "real_shell"
    ? ""
    : (ansSt.unlocked
      ? `<button type="button" class="btn sm ok" data-open-ans="${esc(origKey)}" title="已完成交卷与批改，查看标准答案">🔑 标准答案</button>`
      : `<button type="button" class="btn sm" data-open-ans="${esc(origKey)}" title="提交答题卡并批改录分后解锁">🔒 标准答案</button>`);

  const reschedBtn = item.pdf ? "" : `<button type="button" class="btn sm ghost" data-resched="${esc(origKey)}" title="调整考试日期/时段（同步每日任务与解锁时间）">${eff.moved ? `📅 已改 ${esc(eff.date.slice(5))}` : "📅 改期"}</button>`;
  const gradeBtn = item.pdf && !unsealed ? "" : `<button type="button" class="btn sm pri" data-score="${esc(origKey)}">📝 录分 / AI批改</button>`;

  return `${paperBtn}${ansBtn}${reschedBtn}${gradeBtn}`;
}

export function isPracticeExam(item) {
  return item?.collection === "swu844" && Boolean(item.answerUrl);
}

function makePracticeExam(pdf) {
  const date = "ext-practice-" + pdf.id;
  const origKey = date + "__signal";
  const eff = getEffectiveExamSchedule(origKey, date, "180 分钟", pdf.title);
  return {
    origKey, origDate: date, date, eff, sub: "signal", title: pdf.title,
    durationMin: 180, totalScore: pdf.totalScore, isExt: true, pdf
  };
}

export function practiceExamButtons(pdf) {
  const item = makePracticeExam(pdf);
  const score = getExamResult(item).record?.score;
  return (score == null ? "" : `<span class="badge ok tabular">已录 ${esc(score)}/${item.totalScore}</span>`) + buildDualLockButtons(item);
}

export function openPracticeExam(pdf, action = "paper", rerender = () => {}) {
  const item = makePracticeExam(pdf);
  if (action === "answer") return openAnswerGate(item, rerender);
  if (action === "grade") {
    if (isPaperUnsealed(item.origKey, item.eff)) {
      return openScoreAndAiModal(item, rerender);
    }
    return;
  }
  return openPaperGate(item, rerender);
}

export function renderStandardExamsPage(host, navigate) {
  const all = collectStandardExams();
  const byKey = new Map(all.map(x => [x.origKey, x]));
  const rerender = () => renderStandardExamsPage(host, navigate);

  const subCounts = { all: all.length, math: 0, signal: 0, english: 0, politics: 0, general: 0 };
  for (const x of all) {
    const k = subCounts[x.sub] != null ? x.sub : "general";
    subCounts[k]++;
  }

  host.innerHTML = `
    <div class="card tone-peach">
      <div class="card-hd" style="margin-bottom:10px">
        <div>
          <h2 class="card-title">📝 3小时标准考卷（${all.length} 场正式排期 · 双锁保护）</h2>
          <p class="card-sub">原题到点二次确认拆封 · 标准答案交卷批改后解锁 · 改期/顺延与每日任务实时联动</p>
        </div>
        <span id="stdCountBadge" class="badge ok tabular">显示 ${all.length} / ${all.length} 场</span>
      </div>

      <div class="filter-toolbar">
        <div class="filter-row">
          <span class="filter-lbl">分科</span>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${stdState.sub === "all" ? "is-active" : ""}" data-ssub="all">全部 (${subCounts.all})</button>
            <button type="button" class="pill-tab ${stdState.sub === "math" ? "is-active" : ""}" data-ssub="math">数学二 (${subCounts.math})</button>
            <button type="button" class="pill-tab ${stdState.sub === "signal" ? "is-active" : ""}" data-ssub="signal">844信号 (${subCounts.signal})</button>
            <button type="button" class="pill-tab ${stdState.sub === "english" ? "is-active" : ""}" data-ssub="english">英语二 (${subCounts.english})</button>
            ${subCounts.politics ? `<button type="button" class="pill-tab ${stdState.sub === "politics" ? "is-active" : ""}" data-ssub="politics">政治 (${subCounts.politics})</button>` : ""}
            ${subCounts.general ? `<button type="button" class="pill-tab ${stdState.sub === "general" ? "is-active" : ""}" data-ssub="general">通用 (${subCounts.general})</button>` : ""}
          </div>
        </div>
        <div class="filter-row">
          <span class="filter-lbl">阶段</span>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${stdState.stage === "all" ? "is-active" : ""}" data-ef="all">全部阶段</button>
            <button type="button" class="pill-tab ${stdState.stage === "r1" ? "is-active" : ""}" data-ef="r1">一轮基础</button>
            <button type="button" class="pill-tab ${stdState.stage === "r1b" ? "is-active" : ""}" data-ef="r1b">二轮基础</button>
            <button type="button" class="pill-tab ${stdState.stage === "r2" ? "is-active" : ""}" data-ef="r2">强化</button>
            <button type="button" class="pill-tab ${stdState.stage === "r3a" ? "is-active" : ""}" data-ef="r3a">真题三轮</button>
            <button type="button" class="pill-tab ${stdState.stage === "r3" ? "is-active" : ""}" data-ef="r3">冲刺模考</button>
          </div>
        </div>
        <div class="filter-row">
          <span class="filter-lbl">筛选</span>
          <select id="selStdStatus" class="select" style="padding:5px 9px;font-size:12px">
            <option value="all" ${stdState.status === "all" ? "selected" : ""}>全部状态</option>
            <option value="unsealed" ${stdState.status === "unsealed" ? "selected" : ""}>已拆封</option>
            <option value="sealed" ${stdState.status === "sealed" ? "selected" : ""}>未拆封 / 封存中</option>
            <option value="ans_open" ${stdState.status === "ans_open" ? "selected" : ""}>答案已解锁</option>
            <option value="scored" ${stdState.status === "scored" ? "selected" : ""}>已录分</option>
            <option value="unscored" ${stdState.status === "unscored" ? "selected" : ""}>未录分</option>
          </select>
          <input id="inpStdSearch" class="input" style="flex:1;min-width:200px;padding:5px 10px" placeholder="搜索卷名、年份或日期（如 2018 / 高数一轮 / 真题）…" value="${esc(stdState.q)}" />
          <button type="button" id="btnStdReset" class="btn sm ghost hidden">重置筛选</button>
        </div>
      </div>

      ${stdState._focused ? `
        <div id="stdFocusBanner" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;margin-bottom:10px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border-strong);font-size:12.5px">
          <span>🎯 已定位到指定考卷（<code>${esc(stdState.q)}</code>）</span>
          <button type="button" id="btnStdShowAll" class="btn sm pri">显示全部 ${all.length} 场考卷</button>
        </div>
      ` : ""}

      <div id="stdExamList" class="task-list"></div>
    </div>
  `;

  const renderList = () => {
    const q = stdState.q.trim().toLowerCase();
    const filtered = all.filter(ex => {
      const subCls = ex.sub === "math" || ex.sub === "signal" || ex.sub === "english" || ex.sub === "politics" ? ex.sub : "general";
      if (stdState.sub !== "all" && subCls !== stdState.sub) return false;
      if (!matchStdStage(ex.phase, stdState.stage)) return false;
      const rec = getExamResult(ex).record;
      const unsealed = isPaperUnsealed(ex.origKey, ex.eff);
      const ansSt = getAnswerLockStatus(ex);
      if (stdState.status === "unsealed" && !unsealed) return false;
      if (stdState.status === "sealed" && unsealed) return false;
      if (stdState.status === "ans_open" && !ansSt.unlocked) return false;
      if (stdState.status === "scored" && rec?.score == null) return false;
      if (stdState.status === "unscored" && rec?.score != null) return false;
      if (q && !`${ex.origKey} ${ex.meta?.code || ""} ${ex.date} ${ex.timeRange} ${ex.title} ${ex.phase} ${ex.detail || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const badge = host.querySelector("#stdCountBadge");
    if (badge) badge.textContent = `显示 ${filtered.length} / ${all.length} 场`;
    const isDirty = stdState.sub !== "all" || stdState.stage !== "all" || stdState.status !== "all" || Boolean(q);
    host.querySelector("#btnStdReset")?.classList.toggle("hidden", !isDirty);

    const listEl = host.querySelector("#stdExamList");
    if (!listEl) return;
    listEl.innerHTML = filtered.length ? filtered.map(ex => {
      const rec = getExamResult(ex).record;
      const subCls = ex.sub === "math" || ex.sub === "signal" || ex.sub === "english" || ex.sub === "politics" ? ex.sub : "general";
      return `
        <div class="task-card sub-${subCls}">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
            <div style="min-width:0;flex:1">
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;align-items:center">
                <span class="badge tabular">${ex.date} ${esc(ex.timeRange)}</span>
                <span class="badge ${subCls}">${SUBJECT_META[subCls]?.short || ex.sub}</span>
                <span class="badge">${esc(ex.phase)}</span>
                ${ex.eff.moved ? `<span class="badge politics">已随计划改期</span>` : ""}
                ${rec?.score != null ? `<span class="badge ok tabular">已录 ${rec.score}/${ex.totalScore}</span>` : ""}
              </div>
              <div class="task-title">${esc(ex.title)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              ${buildDualLockButtons(ex)}
            </div>
          </div>
        </div>
      `;
    }).join("") : `<div style="text-align:center;padding:32px;color:var(--text-muted)">暂无符合筛选条件的考卷，试试放宽条件或清空搜索词。</div>`;

    listEl.querySelectorAll("[data-open-paper]").forEach(b => b.addEventListener("click", () => {
      const it = byKey.get(b.dataset.openPaper);
      if (it) openPaperGate(it, rerender, navigate);
    }));
    listEl.querySelectorAll("[data-open-ans]").forEach(b => b.addEventListener("click", () => {
      const it = byKey.get(b.dataset.openAns);
      if (it) openAnswerGate(it, rerender);
    }));
    listEl.querySelectorAll("[data-resched]").forEach(b => b.addEventListener("click", () => {
      const it = byKey.get(b.dataset.resched);
      if (it) openReschedModal(it, rerender);
    }));
    listEl.querySelectorAll("[data-score]").forEach(b => b.addEventListener("click", () => {
      const it = byKey.get(b.dataset.score);
      if (it) openScoreAndAiModal(it, rerender);
    }));
  };

  renderList();
  host.querySelectorAll("[data-ssub]").forEach(b => b.addEventListener("click", () => {
    stdState.sub = b.dataset.ssub;
    host.querySelectorAll("[data-ssub]").forEach(x => x.classList.toggle("is-active", x.dataset.ssub === stdState.sub));
    renderList();
  }));
  host.querySelectorAll("[data-ef]").forEach(b => b.addEventListener("click", () => {
    stdState.stage = b.dataset.ef;
    host.querySelectorAll("[data-ef]").forEach(x => x.classList.toggle("is-active", x.dataset.ef === stdState.stage));
    renderList();
  }));
  host.querySelector("#selStdStatus").addEventListener("change", e => { stdState.status = e.target.value; renderList(); });
  host.querySelector("#inpStdSearch").addEventListener("input", e => { stdState.q = e.target.value; stdState._focused = false; host.querySelector("#stdFocusBanner")?.remove(); renderList(); });
  const resetStd = () => {
    stdState = { sub: "all", stage: "all", status: "all", q: "", _focused: false };
    rerender();
  };
  host.querySelector("#btnStdReset").addEventListener("click", resetStd);
  host.querySelector("#btnStdShowAll")?.addEventListener("click", resetStd);

  // 到点自动刷新锁定状态（每 15 秒检查是否有考卷刚刚到达开考时间）
  if (stdUnlockWatcher) { clearInterval(stdUnlockWatcher); stdUnlockWatcher = null; }
  let lockedCount = all.filter(ex => ex.eff.openAt > Date.now()).length;
  if (lockedCount > 0) {
    stdUnlockWatcher = setInterval(() => {
      if (!host.isConnected) { clearInterval(stdUnlockWatcher); stdUnlockWatcher = null; return; }
      const nowLocked = all.filter(ex => ex.eff.openAt > Date.now()).length;
      if (nowLocked !== lockedCount) {
        lockedCount = nowLocked;
        renderList();
      }
    }, 15000);
  }
}

export function renderExtExamsPage(host, navigate) {
  const rawList = Array.isArray(window.__EXT_EXAMS__) ? window.__EXT_EXAMS__ : [];
  const extList = rawList.map(item => {
    const t = item.task;
    const origKey = `${item.date}__${t.id}`;
    const meta = getVaultMeta(origKey);
    const eff = getEffectiveExamSchedule(origKey, item.date, t.exam_slot_hint || "08:30-11:30", t.title);
    return {
      origKey,
      origDate: item.date,
      date: eff.date,
      timeRange: eff.timeRange,
      eff,
      meta,
      phase: item.phase,
      sub: t.id,
      paperType: t.paper_type,
      title: t.title,
      durationMin: meta?.durationMin || 180,
      totalScore: meta?.totalScore || t.exam_total_score || 150,
      isExt: true
    };
  });
  const byKey = new Map(extList.map(x => [x.origKey, x]));
  const rerender = () => renderExtExamsPage(host, navigate);

  const mathCnt = extList.filter(x => x.sub === "math").length;
  const sigCnt = extList.filter(x => x.sub === "signal").length;
  const realCnt = extList.filter(x => x.sub === "math" && x.paperType === "real_pdf").length;
  const mSimCnt = extList.filter(x => x.sub === "math" && x.paperType === "mock").length;

  host.innerHTML = `
    <div class="card tone-indigo">
      <div class="card-hd" style="margin-bottom:10px">
        <div>
          <h2 class="card-title">🗂️ 考卷拓展库（${extList.length} 套独立专页 · 双锁保护）</h2>
          <p class="card-sub">早年数二真题 + 20 套数二原创模拟 + 20 套西大 844 模拟 · 二次确认拆封 / 交卷批改后解锁答案 / 支持改期排入每日计划</p>
        </div>
        <span id="extCountBadge" class="badge ok tabular">显示 ${extList.length} / ${extList.length} 套</span>
      </div>

      <div class="filter-toolbar">
        <div class="filter-row">
          <span class="filter-lbl">分科</span>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${extState.sub === "all" ? "is-active" : ""}" data-xsub="all">全部科目 (${extList.length})</button>
            <button type="button" class="pill-tab ${extState.sub === "math" ? "is-active" : ""}" data-xsub="math">数学二 (${mathCnt})</button>
            <button type="button" class="pill-tab ${extState.sub === "signal" ? "is-active" : ""}" data-xsub="signal">844信号 (${sigCnt})</button>
          </div>
        </div>
        <div class="filter-row">
          <span class="filter-lbl">分类</span>
          <div class="pill-tabs">
            <button type="button" class="pill-tab ${extState.cat === "all" ? "is-active" : ""}" data-xf="all">全部分类</button>
            <button type="button" class="pill-tab ${extState.cat === "math_real" ? "is-active" : ""}" data-xf="math_real">数二早年真题 (${realCnt})</button>
            <button type="button" class="pill-tab ${extState.cat === "math_sim" ? "is-active" : ""}" data-xf="math_sim">数二原创模拟 (${mSimCnt})</button>
            <button type="button" class="pill-tab ${extState.cat === "sig_sim" ? "is-active" : ""}" data-xf="sig_sim">西大 844 模拟 (${sigCnt})</button>
          </div>
        </div>
        <div class="filter-row">
          <span class="filter-lbl">筛选</span>
          <select id="selExtStatus" class="select" style="padding:5px 9px;font-size:12px">
            <option value="all" ${extState.status === "all" ? "selected" : ""}>全部状态</option>
            <option value="unsealed" ${extState.status === "unsealed" ? "selected" : ""}>已拆封</option>
            <option value="sealed" ${extState.status === "sealed" ? "selected" : ""}>未拆封</option>
            <option value="ans_open" ${extState.status === "ans_open" ? "selected" : ""}>答案已解锁</option>
            <option value="scored" ${extState.status === "scored" ? "selected" : ""}>已录分</option>
            <option value="unscored" ${extState.status === "unscored" ? "selected" : ""}>未录分</option>
          </select>
          <input id="inpExtSearch" class="input" style="flex:1;min-width:200px;padding:5px 10px" placeholder="搜索年份、套号或卷名（如 1987 / 2005 / 模拟）…" value="${esc(extState.q)}" />
          <button type="button" id="btnExtReset" class="btn sm ghost hidden">重置筛选</button>
        </div>
      </div>

      ${extState._focused ? `
        <div id="extFocusBanner" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;margin-bottom:10px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border-strong);font-size:12.5px">
          <span>🎯 已定位到指定拓展考卷（<code>${esc(extState.q)}</code>）</span>
          <button type="button" id="btnExtShowAll" class="btn sm pri">显示全部 ${extList.length} 套考卷</button>
        </div>
      ` : ""}

      <div id="extExamList" class="task-list"></div>
    </div>
  `;

  const renderList = () => {
    const q = extState.q.trim().toLowerCase();
    const filtered = extList.filter(item => {
      if (extState.sub !== "all" && item.sub !== extState.sub) return false;
      if (extState.cat === "math_real" && !(item.sub === "math" && item.paperType === "real_pdf")) return false;
      if (extState.cat === "math_sim" && !(item.sub === "math" && item.paperType === "mock")) return false;
      if (extState.cat === "sig_sim" && item.sub !== "signal") return false;
      const rec = getExamResult(item).record;
      const unsealed = isPaperUnsealed(item.origKey, item.eff);
      const ansSt = getAnswerLockStatus(item);
      if (extState.status === "unsealed" && !unsealed) return false;
      if (extState.status === "sealed" && unsealed) return false;
      if (extState.status === "ans_open" && !ansSt.unlocked) return false;
      if (extState.status === "scored" && rec?.score == null) return false;
      if (extState.status === "unscored" && rec?.score != null) return false;
      if (q && !`${item.origKey} ${item.meta?.code || ""} ${item.title} ${item.phase} ${item.date}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const badge = host.querySelector("#extCountBadge");
    if (badge) badge.textContent = `显示 ${filtered.length} / ${extList.length} 套`;
    const isDirty = extState.sub !== "all" || extState.cat !== "all" || extState.status !== "all" || Boolean(q);
    host.querySelector("#btnExtReset")?.classList.toggle("hidden", !isDirty);

    const listEl = host.querySelector("#extExamList");
    if (!listEl) return;
    listEl.innerHTML = filtered.length ? filtered.map(item => {
      const rec = getExamResult(item).record;
      return `
        <div class="task-card sub-${esc(item.sub)}">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
            <div style="min-width:0;flex:1">
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;align-items:center">
                <span class="badge ${esc(item.sub)}">${SUBJECT_META[item.sub]?.short || item.sub}</span>
                <span class="badge">${esc(item.phase)}</span>
                ${item.eff.moved ? `<span class="badge politics tabular">已排期 ${esc(item.date)} ${esc(item.timeRange)}</span>` : ""}
                ${rec?.score != null ? `<span class="badge ok tabular">已录 ${rec.score}/${item.totalScore}</span>` : ""}
              </div>
              <div class="task-title">${esc(item.title)}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              ${buildDualLockButtons(item)}
            </div>
          </div>
        </div>
      `;
    }).join("") : `<div style="text-align:center;padding:32px;color:var(--text-muted)">暂无符合筛选条件的拓展考卷，试试放宽条件或清空搜索词。</div>`;

    listEl.querySelectorAll("[data-open-paper]").forEach(b => b.addEventListener("click", () => {
      const it = byKey.get(b.dataset.openPaper);
      if (it) openPaperGate(it, rerender, navigate);
    }));
    listEl.querySelectorAll("[data-open-ans]").forEach(b => b.addEventListener("click", () => {
      const it = byKey.get(b.dataset.openAns);
      if (it) openAnswerGate(it, rerender);
    }));
    listEl.querySelectorAll("[data-resched]").forEach(b => b.addEventListener("click", () => {
      const it = byKey.get(b.dataset.resched);
      if (it) openReschedModal(it, rerender);
    }));
    listEl.querySelectorAll("[data-score]").forEach(b => b.addEventListener("click", () => {
      const it = byKey.get(b.dataset.score);
      if (it) openScoreAndAiModal(it, rerender);
    }));
  };

  renderList();
  host.querySelectorAll("[data-xsub]").forEach(b => b.addEventListener("click", () => {
    extState.sub = b.dataset.xsub;
    host.querySelectorAll("[data-xsub]").forEach(x => x.classList.toggle("is-active", x.dataset.xsub === extState.sub));
    renderList();
  }));
  host.querySelectorAll("[data-xf]").forEach(b => b.addEventListener("click", () => {
    extState.cat = b.dataset.xf;
    host.querySelectorAll("[data-xf]").forEach(x => x.classList.toggle("is-active", x.dataset.xf === extState.cat));
    renderList();
  }));
  host.querySelector("#selExtStatus").addEventListener("change", e => { extState.status = e.target.value; renderList(); });
  host.querySelector("#inpExtSearch").addEventListener("input", e => { extState.q = e.target.value; extState._focused = false; host.querySelector("#extFocusBanner")?.remove(); renderList(); });
  const resetExt = () => {
    extState = { sub: "all", cat: "all", status: "all", q: "", _focused: false };
    rerender();
  };
  host.querySelector("#btnExtReset").addEventListener("click", resetExt);
  host.querySelector("#btnExtShowAll")?.addEventListener("click", resetExt);
}
