/* 每日四单元 · 使用正式词库的原始单元顺序。 */
const DailyWords = (() => {
  const firstDay = Date.UTC(2026, 11, 2);
  const cycleDays = 40;
  const $ = id => document.getElementById(id);
  const calendar = date => {
    const day = (Date.parse(date + "T00:00:00Z") - firstDay) / 86400000;
    if (!Number.isInteger(day) || day < 0) return null;
    return { start: day % cycleDays * 4, round: Math.floor(day / cycleDays) + 1 };
  };
  function record(date) { return appState.checkins[date]?.vocab6026; }
  function units(date) {
    const plan = calendar(date);
    return window.vocabBookUnits.slice(plan.start, plan.start + 4);
  }
  function render(date) {
    const plan = calendar(date);
    const row = $("dailyWordsTask");
    row.hidden = !plan || (SCHEDULE_MAP[date].tasks.some(t => t.id === "english") && !(appState.skippedTasks?.[date] || []).includes("english"));
    if (!plan) return;
    row.querySelector("[data-dv-pdf]").href = pdfUrl(date);
    const rec = record(date);
    const completed = Object.values(rec?.units || {}).filter(u => u.done).length;
    const range = "第 " + (plan.start + 1) + "–" + (plan.start + 4) + " 单元";
    $("dvTaskName").textContent = "英语背词 · " + range;
    $("dvTaskProgress").textContent = completed === 4 ? "已打卡" : completed + " / 4 单元";
  }
  function deck(date) {
    const all = [], remaining = [];
    let completed = 0;
    for (const unit of units(date)) {
      const p = record(date)?.units?.[unit.id] || {next:0,retry:[]};
      const words = unit.words.map(w => w.word);
      all.push(...words);
      remaining.push(...words.slice(p.next), ...p.retry.map(i => words[i]));
      completed += p.next - p.retry.length;
    }
    return {all, remaining, completed};
  }
  function mark(date, word, known) {
    const group = units(date);
    for (const unit of group) {
      const checks = appState.checkins[date] ||= {};
      const rec = checks.vocab6026 ||= {units:{},done:false};
      const p = rec.units[unit.id] ||= {next:0,retry:[],done:false};
      const i = p.next < unit.words.length ? p.next : p.retry[0];
      if (unit.words[i]?.word !== word) continue;
      if (i === p.next) p.next++; else p.retry.shift();
      if (!known) p.retry.push(i);
      p.done = p.next === unit.words.length && !p.retry.length;
      rec.done = group.every(u => rec.units[u.id]?.done);
      if (rec.done) rec.doneAt = new Date().toISOString();
      saveState(); break;
    }
  }
  function pdfUrl(date) { return "./vocab-pdf-v7/day-" + (calendar(date).start / 4 + 1) + ".pdf"; }
  document.addEventListener("click", event => {
    if (event.target.closest("[data-dv-open]")) window.openDailyVocab(appState.selectedDate);
  });
  return { calendar, render, deck, mark, pdfUrl };
})();
