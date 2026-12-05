/* 28考研全周期打卡 (v1.0.0) · 专注计时器（原版3小时切换 + 原版任务专注页 + 自定义时长/白噪音轻铃/考场节奏条/考后登分入库） */
import { BIOCLOCK_SLOTS, TIMER_PRESETS, timerEngine } from "../core/timer.js";
import { createHourglass, openTimerFullscreen, setHourglassState } from "../core/effects.js";
import { getAmbienceState, playExamBell, setAmbienceMode, setAmbienceVolume } from "../core/audio.js";
import { openAutoGradeModal } from "../core/auto-grade.js";
import { openModal, showToast } from "../core/modal.js";
import { getEffectiveTasks, lsGet, lsSet, store } from "../core/storage.js";
import { esc, todayIso } from "../core/utils.js";

const LOGS_KEY = "kaoyan28_v2_timer_logs";
const SCRATCH_KEY = "kaoyan28_v2_timer_scratch";
let pacingSub = "math";

const PACING_GUIDES = {
  math: {
    name: "数学二 (180m)",
    tip: "选填严控 60 分钟内，遇卡壳题标记跳过，务必留出 10–15 分钟复核计算符号与上下限。",
    segs: [
      { label: "选择题 (10题)", min: 35, color: "#60a5fa", soft: "#dbeafe", fg: "#1d4ed8" },
      { label: "填空题 (6题)", min: 25, color: "#818cf8", soft: "#e0e7ff", fg: "#4338ca" },
      { label: "解答题 (6大题)", min: 105, color: "#34d399", soft: "#d1fae5", fg: "#065f46" },
      { label: "检查复核", min: 15, color: "#fbbf24", soft: "#fef3c7", fg: "#92400e" }
    ]
  },
  signal: {
    name: "西大 844 信号 (180m)",
    tip: "先稳拿基础卷积/傅里叶/拉氏/Z变换计算分，系统框图与状态方程画清符号，最后核对收敛域 ROC。",
    segs: [
      { label: "选填/概念基础", min: 25, color: "#2dd4bf", soft: "#ccfbf1", fg: "#0f766e" },
      { label: "时域/卷积/频域计算", min: 55, color: "#38bdf8", soft: "#e0f2fe", fg: "#0369a1" },
      { label: "拉氏/Z变换与系统分析", min: 75, color: "#818cf8", soft: "#e0e7ff", fg: "#4338ca" },
      { label: "收敛域与计算复核", min: 25, color: "#fbbf24", soft: "#fef3c7", fg: "#92400e" }
    ]
  },
  english: {
    name: "英语二 (180m)",
    tip: "阅读 + 大小作文占 65 分是绝对命脉！建议先写作文或先做阅读，完型最后 15 分钟收尾。",
    segs: [
      { label: "阅读 4 篇", min: 70, color: "#fb923c", soft: "#ffedd5", fg: "#c2410c" },
      { label: "大作文", min: 35, color: "#f59e0b", soft: "#fef3c7", fg: "#92400e" },
      { label: "小作文", min: 15, color: "#fcd34d", soft: "#fef9c3", fg: "#854d0e" },
      { label: "翻译", min: 20, color: "#60a5fa", soft: "#dbeafe", fg: "#1d4ed8" },
      { label: "新题型", min: 15, color: "#34d399", soft: "#d1fae5", fg: "#065f46" },
      { label: "完型+涂卡", min: 25, color: "#a78bfa", soft: "#f3e8ff", fg: "#6d28d9" }
    ]
  },
  politics: {
    name: "考研政治 (180m)",
    tip: "单选题求稳快，多选题重点抓题干关键词；分析题 5 道每道 18–20 分钟，分条作答、字迹工整。",
    segs: [
      { label: "单选题 (16题)", min: 20, color: "#c084fc", soft: "#f3e8ff", fg: "#7e22ce" },
      { label: "多选题 (17题)", min: 45, color: "#818cf8", soft: "#e0e7ff", fg: "#4338ca" },
      { label: "分析题 (5大题)", min: 100, color: "#fb923c", soft: "#ffedd5", fg: "#c2410c" },
      { label: "涂卡与补全", min: 15, color: "#34d399", soft: "#d1fae5", fg: "#065f46" }
    ]
  }
};

function getTimerLogs() {
  const arr = lsGet(LOGS_KEY, []);
  return Array.isArray(arr) ? arr : [];
}

