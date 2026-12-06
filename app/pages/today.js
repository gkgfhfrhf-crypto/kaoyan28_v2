/* 28考研全周期打卡 · 今日打卡主页（左任务时间轴 + 休整日/顺延助手 + PDF书架 + 右迷你月历与里程碑） */
import { addDays, daysUntil, esc, EXAM_DATE, SUBJECT_META, todayIso, uid } from "../core/utils.js";
import { computeOverviewStats, getDailyVocabPlan, getEffectiveTasks, SCHEDULE_DAYS, SCHEDULE_MAP, store } from "../core/storage.js";
import { openModal, showToast } from "../core/modal.js";
import { openDailyStudyGuide, openExamDay2 } from "./study-guide.js";
import { focusExamRoute } from "./exams.js";
import { timerEngine } from "../core/timer.js";
import {
  CD_MODE_LABELS, CD_MODES, computeSlotCountdown, createHourglass,
  formatExamCountdownHtml, getExamCountdownPref, getExamProgress,
  getRangeDurationMinutes, openExamCountdownFullscreen, parseTimeRanges,
  saveExamCountdownPref, setHourglassState
} from "../core/effects.js";
import { openDailyVocabPdf, openDailyVocabSession } from "./vocab.js";
import { batchImportPracticeFiles, listAllPracticeItems, openPracticeItem, PRACTICE_CATS } from "./practice.js";

let miniCalYear = null;
let miniCalMonth = null;
let lastSyncedDate = null;
let todayTickTimer = null;

function openSwapTaskModal(date, task, rerender) {
  listAllPracticeItems().then(items => {
    let selSub = task.id === "math" || task.id === "signal" || task.id === "english" || task.id === "politics" ? task.id : "math";
    let selCat = "all";
    openModal({
      title: "🔀 临时换任务（从自由练习库挑选）",
      wide: true,
      bodyHtml: `<div id="swapModalBody" style="display:flex;flex-direction:column;gap:12px"></div>`,
      onMount(wrap, close) {
        const body = wrap.querySelector("#swapModalBody");
        const renderList = () => {
          const filtered = items.filter(x => (selSub === "all" || x.subject === selSub) && (selCat === "all" || x.category === selCat));
          body.innerHTML = `
            <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);font-size:12.5px">
              原计划任务：<strong>${esc(task.title)}</strong>（绝不占用 180 套正式考卷）
            </div>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600">
              <input id="chkPostponeOrig" type="checkbox" checked />
              把原计划任务顺延到明天（${addDays(date, 1)}）
            </label>
            <div class="pill-tabs">
              <button type="button" class="pill-tab ${selSub === "all" ? "is-active" : ""}" data-ssub="all">全部科目</button>
              ${["math", "signal", "english", "politics"].map(s => `<button type="button" class="pill-tab ${selSub === s ? "is-active" : ""}" data-ssub="${s}">${SUBJECT_META[s].short}</button>`).join("")}
            </div>
            <div class="pill-tabs">
              <button type="button" class="pill-tab ${selCat === "all" ? "is-active" : ""}" data-scat="all">全部分类</button>
              ${PRACTICE_CATS.map(c => `<button type="button" class="pill-tab ${selCat === c.id ? "is-active" : ""}" data-scat="${c.id}">${c.label}</button>`).join("")}
            </div>
            <div class="task-list" style="max-height:300px;overflow-y:auto">
              ${filtered.length ? filtered.map(it => `
                <div class="task-card sub-${esc(it.subject)}" style="padding:10px 12px">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
                    <div style="min-width:0">
                      <div style="font-weight:700;font-size:13.5px">${esc(it.title)}</div>
                      <div class="card-sub">${SUBJECT_META[it.subject]?.short || "通用"} · ${PRACTICE_CATS.find(c => c.id === it.category)?.label || "练习"}</div>
                    </div>
                    <button type="button" class="btn sm pri" data-pick-swap="${esc(it.id)}">换入此任务</button>
                  </div>
                </div>
              `).join("") : `<div style="text-align:center;padding:24px;color:var(--text-muted)">该分类暂无题目/试卷，可先去「我的自由练习库」批量导入。</div>`}
            </div>
          `;
          body.querySelectorAll("[data-ssub]").forEach(b => b.addEventListener("click", () => { selSub = b.dataset.ssub; renderList(); }));
          body.querySelectorAll("[data-scat]").forEach(b => b.addEventListener("click", () => { selCat = b.dataset.scat; renderList(); }));
          body.querySelectorAll("[data-pick-swap]").forEach(b => b.addEventListener("click", () => {
            const chosen = items.find(x => x.id === b.dataset.pickSwap);
            if (!chosen) return;
            const postpone = body.querySelector("#chkPostponeOrig").checked;
            if (postpone) {
              const nextIso = addDays(date, 1);
              if (SCHEDULE_MAP[nextIso]) {
                const arr = (store.state.customTasks[nextIso] ||= []);
                arr.push(Object.assign({}, task, { id: `${task.id}_post_${Date.now()}`, title: `${task.title}（原 ${date.slice(5)} 顺延）` }));
              }
            }
            const sw = (store.state.swappedTasks[date] ||= {});
            sw[task.id] = {
              id: task.id,
              subject: SUBJECT_META[chosen.subject]?.name || task.subject,
              title: `【自由练习】${chosen.title}`,
              detail: `来自自由练习库（点击右侧按钮直接站内打开阅读/批注）`,
              practiceId: chosen.id
            };
            store.save();
            showToast("已换入自由练习任务" + (postpone ? "，原任务已顺延至明日" : ""));
            close();
            rerender();
          }));
        };
        renderList();
      }
    });
  });
}

