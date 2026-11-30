    // ==================== v93 复试学习模式 / 三轮计划 / 初试归档 ====================
    const V93_STUDY_MODE_KEY = "kaoyan28_study_mode_v94";
    const V93_CP_KEY = "kaoyan28_circuit_plan_v94";
    const V93_CP_DATE_KEY = "kaoyan28_circuit_date_v94";
    const V93_CP_START = "2027-12-20";
    const V93_CP_END = "2028-03-31"; // 官方复试日未定，暂按 3/31 占位，可在后续按通知顺延
    const V93_CP_REST_END = "2027-12-24";
    const V93_CP_ROUNDS = [
      { id: "r1", name: "第一轮 · 基础", short: "一轮", start: "2027-12-25", end: "2028-02-04", rule: "单章母题 + 错题清零；收官连考 3 套" },
      { id: "r2", name: "第二轮 · 深化 + 章测", short: "二轮", start: "2028-02-05", end: "2028-03-07", rule: "闭书重算 + 10 套章测 + 3 套综合" },
      { id: "r3", name: "第三轮 · 全真模考", short: "三轮", start: "2028-03-08", end: "2028-03-17", rule: "2 天 1 套全真，隔日回炉" },
      { id: "final", name: "考前保温", short: "保温", start: "2028-03-18", end: "2028-03-31", rule: "二刷 21 套错题 + 公式 + 面试模拟" }
    ];
    const V93_CP_BLOCKS = [
      { round: "r1", start: "2027-12-25", end: "2027-12-28", chapter: "Ch.1 电路模型和电路定律", pages: "P1 起", focus: "参考方向 · 功率正负 · 受控源 · KCL/KVL", detail: "遮解答手算教材例题 + Ch.1 母题清零" },
      { round: "r1", start: "2027-12-29", end: "2028-01-03", chapter: "Ch.2 电阻等效 + Ch.3 一般分析", pages: "约 P25–P81", focus: "Y–Δ、含源支路等效、网孔/回路/结点电压法", detail: "Ch.2–3 母题清零" },
      { round: "r1", start: "2028-01-04", end: "2028-01-08", chapter: "Ch.4 电路定理 + Ch.5 含运放电路", pages: "P82–P125", focus: "叠加、戴维宁/诺顿、最大功率、虚短虚断", detail: "含受控源外加电源法 + Ch.4–5 母题清零" },
      { round: "r1", start: "2028-01-09", end: "2028-01-15", chapter: "Ch.6 储能 + Ch.7 一阶/二阶时域", pages: "P126–P201", focus: "换路定则、三要素法、二阶阻尼与全响应", detail: "联动初试 844 时域 + Ch.6–7 母题清零" },
      { round: "r1", start: "2028-01-16", end: "2028-01-23", chapter: "Ch.8 相量法 + Ch.9 正弦稳态", pages: "P202 起", focus: "相量图、阻抗导纳、功率与共轭匹配", detail: "Ch.8–9 母题清零" },
      { round: "r1", start: "2028-01-24", end: "2028-01-27", chapter: "Ch.10 耦合电感", pages: "P220–P300 区间", focus: "互感极性、同名端、去耦等效、理想变压器", detail: "春节缓冲：1/25 除夕–1/27 初二轻量推进" },
      { round: "r1", start: "2028-01-28", end: "2028-01-30", chapter: "Ch.11 频率响应 + Ch.12 三相", pages: "止于 P316", focus: "谐振/Q/通频带；对称三相 √3 与 30°", detail: "归算单相法、二瓦计法" },
      { round: "r1", start: "2028-01-31", end: "2028-02-01", chapter: "Ch.13 非正弦 + Ch.14 复频域 + Ch.16 二端口", pages: "P317 起", focus: "傅里叶/拉氏速通；Z/Y/T/H 参数", detail: "二端口参数方程、等效与级联" },
      { round: "r2", start: "2028-02-05", end: "2028-02-06", chapter: "Ch.1–3 回炉", pages: "闭书重算", focus: "参考方向、等效变换、结点/回路法", detail: "为 02/07 第4套章测准备" },
      { round: "r2", start: "2028-02-08", end: "2028-02-09", chapter: "Ch.4–5 回炉", pages: "含受控源 + 运放", focus: "戴维宁/诺顿综合题、虚短虚断", detail: "为 02/10 第5套章测准备" },
      { round: "r2", start: "2028-02-11", end: "2028-02-13", chapter: "Ch.6–7 回炉", pages: "换路 + 二阶", focus: "阶跃/冲激响应、二阶电路", detail: "为 02/14 第6套章测准备" },
      { round: "r2", start: "2028-02-15", end: "2028-02-17", chapter: "Ch.8–9 回炉", pages: "相量 + 功率", focus: "相量图巧解、功率因数提高", detail: "为 02/18 第7套章测准备" },
      { round: "r2", start: "2028-02-19", end: "2028-02-20", chapter: "Ch.10 回炉", pages: "互感 + 变压器", focus: "去耦等效、理想变压器", detail: "为 02/21 第8套章测准备" },
      { round: "r2", start: "2028-02-22", end: "2028-02-22", chapter: "Ch.11 回炉", pages: "谐振与选频", focus: "串并联谐振、Q 值", detail: "为 02/23 第9套章测准备" },
      { round: "r2", start: "2028-02-24", end: "2028-02-24", chapter: "Ch.12 回炉", pages: "三相", focus: "不对称概念、二瓦计法", detail: "为 02/25 第10套章测准备" },
      { round: "r2", start: "2028-02-26", end: "2028-02-26", chapter: "Ch.13 回炉", pages: "非正弦", focus: "有效值、平均功率手算", detail: "为 02/27 第11套章测准备" },
      { round: "r2", start: "2028-02-28", end: "2028-02-28", chapter: "Ch.14 回炉", pages: "复频域", focus: "运算电路、网络函数零极点", detail: "为 03/01 第12套章测准备" },
      { round: "r2", start: "2028-03-02", end: "2028-03-03", chapter: "Ch.16 回炉", pages: "二端口", focus: "参数互换、级联、端接", detail: "为 03/04 第13套章测准备" },
      { round: "r3", start: "2028-03-09", end: "2028-03-09", chapter: "第17套回炉", pages: "带书回炉", focus: "标×错题清零 + 核心概念 1 分钟口述", detail: "不刷新题，只回炉" },
      { round: "r3", start: "2028-03-11", end: "2028-03-11", chapter: "第18套回炉", pages: "带书回炉", focus: "标×错题清零 + 面试口述", detail: "不刷新题，只回炉" },
      { round: "r3", start: "2028-03-13", end: "2028-03-13", chapter: "第19套回炉", pages: "带书回炉", focus: "标×错题清零 + 面试口述", detail: "不刷新题，只回炉" },
      { round: "r3", start: "2028-03-15", end: "2028-03-15", chapter: "第20套回炉 + 官方细则", pages: "对照学院复试细则", focus: "核对分值/章节/实验变化", detail: "如新增 Ch.15/17/18 或实验，立刻切 1.5h 专项" },
      { round: "r3", start: "2028-03-17", end: "2028-03-17", chapter: "第21套回炉", pages: "带书回炉", focus: "标×错题清零 + 全真面试", detail: "最后一轮保温" },
      { round: "final", start: "2028-03-18", end: "2028-03-31", chapter: "考前保温", pages: "复试前", focus: "二刷 21 套错题、闭卷公式、2 次全真面试", detail: "停刷生偏题；官方复试日公布后顺延" }
    ];
    const V93_CP_EXAMS = [
      { no: 1, date: "2028-02-02", range: "一轮基础综合 ①" },
      { no: 2, date: "2028-02-03", range: "一轮基础综合 ②" },
      { no: 3, date: "2028-02-04", range: "一轮基础综合 ③" },
      { no: 4, date: "2028-02-07", range: "Ch.1–3 章测" },
      { no: 5, date: "2028-02-10", range: "Ch.4–5 章测" },
      { no: 6, date: "2028-02-14", range: "Ch.6–7 章测" },
      { no: 7, date: "2028-02-18", range: "Ch.8–9 章测" },
      { no: 8, date: "2028-02-21", range: "Ch.10 章测" },
      { no: 9, date: "2028-02-23", range: "Ch.11 章测" },
      { no: 10, date: "2028-02-25", range: "Ch.12 章测" },
      { no: 11, date: "2028-02-27", range: "Ch.13 章测" },
      { no: 12, date: "2028-03-01", range: "Ch.14 章测" },
      { no: 13, date: "2028-03-04", range: "Ch.16 章测" },
      { no: 14, date: "2028-03-05", range: "二轮综合 ①" },
      { no: 15, date: "2028-03-06", range: "二轮综合 ②" },
      { no: 16, date: "2028-03-07", range: "二轮综合 ③" },
      { no: 17, date: "2028-03-08", range: "全真模考 ①" },
      { no: 18, date: "2028-03-10", range: "全真模考 ②" },
      { no: 19, date: "2028-03-12", range: "全真模考 ③" },
      { no: 20, date: "2028-03-14", range: "全真模考 ④" },
      { no: 21, date: "2028-03-16", range: "全真模考 ⑤" }
    ];
    let v93CUi = { date: "", cpSection: "today", legacy: false, retestSec: "chapters" };
    function v93StudyModeActive() { return !!v68LS(V93_STUDY_MODE_KEY, {}).active; }
    function v93SetStudyMode(active) {
      v68LSSet(V93_STUDY_MODE_KEY, { active: !!active, at: new Date().toISOString() });
      if (!active) v93CUi.legacy = false;
      v93ApplyStudyModeUI();
    }
    function v93ApplyStudyModeUI() {
      const active = v93StudyModeActive();
      document.body.classList.toggle("v93-study-mode", active);
      document.body.classList.toggle("v93-legacy-mode", active && v93CUi.legacy);
      const bar = document.getElementById("v93LegacyBar");
      if (bar) bar.classList.toggle("hidden", !(active && v93CUi.legacy));
      const title = document.getElementById("v93BrandTitle");
      const short = document.getElementById("v93BrandShort");
      const sub = document.getElementById("v93BrandSub");
      const subShort = document.getElementById("v93BrandSubShort");
      if (active && !v93CUi.legacy) {
        try { document.title = "复试电路三轮打卡 · 西大085401"; } catch (e) {}
        if (title) title.textContent = "复试电路打卡 · 西大085401";
        if (short) short.textContent = "复试电路";
        if (sub) sub.textContent = "2027.12.20 – 2028.03 复试前 · 三轮 + 21套卷（邱关源第5版）";
        if (subShort) subShort.textContent = "复试电路 · 三轮";
      } else if (active && v93CUi.legacy) {
        try { document.title = "初试完整版 · 西大844"; } catch (e) {}
        if (title) title.textContent = "初试完整版 · 西大844";
        if (short) short.textContent = "初试归档";
        if (sub) sub.textContent = "原计划、题库、复盘、3h卷、日历全部保留";
        if (subShort) subShort.textContent = "初试归档";
      } else {
        try { document.title = "28考研全周期每日打卡与进度管理 · 西大844 / 数二 / 英语 / 政治"; } catch (e) {}
        if (title) title.textContent = "28考研全周期打卡 · 西大844";
        if (short) short.textContent = "28考研打卡";
        if (sub) sub.textContent = "2026.11.23 – 2027.12.18 · 391天逐日规划（预计初试第一天，具体以官方通知为准）";
        if (subShort) subShort.textContent = "西大844 · 391天";
      }
      const navBtn = document.querySelector('.tab-btn[data-tab="today"]');
      if (navBtn) navBtn.classList.toggle("is-study-mode", active && !v93CUi.legacy);
    }
    function v93CPDate(iso) { return new Date(iso + "T00:00:00"); }
    function v93CPDateStr(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
    function v93CPAddDays(iso, n) { const d = v93CPDate(iso); d.setDate(d.getDate() + n); return v93CPDateStr(d); }
    function v93CPDiff(a, b) { return Math.round((v93CPDate(b) - v93CPDate(a)) / 86400000); }
    function v93CPWeekday(iso) { return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][v93CPDate(iso).getDay()]; }
    function v93CPFmt(iso, withWeek) { const d = v93CPDate(iso); return (d.getMonth() + 1) + "/" + String(d.getDate()).padStart(2, "0") + (withWeek === false ? "" : " " + v93CPWeekday(iso)); }
    function v93CPClampDate(iso) { if (iso < V93_CP_START) return V93_CP_START; if (iso > V93_CP_END) return V93_CP_END; return iso; }
    function v93CPInitialDate() {
      let d = "";
      try { d = (v68LS(V93_CP_DATE_KEY, {}).date || ""); } catch (e) {}
      if (!d) d = getRealTodayIso();
      return v93CPClampDate(d);
    }
    function v93CPSetDate(iso) {
      v93CUi.date = v93CPClampDate(iso || v93CUi.date || v93CPInitialDate());
      v68LSSet(V93_CP_DATE_KEY, { date: v93CUi.date });
    }
    function v93CPSelectedDate() {
      if (!v93CUi.date) v93CUi.date = v93CPInitialDate();
      return v93CUi.date;
    }
    function v93CPRestRound() { return { id: "rest", name: "初试后休整", short: "休整", start: V93_CP_START, end: V93_CP_REST_END, rule: "彻底休整 5 天，不碰书" }; }
    function v93CPRoundForDate(iso) {
      if (iso >= V93_CP_START && iso <= V93_CP_REST_END) return v93CPRestRound();
      return V93_CP_ROUNDS.find(r => iso >= r.start && iso <= r.end) || null;
    }
    function v93CPBlockForDate(iso) {
      return V93_CP_BLOCKS.find(b => iso >= b.start && iso <= b.end) || null;
    }
    function v93CPExamForDate(iso) { return V93_CP_EXAMS.find(e => e.date === iso) || null; }
    function v93CPExamByNo(no) { return V93_CP_EXAMS.find(e => e.no === Number(no)) || null; }
    function v93CPState() {
      const st = v68LS(V93_CP_KEY, { checks: {}, notes: {}, examsDone: {} });
      if (!st.checks) st.checks = {};
      if (!st.notes) st.notes = {};
      if (!st.examsDone) st.examsDone = {};
      return st;
    }
    function v93CPTaskId(iso, idx) { return "c" + iso.replace(/-/g, "") + "-" + idx; }
    function v93CPTasksForDate(iso) {
      const exam = v93CPExamForDate(iso);
      if (exam) {
        return [
          { id: v93CPTaskId(iso, 1), time: "08:30-11:30", subject: "电路模考", title: "电路第" + exam.no + "套 · 严格 3h 闭卷", detail: exam.range + " · 150分/3h；交卷后按满分规范批改", duration: "3h", examNo: exam.no, isExam: true },
          { id: v93CPTaskId(iso, 2), time: "11:30-12:00", subject: "核对", title: "核对选填 + 粗估分", detail: "先核 1–10 题，标出争议题，不在午饭前死磕", duration: "0.5h" },
          { id: v93CPTaskId(iso, 3), time: "13:30-15:00", subject: "批改", title: "按满分规范逐题批改复写", detail: "参考方向、换路前缀、下标一致性逐题检查", duration: "1.5h" },
          { id: v93CPTaskId(iso, 4), time: "15:00-15:30", subject: "错题", title: "汇总扣分点 + 导入错题库", detail: "编号 + 电路关键词 + 错因，按 1. 编号格式入库", duration: "0.5h" },
          { id: v93CPTaskId(iso, 5), time: "16:00-17:30", subject: "复试英语", title: "复试英语听说 + 专业面试口述", detail: "自我介绍 / 高频问答 / 核心概念 1 分钟口述", duration: "1.5h" },
          { id: v93CPTaskId(iso, 6), time: "20:30-21:15", subject: "复盘", title: "三栏总复盘 + 公式默写", detail: "考卷日免抽查；只写 ①知识点 ②错题错因 ③核心方法", duration: "45m" }
        ];
      }
      const round = v93CPRoundForDate(iso);
      if (round && round.id === "rest") {
        return [
          { id: v93CPTaskId(iso, 1), time: "全天", subject: "休整", title: "彻底休整 · 不回看初试", detail: "12/20–12/24：睡觉、运动、收尾杂事；不安排新学习任务", duration: "—", isRest: true }
        ];
      }
      if (round && round.id === "final") {
        return [
          { id: v93CPTaskId(iso, 1), time: "08:30-12:00", subject: "电路 · 保温", title: "二刷 21 套标×错题", detail: "只看错题 + 闭卷重算，不刷新题", duration: "3.5h" },
          { id: v93CPTaskId(iso, 2), time: "13:30-15:30", subject: "公式", title: "闭卷默写高频公式表", detail: "定理适用条件 + 符号/参考方向", duration: "2h" },
          { id: v93CPTaskId(iso, 3), time: "16:00-17:30", subject: "面试", title: "全真专业面试 + 英语口语模拟", detail: "2 次全真模拟，录音复盘", duration: "1.5h" },
          { id: v93CPTaskId(iso, 4), time: "20:30-21:15", subject: "复盘", title: "三栏复盘 + 考前保温", detail: "①知识点 ②错题错因 ③核心方法", duration: "45m" }
        ];
      }
      const block = v93CPBlockForDate(iso);
      const roundName = round ? round.short : "复试";
      const chapter = block ? block.chapter : "按当前计划推进";
      const focus = block ? block.focus : "按当前阶段任务推进";
      const detail = block ? block.detail : "先清错题，再推进新内容";
      return [
        { id: v93CPTaskId(iso, 1), time: "08:30-12:00", subject: "电路 · " + roundName, title: chapter + " · 精读 + 母题手算", detail: focus + "；" + detail, duration: "3.5h" },
        { id: v93CPTaskId(iso, 2), time: "13:30-15:30", subject: "电路 · 攻坚", title: "综合大题攻坚 + 标×错题闭书重算", detail: "只做核心大题和错题；不抄答案，按步骤重写", duration: "2h" },
        { id: v93CPTaskId(iso, 3), time: "16:00-17:30", subject: "复试英语", title: "复试英语听说 + 专业面试口述", detail: "自我介绍 / 高频问答 / 核心概念 1 分钟口述", duration: "1.5h" },
        { id: v93CPTaskId(iso, 4), time: "20:30-21:15", subject: "复盘", title: "默写核心定理/公式 + 3 栏总复盘", detail: "①知识点 ②错题错因 ③核心方法；抽查日加 10m", duration: "45m" }
      ];
    }
    function v93CPTaskDone(iso, id) { return !!(((v93CPState().checks || {})[iso] || {})[id]); }
    function v93CPToggleTask(iso, id, val, examNo) {
      const st = v93CPState();
      st.checks[iso] = st.checks[iso] || {};
      if (val) st.checks[iso][id] = true; else delete st.checks[iso][id];
      if (examNo) st.examsDone[String(examNo)] = !!val;
      v68LSSet(V93_CP_KEY, st);
      v93CPRenderKeepScroll();
    }
    function v93CPExamDone(no) { return !!v93CPState().examsDone[String(no)]; }
    function v93CPDayStat(iso) {
      const tasks = v93CPTasksForDate(iso);
      const done = tasks.filter(t => v93CPTaskDone(iso, t.id)).length;
      return { done, total: tasks.length, pct: tasks.length ? Math.round(done / tasks.length * 100) : 0 };
    }
    function v93CPRangeStats(start, end) {
      let done = 0, total = 0, days = 0;
      for (let d = start; d <= end; d = v93CPAddDays(d, 1)) {
        days++;
        v93CPTasksForDate(d).forEach(t => { total++; if (v93CPTaskDone(d, t.id)) done++; });
      }
      return { done, total, days, pct: total ? Math.round(done / total * 100) : 0 };
    }
    function v93CPOverallStats() {
      return v93CPRangeStats(V93_CP_START, V93_CP_END);
    }
    function v93CPRoundStats(r) { return v93CPRangeStats(r.start, r.end); }
    function v93CPDateIndex(iso) { return v93CPDiff(V93_CP_START, iso) + 1; }
    function v93CPPhaseLabel(iso) {
      if (iso <= V93_CP_REST_END) return "初试后休整";
      const r = v93CPRoundForDate(iso);
      return r ? r.name : "复试前保温";
    }
    function v93CPNextExam(iso) {
      return V93_CP_EXAMS.find(e => e.date >= iso && !v93CPExamDone(e.no)) || V93_CP_EXAMS.find(e => !v93CPExamDone(e.no)) || V93_CP_EXAMS[V93_CP_EXAMS.length - 1];
    }
    function v93CPDaysToRetest(iso) { return Math.max(0, v93CPDiff(iso, V93_CP_END)); }
    function v93CPEscape(txt) { return escapeHtml(String(txt == null ? "" : txt)); }
    function v93CPRenderKeepScroll() {
      const y = window.scrollY;
      v93CPRender();
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
    function v93MaybeShowRetestWelcome() {
      return v93ShowRetestWelcome();
    }
    function v93CPUpdateNav() {
      const iso = v93CPSelectedDate();
      const day = v93CPDayStat(iso);
      const examDone = V93_CP_EXAMS.filter(e => v93CPExamDone(e.no)).length;
      const planPct = document.getElementById("v93NavPlanPct");
      const examBadge = document.getElementById("v93NavExamDone");
      if (planPct) planPct.textContent = day.pct + "%";
      if (examBadge) examBadge.textContent = examDone + "/21";
    }
    function v93CPUpdateNavActive() {
      document.querySelectorAll(".v93c-nav-btn[data-v93-cnav]").forEach(btn => {
        const kind = btn.dataset.v93Cnav;
        let on = false;
        if (kind === "legacy") on = v93CUi.legacy;
        else if (kind === "chapters" || kind === "formulas" || kind === "mistakes") on = appState.activeTab === "retest" && v93CUi.retestSec === kind;
        else on = appState.activeTab === "circuitplan" && !v93CUi.legacy && v93CUi.cpSection === kind;
        btn.classList.toggle("is-active", on);
      });
    }
    function v93CPGoSection(kind) {
      v93CUi.cpSection = kind || "today";
      v93CUi.legacy = false;
      v93ApplyStudyModeUI();
      if (appState.activeTab === "circuitplan") {
        v93CPRender();
        v93CPUpdateNavActive();
        setTimeout(() => { const el = kind === "plan" ? document.getElementById("v93CPPlan") : kind === "exams" ? document.getElementById("v93CPExams") : null; if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 40);
      } else {
        switchTab("circuitplan");
        setTimeout(() => { const el = kind === "plan" ? document.getElementById("v93CPPlan") : kind === "exams" ? document.getElementById("v93CPExams") : null; if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120);
      }
    }
    function v93CPGoRetestSection(kind) {
      v93CUi.retestSec = kind || "chapters";
      v93CUi.legacy = false;
      v93ApplyStudyModeUI();
      switchTab("retest");
      const map = { chapters: "v70SecChapters", formulas: "v70SecFormulas", mistakes: "v70SecMistakes" };
      setTimeout(() => { const el = document.getElementById(map[kind]); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120);
    }
    function v93OpenInitialArchive() {
      v93CUi.legacy = true;
      v93CUi.cpSection = "legacy";
      v93ApplyStudyModeUI();
      switchTab("today");
      setTimeout(() => { window.scrollTo(0, 0); }, 0);
      try { showToast("已进入初试完整版"); } catch (e) {}
    }
    function v93ExitInitialArchive() {
      v93CUi.legacy = false;
      v93CUi.cpSection = "today";
      v93ApplyStudyModeUI();
      switchTab("circuitplan");
      try { showToast("已返回复试电路"); } catch (e) {}
    }
    function v93EnterStudyMode() {
      if (!v93RetestUnlocked()) { v93OpenRetestGate(); return; }
      v93MarkRetestWelcomeSeen();
      v93CloseRetestWelcome(false);
      v93CUi.legacy = false;
      v93CUi.cpSection = "today";
      v93CUi.date = v93CPInitialDate();
      v68LSSet(V93_STUDY_MODE_KEY, { active: true, at: new Date().toISOString() });
      v93ApplyStudyModeUI();
      switchTab("circuitplan");
      try { showToast("已切换到复试电路打卡"); } catch (e) {}
    }
    function v93CPRender() {
      const root = document.getElementById("v93CPRoot");
      if (!root) return;
      const st = v93CPState();
      const iso = v93CPSelectedDate();
      const dayTasks = v93CPTasksForDate(iso);
      const dayStat = v93CPDayStat(iso);
      const overall = v93CPOverallStats();
      const examDone = V93_CP_EXAMS.filter(e => v93CPExamDone(e.no)).length;
      const exam = v93CPExamForDate(iso);
      const round = v93CPRoundForDate(iso);
      const phase = v93CPPhaseLabel(iso);
      const idx = v93CPDateIndex(iso);
      const note = st.notes[iso] || "";
      const nextExam = v93CPNextExam(iso);
      const examDoneCls = examDone > 0 ? "done" : "";
      const dayTaskHtml = dayTasks.map(t => {
        const done = v93CPTaskDone(iso, t.id);
        const cls = (t.isExam ? "exam" : t.isRest ? "rest" : "") + (done ? " done" : "");
        return `<label class="v93cp-task ${cls}">
          <input type="checkbox" data-v93cp-task="${t.id}" data-v93cp-date="${iso}" data-v93cp-exam-no="${t.examNo || ""}" ${done ? "checked" : ""} />
          <span class="v93cp-task-body">
            <span class="v93cp-task-top">
              <span class="v93cp-task-time">${v93CPEscape(t.time)}</span>
              <span class="v93cp-task-subject">${v93CPEscape(t.subject)}</span>
              <span class="v93cp-task-dur">${v93CPEscape(t.duration)}</span>
            </span>
            <span class="v93cp-task-title">${v93CPEscape(t.title)}</span>
            <span class="v93cp-task-detail">${v93CPEscape(t.detail)}</span>
          </span>
        </label>`;
      }).join("");
      const roundHtml = V93_CP_ROUNDS.map(r => {
        const rs = v93CPRoundStats(r);
        const now = iso >= r.start && iso <= r.end;
        const done = iso > r.end;
        const status = now ? "进行中" : done ? "已完成" : "未开始";
        return `<div class="v93cp-round ${now ? "now" : done ? "done" : ""}">
          <div class="v93cp-round-top"><span class="v93cp-round-name">${v93CPEscape(r.name)}</span><span class="v93cp-round-status">${status}</span></div>
          <div class="v93cp-round-date">${v93CPFmt(r.start, false)} – ${v93CPFmt(r.end, false)}</div>
          <div class="v93cp-round-rule">${v93CPEscape(r.rule)}</div>
          <div class="v93cp-round-foot">
            <div class="v93cp-round-progress"><i style="width:${rs.pct}%"></i></div>
            <span style="font-size:9.5px;color:#64748B;font-weight:800;tabular-nums">${rs.done}/${rs.total}</span>
            <button type="button" class="v93cp-round-jump" data-v93cp-jump="${r.start}">定位</button>
          </div>
        </div>`;
      }).join("");
      const examHtml = V93_CP_EXAMS.map(e => {
        const done = v93CPExamDone(e.no);
        return `<button type="button" class="v93cp-exam ${done ? "done" : ""}" data-v93cp-jump="${e.date}" title="电路第${e.no}套 · ${v93CPEscape(e.range)}">
          <span class="v93cp-exam-no">第${String(e.no).padStart(2, "0")}套</span>
          <span class="v93cp-exam-main"><span class="v93cp-exam-date">${v93CPFmt(e.date, false)}</span><span class="v93cp-exam-range">${v93CPEscape(e.range)}</span></span>
          <span class="v93cp-exam-mark">${done ? "✓" : "○"}</span>
        </button>`;
      }).join("");
      root.innerHTML = `
        <div class="v93cp-hero">
          <div class="v93cp-kicker">RETEST CIRCUIT · 三轮执行</div>
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;position:relative;z-index:1">
            <div>
              <h2 class="v93cp-title">复试电路 · 三轮打卡</h2>
              <p class="v93cp-sub">西南大学 085401 · 邱关源《电路》第5版 · 2027.12.20 – 2028.03 复试前</p>
            </div>
            <div class="v93cp-day">计划 Day <b>${idx}</b> / 103</div>
          </div>
          <div class="v93cp-datebar">
            <button type="button" class="v93cp-datebtn" data-v93cp-nav="-1" aria-label="前一天">‹</button>
            <input id="v93CPDate" class="v93cp-date-input" type="date" min="${V93_CP_START}" max="${V93_CP_END}" value="${iso}" />
            <button type="button" class="v93cp-datebtn" data-v93cp-nav="1" aria-label="后一天">›</button>
            <button type="button" class="v93cp-today-btn" data-v93cp-today="1">回到今天</button>
            <span class="v93cp-pill">${v93CPEscape(phase)}</span>
            <span class="v93cp-pill amber">${exam ? "3h标准卷日" : "非考卷日"}</span>
          </div>
          <div class="v93cp-kpis">
            <div class="v93cp-kpi blue"><small><i data-lucide="calendar-check" class="w-3.5 h-3.5"></i>今日完成</small><b>${dayStat.done}/${dayStat.total}</b><span>${dayStat.pct}%</span></div>
            <div class="v93cp-kpi amber"><small><i data-lucide="files" class="w-3.5 h-3.5"></i>21套标准卷</small><b>${examDone}/21</b><span>已记录</span></div>
            <div class="v93cp-kpi cyan"><small><i data-lucide="trending-up" class="w-3.5 h-3.5"></i>三轮总进度</small><b>${overall.pct}%</b><span>${overall.done}/${overall.total}</span></div>
            <div class="v93cp-kpi slate"><small><i data-lucide="flag" class="w-3.5 h-3.5"></i>距复试窗口</small><b>${v93CPDaysToRetest(iso)}</b><span>天 · 3/31 占位</span></div>
          </div>
        </div>

        <div class="v93cp-card">
          <div class="v93cp-card-head">
            <div><div class="v93cp-card-title"><i data-lucide="list-checks"></i>今日安排</div><div class="v93cp-card-sub">${v93CPFmt(iso)} · ${v93CPEscape(phase)}${round ? " · " + v93CPEscape(round.rule) : ""}</div></div>
            <div style="display:flex;align-items:center;gap:5px"><span class="v93cp-pill ${exam ? "amber" : ""}">${dayStat.done}/${dayStat.total} 完成</span><span class="v93cp-pill">${dayStat.pct}%</span></div>
          </div>
          <div class="v93cp-progress" style="margin-bottom:9px"><i style="width:${dayStat.pct}%"></i></div>
          ${exam ? `<div style="margin-bottom:9px;padding:8px 11px;border-radius:10px;background:#FFFBEB;border:1px solid #FDE68A;color:#92400E;font-size:11px;font-weight:700">今天是电路第${exam.no}套标准卷日 · ${v93CPEscape(exam.range)} · 150分/3h，按满分规范批改</div>` : ""}
          <div class="v93cp-task-list">${dayTaskHtml}</div>
          <div class="v93cp-note-box">
            <div class="v93cp-note-head"><i data-lucide="notebook-pen" class="w-3.5 h-3.5"></i>今日 3 栏复盘</div>
            <textarea id="v93CPNote" class="v93cp-note-area" data-v93cp-note="${iso}" placeholder="① 学到的知识点：&#10;② 错题与错因归类：&#10;③ 核心做题方法：">${v93CPEscape(note)}</textarea>
          </div>
        </div>

        <div id="v93CPPlan" class="v93cp-card">
          <div class="v93cp-card-head">
            <div><div class="v93cp-card-title"><i data-lucide="calendar-range"></i>三轮计划总表</div><div class="v93cp-card-sub">第一轮基础 → 第二轮深化章测 → 第三轮全真模考 → 考前保温</div></div>
            <span class="v93cp-pill">2027.12.20 – 2028.03</span>
          </div>
          <div class="v93cp-round-grid">${roundHtml}</div>
          <div class="v93cp-note" style="margin-top:10px">休整档：12/20–12/24 彻底休整 5 天；一轮 12/25 开始。2/2–2/4 连考第1–3套，3/5–3/7 连考第14–16套，3/8–3/16 隔日全真第17–21套。</div>
        </div>

        <div id="v93CPExams" class="v93cp-card">
          <div class="v93cp-card-head">
            <div><div class="v93cp-card-title"><i data-lucide="files"></i>21 套标准卷台账</div><div class="v93cp-card-sub">150 分 / 3h · 选填 10×5 + 综合 15/15/15/20/20/15</div></div>
            <div style="display:flex;align-items:center;gap:5px"><span class="v93cp-pill">${examDone}/21 完成</span><span class="v93cp-pill amber">下一套：第${nextExam.no}套 ${v93CPFmt(nextExam.date, false)}</span></div>
          </div>
          <div class="v93cp-exam-grid">${examHtml}</div>
          <div class="v93cp-note" style="margin-top:10px">在当天勾掉「3h 卷」任务，会自动记为已完成；点套卷卡片可跳到考试日。若 2028 年 3 月官方改 100 分 / 2h，按通知即时缩尺。</div>
        </div>

        <div class="v93cp-archive-card">
          <div><b>初试完整版 · 原样归档</b><p>初试 391 天计划、四科、题库、复盘、3h卷、日历、里程碑全部保留；进去就是原来的完整页面。</p></div>
          <button type="button" data-v93-legacy="1">进入初试完整版</button>
        </div>
        <div class="v93cp-note">范围说明：按《28考研复试〈电路〉三轮复习计划与21套标准考卷总台账》执行；3/18–复试前按官方通知顺延，当前以 3/31 占位。</div>
      `;
      v93CPUpdateNav();
      v93CPUpdateNavActive();
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }
    function v70RerenderRetestKeepScroll() {
      const y = window.scrollY;
      v68RenderRetest();
      requestAnimationFrame(() => window.scrollTo(0, y));
    }
    function v68ToggleRetestChapter(key, val) {
      const st = v68RetestState();
      st.chapters = st.chapters || {};
      if (val) st.chapters[key] = true; else delete st.chapters[key];
      v68LSSet("kaoyan28_retest_v68", st);
      v70RerenderRetestKeepScroll();
    }
    function v68SaveRetestExam() {
      const d = (document.getElementById("v68RetestDate") || {}).value || getRealTodayIso();
      const title = ((document.getElementById("v68RetestTitle") || {}).value || "").trim();
      const score = ((document.getElementById("v68RetestScore") || {}).value || "").trim();
      const note = ((document.getElementById("v68RetestNote") || {}).value || "").trim();
      if (!title) { showToast("先填真题来源，如：西大 2024 复试笔试题"); return; }
      const st = v68RetestState();
      st.exams = st.exams || [];
      const used = v70MockElapsedMin();
      st.exams.push({ id: "rte_" + Date.now(), date: d, title: title, score: score, note: note, used: used || "" });
      v68LSSet("kaoyan28_retest_v68", st);
      v70MockReset();
      showToast(used ? "复试真题记录已保存 · 本次用时 " + used + " 分" : "复试真题记录已保存");
      v70RerenderRetestKeepScroll();
    }
    function v68DelRetestExam(id) {
      const st = v68RetestState();
      st.exams = (st.exams || []).filter(x => x.id !== id);
      v68LSSet("kaoyan28_retest_v68", st);
      v70RerenderRetestKeepScroll();
    }
    function v68RenderRetest() {
      const box = document.getElementById("v68RetestCard");
      if (!box) return;
      const st = v70CircuitState();
      const done = V68_QIU.filter(c => !!st.chapters["q" + c[0]]).length;
      const pct = Math.round(done / 18 * 100);
      const left = 18 - done;
      const today = getRealTodayIso();
      v93RenderRetestLockUI(done);

      const diag = v70ChapterDiag(st);
      const diagMap = {};
      diag.forEach(d => { diagMap[d.c[0]] = d; });
      const weakTop = diag.slice().sort((a, b) => b.weight - a.weight).filter(d => d.state === "weak" || d.state === "mid").slice(0, 2);
      const nextCh = V68_QIU.find(c => !st.chapters["q" + c[0]]) || null;
      const diagWeak = weakTop.length ? weakTop.map(d =>
        String(d.c[0]).padStart(2, "0") + " " + d.c[1] + "（" + (d.avg !== null ? "自测 " + d.avg + "%" : "暂无自测") + " · 未掌握 " + d.openMk + " 条" + (d.due ? "，到期 " + d.due : "") + "）"
      ).join(" · ") : (done ? "目前没抓到明显弱章；建议先做一套真题，再回来补错因" : "先勾一章，再记一次自测或错题，诊断才会开始工作");

      const chapters = V68_QIU.map(c => {
        const key = "q" + c[0];
        const on = !!st.chapters[key];
        const d = diagMap[c[0]];
        const chip = d && d.state === "weak" ? '<span class="v70-c-ch-state is-weak">薄弱</span>'
          : d && d.state === "mid" ? '<span class="v70-c-ch-state is-mid">待巩固</span>' : "";
        return '<label class="v70-c-chapter">'
          + '<input type="checkbox" data-v68-retest="' + key + '" ' + (on ? "checked" : "") + ' class="rounded shrink-0" />'
          + '<span class="idx">' + String(c[0]).padStart(2, "0") + '</span>'
          + '<span class="body"><b>' + escapeHtml(c[1]) + '</b><em>' + escapeHtml(c[2]) + '</em></span>'
          + chip + '</label>';
      }).join("");

      const exams = (st.exams || []).slice().reverse().map(e =>
        '<div class="v70-c-row"><div class="main"><b>' + escapeHtml(e.date) + ' · ' + escapeHtml(e.title) + '</b>'
        + '<p>' + (e.score ? "得分 " + escapeHtml(e.score) + " · " : "") + (e.used ? "用时 " + escapeHtml(e.used) + " 分 · " : "") + escapeHtml(e.note || "无备注") + '</p></div>'
        + '<button type="button" data-v68-retest-del="' + e.id + '" class="v70-c-del">删除</button></div>'
      ).join("");
      const examCount = (st.exams || []).length;

      const quizzes = st.quizzes.slice().reverse().map(q => {
        const ch = V68_QIU.find(c => c[0] === q.ch);
        const p = v70ScorePct(q.score);
        return '<div class="v70-c-row"><div class="main"><b>' + escapeHtml(q.date) + ' · ' + (ch ? escapeHtml(ch[1]) : "未选章节") + '</b>'
          + '<p>' + (q.note ? escapeHtml(q.note) : "无错因备注") + '</p></div>'
          + '<span class="side">' + escapeHtml(q.score) + (p !== null ? " · " + p + "%" : "") + '</span>'
          + '<button type="button" data-v70-act="retquiz-del" data-v70-id="' + q.id + '" class="v70-c-del">删</button></div>';
      }).join("");

      const dueCount = st.rmistakes.filter(m => m.status !== "done" && m.next && m.next <= today).length;
      const mCounts = {
        all: st.rmistakes.length,
        todo: st.rmistakes.filter(m => m.status === "todo" || m.status === "redo").length,
        due: dueCount,
        done: st.rmistakes.filter(m => m.status === "done").length
      };
      const mLabel = { todo: "待重做", redo: "已重做", done: "已掌握" };
      const mRows = st.rmistakes.slice().reverse().filter(m => {
        if (v70CUi.mistFilter === "todo") return m.status === "todo" || m.status === "redo";
        if (v70CUi.mistFilter === "due") return m.status !== "done" && m.next && m.next <= today;
        if (v70CUi.mistFilter === "done") return m.status === "done";
        return true;
      }).map(m => {
        const ch = V68_QIU.find(c => c[0] === m.ch);
        const due = m.status !== "done" && m.next && m.next <= today;
        return '<div class="v70-c-mist-row">'
          + '<div class="top"><b>' + (ch ? escapeHtml(ch[1]) : "未归章") + '</b><span class="' + m.status + '">' + (mLabel[m.status] || "待重做") + '</span>'
          + (due ? '<span class="due">到期</span>' : "") + '</div>'
          + '<p>' + escapeHtml(m.text) + (m.why ? " · " + escapeHtml(m.why) : "") + '</p>'
          + '<div class="meta">记录 ' + escapeHtml(m.date || "") + ' · 下次 ' + (m.status === "done" ? "已掌握" : escapeHtml(m.next || "未设")) + '</div>'
          + '<div class="acts">'
          + '<button type="button" data-v70-act="retmist-status" data-v70-id="' + m.id + '" data-v70-status="redo" class="' + (m.status === "redo" ? "is-on" : "") + '">已重做</button>'
          + '<button type="button" data-v70-act="retmist-status" data-v70-id="' + m.id + '" data-v70-status="done" class="' + (m.status === "done" ? "is-on done-btn" : "done-btn") + '">已掌握</button>'
          + '<button type="button" data-v70-act="retmist-del" data-v70-id="' + m.id + '" class="del">删</button>'
          + '</div></div>';
      }).join("");

      const marks = st.formulaMarks || {};
      const formulas = V70_CIRCUIT_FORMULAS.map((f, i) => {
        const weak = marks[i] === "weak";
        const q = escapeHtml((f[0] + " " + f[1]).toLowerCase());
        return '<details data-v70-formula="' + i + '" data-q="' + q + '" data-mark="' + (weak ? "weak" : "") + '">'
          + '<summary><span>' + (i + 1) + '. ' + escapeHtml(f[0]) + '</span><button type="button" title="' + (weak ? "取消不熟标记" : "标记为不熟") + '" class="v70-f-mark ' + (weak ? "is-on" : "") + '" data-v70-fmark="' + i + '">' + (weak ? "★ 不熟" : "☆") + '</button></summary>'
          + '<p>' + escapeHtml(f[1]) + '</p><button type="button" class="v70-f-reveal" data-v70-freveal="' + i + '">看答案</button></details>';
      }).join("");
      const chOpts = V68_QIU.map(c => '<option value="' + c[0] + '">' + c[0] + ' ' + escapeHtml(c[1]) + '</option>').join("");
      const mockOpts = [90, 120, 150].map(n => '<option value="' + n + '" ' + (v70CUi.mock.len === n ? "selected" : "") + '>' + n + ' 分钟</option>').join("");

      const empty = txt => '<div class="v70-c-empty">' + txt + '</div>';
      box.innerHTML = '<div class="v70-c-page">'
        + '<header class="v70-c-hero">'
        + '<div><div class="v70-c-kicker"><span>RETEST CIRCUIT</span><b>复试专业课</b></div>'
        + '<h2>复试电路 · 邱关源第5版</h2>'
        + '<p>18 章 · ' + V70_CIRCUIT_FORMULAS.length + ' 张公式卡 · 真题 / 自测 / 错题一页归档；非西大官方指定，以复试通知为准</p></div>'
        + '<div class="v70-c-hero-prog"><div class="num">' + done + '<em>/18</em></div><div><b>章节进度</b><p>已过 ' + done + ' 章 · 剩 ' + left + ' 章</p></div></div>'
        + '</header>'
        + '<div class="v93-retest-unlocked-bar"><span><b>初试已结束</b> · 复试电路已解锁，可以开始准备</span><button type="button" data-v93-retest-relock="1">重新锁定</button></div>'
        + '<nav class="v70-c-nav" aria-label="复试电路分区">'
        + '<button type="button" data-v70-jump="v70SecChapters" class="is-on"><span>01</span>章节进度</button>'
        + '<button type="button" data-v70-jump="v70SecExams"><span>02</span>真题模考</button>'
        + '<button type="button" data-v70-jump="v70SecFormulas"><span>03</span>公式速查</button>'
        + '<button type="button" data-v70-jump="v70SecQuiz"><span>04</span>章节自测</button>'
        + '<button type="button" data-v70-jump="v70SecMistakes"><span>05</span>错题复盘</button>'
        + '</nav>'

        + '<section id="v70SecChapters" class="v70-c-sec v70-c-sec--blue">'
        + '<div class="v70-c-head"><div class="v70-c-title"><span class="num">01</span><div><h3>章节进度</h3><p>按邱关源第 5 版 18 章逐章过关，勾完一章算过一章</p></div></div><span class="v70-c-badge">' + done + '/18 · ' + pct + '%</span></div>'
        + '<div class="v70-c-progress"><i style="width:' + pct + '%"></i></div>'
        + '<div class="v70-c-chapters">' + chapters + '</div>'
        + '<div class="v70-c-diag"><div class="v70-c-diag-head"><b>自动诊断</b><span>自测均分 + 未掌握错题，实时算</span></div>'
        + '<p class="v70-c-diag-line"><b>最该补：</b>' + diagWeak + '</p>'
        + '<p class="v70-c-diag-line"><b>下一章：</b><span class="next">' + (nextCh ? "第 " + String(nextCh[0]).padStart(2, "0") + " 章 · " + escapeHtml(nextCh[1]) : "18 章已全过，转真题模考") + '</span></p>'
        + '</div>'
        + '<p class="v70-c-note">勾选只记复试复习进度，不影响初试打卡；进度保存在本机，导出备份会一并带走。</p>'
        + '</section>'

        + '<section id="v70SecExams" class="v70-c-sec v70-c-sec--amber">'
        + '<div class="v70-c-head"><div class="v70-c-title"><span class="num">02</span><div><h3>真题模考</h3><p>计时、得分、卡壳章节一次记；按错因回补</p></div></div><span class="v70-c-badge v70-c-badge--amber">共 ' + examCount + ' 条</span></div>'
        + '<div class="v70-c-mock"><div class="v70-c-mock-head"><b>模考计时</b><span>只记用时，不自动交卷；保存真题时一起写入记录</span></div>'
        + '<div class="v70-c-mock-row"><div class="v70-c-mock-clock" id="v70MockClock">' + v70MockFmt(v70CUi.mock.left) + '</div>'
        + '<select id="v70MockLen" class="v70-c-mock-select">' + mockOpts + '</select>'
        + '<button type="button" id="v70MockToggle" data-v70-mock="toggle" class="v70-c-mock-btn primary">' + (v70CUi.mock.run ? "暂停" : "开始") + '</button>'
        + '<button type="button" data-v70-mock="reset" class="v70-c-mock-btn">重置</button>'
        + '<span class="v70-c-mock-state" id="v70MockState">' + (v70CUi.mock.run ? "计时中" : (v70CUi.mock.left === v70CUi.mock.len * 60 ? "未开始" : "已暂停")) + '</span></div></div>'
        + '<div class="v70-c-two">'
        + '<div class="v70-c-panel"><div class="v70-c-panel-title">+ 新增一条</div>'
        + '<div class="v70-c-field"><label>日期</label><input id="v68RetestDate" type="date" value="' + today + '" class="v70-c-input" /></div>'
        + '<div class="v70-c-field"><label>真题来源</label><input id="v68RetestTitle" type="text" placeholder="西大 2024 复试笔试题 / 重大 2023" class="v70-c-input" /></div>'
        + '<div class="v70-c-field"><label>得分 / 满分（选填）</label><input id="v68RetestScore" type="text" placeholder="如 112/150" class="v70-c-input" /></div>'
        + '<div class="v70-c-field"><label>错因 / 卡壳章节（选填）</label><input id="v68RetestNote" type="text" placeholder="如 戴维南除源方向、三相功率" class="v70-c-input" /></div>'
        + '<button type="button" data-v68-retest-exam="1" class="v70-c-btn v70-c-btn--amber">保存这条真题</button></div>'
        + '<div class="v70-c-panel"><div class="v70-c-panel-title">最近记录</div><div class="v70-c-list">' + (exams || empty("还没有真题记录，先记第一条")) + '</div></div>'
        + '</div></section>'

        + '<section id="v70SecFormulas" class="v70-c-sec v70-c-sec--cyan">'
        + '<div class="v70-c-head"><div class="v70-c-title"><span class="num">03</span><div><h3>公式速查</h3><p>背记模式：遮答案、随机抽卡、只背标记不熟的</p></div></div><span class="v70-c-badge v70-c-badge--cyan" id="v70FormulaCount">' + V70_CIRCUIT_FORMULAS.length + ' 张</span></div>'
        + '<div class="v70-c-formula-tools"><button type="button" data-v70-fmask="1" class="' + (v70CUi.formulaMasked ? "is-on" : "") + '">遮答案</button>'
        + '<button type="button" data-v70-frand="1">随机抽一张</button>'
        + '<button type="button" data-v70-fweak="1" class="' + (v70CUi.formulaOnlyWeak ? "is-on" : "") + '">只背不熟</button>'
        + '<span class="count">不熟标记会保存在本机</span></div>'
        + '<div class="v70-c-field"><input id="v70FormulaSearch" type="search" value="' + escapeHtml(v70CUi.formulaQuery) + '" placeholder="搜定理 / 公式 / 关键词，如 戴维南、谐振、二端口" class="v70-c-input" /></div>'
        + '<div id="v70FormulaList" class="v70-c-formulas">' + formulas + '</div>'
        + '<div id="v70FormulaEmpty" class="v70-c-formula-empty">没有匹配的公式，换个关键词或取消「只背不熟」</div>'
        + '<p class="v70-c-note">公式卡只做复试笔试口径的快速回忆；推导和完整步骤仍按教材与复试要求写。</p>'
        + '</section>'

        + '<section id="v70SecQuiz" class="v70-c-sec v70-c-sec--mint">'
        + '<div class="v70-c-head"><div class="v70-c-title"><span class="num">04</span><div><h3>章节自测</h3><p>每章做一小测，记得分和错因，判断哪章还没过手</p></div></div><span class="v70-c-badge v70-c-badge--mint">共 ' + st.quizzes.length + ' 条</span></div>'
        + '<div class="v70-c-two">'
        + '<div class="v70-c-panel"><div class="v70-c-panel-title">+ 记一次</div>'
        + '<div class="v70-c-field"><label>日期</label><input id="v70QuizDate" type="date" value="' + today + '" class="v70-c-input" /></div>'
        + '<div class="v70-c-field"><label>章节</label><select id="v70QuizCh" class="v70-c-input">' + chOpts + '</select></div>'
        + '<div class="v70-c-field"><label>得分</label><input id="v70QuizScore" type="text" placeholder="如 18/20" class="v70-c-input" /></div>'
        + '<div class="v70-c-field"><label>错因（选填）</label><input id="v70QuizNote" type="text" placeholder="如 节点法符号写反" class="v70-c-input" /></div>'
        + '<button type="button" data-v70-act="retquiz-add" class="v70-c-btn v70-c-btn--cyan">+ 记一次章节自测</button></div>'
        + '<div class="v70-c-panel"><div class="v70-c-panel-title">最近自测</div><div class="v70-c-list">' + (quizzes || empty("还没有自测记录")) + '</div></div>'
        + '</div></section>'

        + '<section id="v70SecMistakes" class="v70-c-sec v70-c-sec--rose">'
        + '<div class="v70-c-head"><div class="v70-c-title"><span class="num">05</span><div><h3>错题复盘</h3><p>按章节归位；重做后隔 3 天再回看，掌握后出队</p></div></div><span class="v70-c-badge v70-c-badge--rose">共 ' + st.rmistakes.length + ' 条' + (dueCount ? ' · 到期 ' + dueCount : "") + '</span></div>'
        + '<div class="v70-m-filter">'
        + '<button type="button" data-v70-mfilter="all" class="' + (v70CUi.mistFilter === "all" ? "is-on" : "") + '">全部 ' + mCounts.all + '</button>'
        + '<button type="button" data-v70-mfilter="todo" class="' + (v70CUi.mistFilter === "todo" ? "is-on" : "") + '">待重做 ' + mCounts.todo + '</button>'
        + '<button type="button" data-v70-mfilter="due" class="due ' + (v70CUi.mistFilter === "due" ? "is-on" : "") + '">今日到期 ' + mCounts.due + '</button>'
        + '<button type="button" data-v70-mfilter="done" class="' + (v70CUi.mistFilter === "done" ? "is-on" : "") + '">已掌握 ' + mCounts.done + '</button></div>'
        + '<div class="v70-c-two">'
        + '<div class="v70-c-panel"><div class="v70-c-panel-title">+ 加一条</div>'
        + '<div class="v70-c-field"><label>章节</label><select id="v70RetMistCh" class="v70-c-input">' + chOpts + '</select></div>'
        + '<div class="v70-c-field"><label>错题 / 易错点</label><input id="v70RetMistText" type="text" placeholder="如 戴维南除源时独立源处理错" class="v70-c-input" /></div>'
        + '<div class="v70-c-field"><label>错因 / 正确做法（选填）</label><input id="v70RetMistWhy" type="text" placeholder="如 电压源短路、电流源开路" class="v70-c-input" /></div>'
        + '<div class="v70-c-field"><label>下次复习（默认 3 天后）</label><input id="v70RetMistNext" type="date" value="' + v70IsoPlus(today, 3) + '" class="v70-c-input" /></div>'
        + '<button type="button" data-v70-act="retmist-add" class="v70-c-btn v70-c-btn--rose">+ 加入电路错题本</button></div>'
        + '<div class="v70-c-panel"><div class="v70-c-panel-title">' + (v70CUi.mistFilter === "all" ? "最近错题" : "筛选结果") + '</div><div class="v70-c-list">' + (mRows || empty(v70CUi.mistFilter === "due" ? "今天没有到期的错题" : "这个筛选下还没有记录")) + '</div></div>'
        + '</div></section>'
        + '</div>';
      v70FormulaApply();
      v70MockRender();
    }

    function v68RenderPages() {
      const box = document.getElementById("v68PagesCard");
      if (!box) return;
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2">'
        + '<div><h2 class="text-sm font-bold" style="color:#0369A1">🌐 线上部署体检 · GitHub Pages</h2>'
        + '<p class="text-[11px] text-slate-500 mt-0.5">仓库 gkgfhrhf-crypto/kaoyan28 · Public · main / root</p></div>'
        + '<span class="px-2 py-0.5 rounded-md text-[11px] font-bold" style="background:#FEF3C7;color:#78350F">API 未查到 Pages 站点（404）</span></div>'
        + '<div class="rounded-xl bg-white/80 border border-slate-200 p-3 space-y-1.5 text-[11px] text-slate-700">'
        + '<div>1. 仓库页 → Settings → Pages：Source 选 <b>Deploy from a branch</b>，分支 <b>main</b>，目录 <b>/(root)</b>，点 Save。</div>'
        + '<div>2. 若 Save 灰着：随便改一行 README 提交一次，再回来保存（触发一次构建）。</div>'
        + '<div>3. Actions 页看最近一次 pages build 是否绿色；红的点进去看报错。</div>'
        + '<div>4. 仍 404：Pages 页先 Unpublish，再按第 1 步重发；并确认注册邮箱已验证。</div>'
        + '<div>5. 都正常但打不开：换网络/无痕强刷，确认访问的是 <span class="tabular-nums">gkgfhrhf-crypto.github.io/kaoyan28/</span> 而不是仓库页。</div>'
        + '</div>'
        + '<div class="text-[10px]" style="color:#B45309">结论：文件齐全但 API 没返回 Pages 站点，问题大概率在仓库级 Pages 配置，不在 index.html；本地离线包不受影响。</div>';
    }
    async function v68BackupDataDrive(silent) {
      if (!v54Token || Date.now() > v54TokenExp) { if (!silent) showToast("先点「连接 Google Drive」完成授权"); return; }
      try {
        const folderId = await v54EnsureFolder();
        const name = "kaoyan28_data_" + getRealTodayIso() + ".json";
        const payload = {
          app: "kaoyan28", version: "v68", exportedAt: new Date().toISOString(),
          data: {
            checkins: appState.checkins, exams: appState.exams, reviews: appState.reviews,
            mistakes: appState.mistakes, masteryMatrix: appState.masteryMatrix,
            scoreTargets: appState.scoreTargets, examDayPrep: appState.examDayPrep,
            customTasks: appState.customTasks, planMoves: appState.planMoves,
        dismissedConflicts: appState.dismissedConflicts || {},
            skippedTasks: appState.skippedTasks, restDays: appState.restDays,
            makeupPool: appState.makeupPool, signupChecks: appState.signupChecks,
            quickNotes: appState.quickNotes,
            ls: v69LSBundle()
          }
        };
        const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
        const c = v54Cfg();
        c.dataFiles = c.dataFiles || {};
        let fileId = c.dataFiles[getRealTodayIso()];
        if (fileId) {
          const r = await v54Api("https://www.googleapis.com/upload/drive/v3/files/" + fileId + "?uploadType=media", { method: "PATCH", body: blob });
          if (!r.ok) { delete c.dataFiles[getRealTodayIso()]; v54SaveCfg(c); fileId = null; }
        }
        if (!fileId) {
          const j = await v54UploadMultipart(folderId, name, blob);
          fileId = j.id; c.dataFiles[getRealTodayIso()] = fileId;
        }
        c.lastDataBackupDate = getRealTodayIso();
        v54SaveCfg(c);
        v54SetStatus("完整数据已备份到 Google Drive（" + name + "）");
        if (!silent) showToast("已备份完整数据 JSON 到 Google Drive");
      } catch (e) {
        v54SetStatus("数据备份失败：" + e.message);
        if (!silent) showToast("数据备份失败：" + e.message);
      }
    }

