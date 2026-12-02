/* 28考研打卡 · v208 等价重构模块: src/core/state-core.js (原 index.html L2623-L3900) */
    // ==================== 390-DAY SCHEDULE DATA 已拆分至 schedule-data.js（v65）====================
    var SIGNAL_PDF_PAGES = window.SIGNAL_PDF_PAGES || {};
    let _signalPagesPromise = null;
    function ensureSignalPagesLoaded(onReady) {
      if (window.SIGNAL_PDF_PAGES && Object.keys(window.SIGNAL_PDF_PAGES).length > 0) {
        SIGNAL_PDF_PAGES = window.SIGNAL_PDF_PAGES;
        if (typeof onReady === "function") onReady();
        return Promise.resolve(SIGNAL_PDF_PAGES);
      }
      if (!_signalPagesPromise) {
        _signalPagesPromise = new Promise((resolve) => {
          const sc = document.createElement("script");
          sc.src = "./signal-pages.js";
          sc.async = true;
          sc.onload = () => {
            SIGNAL_PDF_PAGES = window.SIGNAL_PDF_PAGES || {};
            resolve(SIGNAL_PDF_PAGES);
          };
          sc.onerror = () => resolve(SIGNAL_PDF_PAGES);
          document.head.appendChild(sc);
        });
      }
      return _signalPagesPromise.then((res) => {
        if (typeof onReady === "function") onReady();
        return res;
      });
    }
    let plotterInitialized = false;
    const SCHEDULE_MAP = Object.create(null);
    SCHEDULE_DATA.forEach(day => {
      SCHEDULE_MAP[day.date] = day;
      const plan = DailyWords.calendar(day.date);
      if (!plan) return;
      const dailyRange = "词汇单元 " + (plan.start + 1) + "–" + (plan.start + 4);
      for (const task of day.tasks) {
        if (task.id !== "english" || task.is_exam) continue;
        for (const field of ["title", "detail"]) {
          if (typeof task[field] === "string") task[field] = task[field]
            .replace(/5500核心词(?:List\s*\d+)?|5500词一轮|背诵50核心词/g, dailyRange);
        }
      }
    });

    const EXAM_DAY_DATE = "2027-12-18";
    const FIRST_DATE = SCHEDULE_DATA[0].date;
    const LAST_DATE = SCHEDULE_DATA[SCHEDULE_DATA.length - 1].date;
    const STORAGE_KEY = "kaoyan28_tracker_v1";
    const SYNC_CFG_KEY = "kaoyan28_sync_cfg_v1";

    // ==================== STATE & SAFE LOCALSTORAGE ====================
    function loadSyncConfig() {
      try {
        const raw = localStorage.getItem(SYNC_CFG_KEY);
        if (raw) {
          const c = JSON.parse(raw);
          return {
            token: c.token || "",
            gistId: c.gistId || "",
            autoSync: Boolean(c.autoSync),
            lastSyncedAt: c.lastSyncedAt || ""
          };
        }
      } catch (e) {}
      return { token: "", gistId: "", autoSync: false, lastSyncedAt: "" };
    }

    const DEFAULT_SCORE_TARGETS = { math: 125, signal: 130, english: 75, politics: 75 };
    const DEFAULT_EXAM_DAY_PREP = { checked: {}, customItems: [], venue: "", seat: "", hotel: "", route: "" };

    function formatStorageErrorReason(err) {
      if (!err) return "浏览器阻止了本地写入";
      const name = err.name || "";
      if (name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED") {
        return "浏览器本地存储空间已满（QuotaExceededError）";
      }
      if (name === "SecurityError") {
        return "浏览器隐私/无痕模式或安全策略限制了本地存储";
      }
      return err.message || name || "未知存储错误";
    }

    function reportStorageError(err, contextLabel = "本地数据") {
      const reason = formatStorageErrorReason(err);
      const banner = document.getElementById("storageErrorBanner");
      const textEl = document.getElementById("storageErrorText");
      if (textEl) {
        textEl.textContent = `【${contextLabel}保存失败】${reason}。当前修改未写入本机，刷新可能丢失，请立即导出完整备份！`;
      }
      if (banner) banner.classList.remove("hidden");
      try {
        if (typeof showToast === "function") showToast(`⚠️ 保存失败：${reason}`);
      } catch (_) {}
    }

    function clearStorageErrorBanner() {
      const banner = document.getElementById("storageErrorBanner");
      if (banner) banner.classList.add("hidden");
    }

    function safeLocalStorageSet(key, val, contextLabel = "本地数据") {
      try {
        localStorage.setItem(key, val);
        clearStorageErrorBanner();
        return true;
      } catch (err) {
        reportStorageError(err, contextLabel);
        return false;
      }
    }

    function saveSyncConfig() {
      safeLocalStorageSet(SYNC_CFG_KEY, JSON.stringify(syncConfig), "云同步配置");
    }

    const syncConfig = loadSyncConfig();
    let autoSyncDebounce = null;

    function normalizeScoreTargets(raw) {
      const src = raw && typeof raw === "object" ? raw : {};
      return {
        math: Number.isFinite(Number(src.math)) && src.math !== "" ? Number(src.math) : DEFAULT_SCORE_TARGETS.math,
        signal: Number.isFinite(Number(src.signal)) && src.signal !== "" ? Number(src.signal) : DEFAULT_SCORE_TARGETS.signal,
        english: Number.isFinite(Number(src.english)) && src.english !== "" ? Number(src.english) : DEFAULT_SCORE_TARGETS.english,
        politics: Number.isFinite(Number(src.politics)) && src.politics !== "" ? Number(src.politics) : DEFAULT_SCORE_TARGETS.politics
      };
    }

    function normalizeExamDayPrep(raw) {
      const src = raw && typeof raw === "object" ? raw : {};
      return {
        checked: src.checked && typeof src.checked === "object" ? src.checked : {},
        customItems: Array.isArray(src.customItems) ? src.customItems : [],
        venue: typeof src.venue === "string" ? src.venue : "",
        seat: typeof src.seat === "string" ? src.seat : "",
        hotel: typeof src.hotel === "string" ? src.hotel : "",
        route: typeof src.route === "string" ? src.route : ""
      };
    }

    // This list also defines which appState fields are written to the local study record.
    const savedStateFields = {
      updatedAt: value => value || "",
      checkins: value => value || {},
      exams: value => value || {},
      reviews: value => value || {},
      mistakes: savedList,
      masteryMatrix: value => value && typeof value === "object" ? value : null,
      scoreTargets: normalizeScoreTargets,
      examDayPrep: normalizeExamDayPrep,
      customTasks: savedMap,
      planMoves: savedMap,
      dismissedConflicts: savedMap,
      skippedTasks: savedMap,
      shiftLogs: savedList,
      restDays: savedMap,
      makeupPool: savedList,
      signupChecks: savedMap,
      quickNotes: savedMap
    };
    const savedStateKeys = Object.keys(savedStateFields);

    function savedList(value) {
      return Array.isArray(value) ? value : [];
    }

    function savedMap(value) {
      return value && typeof value === "object" ? value : {};
    }

    function loadSavedState() {
      let record;
      try {
        record = JSON.parse(localStorage.getItem(STORAGE_KEY));
      } catch (_) {
        // Missing, unreadable and invalid records all use the per-field defaults below.
      }
      const state = {};
      for (const key of savedStateKeys) state[key] = savedStateFields[key](record?.[key]);
      return state;
    }

    function saveState(skipAutoPush = false) {
      appState.updatedAt = new Date().toISOString();
      const record = {};
      for (const key of savedStateKeys) record[key] = appState[key];
      // Keep the original write defaults for fields that can be absent during restore.
      record.dismissedConflicts ||= {};
      record.skippedTasks ||= {};
      record.shiftLogs = savedList(record.shiftLogs);
      record.restDays ||= {};
      record.makeupPool ||= [];
      record.signupChecks ||= {};
      const serialized = JSON.stringify(record);
      safeLocalStorageSet(STORAGE_KEY, serialized, "打卡与学习记录");
      if (!skipAutoPush && syncConfig.autoSync && syncConfig.token && syncConfig.gistId) {
        scheduleAutoPush();
      }
    }

    function getRealTodayIso() {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }

    function getInitialDate() {
      const real = getRealTodayIso();
      if (SCHEDULE_MAP[real]) return real;
      if (real < FIRST_DATE) return FIRST_DATE;
      return LAST_DATE;
    }

    const saved = loadSavedState();
    const appState = {
      selectedDate: getInitialDate(),
      activeTab: "today",
      activeReviewSubject: "考研数学",
      calYear: Number(getInitialDate().slice(0, 4)),
      calMonth: Number(getInitialDate().slice(5, 7)), // 1-12
      examFilter: "math",
      updatedAt: saved.updatedAt,
      checkins: saved.checkins,
      exams: saved.exams,
      reviews: saved.reviews,
      mistakes: saved.mistakes,
      masteryMatrix: saved.masteryMatrix,
      scoreTargets: saved.scoreTargets,
      examDayPrep: saved.examDayPrep,
      customTasks: saved.customTasks || {},
      planMoves: saved.planMoves,
      dismissedConflicts: saved.dismissedConflicts || {},
      skippedTasks: saved.skippedTasks || {},
      shiftLogs: Array.isArray(saved.shiftLogs) ? saved.shiftLogs : [],
      restDays: saved.restDays || {},
      makeupPool: saved.makeupPool || [],
      signupChecks: saved.signupChecks || {},
      quickNotes: saved.quickNotes || {},
      missedFilter: "pending",
      missedExpanded: false,
      missedPanelOpen: true,
      scoreChartFilter: "all",
      subjectTimeRange: "this_week",
      timer: {
        totalSec: 180 * 60,
        remainingSec: 180 * 60,
        running: false,
        intervalId: null,
        presetSlot: "数学 08:00-11:00",
        modeLabel: "3小时标准考卷"
      }
    };

    let examChartInstance = null;
    let weeklyHoursChartInstance = null;
    let activeSearchScope = "all";
    let activeKbSubject = "all";
    const activeKbItemBySub = {};

    const EXAM_CHECKLIST_ITEMS = [
      "【信号·文字前缀】每步写清「系统的零输入响应为…」「零状态响应为…」「全响应为…」，不裸写式子",
      "【信号·符号下标】y_zi(t)、y_zs(t)、y_f(t)、h(t)、g(t) 全题前后统一，不混用不漏下标",
      "【信号·三大扣分点】0- 到 0+ 跳变、单双边拉氏/z 变换收敛域（ROC）、劳斯/朱里稳定性判据写全",
      "【信号·收尾格式】每道解答题最后独立写出明确结论句「故……」，稳拿满分步骤分",
      "【数学·计算与条件】不定积分勿忘 +C、换元勿忘换上下限、中值定理写连续可导、线代讨论不漏临界值",
      "【心态纪律】卡壳超过 5 分钟果断跳过，把所有基础与中档题稳稳算对"
    ];

    const KB_FILES_KEY = "kb_formula_files";
    const KB_AUTO_KEYWORDS = {
      m0a: ["三角函数", "sin", "cos", "tan", "cot", "sec", "csc", "定义域", "值域"],
      m0b: ["反三角", "arcsin", "arccos", "arctan", "arccot", "定义域", "值域"],
      m0c: ["指数函数", "对数函数", "幂函数", "基本初等函数", "ln", "e^x", "定义域", "值域"],
      m1: ["等价无穷小", "无穷小", "极限", "洛必达", "未定式"],
      m2: ["麦克劳林", "泰勒", "展开式", "taylor", "maclaurin"],
      m3: ["中值定理", "罗尔", "拉格朗日", "柯西", "辅助函数"],
      m4: ["不定积分", "定积分", "点火", "华里士", "分部积分", "反常积分"],
      m5: ["弧长", "侧面积", "旋转体", "曲率", "形心", "质心", "物理应用", "微元法"],
      m6: ["微分方程", "特征根", "常系数", "齐次", "非齐次", "可降阶"],
      m7: ["多元", "偏导", "全微分", "隐函数", "极值", "最值", "拉格朗日乘数"],
      m8: ["二重积分", "极坐标", "换序", "轮换对称", "雅可比"],
      m9: ["行列式", "伴随矩阵", "矩阵", "秩", "初等变换", "分块"],
      m10: ["特征值", "特征向量", "相似", "对角化", "实对称", "二次型", "正定", "合同"],
      s1: ["三角公式", "积化和差", "和差化积", "复数", "共轭", "等比数列", "等比级数", "能量", "功率"],
      s2: ["冲激", "奇异信号", "阶跃", "尺度变换", "筛选", "冲激偶", "单位冲激序列", "δ("],
      s3: ["卷积", "卷积和", "矩形卷积", "梯形", "微积分特性", "对位乘加"],
      s4: ["微分方程", "差分方程", "齐次解", "特解", "冲激匹配", "0-", "0+", "全响应", "零输入", "零状态", "瞬态", "稳态"],
      s5: ["傅里叶级数", "fs", "三角形式", "指数形式", "奇谐", "偶谐", "对称性", "帕塞瓦尔"],
      s6: ["傅里叶变换", "ft", "门函数", "抽样函数", "sa(", "频域卷积", "奇偶虚实", "钟形脉冲", "周期信号"],
      s7: ["通信系统", "无失真", "希尔伯特", "抽样定理", "奈奎斯特", "矩形脉冲抽样", "频域抽样", "带通抽样"],
      s8: ["拉氏", "拉普拉斯", "初值定理", "终值定理", "s域", "rlc", "电路", "收敛域", "耦合电感", "去耦", "理想变压器", "运放"],
      s9: ["z变换", "逆z", "收敛域", "移位", "s平面", "z平面", "映射", "有正不含零"],
      s10: ["特征函数", "正弦稳态", "梅森", "流图", "劳斯", "朱里", "稳定性", "全通", "最小相移"],
      s11: ["状态变量", "状态方程", "状态转移", "预解矩阵", "可控", "可观", "坐标变换"],
      s12: ["相关函数", "自相关", "互相关", "能量谱", "功率谱", "维纳", "匹配滤波器"],
      s13: ["dfs", "dtft", "离散处理", "c/d", "d/c", "离散采样", "抽取", "内插", "增采样"],
      s14: ["fir", "iir", "线性相位", "波特图", "戴维宁", "回路电流", "叠加定理"],
      e1: ["长难句", "从句", "非谓语", "倒装", "定语", "状语", "主干"],
      e1a: ["精准定位", "三大法宝", "S形", "选项求同", "限定词", "隐性推断", "放大差异", "只找不读", "回答所问"],
      e1b: ["选项比错", "无我", "隐含假设", "取反代入", "出错概率最小", "选项求异", "评估选项", "整体句意", "同一律", "奥卡姆剃刀"],
      e2: ["精准定位", "定位明显", "定位不明显", "定位不到", "反向定位", "取反", "逆否命题", "防并列", "内容做题法", "只控能控"],
      e3: ["固有缺陷", "读九项", "读五项", "相似选项", "相反选项", "虚空泛词", "具体定词", "大道理", "全集", "排中律"],
      e4: ["主旨思维", "九大渠道", "部分主旨", "题干逻辑", "选项共性", "末段", "段落主旨", "时间对比", "抛砖引玉"],
      e5: ["例子题", "开篇例", "段中例", "整段例", "观点句", "论据", "论点", "特殊细节题"],
      e6: ["推断题", "infer", "imply", "隐性推断", "隐含假设", "推细节", "推段落", "推全文", "上下夹逼", "may"],
      e7: ["态度题", "强观点", "六大手段", "工具人", "永不选词", "因果论证", "对比论证", "反问", "设问", "态度变异"],
      e8: ["词汇题", "句子题", "主旨题", "看词看尾巴", "占位读法", "逆向思考", "句内逻辑", "句间逻辑"],
      e9: ["辩证思维", "四步流程", "四遍刷题", "过程复盘", "费曼", "奥卡姆剃刀", "同一律", "无招胜有招"],
      e10: ["小作文", "书信", "告示", "邀请", "建议", "道歉", "感谢"],
      e11: ["大作文", "图画", "图表", "模板", "积木", "议论文", "保命卡"],
      p1: ["肖八", "肖四", "选择题", "马原", "毛中特", "史纲", "思修", "政治"]
    };
    const FORMULA_KB = [
      {
        id: "m0a", subject: "考研数学", category: "高数·基本函数", title: "三角函数定义域、值域与周期",
        items: [
          "y = sin x：定义域 ℝ，值域 [−1, 1]，奇函数，周期 2π",
          "y = cos x：定义域 ℝ，值域 [−1, 1]，偶函数，周期 2π",
          "y = tan x：定义域 {x | x ≠ π/2 + kπ}，值域 ℝ，奇函数，周期 π",
          "y = cot x：定义域 {x | x ≠ kπ}，值域 ℝ，奇函数，周期 π",
          "y = sec x = 1/cos x：定义域 {x | x ≠ π/2 + kπ}，值域 (−∞, −1] ∪ [1, +∞)",
          "y = csc x = 1/sin x：定义域 {x | x ≠ kπ}，值域 (−∞, −1] ∪ [1, +∞)"
        ],
        tip: "求极限和积分时牢记 sec<sup>2</sup>x = 1 + tan<sup>2</sup>x、csc<sup>2</sup>x = 1 + cot<sup>2</sup>x 及 sin/cos 的有界性。"
      },
      {
        id: "m0b", subject: "考研数学", category: "高数·基本函数", title: "反三角函数定义域、值域与恒等式",
        items: [
          "y = arcsin x：定义域 [−1, 1]，值域 [−π/2, π/2]，奇函数，单调递增",
          "y = arccos x：定义域 [−1, 1]，值域 [0, π]，非奇非偶，单调递减",
          "y = arctan x：定义域 ℝ，值域 (−π/2, π/2)，奇函数，单调递增",
          "y = arccot x：定义域 ℝ，值域 (0, π)，非奇非偶，单调递减",
          "恒等式①：arcsin x + arccos x = π/2（|x| ≤ 1）",
          "恒等式②：arctan x + arccot x = π/2（x ∈ ℝ）",
          "左右极限：lim<sub>x→+∞</sub> arctan x = π/2；lim<sub>x→−∞</sub> arctan x = −π/2"
        ],
        tip: "求 x → ∞ 极限遇 arctan x、e<sup>x</sup>、e<sup>1/x</sup> 时，必须分 +∞ 和 −∞ 讨论左右极限！"
      },
      {
        id: "m0c", subject: "考研数学", category: "高数·基本函数", title: "指数、对数与幂函数定义域与值域",
        items: [
          "指数函数 y = a<sup>x</sup>（a>0, a≠1）：定义域 ℝ，值域 (0, +∞)，恒过 (0, 1)",
          "自然指数 y = e<sup>x</sup>：定义域 ℝ，值域 (0, +∞)，单调递增，x→−∞ 时趋于 0",
          "对数函数 y = log<sub>a</sub>x（a>0, a≠1）：定义域 (0, +∞)，值域 ℝ，恒过 (1, 0)",
          "自然对数 y = ln x：定义域 (0, +∞)，值域 ℝ，与 e<sup>x</sup> 关于 y = x 对称",
          "常见幂函数①：y = √x 定义域 [0, +∞)，值域 [0, +∞)",
          "常见幂函数②：y = 1/x 定义域 {x | x ≠ 0}，值域 {y | y ≠ 0}，奇函数"
        ],
        tip: "复合函数求定义域优先查三处：分母不为 0、偶次根号内 ≥ 0、对数真数严格 > 0。"
      },
      {
        id: "m1", subject: "考研数学", category: "高数·极限", title: "常见等价无穷小 (x → 0)",
        items: [
          "sin x ~ x",
          "tan x ~ x",
          "arcsin x ~ x",
          "arctan x ~ x",
          "ln(1 + x) ~ x",
          "e<sup>x</sup> − 1 ~ x",
          "a<sup>x</sup> − 1 ~ x ln a",
          "1 − cos x ~ (1/2)x<sup>2</sup>",
          "(1 + x)<sup>α</sup> − 1 ~ αx",
          "x − sin x ~ (1/6)x<sup>3</sup>",
          "tan x − x ~ (1/3)x<sup>3</sup>",
          "x − ln(1 + x) ~ (1/2)x<sup>2</sup>"
        ],
        tip: "乘除可直接替换；加减替换需核对分子分母最低阶不抵消，否则改用泰勒展开。"
      },
      {
        id: "m2", subject: "考研数学", category: "高数·泰勒", title: "5大常用麦克劳林展开式",
        items: [
          "e<sup>x</sup> = 1 + x + x<sup>2</sup>/2! + x<sup>3</sup>/3! + o(x<sup>3</sup>)",
          "sin x = x − x<sup>3</sup>/3! + o(x<sup>3</sup>)",
          "cos x = 1 − x<sup>2</sup>/2! + x<sup>4</sup>/4! + o(x<sup>4</sup>)",
          "ln(1 + x) = x − x<sup>2</sup>/2 + x<sup>3</sup>/3 + o(x<sup>3</sup>)",
          "(1 + x)<sup>α</sup> = 1 + αx + α(α−1)x<sup>2</sup>/2! + o(x<sup>2</sup>)",
          "1/(1 − x) = 1 + x + x<sup>2</sup> + x<sup>3</sup> + o(x<sup>3</sup>)"
        ],
        tip: "求极限按「上下同阶」原则展开；证明题用带拉格朗日余项的泰勒公式。"
      },
      {
        id: "m3", subject: "考研数学", category: "高数·中值定理", title: "四大微分中值定理条件与结论",
        items: [
          "费马引理：x<sub>0</sub> 处可导且取极值 ⇒ f′(x<sub>0</sub>) = 0",
          "罗尔定理：[a,b] 连续、(a,b) 可导且 f(a)=f(b) ⇒ ∃ξ∈(a,b)，f′(ξ) = 0",
          "拉格朗日中值定理：f(b) − f(a) = f′(ξ)(b − a)",
          "柯西中值定理：[f(b) − f(a)] / [g(b) − g(a)] = f′(ξ) / g′(ξ)",
          "泰勒中值定理：f(x) = ∑f<sup>(k)</sup>(x<sub>0</sub>)(x−x<sub>0</sub>)<sup>k</sup>/k! + f<sup>(n+1)</sup>(ξ)(x−x<sub>0</sub>)<sup>n+1</sup>/(n+1)!"
        ],
        tip: "证明题第一步必须写出「函数在闭区间连续、开区间可导」；构造辅助函数优先用原函数法/微分方程法。"
      },
      {
        id: "m4", subject: "考研数学", category: "高数·积分", title: "不定积分与点火公式（华里士）",
        items: [
          "分部积分公式：∫ u dv = uv − ∫ v du（选 u 顺序：反、对、幂、三、指）",
          "点火公式（n 为偶数）：∫<sub>0</sub><sup>π/2</sup> sin<sup>n</sup>x dx = [(n−1)!! / n!!] · (π/2)",
          "点火公式（n 为奇数）：∫<sub>0</sub><sup>π/2</sup> sin<sup>n</sup>x dx = (n−1)!! / n!!",
          "区间再现公式：∫<sub>a</sub><sup>b</sup> f(x) dx = ∫<sub>a</sub><sup>b</sup> f(a + b − x) dx",
          "变限积分求导：[∫<sub>φ(x)</sub><sup>ψ(x)</sup> f(t) dt]′ = f[ψ(x)]ψ′(x) − f[φ(x)]φ′(x)"
        ],
        tip: "不定积分结果一定别漏 +C！定积分换元必须同步换上下限。"
      },
      {
        id: "m5", subject: "考研数学", category: "高数·数二应用", title: "数二高频几何与物理应用公式",
        items: [
          "直角坐标弧长：s = ∫<sub>a</sub><sup>b</sup> √(1 + y′<sup>2</sup>) dx",
          "参数方程弧长：s = ∫<sub>α</sub><sup>β</sup> √(x′<sup>2</sup> + y′<sup>2</sup>) dt",
          "绕 x 轴旋转体体积：V<sub>x</sub> = π ∫<sub>a</sub><sup>b</sup> y<sup>2</sup> dx",
          "绕 y 轴旋转体体积（柱壳法）：V<sub>y</sub> = 2π ∫<sub>a</sub><sup>b</sup> x|y| dx",
          "绕 x 轴旋转体侧面积：S = 2π ∫<sub>a</sub><sup>b</sup> |y|√(1 + y′<sup>2</sup>) dx",
          "曲率公式：K = |y″| / (1 + y′<sup>2</sup>)<sup>3/2</sup>（曲率半径 R = 1/K）",
          "平面图形形心：x̄ = (∬<sub>D</sub> x dσ) / A，ȳ = (∬<sub>D</sub> y dσ) / A"
        ],
        tip: "数二专属高频考点：水压力、变力做功、万有引力、质心形心，务必画微元草图定上下限。"
      },
      {
        id: "m6", subject: "考研数学", category: "高数·微分方程", title: "一阶线性与二阶常系数微分方程",
        items: [
          "一阶线性 y′ + P(x)y = Q(x)：y = e<sup>−∫Pdx</sup> [∫ Q·e<sup>∫Pdx</sup> dx + C]",
          "二阶常系数齐次（两不等实根 r<sub>1</sub>,r<sub>2</sub>）：y = C<sub>1</sub>e<sup>r<sub>1</sub>x</sup> + C<sub>2</sub>e<sup>r<sub>2</sub>x</sup>",
          "二阶常系数齐次（二重实根 r）：y = (C<sub>1</sub> + C<sub>2</sub>x)e<sup>rx</sup>",
          "二阶常系数齐次（共轭复根 α ± iβ）：y = e<sup>αx</sup>(C<sub>1</sub>cos βx + C<sub>2</sub>sin βx)",
          "非齐次特解设法：y* = x<sup>k</sup>·Q<sub>m</sub>(x)e<sup>λx</sup>（k 为 λ 作为特征根的重数）"
        ],
        tip: "解完微分方程务必核对通解任意常数个数与初始条件代入。"
      },
      {
        id: "m7", subject: "考研数学", category: "高数·多元微分", title: "多元函数可微性与无约束极值判别",
        items: [
          "全微分公式：dz = f<sub>x</sub>dx + f<sub>y</sub>dy",
          "可微判定：lim<sub>ρ→0</sub> [Δz − (AΔx + BΔy)] / √(Δx<sup>2</sup> + Δy<sup>2</sup>) = 0",
          "二阶偏导记号：A = f<sub>xx</sub>，B = f<sub>xy</sub>，C = f<sub>yy</sub>",
          "极值充分条件：AC − B<sup>2</sup> > 0 时取极值（A > 0 极小，A < 0 极大）",
          "非极值判定：AC − B<sup>2</sup> < 0 时不是极值（鞍点）；AC − B<sup>2</sup> = 0 需另判"
        ],
        tip: "偏导存在推不出连续；偏导连续 ⇒ 可微 ⇒ 连续且偏导存在。"
      },
      {
        id: "m8", subject: "考研数学", category: "高数·二重积分", title: "二重积分极坐标与轮换对称",
        items: [
          "直角坐标转极坐标：∬<sub>D</sub> f(x,y) dxdy = ∬ f(r cosθ, r sinθ)·r dr dθ",
          "关于 y 轴对称（x 偶/奇）：偶函数取 2 倍半域，奇函数积分为 0",
          "关于 x 轴对称（y 偶/奇）：偶函数取 2 倍半域，奇函数积分为 0",
          "轮换对称性：若 D 关于 y = x 对称，则 ∬<sub>D</sub> f(x,y) dσ = ∬<sub>D</sub> f(y,x) dσ"
        ],
        tip: "别漏雅可比因子 r！先看区域对称性与被积函数奇偶性，再选直角换序或极坐标。"
      },
      {
        id: "m9", subject: "考研数学", category: "线代·矩阵与秩", title: "伴随矩阵与核心秩不等式",
        items: [
          "伴随核心等式：AA* = A*A = |A|E",
          "伴随行列式与逆：|A*| = |A|<sup>n−1</sup>，(A*)<sup>−1</sup> = A / |A|",
          "伴随矩阵的秩：r(A)=n ⇒ r(A*)=n；r(A)=n−1 ⇒ r(A*)=1；r(A)<n−1 ⇒ r(A*)=0",
          "加法秩不等式：r(A + B) ≤ r(A) + r(B)",
          "乘法秩不等式：r(AB) ≤ min(r(A), r(B))",
          "AB = 0 推论：r(A) + r(B) ≤ n（n 为 A 的列数 / B 的行数）"
        ],
        tip: "矩阵乘法不满足交换律与消去律；含参讨论时严防漏掉 |A| = 0 的临界值。"
      },
      {
        id: "m10", subject: "考研数学", category: "线代·特征与二次型", title: "相似对角化、实对称与正定二次型",
        items: [
          "特征值迹与行列式：tr(A) = ∑λ<sub>i</sub>，|A| = ∏λ<sub>i</sub>",
          "实对称阵性质：不同特征值对应的特征向量必正交，且必可正交对角化",
          "等价、相似、合同：等价（秩同）；相似（λ/迹/行列式/秩同）；合同（正负惯性指数同）",
          "正定二次型充要①：A 的各阶顺序主子式全部 > 0",
          "正定二次型充要②：A 的全部特征值 λ<sub>i</sub> > 0",
          "正定二次型充要③：正惯性指数 p = n ⇔ A 与单位阵 E 合同"
        ],
        tip: "实对称矩阵只要相似就必合同，但一般矩阵相似与合同无必然推出关系。"
      },
      {
        id: "s1", subject: "西大844信号", category: "信号·基础工具", title: "三角、复数、等比级数与能量功率",
        items: [
          "辅助角公式：A cos(ω<sub>0</sub>t) + B sin(ω<sub>0</sub>t) = √(A<sup>2</sup>+B<sup>2</sup>) cos(ω<sub>0</sub>t − arctan(B/A))（A > 0）",
          "复数表示与共轭：z = a + jb = |z|e<sup>jθ</sup>；zz* = |z|<sup>2</sup>；Re[z] = (z+z*)/2，Im[z] = (z−z*)/(2j)",
          "等比求和（有限/无限）：S<sub>n</sub> = a<sub>1</sub>(1−r<sup>n</sup>)/(1−r)；|r|<1 时 S = a<sub>1</sub>/(1−r)（0 到 n 共 n+1 项）",
          "能量与功率：连续 E = ∫|f(t)|<sup>2</sup>dt，P = lim (1/T)∫|f(t)|<sup>2</sup>dt；离散 E = ∑|f(n)|<sup>2</sup>，P = lim [1/(2N+1)]∑|f(n)|<sup>2</sup>"
        ],
        pdfPages: [
          { key: "main_1", label: "主表P1·三角/复数" },
          { key: "main_2", label: "主表P2·复数/等比" },
          { key: "main_3", label: "主表P3·能量功率" }
        ],
        tip: "等比数列从 n=0 加到 N 共有 N+1 项；求复数分式相位时注意象限（a<0 需 ±π）。"
      },
      {
        id: "s2", subject: "西大844信号", category: "信号·Ch.1 奇异信号", title: "冲激函数、冲激偶与单位冲激序列",
        items: [
          "筛选与采样：f(t)δ(t−t<sub>0</sub>) = f(t<sub>0</sub>)δ(t−t<sub>0</sub>)；∫f(t)δ(t−t<sub>0</sub>)dt = f(t<sub>0</sub>)",
          "尺度与复合：δ(at+b) = (1/|a|)δ(t+b/a)；δ[f(t)] = ∑[1/|f′(t<sub>i</sub>)|]δ(t−t<sub>i</sub>)",
          "冲激偶性质：f(t)δ′(t−t<sub>0</sub>) = f(t<sub>0</sub>)δ′(t−t<sub>0</sub>) − f′(t<sub>0</sub>)δ(t−t<sub>0</sub>)；∫f(t)δ<sup>(n)</sup>(t)dt = (−1)<sup>n</sup>f<sup>(n)</sup>(0)",
          "冲激偶尺度：δ<sup>(n)</sup>(at+b) = [1/(|a|a<sup>n</sup>)]δ<sup>(n)</sup>(t+b/a)",
          "离散冲激序列：δ(an) = δ(n)（a≠0）；δ(n) = u(n) − u(n−1)"
        ],
        pdfPages: [
          { key: "main_3", label: "主表P3·冲激/冲激偶" },
          { key: "main_4", label: "主表P4·高阶/离散冲激" }
        ],
        tip: "δ(t) 在 0− 和 0+ 处均为 0；离散冲激 δ(an)=δ(n) 没有 1/|a| 系数！"
      },
      {
        id: "s3", subject: "西大844信号", category: "信号·Ch.2 卷积", title: "卷积定义、性质与常见卷积（含矩形图解）",
        items: [
          "时移与微积分：f<sub>1</sub>(t−t<sub>0</sub>)*f<sub>2</sub>(t−t<sub>1</sub>) = f(t−t<sub>0</sub>−t<sub>1</sub>)；[f<sub>1</sub>*f<sub>2</sub>]′ = f<sub>1</sub>′*f<sub>2</sub> = f<sub>1</sub>*f<sub>2</sub>′",
          "连续尺度变换：f<sub>1</sub>(at)*f<sub>2</sub>(at) = (1/|a|)f(at)（离散卷积和无一般尺度性质）",
          "与奇异信号卷积：f(t)*δ<sup>(k)</sup>(t) = f<sup>(k)</sup>(t)；f(t)*u(t) = ∫<sub>−∞</sub><sup>t</sup> f(λ)dλ",
          "两矩形卷积：等宽得等腰三角形，不等宽得等腰梯形（高 = 短底×h<sub>1</sub>×h<sub>2</sub>，端点两两相加）",
          "常用卷积：u(t)*u(t) = tu(t)；u(n)*u(n) = (n+1)u(n)；a<sup>n</sup>u(n)*a<sup>n</sup>u(n) = (n+1)a<sup>n</sup>u(n)"
        ],
        pdfPages: [
          { key: "main_4", label: "主表P4·卷积定义" },
          { key: "main_5", label: "主表P5·卷积性质" },
          { key: "main_6", label: "主表P6·常见卷积图解" }
        ],
        tip: "用微积分性质时核对被求导函数在 t=−∞ 为零，或被积函数净面积为零。"
      },
      {
        id: "s4", subject: "西大844信号", category: "信号·Ch.2/5 时域求解", title: "微分/差分方程、冲激匹配法与响应关系",
        items: [
          "冲激匹配法：右端含 δ<sup>(k)</sup>(t) 时设最高阶导数写到 Δu(t)，逐次积分回代求 0− 到 0+ 跳变",
          "冲激与阶跃响应：h(t) = dg(t)/dt，H(s) = sG(s)；h(n) = g(n)−g(n−1)，H(z) = G(z)(1−z<sup>−1</sup>)",
          "初始状态关系：y<sub>zs</sub><sup>(i)</sup>(0−)=0，y<sup>(i)</sup>(0−)=y<sub>zi</sub><sup>(i)</sup>(0−)=y<sub>zi</sub><sup>(i)</sup>(0+)=y<sup>(i)</sup>(0+)−y<sub>zs</sub><sup>(i)</sup>(0+)",
          "响应关系网：全响应 = 零输入 + 零状态 = 自由响应 + 强迫响应 = 瞬态响应 + 稳态响应"
        ],
        pdfPages: [
          { key: "main_7", label: "主表P7·微分方程/冲激匹配" },
          { key: "main_8", label: "主表P8·差分方程/响应关系" },
          { key: "main_9", label: "主表P9·h与g/初始状态" }
        ],
        tip: "西大阅卷铁律：必须写清「系统的零输入响应为…」「零状态响应为…」「全响应为…」，绝不裸写式子。"
      },
      {
        id: "s5", subject: "西大844信号", category: "信号·Ch.3 傅里叶级数", title: "傅里叶级数、对称性与性质全表",
        items: [
          "指数形式：F<sub>n</sub> = (1/T<sub>1</sub>)∫<sub>T<sub>1</sub></sub> f(t)e<sup>−jnω<sub>1</sub>t</sup>dt = (1/T<sub>1</sub>)F<sub>0</sub>(nω<sub>1</sub>)",
          "三角与指数互化：F<sub>0</sub>=a<sub>0</sub>=c<sub>0</sub>，F<sub>n</sub>=(a<sub>n</sub>−jb<sub>n</sub>)/2=(c<sub>n</sub>/2)e<sup>jφ<sub>n</sub></sup>，|F<sub>n</sub>|=|F<sub>−n</sub>|=c<sub>n</sub>/2",
          "周期矩形脉冲：F<sub>n</sub> = (Eτ/T<sub>1</sub>)Sa(nω<sub>1</sub>τ/2)；周期冲激串 ∑δ(t−nT<sub>1</sub>) = (1/T<sub>1</sub>)∑e<sup>jnω<sub>1</sub>t</sup>",
          "对称性规律：奇谐 f(t)=−f(t±T<sub>1</sub>/2) 仅含奇次谐波；偶谐 f(t)=f(t±T<sub>1</sub>/2) 仅含偶次谐波",
          "帕塞瓦尔定理：(1/T)∫<sub>T</sub>|f(t)|<sup>2</sup>dt = ∑|F<sub>n</sub>|<sup>2</sup> = a<sub>0</sub><sup>2</sup> + (1/2)∑(a<sub>n</sub><sup>2</sup>+b<sub>n</sub><sup>2</sup>)"
        ],
        pdfPages: [
          { key: "main_9", label: "主表P9·三角FS" },
          { key: "main_10", label: "主表P10·指数FS/对称性" },
          { key: "main_11", label: "主表P11·FS帕塞瓦尔" },
          { key: "supp_1", label: "补充P1·FS性质全表" }
        ],
        tip: "判断谐波分量前，若信号含直流分量，必须先剥离直流分量再看奇偶/奇谐对称性！"
      },
      {
        id: "s6", subject: "西大844信号", category: "信号·Ch.3 傅里叶变换", title: "常用傅里叶变换对、13条性质与帕塞瓦尔",
        items: [
          "核心变换对：δ(t)↔1；1↔2πδ(ω)；u(t)↔πδ(ω)+1/(jω)；sgn(t)↔2/(jω)；e<sup>−at</sup>u(t)↔1/(a+jω)",
          "门函数与三角脉冲：g<sub>τ</sub>(t)↔τSa(ωτ/2)；三角脉冲 ↔ (Eτ/2)Sa<sup>2</sup>(ωτ/4)",
          "正余弦与冲激串：cos(ω<sub>0</sub>t)↔π[δ(ω+ω<sub>0</sub>)+δ(ω−ω<sub>0</sub>)]；δ<sub>T<sub>1</sub></sub>(t)↔ω<sub>1</sub>∑δ(ω−nω<sub>1</sub>)",
          "三大高频性质：对称性 F(t)↔2πf(−ω)；频域卷积 f<sub>1</sub>f<sub>2</sub>↔(1/2π)F<sub>1</sub>*F<sub>2</sub>；时域积分 ↔ F(ω)/(jω)+πF(0)δ(ω)",
          "帕塞瓦尔与周期FT：∫|f(t)|<sup>2</sup>dt=(1/2π)∫|F(ω)|<sup>2</sup>dω；ℱ[f<sub>T</sub>(t)]=2π∑F<sub>n</sub>δ(ω−nω<sub>1</sub>)"
        ],
        pdfPages: [
          { key: "main_11", label: "主表P11·FT定义与表上" },
          { key: "main_12", label: "主表P12·FT常用表下" },
          { key: "main_13", label: "主表P13·高斯与13条性质" },
          { key: "main_14", label: "主表P14·帕塞瓦尔/周期FT" }
        ],
        tip: "面积关系必背：F(0) = ∫f(t)dt，f(0) = (1/2π)∫F(ω)dω；频域卷积别漏 1/(2π)。"
      },
      {
        id: "s7", subject: "西大844信号", category: "信号·Ch.3 通信与抽样", title: "通信系统、无失真、希尔伯特与抽样定理",
        items: [
          "无失真传输：时域 y(t)=Kf(t−t<sub>0</sub>)；频域 H(ω)=Ke<sup>−jωt<sub>0</sub></sup>（幅频常数 K，相频线性 −ωt<sub>0</sub>）",
          "希尔伯特变换：f̂(t)=f(t)*[1/(πt)]，F̂(ω)=F(ω)[−j sgn(ω)]；两次变换得 −f(t)",
          "冲激抽样频谱：F<sub>s</sub>(ω) = (1/T<sub>s</sub>)∑F(ω − nω<sub>s</sub>)",
          "奈奎斯特抽样定理：T<sub>s</sub> < 1/(2f<sub>m</sub>) 或 f<sub>s</sub> > 2f<sub>m</sub>（ω<sub>s</sub> > 2ω<sub>m</sub>）；频域抽样 f<sub>s</sub> < 1/(2t<sub>m</sub>)",
          "带通抽样定理：ω<sub>H</sub>=nB 时 ω<sub>s</sub>=2B；一般情况 ω<sub>s</sub> = 2ω<sub>H</sub>/n（n 为不超过 ω<sub>H</sub>/B 的最大整数）"
        ],
        pdfPages: [
          { key: "main_14", label: "主表P14·无失真/希尔伯特" },
          { key: "main_15", label: "主表P15·冲激/矩形抽样图" },
          { key: "main_16", label: "主表P16·奈奎斯特/带通抽样" }
        ],
        tip: "注意奥本海姆口径差异：2ω<sub>m</sub> 称奈奎斯特率，ω<sub>m</sub> 称奈奎斯特频率。"
      },
      {
        id: "s8", subject: "西大844信号", category: "信号·Ch.4 拉氏变换", title: "拉氏变换性质、常用对与 s 域电路/去耦",
        items: [
          "收敛域规律：右边信号在最右极点右边；左边信号在最左极点左边；双边为不含极点的带状区",
          "单边微积分：f′(t)↔sF(s)−f(0−)；初值 f(0+)=lim<sub>s→∞</sub>sF(s)（先化真分式）；终值 f(∞)=lim<sub>s→0</sub>sF(s)",
          "单边LT与FT关系：虚轴有一阶极点时 F(ω) = F(s)|<sub>s=jω</sub> + ∑K<sub>n</sub>πδ(ω−ω<sub>n</sub>)",
          "s 域元件模型：电容 U<sub>C</sub>(s)=I<sub>C</sub>(s)/(sC)+u<sub>C</sub>(0−)/s；电感 U<sub>L</sub>(s)=sLI<sub>L</sub>(s)−Li<sub>L</sub>(0−)",
          "耦合电感去耦与变压器：串/并联去耦（同名端决定 ±M）；理想变压器 u<sub>1</sub>/u<sub>2</sub>=n，i<sub>1</sub>/i<sub>2</sub>=−1/n"
        ],
        pdfPages: [
          { key: "main_16", label: "主表P16·定义与ROC" },
          { key: "main_17", label: "主表P17·拉氏性质表" },
          { key: "main_18", label: "主表P18·常用拉氏对" },
          { key: "main_19", label: "主表P19·FT关系/s域电路" },
          { key: "main_20", label: "主表P20·去耦/变压器/运放" }
        ],
        tip: "U<sub>C</sub>(s) 与 U<sub>L</sub>(s) 必须包含附加电源电压！f(t)u(t) 与 −f(t)u(−t) 表达式相同但 ROC 相反。"
      },
      {
        id: "s9", subject: "西大844信号", category: "信号·Ch.6 z变换", title: "z 变换性质、常用对与 s-z 平面映射",
        items: [
          "收敛域口诀：「有正不含零，有负不含无穷」（右边圆外、左边圆内、双边圆环）",
          "单边移位：f(n−1)↔z<sup>−1</sup>F(z)+f(−1)；f(n+1)↔zF(z)−zf(0)",
          "初终值定理：因果序列 f(0)=lim<sub>z→∞</sub>F(z)；f(∞)=lim<sub>z→1</sub>(z−1)F(z)（收敛时可用）",
          "常用序列：u(n)↔z/(z−1)；a<sup>n</sup>u(n)↔z/(z−a)；na<sup>n−1</sup>u(n)↔z/(z−a)<sup>2</sup>",
          "s-z 映射关系：z = e<sup>sT</sup> = ρe<sup>jθ</sup>（ρ=e<sup>σT</sup>，θ=ωT；左半 s 平面映射至单位圆内）"
        ],
        pdfPages: [
          { key: "main_21", label: "主表P21·z定义/ROC/性质" },
          { key: "main_22", label: "主表P22·初终值与常用z对" },
          { key: "main_23", label: "主表P23·s-z平面映射" }
        ],
        tip: "部分分式展开逆 z 变换务必先凑 F(z)/z；注意 f(n)u(n) 与 −f(n)u(−n−1) 表达式同、ROC 反。"
      },
      {
        id: "s10", subject: "西大844信号", category: "信号·Ch.4/6 系统分析", title: "特征函数、梅森公式、劳斯/朱里、全通与最小相移",
        items: [
          "正弦稳态响应：输入 A sin(ω<sub>0</sub>t+φ) ⇒ 输出 A|H(ω<sub>0</sub>)|sin(ω<sub>0</sub>t+φ+φ(ω<sub>0</sub>))（离散换 H(e<sup>jω<sub>0</sub></sup>)）",
          "梅森公式：H = (1/Δ)∑P<sub>i</sub>Δ<sub>i</sub>，Δ = 1 − ∑L<sub>a</sub> + ∑L<sub>b</sub>L<sub>c</sub> − ∑L<sub>d</sub>L<sub>e</sub>L<sub>f</sub> + …",
          "劳斯判据：s<sup>2</sup>+αs+β 稳定 ⇔ α>0, β>0；s<sup>3</sup>+αs<sup>2</sup>+βs+γ 稳定 ⇔ α,β,γ>0 且 αβ>γ",
          "二阶朱里准则：z<sup>2</sup>+αz+β 根全在单位圆内 ⇔ |α| < 1 + β 且 |β| < 1",
          "全通与最小相移：s 域全通零极点关于虚轴对称；z 域零极点互为倒数（r 与 1/r）；对比吴大正与奥本海姆定义"
        ],
        pdfPages: [
          { key: "main_23", label: "主表P23·特征函数/梅森" },
          { key: "main_24", label: "主表P24·劳斯/朱里/全通最小相移" }
        ],
        tip: "西大 844 特别注意最小相移函数口径：吴大正/郑君里允许虚轴/单位圆上有零点，奥本海姆要求严格在左半平面/单位圆内。"
      },
      {
        id: "s11", subject: "西大844信号", category: "信号·Ch.7 状态变量", title: "连续/离散状态方程求解、可控性与可观性",
        items: [
          "连续求解：Φ(s)=(sI−A)<sup>−1</sup>，e<sup>At</sup>=ℒ<sup>−1</sup>[Φ(s)]，H(s)=CΦ(s)B+D=[C·adj(sI−A)B+D|sI−A|]/|sI−A|",
          "离散求解：Φ(z)=(zI−A)<sup>−1</sup>z，A<sup>n</sup>=𝒵<sup>−1</sup>[Φ(z)]，H(z)=C(zI−A)<sup>−1</sup>B+D",
          "可控性判据：可控矩阵 M<sub>c</sub> = [B, AB, A<sup>2</sup>B, …, A<sup>n−1</sup>B] 满秩",
          "可观性判据：可观矩阵 M<sub>o</sub> = [C; CA; CA<sup>2</sup>; …; CA<sup>n−1</sup>] 满秩",
          "状态坐标变换：x=Pg ⇒ A<sub>g</sub>=P<sup>−1</sup>AP，B<sub>g</sub>=P<sup>−1</sup>B，C<sub>g</sub>=CP，不改变可控/可观性与传递函数"
        ],
        pdfPages: [
          { key: "main_24", label: "主表P24·连续状态方程" },
          { key: "main_25", label: "主表P25·离散状态方程" },
          { key: "supp_15", label: "补充P15·可控/可观/变换" }
        ],
        tip: "稳定判据看特征方程 |sI−A|=0（左半平面）或 |zI−A|=0（单位圆内）。"
      },
      {
        id: "s12", subject: "西大844信号", category: "信号·补充选学①", title: "相关函数、能量谱/功率谱与匹配滤波器",
        items: [
          "相关与卷积：R<sub>12</sub>(τ) = f<sub>1</sub>(t)*f<sub>2</sub>(−t)|<sub>t=τ</sub>；自相关 R(τ)=R(−τ)，R(0) 为最大值",
          "维纳-辛钦定理：能量谱 E(ω)=|F(ω)|<sup>2</sup>=ℱ[R(τ)]；功率谱 P(ω)=ℱ[R(τ)]",
          "系统输出谱：E<sub>y</sub>(ω) = E<sub>f</sub>(ω)|H(ω)|<sup>2</sup>；P<sub>y</sub>(ω) = P<sub>f</sub>(ω)|H(ω)|<sup>2</sup>",
          "匹配滤波器：实信号 s(t) 匹配滤波器 h(t)=s(T−t)，H(jω)=S(−jω)e<sup>−jωT</sup>，输出峰值在 t=T 处等于能量 E"
        ],
        pdfPages: [
          { key: "supp_2", label: "补充P2·相关函数" },
          { key: "supp_3", label: "补充P3·能量谱/功率谱" },
          { key: "supp_16", label: "补充P16·匹配滤波器" }
        ],
        tip: "对应二轮选学视频 [43] 相关函数、[44] 能量谱功率谱、[52] 匹配滤波器。"
      },
      {
        id: "s13", subject: "西大844信号", category: "信号·补充选学②", title: "DFS、DTFT、连续信号离散处理与抽取内插",
        items: [
          "DFS 定义：a<sub>k</sub> = (1/N<sub>0</sub>)∑x(n)e<sup>−jkω<sub>0</sub>n</sup>（周期为 N<sub>0</sub>，ω<sub>0</sub>=2π/N<sub>0</sub>）",
          "DTFT 定义与周期性：X(e<sup>jω</sup>)=∑x(n)e<sup>−jωn</sup>，以 2π 为周期；a<sup>n</sup>u(n) ↔ 1/(1−ae<sup>−jω</sup>)（|a|<1）",
          "连续信号离散处理（C/D → H<sub>d</sub>(e<sup>jΩ</sup>) → D/C）：不混叠时等效 H<sub>c</sub>(ω) = H<sub>d</sub>(e<sup>jωT</sup>)（|ω|<ω<sub>s</sub>/2）",
          "离散抽样、抽取与内插：抽取 y(n)=x(Nn)（频谱展宽 N 倍）；内插插 N−1 个零再加低通（增益 N）"
        ],
        pdfPages: [
          { key: "supp_4", label: "补充P4·DFS定义与性质" },
          { key: "supp_5", label: "补充P5·DFS对称/帕塞瓦尔" },
          { key: "supp_6", label: "补充P6·DTFT性质与表上" },
          { key: "supp_7", label: "补充P7·DTFT常用表下" },
          { key: "supp_8", label: "补充P8·周期DTFT/正弦响应" },
          { key: "supp_9", label: "补充P9·C/D与D/C频谱图" },
          { key: "supp_10", label: "补充P10·等效模拟滤波框图" },
          { key: "supp_11", label: "补充P11·离散采样(不混叠)" },
          { key: "supp_12", label: "补充P12·离散采样(混叠)" },
          { key: "supp_13", label: "补充P13·抽取频谱图" },
          { key: "supp_14", label: "补充P14·内插增采样图" }
        ],
        tip: "对应二轮选学视频 [45] DFS、[46]-[48] DTFT、[49]-[51] 连续信号离散处理，9月核对西大28考纲后定向精练。"
      },
      {
        id: "s14", subject: "西大844信号", category: "信号·补充选学③", title: "FIR/IIR 系统、波特图与电路三大定理",
        items: [
          "FIR vs IIR：FIR 有限长无反馈必稳定，满足 h(n)=±h(N−1−n) 具线性相位；IIR 递归结构阶数更低但需判稳定",
          "波特图画法：先化为尾1标准型 (s/a + 1)，将常数、原点零极点、一阶零极点、共轭复零极点幅频/相频逐项叠加",
          "戴维宁定理：对外等效为开路电压 u<sub>oc</sub> 与等效电阻 R<sub>eq</sub> 串联（含受控源用外施电源法 R<sub>eq</sub>=u<sub>s</sub>/i）",
          "回路电流法与叠加定理：自阻恒正、互阻看流向；叠加定理仅适用于线性电路的电压电流（功率不可叠加）"
        ],
        pdfPages: [
          { key: "supp_17", label: "补充P17·FIR/IIR线性相位上" },
          { key: "supp_18", label: "补充P18·FIR实现结构中" },
          { key: "supp_19", label: "补充P19·FIR实现结构下" },
          { key: "supp_20", label: "补充P20·波特图基本单元表" },
          { key: "supp_21", label: "补充P21·戴维宁定理" },
          { key: "supp_22", label: "补充P22·回路电流法" },
          { key: "supp_23", label: "补充P23·叠加定理" }
        ],
        tip: "对应二轮选学视频 [54] FIR/IIR、[55] 波特图、[56]-[58] 电路拓展三大定理。"
      },
      {
        id: "e1", subject: "考研英语", category: "英语·长难句", title: "长难句五步拆解法",
        items: [
          "第一步：先找并列连词（and / but / or / while）与标点，切分分句边界",
          "第二步：圈出每句唯一主干谓语动词（排除非谓语 doing / done / to do）",
          "第三步：括号剥离介词短语、定语从句与状语从句，先译主谓宾主干",
          "第四步：遇到倒装/强调/省略句，先还原正常语序再理解逻辑",
          "第五步：按中文习惯重组修饰语，核对代词（it / this / which）指代对象"
        ],
        tip: "每日精析长难句时先手译再对照译文，重点积累高频熟词僻义。"
      },
      {
        id: "e1a", subject: "考研英语", category: "阅读·第二讲", title: "精准定位底层逻辑、题干选项双维拆解与「S」形定位法",
        items: [
          "三大法宝与定位本质：精准定位、选择题固有缺陷、主旨思维须协同选项比错；传统定位痛点是「定不准+读多了」引入干扰，高维思路如「治未病」从源头杜绝干扰",
          "精准定位逆向逻辑链：精准定位 ← 回答题干问题所问 ← 深度理解题干问题；唯一判断标准是「该句是否在回答所问」而非仅含关键词，保持极度理性",
          "题干深度拆解：完整题干直定问，半句话题干须借四项共性补全角度；紧盯频率/时间/程度/指代限定词，以及推测词（probably/may/would：定位句有则为限定词，无则为隐性推断题）",
          "选项求同与放大差异：结构共性定时态与动作；内容共性（二二分立降维 2 选 1、3–4 项共现词反向定位）；态度方向共性（全同向则跳过相反态度句）；名词可互换时放大形容词等修饰语差异",
          "「S」形定位与博弈顺序：核心「只找不读」——第 1 行右→左、第 2 行左→右呈「S」形扫读强迫放下理解欲；先用原词速找，找不到或未答所问再回头找同义替换",
          "精准定位标准化四步：① 死磕题干圈限定词 → ② 选项求同提结构/分组/态度 → ③ 锁定回答方向 → ④ 「S」形扫读缩范围 + 按「是否回答所问」唯一标准锁句",
          "防伪定位细节铁律：严守题干主语动作与时态限定，剔除名词所有格干扰（动名词 -ing 不决定时态），不迷信「转折 but 后必是答案」机械套路"
        ],
        tip: "方法论是整体动态系统，先系统学完再分阶段刻意训练内化思路，切忌刚学一两讲就急于刷题。"
      },
      {
        id: "e1b", subject: "考研英语", category: "阅读·第三讲", title: "选项比错底层逻辑、标准化三步与五大核心利器",
        items: [
          "比错前提（无我与空性）：放下个人经验、固有标准与分别心，完全服从文本设定（以作者陈述为唯一客观标准），严禁「坐着凳子脑补」主观加工",
          "拓展「已知信息」双维度：显性信息有四大来源（原文、题干、选项共性、前后题共性），拆为「内容（是什么）+ 方向（怎么了）」；隐性信息（隐含假设）用「取反代入法」检验——否定后原结论坍塌则必成立",
          "六大高频隐含假设：某主体做了某事⇒有能力具备条件；建议/应该/需要⇒目前未做且认为合理；为什么+某观点⇒观点已成立；有利⇒利大于弊；不利⇒无更大利益；禁止某事⇒此前做过或可能发生",
          "比错底层逻辑：答案已知且唯一 + 选项有限 → 相对比较 → 逆向排除 → 接受「出错概率最小项」（≠完全正确）；抓出任意硬伤即可淘汰，跳出「同义替换唯一论」",
          "比错三步与思考路径：① 先求同再求异，优先抓具体名词作比较点（前段已区分不读后半句）；② 严格依定位句（绝非全文）排不沾边项；③ 仅一项沾边即便「问号项」也必选，多项沾边二次比错锁最小出错率",
          "五大要点①–③：① 句意不完全一致不一定错（同义替换仅约 80%，难题升级为「评估选项」）；② 整体句意优先（90%+ 在主干；例外：There be+同位语从句、某人说观点句、but 后分句）；③ 内容做题法（先按名词排未沾边项；四大局限：全沾边、核心名词改写、虚空表述、涵盖全集）",
          "五大要点④–⑤（双逻辑利器）：④ 同一律（A→A）：内容同一（核心概念/对象/属性定语一致）+ 方向同一（态度/因果/论据论点同向）；⑤ 奥卡姆剃刀（如无必要勿增实体）：选项越直接表面越好，淘汰多步脑补搭桥项（因果/原因题尤佳）"
        ],
        tip: "内容做题法、同一律、奥卡姆剃刀与精准定位并非割裂，考场遇生词或长难句卡壳时可灵活切换视角交叉印证。"
      },
      {
        id: "e2", subject: "考研英语", category: "阅读·第四讲", title: "精准定位三难度与「定位不到」四大破局工具",
        items: [
          "三类定位难度：定位明显（直接因果/结构对应）→ 定位不明显（查前句/后句/非限制定从 who、where）→ 定位不到（切逆向破局）",
          "长难句三层次解法：① 学霸句意通读；② 中等剥离修饰用 X、Y 代生词抓逻辑骨架；③ 基础薄弱「内容做题法」（四项具体且不同时勾核心名词排未提项）",
          "防并列与破转折教条：首句解不出须顺查同指代词并列句；but 后是否重点前提是前后句都在答所问",
          "高维比错「只控能控」：概念模糊标问号（?），先删必错（×），在（?）与百分百明确事实（√）间比最小出错率",
          "破局工具① 反向定位：提取四项差异词回文判正误（铁律：信息正确不一定对，信息错误一定错）",
          "破局工具② 取反/取非：须满足全集二分（显性转折 but/yet/in spite of；隐性对立：时间/地点/比例）",
          "破局工具③ 逆否命题：原命题 A→B ⇔ 逆否命题 ¬B→¬A（口诀：先颠倒，再否定）；工具④ 切宏观主旨思维"
        ],
        tip: "切忌被单一路径锁死，正向受阻立刻切换反向、取反、逆否或主旨多维破局。"
      },
      {
        id: "e3", subject: "考研英语", category: "阅读·第五讲", title: "选择题的固有缺陷（题干 / 选项 / 前后题）",
        items: [
          "读九项 / 读五项：有主旨题读 5 题干 + 主旨 4 选项（读九项），全细节读 5 题干（读五项）；主旨词三标准：名词、具体内容、词组优先",
          "题干显隐信息与逻辑：题干前提必真（善挖隐含假设）；借题文同序串联 5 题干映射文章起承转合结构",
          "选项相关性（博弈降维）：相似选项若 X⇒Y 则必选更宽/轻的 Y；相反选项直接将 4 选 1 压缩为 2 选 1",
          "三类实词出错率排序：具体定词（约 50% 最易错）＞ 弹性主观判断词（约 20%）＞ 虚空泛词（关系/影响/作用/措施，容错极高）",
          "选项重复性：统一结构定时态方向；3–4 项共现词直接反向定位；二二分立分组直接砍半（2 项共现作 80% 预判）",
          "三类不易错句：① 普世大道理（反话发网遭声讨）；② 约等于全集（否定+绝对如 not only/not all；外延扩圈 more than/beyond）；③ 概括包容项",
          "前后题主旨联动：5 题同源一致；NOT true / EXCEPT 题中 3 同 1 反，唯一相反项必为错项，其余 3 项共性直露主旨"
        ],
        tip: "固有缺陷重在定位前降维缩范围（约 80% 预判），必须与精准定位及选项比错配合使用。"
      },
      {
        id: "e4", subject: "考研英语", category: "阅读·第六讲", title: "主旨思维 3.0（零额外负担九大渠道）",
        items: [
          "底层心法：放弃一次性提炼 100% 完美主旨，用「部分主旨 + 选项比错」极限逼近；前 8 渠道复用细节题存量动作，零额外负担",
          "渠道 1–3（审题与选项）：① 读九项/读五项锁主旨词；② 题干间逻辑与隐含假设；③ 跨题选项高频共性词或共同情感方向",
          "渠道 4–6（联动与立场）：④ 已做前后题答案串联；⑤ 研究/实验最终结论句（重现在/完成时）；⑥ 作者态度题定位句与答案",
          "渠道 7–8（存量复用）：⑦ 已做题原文定位句（即使前题定位错，句子仍是原文真信息可排反义主旨）；⑧ 例子题所服务的观点句",
          "渠道 9（末段保底）：前 8 法均未获主旨时看最后一段段落主旨（多句末段三级优先：末句含否定/转折 ＞ 段中大写转折 ＞ 首句）",
          "常见文章结构参考：时间对比（重现在/变化）、抛砖引玉（重玉）、开门见山、一分为二（涵两面/and）、两者关系、研究结论"
        ],
        tip: "切忌陷入传统 1.0 逐段串读与 2.0 机械套结构，秉持「微观做不出切宏观」灵活变通。"
      },
      {
        id: "e5", subject: "考研英语", category: "阅读·第七讲", title: "五大特殊细节题识别与例子题全攻略",
        items: [
          "二分框架与五大特殊细节题：细节题（例子 / 推断 / 态度 / 词汇 / 句子 + 普通细节）与主旨题；底层永远是「找回答问题所问 + 比错」",
          "例子题第一性原理：论据 ≠ 论点，例子本身不是重点，其服务的观点句才是出题句（双要素判定：作者引用 + 问目的/原因）",
          "开篇例（只看起点 P1 S1）：半句例看同句后半；一句例看 P1 S2；半段例看代词链中断后首句；整段例看 P2 S1",
          "开篇例高难边界：例子直接支撑的观点句 优于 段落主旨 / But 句；例后无直接观点时切主旨、抓 introduce the topic 或同一律",
          "段中例与整段例：无「段末例」（段末仍往前找：第一优先紧挨前句/同句前半，第二优先本段首句或前大写转折）；整段例先看上段主旨，否则切全文主旨",
          "高难变体四形态：① 例子与观点同句（抓 gold standard/rather than）；② 研究作例直抓结论；③ 纯数字升维看数量存在感；④ 例后紧跟 Yet 取反",
          "破除两大教条误区：修正为「例子本身不出题」（论点可同句）、「照搬复述例子细节必错」（非含例子词必错）"
        ],
        tip: "警惕伪例子题（如过去式问法案自身目的）与 according to + 段落（属普通细节题）。"
      },
      {
        id: "e6", subject: "考研英语", category: "阅读·第八讲", title: "推断题判定、隐性推理与三分类法则",
        items: [
          "判定标志：显性 infer / imply / learn / suggest / true；conclude 问人属态度、问段/文属推断；题干现 may/probably 且原文无对应词属隐性推断题",
          "纠偏两大误区：① 推断仅限严密文本逻辑（隐含假设 / 取反 / 逆否命题），绝非自由脑补；② 情态动词（may/should/can/will）仅在推断题作预判，不可盲选",
          "三大动态解题思路：① 正向精准定位（首选）；② 反向定位排错（出题句过多或难推时）；③ 宏观主旨破题",
          "推细节与推多段：推细节严防并列（同义替换多次出现须全看）；推连续多段分别抓各段主旨首句提炼共性",
          "推单段三级优先级：① 段末句（含否定/转折/概括优先） ＞ ② 段中大写转折（句间对立） ＞ ③ 段首句",
          "推全文按题号分流：第 1–4 题用题文同序上下夹逼退化为推段落；第 5 题若末段未出过题按推末段，若已出过题只能切文章主旨"
        ],
        tip: "坚持必要性思维：有了未必对、没了一定错，唯一沾边直接选，拒绝完美主义通读全段。"
      },
      {
        id: "e7", subject: "考研英语", category: "阅读·第九讲", title: "态度题与「作者强观点」六大手段",
        items: [
          "两大铁律：① 文中「某人」本质是作者的工具人（要么背书一致，要么立靶反驳）；② 作者观点与倾向是评判选项的唯一标准",
          "作者强观点六大题眼（通杀全题型）：① 因果论证；② 对比/比较论证；③ 事实/权威研究数据；④ 强化语气（must/should、强调词、递进 but、强调句+do）；⑤ 反问/设问；⑥ 反复重复",
          "某人发表观点四大标志：① 观点动词 + that 从句；② 双引号直接引语；③「把 A 看作 B」（consider/regard/view/see/refer to/think of A as B）；④ 某人及团队研究结论",
          "某人与作者态度定位：某人无细节用「人+说法+防并列」，有细节加「细节」；作者对细节态度直看本句，对主旨态度直接用主旨思维",
          "三大态度题变异（无转折默认一致）：① 问某人却出在后文作者评价句；② 问作者却出在学者背书句；③ 问机构却出在 CEO 或行业代表发言",
          "态度词与「永不选词」铁律：按正/中/负三阵营背熟单字态度词；偏见（biased）、困惑（puzzled/confused）、冷漠（indifferent）仅在「作者态度题」中排除，绝不可套用于某人态度题"
        ],
        tip: "重磅警示：but 不仅表转折，还可表递进强调；should 常暗含「现状未做到」的隐含假设。"
      },
      {
        id: "e8", subject: "考研英语", category: "阅读·第十讲", title: "词汇题、句子题与主旨题三考法",
        items: [
          "词汇题高维心态：永远考语境义（熟词僻义 / 超纲词），放下背完所有词义的充分性执念，遇生词静心从语境破题",
          "词汇题特殊秒杀三招：① 本句有重复（同句另一处同义表达）；② 与主旨一致（须同时已知部分主旨且选项呼应）；③ 短语动词「看词看尾巴」（约 90% 预判）",
          "词汇题常规普适法：逆向思考「该空填何词使逻辑完整」+ 完整性占位读法（生词用占位符绝不跳空）；优先级：句内逻辑 ＞ 句间逻辑二分（维持 vs 改变方向） ＞ 选项暗示（警惕词汇题精确替换过宽失手）",
          "句子题（大号词汇题）四维互证：① 句子本身暗示（not…but/比喻/对比）；② 句间逻辑（指代还原/while/后文数据）；③ 文章主旨法；④ 选项全集与含蕴关系",
          "主旨题三大考察角度：① 内容型（调用主旨 3.0 九大渠道）；② 组织结构型（串联 5 题干逻辑看脉络）；③ 混合型（主旨词定内容 + 题干逻辑定结构）"
        ],
        tip: "5 题同源均服务于主旨；微观精准定位陷入绝境时，果断从宏观主旨切入降维破题。"
      },
      {
        id: "e9", subject: "考研英语", category: "阅读·第十一/十二讲", title: "五大辩证思维、整篇四步流程与刷题复盘攻略",
        items: [
          "五大高维辩证维度：原文与题目 / 宏观与微观（微观验主旨破绝对词教条） / 正向与反向 / 分类与统一 / 问题与答案（字面义、问题态度、奥卡姆剃刀简洁因果、同一律内容一致、隐含假设）",
          "整篇四步参考流程：① 预判审题（读九/五项、判题型、先抓主旨沾边题） → ② 深度析题（死盯限定词与 may/probably、选项求同求异） → ③ 灵活破题（五路动态切换） → ④ 动态系统综合（疑难先跳、前后题与主旨互证）",
          "60 篇阶梯训练：以一整篇为最小单位 + 一题多解，每 20 篇为一个螺旋单元，每刷完 20 篇回头循环复听理论课",
          "独家四遍刷题法：① 严格限时（20分/篇，找人代批只知对错数防记答案） → ② 不限时精做测真实上限 → ③ 带痛点听精讲写模考笔记 → ④ 费曼学习法（讲给他人或录音自讲）",
          "独家过程分析复盘法：① 对题也要复盘，删多余动作提速并探一题多解；② 错题四步复盘（冷静还原思考过程 → 定位错误节点 → 挖漏学或偏差根源 → 明确规避动作，警惕中毒反扑）"
        ],
        tip: "备考心法：边背单词、边看长难句、边刷真题三线并行，干起来再学习，切忌等背完词再做题。"
      },
      {
        id: "e10", subject: "考研英语", category: "英语·小作文", title: "应用文（书信 / 告示）满分格式规范",
        items: [
          "时间控制：15 分钟内完成（100 词左右），字迹工整零拼写硬伤",
          "第一段（2 句）：自我介绍（必要时）+ 开门见山说明写信/告示目的",
          "第二段（3–4 句）：分点落实题干全部要点（First… / In addition…）",
          "第三段（1–2 句）：礼貌致谢、期待回复（I would appreciate it if…）",
          "格式核查：称呼顶格加逗号，落款右对齐（Yours sincerely, Li Ming）"
        ],
        tip: "考前把邀请、建议、道歉、感谢、告示 5 大高频类型的固定句块默熟。"
      },
      {
        id: "e11", subject: "考研英语", category: "英语·大作文", title: "大作文三段式积木结构（图画 / 图表）",
        items: [
          "时间控制：35 分钟内完成（大小作文合练共 50 分钟）",
          "第一段（描图/表 3 句）：总体特征 + 关键细节/数据对比 + 点明寓意/趋势",
          "第二段（析因/影响 4 句）：主题句 + 原因/利弊分点论证（2 个角度）+ 举例",
          "第三段（建议/总结 3 句）：个人表态 + 具体举措（政府/社会/个人）+ 展望结尾",
          "扫雷检查：主谓一致、第三人称单数、时态统一、从句不缺谓语"
        ],
        tip: "坚持用自己默熟的积木句型库，不临场生造没把握的复杂长句。"
      },
      {
        id: "p1", subject: "考研政治", category: "政治·冲刺框架", title: "初试考场时间分配与答题铁律",
        items: [
          "考场时间：周六上午 08:30–11:30（客观题 40–50 分钟，分析题 120 分钟）",
          "选择题原则：一刷 1000 题打底，11 月主攻《肖八》选择题吃透干扰项",
          "分析题原则：12 月背熟《肖四》核心大题，按 ①②③ 分点编号写满答题区",
          "卷面规范：先亮核心原理，再紧扣题干材料关键词展开结合分析"
        ],
        tip: "2027-08-21 起每晚 21:15–22:15 固定投入 1 小时，稳步推进不挤占数学与信号整块时间。"
      }
    ];

    // Built-in crisp textbook SVG diagrams for all 10 Math II knowledge points (Signal 844 left for user PDFs)
    const MATH_DIAGRAMS_SVG = {
      m0a: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="16" y1="76" x2="246" y2="76" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="130" y1="12" x2="130" y2="138" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="88" y1="14" x2="88" y2="136" stroke="#F59E0B" stroke-width="1" stroke-dasharray="3 2"/>
        <line x1="172" y1="14" x2="172" y2="136" stroke="#F59E0B" stroke-width="1" stroke-dasharray="3 2"/>
        <line x1="20" y1="42" x2="242" y2="42" stroke="#E2E8F0" stroke-dasharray="2 2"/>
        <line x1="20" y1="110" x2="242" y2="110" stroke="#E2E8F0" stroke-dasharray="2 2"/>
        <path d="M 46 76 Q 67 110 88 110 Q 109 110 130 76 Q 151 42 172 42 Q 193 42 214 76" fill="none" stroke="#1D4ED8" stroke-width="2"/>
        <path d="M 46 110 Q 67 110 88 76 Q 109 42 130 42 Q 151 42 172 76 Q 193 110 214 110" fill="none" stroke="#0891B2" stroke-width="1.8" stroke-dasharray="4 2"/>
        <path d="M 94 134 Q 112 100 130 76 Q 148 52 166 18" fill="none" stroke="#B91C1C" stroke-width="1.8"/>
        <text x="134" y="40" font-size="8.5" fill="#475569">1</text>
        <text x="134" y="116" font-size="8.5" fill="#475569">−1</text>
        <text x="77" y="88" font-size="8.5" fill="#B45309">−π/2</text>
        <text x="174" y="88" font-size="8.5" fill="#B45309">π/2</text>
        <text x="195" y="42" font-size="9" font-weight="600" fill="#1D4ED8">sin x</text>
        <text x="196" y="106" font-size="9" font-weight="600" fill="#0891B2">cos x</text>
        <text x="150" y="24" font-size="9" font-weight="600" fill="#B91C1C">tan x</text>
        <text x="14" y="146" font-size="8.8" fill="#475569">sin/cos 值域 [−1,1] ｜ tan 渐近线 x=±π/2</text>
      </svg>`,
      m0b: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="18" y1="88" x2="244" y2="88" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="130" y1="12" x2="130" y2="138" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="22" y1="54" x2="242" y2="54" stroke="#B91C1C" stroke-width="1" stroke-dasharray="3 2"/>
        <line x1="22" y1="122" x2="242" y2="122" stroke="#B91C1C" stroke-width="1" stroke-dasharray="3 2"/>
        <line x1="90" y1="18" x2="90" y2="124" stroke="#E2E8F0" stroke-dasharray="2 2"/>
        <line x1="170" y1="18" x2="170" y2="124" stroke="#E2E8F0" stroke-dasharray="2 2"/>
        <path d="M 90 122 C 102 102 118 96 130 88 C 142 80 158 74 170 54" fill="none" stroke="#1D4ED8" stroke-width="2.2"/>
        <path d="M 90 20 C 102 40 118 46 130 54 C 142 62 158 68 170 88" fill="none" stroke="#0891B2" stroke-width="2"/>
        <path d="M 24 119 Q 85 114 130 88 Q 175 62 236 57" fill="none" stroke="#B91C1C" stroke-width="1.8" stroke-dasharray="4 2"/>
        <text x="133" y="23" font-size="8.5" fill="#0891B2">π</text>
        <text x="133" y="52" font-size="8.5" fill="#B91C1C">π/2</text>
        <text x="133" y="131" font-size="8.5" fill="#B91C1C">−π/2</text>
        <text x="84" y="99" font-size="8.5" fill="#475569">−1</text>
        <text x="168" y="99" font-size="8.5" fill="#475569">1</text>
        <text x="174" y="50" font-size="9" font-weight="600" fill="#1D4ED8">arcsin x</text>
        <text x="96" y="26" font-size="9" font-weight="600" fill="#0891B2">arccos x</text>
        <text x="192" y="70" font-size="9" font-weight="600" fill="#B91C1C">arctan x</text>
        <text x="14" y="146" font-size="8.8" fill="#475569">arcsin [−π/2,π/2] · arccos [0,π] · arctan (±π/2)</text>
      </svg>`,
      m0c: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="20" y1="96" x2="244" y2="96" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="100" y1="12" x2="100" y2="138" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="56" y1="138" x2="196" y2="14" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="4 3"/>
        <path d="M 24 94 Q 70 92 100 72 Q 130 50 154 14" fill="none" stroke="#1D4ED8" stroke-width="2.2"/>
        <path d="M 103 136 Q 112 108 124 96 Q 152 72 232 54" fill="none" stroke="#0891B2" stroke-width="2.2"/>
        <circle cx="100" cy="72" r="3" fill="#1D4ED8"/>
        <circle cx="124" cy="96" r="3" fill="#0891B2"/>
        <text x="68" y="70" font-size="8.8" fill="#1D4ED8">(0,1)</text>
        <text x="126" y="109" font-size="8.8" fill="#0891B2">(1,0)</text>
        <text x="157" y="24" font-size="9.5" font-weight="600" fill="#1D4ED8">y = eˣ</text>
        <text x="200" y="50" font-size="9.5" font-weight="600" fill="#0891B2">y = ln x</text>
        <text x="196" y="22" font-size="8.5" fill="#64748B">y=x</text>
        <text x="16" y="146" font-size="8.8" fill="#475569">eˣ 与 ln x 互为反函数，关于 y=x 对称</text>
      </svg>`,
      m1: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="25" y1="78" x2="240" y2="78" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="130" y1="14" x2="130" y2="140" stroke="#94A3B8" stroke-width="1.2"/>
        <text x="236" y="73" font-size="10" fill="#64748B">x</text>
        <text x="135" y="22" font-size="10" fill="#64748B">y</text>
        <line x1="55" y1="135" x2="205" y2="21" stroke="#78350F" stroke-width="1.8" stroke-dasharray="4 3"/>
        <path d="M 45 124 Q 90 108 130 78 Q 170 48 215 32" fill="none" stroke="#1D4ED8" stroke-width="2"/>
        <path d="M 75 138 Q 108 98 130 78 Q 152 58 185 18" fill="none" stroke="#0891B2" stroke-width="2"/>
        <circle cx="130" cy="78" r="3.5" fill="#B91C1C"/>
        <text x="184" y="26" font-size="9.5" font-weight="600" fill="#0891B2">tan x</text>
        <text x="206" y="42" font-size="9.5" font-weight="600" fill="#1D4ED8">sin x</text>
        <text x="198" y="18" font-size="9.5" font-weight="600" fill="#78350F">y=x</text>
        <text x="12" y="143" font-size="9" fill="#B91C1C">x→0 时在原点同切于 y=x</text>
      </svg>`,
      m2: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="25" y1="115" x2="240" y2="115" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="100" y1="14" x2="100" y2="138" stroke="#94A3B8" stroke-width="1.2"/>
        <path d="M 30 109 Q 75 104 100 88 Q 145 58 195 16" fill="none" stroke="#78350F" stroke-width="2.2"/>
        <line x1="45" y1="125" x2="195" y2="24" stroke="#B45309" stroke-width="1.5" stroke-dasharray="4 3"/>
        <path d="M 35 102 Q 100 102 195 26" fill="none" stroke="#1D4ED8" stroke-width="1.6" stroke-dasharray="3 2"/>
        <circle cx="100" cy="88" r="3.5" fill="#B91C1C"/>
        <text x="106" y="94" font-size="9" fill="#B91C1C">(0,1)</text>
        <text x="196" y="22" font-size="9.5" font-weight="600" fill="#78350F">eˣ</text>
        <text x="196" y="34" font-size="9" fill="#1D4ED8">二阶逼近</text>
        <text x="196" y="45" font-size="9" fill="#B45309">1+x 切线</text>
        <text x="12" y="143" font-size="9" fill="#475569">阶数越高，x=0 邻域贴合越紧</text>
      </svg>`,
      m3: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="22" y1="124" x2="242" y2="124" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="36" y1="16" x2="36" y2="136" stroke="#94A3B8" stroke-width="1.2"/>
        <path d="M 55 102 Q 125 22 215 62" fill="none" stroke="#1D4ED8" stroke-width="2.2"/>
        <line x1="55" y1="102" x2="215" y2="62" stroke="#78350F" stroke-width="1.5" stroke-dasharray="4 3"/>
        <line x1="76" y1="68" x2="196" y2="38" stroke="#B91C1C" stroke-width="1.8"/>
        <line x1="55" y1="102" x2="55" y2="124" stroke="#CBD5E1" stroke-dasharray="2 2"/>
        <line x1="136" y1="53" x2="136" y2="124" stroke="#B91C1C" stroke-dasharray="2 2"/>
        <line x1="215" y1="62" x2="215" y2="124" stroke="#CBD5E1" stroke-dasharray="2 2"/>
        <circle cx="55" cy="102" r="3" fill="#78350F"/>
        <circle cx="215" cy="62" r="3" fill="#78350F"/>
        <circle cx="136" cy="53" r="3.5" fill="#B91C1C"/>
        <text x="51" y="136" font-size="9.5" fill="#475569">a</text>
        <text x="132" y="136" font-size="10" font-weight="700" fill="#B91C1C">ξ</text>
        <text x="211" y="136" font-size="9.5" fill="#475569">b</text>
        <text x="95" y="34" font-size="9.5" font-weight="600" fill="#B91C1C">切线 ∥ 割线 AB</text>
      </svg>`,
      m4: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="25" y1="120" x2="238" y2="120" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="45" y1="16" x2="45" y2="134" stroke="#94A3B8" stroke-width="1.2"/>
        <path d="M 45 120 Q 110 35 205 32 L 205 120 Z" fill="rgba(29,78,216,0.12)"/>
        <path d="M 45 120 Q 110 35 205 32" fill="none" stroke="#1D4ED8" stroke-width="2"/>
        <path d="M 45 120 Q 140 105 205 32 L 205 120 Z" fill="rgba(109,40,217,0.16)"/>
        <path d="M 45 120 Q 140 105 205 32" fill="none" stroke="#0891B2" stroke-width="2"/>
        <line x1="205" y1="32" x2="205" y2="120" stroke="#78350F" stroke-dasharray="3 2"/>
        <text x="41" y="133" font-size="9.5" fill="#475569">0</text>
        <text x="196" y="134" font-size="9.5" font-weight="600" fill="#78350F">π/2</text>
        <text x="32" y="36" font-size="9" fill="#475569">1</text>
        <text x="95" y="54" font-size="9.5" font-weight="600" fill="#1D4ED8">sin x</text>
        <text x="148" y="96" font-size="9.5" font-weight="600" fill="#0891B2">sinⁿx</text>
        <text x="12" y="146" font-size="9" fill="#475569">点火公式：∫₀^(π/2) sinⁿx dx 面积</text>
      </svg>`,
      m5: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="18" y1="82" x2="245" y2="82" stroke="#94A3B8" stroke-width="1.2"/>
        <path d="M 45 50 Q 125 22 205 42" fill="none" stroke="#1D4ED8" stroke-width="2"/>
        <path d="M 45 114 Q 125 142 205 122" fill="none" stroke="#1D4ED8" stroke-width="1.5" stroke-dasharray="3 2"/>
        <ellipse cx="45" cy="82" rx="8" ry="32" fill="rgba(29,78,216,0.08)" stroke="#1D4ED8" stroke-width="1.3"/>
        <ellipse cx="205" cy="82" rx="10" ry="40" fill="rgba(29,78,216,0.08)" stroke="#1D4ED8" stroke-width="1.3"/>
        <rect x="118" y="34" width="16" height="96" fill="rgba(185,28,28,0.14)" stroke="#B91C1C" stroke-width="1.4"/>
        <line x1="118" y1="34" x2="134" y2="34" stroke="#B91C1C" stroke-width="2"/>
        <text x="119" y="28" font-size="9.5" font-weight="700" fill="#B91C1C">ds</text>
        <text x="137" y="64" font-size="9" font-weight="600" fill="#B91C1C">y(x)</text>
        <text x="118" y="143" font-size="9" fill="#78350F">微元切片 dx · 旋转体体积与侧面积</text>
      </svg>`,
      m6: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="22" y1="90" x2="242" y2="90" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="42" y1="16" x2="42" y2="136" stroke="#94A3B8" stroke-width="1.2"/>
        <path d="M 42 75 Q 95 62 150 22" fill="none" stroke="#B91C1C" stroke-width="1.8"/>
        <path d="M 42 36 Q 90 80 230 88" fill="none" stroke="#0891B2" stroke-width="1.8"/>
        <path d="M 42 52 Q 65 20 88 90 T 134 90 T 180 90 T 226 90" fill="none" stroke="#1D4ED8" stroke-width="1.8"/>
        <text x="154" y="26" font-size="9" font-weight="600" fill="#B91C1C">r&gt;0 发散</text>
        <text x="170" y="79" font-size="9" font-weight="600" fill="#0891B2">r&lt;0 衰减</text>
        <text x="135" y="114" font-size="9" font-weight="600" fill="#1D4ED8">α±iβ 振荡</text>
        <text x="14" y="144" font-size="9" fill="#475569">二阶常系数特征根 r₁,r₂ 决定解形态</text>
      </svg>`,
      m7: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <g transform="translate(65,70)">
          <ellipse cx="0" cy="0" rx="46" ry="30" fill="rgba(109,40,217,0.08)" stroke="#0891B2" stroke-width="1.3"/>
          <ellipse cx="0" cy="0" rx="28" ry="18" fill="rgba(109,40,217,0.12)" stroke="#0891B2" stroke-width="1.3"/>
          <circle cx="0" cy="0" r="3.5" fill="#0891B2"/>
          <text x="-40" y="48" font-size="9.5" font-weight="600" fill="#0891B2">AC−B² &gt; 0 极值点</text>
        </g>
        <line x1="130" y1="18" x2="130" y2="130" stroke="#E2E8F0" stroke-width="1"/>
        <g transform="translate(195,70)">
          <line x1="-38" y1="-28" x2="38" y2="28" stroke="#CBD5E1" stroke-dasharray="3 2"/>
          <line x1="-38" y1="28" x2="38" y2="-28" stroke="#CBD5E1" stroke-dasharray="3 2"/>
          <path d="M -38 -18 Q 0 -4 38 -18" fill="none" stroke="#B91C1C" stroke-width="1.6"/>
          <path d="M -38 18 Q 0 4 38 18" fill="none" stroke="#B91C1C" stroke-width="1.6"/>
          <circle cx="0" cy="0" r="3.5" fill="#B91C1C"/>
          <text x="-42" y="48" font-size="9.5" font-weight="600" fill="#B91C1C">AC−B² &lt; 0 鞍点</text>
        </g>
        <text x="68" y="142" font-size="9" fill="#475569">二元函数驻点等高线判别</text>
      </svg>`,
      m8: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <line x1="25" y1="122" x2="235" y2="122" stroke="#94A3B8" stroke-width="1.2"/>
        <line x1="50" y1="16" x2="50" y2="136" stroke="#94A3B8" stroke-width="1.2"/>
        <path d="M 102 82 A 65 65 0 0 1 112 100 L 154 88 A 108 108 0 0 0 138 56 Z" fill="rgba(29,78,216,0.22)" stroke="#1D4ED8" stroke-width="1.8"/>
        <line x1="50" y1="122" x2="185" y2="24" stroke="#78350F" stroke-width="1.2" stroke-dasharray="3 2"/>
        <line x1="50" y1="122" x2="205" y2="75" stroke="#78350F" stroke-width="1.2" stroke-dasharray="3 2"/>
        <line x1="50" y1="122" x2="155" y2="18" stroke="#0891B2" stroke-width="1.2" stroke-dasharray="4 3"/>
        <text x="158" y="24" font-size="9" fill="#0891B2">y=x 对称</text>
        <text x="122" y="84" font-size="9.5" font-weight="700" fill="#1D4ED8">r dr dθ</text>
        <text x="172" y="96" font-size="9" fill="#475569">θ₁ → θ₂</text>
        <text x="18" y="144" font-size="9" fill="#B91C1C">极坐标换元莫漏雅可比因子 r</text>
      </svg>`,
      m9: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <rect x="16" y="16" width="228" height="30" rx="7" fill="#EFF6FF" stroke="#1D4ED8" stroke-width="1.2"/>
        <text x="130" y="35" text-anchor="middle" font-size="10.5" font-weight="700" fill="#78350F">AA* = A*A = |A|E ｜ |A*| = |A|ⁿ⁻¹</text>
        <rect x="16" y="58" width="70" height="58" rx="7" fill="#FFFBEB" stroke="#0891B2"/>
        <text x="51" y="78" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0891B2">r(A) = n</text>
        <text x="51" y="98" text-anchor="middle" font-size="9.5" fill="#1E293B">r(A*) = n</text>
        <rect x="95" y="58" width="70" height="58" rx="7" fill="#FFFBEB" stroke="#B45309"/>
        <text x="130" y="78" text-anchor="middle" font-size="9.5" font-weight="700" fill="#B45309">r(A) = n−1</text>
        <text x="130" y="98" text-anchor="middle" font-size="9.5" fill="#1E293B">r(A*) = 1</text>
        <rect x="174" y="58" width="70" height="58" rx="7" fill="#FEF2F2" stroke="#B91C1C"/>
        <text x="209" y="78" text-anchor="middle" font-size="9.5" font-weight="700" fill="#B91C1C">r(A) &lt; n−1</text>
        <text x="209" y="98" text-anchor="middle" font-size="9.5" fill="#1E293B">r(A*) = 0</text>
        <text x="130" y="138" text-anchor="middle" font-size="9.5" fill="#475569">伴随矩阵 A* 的秩三档分界图</text>
      </svg>`,
      m10: `<svg viewBox="0 0 260 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full">
        <rect width="260" height="150" fill="#ffffff"/>
        <ellipse cx="130" cy="70" rx="112" ry="54" fill="#F8FAFC" stroke="#64748B" stroke-width="1.3"/>
        <text x="130" y="29" text-anchor="middle" font-size="9.5" font-weight="700" fill="#475569">等价（r(A)=r(B)）</text>
        <ellipse cx="98" cy="78" rx="56" ry="34" fill="rgba(29,78,216,0.10)" stroke="#1D4ED8" stroke-width="1.5"/>
        <ellipse cx="162" cy="78" rx="56" ry="34" fill="rgba(109,40,217,0.10)" stroke="#0891B2" stroke-width="1.5"/>
        <text x="72" y="76" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1D4ED8">相似</text>
        <text x="72" y="89" text-anchor="middle" font-size="8.5" fill="#1D4ED8">λ同</text>
        <text x="188" y="76" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0891B2">合同</text>
        <text x="188" y="89" text-anchor="middle" font-size="8.5" fill="#0891B2">(p,q)同</text>
        <text x="130" y="75" text-anchor="middle" font-size="9" font-weight="700" fill="#B91C1C">实对称</text>
        <text x="130" y="88" text-anchor="middle" font-size="8.5" fill="#B91C1C">正交阵Q</text>
        <text x="130" y="141" text-anchor="middle" font-size="9" fill="#78350F">实对称阵相似必合同 · 正定 ⇔ 顺序主子式全&gt;0</text>
      </svg>`
    };

    function openSignalPdfGalleryViewer(item, idx) {
      const pages = item.pdfPages || [];
      const cur = pages[idx];
      if (!cur || !SIGNAL_PDF_PAGES[cur.key]) return;
      document.getElementById("viewerFileTitle").textContent = `${item.title} · ${cur.label}（${idx + 1} / ${pages.length}）`;
      const navBtns = pages.length > 1
        ? `<div class="flex items-center justify-center gap-3 pb-3">
             <button type="button" id="btnSigPrevPage" class="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold ${idx === 0 ? "opacity-40" : ""}">← 上一页</button>
             <span class="text-xs text-slate-200 tabular-nums">${idx + 1} / ${pages.length}</span>
             <button type="button" id="btnSigNextPage" class="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold ${idx === pages.length - 1 ? "opacity-40" : ""}">下一页 →</button>
           </div>`
        : "";
      document.getElementById("viewerBody").innerHTML = `
        <div class="flex flex-col items-center w-full max-w-3xl">
          ${navBtns}
          <img src="${SIGNAL_PDF_PAGES[cur.key]}" alt="${escapeHtml(cur.label)}" class="w-full max-h-[80vh] object-contain rounded-xl bg-white shadow-2xl" />
        </div>
      `;
      const prevBtn = document.getElementById("btnSigPrevPage");
      const nextBtn = document.getElementById("btnSigNextPage");
      if (prevBtn) prevBtn.addEventListener("click", () => { if (idx > 0) openSignalPdfGalleryViewer(item, idx - 1); });
      if (nextBtn) nextBtn.addEventListener("click", () => { if (idx < pages.length - 1) openSignalPdfGalleryViewer(item, idx + 1); });
      document.getElementById("fileViewerModal").classList.remove("hidden");
    }

    var toastTimer = null;
    function showToast(msg) {
      const el = document.getElementById("toastEl");
      const txt = document.getElementById("toastText");
      txt.textContent = msg;
      el.classList.remove("opacity-0");
      el.classList.add("opacity-100");
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el.classList.remove("opacity-100");
        el.classList.add("opacity-0");
      }, 2400);
    }

    function daysBetween(dateA, dateB) {
      const a = new Date(dateA + "T00:00:00");
      const b = new Date(dateB + "T00:00:00");
      return Math.round((b - a) / 86400000);
    }

    function escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    // ==================== PROGRESS & STREAK CALCULATIONS ====================
    function getDayProgress(dateStr) {
      const rec = SCHEDULE_MAP[dateStr];
      if (!rec) return { done: 0, total: 0, pct: 0 };
      const customList = (appState.customTasks && Array.isArray(appState.customTasks[dateStr])) ? appState.customTasks[dateStr] : [];
      const skipped = ((appState.skippedTasks || {})[dateStr] || []);
      const vocabScheduled = !!DailyWords.calendar(dateStr);
      const total = rec.tasks.filter(t => skipped.indexOf(t.id) === -1).length + customList.length + Number(vocabScheduled);
      const dayChecks = appState.checkins[dateStr] || {};
      let done = vocabScheduled && dayChecks.vocab6026?.done ? 1 : 0;
      rec.tasks.forEach(t => {
        if (skipped.indexOf(t.id) !== -1) return;
        if (dayChecks[t.id] && dayChecks[t.id].done) done += 1;
      });
      customList.forEach(ct => {
        if (ct && ct.done) done += 1;
      });
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;
      return { done, total, pct };
    }

    function computeStats() {
      let totalCompletedDays = 0;
      let partialOrFullDays = 0;
      let mathDays = 0, signalDays = 0, englishDays = 0, politicsDays = 0, reviewDays = 0;

      SCHEDULE_DATA.forEach(d => {
        const dc = appState.checkins[d.date] || {};
        let dayDone = 0;
        d.tasks.forEach(t => {
          if (dc[t.id] && dc[t.id].done) {
            dayDone += 1;
            if (t.id === "math") mathDays += 1;
            else if (t.id === "signal") signalDays += 1;
            else if (t.id === "english") englishDays += 1;
            else if (t.id === "politics") politicsDays += 1;
            else if (t.id === "review") reviewDays += 1;
          }
        });
        const hasWords = !!DailyWords.calendar(d.date);
        if (hasWords && dc.vocab6026?.done) {
          dayDone++;
          if (!dc.english?.done) englishDays++;
        }
        if (dayDone > 0) partialOrFullDays += 1;
        if (dayDone === d.tasks.length + Number(hasWords) && dayDone > 0) totalCompletedDays += 1;
      });

      // Compute current streak ending at selectedDate or latest checked day
      let streak = 0;
      let idx = SCHEDULE_DATA.findIndex(d => d.date === appState.selectedDate);
      if (idx < 0) idx = 0;
      // If selected day has >=1 check-in, count backwards from it; else count backwards from yesterday
      const selProg = getDayProgress(SCHEDULE_DATA[idx].date);
      let cursor = selProg.done > 0 ? idx : idx - 1;
      while (cursor >= 0) {
        if (getDayProgress(SCHEDULE_DATA[cursor].date).done > 0 || v65IsRestDay(SCHEDULE_DATA[cursor].date)) {
          streak += 1;
          cursor -= 1;
        } else {
          break;
        }
      }

      return {
        totalCompletedDays,
        partialOrFullDays,
        streak,
        mathDays,
        signalDays,
        englishDays,
        politicsDays,
        reviewDays
      };
    }

    // ==================== SUBJECT STYLING HELPERS ====================
    function getSubjectStyle(task) {
      if (task.is_exam) {
        return {
          bar: "subject-bar-exam",
          pillBg: "bg-[#FFFBEB] text-[#78350F] border-[#FDE68A]",
          timeColor: "text-[#78350F]"
        };
      }
      switch (task.id) {
        case "math":
          return { bar: "subject-bar-math", pillBg: "bg-blue-50 text-[#1D4ED8] border-blue-200", timeColor: "text-[#1D4ED8]" };
        case "signal":
          return { bar: "subject-bar-signal", pillBg: "bg-cyan-50 text-[#0891B2] border-cyan-200", timeColor: "text-[#0891B2]" };
        case "english":
          return { bar: "subject-bar-english", pillBg: "bg-amber-50 text-[#B45309] border-amber-200", timeColor: "text-[#B45309]" };
        case "politics":
          return { bar: "subject-bar-politics", pillBg: "bg-sky-50 text-[#0891B2] border-sky-200", timeColor: "text-[#0891B2]" };
        default:
          return { bar: "subject-bar-review", pillBg: "bg-slate-100 text-slate-700 border-slate-200", timeColor: "text-slate-600" };
      }
    }

    // ==================== LIVE CURRENT TIME-SLOT DETECTION ====================
    function parseTaskIntervals(timeRange) {
      const intervals = [];
      const re = /(\d{1,2}):(\d{2})\s*[-–—~]\s*(\d{1,2}):(\d{2})/g;
      let m;
      while ((m = re.exec(String(timeRange || ""))) !== null) {
        const start = Number(m[1]) * 60 + Number(m[2]);
        const end = Number(m[3]) * 60 + Number(m[4]);
        if (end > start) intervals.push({ start, end });
      }
      return intervals;
    }

    function getLiveSlotInfo(rec) {
      if (!rec) return null;
      const realToday = getRealTodayIso();
      if (rec.date !== realToday) return null;
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      const clockStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      let activeTask = null;
      let activeInterval = null;
      let nextTask = null;
      let nextStart = Infinity;

      rec.tasks.forEach(t => {
        const ivs = parseTaskIntervals(t.time_range);
        ivs.forEach(iv => {
          if (nowMin >= iv.start && nowMin < iv.end) {
            activeTask = t;
            activeInterval = iv;
          } else if (iv.start > nowMin && iv.start < nextStart) {
            nextStart = iv.start;
            nextTask = t;
          }
        });
      });

      return { clockStr, nowMin, activeTask, activeInterval, nextTask, nextStart };
    }

    function parseSegmentLabels(timeRange) {
      const labels = [];
      const re = /(\d{1,2}:\d{2}\s*[-–—~]\s*\d{1,2}:\d{2})/g;
      let m;
      while ((m = re.exec(String(timeRange || ""))) !== null) {
        labels.push(m[1].replace(/\s+/g, ""));
      }
      return labels;
    }

    function fmtRemainMin(mins) {
      if (mins <= 0) return "即将结束";
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      if (h > 0 && m > 0) return `${h}小时${m}分钟`;
      if (h > 0) return `${h}小时`;
      return `${m}分钟`;
    }

