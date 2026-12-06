import { getEffectiveTasks, SCHEDULE_DAYS, SCHEDULE_MAP, store } from "../core/storage.js";
import { openModal } from "../core/modal.js";
import { esc, todayIso } from "../core/utils.js";

const MARKS = [
  ["math", "数学卷"], ["signal", "信号卷"], ["english", "英语卷"], ["politics", "政治卷"],
  ["formal", "初试／校考"], ["done", "已打卡"]
];
const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const legend = MARKS.map(([key, label]) =>
  `<span><i class="cal-mark ${key}" aria-hidden="true"></i>${label}</span>`
).join("");
export const calendarLegend = `<div class="side-cal-legend">${legend}</div>`;
export const calendarWeekdays = `<div class="side-cal-wk">${WEEKDAYS.map(day => `<span>${day}</span>`).join("")}</div>`;

function calendarDay(iso) {
  const tasks = getEffectiveTasks(iso);
  const exams = new Set();
  let hasInitialExam = false;
  let hasSchoolExam = false;
  for (const task of tasks) {
    const officialSubject = /^exam-(math|signal|english|politics)$/.exec(task.id)?.[1];
    if (officialSubject) {
      exams.add(officialSubject);
      hasInitialExam = true;
    } else if (task.id === "exam-digital-test") {
      hasSchoolExam = true;
    } else if (task.is_exam && task.id !== "cet4_exam") {
      exams.add(task.subKey || task.id);
    }
  }
  const checkins = store.state.checkins[iso] || {};
  const active = new Set(exams);
  if (hasInitialExam || hasSchoolExam) active.add("formal");
  if (Object.values(checkins).some(v => v?.done)) active.add("done");
  const formalLabel = [hasInitialExam ? "初试安排（待官方确认）" : "", hasSchoolExam ? "本科考试" : ""].filter(Boolean).join("、");
  const marks = MARKS.filter(([key]) => active.has(key));
  const label = [iso, ...marks.map(([key, text]) => key === "formal" ? formalLabel : text)].join("，");
  return { tasks, marks, label };
}

export function renderCalendarCells(month, selected, { mini = false, getDay = calendarDay } = {}) {
  const [year, monthNumber] = month.split("-").map(Number);
  const offset = (new Date(year, monthNumber - 1, 1).getDay() + 6) % 7;
  const days = new Date(year, monthNumber, 0).getDate();
  const today = todayIso();
  let html = "<span></span>".repeat(offset);
  for (let day = 1; day <= days; day++) {
    const iso = `${month}-${String(day).padStart(2, "0")}`;
    if (!SCHEDULE_MAP[iso]) {
      html += `<span class="plan-cal-outside" aria-hidden="true">${day}</span>`;
      continue;
    }
    const { marks, label } = getDay(iso);
    const dateAttr = mini ? "data-cal-iso" : "data-plan-date";
    html += `<button type="button" class="side-cal-cell${iso === selected ? " is-selected" : ""}${iso === today ? " is-today" : ""}"
      ${dateAttr}="${iso}" aria-label="${esc(label)}" aria-pressed="${iso === selected}"${iso === today ? ' aria-current="date"' : ""}>
      <span>${day}</span><span class="side-cal-dots" aria-hidden="true">${marks.map(([key]) => `<i class="cal-mark ${key}"></i>`).join("")}</span>
    </button>`;
  }
  return html;
}

const monthLabel = month => `${month.slice(0, 4)} 年 ${Number(month.slice(5))} 月`;

