import { isCetItem } from "../core/cet.js";
import { filterPracticeSubject, listAllPracticeItems } from "./practice.js";
/* 28考研全周期打卡 · 初试四科专属工作台（英语二含：排期 / 听力音频+原文PDF / 阅读PDF / 手动查词翻译） */
import { ensureSignalPages } from "../core/data-loader.js";
import { getEffectiveTasks, idbDelete, idbPut, SCHEDULE_DAYS, store } from "../core/storage.js";
import { openModal, openPdfReader, showToast } from "../core/modal.js";
import { manualTranslate } from "../core/translate.js";
import { esc, fmtBytes, speakWord, SUBJECT_META, todayIso, uid } from "../core/utils.js";

let engTab = "plan"; // plan | listening | reading | translate
let activeAudioUrl = "";

// 每个学科独立维护月历与多维筛选状态（切换科目不串状态）
const subUiState = Object.create(null);
function getSubUi(subId, tasks) {
  if (!subUiState[subId]) {
    const firstDate = tasks.find(x => !x.done)?.date || tasks[0]?.date || todayIso();
    const [y, m] = firstDate.split("-").map(Number);
    subUiState[subId] = { year: y, month: m, pickDate: "", phase: "all", cat: "all", status: "all", q: "" };
  }
  return subUiState[subId];
}

function getSubjectCats(subId) {
  if (subId === "math") {
    return [
      { id: "all", label: "全部类型" },
      { id: "gaoshu", label: "高数" },
      { id: "xiandai", label: "线代" },
      { id: "exam", label: "考卷 / 真题" },
      { id: "review", label: "刷题 / 复盘" }
    ];
  }
  if (subId === "signal") {
    return [
      { id: "all", label: "全部类型" },
      { id: "new", label: "新知 / 基础" },
      { id: "drill", label: "强化刷题" },
      { id: "review", label: "复盘 / 回炉" },
      { id: "exam", label: "考卷 / 真题" }
    ];
  }
  if (subId === "english") {
    return [
      { id: "all", label: "全部类型" },
      { id: "vocab_read", label: "词汇 / 阅读" },
      { id: "write_trans", label: "作文 / 翻译" },
      { id: "exam", label: "考卷 / 真题" }
    ];
  }
  return [
    { id: "all", label: "全部类型" },
    { id: "theory", label: "马原 / 刷题" },
    { id: "memo", label: "背诵 / 分析题" },
    { id: "sprint", label: "肖八 / 肖四冲刺" }
  ];
}

function matchSubCat(subId, item, cat) {
  if (cat === "all") return true;
  const txt = `${item.task.title || ""} ${item.task.detail || ""} ${item.phase || ""}`;
  if (subId === "math") {
    if (cat === "exam") return Boolean(item.task.is_exam) || /真题|考卷|试卷|模考/.test(txt);
    if (cat === "xiandai") return /线代|矩阵|行列式|向量|特征值|二次型/.test(txt);
    if (cat === "gaoshu") return /高数|笔记|积分|微分|极限|中值|导数|严选/.test(txt) && !/线代/.test(txt);
    if (cat === "review") return /刷题|复盘|清零|错题|回炉|提速|二刷|三刷/.test(txt);
  } else if (subId === "signal") {
    if (cat === "exam") return Boolean(item.task.is_exam) || /真题|考卷|试卷|模考/.test(txt);
    if (cat === "new") return /新知|一轮|二轮|基础/.test(txt) && !item.task.is_exam;
    if (cat === "drill") return /强化|刷题|母题|计算|专题/.test(txt) && !item.task.is_exam;
    if (cat === "review") return /复盘|回炉|清零|错题|二刷|三刷|稳态/.test(txt);
  } else if (subId === "english") {
    if (cat === "exam") return Boolean(item.task.is_exam) || /真题实战|验收卷|模考|整卷/.test(txt);
    if (cat === "write_trans") return /作文|写作|翻译|模板/.test(txt);
    if (cat === "vocab_read") return /词汇|单词|阅读|长难句|完形|新题型/.test(txt);
  } else if (subId === "politics") {
    if (cat === "sprint") return /肖八|肖四|冲刺|押题|模考/.test(txt);
    if (cat === "memo") return /背诵|背记|分析题|大题|框架|腿姐/.test(txt);
    if (cat === "theory") return /马原|史纲|毛中特|思修|选择|1000题|刷题/.test(txt);
  }
  return true;
}

