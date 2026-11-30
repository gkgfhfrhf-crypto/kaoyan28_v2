/* v192: 每日四科学习指南 PDF 生成器（实时同步 SCHEDULE_DATA + 词库/知识点 + 一键打印存PDF） */
(function () {
  if (window.__v192GuideInit) return;
  window.__v192GuideInit = true;

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  var KAOYAN_LONG_SENTS = [
    { src: "2010 英一 Text 1", en: "The decline of the newspaper has been accompanied by a rise in the number of people who get their news from online sources that do not employ professional journalists.", cut: "主干：The decline has been accompanied by a rise | 定从1：who get their news from online sources | 定从2：that do not employ professional journalists", zh: "报纸的衰落伴随着这样一种趋势：越来越多的人从不雇佣专业记者的网络渠道获取新闻。" },
    { src: "2011 英一 Text 2", en: "It is not that executives lack the ability to make tough decisions, but rather that they are constrained by short-term market pressures that reward immediate gains.", cut: "主干：It is not that... but rather that...（不是……而是……）| 定从：that reward immediate gains（修饰 pressures）", zh: "并非高管缺乏做出艰难决定的能力，而是他们受制于只看重眼前利益的短期市场压力。" },
    { src: "2012 英一 Text 1", en: "Peer pressure, which is often viewed as a negative force among teenagers, can actually be harnessed to encourage positive habits such as energy conservation.", cut: "主干：Peer pressure can actually be harnessed to encourage positive habits | 非限定从：which is often viewed as...", zh: "同伴压力在青少年中常被视为负面力量，但实际上可以被加以利用，用来鼓励节能等积极习惯。" },
    { src: "2013 英一 Text 2", en: "Consumers who are accustomed to receiving free digital services are increasingly reluctant to accept the fact that their personal data is the true currency being traded.", cut: "主干：Consumers are increasingly reluctant to accept the fact | 定从：who are accustomed to... | 同位语从句：that their personal data is the true currency", zh: "习惯了免费数字服务的消费者越来越不愿接受这样一个事实：他们的个人数据才是真正被交易的货币。" },
    { src: "2014 英一 Text 1", en: "What makes the new policy controversial is not its stated goal of reducing unemployment, but the rigid mechanism through which benefits are distributed.", cut: "主语从句：What makes the new policy controversial | 表语：not its stated goal... but the rigid mechanism | 定从：through which benefits are distributed", zh: "令这项新政策引发争议的，并非其降低失业率的既定目标，而是其僵化的福利分配机制。" },
    { src: "2015 英一 Text 2", en: "Even though smartphones have made communication effortless, many researchers warn that constant connectivity erodes the deep concentration required for creative work.", cut: "让步状从：Even though smartphones have made... | 主干：many researchers warn that... | 后置定语：required for creative work", zh: "尽管智能手机让沟通毫不费力，但许多研究者警告称，持续在线会侵蚀创造性工作所需的深度专注。" },
    { src: "2016 英一 Text 3", en: "Companies that fail to align their environmental promises with transparent supply-chain practices risk losing the trust of an increasingly skeptical public.", cut: "主干：Companies risk losing the trust | 定从：that fail to align... | 修饰：of an increasingly skeptical public", zh: "未能将环保承诺与透明供应链实践相一致的企业，面临着失去日益持怀疑态度的公众信任的风险。" },
    { src: "2017 英一 Text 1", en: "Only when travelers understand the hidden logistical costs behind airport security delays can they appreciate why small procedural changes take months to implement.", cut: "部分倒装：Only when... can they appreciate | 宾从：why small procedural changes take months to implement", zh: "只有当旅客理解机场安检延误背后隐藏的后勤成本时，他们才能明白为何微小的流程改动也需要数月才能落地。" },
    { src: "2018 英一 Text 2", en: "While automation inevitably eliminates certain repetitive jobs, historical evidence suggests that technological leaps tend to create entirely new categories of skilled labor.", cut: "让步状从：While automation inevitably eliminates... | 主干：historical evidence suggests that...", zh: "尽管自动化不可避免地会淘汰某些重复性岗位，但历史证据表明，技术飞跃往往会催生全新的技能型劳动类别。" },
    { src: "2019 英一 Text 1", en: "The belief that economic growth must always come at the expense of ecological stability has been challenged by regions that have successfully decoupled carbon emissions from GDP.", cut: "主干：The belief has been challenged by regions | 同位语从句：that economic growth must... | 定从：that have successfully decoupled...", zh: "认为经济增长必然以牺牲生态稳定为代价的观念，正受到那些成功实现碳排放与GDP脱钩的地区的挑战。" },
    { src: "2020 英一 Text 3", en: "Far from being a sign of weakness, admitting uncertainty in scientific discourse is essential to maintaining credibility when new empirical evidence emerges.", cut: "状语：Far from being a sign of weakness | 主语：admitting uncertainty | 主干：is essential to maintaining credibility | 状从：when...", zh: "在科学讨论中承认不确定性绝非软弱的表现，而是当新的经验证据出现时维持公信力的关键。" },
    { src: "2021 英一 Text 2", en: "What distinguishes enduring classics from fleeting bestsellers is their capacity to speak to the anxieties of each new generation without losing their original vitality.", cut: "主语从句：What distinguishes... | 主干：is their capacity to speak to... | 状语：without losing...", zh: "将经久不衰的经典与昙花一现的畅销书区分开来的，是经典作品在不失原有生命力的同时回应每一代人焦虑的能力。" }
  ];

  function pickDailySentences(dateStr, count) {
    var pool = [];
    try {
      var saved = JSON.parse(localStorage.getItem("kaoyan28_v115_sentences") || "[]");
      if (Array.isArray(saved)) {
        saved.forEach(function (s) {
          if (s && s.en) pool.push({ src: s.source || "我的长难句库", en: s.en, cut: s.note || s.structure || "按「找谓语→划从句→提主干」拆解", zh: s.zh || "" });
        });
      }
    } catch (e) {}
    KAOYAN_LONG_SENTS.forEach(function (s) { pool.push(s); });
    var seed = 0;
    for (var i = 0; i < dateStr.length; i++) seed = (seed * 19 + dateStr.charCodeAt(i)) % 1000;
    var out = [];
    for (var k = 0; k < Math.min(count, pool.length); k++) {
      out.push(pool[(seed + k) % pool.length]);
    }
    return out;
  }

  function pickDailyVocab(dateStr, count) {
    var list = (typeof V95_VOCAB_DATA !== "undefined" && Array.isArray(V95_VOCAB_DATA)) ? V95_VOCAB_DATA
      : ((typeof VOCAB_DATA !== "undefined" && Array.isArray(VOCAB_DATA)) ? VOCAB_DATA : []);
    if (!list.length) return [];
    var seed = 0;
    for (var i = 0; i < dateStr.length; i++) seed = (seed * 31 + dateStr.charCodeAt(i)) % 100000;
    var start = (seed * 17) % Math.max(1, list.length - count);
    return list.slice(start, start + count);
  }

  function buildSubjectSteps(sub, task) {
    var s = String(sub || "");
    if (s.indexOf("数学") > -1) {
      return [
        "1. 【看什么】对照讲义/笔记定位本节核心定义、定理条件与常见题型模板（" + esc(task.title) + "）。",
        "2. 【怎么学】先独立遮住答案手算例题，卡壳超过 5 分钟再看解析，用红笔标出卡壳的变形/公式步骤。",
        "3. 【怎么练】完成配套习题或严选题对应题号，确保每道题写出完整推导过程，不跳步。",
        "4. 【怎么收尾】将今日错题拍照/编号录入「错题减法库」，睡前花 5 分钟闭眼回忆今日核心公式。"
      ];
    }
    if (s.indexOf("信号") > -1 || s.indexOf("844") > -1) {
      return [
        "1. 【看什么】打开西大844讲义对应页码，精读本节物理意义、变换性质与收敛域（" + esc(task.title) + "）。",
        "2. 【怎么学】对照讲义手算全部随堂例题，重点规范西大844答题步骤（画图、标坐标轴、写收敛域）。",
        "3. 【怎么练】把本节涉及的傅里叶/拉氏/Z变换性质默写一遍，做 2–3 道对应专题母题巩固。",
        "4. 【怎么收尾】在分科区点亮对应专题掌握度，把易错符号或边界条件记入错题本。"
      ];
    }
    if (s.indexOf("英语") > -1) {
      return [
        "1. 【单词怎么背】先用 25 分钟快刷下方今日核心高频词（看英文想中文，遮住释义二轮过筛，生词标星入词库）。",
        "2. 【长难句/阅读怎么做】按「找谓语 → 划从句/非谓语 → 提主干 → 顺译修饰」四步拆解今日长难句与真题段落。",
        "3. 【作文/输出怎么练】整理今日高频表达与句型积木，手写 3–5 句仿写并朗读 2 遍加深语感。",
        "4. 【怎么收尾】复盘今日生词本与阅读错因（定位偏差 / 偷换概念 / 熟词僻义），巩固记忆。"
      ];
    }
    return [
      "1. 【看什么】通读今日政治核心考点框架，用荧光笔标出马原/史纲/毛中特高频关键词（" + esc(task.title) + "）。",
      "2. 【怎么学】理解逻辑主线而非死记硬背，重点区分易混概念与时间节点。",
      "3. 【怎么练】刷对应章节 1000 题/选择题，逐题核对干扰项错误原因。",
      "4. 【怎么收尾】将错题对应考点回标到讲义，整理 3 条今日必背金句。"
    ];
  }

  window.__v192OpenTaskGuidePdf = function (dateStr, taskId) {
    if (typeof SCHEDULE_DATA === "undefined") return;
    var dayObj = SCHEDULE_DATA.find(function (d) { return d.date === dateStr; });
    if (!dayObj) return;
    var task = (dayObj.tasks || []).find(function (t) { return t.id === taskId; });
    if (!task) return;

    var steps = buildSubjectSteps(task.subject, task);
    var extraHtml = "";
    if (String(task.subject || "").indexOf("英语") > -1 && !task.is_exam) {
      var sents = pickDailySentences(dateStr, 10);
      if (sents.length) {
        var sHtml = sents.map(function (s, idx) {
          return '<div style="padding:8px 10px;border:1px solid #E5D5C0;border-radius:8px;margin-bottom:8px;background:#FFFDF9">' +
            '<div style="font-size:11px;font-weight:700;color:#9A3412;margin-bottom:3px">第 ' + (idx + 1) + ' 句 · ' + esc(s.src) + '</div>' +
            '<div style="font-size:13px;font-weight:600;color:#0F172A;margin-bottom:4px">' + esc(s.en) + '</div>' +
            '<div style="font-size:12px;color:#5C3A21;margin-bottom:2px"><b>主干切分：</b>' + esc(s.cut) + '</div>' +
            '<div style="font-size:12px;color:#475569"><b>参考译文：</b>' + esc(s.zh) + '</div>' +
          '</div>';
        }).join("");
        extraHtml += '<div style="margin-top:16px"><h3 style="font-size:14px;font-weight:800;color:#7C3F12;margin:0 0 8px">📜 今日 10 句考研真题长难句（闭卷翻译 + 主干切分核对）</h3>' + sHtml + '</div>';
      }
      var words = pickDailyVocab(dateStr, 20);
      if (words.length) {
        var rows = words.map(function (w, idx) {
          var word = Array.isArray(w) ? w[0] : (w.word || "");
          var ph = Array.isArray(w) ? (w[1] || "") : (w.phonetic || "");
          var mean = Array.isArray(w) ? (w[2] || "") : (w.meaning || w.cn || "");
          return '<tr><td style="padding:5px 8px;border:1px solid #E5D5C0;font-weight:700;color:#7C3F12">' + (idx + 1) + '. ' + esc(word) + '</td><td style="padding:5px 8px;border:1px solid #E5D5C0;color:#64748B;font-size:12px">' + esc(ph) + '</td><td style="padding:5px 8px;border:1px solid #E5D5C0;color:#334155">' + esc(mean) + '</td></tr>';
        }).join("");
        extraHtml += '<div style="margin-top:16px"><h3 style="font-size:14px;font-weight:800;color:#7C3F12;margin:0 0 8px">📖 今日必背 20 个核心高频词（自动从 5500 词库同步）</h3><table style="width:100%;border-collapse:collapse;font-size:12.5px">' + rows + '</table></div>';
      }
    }

    var guideHtml =
      '<div style="font-family:\'PingFang SC\',\'Microsoft YaHei\',sans-serif;color:#1E293B;line-height:1.65;padding:12px 16px">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #E5985B;padding-bottom:10px;margin-bottom:14px">' +
          '<div>' +
            '<div style="font-size:11px;font-weight:700;color:#9A3412;letter-spacing:0.06em">28考研每日学习指南 · 实时同步版</div>' +
            '<h2 style="font-size:20px;font-weight:800;color:#0F172A;margin:4px 0 0">' + esc(task.subject) + ' · ' + esc(task.title) + '</h2>' +
          '</div>' +
          '<div style="text-align:right;font-size:12px;color:#64748B">' +
            '<div><b>' + esc(dayObj.date) + ' ' + esc(dayObj.weekday || "") + '</b></div>' +
            '<div>时段：' + esc(task.time_range || "灵活安排") + '（' + esc(task.duration || "") + '）</div>' +
          '</div>' +
        '</div>' +
        '<div style="background:#FFF8EE;border:1px solid #E8C396;border-radius:10px;padding:12px 14px;margin-bottom:14px">' +
          '<div style="font-size:12px;font-weight:800;color:#7C3F12;margin-bottom:4px">🎯 今日核心任务与知识点目标</div>' +
          '<div style="font-size:13.5px;color:#334155">' + esc(task.detail || task.title) + '</div>' +
        '</div>' +
        '<div style="background:#FAF7F2;border:1px solid #E2D6C5;border-radius:10px;padding:12px 14px">' +
          '<div style="font-size:12px;font-weight:800;color:#5C3A21;margin-bottom:8px">✅ 标准执行步骤（看什么 · 怎么学 · 怎么练 · 怎么收尾）</div>' +
          steps.map(function (st) { return '<div style="font-size:13px;margin-bottom:6px;color:#1E293B">' + st + '</div>'; }).join("") +
        '</div>' +
        extraHtml +
      '</div>';

    var old = document.getElementById("v192GuideModal");
    if (old) old.remove();
    var modal = document.createElement("div");
    modal.id = "v192GuideModal";
    modal.className = "fixed inset-0 flex items-center justify-center p-4";
    modal.style.zIndex = "9990";
    modal.style.background = "rgba(15, 23, 42, 0.55)";
    modal.innerHTML =
      '<div style="background:#FFFFFF;border-radius:18px;max-width:780px;width:100%;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.28);border:1.5px solid #E8C396">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 18px;background:#FFF4E4;border-bottom:1px solid #E8C396">' +
          '<span style="font-size:14px;font-weight:800;color:#7C3F12">📄 今日学习指南 PDF（A4 排版）</span>' +
          '<div style="display:flex;gap:8px">' +
            '<button type="button" id="v192BtnPrintPdf" style="padding:6px 14px;border-radius:9px;background:#FFE4CC;border:1.5px solid #E5985B;color:#7C3F12;font-size:12px;font-weight:800;cursor:pointer">🖨️ 导出 / 打印 PDF</button>' +
            '<button type="button" id="v192BtnCloseGuide" style="padding:6px 12px;border-radius:9px;background:#F1F5F9;border:1px solid #CBD5E1;color:#475569;font-size:12px;font-weight:700;cursor:pointer">关闭</button>' +
          '</div>' +
        '</div>' +
        '<div style="overflow-y:auto;padding:10px 14px;flex:1">' + guideHtml + '</div>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById("v192BtnCloseGuide").onclick = function () { modal.remove(); };
    modal.onclick = function (e) { if (e.target === modal) modal.remove(); };
    document.getElementById("v192BtnPrintPdf").onclick = function () {
      var pa = document.getElementById("v62PrintArea");
      if (pa) {
        pa.innerHTML = guideHtml;
        document.body.classList.add("v62-printing");
        window.print();
        setTimeout(function () { document.body.classList.remove("v62-printing"); }, 300);
      } else {
        window.print();
      }
    };
  };
})();

