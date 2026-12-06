/* 28考研全周期打卡 · 日历与成绩（391天四科进度 + 阶段推进条 + Chart.js 成绩折线图 + 里程碑全览） */
import { computeOverviewStats, SCHEDULE_DAYS, store } from "../core/storage.js";
import { openExamDay2 } from "./study-guide.js";
import { openModal, showToast } from "../core/modal.js";
import { esc, todayIso } from "../core/utils.js";

let scoreChart = null;

export function renderCalendarPage(host, navigate) {
  const stats = computeOverviewStats();
  const pct = ((stats.partialDays / stats.totalDays) * 100).toFixed(1);
  const milestones = SCHEDULE_DAYS.filter(d => d.milestone);

  // 合并正式考卷成绩 + 计时器快速登分成绩
  const scorePoints = [];
  for (const [date, subs] of Object.entries(store.state.exams || {})) {
    for (const [sub, rec] of Object.entries(subs || {})) {
      if (rec?.score != null && Number.isFinite(Number(rec.score))) {
        scorePoints.push({ date: rec.examDate || date, sub, title: rec.title || sub, score: Number(rec.score) });
      }
    }
  }
  for (const rec of Object.values(store.state.scores || {})) {
    if (rec?.score != null) scorePoints.push({ date: rec.date || todayIso(), sub: rec.subject || "exam", title: rec.title || "模考", score: Number(rec.score) });
  }
  scorePoints.sort((a, b) => a.date.localeCompare(b.date));

  // 按备考阶段统计进度
  const phaseMap = new Map();
  for (const d of SCHEDULE_DAYS) {
    const key = d.phase || "备考推进";
    if (!phaseMap.has(key)) phaseMap.set(key, { name: key, start: d.date, end: d.date, total: 0, done: 0 });
    const p = phaseMap.get(key);
    p.end = d.date;
    p.total++;
    const ck = store.state.checkins[d.date] || {};
    if (Object.values(ck).some(v => v?.done)) p.done++;
  }
  const phases = Array.from(phaseMap.values());

  host.innerHTML = `
    <div class="card tone-sky">
      <div class="card-hd">
        <div>
          <h2 class="card-title">📊 391 天全局进度与四科打卡看板</h2>
          <p class="card-sub">总进度 ${pct}%（已打卡 ${stats.partialDays} / ${stats.totalDays} 天）</p>
        </div>
        <div class="row" style="flex-wrap:wrap">
          <button type="button" class="btn sm soft" id="btnExamDay2">初试第二天安排（待官方确认）</button>
          <button type="button" class="btn sm soft" id="btnCalQuickScore">➕ 手动录入模考成绩</button>
        </div>
      </div>
      <div class="grid-4">
        <div class="kpi-card"><div class="kpi-label" style="color:var(--math)">考研数学二</div><div class="kpi-val tabular">${stats.subDays.math} <span class="card-sub">/ ${stats.subTotal.math}</span></div></div>
        <div class="kpi-card"><div class="kpi-label" style="color:var(--signal)">西大 844 信号</div><div class="kpi-val tabular">${stats.subDays.signal} <span class="card-sub">/ ${stats.subTotal.signal}</span></div></div>
        <div class="kpi-card"><div class="kpi-label" style="color:var(--english)">考研英语二</div><div class="kpi-val tabular">${stats.subDays.english} <span class="card-sub">/ ${stats.subTotal.english}</span></div></div>
        <div class="kpi-card"><div class="kpi-label" style="color:var(--politics)">考研政治</div><div class="kpi-val tabular">${stats.subDays.politics} <span class="card-sub">/ ${stats.subTotal.politics}</span></div></div>
      </div>
    </div>

    <div class="card tone-teal">
      <div class="card-hd">
        <div>
          <h2 class="card-title">📈 历次考卷成绩走势</h2>
          <p class="card-sub">已录入 ${scorePoints.length} 场考卷成绩（支持 3 小时标准考卷、拓展库与计时器快速登分）</p>
        </div>
      </div>
      ${scorePoints.length ? `<canvas id="v2ScoreChart" height="105"></canvas>` : `<div style="text-align:center;padding:26px;color:var(--text-muted)">暂无考卷成绩，点击右上角「➕ 手动录入模考成绩」或在考卷页录分后自动生成走势图。</div>`}
    </div>

    <div class="card tone-violet">
      <div class="card-hd">
        <div>
          <h2 class="card-title">🗓️ 全周期阶段推进总览</h2>
          <p class="card-sub">从基础起步到考前全真冲刺，点击任意阶段直达起始日</p>
        </div>
      </div>
      <div class="grid-3">
        ${phases.map((p, idx) => {
          const pp = p.total ? Math.round((p.done / p.total) * 100) : 0;
          const colors = ["#3b82f6", "#14b8a6", "#f59e0b", "#8b5cf6", "#ec4899", "#10b981"];
          const col = colors[idx % colors.length];
          return `
            <button type="button" class="phase-card-btn" data-mjump="${p.start}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%">
                <strong style="font-size:13.5px">${esc(p.name)}</strong>
                <span class="badge tabular">${p.done}/${p.total}天</span>
              </div>
              <div class="card-sub tabular" style="margin-top:3px">${p.start.slice(5)} → ${p.end.slice(5)}</div>
              <div class="soft-progress-track" style="margin-top:8px"><div class="soft-progress-fill" style="width:${pp}%;background:${col}"></div></div>
            </button>
          `;
        }).join("")}
      </div>
    </div>

    <div class="card tone-amber">
      <div class="card-hd">
        <h2 class="card-title">🚩 全周期关键里程碑速跳</h2>
      </div>
      <div class="grid-3">
        ${milestones.map(m => `
          <button type="button" class="btn sm" style="justify-content:flex-start;text-align:left" data-mjump="${m.date}">
            <span class="badge tabular">${m.date}</span>
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.milestone)}</span>
          </button>
        `).join("")}
      </div>
    </div>
  `;

  host.querySelectorAll("[data-mjump]").forEach(b => b.addEventListener("click", () => {
    store.setDate(b.dataset.mjump);
    navigate("today");
  }));

  host.querySelector("#btnExamDay2").addEventListener("click", openExamDay2);
  host.querySelector("#btnCalQuickScore")?.addEventListener("click", () => {
    openModal({
      title: "➕ 录入模考 / 真题成绩",
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:10px">
          <div class="row">
            <select id="mScoreSub" class="select" style="flex:1">
              <option value="math">考研数学二 (150)</option>
              <option value="signal">西大 844 信号 (150)</option>
              <option value="english">考研英语二 (100)</option>
              <option value="politics">考研政治 (100)</option>
            </select>
            <input id="mScoreDate" type="date" class="input tabular" value="${todayIso()}" />
          </div>
          <input id="mScoreTitle" class="input" placeholder="试卷名称（如：2024 数学二真题 / 西大844模拟01）" />
          <input id="mScoreVal" type="number" step="0.5" min="0" max="150" class="input tabular" placeholder="卷面得分" />
        </div>
      `,
      footerHtml: `<button type="button" class="btn" data-close-modal>取消</button><button type="button" id="btnMScoreSave" class="btn pri">保存成绩</button>`,
      onMount(wrap, close) {
        wrap.querySelector("#btnMScoreSave").addEventListener("click", () => {
          const sub = wrap.querySelector("#mScoreSub").value;
          const date = wrap.querySelector("#mScoreDate").value || todayIso();
          const title = wrap.querySelector("#mScoreTitle").value.trim() || `${sub} 考卷`;
          const val = Number(wrap.querySelector("#mScoreVal").value);
          if (!Number.isFinite(val) || val < 0 || val > 150) return showToast("请输入有效分数");
          (store.state.scores ||= {})[`cal_${sub}_${Date.now()}`] = { date, subject: sub, title, score: val };
          store.save();
          showToast(`已录入 ${title}：${val} 分`);
          close();
          renderCalendarPage(host, navigate);
        });
      }
    });
  });

  if (scorePoints.length && window.Chart) {
    const ctx = host.querySelector("#v2ScoreChart")?.getContext("2d");
    if (ctx) {
      if (scoreChart) scoreChart.destroy();
      const isDark = document.documentElement.classList.contains("dark");
      const tickClr = isDark ? "#cbd5e1" : "#475569";
      const gridClr = isDark ? "rgba(148,163,184,0.18)" : "rgba(148,163,184,0.22)";
      scoreChart = new window.Chart(ctx, {
        type: "line",
        data: {
          labels: scorePoints.map(p => `${p.date.slice(5)} (${p.sub})`),
          datasets: [{ label: "卷面得分", data: scorePoints.map(p => p.score), borderColor: isDark ? "#38bdf8" : "#0284c7", backgroundColor: isDark ? "rgba(56,189,248,0.16)" : "rgba(2,132,199,0.12)", tension: 0.25, fill: true }]
        },
        options: {
          responsive: true,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: tickClr }, grid: { color: gridClr } },
            y: { ticks: { color: tickClr }, grid: { color: gridClr } }
          }
        }
      });
    }
  }
}