export async function renderSubjectPage(host, subId, navigate) {
  const meta = SUBJECT_META[subId] || SUBJECT_META.math;
  const tasks = [];
  let doneCnt = 0;
  for (const d of SCHEDULE_DAYS) {
    for (const t of getEffectiveTasks(d.date)) {
      if (t.id === subId || t.subKey === subId) {
        const done = Boolean(store.state.checkins[d.date]?.[t.id]?.done);
        if (done) doneCnt++;
        tasks.push({ date: d.date, phase: d.phase, task: t, done });
      }
    }
  }
  const pct = tasks.length ? Math.round((doneCnt / tasks.length) * 100) : 0;
  const examCnt = tasks.filter(x => x.task.is_exam).length;
  const nextUndone = tasks.find(x => !x.done);

  let allFiles = [];
  if (subId === "english") {
    allFiles = (await listAllPracticeItems()).filter(f => f.subject === "english" && !isCetItem(f));
  }

  const subTone = subId === "math" ? "tone-sky" : (subId === "signal" ? "tone-teal" : (subId === "english" ? "tone-amber" : "tone-violet"));

  host.innerHTML = `
    <div class="card ${subTone}">
      <div class="card-hd">
        <div>
          <h2 class="card-title">${esc(meta.name)}</h2>
          <p id="subSubtitle" class="card-sub">全周期共 ${tasks.length} 次排期任务 · 已完成 ${doneCnt} 次 (${pct}%)</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${subId === "english" ? `<button type="button" class="btn sm pri" id="btnGoVocabCenter">📚 6026 单词中心</button>` : ""}
          ${subId === "english" ? `<button type="button" class="btn sm soft" id="btnGoEnglishPractice">英语专项与听力</button>` : ""}
          ${subId === "signal" ? `<button type="button" class="btn sm pri" id="btnOpenSigPages">💠 浏览 844 高清讲义图库</button>` : ""}
          <button type="button" class="btn sm soft ${nextUndone ? "" : "hidden"}" id="btnSubNextUndone" data-jump-day="${nextUndone ? nextUndone.date : ""}">${nextUndone ? `跳至下一场 (${nextUndone.date.slice(5)}) →` : ""}</button>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:14px">
        <div class="kpi-card" style="padding:10px 13px">
          <div class="kpi-label">排期总任务</div>
          <div class="kpi-val tabular" style="font-size:20px">${tasks.length} <span class="card-sub">次</span></div>
        </div>
        <div class="kpi-card" style="padding:10px 13px">
          <div class="kpi-label">已完成进度</div>
          <div id="subDoneKpi" class="kpi-val tabular" style="font-size:20px;color:var(--ok)">${pct}% <span class="card-sub">${doneCnt}/${tasks.length}</span></div>
        </div>
        <div class="kpi-card" style="padding:10px 13px">
          <div class="kpi-label">含正式模考</div>
          <div class="kpi-val tabular" style="font-size:20px;color:var(--warn)">${examCnt} <span class="card-sub">场</span></div>
        </div>
        <div class="kpi-card" style="padding:10px 13px">
          <div class="kpi-label">下一待完成</div>
          <div id="subNextUndoneKpi" class="kpi-val tabular" style="font-size:17px;color:var(--brand)">${nextUndone ? nextUndone.date : "已全部完成"}</div>
        </div>
      </div>

      ${subId === "english" ? `
        <div class="pill-tabs" style="margin-bottom:14px">
          <button type="button" class="pill-tab ${engTab === "plan" ? "is-active" : ""}" data-etab="plan">📅 排期进度</button>
          <button type="button" class="pill-tab ${engTab === "listening" ? "is-active" : ""}" data-etab="listening">🎧 听力音频 + 原文PDF</button>
          <button type="button" class="pill-tab ${engTab === "reading" ? "is-active" : ""}" data-etab="reading">📄 阅读真题PDF</button>
          <button type="button" class="pill-tab ${engTab === "translate" ? "is-active" : ""}" data-etab="translate">🔤 随手查词/句翻译</button>
        </div>
      ` : ""}

      <div id="subBodyHost"></div>
    </div>
  `;

  const body = host.querySelector("#subBodyHost");
  host.querySelector("#btnGoEnglishPractice")?.addEventListener("click", () => {
    filterPracticeSubject("english");
    navigate("practice");
  });
  host.querySelector("#btnGoVocabCenter")?.addEventListener("click", () => navigate("vocab"));
  host.querySelectorAll("[data-etab]").forEach(b => b.addEventListener("click", () => { engTab = b.dataset.etab; renderSubjectPage(host, subId, navigate); }));

  if (subId !== "english" || engTab === "plan") {
    const ui = getSubUi(subId, tasks);
    const phases = Array.from(new Set(tasks.map(x => x.phase).filter(Boolean)));
    const cats = getSubjectCats(subId);
    const dayMap = new Map();
    for (const x of tasks) {
      if (!dayMap.has(x.date)) dayMap.set(x.date, []);
      dayMap.get(x.date).push(x);
    }

    body.innerHTML = `
      <div class="today-grid">
        <!-- 左栏：分类 / 阶段 / 状态筛选 / 搜索 + 该科任务列表 -->
        <div style="min-width:0">
          <div class="filter-toolbar">
            <div class="filter-row">
              <span class="filter-lbl">阶段</span>
              <div class="pill-tabs">
                <button type="button" class="pill-tab ${ui.phase === "all" ? "is-active" : ""}" data-sphase="all">全部阶段</button>
                ${phases.map(p => `<button type="button" class="pill-tab ${ui.phase === p ? "is-active" : ""}" data-sphase="${esc(p)}">${esc(p)}</button>`).join("")}
              </div>
            </div>
            <div class="filter-row">
              <span class="filter-lbl">分类</span>
              <div class="pill-tabs">
                ${cats.map(c => `<button type="button" class="pill-tab ${ui.cat === c.id ? "is-active" : ""}" data-scat="${c.id}">${esc(c.label)}</button>`).join("")}
              </div>
            </div>
            <div class="filter-row">
              <span class="filter-lbl">筛选</span>
              <select id="selSubStatus" class="select" style="padding:5px 9px;font-size:12px">
                <option value="all" ${ui.status === "all" ? "selected" : ""}>全部状态</option>
                <option value="todo" ${ui.status === "todo" ? "selected" : ""}>未完成</option>
                <option value="done" ${ui.status === "done" ? "selected" : ""}>已完成</option>
                <option value="exam" ${ui.status === "exam" ? "selected" : ""}>仅看考卷日</option>
              </select>
              <input id="inpSubSearch" class="input" style="flex:1;min-width:180px;padding:5px 10px" placeholder="搜索日期、章节或关键词（如 Ch.4 / 傅里叶 / 2027-01）…" value="${esc(ui.q)}" />
              <span id="subHitBadge" class="badge tabular">${tasks.length} 项</span>
              <button type="button" id="btnSubReset" class="btn sm ghost hidden">重置</button>
            </div>
            <div id="subDateChipRow" class="filter-row hidden">
              <span class="badge sky tabular" id="subDateChipTxt"></span>
              <button type="button" id="btnSubClearDate" class="btn sm soft">查看全部日期</button>
            </div>
          </div>

          <div id="subTaskList" class="task-list" style="max-height:680px;overflow-y:auto;padding-right:2px"></div>
        </div>

        <!-- 右栏：学科专属排期月历（一眼看清哪天有课/有安排/有考卷/已完成） -->
        <aside class="today-aside">
          <div class="side-cal-card" id="subCalBox"></div>
        </aside>
      </div>
    `;

    const renderSubCal = () => {
      const calBox = body.querySelector("#subCalBox");
      if (!calBox) return;
      const y = ui.year;
      const m = ui.month;
      const firstDow = (new Date(y, m - 1, 1).getDay() + 6) % 7;
      const daysInMonth = new Date(y, m, 0).getDate();
      const todayStr = todayIso();
      let cells = "";
      for (let i = 0; i < firstDow; i++) cells += `<div></div>`;
      const examMark = subId;
      let monthPlanDays = 0;
      let monthExamDays = 0;
      let monthDoneDays = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const items = dayMap.get(iso) || [];
        const hasPlan = items.length > 0;
        const hasExam = items.some(x => x.task.is_exam);
        const allDone = hasPlan && items.every(x => Boolean(store.state.checkins[iso]?.[x.task.id]?.done));
        if (hasPlan) monthPlanDays++;
        if (hasExam) monthExamDays++;
        if (allDone) monthDoneDays++;

        const titleTip = hasPlan ? items.map(x => `${x.task.time_range ? x.task.time_range + " " : ""}${x.task.title}`).join(" | ") : "当日无本学科排期";
        const calLabel = [iso, hasPlan && "有安排", hasExam && "考卷日", allDone && "已完成"].filter(Boolean).join("，");
        cells += `
          <button type="button" class="side-cal-cell ${hasPlan ? `has-plan sub-${subId}` : ""} ${ui.pickDate === iso ? "is-selected" : ""} ${iso === todayStr ? "is-today" : ""}" data-sub-cal="${iso}" aria-label="${calLabel}" aria-pressed="${ui.pickDate === iso}"${iso === todayStr ? ' aria-current="date"' : ""} title="${esc(titleTip)}">
            <span>${d}</span>
            <span class="side-cal-dots" aria-hidden="true">
              ${hasPlan ? `<i class="cal-mark plan" aria-hidden="true"></i>` : ""}
              ${hasExam ? `<i class="cal-mark ${examMark}" aria-hidden="true"></i>` : ""}
              ${allDone ? `<i class="cal-mark done" aria-hidden="true"></i>` : ""}
            </span>
          </button>
        `;
      }

      calBox.innerHTML = `
        <div class="side-cal-hd">
          <button id="subCalPrev" class="icon-btn sm" type="button" aria-label="上个月">‹</button>
          <span class="side-cal-title tabular">${y}年${String(m).padStart(2, "0")}月</span>
          <div style="display:flex;gap:4px">
            <button id="subCalToday" class="btn sm ghost" type="button" style="padding:2px 6px;font-size:11px">今</button>
            <button id="subCalNext" class="icon-btn sm" type="button" aria-label="下个月">›</button>
          </div>
        </div>
        <div class="side-cal-wk"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>
        <div class="side-cal-grid">${cells}</div>
        <div class="side-cal-legend">
          <span><i class="cal-mark plan" aria-hidden="true"></i>有课/安排</span>
          <span><i class="cal-mark ${examMark}" aria-hidden="true"></i>考卷日</span>
          <span><i class="cal-mark done" aria-hidden="true"></i>已完成</span>
        </div>
        <div class="sub-cal-stat-row tabular">
          <div class="sub-cal-stat"><b>${monthPlanDays}</b><span>本月安排</span></div>
          <div class="sub-cal-stat"><b>${monthExamDays}</b><span>本月考卷</span></div>
          <div class="sub-cal-stat"><b>${monthDoneDays}</b><span>本月已打卡</span></div>
        </div>
        <div class="card-sub" style="margin-top:8px;text-align:center">点击日历任意日期筛选当天任务（再点一次恢复全部）</div>
      `;

      calBox.querySelector("#subCalPrev").addEventListener("click", () => {
        ui.month--; if (ui.month < 1) { ui.month = 12; ui.year--; }
        renderSubCal();
      });
      calBox.querySelector("#subCalNext").addEventListener("click", () => {
        ui.month++; if (ui.month > 12) { ui.month = 1; ui.year++; }
        renderSubCal();
      });
      calBox.querySelector("#subCalToday").addEventListener("click", () => {
        const t = todayIso();
        const [ty, tm] = t.split("-").map(Number);
        ui.year = ty; ui.month = tm;
        renderSubCal();
      });
      calBox.querySelectorAll("[data-sub-cal]").forEach(b => b.addEventListener("click", () => {
        const iso = b.dataset.subCal;
        ui.pickDate = ui.pickDate === iso ? "" : iso;
        renderSubCal();
        renderSubList();
      }));
    };

    const renderSubList = () => {
      const q = ui.q.trim().toLowerCase();
      const filtered = tasks.filter(x => {
        const isDone = Boolean(store.state.checkins[x.date]?.[x.task.id]?.done);
        if (ui.pickDate && x.date !== ui.pickDate) return false;
        if (ui.phase !== "all" && x.phase !== ui.phase) return false;
        if (!matchSubCat(subId, x, ui.cat)) return false;
        if (ui.status === "todo" && isDone) return false;
        if (ui.status === "done" && !isDone) return false;
        if (ui.status === "exam" && !x.task.is_exam) return false;
        if (q && !`${x.date} ${x.phase} ${x.task.title} ${x.task.detail || ""} ${x.task.time_range || ""}`.toLowerCase().includes(q)) return false;
        return true;
      });

      const badge = body.querySelector("#subHitBadge");
      if (badge) badge.textContent = `${filtered.length} / ${tasks.length} 项`;
      const isDirty = Boolean(ui.pickDate) || ui.phase !== "all" || ui.cat !== "all" || ui.status !== "all" || Boolean(q);
      body.querySelector("#btnSubReset")?.classList.toggle("hidden", !isDirty);

      const chipRow = body.querySelector("#subDateChipRow");
      const chipTxt = body.querySelector("#subDateChipTxt");
      if (chipRow && chipTxt) {
        chipRow.classList.toggle("hidden", !ui.pickDate);
        if (ui.pickDate) chipTxt.textContent = `📅 当前日历筛选：${ui.pickDate}（${filtered.length} 项安排）`;
      }

      const listEl = body.querySelector("#subTaskList");
      if (!listEl) return;
      listEl.innerHTML = filtered.length ? filtered.map(x => {
        const isDone = Boolean(store.state.checkins[x.date]?.[x.task.id]?.done);
        return `
          <div class="task-card sub-${esc(subId)} ${isDone ? "is-done" : ""}" style="padding:10px 13px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
              <div style="display:flex;align-items:flex-start;gap:10px;min-width:0;flex:1">
                <input type="checkbox" class="task-check" data-sub-chk="${x.date}|${esc(x.task.id)}" ${isDone ? "checked" : ""} style="margin-top:2px" />
                <div style="min-width:0;flex:1">
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:3px">
                    <span class="badge tabular">${x.date}</span>
                    ${x.task.time_range ? `<span class="badge tabular">${esc(x.task.time_range)}</span>` : ""}
                    <span class="badge">${esc(x.phase)}</span>
                    ${x.task.is_exam ? `<span class="badge warn">考卷日</span>` : ""}
                  </div>
                  <div class="task-title" style="font-size:13.5px">${esc(x.task.title)}</div>
                  ${x.task.detail ? `<div class="task-detail">${esc(x.task.detail)}</div>` : ""}
                </div>
              </div>
              <button type="button" class="btn sm soft" data-jump-day="${x.date}" style="flex-shrink:0">跳至该日</button>
            </div>
          </div>
        `;
      }).join("") : `<div style="text-align:center;padding:34px 12px;color:var(--text-muted)">${ui.pickDate ? `${ui.pickDate} 当日无「${esc(meta.name)}」排期任务，可点上方「查看全部日期」或选择日历中带圆点的日期。` : "暂无符合筛选条件的排期任务，试试放宽条件或清空搜索词。"}</div>`;

      listEl.querySelectorAll("[data-sub-chk]").forEach(ck => ck.addEventListener("change", () => {
        const [d, tid] = ck.dataset.subChk.split("|");
        store.toggleTask(d, tid, ck.checked);
        const nowDone = tasks.filter(x => Boolean(store.state.checkins[x.date]?.[x.task.id]?.done)).length;
        const nowPct = tasks.length ? Math.round((nowDone / tasks.length) * 100) : 0;
        const nextItem = tasks.find(x => !store.state.checkins[x.date]?.[x.task.id]?.done);
        const subEl = host.querySelector("#subSubtitle");
        if (subEl) subEl.textContent = `全周期共 ${tasks.length} 次排期任务 · 已完成 ${nowDone} 次 (${nowPct}%)`;
        const kpiEl = host.querySelector("#subDoneKpi");
        if (kpiEl) kpiEl.innerHTML = `${nowPct}% <span class="card-sub">${nowDone}/${tasks.length}</span>`;
        const nextKpi = host.querySelector("#subNextUndoneKpi");
        if (nextKpi) nextKpi.textContent = nextItem ? nextItem.date : "已全部完成";
        const nextBtn = host.querySelector("#btnSubNextUndone");
        if (nextBtn) {
          nextBtn.classList.toggle("hidden", !nextItem);
          if (nextItem) {
            nextBtn.dataset.jumpDay = nextItem.date;
            nextBtn.textContent = `跳至下一场 (${nextItem.date.slice(5)}) →`;
          }
        }
        renderSubCal();
        renderSubList();
      }));
      listEl.querySelectorAll("[data-jump-day]").forEach(b => b.addEventListener("click", () => {
        store.setDate(b.dataset.jumpDay);
        navigate("today");
      }));
    };

    renderSubCal();
    renderSubList();

    body.querySelectorAll("[data-sphase]").forEach(b => b.addEventListener("click", () => {
      ui.phase = b.dataset.sphase;
      body.querySelectorAll("[data-sphase]").forEach(x => x.classList.toggle("is-active", x.dataset.sphase === ui.phase));
      renderSubList();
    }));
    body.querySelectorAll("[data-scat]").forEach(b => b.addEventListener("click", () => {
      ui.cat = b.dataset.scat;
      body.querySelectorAll("[data-scat]").forEach(x => x.classList.toggle("is-active", x.dataset.scat === ui.cat));
      renderSubList();
    }));
    body.querySelector("#selSubStatus").addEventListener("change", e => { ui.status = e.target.value; renderSubList(); });
    body.querySelector("#inpSubSearch").addEventListener("input", e => { ui.q = e.target.value; renderSubList(); });
    body.querySelector("#btnSubClearDate").addEventListener("click", () => { ui.pickDate = ""; renderSubCal(); renderSubList(); });
    body.querySelector("#btnSubReset").addEventListener("click", () => {
      ui.pickDate = ""; ui.phase = "all"; ui.cat = "all"; ui.status = "all"; ui.q = "";
      renderSubjectPage(host, subId, navigate);
    });
  } else if (engTab === "listening") {
    const isAudioItem = f => f.category === "audio" || (f.mime || "").startsWith("audio/") || /\.(?:mp3|aac|m4a|wav|ogg|opus|flac)$/i.test(f.name || f.url || "");
    const isPdfItem = f => (f.mime || "").includes("pdf") || /\.pdf$/i.test(f.name || f.url || "");
    const audios = allFiles.filter(isAudioItem);
    const scripts = allFiles.filter(f => f.category === "transcript" || (isPdfItem(f) && /听力|listening/i.test(`${f.title || ""} ${f.name || ""} ${f.url || ""}`)));
    body.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">
        <label class="btn sm pri">⬆️ 上传听力音频 (MP3/M4A/WAV)<input id="upAudio" type="file" multiple accept="audio/*" class="hidden" /></label>
        <label class="btn sm soft">⬆️ 上传听力原文 PDF<input id="upScriptPdf" type="file" multiple accept=".pdf" class="hidden" /></label>
      </div>
      <div id="audioPlayerBar" class="hidden card" style="padding:12px;margin-bottom:12px;background:var(--bg-subtle)">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
          <strong id="curAudioName" style="font-size:13px">音频</strong>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" class="btn sm" id="btnRew5">⏪ -5s</button>
            <button type="button" class="btn sm" id="btnFwd5">⏩ +5s</button>
            <select id="selAudioRate" class="select" style="padding:4px 8px;font-size:12px">
              <option value="0.8">0.8x</option><option value="1" selected>1.0x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option>
            </select>
          </div>
        </div>
        <audio id="engAudioEl" controls style="width:100%"></audio>
      </div>
      <div class="grid-2">
        <div class="card" style="padding:12px">
          <strong style="font-size:13px">🎧 听力音频 (${audios.length})</strong>
          <div class="task-list" style="margin-top:8px">
            ${audios.length ? audios.map(a => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <button type="button" class="btn sm" style="flex:1;justify-content:flex-start" data-play-audio="${esc(a.id)}">▶ ${esc(a.title)}</button>
                ${a.source === "local" ? `<button type="button" class="btn sm danger" data-del-eng="${esc(a.id)}">删</button>` : `<span class="badge">内置</span>`}
              </div>
            `).join("") : `<div class="card-sub">暂无音频，点击上方上传 MP3/M4A</div>`}
          </div>
        </div>
        <div class="card" style="padding:12px">
          <strong style="font-size:13px">📄 听力原文 PDF (${scripts.length})</strong>
          <div class="task-list" style="margin-top:8px">
            ${scripts.length ? scripts.map(s => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <button type="button" class="btn sm soft" style="flex:1;justify-content:flex-start" data-open-epdf="${esc(s.id)}">📖 ${esc(s.title)}</button>
                ${s.source === "local" ? `<button type="button" class="btn sm danger" data-del-eng="${esc(s.id)}">删</button>` : `<span class="badge">内置</span>`}
              </div>
            `).join("") : `<div class="card-sub">暂无原文 PDF，点击上方上传</div>`}
          </div>
        </div>
      </div>
    `;
    const up = async (files, cat) => {
      for (const f of Array.from(files || [])) {
        await idbPut("practice_files", { id: uid("eng"), title: f.name.replace(/\.[^.]+$/, ""), name: f.name, subject: "english", category: cat, mime: f.type, size: f.size, blob: f, createdAt: Date.now() });
      }
      renderSubjectPage(host, subId, navigate);
    };
    body.querySelector("#upAudio").addEventListener("change", e => up(e.target.files, "audio"));
    body.querySelector("#upScriptPdf").addEventListener("change", e => up(e.target.files, "transcript"));
    const audioEl = body.querySelector("#engAudioEl");
    body.querySelectorAll("[data-play-audio]").forEach(b => b.addEventListener("click", () => {
      const item = audios.find(x => x.id === b.dataset.playAudio);
      if (!item || (!item.blob && !item.url)) return;
      if (activeAudioUrl) { URL.revokeObjectURL(activeAudioUrl); activeAudioUrl = ""; }
      if (item.blob) {
        activeAudioUrl = URL.createObjectURL(item.blob);
        audioEl.src = activeAudioUrl;
      } else {
        audioEl.src = item.url;
      }
      body.querySelector("#curAudioName").textContent = item.title;
      body.querySelector("#audioPlayerBar").classList.remove("hidden");
      audioEl.play().catch(() => {});
    }));
    body.querySelector("#btnRew5").addEventListener("click", () => { audioEl.currentTime = Math.max(0, audioEl.currentTime - 5); });
    body.querySelector("#btnFwd5").addEventListener("click", () => { audioEl.currentTime += 5; });
    body.querySelector("#selAudioRate").addEventListener("change", e => { audioEl.playbackRate = Number(e.target.value) || 1; });
  } else if (engTab === "reading") {
    const isPdfItem = f => (f.mime || "").includes("pdf") || /\.pdf$/i.test(f.name || f.url || "");
    const reads = allFiles.filter(f => f.category === "reading" || (isPdfItem(f) && f.category !== "transcript"));
    body.innerHTML = `
      <div style="margin-bottom:12px">
        <label class="btn sm pri">⬆️ 批量上传英语阅读真题 PDF<input id="upReadPdf" type="file" multiple accept=".pdf" class="hidden" /></label>
      </div>
      <div class="task-list">
        ${reads.length ? reads.map(r => `
          <div class="task-card sub-english" style="padding:10px 12px;flex-direction:row;align-items:center;justify-content:space-between">
            <div><strong style="font-size:13.5px">${esc(r.title)}</strong><div class="card-sub">${r.source === "builtin" ? "内置资料库" : fmtBytes(r.size)}</div></div>
            <div style="display:flex;gap:6px;align-items:center">
              <button type="button" class="btn sm pri" data-open-epdf="${esc(r.id)}">📖 打开阅读/批注</button>
              ${r.source === "local" ? `<button type="button" class="btn sm danger" data-del-eng="${esc(r.id)}">删</button>` : ""}
            </div>
          </div>
        `).join("") : `<div class="card-sub">暂无阅读 PDF，点击上方批量导入</div>`}
      </div>
    `;
    body.querySelector("#upReadPdf").addEventListener("change", async e => {
      for (const f of Array.from(e.target.files || [])) {
        await idbPut("practice_files", { id: uid("eng"), title: f.name.replace(/\.[^.]+$/, ""), name: f.name, subject: "english", category: "reading", mime: f.type, size: f.size, blob: f, createdAt: Date.now() });
      }
      renderSubjectPage(host, subId, navigate);
    });
  } else if (engTab === "translate") {
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <p class="card-sub">纯手动触发：输入或粘贴阅读/听力中的单词或长难句，点击「翻译」后才会查询。</p>
        <textarea id="inpEngTrans" class="textarea" rows="4" placeholder="输入英文单词或长难句…"></textarea>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn pri" id="btnDoEngTrans">🔍 翻译</button>
          <button type="button" class="btn" id="btnSpeakEngTrans">🔊 朗读</button>
        </div>
        <div id="engTransRes" class="card hidden" style="padding:12px;background:var(--bg-subtle)"></div>
      </div>
    `;
    body.querySelector("#btnDoEngTrans").addEventListener("click", async () => {
      const box = body.querySelector("#engTransRes");
      box.classList.remove("hidden");
      box.textContent = "查询中…";
      const r = await manualTranslate(body.querySelector("#inpEngTrans").value);
      box.innerHTML = r.ok ? `<strong>【${esc(r.source)}】</strong><div style="margin-top:4px">${esc(r.meaning)}</div>` : esc(r.msg);
    });
    body.querySelector("#btnSpeakEngTrans").addEventListener("click", () => speakWord(body.querySelector("#inpEngTrans").value));
  }

  body.querySelectorAll("[data-open-epdf]").forEach(b => b.addEventListener("click", () => {
    const item = allFiles.find(x => x.id === b.dataset.openEpdf);
    if (item) openPdfReader({ src: item.url || "", blob: item.blob || null, title: item.title, pdfKey: (item.source === "builtin" ? "practice::" : "eng::") + item.id });
  }));
  body.querySelectorAll("[data-del-eng]").forEach(b => b.addEventListener("click", async () => {
    await idbDelete("practice_files", b.dataset.delEng);
    showToast("已删除");
    renderSubjectPage(host, subId, navigate);
  }));

  host.querySelector("#btnOpenSigPages")?.addEventListener("click", async () => {
    let keys;
    let pages;
    const button = host.querySelector("#btnOpenSigPages");
    button.disabled = true;
    try {
      pages = await ensureSignalPages();
      keys = Object.keys(pages);
      if (!keys.length) throw new Error("暂无讲义");
    } catch {
      return showToast("844 讲义暂时无法加载，请检查网络后重试。");
    } finally {
      button.disabled = false;
    }
    if (!host.isConnected) return;
    const pageSize = 12;
    const sections = [
      { key: "main_", label: "主讲义" },
      { key: "supp_", label: "补充讲义" }
    ];
    openModal({
      title: `💠 西大 844 信号高清讲义图库 · 共 ${keys.length} 页`,
      wide: true,
      bodyHtml: `<div class="row" style="flex-wrap:wrap;margin-bottom:10px">
        <label>资料 <select class="select" id="sigGallerySection">
          ${sections.map(({ key, label }) => `<option value="${key}">${label}</option>`).join("")}
        </select></label>
        <button type="button" class="btn sm" id="sigGalleryPrev">上一组</button>
        <button type="button" class="btn sm" id="sigGalleryNext">下一组</button>
        <span class="card-sub" id="sigGalleryRange" aria-live="polite"></span>
      </div>
      <div id="sigGalleryImages" style="display:flex;flex-direction:column;gap:12px"></div>`,
      onMount(wrap) {
        const selector = wrap.querySelector("#sigGallerySection");
        const previous = wrap.querySelector("#sigGalleryPrev");
        const next = wrap.querySelector("#sigGalleryNext");
        const range = wrap.querySelector("#sigGalleryRange");
        const grid = wrap.querySelector("#sigGalleryImages");
        let start = 0;
        const render = () => {
          const current = keys.filter(key => key.startsWith(selector.value));
          const label = sections.find(section => section.key === selector.value).label;
          const group = current.slice(start, start + pageSize);
          range.textContent = group.length ? `第 ${start + 1}–${start + group.length} 页 / ${current.length} 页` : "暂无页面";
          previous.disabled = start === 0;
          next.disabled = start + pageSize >= current.length;
          grid.innerHTML = group.map((key, i) => `<img src="${esc(pages[key])}" loading="lazy" style="width:100%;border-radius:8px;border:1px solid var(--border)" alt="${label}第 ${start + i + 1} 页" />`).join("");
          wrap.querySelector(".modal-bd").scrollTop = 0;
        };
        selector.addEventListener("change", () => { start = 0; render(); });
        previous.addEventListener("click", () => { start -= pageSize; render(); });
        next.addEventListener("click", () => { start += pageSize; render(); });
        render();
      }
    });
  });
  host.querySelectorAll("[data-jump-day]").forEach(b => b.addEventListener("click", () => {
    store.setDate(b.dataset.jumpDay);
    navigate("today");
  }));
}
