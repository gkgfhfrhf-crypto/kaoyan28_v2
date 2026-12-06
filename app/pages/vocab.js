/* 28考研全周期打卡 · 6026 单词中心（竖排各词性首义高亮 + ★标星 + 快捷键 + 盲听拼写 + 站内9档滚动PDF） */
import { ensureVocabData } from "../core/data-loader.js";
import { getDailyVocabPlan, lsGet, lsSet, store, VOCAB_MARKS_KEY, VOCAB_SRS_KEY } from "../core/storage.js";
import { openPdfReader, showToast } from "../core/modal.js";
import { addDays, esc, speakWord, todayIso } from "../core/utils.js";

let vState = {
  scope: "daily", // daily | all
  mode: "study",  // study | dict | browse
  reveal: false,
  history: [],
  backIdx: -1,
  search: "",
  cat: "all",
  dictFeedback: "",
  sessionSkipped: new Set(),
  sessionRetry: [],
  sessionKey: ""
};
let vocabKeyHandler = null;

export function openDailyVocabSession() {
  vState.scope = "daily";
  vState.mode = "study";
}

function syncSession(plan) {
  const key = vState.scope === "daily" && plan ? `daily:${plan.dayNo}` : "all";
  if (vState.sessionKey === key) return;
  vState.sessionKey = key;
  vState.reveal = false;
  vState.history = [];
  vState.backIdx = -1;
  vState.dictFeedback = "";
  vState.sessionSkipped.clear();
  vState.sessionRetry = [];
}

export function openDailyVocabPdf(date, dayNo = getDailyVocabPlan(date)?.dayNo) {
  const todayDayNo = getDailyVocabPlan(date)?.dayNo || 0;
  if (!Number.isInteger(dayNo) || dayNo < 1 || dayNo > 40) return;
  const first = (dayNo - 1) * 4 + 1;
  return openPdfReader({
    src: `./assets/study/vocabulary/day-${dayNo}.pdf`,
    title: `Day ${dayNo}（单元 ${first}–${first + 3}）重点单词 PDF`,
    pdfKey: `vocab_day_${dayNo}`,
    legacyPdfKey: todayDayNo === dayNo ? `vocab::${date}` : "",
    vocabNav: { kind: "day", dayNo, unitNo: 0, catId: "all", todayDayNo }
  });
}

function renderPosMeanings(word, rawMeaning, marks) {
  const txt = String(rawMeaning || "").trim();
  if (!txt) return `<div class="vocab-pos-row"><span>（暂无释义）</span></div>`;
  const parts = txt.split(/(?=(?:n|v|vt|vi|adj|adv|prep|conj|pron|art|num|int|aux)\.\s*)/i).map(s => s.trim()).filter(Boolean);
  const wordMarks = marks[word] || {};

  return parts.map((seg, pIdx) => {
    const m = seg.match(/^([a-z.&/]+\.)\s*(.*)$/i);
    const pos = m ? m[1] : "";
    const body = m ? m[2] : seg;
    const senses = body.split(/[；;]/).map(s => s.trim()).filter(Boolean);
    const senseHtml = senses.map((s, sIdx) => {
      const k = `${pIdx}_${sIdx}`;
      const isCore = sIdx === 0 || Boolean(wordMarks[k]);
      return `
        <span class="${isCore ? "vocab-sense-core" : ""}">${esc(s)}</span>
        <button type="button" class="vocab-sense-star ${wordMarks[k] ? "is-marked" : ""}" data-star="${esc(word)}|${k}" title="标星重点释义">★</button>
      `;
    }).join("； ");
    return `
      <div class="vocab-pos-row">
        ${pos ? `<span class="vocab-pos-tag">${esc(pos)}</span>` : ""}
        <div style="flex:1;line-height:1.7">${senseHtml}</div>
      </div>
    `;
  }).join("");
}

