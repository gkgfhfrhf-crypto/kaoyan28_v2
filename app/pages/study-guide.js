import { ensureVocabData } from "../core/data-loader.js";
import { openModal, showToast } from "../core/modal.js";
import { EXAM_DAY2_KEY, getDailyVocabPlan, lsGet, lsSet, store } from "../core/storage.js";
import { esc } from "../core/utils.js";

const PRACTICE_SENTENCES = [
    { en: "The decline of the newspaper has been accompanied by a rise in the number of people who get their news from online sources that do not employ professional journalists.", cut: "主干：The decline has been accompanied by a rise | 定从1：who get their news from online sources | 定从2：that do not employ professional journalists", zh: "报纸的衰落伴随着这样一种趋势：越来越多的人从不雇佣专业记者的网络渠道获取新闻。" },
    { en: "It is not that executives lack the ability to make tough decisions, but rather that they are constrained by short-term market pressures that reward immediate gains.", cut: "主干：It is not that... but rather that...（不是……而是……）| 定从：that reward immediate gains（修饰 pressures）", zh: "并非高管缺乏做出艰难决定的能力，而是他们受制于只看重眼前利益的短期市场压力。" },
    { en: "Peer pressure, which is often viewed as a negative force among teenagers, can actually be harnessed to encourage positive habits such as energy conservation.", cut: "主干：Peer pressure can actually be harnessed to encourage positive habits | 非限定从：which is often viewed as...", zh: "同伴压力在青少年中常被视为负面力量，但实际上可以被加以利用，用来鼓励节能等积极习惯。" },
    { en: "Consumers who are accustomed to receiving free digital services are increasingly reluctant to accept the fact that their personal data is the true currency being traded.", cut: "主干：Consumers are increasingly reluctant to accept the fact | 定从：who are accustomed to... | 同位语从句：that their personal data is the true currency", zh: "习惯了免费数字服务的消费者越来越不愿接受这样一个事实：他们的个人数据才是真正被交易的货币。" },
    { en: "What makes the new policy controversial is not its stated goal of reducing unemployment, but the rigid mechanism through which benefits are distributed.", cut: "主语从句：What makes the new policy controversial | 表语：not its stated goal... but the rigid mechanism | 定从：through which benefits are distributed", zh: "令这项新政策引发争议的，并非其降低失业率的既定目标，而是其僵化的福利分配机制。" },
    { en: "Even though smartphones have made communication effortless, many researchers warn that constant connectivity erodes the deep concentration required for creative work.", cut: "让步状从：Even though smartphones have made... | 主干：many researchers warn that... | 后置定语：required for creative work", zh: "尽管智能手机让沟通毫不费力，但许多研究者警告称，持续在线会侵蚀创造性工作所需的深度专注。" },
    { en: "Companies that fail to align their environmental promises with transparent supply-chain practices risk losing the trust of an increasingly skeptical public.", cut: "主干：Companies risk losing the trust | 定从：that fail to align... | 修饰：of an increasingly skeptical public", zh: "未能将环保承诺与透明供应链实践相一致的企业，面临着失去日益持怀疑态度的公众信任的风险。" },
    { en: "Only when travelers understand the hidden logistical costs behind airport security delays can they appreciate why small procedural changes take months to implement.", cut: "部分倒装：Only when... can they appreciate | 宾从：why small procedural changes take months to implement", zh: "只有当旅客理解机场安检延误背后隐藏的后勤成本时，他们才能明白为何微小的流程改动也需要数月才能落地。" },
    { en: "While automation inevitably eliminates certain repetitive jobs, historical evidence suggests that technological leaps tend to create entirely new categories of skilled labor.", cut: "让步状从：While automation inevitably eliminates... | 主干：historical evidence suggests that...", zh: "尽管自动化不可避免地会淘汰某些重复性岗位，但历史证据表明，技术飞跃往往会催生全新的技能型劳动类别。" },
    { en: "The belief that economic growth must always come at the expense of ecological stability has been challenged by regions that have successfully decoupled carbon emissions from GDP.", cut: "主干：The belief has been challenged by regions | 同位语从句：that economic growth must... | 定从：that have successfully decoupled...", zh: "认为经济增长必然以牺牲生态稳定为代价的观念，正受到那些成功实现碳排放与GDP脱钩的地区的挑战。" },
    { en: "Far from being a sign of weakness, admitting uncertainty in scientific discourse is essential to maintaining credibility when new empirical evidence emerges.", cut: "状语：Far from being a sign of weakness | 主语：admitting uncertainty | 主干：is essential to maintaining credibility | 状从：when...", zh: "在科学讨论中承认不确定性绝非软弱的表现，而是当新的经验证据出现时维持公信力的关键。" },
    { en: "What distinguishes enduring classics from fleeting bestsellers is their capacity to speak to the anxieties of each new generation without losing their original vitality.", cut: "主语从句：What distinguishes... | 主干：is their capacity to speak to... | 状语：without losing...", zh: "将经久不衰的经典与昙花一现的畅销书区分开来的，是经典作品在不失原有生命力的同时回应每一代人焦虑的能力。" }
  ];

