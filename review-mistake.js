    // ==================== V70 周重排 / 知识热力图 / 逐题失分 / 数据快照 ====================
    const V70_LOCK_KEY = "kaoyan28_locks_v70";
    const V70_CAP_HOURS = 9;
    const V70_MATH_CH = [
      ["函数极限连续", ["极限", "连续", "无穷小", "函数"]],
      ["一元微分", ["导数", "微分", "中值定理", "泰勒", "洛必达", "极值", "单调"]],
      ["一元积分", ["不定积分", "定积分", "积分", "原函数", "换元", "分部"]],
      ["多元微分", ["多元", "偏导", "全微分", "梯度", "方向导数"]],
      ["二重积分", ["二重积分", "重积分", "极坐标"]],
      ["微分方程", ["微分方程", "通解", "特解", "一阶线性"]],
      ["行列式", ["行列式", "余子式", "代数余子式"]],
      ["矩阵", ["矩阵", "秩", "初等变换", "逆矩阵"]],
      ["向量", ["向量", "线性相关", "线性无关", "极大无关组"]],
      ["线性方程组", ["方程组", "基础解系", "解的结构"]],
      ["特征值", ["特征值", "特征向量", "相似对角化", "相似"]],
      ["二次型", ["二次型", "正定", "合同"]]
    ];
    const V70_SIGNAL_CH = [
      ["第1章 信号与系统概述", ["1.1", "1.2", "1.3", "1.4", "阶跃", "冲激", "信号运算"]],
      ["第2章 连续系统时域", ["2.1", "2.2", "2.3", "2.4", "2.5", "2.6", "卷积", "微分方程", "时域"]],
      ["第3章 傅里叶变换", ["3.1", "3.2", "3.3", "3.4", "3.5", "傅里叶", "频谱", "频域"]],
      ["第4章 拉普拉斯变换", ["4.1", "4.2", "4.3", "4.4", "拉普拉斯", "s域", "逆变换"]],
      ["第5章 离散系统时域", ["5.1", "5.2", "5.3", "5.4", "离散", "差分", "抽样"]],
      ["第6章 z变换", ["6.1", "6.2", "6.3", "z变换", "z域"]],
      ["第7章 系统函数与频响", ["7.1", "7.2", "7.3", "7.4", "系统函数", "频率响应", "稳定性"]],
      ["第8章 状态变量分析", ["8.1", "8.2", "8.3", "状态变量", "状态方程"]]
    ];
    const V70_SUB_CHAPTERS = {
      math: V70_MATH_CH.map(x => x[0]),
      signal: V70_SIGNAL_CH.map(x => x[0]),
      politics: ["马原", "毛中特", "史纲", "思修法基", "时政"],
      english: ["完形", "阅读", "新题型", "翻译", "作文"]
    };

    function v70Hours(txt) {
      const s = String(txt || "");
      let m = s.match(/(\d+)\s*h\s*(\d+)?\s*m/i);
      if (m) return Number(m[1]) + (m[2] ? Number(m[2]) / 60 : 0);
      m = s.match(/(\d+(?:\.\d+)?)\s*h/i);
      if (m) return Number(m[1]);
      m = s.match(/(\d+)\s*min/i);
      if (m) return Number(m[1]) / 60;
      return 0;
    }
    function v70Locks() { return v68LS(V70_LOCK_KEY, []); }
    function v70IsLocked(date) { return v70Locks().indexOf(date) !== -1; }
    function v70ToggleLock(date) {
      const arr = v70Locks();
      const i = arr.indexOf(date);
      if (i === -1) arr.push(date); else arr.splice(i, 1);
      v68LSSet(V70_LOCK_KEY, arr);
      v70RenderRebalance();
    }
    function v70WeekDates(date) {
      if (!date) date = getRealTodayIso();
      const ws = v69WeekStart(date);
      const out = [];
      for (let i = 0; i < 7; i++) out.push(v69DateAdd(ws, i));
      return out;
    }
    function v70RemainingHours(date) {
      const rec = SCHEDULE_MAP[date];
      if (!rec) return 0;
      const skipped = (appState.skippedTasks && appState.skippedTasks[date]) || [];
      let used = 0;
      (rec.tasks || []).forEach(t => {
        if (skipped.indexOf(t.id) !== -1) return;
        const ck = appState.checkins[date] && appState.checkins[date][t.id];
        if (ck && ck.done) return;
        used += v70Hours(t.duration);
      });
      ((appState.customTasks && appState.customTasks[date]) || []).forEach(t => {
        if (!t.done) used += v70Hours(t.duration);
      });
      return Math.max(0, V70_CAP_HOURS - used);
    }
    function v70BacklogTasks() {
      const today = getRealTodayIso();
      const ws = v69WeekStart(today);
      const out = [];
      for (let i = 0; i < 7; i++) {
        const date = v69DateAdd(ws, i);
        if (date >= today) break;
        if (v70IsLocked(date) || v65IsRestDay(date)) continue;
        const rec = SCHEDULE_MAP[date];
        if (!rec) continue;
        const skipped = (appState.skippedTasks && appState.skippedTasks[date]) || [];
        (rec.tasks || []).forEach(t => {
          if (t.subject !== "考研数学" && t.subject !== "西大844信号与系统") return;
          if (t.is_exam) return;
          if (skipped.indexOf(t.id) !== -1) return;
          const ck = appState.checkins[date] && appState.checkins[date][t.id];
          if (ck && ck.done) return;
          out.push({ date: date, id: t.id, subject: t.subject, title: t.title, duration: t.duration, hours: v70Hours(t.duration) });
        });
      }
      return out;
    }
    function v70FindSlot(item, fromDate) {
      const candidates = [];
      const wsDates = v70WeekDates(fromDate);
      wsDates.forEach(d => { if (d >= fromDate) candidates.push(d); });
      for (let i = 1; i <= 7; i++) candidates.push(v69DateAdd(fromDate, i));
      for (let pass = 0; pass < 2; pass++) {
        for (const d of candidates) {
          if (!SCHEDULE_MAP[d]) continue;
          if (v70IsLocked(d) || v65IsRestDay(d)) continue;
          if (v70RemainingHours(d) < item.hours) continue;
          const hasSame = (SCHEDULE_MAP[d].tasks || []).some(t => t.subject === item.subject && !((appState.skippedTasks[d] || []).indexOf(t.id) !== -1))
            || (((appState.customTasks || {})[d] || []).some(t => t.subject === item.subject));
          if (pass === 0 && hasSame) continue;
          return d;
        }
      }
      return null;
    }
    function v70RebalanceWeek() {
      const backlog = v70BacklogTasks();
      if (!backlog.length) { showToast("本周没有落下的数学/信号任务，不用重排"); return; }
      v53TakeSnap(false);
      const today = getRealTodayIso();
      let moved = 0, failed = 0;
      backlog.forEach(item => {
        const target = v70FindSlot(item, today);
        if (!target) { failed++; return; }
        if (!appState.skippedTasks[item.date]) appState.skippedTasks[item.date] = [];
        if (appState.skippedTasks[item.date].indexOf(item.id) === -1) appState.skippedTasks[item.date].push(item.id);
        if (!appState.customTasks[target]) appState.customTasks[target] = [];
        appState.customTasks[target].push({
          id: "ctv70_" + Date.now().toString(36) + "_" + moved,
          subject: item.subject,
          title: "【重排】" + item.title,
          timeRange: "",
          duration: item.duration,
          done: false,
          rebalanceFrom: item.date
        });
        moved++;
      });
      saveState();
      v70RenderRebalance();
      try { renderTodayView(); } catch (e) {}
      showToast("已重排 " + moved + " 项" + (failed ? "，" + failed + " 项没找到空档（保留原状）" : "") + "；已先存快照");
    }
    const V70_CIRCUIT_FORMULAS = [
      ["KCL / KVL", "KCL：节点电流代数和为 0（流出为正）；KVL：回路电压代数和为 0。"],
      ["串联 / 并联", "串联 R=R1+R2，分压按阻值；并联 1/R=1/R1+1/R2，分流按电导。"],
      ["Y-Δ 变换", "Δ→Y：R1=R12·R31/(R12+R23+R31)，其余轮换；Y→Δ 为对偶式。"],
      ["电源等效", "理想电压源串电阻 ↔ 电流源并电阻，Is=Us/R，方向由正极指向负极。"],
      ["节点电压法", "自电导乘本节点电压减互电导乘邻节点电压等于流入电流源代数和。"],
      ["叠加定理", "每个独立源单独作用，其余电压源短路、电流源开路，响应代数相加。"],
      ["戴维南定理", "开路求 Uoc，除源求 Req，等效为 Uoc 串 Req；最大功率 RL=Req。"],
      ["诺顿定理", "短路求 Isc，除源求 Req，等效为 Isc 并 Req。"],
      ["最大功率", "RL=Req 时 Pmax=Uoc²/(4Req)；匹配只对线性电阻网络成立。"],
      ["理想运放", "虚短 u+=u-；虚断 i+=i-=0；线性区配合节点法列方程。"],
      ["电容电感", "iC=Cdu/dt，uL=Ldi/dt；储能 W=½Cu²、½Li²，状态量不能跃变。"],
      ["一阶三要素", "f(t)=f(∞)+[f(0+)-f(∞)]e^(-t/τ)，τ=RC 或 L/R。"],
      ["二阶电路", "特征根 s1,2=-α±√(α²-ω0²)，过阻尼/临界/欠阻尼按判别式分。"],
      ["相量法", "正弦量→相量，Z=R+jX，Y=G+jB；V=ZI，相量运算只对同频率有效。"],
      ["正弦功率", "S=VI*，P=UIcosφ，Q=UIsinφ；功率因数提高靠并联合适电容。"],
      ["谐振", "串联谐振 ω0=1/√(LC)，Z=R 最小、电流最大；Q=ω0L/R。"],
      ["互感", "u1=L1di1/dt+Mdi2/dt；同名端同进同出取正，异名端取负。"],
      ["理想变压器", "u1/u2=n，i1/i2=-1/n，Zin=n²ZL；不耗能、不储磁。"],
      ["拉氏 s 域", "L[f']=sF(s)-f(0-)，阻抗 sL、1/(sC)；初值定理与终值定理注意条件。"],
      ["二端口", "Z 参数 V1=Z11I1+Z12I2；Y 参数 I=YV；H 参数混合；ABCD 级联相乘。"],
      ["三相电路", "星形/三角形线电压与相电压关系 √3 倍、相位差 30°；对称三相 P=√3UIcosφ。"],
      ["非正弦周期", "傅里叶分解后各次谐波单独用相量法，功率为各次功率之和。"],
      ["状态方程", "x'=Ax+Bu，y=Cx+Du；状态变量取独立储能元件变量。"],
      ["均匀传输线", "特性阻抗 Zc=√(L/C)，传播常数 γ=√(ZY)，无畸变条件 R/L=G/C。"]
    ];
    const v70CUi = {
      formulaMasked: false, formulaOnlyWeak: false, formulaQuery: "",
      mistFilter: "all",
      mock: { len: 120, left: 7200, run: false, tid: null }
    };
    function v70IsoPlus(iso, n) {
      const d = new Date(String(iso || getRealTodayIso()) + "T00:00:00");
      if (isNaN(d.getTime())) return getRealTodayIso();
      d.setDate(d.getDate() + Number(n || 0));
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function v70ScorePct(score) {
      const s = String(score || "").replace(/\s/g, "").replace("%", "");
      const m = s.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
      if (m && Number(m[2]) > 0) return Math.max(0, Math.min(100, Math.round(Number(m[1]) * 100 / Number(m[2]))));
      const n = Number(s);
      return isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : null;
    }
    function v70ChapterDiag(st) {
      const today = getRealTodayIso();
      return V68_QIU.map(c => {
        const key = "q" + c[0], on = !!st.chapters[key];
        const qs = (st.quizzes || []).filter(q => q.ch === c[0]);
        const pcts = qs.map(q => v70ScorePct(q.score)).filter(x => x !== null);
        const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null;
        const mk = (st.rmistakes || []).filter(m => m.ch === c[0]);
        const openMk = mk.filter(m => m.status !== "done").length;
        const due = mk.filter(m => m.status !== "done" && m.next && m.next <= today).length;
        let state = !on ? "todo" : "ok";
        if ((avg !== null && avg < 60) || openMk >= 2) state = "weak";
        else if ((avg !== null && avg < 80) || openMk === 1 || due > 0) state = "mid";
        const weight = (state === "weak" ? 100 : state === "mid" ? 40 : 0) + (avg !== null ? (100 - avg) * 0.35 : 0) + openMk * 10 + (on ? 0 : 15);
        return { c, on, avg, quizN: qs.length, mk: mk.length, openMk, due, state, weight };
      });
    }
    function v70FormulaApply() {
      const list = document.getElementById("v70FormulaList");
      if (!list) return;
      const q = String(v70CUi.formulaQuery || "").trim().toLowerCase();
      let shown = 0, weak = 0;
      list.classList.toggle("is-masking", !!v70CUi.formulaMasked);
      list.querySelectorAll("details").forEach(d => {
        const idx = Number(d.dataset.v70Formula);
        const marked = !!(d.dataset.mark === "weak");
        if (marked) weak++;
        const matchQ = !q || String(d.dataset.q || "").indexOf(q) !== -1;
        const matchW = !v70CUi.formulaOnlyWeak || marked;
        const show = matchQ && matchW;
        d.style.display = show ? "" : "none";
        if (show) shown++;
      });
      const cnt = document.getElementById("v70FormulaCount");
      if (cnt) cnt.textContent = "显示 " + shown + " / " + V70_CIRCUIT_FORMULAS.length + (weak ? " · 不熟 " + weak : "");
      const empty = document.getElementById("v70FormulaEmpty");
      if (empty) empty.style.display = shown ? "none" : "block";
    }
    function v70MockFmt(sec) {
      const s = Math.max(0, Math.round(Number(sec) || 0));
      return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    }
    function v70MockRender() {
      const m = v70CUi.mock;
      const clk = document.getElementById("v70MockClock");
      if (clk) clk.textContent = v70MockFmt(m.left);
      const btn = document.getElementById("v70MockToggle");
      if (btn) btn.textContent = m.run ? "暂停" : (m.left === m.len * 60 ? "开始" : "继续");
      const sel = document.getElementById("v70MockLen");
      if (sel && sel.value !== String(m.len)) sel.value = String(m.len);
      const state = document.getElementById("v70MockState");
      if (state) state.textContent = m.run ? "计时中" : (m.left === m.len * 60 ? "未开始" : "已暂停");
    }
    function v70MockSet(len) {
      const m = v70CUi.mock;
      if (m.tid) { clearInterval(m.tid); m.tid = null; }
      m.len = Number(len) || 120; m.left = m.len * 60; m.run = false;
      v70MockRender();
    }
    function v167SaveV70Mock() {
      const m = v70CUi.mock;
      try { localStorage.setItem("kaoyan28_v167_v70_timer", JSON.stringify({ len: m.len, left: m.left, run: m.run, endAt: m.endAt || null })); } catch (e) {}
    }
    function v167V70MockTick() {
      const m = v70CUi.mock;
      if (!m.run || !m.endAt) return;
      m.left = Math.max(0, Math.ceil((m.endAt - Date.now()) / 1000));
      if (m.left <= 0) {
        m.left = 0; m.run = false; m.endAt = null;
        if (m.tid) { clearInterval(m.tid); m.tid = null; }
        v167SaveV70Mock();
        v70MockRender();
        showToast("模考计时结束，停笔复盘");
      } else v70MockRender();
    }
    function v70MockToggle() {
      const m = v70CUi.mock;
      if (m.run) {
        v167V70MockTick();
        m.run = false; m.endAt = null;
        if (m.tid) { clearInterval(m.tid); m.tid = null; }
        v167SaveV70Mock();
        v70MockRender();
        return;
      }
      if (m.left <= 0) m.left = m.len * 60;
      m.run = true;
      m.endAt = Date.now() + m.left * 1000;
      v167SaveV70Mock();
      m.tid = setInterval(v167V70MockTick, 500);
      v70MockRender();
    }
    function v70MockReset() {
      const m = v70CUi.mock;
      if (m.tid) { clearInterval(m.tid); m.tid = null; }
      m.left = m.len * 60; m.run = false; m.endAt = null;
      v167SaveV70Mock();
      v70MockRender();
    }
    function v70MockElapsedMin() {
      const m = v70CUi.mock;
      if (m.left >= m.len * 60) return 0;
      return Math.max(1, Math.round((m.len * 60 - m.left) / 60));
    }
    function v70SetMistStatus(id, status) {
      const st = v70CircuitState();
      const m = st.rmistakes.find(x => x.id === id);
      if (!m) return;
      m.status = m.status === status ? "todo" : status;
      m.updatedAt = getRealTodayIso();
      if (m.status === "redo") m.next = v70IsoPlus(m.updatedAt, 3);
      else if (m.status === "done") { m.doneAt = m.updatedAt; m.next = ""; }
      else m.next = v70IsoPlus(m.updatedAt, 1);
      v68LSSet("kaoyan28_retest_v68", st);
      v70RerenderRetestKeepScroll();
    }
    function v70CircuitState() {
      const st = v68RetestState();
      st.chapters = st.chapters && typeof st.chapters === "object" ? st.chapters : {};
      st.exams = Array.isArray(st.exams) ? st.exams : [];
      st.quizzes = Array.isArray(st.quizzes) ? st.quizzes : [];
      st.rmistakes = Array.isArray(st.rmistakes) ? st.rmistakes : [];
      st.formulaMarks = st.formulaMarks && typeof st.formulaMarks === "object" ? st.formulaMarks : {};
      const today = getRealTodayIso();
      st.rmistakes.forEach(m => {
        if (!m.status || ["todo", "redo", "done"].indexOf(m.status) === -1) m.status = "todo";
        if (!m.date) m.date = today;
        if (!m.created) m.created = m.date;
        if (!m.next && m.status !== "done") m.next = v70IsoPlus(m.created, 3);
      });
      if (st.hu) delete st.hu;
      return st;
    }
    function v70AddRetQuiz() {
      const date = ((document.getElementById("v70QuizDate") || {}).value || getRealTodayIso());
      const ch = ((document.getElementById("v70QuizCh") || {}).value || "");
      const score = ((document.getElementById("v70QuizScore") || {}).value || "").trim();
      const note = ((document.getElementById("v70QuizNote") || {}).value || "").trim();
      if (!score) { showToast("先填自测得分，如 18/20"); return; }
      const st = v70CircuitState();
      st.quizzes.push({ id: "cq_" + Date.now(), date: date, ch: ch, score: score, note: note });
      v68LSSet("kaoyan28_retest_v68", st);
      const el = document.getElementById("v70QuizScore"); if (el) el.value = "";
      const e2 = document.getElementById("v70QuizNote"); if (e2) e2.value = "";
      v70RerenderRetestKeepScroll();
      showToast("已记录章节自测");
    }
    function v70DelRetQuiz(id) {
      const st = v70CircuitState();
      st.quizzes = st.quizzes.filter(x => x.id !== id);
      v68LSSet("kaoyan28_retest_v68", st);
      v70RerenderRetestKeepScroll();
    }
    function v70AddRetMistake() {
      const ch = ((document.getElementById("v70RetMistCh") || {}).value || "");
      const text = ((document.getElementById("v70RetMistText") || {}).value || "").trim();
      const why = ((document.getElementById("v70RetMistWhy") || {}).value || "").trim();
      const next = ((document.getElementById("v70RetMistNext") || {}).value || "").trim();
      if (!text) { showToast("先写一条电路错题或易错点"); return; }
      const st = v70CircuitState();
      const today = getRealTodayIso();
      st.rmistakes.push({ id: "cm_" + Date.now(), ch: ch, text: text, why: why, date: today, created: today, status: "todo", next: next || v70IsoPlus(today, 3) });
      v68LSSet("kaoyan28_retest_v68", st);
      const el = document.getElementById("v70RetMistText"); if (el) el.value = "";
      const e2 = document.getElementById("v70RetMistWhy"); if (e2) e2.value = "";
      v70RerenderRetestKeepScroll();
      showToast("已加入电路错题本");
    }
    function v70DelRetMistake(id) {
      const st = v70CircuitState();
      st.rmistakes = st.rmistakes.filter(x => x.id !== id);
      v68LSSet("kaoyan28_retest_v68", st);
      v70RerenderRetestKeepScroll();
    }

    function v70RenderRebalance() {
      const box = document.getElementById("v70RebalanceCard");
      if (!box) return;
      const today = getRealTodayIso();
      const dates = v70WeekDates(today);
      const backlog = v70BacklogTasks();
      const locks = v70Locks();
      const chips = dates.map(d => {
        const lock = v70IsLocked(d);
        const day = d.slice(5);
        const isToday = d === today;
        return '<button type="button" data-v70-lock="' + d + '" class="px-2 py-1 rounded-lg border text-[10px] font-semibold ' + (lock ? "opacity-80" : "") + '" style="border-color:' + (lock ? "#CBD5E1" : "#A5F3FC") + ';background:' + (lock ? "#F1F5F9" : "#FFFFFF") + ';color:' + (lock ? "#64748B" : "#0E7490") + '">'
          + (lock ? "🔒 " : "") + day + (isToday ? " 今天" : "") + '</button>';
      }).join("");
      const hours = dates.map(d => { const h = v70RemainingHours(d); return d.slice(5) + " " + h.toFixed(1) + "h"; }).join(" · ");
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold" style="color:#0E7490">🧩 整周自动重排</h2>'
        + '<p class="text-[11px] mt-0.5" style="color:#0891B2">把本周一~昨天没完成的数学/信号，按每天 9h 上限塞进后面的空档；锁定的日子不动</p></div>'
        + '<button type="button" data-v70-act="rebalance" class="px-3 py-1.5 rounded-xl text-[11px] font-bold" style="background:#0891B2;color:#ECFEFF">一键重排本周</button></div>'
        + '<div class="flex flex-wrap gap-1.5">' + chips + '</div>'
        + '<div class="text-[10px] text-slate-500">点击日期可锁定/解锁。本周剩余容量：' + hours + '</div>'
        + '<div class="rounded-xl bg-white/80 border border-cyan-200 p-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">'
        + '<span class="mr-3">本周落下 <b class="tabular-nums" style="color:#B45309">' + backlog.length + '</b> 项</span>'
        + '<span class="mr-3">已锁 <b class="tabular-nums" style="color:#0E7490">' + locks.filter(d => d >= dates[0] && d <= dates[6]).length + '</b> 天</span>'
        + '<span class="text-[10px] text-slate-400">重排前会自动存一份快照，可在下方数据安全卡回滚</span></div>';
    }

    function v70MathGroup(text) {
      const t = String(text || "");
      for (const [name, kws] of V70_MATH_CH) {
        if (kws.some(k => t.indexOf(k) !== -1)) return name;
      }
      return null;
    }
    function v70SignalGroup(text) {
      const t = String(text || "");
      const m = t.match(/([1-8])\.(\d+)/);
      if (m) return V70_SIGNAL_CH[Number(m[1]) - 1][0];
      for (const [name, kws] of V70_SIGNAL_CH) {
        if (kws.some(k => t.indexOf(k) !== -1)) return name;
      }
      return null;
    }
    function v70CalcHeat() {
      const groups = {};
      V70_MATH_CH.forEach(x => { groups["考研数学|" + x[0]] = { sub: "math", name: x[0], total: 0, done: 0, planH: 0, doneH: 0, mk: 0, lost: 0, qn: 0 }; });
      V70_SIGNAL_CH.forEach(x => { groups["西大844信号与系统|" + x[0]] = { sub: "signal", name: x[0], total: 0, done: 0, planH: 0, doneH: 0, mk: 0, lost: 0, qn: 0 }; });
      Object.keys(SCHEDULE_MAP).forEach(date => {
        const rec = SCHEDULE_MAP[date];
        const skipped = (appState.skippedTasks && appState.skippedTasks[date]) || [];
        (rec.tasks || []).forEach(t => {
          if (t.is_exam) return;
          if (t.subject !== "考研数学" && t.subject !== "西大844信号与系统") return;
          if (skipped.indexOf(t.id) !== -1) return;
          const ch = t.subject === "考研数学" ? v70MathGroup(t.title + " " + (t.detail || "")) : v70SignalGroup(t.title + " " + (t.detail || ""));
          if (!ch) return;
          const g = groups[t.subject + "|" + ch];
          if (!g) return;
          const h = v70Hours(t.duration);
          g.total++; g.planH += h;
          const ck = appState.checkins[date] && appState.checkins[date][t.id];
          if (ck && ck.done) { g.done++; g.doneH += h; }
        });
      });
      (appState.mistakes || []).forEach(m => {
        if (m.subject !== "考研数学" && m.subject !== "西大844信号与系统") return;
        const ch = m.subject === "考研数学" ? v70MathGroup(m.title + " " + (m.note || "")) : v70SignalGroup(m.title + " " + (m.note || ""));
        if (!ch) return;
        const g = groups[m.subject + "|" + ch];
        if (g) g.mk++;
      });
      Object.keys(appState.exams || {}).forEach(date => {
        const day = appState.exams[date] || {};
        ["math", "signal"].forEach(subId => {
          const rec = day[subId];
          if (!rec || !Array.isArray(rec.qItems)) return;
          const subName = subId === "math" ? "考研数学" : "西大844信号与系统";
          rec.qItems.forEach(q => {
            const g = groups[subName + "|" + q.ch];
            if (!g) return;
            g.qn++;
            g.lost += Math.max(0, Number(q.max || 0) - Number(q.got || 0));
          });
        });
      });
      return groups;
    }
    function v70HeatCell(g) {
      const pct = g.total ? Math.round(g.done / g.total * 100) : null;
      const color = pct === null ? ["#F8FAFC", "#94A3B8", "#E2E8F0"] : pct >= 85 ? ["#ECFEFF", "#0E7490", "#A5F3FC"] : pct >= 60 ? ["#FFFBEB", "#B45309", "#FDE68A"] : ["#FFF7ED", "#C2410C", "#FED7AA"];
      return '<div class="rounded-xl border p-2.5" style="background:' + color[0] + ';border-color:' + color[2] + '">'
        + '<div class="flex items-start justify-between gap-1"><div class="text-[11px] font-bold min-w-0" style="color:' + color[1] + '">' + escapeHtml(g.name) + '</div>'
        + '<span class="text-[10px] font-black tabular-nums shrink-0" style="color:' + color[1] + '">' + (pct === null ? "—" : pct + "%") + '</span></div>'
        + '<div class="text-[10px] text-slate-500 mt-1 leading-snug">计划 ' + g.total + ' 项 · 完成 ' + g.done + ' · ' + g.planH.toFixed(1) + 'h</div>'
        + '<div class="text-[10px] text-slate-500 leading-snug">错题 ' + g.mk + ' · 逐题失分 ' + (g.lost ? Number(g.lost.toFixed(1)) : 0) + '</div></div>';
    }
    function v70RenderHeatmap() {
      const box = document.getElementById("v70HeatmapCard");
      if (!box) return;
      const focus = appState.activeTab === "subjects" ? activeSubjectHub : null;
      if (focus === "english" || focus === "politics") {
        box.classList.add("hidden");
        box.innerHTML = "";
        return;
      }
      if (typeof activeSubjectSection === "undefined" || activeSubjectSection === "all") box.classList.remove("hidden"); else box.classList.add("hidden");
      const gs = v70CalcHeat();
      const math = V70_MATH_CH.map(x => gs["考研数学|" + x[0]]);
      const signal = V70_SIGNAL_CH.map(x => gs["西大844信号与系统|" + x[0]]);
      const prefix = focus === "math" ? "考研数学|" : focus === "signal" ? "西大844信号与系统|" : "";
      const weak = Object.keys(gs).filter(k => !prefix || k.startsWith(prefix)).map(k => gs[k]).filter(g => g.total).sort((a, b) => (a.done / a.total) - (b.done / b.total)).slice(0, 3);
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold text-slate-700">🗺 知识点掌握热力图</h2>'
        + '<p class="text-[11px] text-slate-500 mt-0.5">按计划任务勾选、错题、逐题失分自动汇总；颜色越浅越稳，橙色优先补</p></div>'
        + '<span class="text-[10px] text-slate-400">数据源：391 天计划 + 错题本 + 逐题失分表</span></div>'
        + (weak.length ? '<div class="text-[11px] text-slate-600">优先补：' + weak.map(g => '<b style="color:#C2410C">' + escapeHtml(g.name) + '</b>（' + Math.round(g.done / g.total * 100) + '%）').join(" · ") + '</div>' : '')
        + ((!focus || focus === "math") ? '<div class="space-y-2"><div class="text-[11px] font-bold" style="color:#1D4ED8">考研数学 · 数二</div><div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">' + math.map(v70HeatCell).join("") + '</div></div>' : '')
        + ((!focus || focus === "signal") ? '<div class="space-y-2"><div class="text-[11px] font-bold" style="color:#0E7490">西大 844 信号与系统</div><div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">' + signal.map(v70HeatCell).join("") + '</div></div>' : '')
        + '<div class="flex flex-wrap gap-2 text-[10px] text-slate-500"><span>图例</span><span class="px-1.5 py-0.5 rounded" style="background:#ECFEFF;color:#0E7490">≥85% 稳</span><span class="px-1.5 py-0.5 rounded" style="background:#FFFBEB;color:#B45309">60–84% 补</span><span class="px-1.5 py-0.5 rounded" style="background:#FFF7ED;color:#C2410C">&lt;60% 优先</span></div>';
    }

    function v70ExamCtx(create) {
      const d = ((document.getElementById("examRecordDate") || {}).value || getRealTodayIso());
      const sub = ((document.getElementById("examRecordSubject") || {}).value || "math");
      let rec = appState.exams[d] && appState.exams[d][sub];
      if (!rec && !create) return { d: d, sub: sub, rec: { qItems: [] } };
      if (!rec) { if (!appState.exams[d]) appState.exams[d] = {}; rec = appState.exams[d][sub] = { score: null, corrected: false, note: "", qItems: [] }; }
      if (!Array.isArray(rec.qItems)) rec.qItems = [];
      return { d: d, sub: sub, rec: rec };
    }
    function v70RenderExamDetail() {
      const box = document.getElementById("v70ExamDetailCard");
      if (!box) return;
      const { d, sub, rec } = v70ExamCtx(false);
      const chs = V70_SUB_CHAPTERS[sub] || [];
      const subName = { math: "数学", signal: "844信号", politics: "政治", english: "英语" }[sub] || sub;
      const items = rec.qItems || [];
      const lost = items.reduce((a, q) => a + Math.max(0, Number(q.max || 0) - Number(q.got || 0)), 0);
      const byCh = {};
      items.forEach(q => { if (!byCh[q.ch]) byCh[q.ch] = 0; byCh[q.ch] += Math.max(0, Number(q.max || 0) - Number(q.got || 0)); });
      const weak = Object.keys(byCh).sort((a, b) => byCh[b] - byCh[a]).slice(0, 3);
      const list = items.slice(-20).reverse().map(q => {
        const inBank = (appState.mistakes || []).some(m => m.srcQId === q.id);
        return '<div class="flex items-center gap-2 py-1.5 border-b border-violet-100 last:border-0 text-[11px]">'
        + '<span class="font-bold tabular-nums shrink-0 w-8">' + escapeHtml(String(q.no || "?")) + '</span>'
        + '<div class="min-w-0 flex-1"><div class="font-semibold text-slate-700 truncate">' + escapeHtml(q.ch || "未归类") + '</div>'
        + '<div class="text-[10px] text-slate-400">' + (q.why ? escapeHtml(q.why) + ' · ' : "") + '满分 ' + q.max + ' / 得 ' + q.got + '</div></div>'
        + '<span class="shrink-0 font-bold tabular-nums" style="color:#C2410C">-' + Number((Number(q.max || 0) - Number(q.got || 0)).toFixed(1)) + '</span>'
        + '<button type="button" data-v77-q-to-mistake="' + q.id + '" ' + (inBank ? 'disabled' : '') + ' class="px-1.5 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ' + (inBank ? 'border-slate-200 bg-slate-50 text-slate-400' : 'border-amber-200 bg-amber-50 text-[#B45309] hover:bg-amber-100') + '">' + (inBank ? '已入库' : '入库') + '</button>'
        + '<button type="button" data-v70-act="del-q" data-v70-id="' + q.id + '" class="text-[10px] text-slate-400 hover:text-rose-500 shrink-0">删</button></div>';
      }).join("");
      const opts = chs.map(c => '<option value="' + c + '">' + c + '</option>').join("");
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold" style="color:#5B21B6">🧾 套卷逐题失分表</h2>'
        + '<p class="text-[11px] text-slate-500 mt-0.5">' + d + ' · ' + subName + '：每题记知识点和错因，自动汇总最该补的章节</p></div>'
        + '<span class="text-[11px] font-bold tabular-nums" style="color:#C2410C">已录 ' + items.length + ' 题 · 失分 ' + Number(lost.toFixed(1)) + '</span></div>'
        + '<div class="flex flex-wrap gap-1.5">'
        + '<input id="v70QNo" type="text" placeholder="题号" class="px-2 py-1.5 rounded-lg border border-violet-200 bg-white text-[11px]" style="flex:0 1 64px" />'
        + '<select id="v70QCh" class="px-2 py-1.5 rounded-lg border border-violet-200 bg-white text-[11px] min-w-0" style="flex:1 1 150px">' + opts + '</select>'
        + '<input id="v70QMax" type="number" min="0" step="0.5" placeholder="满分" class="px-2 py-1.5 rounded-lg border border-violet-200 bg-white text-[11px]" style="flex:0 1 64px" />'
        + '<input id="v70QGot" type="number" min="0" step="0.5" placeholder="得分" class="px-2 py-1.5 rounded-lg border border-violet-200 bg-white text-[11px]" style="flex:0 1 64px" />'
        + '<select id="v70QWhy" class="px-2 py-1.5 rounded-lg border border-violet-200 bg-white text-[11px]" style="flex:1 1 100px">'
        + '<option value="概念">概念</option><option value="计算">计算</option><option value="审题">审题</option><option value="时间">时间</option><option value="规范">规范</option><option value="其他">其他</option></select>'
        + '<button type="button" data-v70-act="add-q" class="px-3 py-1.5 rounded-lg text-[11px] font-bold" style="background:#6D28D9;color:#F5F3FF">+ 记一题</button></div>'
        + (items.length ? '<div class="max-h-60 overflow-y-auto">' + list + '</div>' : '<div class="py-3 text-center text-[11px] text-slate-400">还没录题：考完对着卷子，把丢分的题逐条记进来，填题号/章节/满分/得分。</div>')
        + (weak.length ? '<div class="rounded-xl bg-white/80 border border-violet-200 p-2.5 text-[11px] text-slate-600">优先专练：' + weak.map(c => '<b style="color:#6D28D9">' + escapeHtml(c) + '</b>（-' + Number(byCh[c].toFixed(1)) + '）').join(" · ") + '</div>' : '')
        + '<div class="text-[10px] text-slate-400">录分前先在左侧选好日期和科目；这里的记录会保存在该场考卷下，导出/Drive 备份会一起带上。</div>';
    }
    function v70AddQ() {
      const { d, sub, rec } = v70ExamCtx(true);
      const no = ((document.getElementById("v70QNo") || {}).value || "").trim() || String((rec.qItems || []).length + 1);
      const ch = ((document.getElementById("v70QCh") || {}).value || "").trim();
      const maxRaw = (document.getElementById("v70QMax") || {}).value;
      const gotRaw = (document.getElementById("v70QGot") || {}).value;
      const why = ((document.getElementById("v70QWhy") || {}).value || "");
      if (maxRaw === "" || gotRaw === "") { showToast("满分和得分都要填"); return; }
      const max = Number(maxRaw), got = Number(gotRaw);
      if (!isFinite(max) || !isFinite(got) || max <= 0 || got < 0 || got > max) { showToast("分数不合理：得分应在 0 到满分之间"); return; }
      rec.qItems.push({ id: "q_" + Date.now(), no: no, ch: ch, max: max, got: got, why: why });
      saveState();
      ["v70QNo", "v70QMax", "v70QGot"].forEach(x => { const el = document.getElementById(x); if (el) el.value = ""; });
      v70RenderExamDetail();
      try { v70RenderHeatmap(); } catch (e) {}
      try { v77RenderPaperReview(); } catch (e) {}
      showToast("已记录第 " + no + " 题，失分 " + Number((max - got).toFixed(1)));
    }
    function v70DelQ(id) {
      const { rec } = v70ExamCtx(true);
      rec.qItems = (rec.qItems || []).filter(q => q.id !== id);
      saveState();
      v70RenderExamDetail();
      try { v77RenderPaperReview(); } catch (e) {}
    }


    // ==================== RENDER: MISTAKE BANK & ARCHIVE ====================
    const TAG_STYLES = {
      "×": "bg-red-50 text-[#B91C1C] border-red-200",
      "△": "bg-amber-50 text-[#B45309] border-amber-200",
      "⭐": "bg-sky-50 text-[#0891B2] border-sky-200",
      "√": "bg-amber-50 text-amber-700 border-amber-200"
    };
    const TAG_LABELS = { "×": "× 错题", "△": "△ 算慢/看提示", "⭐": "⭐ 星标重点", "√": "√ 已熟" };
    const TAG_CYCLE = ["×", "△", "⭐", "√"];

    // ==================== v19: 间隔重复复习队列（1/2/4/7/15天） ====================
    const SR_INTERVALS = [1, 2, 4, 7, 15];
    function srAddDays(dateStr, n) {
      const d = new Date(dateStr + "T00:00:00");
      d.setDate(d.getDate() + n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }
    function srEnsure(m) {
      if (m.tag === "√") { m.srDue = null; return; }
      if (!m.srDue) { m.srStage = 0; m.srDue = srAddDays(m.date || appState.selectedDate, 1); }
      if (typeof m.srStage !== "number") m.srStage = 0;
    }
    function srInitAll() {
      let n = 0;
      appState.mistakes.forEach(m => { const before = m.srDue; srEnsure(m); if (m.srDue !== before) n++; });
      return n;
    }
    function srDueList(dateStr) {
      return appState.mistakes.filter(m => m.tag !== "√" && m.srDue && m.srDue <= dateStr)
        .sort((a, b) => (a.srDue || "").localeCompare(b.srDue || ""));
    }
    function srReview(m, ok, todayStr) {
      if (ok) {
        const next = (typeof m.srStage === "number" ? m.srStage : 0) + 1;
        if (next >= SR_INTERVALS.length) { m.tag = "√"; m.srDue = null; m.srStage = SR_INTERVALS.length; }
        else { m.srStage = next; m.srDue = srAddDays(todayStr, SR_INTERVALS[next]); }
      } else { m.srStage = 0; m.srDue = srAddDays(todayStr, 1); }
    }
    function renderSrToday() {
      const box = document.getElementById("srTodayList");
      if (!box) return;
      if (srInitAll()) saveState(true);
      const today = appState.selectedDate;
      const due = srDueList(today);
      const badge = document.getElementById("srDueBadge");
      if (badge) badge.textContent = `${due.length} 条到期`;
      if (!due.length) {
        box.innerHTML = `<div class="py-5 text-center text-xs text-slate-400">🎉 今日没有到期复习。新录入的错题次日自动进入队列，逾期会自动滚入今天。</div>`;
        return;
      }
      box.innerHTML = due.map(m => {
        const overdue = m.srDue < today ? `逾期 ${Math.round((new Date(today) - new Date(m.srDue)) / 86400000)} 天` : "今日到期";
        const stageTxt = `第 ${Math.min((m.srStage || 0) + 1, SR_INTERVALS.length)}/${SR_INTERVALS.length} 间隔`;
        return `
        <div class="p-3 rounded-xl border border-slate-200 bg-white/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="min-w-0 space-y-0.5">
            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span class="px-1.5 py-0.5 rounded border font-bold ${TAG_STYLES[m.tag] || TAG_STYLES["×"]}">${escapeHtml(m.tag)}</span>
              <span class="font-semibold text-slate-700">${escapeHtml(m.subject)}</span>
              ${Number(m.repeat) > 1 ? `<span class="px-1.5 py-0.5 rounded-md font-bold" style="background:#FEF2F2;color:#B91C1C">错${m.repeat}次</span>` : ""}
              <span class="text-slate-400 tabular-nums">${escapeHtml(m.srDue)} · ${overdue}</span>
              <span class="px-1.5 py-0.5 rounded font-medium" style="background:#E0F2FE;color:#0369A1">${stageTxt}</span>
            </div>
            <div class="text-xs font-semibold text-slate-800">${escapeHtml(m.title || m.source || "")}</div>
            ${m.note ? `<div class="text-[11px] text-slate-500">${escapeHtml(m.note)}</div>` : ""}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-sr-ok="${m.id}" class="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold">✓ 记住·下一间隔</button>
            <button type="button" data-sr-no="${m.id}" class="px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[11px] font-semibold text-[#B91C1C]">✗ 没记住·明天</button>
          </div>
        </div>`;
      }).join("");
    }
    function bindV19Events() {
      const srCard = document.getElementById("srTodayCard");
      if (srCard) srCard.addEventListener("click", e => {
        const ok = e.target.closest("[data-sr-ok]");
        const no = e.target.closest("[data-sr-no]");
        if (!ok && !no) return;
        const id = ok ? ok.dataset.srOk : no.dataset.srNo;
        const m = appState.mistakes.find(x => x.id === id);
        if (!m) return;
        srReview(m, !!ok, appState.selectedDate);
        saveState();
        renderSrToday();
        renderMistakeBank();
        showToast(ok ? (m.tag === "√" ? "走完15天曲线，毕业为 √ 已熟！" : "已记住，排入下一复习间隔") : "没记住，明天会再出现复习");
      });
    }

    // ==================== V56 错题批量导入（文本/附件 → 结构化条目） ====================
    const V56_SUBS = ["考研数学", "西大844信号", "英语", "考研政治"];
    const V56_TAGS = ["×", "△", "⭐", "√"];
    const V56_SUB_KW = [
      ["西大844信号", ["844", "信号", "卷积", "傅里叶", "拉普拉斯", "拉氏", "Z变换", "z变换", "系统函数", "冲激", "阶跃", "抽样", "频谱", "离散时间", "零极点", "因果"]],
      ["考研政治", ["政治", "马原", "毛中特", "史纲", "思修", "多选", "唯物", "辩证", "矛盾", "生产力", "剩余价值"]],
      ["英语", ["英语", "单词", "阅读", "完形", "作文", "翻译", "长难句", "Text", "text", "新题型"]],
      ["考研数学", ["数学", "高数", "线代", "概率", "660", "880", "1000题", "极限", "导数", "积分", "级数", "矩阵", "特征值", "泰勒", "洛必达", "二重积分"]]
    ];
    let v56Items = [];
    let v56Files = [];
    let v56Busy = false;

    function v56GuessSub(t) {
      const s = String(t || "");
      for (let i = 0; i < V56_SUB_KW.length; i++) {
        const kws = V56_SUB_KW[i][1];
        for (let j = 0; j < kws.length; j++) if (s.indexOf(kws[j]) !== -1) return V56_SUB_KW[i][0];
      }
      return "";
    }
    function v56GuessTag(t) {
      const s = String(t || "");
      if (/已掌握|已经会|搞懂|不再错|弄懂了|弄明白/.test(s)) return "√";
      if (/重点|高频|必考|易错|⭐/.test(s)) return "⭐";
      if (/算得慢|反应慢|卡住|超时|看了提示|提醒才/.test(s)) return "△";
      return "×";
    }
    function v56NormTitle(t) {
      return String(t || "").replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, "").replace(/·.*$/, "").slice(0, 14);
    }
    function v56SplitBlocks(text) {
      const lines = String(text || "").replace(/\r/g, "").split("\n");
      const isStart = ln => /^\s*(?:第?\d{1,3}\s*[.、)）:：]|[-*•·]|[（(]\d{1,3}[）)])/.test(ln);
      const hasMarker = lines.some(ln => ln.trim() && isStart(ln));
      if (!hasMarker) {
        return lines.map(l => l.trim()).filter(Boolean).map(l => [l]);
      }
      const blocks = [];
      let cur = null;
      lines.forEach(raw => {
        const ln = raw.trim();
        if (!ln) { if (cur) { blocks.push(cur); cur = null; } return; }
        if (isStart(ln)) { if (cur) blocks.push(cur); cur = [ln]; return; }
        if (!cur) { cur = [ln]; return; }
        cur.push(ln);
      });
      if (cur) blocks.push(cur);
      return blocks;
    }
    function v56BlockToItem(lines, defSub) {
      let head = String(lines[0] || "").replace(/^\s*(?:第?\d{1,3}\s*[.、)）:：]|[-*•·]|[（(]\d{1,3}[）)])\s*/, "").trim();
      let body = lines.slice(1).join(" ").trim();
      let reason = "";
      const m = head.match(/^(.*?)\s*(?:——|—|--)?\s*(?:错因|错在|原因|问题|失分点|坑点)\s*[:：]\s*(.+)$/);
      if (m) { head = m[1].trim().replace(/[（(，,、-]\s*$/, ""); reason = m[2].trim(); }
      if (!reason) {
        const mb = body.match(/^(?:错因|错在|原因|问题|失分点|坑点)\s*[:：]\s*(.+)$/);
        if (mb) { reason = mb[1].trim(); }
      }
      const title = (head || ("第" + 1 + "条")).slice(0, 80);
      const note = [reason, body].filter(Boolean).join(" · ").slice(0, 300);
      const merged = head + " " + body;
      return { subject: v56GuessSub(merged) || defSub || "考研数学", title, note, tag: v56GuessTag(merged), _on: true };
    }
    function v56ParseLocal(text, defSub) {
      const blocks = v56SplitBlocks(text);
      const out = [];
      blocks.forEach((ls, i) => {
        const it = v56BlockToItem(ls, defSub);
        if (it && it.title) out.push(it);
        if (out.length >= 60) return;
      });
      return out.slice(0, 60);
    }
    function v56RenderPreview() {
      const box = document.getElementById("v56Preview");
      if (!box) return;
      if (!v56Items.length) { box.innerHTML = ""; return; }
      const picked = v56Items.filter(x => x._on !== false).length;
      box.innerHTML = `
        <div class="flex items-center justify-between text-[11px] text-slate-500">
          <span>共 ${v56Items.length} 条，已勾选 <b class="tabular-nums text-[#1E40AF]">${picked}</b> 条</span>
          <button type="button" data-v56-all="1" class="px-2 py-0.5 rounded-md bg-white border border-[#BFDBFE] text-[11px] font-semibold text-[#1E40AF]">全选 / 全不选</button>
        </div>` + v56Items.map((it, i) => `
        <div class="rounded-xl border border-[#BFDBFE] bg-white p-2.5 space-y-1.5">
          <div class="flex items-center gap-1.5">
            <input type="checkbox" data-v56-chk="${i}" ${it._on === false ? "" : "checked"} class="w-3.5 h-3.5 accent-[#2563EB] shrink-0" />
            <span class="text-[10px] text-slate-400 tabular-nums">#${i + 1}</span>
            <select data-v56-field="subject" data-v56-i="${i}" class="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-semibold text-slate-700">
              ${V56_SUBS.map(s => `<option value="${s}"${it.subject === s ? " selected" : ""}>${s}</option>`).join("")}
            </select>
            <select data-v56-field="tag" data-v56-i="${i}" class="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-semibold">
              ${V56_TAGS.map(t => `<option value="${t}"${it.tag === t ? " selected" : ""}>${TAG_LABELS[t] || t}</option>`).join("")}
            </select>
            <button type="button" data-v56-del="${i}" class="ml-auto p-1 rounded-lg text-slate-400 hover:bg-red-50 hover:text-[#B91C1C]" aria-label="删除这条">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
          <input data-v56-field="title" data-v56-i="${i}" value="${escapeHtml(it.title)}" placeholder="题源 / 题号 / 考点" class="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium" />
          <input data-v56-field="note" data-v56-i="${i}" value="${escapeHtml(it.note || "")}" placeholder="错因 / 破题提示（可留空）" class="w-full rounded-lg border border-slate-200 px-2 py-1 text-[11px] text-slate-600" />
        </div>`).join("");
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }
    function v56RenderFiles() {
      const box = document.getElementById("v56FileList");
      if (!box) return;
      if (!v56Files.length) { box.innerHTML = `<span class="text-[11px] text-slate-400">未添加附件</span>`; return; }
      box.innerHTML = v56Files.map((f, i) => `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#BFDBFE] text-[#1E40AF] font-semibold">
          ${(f.type || "").startsWith("image") ? "🖼" : "📄"} ${escapeHtml(String(f.name || "附件").slice(0, 16))}
          <button type="button" data-v56-fdel="${i}" class="text-slate-400 hover:text-[#B91C1C]" aria-label="移除">×</button>
        </span>`).join("");
    }
    function v56PickFiles(list) {
      const arr = Array.prototype.slice.call(list || []);
      let addedTxt = 0;
      arr.forEach(f => {
        const isImg = (f.type || "").startsWith("image");
        const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name || "");
        const isTxt = /\.(txt|md|csv)$/i.test(f.name || "");
        if (isTxt) {
          const rd = new FileReader();
          rd.onload = ev => {
            const ta = document.getElementById("v56Text");
            if (ta) ta.value = (ta.value ? ta.value + "\n" : "") + String(ev.target.result || "").slice(0, 20000);
            showToast("已把文本附件内容填入输入框");
          };
          rd.readAsText(f);
          addedTxt++;
          return;
        }
        if (!isImg && !isPdf) { showToast("只支持截图 / PDF / txt，已跳过：" + f.name); return; }
        if (f.size > 12 * 1024 * 1024) { showToast("单个附件超过 12MB，已跳过：" + f.name); return; }
        if (v56Files.length >= 6) { showToast("最多挂 6 个附件"); return; }
        v56Files.push(f);
      });
      if (addedTxt) {}
      v56RenderFiles();
    }
    function v56BuildPrompt(text) {
      return [
        "你是考研错题整理助手。请把用户给出的错题信息整理成结构化条目。",
        "只输出一个 JSON 数组，不要解释、不要代码块围栏、不要多余文字。",
        '每个元素字段：subject（只能是「考研数学」「西大844信号」「英语」「考研政治」之一）、title（题源+题号+考点，40 字内）、note（错因 + 正确做法，120 字内）、tag（只能是 × 或 △ 或 ⭐）。',
        "同样的错题合并成一条。最多 40 条。若内容里没有可用的错题，输出 []。",
        text ? "\n\n【待整理文字】\n" + text : ""
      ].join("\n");
    }
    async function v56AiParse() {
      const st = document.getElementById("v56Status");
      const cfg = aiGetCfg();
      if (!cfg.endpoint || !cfg.key || !cfg.model) {
        st.textContent = "还没配 AI：先在试卷批改的「接口配置」里保存 Key，或直接用「本地拆分预览」。";
        return;
      }
      if (v56Busy) return;
      const text = (document.getElementById("v56Text").value || "").trim();
      const imgs = v56Files.filter(f => (f.type || "").startsWith("image")).slice(0, 4);
      if (!text && !imgs.length) { st.textContent = "先粘贴错题清单，或传一张错题截图。"; return; }
      v56Busy = true;
      st.textContent = "AI 整理中…（" + (imgs.length ? imgs.length + " 张截图 + " : "") + (text ? "文字" : "无文字") + "，约 20–40 秒，勿刷新）";
      try {
        const parts = [{ type: "text", text: v56BuildPrompt(text) }];
        for (let i = 0; i < imgs.length; i++) {
          const du = await compressImageToDataUrl(imgs[i]);
          parts.push({ type: "image_url", image_url: { url: du } });
        }
        const resp = await v51FetchRetry(cfg.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.key },
          body: JSON.stringify({ model: cfg.model, messages: [{ role: "user", content: parts }], max_tokens: 3000 })
        }, st);
        if (!resp.ok) {
          const b = await resp.text();
          const sg = v45SuggestModel(b);
          if (resp.status === 404 && sg) {
            aiSetCfg({ provider: cfg.provider, endpoint: cfg.endpoint, model: sg, key: cfg.key });
            throw new Error("模型已下线，已自动切到 " + sg + "，请再点一次「AI 整理」");
          }
          throw new Error("HTTP " + resp.status + " " + b.slice(0, 120));
        }
        const j = await resp.json();
        const t = ((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "").trim();
        if (!t) throw new Error("返回为空，换模型再试");
        const mm = t.match(/\[[\s\S]*\]/);
        if (!mm) throw new Error("返回里没有 JSON 数组");
        const arr = JSON.parse(mm[0]);
        const list = (Array.isArray(arr) ? arr : []).map(x => {
          const title = String((x && x.title) || "").trim().slice(0, 80);
          const merged = title + " " + String((x && x.note) || "");
          return {
            subject: V56_SUBS.indexOf(String(x && x.subject)) !== -1 ? String(x.subject) : (v56GuessSub(merged) || "考研数学"),
            title: title,
            note: String((x && x.note) || "").trim().slice(0, 300),
            tag: V56_TAGS.indexOf(String(x && x.tag)) !== -1 ? String(x.tag) : v56GuessTag(merged),
            _on: true
          };
        }).filter(x => x.title).slice(0, 40);
        if (!list.length) throw new Error("没整理出条目");
        v56Items = list;
        v56RenderPreview();
        st.textContent = "AI 整理出 " + list.length + " 条，逐条核对后可改科目/标题，再点「全部入库」。";
      } catch (e) {
        st.textContent = "AI 整理失败：" + (e.message || e) + "（可改用「本地拆分预览」）";
        if (v56Items.length) v56RenderPreview();
      } finally { v56Busy = false; }
    }
    function v56RunLocal() {
      const st = document.getElementById("v56Status");
      const text = (document.getElementById("v56Text").value || "").trim();
      if (!text) { st.textContent = "先粘贴错题清单文字（截图请用「AI 整理成条目」）。"; return; }
      const def = document.getElementById("v56Subject").value;
      const defSub = def === "auto" ? "" : def;
      v56Items = v56ParseLocal(text, defSub);
      if (!v56Items.length) { st.textContent = "没拆出条目，检查下格式：每行或每个编号一条。"; return; }
      v56RenderPreview();
      st.textContent = "本地拆出 " + v56Items.length + " 条，核对后可改科目/标题/错因，再点「全部入库」。";
    }
    async function v56StoreAttachments(item) {
      if (!item || !v56Files.length) return 0;
      const recs = [];
      for (let i = 0; i < v56Files.length; i++) {
        const f = v56Files[i];
        try {
          const isImg = (f.type || "").startsWith("image");
          const du = isImg ? await compressImageToDataUrl(f) : await readFileAsDataUrl(f);
          const fid = "mf_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
          recs.push({ id: fid, examKey: "mistake__" + item.id, mistakeId: item.id, category: "错题附件", mime: f.type || (isImg ? "image/jpeg" : "application/octet-stream"), name: f.name, dataUrl: du, size: f.size, createdAt: Date.now() });
        } catch (e) {}
      }
      if (recs.length) {
        await putManyIndexedDBFiles(recs);
        item.files = (item.files || []).concat(recs.map(r => ({ id: r.id, name: r.name, mime: r.mime })));
      }
      return recs.length;
    }
    async function v56Commit() {
      const st = document.getElementById("v56Status");
      const picked = v56Items.filter(x => x._on !== false);
      if (!picked.length) { st.textContent = "没有勾选条目，先勾一条再入库。"; return; }
      const d = (document.getElementById("v56Date").value || "") || appState.selectedDate;
      let added = 0, merged = 0;
      const touched = [];
      picked.forEach(it => {
        const subName = V56_SUBS.indexOf(it.subject) !== -1 ? it.subject : "考研数学";
        const title = String(it.title || "").trim();
        if (!title) return;
        const nt = v56NormTitle(title);
        const hit = appState.mistakes.find(m => {
          if (m.subject !== subName) return false;
          const nm = v56NormTitle(m.title);
          if (!nm || !nt) return false;
          if (nm === nt) return true;
          return (nt.length >= 6 && (nm.indexOf(nt) !== -1 || nt.indexOf(nm) !== -1));
        });
        if (hit) {
          if ((hit.lastDate || hit.date) === d) return;
          hit.repeat = (Number(hit.repeat) || 1) + 1;
          hit.lastDate = d;
          if (String(it.note || "").trim()) hit.note = (hit.note ? hit.note + "\n" : "") + "【" + d + " 又错】" + String(it.note).trim();
          hit.tag = "×";
          hit.srStage = 0;
          hit.srDue = srAddDays(d, 1);
          merged++;
          touched.push(hit);
          return;
        }
        const item = {
          id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          date: d, subject: subName, tag: V56_TAGS.indexOf(it.tag) !== -1 ? it.tag : "×",
          title, note: String(it.note || "").trim(), repeat: 1, files: [], source: "v56导入"
        };
        appState.mistakes.unshift(item);
        try { srEnsure(item); } catch (e) {}
        added++;
        touched.push(item);
      });
      let attachN = 0, attachOwner = "";
      if (touched.length && v56Files.length) {
        try { attachN = await v56StoreAttachments(touched[0]); attachOwner = touched[0].title; } catch (e) {}
      }
      saveState();
      renderMistakeBank();
      if (added || merged) {
        showToast("入库完成：新增 " + added + " 条" + (merged ? "，合并重复 " + merged + " 条" : "") + (attachN ? "，附件 " + attachN + " 个挂到「" + String(attachOwner).slice(0, 10) + "…」" : ""));
        st.textContent = "已入库：" + added + " 新增 / " + merged + " 合并" + (attachN ? "，附件 " + attachN + " 个（挂在第 1 条）" : "") + "。";
      } else {
        showToast("这些条目之前就记过，同一天不重复入库");
        st.textContent = "没有新条目（同题同日只记一次）。";
      }
      v56Items = [];
      v56Files = [];
      const ta = document.getElementById("v56Text");
      if (ta) ta.value = "";
      v56RenderPreview();
      v56RenderFiles();
    }
    async function v56OpenFile(mid, fid) {
      const files = await getExamFiles("mistake__" + mid);
      const f = (files || []).find(x => x && x.id === fid);
      if (!f) { showToast("附件读取失败，可能已被清理"); return; }
      const titleEl = document.getElementById("viewerFileTitle");
      if (titleEl) titleEl.textContent = "错题附件 · " + String(f.name || "");
      const body = document.getElementById("viewerBody");
      if (body) {
        if (f.mime === "application/pdf" || (f.mime || "").indexOf("pdf") !== -1) {
          body.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
        } else {
          body.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name || "附件")}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
        }
      }
      const modal = document.getElementById("fileViewerModal");
      if (modal) modal.classList.remove("hidden");
    }

    // ==================== V57 附件补传（错题 / 速记 / 草稿纸） ====================
    async function v57SaveFiles(fileList, examKey, category, namePrefix) {
      const arr = Array.prototype.slice.call(fileList || []);
      const recs = [];
      for (let i = 0; i < arr.length; i++) {
        const f = arr[i];
        try {
          if (!f) continue;
          if (f.size > 12 * 1024 * 1024) { showToast("超过 12MB，已跳过：" + f.name); continue; }
          const isImg = (f.type || "").startsWith("image/");
          const du = isImg ? await compressImageToDataUrl(f) : await readFileAsDataUrl(f);
          recs.push({
            id: "f_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7),
            examKey, category,
            name: (namePrefix || "") + (f.name || "附件"),
            mime: isImg ? "image/jpeg" : (f.type || "application/pdf"),
            dataUrl: du, size: f.size, createdAt: new Date().toISOString()
          });
        } catch (e) {}
      }
      if (recs.length) await putManyIndexedDBFiles(recs);
      return recs;
    }
    async function v57ViewFile(examKey, fid, label) {
      const files = await getExamFiles(examKey);
      const f = (files || []).find(x => x && x.id === fid);
      if (!f) { showToast("附件读取失败，可能已被清理"); return; }
      const titleEl = document.getElementById("viewerFileTitle");
      if (titleEl) titleEl.textContent = (label || "附件") + " · " + String(f.name || "");
      const body = document.getElementById("viewerBody");
      if (body) {
        if ((f.mime || "").indexOf("pdf") !== -1) {
          body.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
        } else {
          body.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name || "附件")}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
        }
      }
      const modal = document.getElementById("fileViewerModal");
      if (modal) modal.classList.remove("hidden");
    }
    async function v57AttachMistake(mid, fileList) {
      const m = (appState.mistakes || []).find(x => x.id === mid);
      if (!m) { showToast("没找到这条错题"); return 0; }
      const recs = await v57SaveFiles(fileList, "mistake__" + mid, "错题附件");
      if (!recs.length) { showToast("没保存到附件"); return 0; }
      m.files = (m.files || []).concat(recs.map(r => ({ id: r.id, name: r.name, mime: r.mime })));
      saveState();
      renderMistakeBank();
      showToast("已补传 " + recs.length + " 个附件，点 📎 查看");
      return recs.length;
    }
    async function v57QuickAttach(fileList) {
      const d = appState.selectedDate;
      const recs = await v57SaveFiles(fileList, "quick__" + d, "速记附件");
      if (recs.length) {
        showToast("已存 " + recs.length + " 个速记附件（" + d + "）");
        v57RenderQuickFiles();
      }
      return recs.length;
    }
    async function v57RenderQuickFiles() {
      const box = document.getElementById("v57QuickFiles");
      if (!box) return;
      const d = appState.selectedDate;
      let files = [];
      try { files = await getExamFiles("quick__" + d); } catch (e) { files = []; }
      if (!files.length) { box.innerHTML = ""; return; }
      box.innerHTML = `<span class="text-[11px] text-slate-400">附件 ${files.length}</span>` + files.map(f => `
        <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E0F2FE] border border-sky-200 text-[#0369A1] text-[11px] font-semibold">
          <button type="button" data-v57-qview="${f.id}" class="hover:underline">${(f.mime || "").indexOf("pdf") !== -1 ? "📄" : "🖼"} ${escapeHtml(String(f.name || "附件").slice(0, 16))}</button>
          <button type="button" data-v57-qdel="${f.id}" class="text-slate-400 hover:text-[#B91C1C]" aria-label="删除附件">×</button>
        </span>`).join("");
    }

    function v76RefreshKnowledgeFilter() {
      const sel = document.getElementById("filterMistakeKnowledge");
      if (!sel) return "all";
      const cur = sel.value || "all";
      const vals = [...new Set((appState.mistakes || []).map(m => String((m && m.knowledge) || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh"));
      sel.innerHTML = `<option value="all">全部知识点</option><option value="__none">未标知识点</option>` + vals.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
      sel.value = [...sel.options].some(o => o.value === cur) ? cur : "all";
      const dl = document.getElementById("mKnowledgeList");
      if (dl) dl.innerHTML = vals.map(v => `<option value="${escapeHtml(v)}"></option>`).join("");
      return sel.value;
    }
    function renderMistakeBank() {
      renderSrToday();
      const subF = document.getElementById("filterMistakeSubject").value;
      const knF = v76RefreshKnowledgeFilter();
      const tagF = document.getElementById("filterMistakeTag").value;
      const list = appState.mistakes.filter(m => {
        if (subF !== "all" && m.subject !== subF) return false;
        const kn = String((m && m.knowledge) || "").trim();
        if (knF === "__none" && kn) return false;
        if (knF !== "all" && knF !== "__none" && kn !== knF) return false;
        if (tagF !== "all" && m.tag !== tagF) return false;
        return true;
      });
      document.getElementById("mistakeTotalCount").textContent = list.length;
      document.getElementById("navMistakeBadge").textContent = appState.mistakes.length;

      const container = document.getElementById("mistakeListContainer");
      if (list.length === 0) {
        container.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">暂无匹配记录，可在上方随时添加题目并打标【× / △ / ⭐ / √】</div>`;
        return;
      }

      container.innerHTML = list.map(m => `
        <div class="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="min-w-0 space-y-0.5">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold ${TAG_STYLES[m.tag] || TAG_STYLES["×"]}">${TAG_LABELS[m.tag] || m.tag}</span>
              <span class="text-xs font-semibold text-[#78350F]">${escapeHtml(m.subject)}</span>
              ${String((m && m.knowledge) || "").trim() ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold" style="background:#E0F2FE;color:#0369A1">#${escapeHtml(String(m.knowledge).trim())}</span>` : ""}
              ${m.paperDate ? `<button type="button" data-action="goto-paper" data-date="${escapeHtml(m.paperDate)}" data-sub="${escapeHtml(m.paperSub || "math")}" class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold border border-cyan-200 bg-cyan-50 text-[#0369A1]">${m.questionNo ? "第" + escapeHtml(String(m.questionNo)) + "题" : "本卷"} · 单卷复盘</button>` : ""}
              ${Number(m.repeat) > 1 ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold" style="background:#FEF2F2;color:#B91C1C">错${m.repeat}次</span>` : ""}
              <span class="text-[11px] text-slate-400 tabular-nums">${escapeHtml(m.date)}</span>
            </div>
            <div class="text-xs sm:text-sm font-medium text-slate-800">${escapeHtml(m.title)}</div>
            ${m.note ? `<div class="text-xs text-slate-500 whitespace-pre-line">${escapeHtml(m.note)}</div>` : ""}
            ${(m.files && m.files.length) ? `<div class="flex flex-wrap gap-1.5 pt-1">${m.files.map(f => `<button type="button" data-action="view-mistake-file" data-mid="${m.id}" data-fid="${f.id}" class="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[10px] font-semibold text-[#1E40AF]">📎 ${((f.mime || "").indexOf("pdf") !== -1 ? "PDF" : "图")} ${escapeHtml(String(f.name || "附件").slice(0, 16))}</button>`).join("")}</div>` : ""}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <label class="px-2 py-1 rounded-lg border border-[#BFDBFE] bg-white hover:bg-[#E0F2FE] text-[#1E40AF] text-[11px] font-semibold cursor-pointer transition" title="补传原题 / 草稿截图">
              📎
              <input type="file" data-v57-mup="${m.id}" accept="image/*,application/pdf" multiple class="hidden" />
            </label>
            <button type="button" data-action="cycle-tag" data-id="${m.id}" class="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700">
              切换标签
            </button>
            <button type="button" data-action="delete-mistake" data-id="${m.id}" class="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-[#B91C1C]" aria-label="删除">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `).join("");
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    function runRandomQuiz() {
      const sub = document.getElementById("quizSubject").value;
      const count = Number(document.getElementById("quizCount").value) || 3;
      const pool = appState.mistakes.filter(m => {
        if (m.tag === "√") return false;
        if (sub !== "all" && m.subject !== sub) return false;
        return true;
      });

      const container = document.getElementById("quizResultsContainer");
      if (pool.length === 0) {
        container.innerHTML = `<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">当前科目下没有待抽查的【△ / × / ⭐】记录，请先在左侧添加或切换科目。</div>`;
        return;
      }

      // Fisher-Yates shuffle
      const copy = pool.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      const todayQ = appState.selectedDate;
      copy.sort((a, b) => ((a.srDue && a.srDue <= todayQ) ? 0 : 1) - ((b.srDue && b.srDue <= todayQ) ? 0 : 1));
      const picked = copy.slice(0, Math.min(count, copy.length));

      container.innerHTML = picked.map((m, idx) => `
        <div class="p-3 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-[#78350F]">抽查 #${idx + 1} · ${escapeHtml(m.subject)} (${m.tag})</span>
            <span class="text-[11px] text-slate-400 tabular-nums">${m.date}</span>
          </div>
          <div class="text-xs sm:text-sm font-semibold text-slate-800">${escapeHtml(m.title)}</div>
          <div class="hidden quiz-hint-box text-xs text-slate-600 bg-white rounded-lg p-2 border border-amber-100">${escapeHtml(m.note || "（未填写提示）")}</div>
          <div class="flex items-center gap-2 pt-1">
            <button type="button" data-action="reveal-hint" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
              查看错因提示
            </button>
            <button type="button" data-action="mark-mastered" data-id="${m.id}" class="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold">
              盲测通过 → 标为 √ 已熟
            </button>
            <button type="button" data-action="sr-advance" data-id="${m.id}" class="px-2.5 py-1 rounded-lg text-white text-[11px] font-semibold" style="background:#0EA5E9;color:#083344">✓ 记住 → 下一间隔</button>
          </div>
        </div>
      `).join("");
    }

    function renderReviewArchive() {
      const q = (document.getElementById("reviewSearchInput").value || "").trim().toLowerCase();
      const entries = [];
      Object.keys(appState.reviews).sort().reverse().forEach(dateStr => {
        const bySub = appState.reviews[dateStr];
        Object.keys(bySub).forEach(sub => {
          const r = bySub[sub];
          if (!r || (!r.knowledge && !r.errors && !r.methods)) return;
          const hay = `${dateStr} ${sub} ${r.knowledge} ${r.errors} ${r.methods}`.toLowerCase();
          if (q && !hay.includes(q)) return;
          entries.push({ dateStr, sub, r });
        });
      });

      const container = document.getElementById("reviewArchiveContainer");
      if (entries.length === 0) {
        container.innerHTML = `<div class="py-6 text-center text-xs text-slate-400">暂无已保存的每日复盘记录，可在【今日打卡主页】底部填写三栏复盘</div>`;
        return;
      }

      container.innerHTML = entries.slice(0, 30).map(({ dateStr, sub, r }) => `
        <div class="rounded-xl border border-slate-200/80 p-3.5 bg-[#F6F8FB]/60 space-y-2">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-xs font-bold text-[#78350F] tabular-nums">${dateStr}</span>
              <span class="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-700">${escapeHtml(sub)}</span>
            </div>
            <button type="button" data-action="jump-date" data-date="${dateStr}" class="text-xs font-medium text-[#1D4ED8] hover:underline">跳转当日 →</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            <div class="bg-white rounded-lg p-2.5 border border-slate-100"><div class="font-semibold text-[#78350F] mb-1">① 知识点</div><div class="text-slate-600 whitespace-pre-wrap">${escapeHtml(r.knowledge || "—")}</div></div>
            <div class="bg-white rounded-lg p-2.5 border border-slate-100"><div class="font-semibold text-[#B91C1C] mb-1">② 错因归类</div><div class="text-slate-600 whitespace-pre-wrap">${escapeHtml(r.errors || "—")}</div></div>
            <div class="bg-white rounded-lg p-2.5 border border-slate-100"><div class="font-semibold text-[#0891B2] mb-1">③ 核心方法</div><div class="text-slate-600 whitespace-pre-wrap">${escapeHtml(r.methods || "—")}</div></div>
          </div>
        </div>
      `).join("");
    }

    // ==================== RENDER: CALENDARS & ANALYTICS ====================
    const V162_SUB_META = {
      math:     { short: "数", name: "数学", full: "考研数学（二）", varColor: "var(--v162-math)" },
      signal:   { short: "信", name: "信号", full: "844信号与系统", varColor: "var(--v162-sig)"  },
      english:  { short: "英", name: "英语", full: "考研英语（二）", varColor: "var(--v162-eng)"  },
      politics: { short: "政", name: "政治", full: "考研政治",       varColor: "var(--v162-pol)"  }
    };
    const V162_SUB_ORDER = ["math", "signal", "english", "politics"];
    let _v163LiveMapCache = null, _v163LiveMapTs = 0;
    function v163BuildLiveExamMap(force) {
      const now = Date.now();
      if (!force && _v163LiveMapCache && (now - _v163LiveMapTs < 80)) return _v163LiveMapCache;
      const map = {};
      const addSub = (iso, sub) => {
        if (!iso || !sub || !V162_SUB_META[sub]) return;
        if (!map[iso]) map[iso] = new Set();
        map[iso].add(sub);
      };
      const metaMap = window.__V152_VAULT_META__ || {};
      const getEff = typeof window.__v152GetEffectiveSchedule === "function" ? window.__v152GetEffectiveSchedule : null;
      const handledOrigKeys = new Set();

      // 1. Live effective dates from v152 vault (respects explicit reschedules & postponed tasks)
      if (getEff) {
        Object.keys(metaMap).forEach(origKey => {
          const m = metaMap[origKey];
          if (!m || !m.sub) return;
          const eff = getEff(origKey);
          if (eff && eff.date && /^\d{4}-\d{2}-\d{2}$/.test(eff.date)) {
            addSub(eff.date, m.sub);
            handledOrigKeys.add(origKey);
          }
        });
      }

      // 2. Base SCHEDULE_DATA exams (excluding skipped/moved ones already handled above)
      const skipMap = (typeof appState !== "undefined" && appState && appState.skippedTasks) || {};
      (typeof SCHEDULE_DATA !== "undefined" ? SCHEDULE_DATA : []).forEach(d => {
        if (!d || !d.date) return;
        const skipped = skipMap[d.date] || [];
        const tasks = Array.isArray(d.tasks) ? d.tasks : [];
        let foundTaskExam = false;
        tasks.forEach(t => {
          if (!t || !t.is_exam || !t.id) return;
          foundTaskExam = true;
          const ok = d.date + "__" + t.id;
          if (handledOrigKeys.has(ok)) return;
          if (skipped.indexOf(t.id) !== -1) return;
          addSub(d.date, t.id);
        });
        if (!foundTaskExam && Array.isArray(d.exam_subjects)) {
          d.exam_subjects.forEach(s => {
            if (handledOrigKeys.has(d.date + "__" + s)) return;
            if (skipped.indexOf(s) !== -1) return;
            addSub(d.date, s);
          });
        }
      });

      // 3. Any recorded exams (e.g. politics or custom scored exams)
      const exObj = (typeof appState !== "undefined" && appState && appState.exams) || {};
      Object.keys(exObj).forEach(iso => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
        const dayEx = exObj[iso] || {};
        Object.keys(dayEx).forEach(sub => {
          if (dayEx[sub] && (dayEx[sub].score !== undefined || dayEx[sub].note)) addSub(iso, sub);
        });
      });

      _v163LiveMapCache = map;
      _v163LiveMapTs = now;
      return map;
    }
    function v162GetExamSubs(rec) {
      if (!rec || !rec.date) return [];
      const liveMap = v163BuildLiveExamMap(false);
      const set = liveMap[rec.date];
      if (!set) return [];
      return V162_SUB_ORDER.filter(s => set.has(s));
    }
    function v163BindHorizontalSwipe(el, onLeft, onRight) {
      if (!el || el.dataset.v163SwipeBound) return;
      el.dataset.v163SwipeBound = "1";
      el.style.touchAction = "pan-y";
      let sx = 0, sy = 0, active = false;
      el.addEventListener("pointerdown", e => {
        if (e.button && e.button !== 0) return;
        sx = e.clientX; sy = e.clientY; active = true;
      });
      el.addEventListener("pointerup", e => {
        if (!active) return; active = false;
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          if (dx < 0) onLeft(); else onRight();
        }
      });
      el.addEventListener("pointercancel", () => { active = false; });
    }
    function v163StepMainCalMonth(delta) {
      let ny = appState.calYear, nm = appState.calMonth + delta;
      if (nm < 1) { nm = 12; ny--; }
      if (nm > 12) { nm = 1; ny++; }
      if (ny < 2026 || (ny === 2026 && nm < 11) || ny > 2027) return;
      appState.calYear = ny; appState.calMonth = nm;
      renderMiniCalendar();
      if (appState.activeTab === "calendar") renderFullCalendarAndStats();
    }

    let _v162PopY = 2026, _v162PopM = 12, _v162TempIso = "2026-11-23";
    function openV162DatePickerModal() {
      _v162TempIso = (appState && appState.selectedDate) || "2026-11-23";
      const pts = _v162TempIso.split("-");
      _v162PopY = Number(pts[0]) || 2026;
      _v162PopM = Number(pts[1]) || 12;
      let bg = document.getElementById("v162MdBg");
      if (!bg) {
        bg = document.createElement("div");
        bg.id = "v162MdBg";
        bg.className = "v162-md-bg";
        bg.innerHTML = '<div class="v162-md-card" id="v162MdCard"></div>';
        document.body.appendChild(bg);
        bg.addEventListener("click", e => { if (e.target === bg) bg.classList.remove("open"); });
      }
      bg.classList.add("open");
      renderV162DatePickerModal();
    }
    window.__v162RefreshDatePickerIfOpen = function() {
      _v163LiveMapCache = null;
      const bg = document.getElementById("v162MdBg");
      if (bg && bg.classList.contains("open")) renderV162DatePickerModal();
    };
    function renderV162DatePickerModal(slideDir) {
      const card = document.getElementById("v162MdCard");
      const bg = document.getElementById("v162MdBg");
      if (!card || !bg) return;
      const y = _v162PopY, m = _v162PopM;
      const wkNames = ["周日","周一","周二","周三","周四","周五","周六"];
      const tp = _v162TempIso.split("-");
      const tDateObj = new Date(Number(tp[0]), Number(tp[1]) - 1, Number(tp[2]));
      const tempRec = SCHEDULE_MAP[_v162TempIso];
      const tempSubs = v162GetExamSubs(tempRec);
      const leftExamTxt = tempSubs.length
        ? "当日考卷：" + tempSubs.map(s => (V162_SUB_META[s] || {}).full || s).join(" + ")
        : "当日无考卷（常规打卡日）";

      const months = [];
      for (let yy = 2026; yy <= 2027; yy++) {
        for (let mm = (yy === 2026 ? 11 : 1); mm <= 12; mm++) {
          months.push({ val: `${yy}-${String(mm).padStart(2, "0")}`, lbl: `${yy}年${mm}月` });
        }
      }
      const curVal = `${y}-${String(m).padStart(2, "0")}`;
      const firstDay = new Date(y, m - 1, 1);
      const startOffset = (firstDay.getDay() + 6) % 7;
      const daysInMonth = new Date(y, m, 0).getDate();

      let daysHtml = "";
      for (let i = 0; i < startOffset; i++) daysHtml += "<div></div>";
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const rec = SCHEDULE_MAP[iso];
        if (!rec) {
          daysHtml += `<div style="min-height:46px;display:flex;align-items:flex-start;justify-content:center;padding-top:6px;opacity:.3;font-size:12px">${d}</div>`;
          continue;
        }
        const subs = v162GetExamSubs(rec);
        const isSel = iso === _v162TempIso;
        const dotsHtml = subs.length
          ? subs.map(s => `<i style="width:5px;height:5px;border-radius:999px;background:${(V162_SUB_META[s] || V162_SUB_META.math).varColor}"></i>`).join("")
          : "";
        const subTxtHtml = subs.length === 1
          ? `<span style="font-size:9px;font-weight:700;line-height:1.15;margin-top:1px;white-space:nowrap;color:${(V162_SUB_META[subs[0]] || V162_SUB_META.math).varColor}">${(V162_SUB_META[subs[0]] || V162_SUB_META.math).name}</span>`
          : subs.length >= 2
            ? `<span style="font-size:9px;font-weight:700;line-height:1.15;margin-top:1px;white-space:nowrap">${subs.map(s => `<span style="color:${(V162_SUB_META[s] || V162_SUB_META.math).varColor}">${(V162_SUB_META[s] || V162_SUB_META.math).short}</span>`).join("/")}</span>`
            : "";
        daysHtml += `<button type="button" class="v162-md-day${isSel ? " selected" : ""}" data-v162-day="${iso}"><span class="v162-md-num">${d}</span><span style="display:inline-flex;gap:3px;margin-top:2px;height:5px;align-items:center">${dotsHtml}</span>${subTxtHtml}</button>`;
      }

      card.innerHTML =
        '<div class="v162-md-left">' +
          '<div>' +
            '<div style="font-size:14px;opacity:.82;font-weight:600">' + Number(tp[0]) + '年</div>' +
            '<div style="font-size:25px;font-weight:700;line-height:1.3;margin-top:6px">' + Number(tp[1]) + '月' + Number(tp[2]) + '日<br>' + wkNames[tDateObj.getDay()] + '</div>' +
          '</div>' +
          '<div style="margin-top:14px;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.14);font-size:11.5px;line-height:1.55">' + escapeHtml(leftExamTxt) + '</div>' +
        '</div>' +
        '<div class="v162-md-right">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">' +
            '<button type="button" id="v162MdPrev" style="width:32px;height:32px;border-radius:999px;border:none;background:transparent;color:inherit;font-size:18px;font-weight:700;cursor:pointer">‹</button>' +
            '<select id="v162MdSel" style="border:none;background:transparent;color:inherit;font-size:14.5px;font-weight:800;cursor:pointer">' +
              months.map(o => `<option value="${o.val}" style="color:#0F172A" ${o.val === curVal ? "selected" : ""}>${o.lbl}</option>`).join("") +
            '</select>' +
            '<button type="button" id="v162MdNext" style="width:32px;height:32px;border-radius:999px;border:none;background:transparent;color:inherit;font-size:18px;font-weight:700;cursor:pointer">›</button>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(7,1fr);text-align:center;font-size:11.5px;opacity:.65;font-weight:600;margin-bottom:6px"><div>一</div><div>二</div><div>三</div><div>四</div><div>五</div><div>六</div><div>日</div></div>' +
          '<div id="v162MdDaysGrid" class="' + (slideDir === "l" ? "v163-slide-l" : slideDir === "r" ? "v163-slide-r" : "") + '" style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px 2px">' + daysHtml + '</div>' +
          '<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--v162-md-bd);display:flex;flex-wrap:wrap;gap:10px;font-size:11px;color:var(--v162-md-muted)">' +
            '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:6px;height:6px;border-radius:999px;background:var(--v162-math)"></i>数学</span>' +
            '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:6px;height:6px;border-radius:999px;background:var(--v162-sig)"></i>信号</span>' +
            '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:6px;height:6px;border-radius:999px;background:var(--v162-eng)"></i>英语</span>' +
            '<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:6px;height:6px;border-radius:999px;background:var(--v162-pol)"></i>政治</span>' +
          '</div>' +
          '<div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center">' +
            '<button type="button" id="v162MdToday" class="v162-md-act">今天</button>' +
            '<div>' +
              '<button type="button" id="v162MdCancel" class="v162-md-act">取消</button>' +
              '<button type="button" id="v162MdOk" class="v162-md-act">设置</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      document.getElementById("v162MdCancel").onclick = () => bg.classList.remove("open");
      document.getElementById("v162MdOk").onclick = () => {
        bg.classList.remove("open");
        if (_v162TempIso && typeof selectDate === "function") selectDate(_v162TempIso, false);
      };
      document.getElementById("v162MdToday").onclick = () => {
        bg.classList.remove("open");
        const bt = document.getElementById("btnJumpToday");
        if (bt) bt.click();
      };
      const _goPrev = () => {
        let ny = _v162PopY, nm = _v162PopM - 1;
        if (nm < 1) { nm = 12; ny--; }
        if (ny < 2026 || (ny === 2026 && nm < 11)) return;
        _v162PopY = ny; _v162PopM = nm; renderV162DatePickerModal("r");
      };
      const _goNext = () => {
        let ny = _v162PopY, nm = _v162PopM + 1;
        if (nm > 12) { nm = 1; ny++; }
        if (ny > 2027) return;
        _v162PopY = ny; _v162PopM = nm; renderV162DatePickerModal("l");
      };
      document.getElementById("v162MdPrev").onclick = _goPrev;
      document.getElementById("v162MdNext").onclick = _goNext;
      v163BindHorizontalSwipe(document.getElementById("v162MdCard"), _goNext, _goPrev);
      document.getElementById("v162MdSel").onchange = e => {
        const p = String(e.target.value || "").split("-");
        if (p.length === 2) { _v162PopY = Number(p[0]); _v162PopM = Number(p[1]); renderV162DatePickerModal(); }
      };
      card.querySelectorAll("[data-v162-day]").forEach(btn => {
        btn.onclick = () => { _v162TempIso = btn.getAttribute("data-v162-day"); renderV162DatePickerModal(); };
        btn.ondblclick = () => {
          _v162TempIso = btn.getAttribute("data-v162-day");
          bg.classList.remove("open");
          if (_v162TempIso && typeof selectDate === "function") selectDate(_v162TempIso, false);
        };
      });
    }

    function renderMiniCalendar() {
      _v163LiveMapCache = null;
      const y = appState.calYear;
      const m = appState.calMonth;
      document.getElementById("miniCalTitle").textContent = `${y}年${String(m).padStart(2, "0")}月`;

      const firstDay = new Date(y, m - 1, 1);
      const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
      const daysInMonth = new Date(y, m, 0).getDate();

      let html = "";
      for (let i = 0; i < startOffset; i++) html += `<div></div>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const rec = SCHEDULE_MAP[iso];
        if (!rec) {
          html += `<div style="height:28px" class="flex items-center justify-center text-slate-300 text-[10px] tabular-nums">${d}</div>`;
          continue;
        }
        const prog = getDayProgress(iso);
        const isSel = iso === appState.selectedDate;
        const exSubs = v162GetExamSubs(rec);
        const isExam = exSubs.length > 0;
        const subCls = isSel ? "v162-mcell-sel font-bold" : (exSubs.length >= 2 ? "v162-sub-multi border font-bold" : (isExam ? `v162-sub-${exSubs[0]} border font-bold` : "hover:bg-slate-100 text-slate-700"));
        let dotBg = "";
        if (isSel) dotBg = "#0EA5E9";
        else if (prog.pct === 100) dotBg = "#F59E0B";
        else if (prog.done > 0) dotBg = "#FBBF24";
        else if (isExam) dotBg = (V162_SUB_META[exSubs[0]] || V162_SUB_META.math).varColor;
        const examTip = isExam ? "考卷日：" + exSubs.map(s => (V162_SUB_META[s] || {}).full || s).join(" + ") : "";
        const badgesHtml = isExam
          ? `<span style="position:absolute;top:1px;right:1px;display:inline-flex;gap:1px">${exSubs.slice(0, 2).map(s => { const m = V162_SUB_META[s] || V162_SUB_META.math; return `<span style="font-size:7.5px;line-height:1;padding:1px 2px;border-radius:3px;background:${m.varColor};color:#fff;font-weight:800">${m.short}</span>`; }).join("")}</span>`
          : "";

        html += `
          <button type="button" data-action="jump-date" data-date="${iso}" title="${escapeHtml(examTip)}" style="height:32px"
            class="rounded-lg flex flex-col items-center justify-center relative text-[10px] tabular-nums transition ${subCls}">
            ${badgesHtml}
            <span style="${isExam ? "margin-top:3px" : ""}">${d}</span>
            ${dotBg ? `<span style="width:5px;height:5px;border-radius:999px;background:${dotBg};margin-top:1px"></span>` : `<span style="width:5px;height:5px;margin-top:1px"></span>`}
          </button>
        `;
      }
      const _mgEl = document.getElementById("miniCalGrid"); _mgEl.innerHTML = html;
      v163BindHorizontalSwipe(_mgEl, () => v163StepMainCalMonth(1), () => v163StepMainCalMonth(-1));
    }

    function renderMilestonesSidebar() {
      const container = document.getElementById("milestoneJumpList");
      const ms = SCHEDULE_DATA.filter(d => d.milestone);
      container.innerHTML = ms.map(d => `
        <button type="button" data-action="jump-date" data-date="${d.date}"
          class="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-50 transition flex items-start gap-2 group">
          <span class="text-[11px] font-bold text-[#78350F] tabular-nums shrink-0 mt-0.5">${d.date.slice(5)}</span>
          <span class="text-xs text-slate-600 group-hover:text-[#78350F] leading-snug">${escapeHtml(d.milestone)}</span>
        </button>
      `).join("");
    }

    function renderFullCalendarAndStats() {
      _v163LiveMapCache = null;
      const stats = computeStats();
      const overallPct = ((stats.partialOrFullDays / SCHEDULE_DATA.length) * 100).toFixed(1);
      document.getElementById("statOverallPct").textContent = `总进度 ${overallPct}%（已打卡 ${stats.partialOrFullDays} / 391 天）`;
      document.getElementById("statOverallBar").style.width = `${overallPct}%`;
      document.getElementById("statMathDays").textContent = stats.mathDays;
      document.getElementById("statSignalDays").textContent = stats.signalDays;
      document.getElementById("statEnglishDays").textContent = stats.englishDays;
      document.getElementById("statPoliticsDays").textContent = stats.politicsDays;
      document.getElementById("statReviewDays").textContent = stats.reviewDays;

      // Full Month Grid
      const y = appState.calYear;
      const m = appState.calMonth;
      document.getElementById("fullCalTitle").textContent = `${y}年${String(m).padStart(2, "0")}月`;

      const firstDay = new Date(y, m - 1, 1);
      const startOffset = (firstDay.getDay() + 6) % 7;
      const daysInMonth = new Date(y, m, 0).getDate();

      let html = "";
      for (let i = 0; i < startOffset; i++) html += `<div class="min-h-[4.2rem] rounded-xl bg-slate-50/40"></div>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const rec = SCHEDULE_MAP[iso];
        if (!rec) {
          const d2Cfg = typeof window.v200GetExamDay2 === "function" ? window.v200GetExamDay2() : { date: "2027-12-19" };
          if (iso === d2Cfg.date) {
            html += `<button type="button" onclick="(function(){var el=document.getElementById('v200ExamDay2CalBox');if(el){el.scrollIntoView({behavior:'smooth',block:'center'});el.style.outline='2px solid #4F46E5';setTimeout(function(){el.style.outline='';},1600);}})()" title="初试第二天安排（待官方确认）：考研数学二、西南大学844信号与系统。独立模块，不计入391天计划。" class="min-h-[4.4rem] sm:min-h-[5.2rem] rounded-xl border-2 border-dashed border-indigo-400 bg-indigo-50/80 p-1.5 sm:p-2 text-left flex flex-col justify-between hover:shadow-xs transition">
              <div class="flex items-center justify-between w-full">
                <span class="text-xs font-bold tabular-nums text-indigo-800">${d}</span>
                <span class="text-[9px] font-semibold text-indigo-600">待确认</span>
              </div>
              <div class="space-y-0.5 w-full">
                <div class="text-[10px] font-bold text-indigo-900 leading-tight">📌 初试第二天</div>
                <div class="text-[9px] text-indigo-700 truncate">数二 · 844(待定)</div>
              </div>
            </button>`;
            continue;
          }
          html += `<div class="min-h-[4.2rem] rounded-xl bg-slate-50/50 p-1.5 text-xs text-slate-300 tabular-nums">${d}</div>`;
          continue;
        }
        const prog = getDayProgress(iso);
        const exSubs = v162GetExamSubs(rec);
        const isExam = exSubs.length > 0;
        let bg = "bg-white border-slate-200/80";
        if (exSubs.length >= 2) bg = "v162-sub-multi";
        else if (isExam) bg = `v162-sub-${exSubs[0]}`;
        else if (prog.pct === 100 || prog.done > 0) bg = "bg-amber-50 border-amber-300";
        if (iso === appState.selectedDate) bg += " ring-2 ring-[#1D4ED8]";
        const examPillsHtml = isExam
          ? `<div class="flex flex-wrap gap-1">${exSubs.map(s => { const m = V162_SUB_META[s] || V162_SUB_META.math; return `<span style="background:${m.varColor};color:#fff;padding:1px 5px;border-radius:5px;font-size:9.5px;font-weight:800;line-height:1.3">${m.name}卷</span>`; }).join("")}</div>`
          : "";

        html += `
          <button type="button" data-action="jump-date" data-date="${iso}"
            class="min-h-[4.4rem] sm:min-h-[5.2rem] rounded-xl border ${bg} p-1.5 sm:p-2 text-left flex flex-col justify-between hover:shadow-xs transition">
            <div class="flex items-center justify-between w-full">
              <span class="text-xs font-bold tabular-nums">${d}</span>
              <span class="text-[10px] opacity-60 hidden sm:inline tabular-nums">D${rec.day}</span>
            </div>
            <div class="space-y-0.5 w-full">
              ${rec.milestone ? `<div class="text-[10px] font-bold text-[#78350F] truncate">★ ${escapeHtml(rec.milestone.slice(0, 6))}</div>` : ""}
              ${examPillsHtml}
              ${prog.done > 0 ? `<div class="text-[10px] font-semibold text-amber-700 tabular-nums">${prog.done}/${prog.total}</div>` : ""}
            </div>
          </button>
        `;
      }
      const _fgEl = document.getElementById("fullCalGrid"); _fgEl.innerHTML = html;
      v163BindHorizontalSwipe(_fgEl, () => v163StepMainCalMonth(1), () => v163StepMainCalMonth(-1));

      renderExamScoreChart();
      renderWeeklyHoursChart();
      renderSubjectTimeComparison();
    }

    function renderExamScoreChart() {
      const targets = normalizeScoreTargets(appState.scoreTargets);
      appState.scoreTargets = targets;

      const tMath = document.getElementById("targetMathInput");
      const tSig = document.getElementById("targetSignalInput");
      const tEng = document.getElementById("targetEnglishInput");
      const tPol = document.getElementById("targetPoliticsInput");
      if (tMath && document.activeElement !== tMath) tMath.value = targets.math;
      if (tSig && document.activeElement !== tSig) tSig.value = targets.signal;
      if (tEng && document.activeElement !== tEng) tEng.value = targets.english;
      if (tPol && document.activeElement !== tPol) tPol.value = targets.politics;
      const totEl = document.getElementById("targetTotalDisplay");
      if (totEl) {
        const totalTarget = targets.math + targets.signal + targets.english + targets.politics;
        totEl.textContent = `目标总分 ${totalTarget} / 500`;
      }

      const pointsBySub = { math: [], signal: [], english: [], politics: [] };
      const labelsSet = new Set();

      Object.keys(appState.exams).sort().forEach(d => {
        const entry = appState.exams[d] || {};
        ["math", "signal", "english", "politics"].forEach(sub => {
          if (entry[sub] && entry[sub].score !== "" && entry[sub].score !== null && entry[sub].score !== undefined) {
            const val = Number(entry[sub].score);
            if (!isNaN(val)) {
              labelsSet.add(d);
              pointsBySub[sub].push({ date: d, score: val });
            }
          }
        });
      });

      const labels = Array.from(labelsSet).sort();
      const avgEl = document.getElementById("examAvgSummary");
      if (avgEl) {
        if (labels.length === 0) {
          avgEl.textContent = "录入考卷成绩后自动生成各科走势曲线与目标对比";
        } else {
          const fmt = arr => arr.length ? (arr.reduce((a, b) => a + b.score, 0) / arr.length).toFixed(1) : "--";
          avgEl.textContent = `全期均分 · 数 ${fmt(pointsBySub.math)} / 信 ${fmt(pointsBySub.signal)} / 英 ${fmt(pointsBySub.english)} / 政 ${fmt(pointsBySub.politics)}`;
        }
      }

      // Render Last-3-Exams Average vs Target Gap Cards
      const gapGrid = document.getElementById("scoreTargetGapGrid");
      if (gapGrid) {
        const subDefs = [
          { id: "math", label: "考研数学（数二）", max: 150, color: "#1D4ED8", bg: "bg-blue-50/50 border-blue-100" },
          { id: "signal", label: "西大844信号", max: 150, color: "#0891B2", bg: "bg-cyan-50/50 border-cyan-100" },
          { id: "english", label: "考研英语", max: 100, color: "#B45309", bg: "bg-amber-50/50 border-amber-100" },
          { id: "politics", label: "考研政治", max: 100, color: "#0891B2", bg: "bg-sky-50/50 border-sky-100" }
        ];
        gapGrid.innerHTML = subDefs.map(sd => {
          const pts = pointsBySub[sd.id];
          const recent = pts.slice(-3);
          const target = targets[sd.id];
          if (!recent.length) {
            return `<div class="rounded-xl p-3 border ${sd.bg}">
              <div class="flex items-center justify-between text-[11px] font-semibold" style="color:${sd.color}">
                <span>${sd.label}</span><span class="tabular-nums">目标 ${target}</span>
              </div>
              <div class="mt-1.5 text-xs text-slate-400">暂无成绩记录</div>
            </div>`;
          }
          const avg3 = recent.reduce((a, b) => a + b.score, 0) / recent.length;
          const diff = avg3 - target;
          const diffSign = diff >= 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1);
          const statusHtml = diff >= 0
            ? `<span class="text-amber-700 font-bold">已达标 (${diffSign}分)</span>`
            : `<span class="text-[#B91C1C] font-bold">距目标差 ${Math.abs(diff).toFixed(1)} 分</span>`;
          return `<div class="rounded-xl p-3 border ${sd.bg}">
            <div class="flex items-center justify-between text-[11px] font-semibold" style="color:${sd.color}">
              <span>${sd.label}</span><span class="tabular-nums">目标 ${target}/${sd.max}</span>
            </div>
            <div class="mt-1 flex items-baseline justify-between gap-1">
              <span class="text-base font-bold text-slate-800 tabular-nums">${avg3.toFixed(1)} <span class="text-[10px] font-normal text-slate-500">近${recent.length}次均分</span></span>
            </div>
            <div class="mt-0.5 text-[11px] tabular-nums">${statusHtml}</div>
          </div>`;
        }).join("");
      }

      // Update filter buttons UI
      const filter = appState.scoreChartFilter || "all";
      document.querySelectorAll(".score-filter-btn").forEach(btn => {
        const active = btn.dataset.scoreFilter === filter;
        btn.className = active
          ? "score-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#78350F] text-white"
          : "score-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-600 hover:bg-slate-200";
      });

      const displayLabels = labels.length ? labels.map(d => d.slice(5)) : ["待录分"];
      const makeSeries = sub => labels.length
        ? labels.map(d => { const f = pointsBySub[sub].find(p => p.date === d); return f ? f.score : null; })
        : [null];

      const seriesMeta = [
        { id: "math", label: "考研数学 (150分)", targetLabel: `数学目标 (${targets.math}分)`, color: "#1D4ED8", bg: "rgba(29,78,216,0.12)", max: 150 },
        { id: "signal", label: "西大844信号 (150分)", targetLabel: `844目标 (${targets.signal}分)`, color: "#0891B2", bg: "rgba(109,40,217,0.12)", max: 150 },
        { id: "english", label: "考研英语 (100分)", targetLabel: `英语目标 (${targets.english}分)`, color: "#B45309", bg: "rgba(180,83,9,0.12)", max: 100 },
        { id: "politics", label: "考研政治 (100分)", targetLabel: `政治目标 (${targets.politics}分)`, color: "#0891B2", bg: "rgba(109,40,217,0.12)", max: 100 }
      ];

      const activeSubs = filter === "all" ? seriesMeta : seriesMeta.filter(s => s.id === filter);
      const datasets = [];
      activeSubs.forEach(s => {
        datasets.push({
          label: s.label,
          data: makeSeries(s.id),
          borderColor: s.color,
          backgroundColor: s.bg,
          tension: 0.25,
          spanGaps: true,
          pointRadius: 4
        });
        if (targets[s.id] > 0) {
          datasets.push({
            label: s.targetLabel,
            data: displayLabels.map(() => targets[s.id]),
            borderColor: s.color,
            borderDash: [6, 4],
            borderWidth: 1.5,
            pointRadius: 0,
            fill: false
          });
        }
        const nl = s.max === 100 ? 35 : 53;
        datasets.push({
          label: `国家线参考 ${nl} (2026工学A)`,
          data: displayLabels.map(() => nl),
          borderColor: "#64748B",
          borderDash: [2, 3],
          borderWidth: 1,
          pointRadius: 0,
          fill: false
        });
      });

      const yMax = (filter === "english" || filter === "politics") ? 100 : 150;
      const ctx = document.getElementById("examScoreChart").getContext("2d");
      if (examChartInstance) examChartInstance.destroy();
      examChartInstance = new Chart(ctx, {
        type: "line",
        data: { labels: displayLabels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { min: 0, max: yMax, ticks: { stepSize: yMax === 100 ? 20 : 25 } }
          },
          plugins: {
            legend: { position: "top", labels: { boxWidth: 12, font: { size: 11 } } }
          }
        }
      });
    }