export async function renderVocabPage(host) {
  host.innerHTML = `<div class="card" style="text-align:center;padding:40px">正在加载 6026 核心词库…</div>`;
  let data;
  try {
    data = await ensureVocabData();
  } catch (e) {
    host.innerHTML = `<div class="card" style="text-align:center;padding:40px">词库加载失败：${esc(e.message)}</div>`;
    return;
  }

  const date = store.state.selectedDate;
  const plan = getDailyVocabPlan(date);
  syncSession(plan);

  const srs = lsGet(VOCAB_SRS_KEY, {});
  const marks = lsGet(VOCAB_MARKS_KEY, {});
  const rowMap = new Map(data.rows.map(r => [r[0], r]));
  const today = todayIso();

  let queue = [];
  if (vState.scope === "daily" && plan) {
    const units = data.units.slice(plan.start, plan.end);
    const retrySet = new Set(vState.sessionRetry);
    for (const u of units) {
      for (const w of u.words) {
        const rec = srs[w.word];
        if (rec?.mastered) continue;
        if (vState.sessionSkipped.has(w.word)) continue;
        if (rec?.due && rec.due > today && !retrySet.has(w.word)) continue;
        const r = rowMap.get(w.word);
        if (r && !retrySet.has(w.word)) queue.push(r);
      }
    }
    for (const rw of vState.sessionRetry) {
      if (!srs[rw]?.mastered && !vState.sessionSkipped.has(rw)) {
        const r = rowMap.get(rw);
        if (r) queue.push(r);
      }
    }
  } else {
    const available = data.rows.filter(row => {
      const word = row[0];
      if (vState.cat !== "all" && row[3] !== vState.cat) return false;
      if (srs[word]?.mastered || vState.sessionSkipped.has(word)) return false;
      return !srs[word]?.due || srs[word].due <= today;
    });
    const retrySet = new Set(vState.sessionRetry);
    const retries = available.filter(row => retrySet.has(row[0]));
    queue = [...available.filter(row => !retrySet.has(row[0])).slice(0, Math.max(1, 60 - retries.length)), ...retries];
  }

  const curRow = (vState.backIdx >= 0 && vState.history[vState.backIdx]) ? vState.history[vState.backIdx] : queue[0];
  const masteredCnt = Object.values(srs).filter(x => x?.mastered).length;

  host.innerHTML = `
    <div class="card tone-indigo">
      <div class="card-hd">
        <div>
          <h2 class="card-title">📚 6026 核心词库中心</h2>
          <p class="card-sub">总词量 ${data.rows.length} · 已斩 ${masteredCnt} · 各词性首义高亮 + 竖排释义</p>
        </div>
        <div class="pill-tabs">
          ${plan ? `<button type="button" class="pill-tab ${vState.scope === "daily" ? "is-active" : ""}" data-vscope="daily">当天四单元 (${plan.start + 1}–${plan.end})</button>` : ""}
          <button type="button" class="pill-tab ${(vState.scope === "all" || !plan) ? "is-active" : ""}" data-vscope="all">全库自由刷</button>
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:14px">
        <div class="pill-tabs">
          <button type="button" class="pill-tab ${vState.mode === "study" ? "is-active" : ""}" data-vmode="study">闪卡背词</button>
          <button type="button" class="pill-tab ${vState.mode === "dict" ? "is-active" : ""}" data-vmode="dict">🎧 听写跟读</button>
          <button type="button" class="pill-tab ${vState.mode === "browse" ? "is-active" : ""}" data-vmode="browse">🔍 词库检索</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${plan ? `<button type="button" class="btn sm soft" id="btnOpenDayPdf">📄 打开当天重点 PDF (Day ${plan.dayNo})</button>` : ""}
          <button type="button" class="btn sm" id="btnOpenAllPdf">📕 打开全库 6026 PDF</button>
          <button type="button" class="btn sm" id="btnTogglePdfDir">📑 全部 Day 1–40 / 单元目录 ▾</button>
        </div>
      </div>

      <div id="vocabPdfDir" class="hidden" style="margin-bottom:14px;padding:12px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border)">
        <div style="font-size:12px;font-weight:700;margin-bottom:8px">📅 40天循环重点 PDF 目录（对应 1–160 单元，点开即站内阅读/批注）</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:6px;max-height:220px;overflow-y:auto">
          ${Array.from({ length: 40 }, (_, i) => {
            const dNo = i + 1;
            const uStart = i * 4 + 1;
            const uEnd = uStart + 3;
            const isCur = plan && plan.dayNo === dNo;
            return `<button type="button" class="btn sm ${isCur ? "pri" : ""}" style="justify-content:space-between" data-day-pdf="${dNo}"><span>Day ${dNo}</span><span class="card-sub" style="${isCur ? "color:#fff" : ""}">单元 ${uStart}–${uEnd}</span></button>`;
          }).join("")}
        </div>
        <details style="margin-top:12px">
          <summary>按词频分类与单元查找 PDF</summary>
          ${data.groups.map(group => `
            <details style="margin:8px 0">
              <summary>${esc(group.label)}</summary>
              <div class="row" style="margin-top:6px;flex-wrap:wrap">
                <button type="button" class="btn sm soft" data-vocab-category-pdf="${esc(group.id)}">打开${esc(group.label)} PDF</button>
                ${data.units.filter(unit => unit.category === group.id).map(unit => `
                  <button type="button" class="btn sm" data-vocab-unit-pdf="${unit.number}">单元 ${unit.number}</button>
                `).join("")}
              </div>
            </details>
          `).join("")}
        </details>
      </div>

      ${vState.mode === "browse" ? `
        <div style="display:flex;gap:8px;margin-bottom:12px">
          <input id="inpVocabSearch" class="input" style="flex:1" placeholder="输入英文单词或中文释义搜索…" value="${esc(vState.search)}" />
        </div>
        <div id="vocabBrowseList" class="task-list" style="max-height:480px;overflow-y:auto"></div>
      ` : (curRow ? `
        <div class="vocab-stage" id="vocabStageRoot">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="badge english">${esc(curRow[3])}</span>
            <span class="card-sub tabular">当前队列剩余 ${queue.length} 词</span>
          </div>
          ${vState.mode === "dict" && !vState.reveal ? `
            <div class="vocab-word" style="letter-spacing:3px;color:var(--brand)">${esc(curRow[0][0] + " " + "_ ".repeat(Math.max(1, curRow[0].length - 2)) + (curRow[0].length > 1 ? curRow[0].slice(-1) : ""))}</div>
            <div class="card-sub" style="margin-bottom:8px;color:var(--text-main)">${esc(curRow[2])}</div>
          ` : `<div class="vocab-word">${esc(curRow[0])}</div>`}
          <div style="display:flex;justify-content:center;gap:8px;margin-bottom:10px">
            <button type="button" class="btn sm" data-speak="${esc(curRow[0])}">🔊 朗读</button>
            <button type="button" class="btn sm pri" id="btnVocabFlip">${vState.reveal ? (vState.mode === "dict" ? "隐藏拼写" : "隐藏释义") : (vState.mode === "dict" ? "查看正确拼写 (空格)" : "显示中文释义 (空格)")}</button>
          </div>
          ${vState.mode === "dict" ? `
            <div style="display:flex;justify-content:center;gap:6px;margin:8px auto;max-width:360px">
              <input id="inpDict" class="input" style="flex:1;text-align:center" placeholder="盲听拼写后按回车核对…" autocomplete="off" spellcheck="false" />
              <button type="button" class="btn sm pri" id="btnCheckDict">核对</button>
            </div>
            ${vState.dictFeedback ? `<div style="font-size:13px;font-weight:700;margin-top:4px;color:${vState.dictFeedback.startsWith("✅") ? "var(--ok)" : "var(--danger)"}">${esc(vState.dictFeedback)}</div>` : ""}
          ` : ""}
          ${vState.reveal ? `<div class="vocab-meanings">${renderPosMeanings(curRow[0], curRow[2], marks)}</div>` : ""}
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:16px">
            <button type="button" class="btn sm" id="btnVocabPrev" ${vState.history.length ? "" : "disabled"}>← 上一个</button>
            <button type="button" class="btn sm danger" data-rate="1">1 不认识</button>
            <button type="button" class="btn sm warn" data-rate="2">2 模糊</button>
            <button type="button" class="btn sm ok" data-rate="3">3 认识</button>
            <button type="button" class="btn sm soft" data-rate="4">4 ✓ 已斩词</button>
          </div>
        </div>
      ` : `<div style="text-align:center;padding:40px">🎉 当前队列已全部过完！ <button type="button" class="btn sm pri" id="btnResetSessionQueue" style="margin-left:8px">再刷一遍未斩词</button></div>`)}
    </div>

    <!-- 底部双栏伴学区：背词统计与标星难词 + 今日四单元分布与快捷键 -->
    <div class="grid-2">
      <div class="card tone-mint">
        <div class="card-hd" style="margin-bottom:10px">
          <div>
            <h3 class="card-title">📊 6026 词库推进看板</h3>
            <p class="card-sub">每 40 天完整覆盖 160 单元（每日 4 单元循环巩固）</p>
          </div>
          <span class="badge ok tabular">${((masteredCnt / Math.max(1, data.rows.length)) * 100).toFixed(1)}%</span>
        </div>
        <div class="grid-3" style="margin-bottom:12px">
          <div class="kpi-card" style="padding:10px 12px">
            <div class="kpi-label">已斩掌握</div>
            <div class="kpi-val tabular" style="font-size:19px;color:var(--ok)">${masteredCnt}</div>
          </div>
          <div class="kpi-card" style="padding:10px 12px">
            <div class="kpi-label">当前队列</div>
            <div class="kpi-val tabular" style="font-size:19px;color:var(--brand)">${queue.length}</div>
          </div>
          <div class="kpi-card" style="padding:10px 12px">
            <div class="kpi-label">★ 标星词条</div>
            <div class="kpi-val tabular" style="font-size:19px;color:var(--english)">${Object.values(marks).filter(m => Object.values(m || {}).some(Boolean)).length}</div>
          </div>
        </div>
        <div class="soft-progress-track"><div class="soft-progress-fill" style="width:${Math.min(100, Math.round((masteredCnt / Math.max(1, data.rows.length)) * 100))}%"></div></div>
        <div style="margin-top:12px">
          <div class="card-sub" style="margin-bottom:6px">★ 已标星重点释义词（点击朗读）：</div>
          <div class="row" style="gap:6px">
            ${(() => {
              const starred = Object.entries(marks).filter(([, m]) => Object.values(m || {}).some(Boolean)).map(([w]) => w).slice(0, 14);
              return starred.length
                ? starred.map(w => `<button type="button" class="btn sm soft" data-speak="${esc(w)}">★ ${esc(w)}</button>`).join("")
                : `<span class="card-sub">翻看释义后点右侧 ☆ 可收藏高频熟词僻义，方便集中复查。</span>`;
            })()}
          </div>
        </div>
      </div>

      <div class="card tone-amber">
        <div class="card-hd" style="margin-bottom:10px">
          <div>
            <h3 class="card-title">📅 今日四单元分布 &amp; 快捷键</h3>
            <p class="card-sub">${plan ? `当前第 ${plan.round} 轮 · Day ${plan.dayNo}（单元 ${plan.start + 1}–${plan.end}）` : "全库自由刷词模式"}</p>
          </div>
        </div>
        ${plan ? `
          <div class="grid-2" style="margin-bottom:12px">
            ${[0, 1, 2, 3].map(off => {
              const uNo = plan.start + off + 1;
              const uWords = data.units[plan.start + off]?.words || [];
              const uDone = uWords.filter(w => srs[w.word]?.mastered).length;
              return `
                <div class="kpi-card" style="padding:10px 12px">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <strong style="font-size:13px;color:#4338ca">Unit ${uNo}</strong>
                    <span class="badge tabular">${uDone}/${uWords.length}</span>
                  </div>
                  <div class="soft-progress-track" style="margin-top:6px"><div class="soft-progress-fill" style="width:${uWords.length ? Math.round((uDone / uWords.length) * 100) : 0}%;background:#6366f1"></div></div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}
        <div class="kbd-guide-row">
          <span><kbd class="kbd-pill">空格</kbd> 显示/隐藏释义</span>
          <span><kbd class="kbd-pill">1</kbd> 不认识</span>
          <span><kbd class="kbd-pill">2</kbd> 模糊</span>
          <span><kbd class="kbd-pill">3</kbd> 认识</span>
          <span><kbd class="kbd-pill">4</kbd> 已斩词</span>
          <span><kbd class="kbd-pill">←</kbd> 上一个</span>
        </div>
      </div>
    </div>
  `;

  const rerender = () => renderVocabPage(host);
  host.querySelectorAll("[data-vscope]").forEach(b => b.addEventListener("click", () => { vState.scope = b.dataset.vscope; vState.backIdx = -1; vState.reveal = false; vState.dictFeedback = ""; rerender(); }));
  host.querySelectorAll("[data-vmode]").forEach(b => b.addEventListener("click", () => { vState.mode = b.dataset.vmode; vState.reveal = false; vState.dictFeedback = ""; rerender(); }));
  host.querySelector("#btnResetSessionQueue")?.addEventListener("click", () => { vState.sessionSkipped.clear(); vState.sessionRetry = []; rerender(); });
  host.querySelector("#btnOpenDayPdf")?.addEventListener("click", () => openDailyVocabPdf(date));
  host.querySelector("#btnOpenAllPdf")?.addEventListener("click", () => openPdfReader({
    src: "./assets/study/vocabulary/all.pdf",
    title: "6026 全库重点 PDF",
    pdfKey: "vocab_all",
    vocabNav: { kind: "all", catId: "all", dayNo: 0, unitNo: 0, todayDayNo: plan?.dayNo || 0 }
  }));
  host.querySelectorAll("[data-vocab-unit-pdf]").forEach(button => button.addEventListener("click", () => {
    const number = Number(button.dataset.vocabUnitPdf);
    const unit = data.units[number - 1];
    openPdfReader({
      src: `./assets/study/vocabulary/unit-${number}.pdf`,
      title: `单元 ${number}${unit ? ` · ${unit.label}` : ""} 单词 PDF`,
      pdfKey: `vocab_unit_${number}`,
      vocabNav: { kind: "unit", unitNo: number, dayNo: Math.ceil(number / 4), catId: unit?.category || "all", todayDayNo: plan?.dayNo || 0 }
    });
  }));
  host.querySelectorAll("[data-vocab-category-pdf]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.vocabCategoryPdf;
    const group = data.groups.find(entry => entry.id === id);
    if (group) openPdfReader({
      src: `./assets/study/vocabulary/${id}.pdf`,
      title: `${group.label} · 单词 PDF`,
      pdfKey: `vocab_category_${id}`,
      vocabNav: { kind: "category", catId: id, dayNo: 0, unitNo: 0, todayDayNo: plan?.dayNo || 0 }
    });
  }));
  host.querySelector("#btnTogglePdfDir")?.addEventListener("click", () => host.querySelector("#vocabPdfDir")?.classList.toggle("hidden"));
  host.querySelectorAll("[data-day-pdf]").forEach(button => button.addEventListener("click", () => {
    openDailyVocabPdf(date, Number(button.dataset.dayPdf));
  }));
  host.querySelectorAll("[data-speak]").forEach(b => b.addEventListener("click", () => speakWord(b.dataset.speak)));
  host.querySelector("#btnVocabFlip")?.addEventListener("click", () => { vState.reveal = !vState.reveal; rerender(); });

  // 词库检索局部刷新（不销毁输入框，绝不丢焦点）
  const renderBrowseList = () => {
    const listEl = host.querySelector("#vocabBrowseList");
    if (!listEl) return;
    const q = vState.search.trim().toLowerCase();
    const hits = data.rows.filter(r => !q || (r[0] + " " + r[2]).toLowerCase().includes(q)).slice(0, 60);
    listEl.innerHTML = hits.length ? hits.map(r => `
      <div class="vocab-pos-row" style="justify-content:space-between;align-items:center">
        <div><strong>${esc(r[0])}</strong> <span class="badge">${esc(r[3])}</span><div class="card-sub">${esc(r[2])}</div></div>
        <button type="button" class="btn sm" data-speak="${esc(r[0])}">🔊</button>
      </div>
    `).join("") : `<div class="card-sub" style="text-align:center;padding:24px">未找到匹配单词</div>`;
    listEl.querySelectorAll("[data-speak]").forEach(b => b.addEventListener("click", () => speakWord(b.dataset.speak)));
  };
  if (vState.mode === "browse") {
    renderBrowseList();
    host.querySelector("#inpVocabSearch")?.addEventListener("input", e => { vState.search = e.target.value; renderBrowseList(); });
  }

  // 盲听拼写核对
  const checkDict = () => {
    const inp = host.querySelector("#inpDict");
    if (!inp || !curRow) return;
    const val = inp.value.trim().toLowerCase();
    const target = String(curRow[0]).trim().toLowerCase();
    if (!val) return;
    if (val === target) {
      vState.dictFeedback = `✅ 拼写完全正确：${curRow[0]}`;
      vState.reveal = true;
      speakWord(curRow[0]);
      rerender();
    } else {
      const records = lsGet(VOCAB_SRS_KEY, {});
      records[curRow[0]] = { ...records[curRow[0]], mastered: false, due: today };
      lsSet(VOCAB_SRS_KEY, records);
      vState.dictFeedback = `❌ 拼写有误（正确拼写：${curRow[0]}），已标为待复习`;
      vState.reveal = true;
      speakWord(curRow[0]);
      rerender();
    }
  };
  host.querySelector("#btnCheckDict")?.addEventListener("click", checkDict);
  host.querySelector("#inpDict")?.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); checkDict(); } });

  host.querySelectorAll("[data-star]").forEach(b => b.addEventListener("click", () => {
    const [w, k] = b.dataset.star.split("|");
    const m = lsGet(VOCAB_MARKS_KEY, {});
    m[w] = m[w] || {};
    m[w][k] = !m[w][k];
    lsSet(VOCAB_MARKS_KEY, m);
    rerender();
  }));

  const doRate = q => {
    if (!curRow) return;
    const word = curRow[0];
    if (vState.backIdx >= 0) {
      vState.backIdx = -1;
    } else {
      vState.history.push(curRow);
      if (vState.history.length > 30) vState.history.shift();
    }
    const curSrs = lsGet(VOCAB_SRS_KEY, {});
    const prev = curSrs[word] || { reps: 0, iv: 0 };
    vState.sessionRetry = vState.sessionRetry.filter(x => x !== word);
    if (q === 4) {
      curSrs[word] = { reps: (Number(prev.reps) || 0) + 1, iv: 999, mastered: true, due: "2099-12-31" };
      vState.sessionSkipped.add(word);
    } else if (q === 1) {
      curSrs[word] = { reps: (Number(prev.reps) || 0) + 1, iv: 1, mastered: false, due: today };
      vState.sessionRetry.push(word); // 放回本轮队尾稍后重现，不卡在当前词
    } else {
      const iv = q === 2 ? 2 : Math.max(3, (prev.iv || 1) * 2);
      curSrs[word] = { reps: (Number(prev.reps) || 0) + 1, iv, mastered: false, due: addDays(today, iv) };
      vState.sessionSkipped.add(word);
    }
    lsSet(VOCAB_SRS_KEY, curSrs);
    vState.reveal = false;
    vState.dictFeedback = "";
    rerender();
  };
  const goPrev = () => {
    if (!vState.history.length) return;
    vState.backIdx = vState.backIdx < 0 ? vState.history.length - 1 : Math.max(0, vState.backIdx - 1);
    vState.reveal = true;
    vState.dictFeedback = "";
    rerender();
  };
  host.querySelectorAll("[data-rate]").forEach(b => b.addEventListener("click", () => doRate(Number(b.dataset.rate))));
  host.querySelector("#btnVocabPrev")?.addEventListener("click", goPrev);

  // 绑定快捷键：空格翻面 / 1-4评分 / ←上一个（切离单词页或打开弹窗时自动忽略）
  if (vocabKeyHandler) document.removeEventListener("keydown", vocabKeyHandler);
  vocabKeyHandler = e => {
    const stage = host.querySelector("#vocabStageRoot");
    if (!stage || !stage.isConnected) {
      document.removeEventListener("keydown", vocabKeyHandler);
      vocabKeyHandler = null;
      return;
    }
    if (document.querySelector(".modal-backdrop, .pdf-overlay, .fs-cd-overlay:not(.hidden)")) return;
    if (e.target?.closest?.("input, textarea, select, button, a, summary, [contenteditable]")) return;
    if (e.code === "Space") { e.preventDefault(); vState.reveal = !vState.reveal; rerender(); }
    else if (e.key === "1") doRate(1);
    else if (e.key === "2") doRate(2);
    else if (e.key === "3") doRate(3);
    else if (e.key === "4") doRate(4);
    else if (e.key === "ArrowLeft") goPrev();
  };
  document.addEventListener("keydown", vocabKeyHandler);
}
