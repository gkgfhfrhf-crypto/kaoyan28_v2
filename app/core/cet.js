export const CET_END = Date.parse("2026-12-12T11:20:00+08:00");
export const cetExpired = () => Date.now() >= CET_END;
export const isCetItem = item => typeof item?.id === "string" &&
  (/^cet-/.test(item.id) || /^cet(?:-listening)?$/.test(item.collection || "") ||
    item.subject === "cet" || /^(?:四六级|四级|CET[ -]?4)[·：: _-]/i.test(item.title || ""));

export function withoutCetSchedule(day) {
  const notes = String(day.notes || "").replace("四级冲刺，仅留英语主线；数信顺延至12/12考后重启", "仅留考研英语主线；数信顺延至12/12重启")
    .replace("上午09:00-11:20四级正式考试 · ", "");
  const tasks = day.tasks.filter(task => task.id !== "cet4_exam");
  if (tasks.length === day.tasks.length && notes === (day.notes || "")) return day;
  if (tasks.length === day.tasks.length) return { ...day, notes };
  const exams = tasks.filter(task => task.is_exam);
  const milestone = String(day.milestone || "").replace("英语四级正式考试（09:00-11:20）· ", "");
  return { ...day, tasks, notes, milestone, is_exam_day: Boolean(exams.length), exam_subjects: exams.map(task => task.subject) };
}