export async function renderTodayPage(host, navigate) {
  const date = store.state.selectedDate;
  const day = SCHEDULE_MAP[date] || { day: 1, date, weekday: "", phase: "", week: "", notes: "" };
  const tasks = getEffectiveTasks(date);
  const ck = store.state.checkins[date] || {};
  const doneCount = tasks.filter(t => ck[t.id]?.done).length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
  const stats = computeOverviewStats();
  const vocabPlan = getDailyVocabPlan(date);

  if (miniCalYear === null || date !== lastSyncedDate) {
    const [y, m] = date.split("-").map(Number);
    miniCalYear = y;
    miniCalMonth = m;
    lastSyncedDate = date;
  }

  const practiceItems = listAllPracticeItems();
  const upcomingMilestones = SCHEDULE_DAYS.filter(d => d.milestone && d.date >= date).slice(0, 4);
  const nextDateIso = addDays(date, 1);
  const nextDay = SCHEDULE_MAP[nextDateIso] || null;
  const nextTasks = nextDay ? getEffectiveTasks(nextDateIso) : [];

  // 构建迷你月历格子
  const firstDow = (new Date(miniCalYear, miniCalMonth - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(miniCalYear, miniCalMonth, 0).getDate();
  const todayStr = todayIso();
  let calCells = "";
  for (let i = 0; i < firstDow; i++) calCells += `<div></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${miniCalYear}-${String(miniCalMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const listed = SCHEDULE_MAP[iso] ? getEffectiveTasks(iso) : [];
    const hasMathEx = listed.some(t => (t.subKey || t.id) === "math" && t.is_exam);
    const hasSigEx = listed.some(t => (t.subKey || t.id) === "signal" && t.is_exam);
    const hasDone = Object.values(store.state.checkins[iso] || {}).some(v => v?.done);
    calCells += `
      <button type="button" class="side-cal-cell ${iso === date ? "is-selected" : ""} ${iso === todayStr ? "is-today" : ""}" data-cal-iso="${iso}">
        <span>${d}</span>
        <span class="side-cal-dots">
          ${hasMathEx ? '<i class="dot math"></i>' : ""}
          ${hasSigEx ? '<i class="dot signal"></i>' : ""}
          ${hasDone ? '<i class="dot done"></i>' : ""}
        </span>
      </button>
    `;
  }

  const cdPref = getExamCountdownPref();

  host.innerHTML = `
    ${date === EXAM_DATE ? `<div class="card"><button type="button" class="btn sm soft" data-show-exam-day2>初试第二天安排（待官方确认）</button></div>` : ""}
    <!-- 顶部初试实时粒子沙漏倒计时横幅（还原原版经典视觉） -->
    <div id="topCountdownCard" class="top-countdown-card">
      <div class="cd-inline-pair">
        <span id="topCdHgMount"></span>
        <div id="topCountdownDigits" class="top-cd-digits" aria-label="考研初试实时倒计时">${formatExamCountdownHtml(cdPref.mode)}</div>
      </div>
      <div class="cd-btns">
        <button type="button" id="btnTopCdMode" class="cd-btn">${CD_MODE_LABELS[cdPref.mode]}</button>
        <button type="button" id="btnTopCdFs" class="cd-btn">⛶ 纯净全屏</button>
      </div>
    </div>

    <div class="card tone-amber" style="padding:14px 18px">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button id="btnPrevDay" class="icon-btn" type="button" aria-label="前一天" ${date <= (SCHEDULE_DAYS[0]?.date || "") ? "disabled" : ""}>‹</button>
          <input id="inpDateJump" type="date" class="input tabular" value="${date}" min="${SCHEDULE_DAYS[0]?.date}" max="${SCHEDULE_DAYS[SCHEDULE_DAYS.length - 1]?.date}" />
          <button id="btnNextDay" class="icon-btn" type="button" aria-label="后一天" ${date >= (SCHEDULE_DAYS[SCHEDULE_DAYS.length - 1]?.date || "") ? "disabled" : ""}>›</button>
          <button id="btnJumpToday" class="btn sm soft" type="button">回到今天</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge">Day ${day.day} / ${SCHEDULE_DAYS.length} · ${esc(day.weekday)}</span>
          <span class="badge ok">${esc(day.phase)}</span>
        </div>
      </div>

      <div class="grid-4" style="margin-top:12px">
        <div class="kpi-card">
          <div class="kpi-label">距 28 考研初试</div>
          <div class="kpi-val tabular">${daysUntil(EXAM_DATE)} 天</div>
          <div class="kpi-sub">预计 2027-12-18</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">今日完成度</div>
          <div class="kpi-val tabular">${pct}% <span style="font-size:13px;font-weight:600;color:var(--text-muted)">${doneCount}/${tasks.length}</span></div>
          <div class="kpi-sub">勾选任务自动记录</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">累计已打卡</div>
          <div class="kpi-val tabular">${stats.partialDays} 天</div>
          <div class="kpi-sub">共 ${stats.totalDays} 天全周期</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">今日备考备注</div>
          <div class="kpi-sub" style="margin-top:6px;font-size:12px;color:var(--text-main)">${esc(day.notes || "稳态推进")}</div>
        </div>
      </div>
    </div>

    ${vocabPlan ? `
    <!-- 今日四单元快捷条（保留原功能，颜色与尺寸暖纸柔和风格） -->
    <div class="today-vocab-strip">
      <div class="today-vocab-left">
        <span class="today-vocab-title">今日四单元</span>
        <span class="today-vocab-meta tabular">第 ${vocabPlan.dayNo} 天 · Unit ${vocabPlan.start + 1}–${vocabPlan.end}</span>
      </div>
      <div class="today-vocab-actions">
        <button type="button" class="today-vocab-pri" data-go-vocab="1">背单词</button>
        <button type="button" class="today-vocab-sec" data-open-vocab-pdf="${esc(vocabPlan.pdfUrl)}">打开当天单词 PDF ↗</button>
      </div>
    </div>
    ` : ""}

    <div class="today-grid">
      <!-- 左侧主栏：今日任务时间轴（含临时加项） + 我的学习 PDF 书架 + 明日安排预告 -->
      <div class="today-main-col">
        <div class="card tone-sky">
          <div class="card-hd">
            <div>
              <h2 class="card-title">📋 今日任务时间轴</h2>
              <p class="card-sub">支持「🔀 临时换任务」改刷自由练习库，或在下方随时临时加项</p>
            </div>
            <button id="btnPostponeUndone" type="button" class="btn sm soft">📅 未完成顺延至明日</button>
          </div>

          <div class="task-list">
            ${tasks.map(t => {
              const done = Boolean(ck[t.id]?.done);
              const subCls = t.id === "math" || t.id === "signal" || t.id === "english" || t.id === "politics" ? t.id : (t.subKey || "general");
              const isVocabTask = t.id === "english" && vocabPlan && !t.is_exam;
              const durMin = getRangeDurationMinutes(t.time_range);
              return `
                <article class="task-card sub-${subCls} ${done ? "is-done" : ""}" data-task-id="${esc(t.id)}" data-time-range="${esc(t.time_range || "")}">
                  <div class="task-top">
                    <input type="checkbox" class="task-check" data-chk-task="${esc(t.id)}" ${done ? "checked" : ""} />
                    <div style="flex:1;min-width:210px">
                      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:3px">
                        <span class="badge ${subCls}">${esc(t.subject || "任务")}</span>
                        ${t.time_range || t.duration ? `<span class="badge tabular">${esc(t.time_range || "")}${t.time_range && t.duration ? " · " : ""}${esc(t.duration || "")}</span>` : ""}
                        ${t._swappedFrom ? `<span class="badge warn">已临时替换</span>` : ""}
                        ${t._isCustom ? `<span class="badge">临时加项</span>` : ""}
                      </div>
                      <div class="task-title">${esc(t.title)}</div>
                      ${t.detail ? `<div class="task-detail">${esc(t.detail)}</div>` : ""}
                    </div>
                    ${!done && t.time_range ? `<div class="task-live-pill tabular" data-task-live="${esc(t.id)}"><span class="task-live-hg"></span><span class="task-live-txt">--:--:--</span></div>` : ""}
                  </div>
                  <div class="task-actions">
                    <button type="button" class="btn sm" data-guide-task="${esc(t.id)}">📄 今日学习指南 PDF</button>
                    ${!done ? `<button type="button" class="btn sm soft" data-start-task-timer="${durMin}" data-task-id-ref="${esc(t.id)}" data-task-sub="${esc(t.subject || "任务")}" data-task-range="${esc(t.time_range || "")}" data-task-title="${esc(t.title)}">⏱️ 开始计时（${durMin}分）</button>` : ""}
                    ${isVocabTask ? `<button type="button" class="btn sm soft" data-go-vocab="1">📚 背今日四单元</button><button type="button" class="btn sm soft" data-open-vocab-pdf="${esc(vocabPlan.pdfUrl)}">📄 当天重点 PDF</button>` : ""}
                    ${t.id === "signal" && !t.practiceId ? `<button type="button" class="btn sm soft" data-go-route="subject:signal">💠 844 讲义</button>` : ""}
                    ${t.practiceId ? `<button type="button" class="btn sm pri" data-open-prac="${esc(t.practiceId)}">📖 打开练习 PDF</button>` : ""}
                    ${t.is_exam ? `<button type="button" class="btn sm soft" data-go-exam="${esc(t.vault_orig_key || `${date}__${t.id}`)}">📝 去考卷页</button>` : ""}
                    ${t._swappedFrom ? `<button type="button" class="btn sm" data-restore-swap="${esc(t.id)}">↩️ 恢复原计划</button>` : (!t._isCustom && !t.is_exam ? `<button type="button" class="btn sm" data-swap-task="${esc(t.id)}">🔀 临时换任务</button>` : "")}
                    ${t._isCustom ? `<button type="button" class="btn sm ghost" data-del-custom="${esc(t.id)}">删除</button>` : ""}
                  </div>
                </article>
              `;
            }).join("")}
          </div>

          <!-- 临时加今日任务快捷行 -->
          <div class="quick-add-task">
            <select id="selCustomSub" class="select quick-add-sub" aria-label="科目">
              <option value="general">通用</option>
              <option value="english">英语</option>
              <option value="math">数学</option>
              <option value="signal">844信号</option>
              <option value="politics">政治</option>
            </select>
            <input id="inpCustomTitle" class="input quick-add-title" placeholder="➕ 临时加一项今日任务（如：刷一套四级听力 / 补高数网课）..." />
            <input id="inpCustomRange" class="input quick-add-range tabular" placeholder="时段 如 14:00-15:30" />
            <button id="btnAddCustomTask" type="button" class="btn sm pri">+ 添加</button>
          </div>
        </div>

        <!-- 我的学习 PDF 书架（从右侧移至任务下方，宽屏 2 列清晰展示） -->
        <div class="card tone-teal">
          <div class="card-hd" style="margin-bottom:10px">
            <div>
              <h3 class="card-title">📄 我的学习 PDF 书架</h3>
              <p class="card-sub">放进常看讲义、错题集或真题 PDF，点开即可站内手写批注 &amp; 9 档滚动阅读</p>
            </div>
            <div class="row">
              <label class="btn sm pri" style="cursor:pointer">
                + 放入PDF
                <input id="shelfPdfUpload" type="file" multiple accept=".pdf" class="hidden" />
              </label>
              <button type="button" class="btn sm soft" id="btnShelfAll" data-go-route="practice">全部资料 →</button>
            </div>
          </div>
          <div id="todayShelfItems" class="card-sub" aria-live="polite">正在读取书架…</div>
        </div>

        <!-- 明日安排预告 -->
        ${nextDay ? `
        <div class="card tone-violet">
          <div class="card-hd" style="margin-bottom:10px">
            <div>
              <h3 class="card-title">📅 明日安排预告 <span class="badge tabular">${nextDateIso.slice(5)} · ${esc(nextDay.weekday)}</span></h3>
              <p class="card-sub">${esc(nextDay.notes || "提前预览明日节奏，心中有数")}</p>
            </div>
            <button type="button" class="btn sm soft" data-jump-date="${nextDateIso}">切到明天 →</button>
          </div>
          <div class="tomorrow-list">
            ${nextTasks.map(nt => {
              const sCls = nt.id === "math" || nt.id === "signal" || nt.id === "english" || nt.id === "politics" ? nt.id : "general";
              return `
                <div class="tomorrow-item">
                  <span class="badge ${sCls}">${esc(nt.subject || "任务")}</span>
                  <span class="tomorrow-range tabular">${esc(nt.time_range || "")}</span>
                  <span class="tomorrow-title">${esc(nt.title)}</span>
                </div>
              `;
            }).join("")}
          </div>
        </div>
        ` : ""}
      </div>

      <!-- 右侧副栏：迷你月历 + 关键里程碑（与左侧高度自然齐平） -->
      <aside class="today-aside">
        <div class="side-cal-card">
          <div class="side-cal-hd">
            <button id="miniCalPrev" class="icon-btn sm" type="button">‹</button>
            <span class="side-cal-title tabular">${miniCalYear}年${String(miniCalMonth).padStart(2, "0")}月</span>
            <button id="miniCalNext" class="icon-btn sm" type="button">›</button>
          </div>
          <div class="side-cal-wk"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>
          <div class="side-cal-grid">${calCells}</div>
          <div class="side-cal-legend">
            <span><i class="dot math"></i>数学卷</span>
            <span><i class="dot signal"></i>信号卷</span>
            <span><i class="dot done"></i>已打卡</span>
          </div>
        </div>

        <div class="card tone-peach" style="padding:12px 14px">
          <div class="card-hd" style="margin-bottom:8px">
            <h3 class="card-title" style="font-size:13.5px">🚩 即将到来的里程碑</h3>
            <button type="button" class="btn sm soft" data-go-route="calendar">全部</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${upcomingMilestones.map(m => `
              <button type="button" class="btn sm" style="justify-content:flex-start;text-align:left;font-weight:600" data-jump-date="${m.date}">
                <span class="badge tabular">${m.date.slice(5)}</span>
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.milestone)}</span>
              </button>
            `).join("")}
          </div>
        </div>
      </aside>
    </div>
  `;

  if (!host.isConnected) return;

  // 挂载顶部粒子沙漏 + 每个任务的实时倒计时粒子沙漏
  if (todayTickTimer) { clearInterval(todayTickTimer); todayTickTimer = null; }
  const topHg = createHourglass(46, 56, "med");
  host.querySelector("#topCdHgMount")?.appendChild(topHg);

  const taskLiveItems = [];
  const [dy, dm, dd] = date.split("-").map(Number);
  const baseDayMs = new Date(dy, dm - 1, dd, 0, 0, 0, 0).getTime();
  host.querySelectorAll("[data-task-live]").forEach(pill => {
    const card = pill.closest("[data-time-range]");
    const ranges = parseTimeRanges(card?.dataset.timeRange || "");
    if (!ranges.length) { pill.remove(); return; }
    const hg = createHourglass(30, 38, "med");
    pill.querySelector(".task-live-hg")?.appendChild(hg);
    taskLiveItems.push({ pill, hg, txt: pill.querySelector(".task-live-txt"), ranges });
  });

  const tickLive = () => {
    const topEl = host.querySelector("#topCountdownDigits");
    if (!topEl || !topEl.isConnected) {
      if (todayTickTimer) { clearInterval(todayTickTimer); todayTickTimer = null; }
      return;
    }
    const pref = getExamCountdownPref();
    topEl.innerHTML = formatExamCountdownHtml(pref.mode);
    const ex = getExamProgress();
    setHourglassState(topHg, ex.prog, ex.flowing, "blue");

    const nowMs = Date.now();
    for (const item of taskLiveItems) {
      const info = computeSlotCountdown(item.ranges, baseDayMs, nowMs);
      if (!info) continue;
      if (item.txt) item.txt.textContent = info.text;
      item.pill.classList.toggle("is-active", info.state === "active");
      item.pill.classList.toggle("is-ended", info.state === "ended");
      setHourglassState(item.hg, info.prog, info.flowing, info.theme);
    }
  };
  tickLive();
  todayTickTimer = setInterval(tickLive, 1000);

  host.querySelector("#btnTopCdMode")?.addEventListener("click", () => {
    const pref = getExamCountdownPref();
    pref.mode = CD_MODES[(CD_MODES.indexOf(pref.mode) + 1) % CD_MODES.length];
    saveExamCountdownPref(pref);
    const btn = host.querySelector("#btnTopCdMode");
    if (btn) btn.textContent = CD_MODE_LABELS[pref.mode];
    tickLive();
  });
  host.querySelector("#btnTopCdFs")?.addEventListener("click", () => {
    openExamCountdownFullscreen((newMode) => {
      const btn = host.querySelector("#btnTopCdMode");
      if (btn) btn.textContent = CD_MODE_LABELS[newMode];
      tickLive();
    });
  });

  host.querySelectorAll("[data-start-task-timer]").forEach(b => b.addEventListener("click", () => {
    const mins = Math.max(5, Number(b.dataset.startTaskTimer) || 60);
    timerEngine.startFocusTask({
      date,
      id: b.dataset.taskIdRef || "",
      subject: b.dataset.taskSub || "学习任务",
      timeRange: b.dataset.taskRange || "",
      title: b.dataset.taskTitle || `任务计时 (${mins}m)`,
      minutes: mins
    });
    showToast(`⏱️ 已开启任务专注计时：${mins} 分钟`);
    navigate("timer");
  }));

  // 事件绑定
  const rerender = () => renderTodayPage(host, navigate);
  host.querySelector("#btnPrevDay").addEventListener("click", () => { store.setDate(addDays(date, -1)); rerender(); });
  host.querySelector("#btnNextDay").addEventListener("click", () => { store.setDate(addDays(date, 1)); rerender(); });
  host.querySelector("#btnJumpToday").addEventListener("click", () => { store.setDate(SCHEDULE_MAP[todayStr] ? todayStr : SCHEDULE_DAYS[0].date); rerender(); });
  host.querySelector("#inpDateJump").addEventListener("change", e => { if (SCHEDULE_MAP[e.target.value]) { store.setDate(e.target.value); rerender(); } });

  host.querySelector("#miniCalPrev").addEventListener("click", () => { miniCalMonth--; if (miniCalMonth < 1) { miniCalMonth = 12; miniCalYear--; } rerender(); });
  host.querySelector("#miniCalNext").addEventListener("click", () => { miniCalMonth++; if (miniCalMonth > 12) { miniCalMonth = 1; miniCalYear++; } rerender(); });
  host.querySelectorAll("[data-cal-iso]").forEach(b => b.addEventListener("click", () => { if (SCHEDULE_MAP[b.dataset.calIso]) { store.setDate(b.dataset.calIso); rerender(); } }));
  host.querySelectorAll("[data-jump-date]").forEach(b => b.addEventListener("click", () => { store.setDate(b.dataset.jumpDate); rerender(); }));

  host.querySelectorAll("[data-chk-task]").forEach(c => c.addEventListener("change", () => { store.toggleTask(date, c.dataset.chkTask, c.checked); rerender(); }));
  host.querySelector("[data-show-exam-day2]")?.addEventListener("click", openExamDay2);
  host.querySelectorAll("[data-guide-task]").forEach(button => button.addEventListener("click", () => {
    const task = tasks.find(entry => entry.id === button.dataset.guideTask);
    if (task) openDailyStudyGuide(date, task);
  }));
  host.querySelectorAll("[data-go-exam]").forEach(b => b.addEventListener("click", () => navigate(focusExamRoute(b.dataset.goExam), { keepExamFocus: true })));
  host.querySelectorAll("[data-go-route]").forEach(b => b.addEventListener("click", () => navigate(b.dataset.goRoute)));
  host.querySelectorAll("[data-go-vocab]").forEach(b => b.addEventListener("click", () => {
    openDailyVocabSession();
    navigate("vocab");
  }));
  host.querySelectorAll("[data-open-vocab-pdf]").forEach(b => b.addEventListener("click", () => openDailyVocabPdf(date)));
  const shelf = host.querySelector("#todayShelfItems");
  const shelfAll = host.querySelector("#btnShelfAll");
  practiceItems.then(items => {
    if (!shelf.isConnected) return;
    const shelfItems = items.filter(item => item.mime === "application/pdf" ||
      /\.pdf$/i.test(item.name || item.url || "")).slice(0, 6);
    shelfAll.textContent = `全部资料（${items.length}）→`;
    shelf.innerHTML = shelfItems.length ? `
            <div class="shelf-grid">
              ${shelfItems.map(it => `
                <button type="button" class="shelf-item-btn" data-open-prac="${esc(it.id)}">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700">📄 ${esc(it.title)}</span>
                  <span class="badge ${esc(it.subject)}">${SUBJECT_META[it.subject]?.short || "PDF"}</span>
                </button>
              `).join("")}
            </div>
          ` : `
            <label for="shelfPdfUpload" class="shelf-empty-box">
              <span>📂 书架还是空的 — 点击「+ 放入PDF」把常看讲义或真题放进来，随时在首页一键打开批注</span>
            </label>
          `;
  });
  const openPractice = async event => {
    const button = event.target.closest("[data-open-prac]");
    if (!button) return;
    button.disabled = true;
    try {
      const items = await practiceItems;
      if (!button.isConnected) return;
      const item = items.find(entry => entry.id === button.dataset.openPrac);
      if (item) await openPracticeItem(item);
      else showToast("这份练习资料暂时无法打开。");
    } finally {
      button.disabled = false;
    }
  };
  shelf.addEventListener("click", openPractice);
  host.querySelectorAll("[data-open-prac]").forEach(button => button.addEventListener("click", openPractice));
  host.querySelectorAll("[data-swap-task]").forEach(b => b.addEventListener("click", () => {
    const t = tasks.find(x => x.id === b.dataset.swapTask);
    if (t) openSwapTaskModal(date, t, rerender);
  }));
  host.querySelectorAll("[data-restore-swap]").forEach(b => b.addEventListener("click", () => {
    if (store.state.swappedTasks[date]) delete store.state.swappedTasks[date][b.dataset.restoreSwap];
    store.save();
    showToast("已恢复原计划任务");
    rerender();
  }));

  host.querySelector("#btnPostponeUndone").addEventListener("click", () => {
    const undone = tasks.filter(t => !ck[t.id]?.done && !t.is_exam);
    if (!undone.length) return showToast("今日非考卷任务已全部完成");
    const nextIso = addDays(date, 1);
    if (!SCHEDULE_MAP[nextIso]) return showToast("已是最后一天");
    const nextArr = (store.state.customTasks[nextIso] ||= []);
    const skipped = (store.state.skippedTasks[date] ||= []);
    const movedCustom = new Set(undone.filter(task => task._isCustom).map(task => task.id));
    if (movedCustom.size) {
      store.state.customTasks[date] = (store.state.customTasks[date] || [])
        .filter(task => !movedCustom.has(task.id));
    }
    for (const t of undone) {
      if (!t._isCustom && !skipped.includes(t.id)) skipped.push(t.id);
      const id = t._isCustom ? t.id : uid(t.id + "_post");
      const { _isCustom, ...task } = t;
      nextArr.push({ ...task, id, title: `${t.title}（原 ${date.slice(5)} 顺延）` });
      if (ck[t.id]?.note) {
        const nextChecks = (store.state.checkins[nextIso] ||= {});
        nextChecks[id] ||= { note: ck[t.id].note };
      }
    }
    store.save();
    showToast(`已将 ${undone.length} 项未完成任务顺延至 ${nextIso}`);
    rerender();
  });

  host.querySelector("#shelfPdfUpload").addEventListener("change", async e => {
    const n = await batchImportPracticeFiles(e.target.files, "general", "note");
    if (n) { showToast(`已放入 ${n} 份学习 PDF`); rerender(); }
  });

  // 临时加今日任务 & 删除自定义任务
  const addCustom = () => {
    const title = host.querySelector("#inpCustomTitle")?.value.trim() || "";
    if (!title) return showToast("请输入任务内容");
    const subKey = host.querySelector("#selCustomSub")?.value || "general";
    const range = host.querySelector("#inpCustomRange")?.value.trim() || "";
    const subNames = { general: "自加任务", english: "英语", math: "数学", signal: "信号844", politics: "政治" };
    const arr = (store.state.customTasks[date] ||= []);
    arr.push({
      id: `custom_${Date.now()}`,
      subKey,
      subject: subNames[subKey] || "自加任务",
      title,
      time_range: range,
      duration: range ? `${getRangeDurationMinutes(range)}分` : ""
    });
    store.save();
    showToast("已添加今日临时任务");
    rerender();
  };
  host.querySelector("#btnAddCustomTask")?.addEventListener("click", addCustom);
  host.querySelector("#inpCustomTitle")?.addEventListener("keydown", e => { if (e.key === "Enter") addCustom(); });
  host.querySelectorAll("[data-del-custom]").forEach(b => b.addEventListener("click", () => {
    const arr = store.state.customTasks[date] || [];
    store.state.customTasks[date] = arr.filter(x => x.id !== b.dataset.delCustom);
    store.save();
    showToast("已删除该临时任务");
    rerender();
  }));
}