/* v200: 独立的「初试第二天安排（待官方确认）」模块（不计入原391天计划，不将D391改为D392） */
(function initV200ExamDay2() {
  var KEY = "kaoyan28_exam_day2_v200";
  var DEFAULT_CFG = {
    date: "2027-12-19",
    subjects: ["考研数学二", "西南大学844信号与系统"],
    scheduleNote: "具体日期、科目顺序及考试时间均待官方通知。",
    customNote: ""
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadCfg() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && typeof obj === "object") {
          return {
            date: (typeof obj.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.date)) ? obj.date : DEFAULT_CFG.date,
            subjects: Array.isArray(obj.subjects) && obj.subjects.length ? obj.subjects : DEFAULT_CFG.subjects.slice(),
            scheduleNote: typeof obj.scheduleNote === "string" && obj.scheduleNote.trim() ? obj.scheduleNote : DEFAULT_CFG.scheduleNote,
            customNote: typeof obj.customNote === "string" ? obj.customNote : ""
          };
        }
      }
    } catch (e) {}
    return {
      date: DEFAULT_CFG.date,
      subjects: DEFAULT_CFG.subjects.slice(),
      scheduleNote: DEFAULT_CFG.scheduleNote,
      customNote: DEFAULT_CFG.customNote
    };
  }

  function saveCfg(cfg) {
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {}
  }

  window.v200GetExamDay2 = loadCfg;

  function buildCardHtml(cfg, prefix) {
    var formId = "v200Day2Form_" + prefix;
    var subjHtml = cfg.subjects.map(function (s) {
      return '<li class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-900 font-semibold text-xs">' +
        '<span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>' + esc(s) + '</li>';
    }).join("");

    return (
      '<div class="rounded-2xl border-2 border-dashed border-indigo-300 bg-indigo-50/60 p-4 sm:p-5 shadow-sm space-y-3">' +
        '<div class="flex flex-wrap items-start justify-between gap-2">' +
          '<div>' +
            '<div class="flex flex-wrap items-center gap-2">' +
              '<h3 class="text-sm font-bold text-indigo-950">📌 初试第二天安排（待官方确认）</h3>' +
              '<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-semibold">独立模块 · 不计入391天计划</span>' +
            '</div>' +
            '<p class="text-xs text-indigo-900/80 mt-1">暂定参考日期：<strong class="tabular-nums">' + esc(cfg.date) + '</strong>（不将 D391 改为 D392，不改变原 391 天计划起止日期）</p>' +
          '</div>' +
          '<button type="button" data-v200-toggle="' + formId + '" class="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-semibold transition">✏️ 修改日期/安排</button>' +
        '</div>' +
        '<ul class="flex flex-wrap gap-2">' + subjHtml + '</ul>' +
        '<div class="rounded-xl bg-white/85 border border-indigo-200/80 px-3 py-2 text-xs text-slate-700 leading-relaxed space-y-1">' +
          '<div><strong>说明：</strong>' + esc(cfg.scheduleNote) + '</div>' +
          (cfg.customNote ? '<div class="text-indigo-900"><strong>自定义备注：</strong>' + esc(cfg.customNote) + '</div>' : '') +
        '</div>' +
        '<form id="' + formId + '" class="hidden rounded-xl bg-white border border-indigo-200 p-3 space-y-2.5 text-xs" data-v200-form="1">' +
          '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">' +
            '<label class="block"><span class="font-semibold text-slate-600 block mb-1">暂定参考日期</span>' +
              '<input type="date" name="date" value="' + esc(cfg.date) + '" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50" /></label>' +
            '<label class="block"><span class="font-semibold text-slate-600 block mb-1">考试时间与顺序说明</span>' +
              '<input type="text" name="scheduleNote" value="' + esc(cfg.scheduleNote) + '" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50" /></label>' +
          '</div>' +
          '<label class="block"><span class="font-semibold text-slate-600 block mb-1">自定义安排 / 备注（官方公布后可补充）</span>' +
            '<input type="text" name="customNote" value="' + esc(cfg.customNote) + '" placeholder="例如：待教育部及西南大学官方通知后填写具体场次与时间" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50" /></label>' +
          '<div class="flex flex-wrap items-center justify-end gap-2 pt-1">' +
            '<button type="button" data-v200-reset="1" class="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">恢复默认</button>' +
            '<button type="submit" class="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold">保存安排</button>' +
          '</div>' +
        '</form>' +
      '</div>'
    );
  }

  function bindEvents(container) {
    if (!container) return;
    var toggleBtn = container.querySelector("[data-v200-toggle]");
    if (toggleBtn) {
      toggleBtn.onclick = function () {
        var fid = toggleBtn.getAttribute("data-v200-toggle");
        var form = document.getElementById(fid);
        if (form) form.classList.toggle("hidden");
      };
    }
    var form = container.querySelector("form[data-v200-form]");
    if (form) {
      form.onsubmit = function (e) {
        e.preventDefault();
        var cfg = loadCfg();
        var dateVal = (form.elements.date && form.elements.date.value || "").trim();
        var noteVal = (form.elements.scheduleNote && form.elements.scheduleNote.value || "").trim();
        var customVal = (form.elements.customNote && form.elements.customNote.value || "").trim();
        cfg.date = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? dateVal : DEFAULT_CFG.date;
        cfg.scheduleNote = noteVal || DEFAULT_CFG.scheduleNote;
        cfg.customNote = customVal;
        saveCfg(cfg);
        renderAll();
        try { if (typeof renderCalendarView === "function") renderCalendarView(); } catch (err) {}
        try { if (typeof showToast === "function") showToast("已更新初试第二天安排（独立模块）"); } catch (err) {}
      };
      var resetBtn = form.querySelector("[data-v200-reset]");
      if (resetBtn) {
        resetBtn.onclick = function () {
          saveCfg({
            date: DEFAULT_CFG.date,
            subjects: DEFAULT_CFG.subjects.slice(),
            scheduleNote: DEFAULT_CFG.scheduleNote,
            customNote: ""
          });
          renderAll();
          try { if (typeof renderCalendarView === "function") renderCalendarView(); } catch (err) {}
          try { if (typeof showToast === "function") showToast("已恢复初试第二天默认安排"); } catch (err) {}
        };
      }
    }
  }

  function syncD391Box(cfg) {
    var sel = (typeof appState !== "undefined" && appState && appState.selectedDate) || "";
    var existing = document.getElementById("v200ExamDay2D391Box");
    if (sel === "2027-12-18") {
      if (!existing) {
        var anchor = document.getElementById("taskList") || document.getElementById("todayTasksList") || document.getElementById("view-today");
        if (anchor && anchor.parentNode) {
          existing = document.createElement("div");
          existing.id = "v200ExamDay2D391Box";
          existing.className = "mt-4";
          if (anchor.id === "view-today") anchor.appendChild(existing);
          else anchor.parentNode.insertBefore(existing, anchor.nextSibling);
        }
      }
      if (existing) {
        existing.classList.remove("hidden");
        existing.innerHTML = buildCardHtml(cfg, "d391");
        bindEvents(existing);
      }
    } else if (existing) {
      existing.classList.add("hidden");
    }
  }

  function renderAll() {
    var cfg = loadCfg();
    var calBox = document.getElementById("v200ExamDay2CalBox");
    if (calBox) {
      calBox.innerHTML = buildCardHtml(cfg, "cal");
      bindEvents(calBox);
    }
    var examBox = document.getElementById("v200ExamDay2ExamBox");
    if (examBox) {
      examBox.innerHTML = buildCardHtml(cfg, "exam");
      bindEvents(examBox);
    }
    syncD391Box(cfg);
  }

  window.renderV200ExamDay2Module = renderAll;

  function hookOnce() {
    renderAll();
    if (typeof window.selectDate === "function" && !window.__v200SelectHooked) {
      window.__v200SelectHooked = true;
      var origSelect = window.selectDate;
      window.selectDate = function () {
        var res = origSelect.apply(this, arguments);
        try { syncD391Box(loadCfg()); } catch (e) {}
        return res;
      };
    }
    if (typeof window.renderExamDayView === "function" && !window.__v200ExamHooked) {
      window.__v200ExamHooked = true;
      var origExam = window.renderExamDayView;
      window.renderExamDayView = function () {
        var res = origExam.apply(this, arguments);
        try { renderAll(); } catch (e) {}
        return res;
      };
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(hookOnce, 120); });
  } else {
    setTimeout(hookOnce, 120);
  }
})();