const STEPS = {
  math: ["定位当天章节，标明定义、公式以及成立条件。", "遮住解析独立计算例题，再核对代数变形与结论。", "按计划完成配套题，把卡住的步骤写进笔记。"],
  signal: ["对照 844 讲义精读本节定义与波形。", "手算例题，按题意标出坐标、边界或收敛域。", "复算易错符号，再在知识树中更新掌握情况。"],
  english: ["开始当天词汇四单元，用默写或遮住释义做自测。", "拆长难句时先找谓语，再划从句和非谓语，最后写译文。", "按课表练阅读或输出，记录错因与熟词僻义。"],
  politics: ["梳理当天知识框架，找出高频关键词和时间线。", "结合例题判断易混概念和干扰项。", "在讲义标注错因，回顾当天三条核心结论。"]
};
const EXAM_STEPS = ["按本场考试要求准备答题纸和计时。", "独立作答并提交答题卡。", "录分后打开对应解析，归纳失分原因。"];

function pickSentences(date) {
  const local = lsGet("kaoyan28_v115_sentences", []);
  const originals = Array.isArray(local) ? local.filter(item => item?.en).map(item => ({
    en: item.en, zh: item.zh, cut: item.note || item.structure, src: item.source || "我的长难句"
  })) : [];
  const pool = [...new Map([...originals, ...PRACTICE_SENTENCES].map(item => [item.en, item])).values()];
  const start = Number(date.replaceAll("-", "")) % pool.length;
  return Array.from({ length: Math.min(10, pool.length) }, (_, index) => pool[(start + index) % pool.length]);
}

export function openDailyStudyGuide(date, task) {
  const subject = task.subKey || task.id;
  const steps = task.is_exam ? EXAM_STEPS : STEPS[subject] || ["核对当天任务要求。", "按计划完成并记录需要复习的内容。"];
  const english = subject === "english" && !task.is_exam;
  const sentences = english ? pickSentences(date) : [];
  openModal({
    title: "📄 今日学习指南 PDF",
    wide: true,
    bodyHtml: `<article id="dailyGuidePrint">
      <h2>${esc(task.subject || "")} · ${esc(task.title)}</h2>
      <p>${esc(date)} · ${esc(task.time_range || "灵活安排")}</p>
      <p>${esc(task.detail || task.title)}</p>
      <h3>学习步骤</h3><ol>${steps.map(step => `<li>${esc(step)}</li>`).join("")}</ol>
      ${english ? `<h3>今日 10 句长难句练习</h3>
        <ol>${sentences.map(item => `<li><b>${esc(item.en)}</b>
          <p>${esc(item.src || "句法训练例句")} · ${esc(item.cut || "找谓语、划从句、提主干")}</p>
          <p>${esc(item.zh || "")}</p></li>`).join("")}</ol>
        <h3>今日核心词</h3><div id="dailyGuideWords">正在读取词库…</div>` : ""}
    </article>`,
    footerHtml: '<button type="button" class="btn pri" id="btnPrintDailyGuide">打印 / 另存为 PDF</button>',
    onMount(wrap) {
      const print = wrap.querySelector("#btnPrintDailyGuide");
      print.addEventListener("click", () => window.print());
      if (!english) return;
      print.disabled = true;
      const host = wrap.querySelector("#dailyGuideWords");
      const plan = getDailyVocabPlan(date);
      ensureVocabData().then(data => {
        const units = plan ? data.units.slice(plan.start, plan.end) : data.units;
        const words = units.flatMap(unit => unit.words).slice(0, 20);
        host.innerHTML = `<ol>${words.map(word => `<li><b>${esc(word.word)}</b> · ${esc(word.meaning_zh)}</li>`).join("")}</ol>`;
      }).catch(() => { host.textContent = "词库暂时不可用，可稍后重试。"; })
        .finally(() => { print.disabled = false; });
    }
  });
}

const DAY2_DEFAULT = {
  date: "2027-12-19",
  subjects: ["考研数学二", "西南大学 844 信号与系统"],
  scheduleNote: "具体日期、科目顺序及考试时间均待官方通知。",
  customNote: ""
};

export function openExamDay2() {
  const saved = lsGet(EXAM_DAY2_KEY, {});
  const cfg = { ...DAY2_DEFAULT, ...saved };
  const subjects = Array.isArray(cfg.subjects) && cfg.subjects.length ? cfg.subjects : DAY2_DEFAULT.subjects;
  openModal({
    title: "初试第二天安排（待官方确认）",
    bodyHtml: `<form id="examDay2Form" class="task-list">
      <p class="card-sub">${subjects.map(subject => esc(subject)).join(" · ")}。本模块独立于课表的 391 天。</p>
      <label>暂定日期 <input class="input" type="date" name="date" value="${esc(cfg.date)}" required></label>
      <label>考试时间与顺序说明 <input class="input" name="scheduleNote" value="${esc(cfg.scheduleNote)}" required></label>
      <label>备注 <textarea class="textarea" name="customNote">${esc(cfg.customNote)}</textarea></label>
    </form>`,
    footerHtml: '<button type="button" class="btn" id="btnResetExamDay2">恢复默认</button><button type="submit" form="examDay2Form" class="btn pri">保存安排</button>',
    onMount(wrap, close) {
      wrap.querySelector("#examDay2Form").addEventListener("submit", event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        lsSet(EXAM_DAY2_KEY, { ...cfg, subjects, ...Object.fromEntries(values) });
        store.save();
        close();
        showToast("已保存初试第二天安排");
      });
      wrap.querySelector("#btnResetExamDay2").addEventListener("click", () => {
        lsSet(EXAM_DAY2_KEY, DAY2_DEFAULT);
        store.save();
        close();
        openExamDay2();
      });
    }
  });
}