export function openPlanCalendar(selectedDate, onSelect, startOverview = false) {
  const months = [...new Set(SCHEDULE_DAYS.map(day => day.date.slice(0, 7)))];
  if (!months.length) return;
  let selected = SCHEDULE_MAP[selectedDate] ? selectedDate : SCHEDULE_DAYS[0].date;
  let month = selected.slice(0, 7);
  let overview = startOverview;
  const cache = new Map();
  const getDay = date => {
    if (!cache.has(date)) cache.set(date, calendarDay(date));
    return cache.get(date);
  };
  const current = () => SCHEDULE_MAP[todayIso()] ? todayIso() : selectedDate;
  const chooseMonth = nextMonth => {
    month = nextMonth;
    if (!selected.startsWith(month)) selected = SCHEDULE_DAYS.find(day => day.date.startsWith(month)).date;
  };
  const preview = () => {
    const day = SCHEDULE_MAP[selected];
    const { tasks } = getDay(selected);
    return `<aside class="plan-cal-preview" aria-label="当天安排">
      <h4>${esc(selected)} <span>${esc(day.weekday)}</span></h4>
      <p>Day ${day.day}／${SCHEDULE_DAYS.length} · ${esc(day.phase)}</p>
      ${day.milestone ? `<p class="plan-cal-milestone">${esc(day.milestone)}</p>` : ""}
      ${day.notes ? `<p>${esc(day.notes)}</p>` : ""}
      <ul>${tasks.map(task => `<li><span>${esc(task.time_range || "未定时段")} · ${esc(task.subject || "通用")}</span>
        <strong>${esc(task.title || "")}</strong></li>`).join("")}</ul>
      ${tasks.length ? "" : '<p>当天暂无安排。</p>'}
      <button type="button" class="btn pri" data-plan-open>打开当天安排</button>
    </aside>`;
  };
  openModal({
    title: "学习日历",
    wide: true,
    bodyHtml: '<div class="plan-cal-sky" aria-hidden="true"></div><div class="plan-cal-inner"></div>',
    onMount(wrap, close) {
      wrap.querySelector(".modal-box").classList.add("plan-cal-dialog");
      const content = wrap.querySelector(".plan-cal-inner");
      function render(focus) {
        const idx = months.indexOf(month);
        content.innerHTML = `<div class="plan-cal-toolbar">
          <div class="pill-tabs" aria-label="日历视图">
            <button type="button" class="pill-tab${overview ? "" : " is-active"}" data-plan-mode="month" aria-pressed="${!overview}">月视图</button>
            <button type="button" class="pill-tab${overview ? " is-active" : ""}" data-plan-mode="all" aria-pressed="${overview}">全周期总览</button>
          </div>
          <button type="button" class="btn sm soft" data-plan-current>回到今天</button>
        </div>
        ${overview ? calendarLegend : ""}
        <div class="plan-cal-body${overview ? " is-overview" : ""}">
          <div>
            ${overview ? `<div class="plan-cal-months">${months.map(value => `<section class="plan-cal-month">
              <button type="button" class="plan-cal-month-link" data-plan-month="${value}">${monthLabel(value)}</button>
              ${calendarWeekdays}<div class="side-cal-grid">${renderCalendarCells(value, selected, { getDay })}</div>
            </section>`).join("")}</div>` : `<section class="plan-cal-month">
              <div class="plan-cal-month-nav">
                <button type="button" class="icon-btn" data-plan-step="-1" aria-label="上个月" ${idx === 0 ? "disabled" : ""}>‹</button>
                <strong>${monthLabel(month)}</strong>
                <button type="button" class="icon-btn" data-plan-step="1" aria-label="下个月" ${idx === months.length - 1 ? "disabled" : ""}>›</button>
              </div>
              ${calendarWeekdays}<div class="side-cal-grid">${renderCalendarCells(month, selected, { getDay })}</div>
            </section>`}
            ${overview ? "" : calendarLegend}
          </div>
          ${preview()}
        </div>`;
        if (focus) content.querySelector(focus)?.focus({ preventScroll: true });
      }
      content.addEventListener("click", event => {
        const button = event.target.closest("button");
        if (!button) return;
        const { planDate, planMode, planMonth, planStep } = button.dataset;
        if (button.hasAttribute("data-plan-open")) {
          close();
          onSelect(selected);
        } else if (planDate) {
          selected = planDate;
          month = selected.slice(0, 7);
          render(`[data-plan-date="${selected}"]`);
        } else if (planMode) {
          overview = planMode === "all";
          render(`[data-plan-mode="${planMode}"]`);
        } else if (planMonth) {
          chooseMonth(planMonth);
          overview = false;
          render('[data-plan-mode="month"]');
        } else if (planStep) {
          chooseMonth(months[months.indexOf(month) + Number(planStep)]);
          render(`[data-plan-step="${planStep}"]:enabled`);
        } else if (button.hasAttribute("data-plan-current")) {
          selected = current();
          month = selected.slice(0, 7);
          overview = false;
          render("[data-plan-current]");
        }
      });
      render('[data-plan-mode][aria-pressed="true"]');
    }
  });
}