function addTimerLog(label, mins) {
  if (!mins || mins < 1) return;
  const now = new Date();
  const timeStr = `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const logs = getTimerLogs();
  logs.unshift({ label: String(label || "专注计时"), mins: Math.round(mins), timeStr });
  lsSet(LOGS_KEY, logs.slice(0, 20));
}

function computeEta(remSec) {
  const eta = new Date(Date.now() + Math.max(0, remSec) * 1000);
  return `${String(eta.getHours()).padStart(2, "0")}:${String(eta.getMinutes()).padStart(2, "0")}`;
}

function renderAmbienceCardHtml() {
  const amb = getAmbienceState();
  const modes = [
    { id: "off", label: "🔇 静音" },
    { id: "rain", label: "🌧️ 细雨声" },
    { id: "library", label: "📚 图书馆" },
    { id: "hearth", label: "🔥 暖炉粉噪" }
  ];
  return `
    <div class="card tone-teal">
      <div class="card-hd" style="margin-bottom:8px">
        <div>
          <h3 class="card-title">🔊 专注白噪音 &amp; 考场轻铃</h3>
          <p class="card-sub">纯离线实时合成，零流量消耗</p>
        </div>
        <button type="button" id="btnTestBell" class="btn sm soft">🔔 试听铃声</button>
      </div>
      <div class="amb-btn-row">
        ${modes.map(m => `<button type="button" class="amb-chip ${amb.mode === m.id ? "is-active" : ""}" data-amb-mode="${m.id}">${m.label}</button>`).join("")}
      </div>
      <div class="amb-vol-row">
        <span style="font-size:12px;color:var(--text-muted);white-space:nowrap">音量</span>
        <input id="inpAmbVol" type="range" min="0.05" max="1" step="0.05" value="${amb.volume}" style="flex:1;accent-color:var(--brand)" />
        <span id="ambVolText" class="tabular" style="font-size:11.5px;color:var(--text-muted);width:34px;text-align:right">${Math.round(amb.volume * 100)}%</span>
      </div>
      <div class="bell-opts-row">
        <label><input type="checkbox" id="chkBell30" ${timerEngine.bell30 ? "checked" : ""} /> 剩30分轻铃</label>
        <label><input type="checkbox" id="chkBell15" ${timerEngine.bell15 ? "checked" : ""} /> 剩15分轻铃</label>
        <label><input type="checkbox" id="chkBellEnd" ${timerEngine.bellEnd ? "checked" : ""} /> 交卷终铃</label>
      </div>
    </div>
  `;
}

function renderPacingCardHtml() {
  const g = PACING_GUIDES[pacingSub] || PACING_GUIDES.math;
  return `
    <div class="card tone-sky pacing-card">
      <div class="card-hd" style="margin-bottom:10px">
        <div>
          <h3 class="card-title">🎯 四科 180 分钟考场时间分配参考</h3>
          <p class="card-sub">${esc(g.tip)}</p>
        </div>
        <div class="pill-tabs">
          ${Object.entries(PACING_GUIDES).map(([k, v]) => `
            <button type="button" class="pill-tab ${pacingSub === k ? "is-active" : ""}" data-pacing-sub="${k}">${esc(v.name.split(" ")[0])}</button>
          `).join("")}
        </div>
      </div>
      <div class="pacing-bar">
        ${g.segs.map(s => `<div class="pacing-seg" style="flex:${s.min};background:${s.color}" title="${esc(s.label)} · ${s.min}分钟">${s.min >= 20 ? `${s.min}m` : ""}</div>`).join("")}
      </div>
      <div class="pacing-legend">
        ${g.segs.map(s => `
          <div class="pacing-chip" style="background:${s.soft};color:${s.fg}">
            <span class="pacing-dot" style="background:${s.color}"></span>
            <strong>${esc(s.label)}</strong>
            <span class="tabular">${s.min} 分钟</span>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function bindSharedAmbienceAndPacing(host, rerender) {
  host.querySelectorAll("[data-amb-mode]").forEach(b => b.addEventListener("click", () => {
    setAmbienceMode(b.dataset.ambMode);
    host.querySelectorAll("[data-amb-mode]").forEach(x => x.classList.toggle("is-active", x.dataset.ambMode === b.dataset.ambMode));
    showToast(b.dataset.ambMode === "off" ? "已关闭专注白噪音" : `已开启：${b.textContent.trim()}`);
  }));
  host.querySelector("#inpAmbVol")?.addEventListener("input", e => {
    const v = Number(e.target.value);
    setAmbienceVolume(v);
    const t = host.querySelector("#ambVolText");
    if (t) t.textContent = `${Math.round(v * 100)}%`;
  });
  host.querySelector("#btnTestBell")?.addEventListener("click", () => {
    playExamBell("checkpoint");
    showToast("🔔 已播放考场轻铃提醒");
  });
  host.querySelector("#chkBell30")?.addEventListener("change", e => { timerEngine.bell30 = e.target.checked; });
  host.querySelector("#chkBell15")?.addEventListener("change", e => { timerEngine.bell15 = e.target.checked; });
  host.querySelector("#chkBellEnd")?.addEventListener("change", e => { timerEngine.bellEnd = e.target.checked; });
  host.querySelectorAll("[data-pacing-sub]").forEach(b => b.addEventListener("click", () => {
    pacingSub = b.dataset.pacingSub;
    rerender();
  }));
}

function renderFocusView(host, navigate) {
  const ft = timerEngine.focusTask || { subject: "学习任务", timeRange: "自由时段", title: timerEngine.modeLabel, minutes: Math.round(timerEngine.totalSec / 60) };
  const pct = timerEngine.totalSec ? Math.round((timerEngine.remSec / timerEngine.totalSec) * 100) : 100;
  const activeAffair = timerEngine.activeAffair;
  const affairElapsed = activeAffair ? Math.max(0, Math.floor((Date.now() - activeAffair.startedAt) / 1000)) : 0;
  const todayDate = ft.date || store.state.selectedDate;
  const todayTasks = getEffectiveTasks(todayDate);
  const ck = store.state.checkins[todayDate] || {};
  const scratchKey = `${SCRATCH_KEY}_${todayDate}_${ft.id || "focus"}`;
  const scratchVal = lsGet(scratchKey, "");

  host.innerHTML = `
    <div class="focus-shell">
      <div class="focus-top-row">
        <div class="row">
          <button id="btnFocusBackToday" type="button" class="btn sm focus-back-btn">← 返回今日打卡</button>
          <button id="btnSwitchExamTimer" type="button" class="btn sm ghost">切换 3 小时考卷计时</button>
        </div>
        <div class="row">
          <button id="btnFocusFs" type="button" class="btn sm focus-amber-btn">⛶ 纯净全屏</button>
          <span id="focusStatusPill" class="focus-status-pill">
            <span class="focus-dot"></span>
            <span id="focusStatusTxt">${activeAffair ? "临时事务暂停中" : (timerEngine.running ? "距结束 · 专注中" : "已暂停 · 待继续")}</span>
          </span>
        </div>
      </div>

      <div class="timer-split-grid">
        <!-- 左侧：原版暖金任务专注卡 -->
        <div class="focus-card">
          <div class="focus-card-hd">
            <div style="min-width:0">
              <div class="row" style="gap:6px;margin-bottom:4px">
                <span class="focus-sub-badge">${esc(ft.subject || "专注任务")}</span>
                ${ft.timeRange ? `<span class="focus-range tabular">${esc(ft.timeRange)}</span>` : ""}
              </div>
              <h2 class="focus-title">${esc(ft.title || "当前专注学习任务")}</h2>
            </div>
            <span id="focusEtaPill" class="focus-eta tabular">预计 ${computeEta(timerEngine.remSec)} 结束</span>
          </div>

          <div class="focus-stage">
            <div id="focusHgMount" class="focus-hg-mount"></div>
            <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px">
              <div style="display:flex;align-items:center;justify-content:space-between">
                <span class="focus-stage-label">距结束</span>
                <span id="focusPctText" class="focus-stage-pct tabular">${pct}%</span>
              </div>
              <div id="focusClock" class="focus-clock tabular">${timerEngine.fmt(timerEngine.remSec)}</div>
              <div class="focus-bar"><div id="focusBarFill" class="focus-bar-fill" style="width:${pct}%"></div></div>
              <div class="focus-tip">后台运行 / 切换页面自动保持进度，不重置</div>
            </div>
          </div>

          <div id="focusAffairActiveBox" class="focus-affair-active ${activeAffair ? "" : "hidden"}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <div style="font-size:12.5px;font-weight:800;color:#9a3412">⏸ 临时事务暂停中：<span id="focusAffairName">${esc(activeAffair?.name || "")}</span></div>
              <span id="focusAffairElapsed" class="tabular" style="font-size:12px;font-weight:800;color:#c2410c">已耗时 ${timerEngine.fmtMinSec(affairElapsed)}</span>
            </div>
            <button id="btnFocusAffairResume" type="button" class="btn focus-primary-btn" style="width:100%">▶ 结束临时事务 · 恢复倒计时</button>
          </div>

          <div class="row" style="gap:8px">
            <button id="btnFocusStart" type="button" class="btn focus-primary-btn" style="flex:1" ${timerEngine.running ? "disabled" : ""}>
              ${timerEngine.running ? "⏳ 专注进行中（如需暂停请登记下方临时事务）" : "▶ 开始 / 恢复专注倒计时"}
            </button>
            <button type="button" class="btn sm" data-adj-min="10">+10分</button>
            <button id="btnFocusEnd" type="button" class="btn">结束</button>
          </div>

          <div class="focus-affair-sec">
            <div style="display:flex;align-items:center;justify-content:space-between">
              <span style="font-size:12.5px;font-weight:800;color:var(--text-main)">📌 临时事务（添加后将弹窗确认是否暂停）</span>
              <span id="focusAffairCount" style="font-size:11.5px;font-weight:700;color:#b45309">${timerEngine.affairLogs.length} 条记录</span>
            </div>
            <div class="row" style="gap:6px">
              ${["临时吃个饭", "临时有事", "去洗手间", "接电话/回消息"].map(n => `
                <button type="button" class="focus-affair-chip" data-affair-name="${esc(n)}">${n === "临时吃个饭" ? "🍚 " : n === "临时有事" ? "📌 " : n === "去洗手间" ? "🚻 " : "📞 "}${esc(n)}</button>
              `).join("")}
            </div>
            <div style="display:flex;align-items:center;gap:6px;width:100%">
              <input id="inpFocusAffair" class="input" style="flex:1;min-width:0;width:100%" placeholder="输入其他临时事务（如：取快递、答疑）..." />
              <button id="btnFocusAffairAdd" type="button" class="btn sm focus-dark-amber-btn" style="flex-shrink:0">添加</button>
            </div>
            <details class="focus-affair-logs">
              <summary>查看本次临时事务记录（${timerEngine.affairLogs.length}）</summary>
              <div id="focusAffairList" style="margin-top:8px;display:flex;flex-direction:column;gap:4px">
                ${timerEngine.affairLogs.length ? timerEngine.affairLogs.map(l => `
                  <div style="display:flex;justify-content:space-between;font-size:12px">
                    <span>• ${esc(l.name)}（${esc(l.startStr)}–${esc(l.endStr)}）</span>
                    <span class="tabular" style="color:var(--text-muted)">${Math.max(1, Math.round(l.durSec / 60))} 分钟</span>
                  </div>
                `).join("") : `<div style="font-size:12px;color:var(--text-muted)">暂无临时事务记录</div>`}
              </div>
            </details>
          </div>
        </div>

        <!-- 右侧：本次随手记 + 白噪音/轻铃 + 今日任务速览 -->
        <div class="timer-side-col">
          <div class="card tone-indigo">
            <div class="card-hd" style="margin-bottom:8px">
              <div>
                <h3 class="card-title">📝 本次任务随手记</h3>
                <p class="card-sub">随手记卡壳题号、推导公式或作文提纲，自动保存</p>
              </div>
              <button id="btnFocusAutoGrade" type="button" class="btn sm soft">✨ 做完打分</button>
            </div>
            <textarea id="taFocusScratch" class="textarea timer-scratch-ta" style="min-height:135px" placeholder="在这里边计时边记要点、卡壳题号或复盘笔记…">${esc(scratchVal)}</textarea>
          </div>

          ${renderAmbienceCardHtml()}

          <div class="card tone-peach">
            <div class="card-hd" style="margin-bottom:8px">
              <h3 class="card-title">📋 今日任务速览</h3>
              <span class="badge tabular">${todayDate}</span>
            </div>
            <div class="timer-log-list">
              ${todayTasks.map(t => {
                const done = Boolean(ck[t.id]?.done);
                const isCur = t.id === ft.id;
                return `
                  <div class="timer-log-item" style="${isCur ? "border:1px solid #fcd34d;background:rgba(254,243,199,0.45)" : ""}">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;${done ? "text-decoration:line-through;opacity:0.6" : "font-weight:600"}">
                      ${done ? "✅" : (isCur ? "⏳" : "○")} ${esc(t.title)}
                    </span>
                    <span class="badge tabular">${esc(t.time_range || "自由")}</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      </div>

      ${renderPacingCardHtml()}
    </div>
  `;

  const hg = createHourglass(88, 112, "hero");
  host.querySelector("#focusHgMount")?.appendChild(hg);

  const sync = (eng) => {
    const clk = host.querySelector("#focusClock");
    if (!clk) return false;
    const p = eng.totalSec ? Math.round((eng.remSec / eng.totalSec) * 100) : 100;
    clk.textContent = eng.fmt(eng.remSec);
    const pctEl = host.querySelector("#focusPctText");
    if (pctEl) pctEl.textContent = `${p}%`;
    const bar = host.querySelector("#focusBarFill");
    if (bar) bar.style.width = `${p}%`;
    const eta = host.querySelector("#focusEtaPill");
    if (eta) eta.textContent = `预计 ${computeEta(eng.remSec)} 结束`;
    const st = host.querySelector("#focusStatusTxt");
    if (st) st.textContent = eng.activeAffair ? "临时事务暂停中" : (eng.running ? "距结束 · 专注中" : "已暂停 · 待继续");
    const box = host.querySelector("#focusAffairActiveBox");
    if (box) box.classList.toggle("hidden", !eng.activeAffair);
    if (eng.activeAffair) {
      const elp = Math.max(0, Math.floor((Date.now() - eng.activeAffair.startedAt) / 1000));
      const elpEl = host.querySelector("#focusAffairElapsed");
      if (elpEl) elpEl.textContent = `已耗时 ${eng.fmtMinSec(elp)}`;
      const nmEl = host.querySelector("#focusAffairName");
      if (nmEl) nmEl.textContent = eng.activeAffair.name;
    }
    const startBtn = host.querySelector("#btnFocusStart");
    if (startBtn) {
      startBtn.disabled = eng.running;
      startBtn.textContent = eng.running ? "⏳ 专注进行中（如需暂停请登记下方临时事务）" : "▶ 开始 / 恢复专注倒计时";
    }
    const elapsedProg = eng.totalSec > 0 ? Math.max(0.06, Math.min(0.98, 1 - eng.remSec / eng.totalSec)) : 0.1;
    setHourglassState(hg, elapsedProg, eng.running && eng.remSec > 0, "amber");
    return true;
  };
  sync(timerEngine);
  const unsub = timerEngine.subscribe(eng => { if (!sync(eng)) unsub(); });

  const confirmAffair = (name) => {
    const clean = String(name || "").trim();
    if (!clean) return showToast("请输入临时事务名称");
    openModal({
      title: "⏸ 是否因临时事务暂停倒计时？",
      bodyHtml: `<div style="font-size:13.5px;line-height:1.6">即将登记临时事务：<strong>${esc(clean)}</strong>。<br/>确认后将暂停当前任务倒计时并开始记录本次事务耗时；处理完毕后一键恢复。</div>`,
      footerHtml: `<button type="button" class="btn" data-close-modal>取消</button><button type="button" id="btnConfirmAffairOk" class="btn focus-primary-btn">确认暂停并记录</button>`,
      onMount(wrap, close) {
        wrap.querySelector("#btnConfirmAffairOk").addEventListener("click", () => {
          timerEngine.startAffair(clean);
          close();
          renderFocusView(host, navigate);
        });
      }
    });
  };

  bindSharedAmbienceAndPacing(host, () => renderFocusView(host, navigate));
  host.querySelectorAll("[data-adj-min]").forEach(b => b.addEventListener("click", () => {
    timerEngine.adjustMinutes(Number(b.dataset.adjMin));
    showToast(`已延长时间 +${b.dataset.adjMin} 分钟`);
  }));
  host.querySelector("#taFocusScratch")?.addEventListener("input", e => lsSet(scratchKey, e.target.value));
  host.querySelector("#btnFocusAutoGrade")?.addEventListener("click", () => openAutoGradeModal({ title: ft.title }));
  host.querySelector("#btnFocusBackToday").addEventListener("click", () => navigate?.("today"));
  host.querySelector("#btnSwitchExamTimer").addEventListener("click", () => {
    timerEngine.viewMode = "exam";
    renderTimerPage(host, navigate);
  });
  host.querySelector("#btnFocusFs").addEventListener("click", () => openTimerFullscreen(timerEngine));
  host.querySelector("#btnFocusStart").addEventListener("click", () => timerEngine.start());
  host.querySelector("#btnFocusAffairResume")?.addEventListener("click", () => {
    timerEngine.clearActiveAffair(true);
    renderFocusView(host, navigate);
  });
  host.querySelector("#btnFocusEnd").addEventListener("click", () => {
    openModal({
      title: "结束本次专注计时？",
      bodyHtml: `<div style="font-size:13.5px">结束后将停止当前倒计时并记入计时记录，返回今日打卡主页。</div>`,
      footerHtml: `<button type="button" class="btn" data-close-modal>继续专注</button><button type="button" id="btnEndFocusOk" class="btn pri">确认结束</button>`,
      onMount(wrap, close) {
        wrap.querySelector("#btnEndFocusOk").addEventListener("click", () => {
          const spentMin = Math.round((timerEngine.totalSec - timerEngine.remSec) / 60);
          if (spentMin >= 1) addTimerLog(ft.title, spentMin);
          timerEngine.reset();
          timerEngine.viewMode = "exam";
          timerEngine.focusTask = null;
          close();
          showToast("已结束本次专注计时");
          navigate?.("today");
        });
      }
    });
  });
  host.querySelectorAll("[data-affair-name]").forEach(b => b.addEventListener("click", () => confirmAffair(b.dataset.affairName)));
  host.querySelector("#btnFocusAffairAdd").addEventListener("click", () => {
    const inp = host.querySelector("#inpFocusAffair");
    confirmAffair(inp.value);
    inp.value = "";
  });
}

export function renderTimerPage(host, navigate) {
  if (timerEngine.viewMode === "focus" && timerEngine.focusTask) {
    renderFocusView(host, navigate);
    return;
  }

  const pct = timerEngine.totalSec ? Math.round((timerEngine.remSec / timerEngine.totalSec) * 100) : 100;
  const resetMins = Math.max(1, Math.round(timerEngine.totalSec / 60));
  const statusText = timerEngine.running ? "计时中" : (timerEngine.remSec < timerEngine.totalSec ? "已暂停" : "待开始");
  const scratchVal = lsGet(SCRATCH_KEY, "");
  const logs = getTimerLogs().slice(0, 5);

  host.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px">
      <div class="timer-split-grid">
        <!-- 左侧：原版 3 小时考卷 & 专项学习倒计时器 + 自定义时长微调 -->
        <div class="card tone-amber orig-timer-card">
          <div class="card-hd" style="align-items:flex-start">
            <div>
              <span class="orig-timer-pill">⏰ 180分钟全真限时</span>
              <h2 class="orig-timer-title">3小时考卷 &amp; 专项学习倒计时器</h2>
            </div>
            <div class="row">
              ${timerEngine.focusTask ? `<button id="btnReturnFocusTask" type="button" class="btn sm focus-amber-btn">返回任务专注页</button>` : ""}
              <span id="timerStatusBadge" class="badge ${timerEngine.running ? "warn" : ""}">${statusText}</span>
            </div>
          </div>

          <!-- 原版快捷时长模式切换按钮组 -->
          <div class="orig-timer-group">
            <div class="orig-timer-label">快捷时长模式（考卷 / 常规 / 作文专项）：</div>
            <div class="orig-dur-grid" id="timerDurationPresets">
              ${TIMER_PRESETS.map(p => `
                <button type="button"
                  data-tpreset-id="${p.id}"
                  data-tpreset="${p.sec}"
                  data-tlabel="${esc(p.title)}"
                  class="orig-dur-btn ${p.isWriting ? "is-writing" : ""} ${timerEngine.modeId === p.id ? "is-active" : ""}">
                  ${esc(p.label)}
                </button>
              `).join("")}
            </div>
            <div class="custom-dur-row">
              <span style="font-size:12px;color:var(--text-muted)">自定义分钟：</span>
              <input id="inpCustomMins" type="number" min="1" max="360" class="input tabular" style="width:76px;padding:4px 8px;font-size:12.5px" placeholder="如 45" />
              <button id="btnApplyCustomMins" type="button" class="btn sm">设定</button>
              <button type="button" class="btn sm soft" data-adj-min="5">+5分</button>
              <button type="button" class="btn sm soft" data-adj-min="10">+10分</button>
            </div>
          </div>

          <!-- 原版初试生物钟对齐时段预设（2列网格 + 政治跨2列） -->
          <div class="orig-timer-group">
            <div class="orig-timer-label">初试生物钟对齐时段预设：</div>
            <div class="orig-slot-grid" id="examSlotPresets">
              ${BIOCLOCK_SLOTS.map(s => `
                <button type="button"
                  data-slot-id="${s.id}"
                  data-slot-sec="${s.sec}"
                  data-slot-label="${esc(s.label)}"
                  class="orig-slot-btn ${s.full ? "is-full is-pol" : ""} ${timerEngine.slotId === s.id ? "is-active" : ""}">
                  <span style="font-weight:700;color:${s.color}">${esc(s.subject)}</span>
                  <span>${esc(s.range)}${esc(s.note)}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <!-- 原版深棕暖金大倒计时卡片 + 粒子沙漏 -->
          <div id="timerStage" class="hg-stage orig-hg-stage">
            <div id="timerPresetDisplay" class="orig-stage-sub">当前对齐时段：${esc(timerEngine.slotDisplay)}</div>
            <div class="hg-row">
              <span id="timerHgMount"></span>
              <div id="timerDigits" class="hg-digits tabular">${timerEngine.fmt(timerEngine.remSec)}</div>
            </div>
            <div class="hg-bar"><div id="timerBarFill" class="hg-bar-fill" style="width:${pct}%"></div></div>
          </div>

          <!-- 原版控制按钮行 -->
          <div class="orig-ctrl-row">
            <button id="btnTimerToggle" type="button" class="orig-start-btn">${timerEngine.running ? "⏸ 暂停计时" : "▶ 开始计时"}</button>
            <button id="btnTimerReset" type="button" class="orig-reset-btn">↺ 重置${resetMins}分</button>
            <button id="btnTimerFs" type="button" class="orig-fs-btn">⛶ 全屏</button>
          </div>

          <label class="orig-autodone-row">
            <input type="checkbox" id="chkTimerAutoDone" ${timerEngine.autoDone ? "checked" : ""} />
            <span>计时结束自动勾选该任务完成（后台运行切换页面不中断）</span>
          </label>
        </div>

        <!-- 右侧：考后快速登分入库 + 专注白噪音与轻铃 + 随手草稿 -->
        <div class="timer-side-col">
          <div class="card tone-yellow">
            <div class="card-hd" style="margin-bottom:8px">
              <div>
                <h3 class="card-title">🏆 考后快速登分入库</h3>
                <p class="card-sub">保存后自动同步到「日历与成绩」分数曲线</p>
              </div>
              <button id="btnTimerAutoGrade" type="button" class="btn sm pri">✨ AI打分</button>
            </div>
            <div class="quick-score-form">
              <div class="row" style="gap:6px">
                <select id="selQuickScoreSub" class="select" style="width:110px;padding:6px 8px;font-size:12.5px">
                  <option value="math">数学二(150)</option>
                  <option value="signal">西大844(150)</option>
                  <option value="english">英语二(100)</option>
                  <option value="politics">政治(100)</option>
                </select>
                <input id="inpQuickScoreTitle" class="input" style="flex:1;min-width:120px;padding:6px 9px;font-size:12.5px" placeholder="套卷名（如：2024数二真题）" />
                <input id="inpQuickScoreVal" type="number" step="0.5" min="0" max="150" class="input tabular" style="width:78px;padding:6px 8px;font-size:12.5px" placeholder="分数" />
              </div>
              <div class="row" style="gap:8px">
                <button id="btnSaveQuickScore" type="button" class="btn sm ok" style="flex:1">💾 保存成绩到曲线</button>
                <button id="btnTimerGoExams" type="button" class="btn sm soft">📝 3小时标准考卷</button>
              </div>
            </div>
          </div>

          ${renderAmbienceCardHtml()}

          <div class="card tone-indigo">
            <div class="card-hd" style="margin-bottom:8px">
              <h3 class="card-title">📝 模考草稿 &amp; 限时记录</h3>
              ${logs.length ? `<button id="btnClearTimerLogs" type="button" class="btn sm ghost">清空记录</button>` : ""}
            </div>
            <textarea id="taTimerScratch" class="textarea timer-scratch-ta" style="min-height:92px" placeholder="记录选填耗时、卡壳题号或大小作文提纲（自动本地保存）…">${esc(scratchVal)}</textarea>
            ${logs.length ? `
              <div class="timer-log-list" style="margin-top:8px">
                ${logs.map(l => `
                  <div class="timer-log-item">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600">${esc(l.label)}</span>
                    <span class="badge tabular">${l.mins} 分钟 · ${esc(l.timeStr)}</span>
                  </div>
                `).join("")}
              </div>
            ` : ""}
          </div>
        </div>
      </div>

      <!-- 底部全宽：四科 180 分钟考场时间分配参考条 -->
      ${renderPacingCardHtml()}
    </div>
  `;

  const hg = createHourglass(58, 72, "med");
  host.querySelector("#timerHgMount")?.appendChild(hg);

  const syncStage = (eng) => {
    const dig = host.querySelector("#timerDigits");
    if (!dig) return false;
    dig.textContent = eng.fmt(eng.remSec);
    const remainPct = eng.totalSec ? Math.round((eng.remSec / eng.totalSec) * 100) : 100;
    const fill = host.querySelector("#timerBarFill");
    if (fill) fill.style.width = `${remainPct}%`;
    const btn = host.querySelector("#btnTimerToggle");
    if (btn) btn.textContent = eng.running ? "⏸ 暂停计时" : "▶ 开始计时";
    const badge = host.querySelector("#timerStatusBadge");
    if (badge) badge.textContent = eng.running ? "计时中" : (eng.remSec < eng.totalSec ? "已暂停" : "待开始");
    const elapsedProg = eng.totalSec > 0 ? Math.max(0.06, Math.min(0.98, 1 - eng.remSec / eng.totalSec)) : 0.1;
    setHourglassState(hg, elapsedProg, eng.running && eng.remSec > 0, "amber");
    return true;
  };
  syncStage(timerEngine);
  const unsub = timerEngine.subscribe(eng => { if (!syncStage(eng)) unsub(); });

  bindSharedAmbienceAndPacing(host, () => renderTimerPage(host, navigate));

  host.querySelector("#btnApplyCustomMins")?.addEventListener("click", () => {
    const m = Math.max(1, Math.min(360, Number(host.querySelector("#inpCustomMins")?.value) || 0));
    if (!m) return showToast("请输入 1–360 之间的分钟数");
    timerEngine.setPreset(m * 60, `自定义专注 (${m}m)`, { modeId: "custom", slotDisplay: `自定义限时 ${m} 分钟`, viewMode: "exam" });
    showToast(`已设定自定义时长：${m} 分钟`);
    renderTimerPage(host, navigate);
  });
  host.querySelectorAll("[data-adj-min]").forEach(b => b.addEventListener("click", () => {
    timerEngine.adjustMinutes(Number(b.dataset.adjMin));
    showToast(`已加时 +${b.dataset.adjMin} 分钟`);
    renderTimerPage(host, navigate);
  }));

  host.querySelector("#btnSaveQuickScore")?.addEventListener("click", () => {
    const sub = host.querySelector("#selQuickScoreSub")?.value || "math";
    const title = host.querySelector("#inpQuickScoreTitle")?.value.trim() || `${sub.toUpperCase()} 模拟卷`;
    const val = Number(host.querySelector("#inpQuickScoreVal")?.value);
    if (!Number.isFinite(val) || val < 0 || val > 150) return showToast("请输入有效分数（0–150）");
    const key = `quick_${sub}_${Date.now()}`;
    (store.state.scores ||= {})[key] = { date: todayIso(), subject: sub, title, score: val, maxScore: (sub === "english" || sub === "politics") ? 100 : 150 };
    store.save();
    addTimerLog(`${title} · ${val}分`, Math.max(1, Math.round((timerEngine.totalSec - timerEngine.remSec) / 60) || 180));
    showToast(`🏆 已录入成绩：${title} ${val} 分（已同步至成绩曲线）`);
    host.querySelector("#inpQuickScoreVal").value = "";
    renderTimerPage(host, navigate);
  });

  host.querySelector("#taTimerScratch")?.addEventListener("input", e => lsSet(SCRATCH_KEY, e.target.value));
  host.querySelector("#btnTimerAutoGrade")?.addEventListener("click", () => openAutoGradeModal({ title: timerEngine.slotDisplay }));
  host.querySelector("#btnTimerGoExams")?.addEventListener("click", () => navigate?.("exams"));
  host.querySelector("#btnClearTimerLogs")?.addEventListener("click", () => {
    lsSet(LOGS_KEY, []);
    renderTimerPage(host, navigate);
  });

  host.querySelector("#btnReturnFocusTask")?.addEventListener("click", () => {
    timerEngine.viewMode = "focus";
    renderTimerPage(host, navigate);
  });
  host.querySelectorAll("[data-tpreset]").forEach(b => b.addEventListener("click", () => {
    timerEngine.setPreset(Number(b.dataset.tpreset), b.dataset.tlabel, {
      modeId: b.dataset.tpresetId,
      slotDisplay: b.dataset.tlabel,
      viewMode: "exam"
    });
    renderTimerPage(host, navigate);
  }));
  host.querySelectorAll("[data-slot-id]").forEach(b => b.addEventListener("click", () => {
    timerEngine.setPreset(Number(b.dataset.slotSec), b.dataset.slotLabel, {
      modeId: "180m",
      slotId: b.dataset.slotId,
      slotDisplay: b.dataset.slotLabel,
      viewMode: "exam"
    });
    renderTimerPage(host, navigate);
  }));
  host.querySelector("#btnTimerToggle").addEventListener("click", () => timerEngine.running ? timerEngine.pause() : timerEngine.start());
  host.querySelector("#btnTimerReset").addEventListener("click", () => timerEngine.reset());
  host.querySelector("#btnTimerFs").addEventListener("click", () => openTimerFullscreen(timerEngine));
  host.querySelector("#chkTimerAutoDone").addEventListener("change", e => { timerEngine.autoDone = e.target.checked; });
}
