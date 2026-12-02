/* 28考研打卡 · v208 等价重构模块: src/views/study-tools.js (原 index.html L4905-L7124) */
    // ==================== V68 新手引导 / 四级倒计时 / 复试电路 / 部署体检 ====================
    const V68_CET_DATE = "2026-12-12";
    const V68_CET_TASKS = [
      { k: "words", t: "每天 30 个四级词（今日单词卡已内置）" },
      { k: "listen", t: "本周 2 套听力真题（先做题再精听）" },
      { k: "write", t: "本周 1 篇作文 + 1 篇翻译，手写限时" },
      { k: "mock", t: "12/10 后每天 1 套完整真题，按考试时间做" }
    ];
    const V68_QIU = [
      ["1", "电路模型和电路定律", "KCL/KVL、元件伏安、受控源"],
      ["2", "电阻电路的等效变换", "串并联、Y-Δ、电源等效"],
      ["3", "电阻电路的一般分析", "节点/回路/网孔法"],
      ["4", "电路定理", "叠加、戴维南、诺顿、最大功率"],
      ["5", "含运算放大器的电阻电路", "虚短虚断、理想运放"],
      ["6", "储能元件", "电容电感伏安与储能"],
      ["7", "一阶、二阶电路时域分析", "三要素、阶跃/冲激响应"],
      ["8", "相量法", "相量、阻抗导纳"],
      ["9", "正弦稳态电路分析", "功率、谐振、最大功率"],
      ["10", "含耦合电感的电路", "互感、理想变压器"],
      ["11", "电路频率响应", "网络函数、滤波器、谐振曲线"],
      ["12", "三相电路", "星三角、对称/不对称"],
      ["13", "非正弦周期电流电路", "傅里叶分解、有效值"],
      ["14", "线性动态电路的复频域分析", "拉氏变换、s 域等效"],
      ["15", "电路方程的矩阵形式", "关联矩阵、状态方程"],
      ["16", "二端口网络", "Z/Y/H/ABCD 参数"],
      ["17", "非线性电路", "分段线性、小信号"],
      ["18", "均匀传输线", "波过程、特性阻抗"]
    ];
    function v68LS(key, dft) { try { const v = JSON.parse(localStorage.getItem(key) || "null"); return v == null ? dft : v; } catch (e) { return dft; } }
    function v68LSSet(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
    function v68RenderOnboard() {
      const box = document.getElementById("v68OnboardCard");
      if (!box) return;
      let done = "";
      try { done = localStorage.getItem("kaoyan28_onboard_v68") || ""; } catch (e) {}
      if (done === "done") { box.classList.add("hidden"); box.innerHTML = ""; return; }
      box.classList.remove("hidden");
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2">'
        + '<span class="text-xs font-bold" style="color:#0369A1">👋 三步上手</span>'
        + '<button type="button" data-v68-onboard="1" class="text-[11px] font-semibold text-slate-500 hover:text-slate-700">知道了，不再显示</button></div>'
        + '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">'
        + '<button type="button" data-v68-go="today" class="text-left rounded-xl bg-white/80 border border-sky-200 px-3 py-2"><div class="text-[11px] font-bold" style="color:#0369A1">① 早上看时间轴</div><div class="text-[10px] text-slate-500 mt-0.5">点「▶ 一键开始」，保底做完就过关</div></button>'
        + '<button type="button" data-v68-go="exam" class="text-left rounded-xl bg-white/80 border border-sky-200 px-3 py-2"><div class="text-[11px] font-bold" style="color:#0369A1">② 考卷日 3h 计时</div><div class="text-[10px] text-slate-500 mt-0.5">到点录分，自动算达标和失分结构</div></button>'
        + '<button type="button" data-v68-go="review" class="text-left rounded-xl bg-white/80 border border-sky-200 px-3 py-2"><div class="text-[11px] font-bold" style="color:#0369A1">③ 晚上清到期错题</div><div class="text-[10px] text-slate-500 mt-0.5">周日看本周执行复盘，月底复制月报</div></button>'
        + '</div>';
    }
    function v68SaveCet(k, val) {
      const checks = v68LS("kaoyan28_cet4_v68", {});
      checks[k] = Boolean(val);
      v68LSSet("kaoyan28_cet4_v68", checks);
    }
    function v68RetestState() {
      const st = v68LS("kaoyan28_retest_v68", { chapters: {}, exams: [] });
      if (st && st.hu) { delete st.hu; try { localStorage.setItem("kaoyan28_retest_v68", JSON.stringify(st)); } catch (e) {} }
      return st;
    }
    // v93 复试电路解锁门：初试全部考完后自动解锁；初试结束前保持锁定
    const V93_RETEST_GATE_KEY = "kaoyan28_retest_gate_v94";
    const V93_RETEST_WELCOME_KEY = "kaoyan28_retest_welcome_v94";
    const V93_RETEST_OPEN_AT = new Date(2027, 11, 19, 17, 0, 0).getTime(); // 2027-12-19 17:00，初试最后一科结束
    const V93_RETEST_OPEN_TEXT = "2027年12月19日 17:00";
    function v93RetestGate() { return v68LS(V93_RETEST_GATE_KEY, {}); }
    function v93RetestOpenTimeReached() { return Date.now() >= V93_RETEST_OPEN_AT; }
    function v93RetestDaysLeft() {
      const n = new Date();
      const today = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
      return Math.max(0, Math.round((new Date(2027, 11, 19).getTime() - today) / 86400000));
    }
    function v93RetestUnlocked() {
      const g = v93RetestGate();
      if (g.manualLocked) return false;
      if (g.unlocked) return true;
      if (!v93RetestOpenTimeReached()) return false;
      v68LSSet(V93_RETEST_GATE_KEY, { mode: "examEnd", unlocked: true, auto: true, at: new Date().toISOString() });
      setTimeout(() => { try { showToast("初试已结束，复试电路已自动解锁"); } catch (e) {} }, 0);
      return true;
    }
    function v93RetestDoneCount() {
      const st = v68RetestState();
      return V68_QIU.filter(c => !!st.chapters["q" + c[0]]).length;
    }
    function v93RenderRetestLockUI(done) {
      const unlocked = v93RetestUnlocked();
      const nav = document.querySelector('.tab-btn[data-tab="retest"]');
      if (nav) nav.classList.toggle("is-locked", !unlocked);
      const badge = document.getElementById("navRetestBadge");
      if (badge) {
        badge.textContent = unlocked ? "邱 " + (typeof done === "number" ? done : v93RetestDoneCount()) + "/18" : "初试后";
        badge.classList.toggle("is-locked", !unlocked);
      }
    }
    function v93OpenRetestGate() {
      const el = document.getElementById("v93RetestGate");
      if (!el) return;
      const reached = v93RetestOpenTimeReached();
      const title = document.getElementById("v93GateTitle");
      const sub = document.getElementById("v93GateSub");
      const days = document.getElementById("v93GateDays");
      const cancel = document.getElementById("v93GateCancel");
      const confirm = document.getElementById("v93GateConfirm");
      if (title) title.textContent = reached ? "复试电路已暂时锁定" : "复试电路 · 初试结束后解锁";
      if (sub) sub.innerHTML = reached
        ? "初试已经结束，但这一页被手动锁定了。点「重新解锁」可以继续使用，进度不会丢失。"
        : "初试四科全部考完后自动打开；在 <b>" + V93_RETEST_OPEN_TEXT + "</b> 前保持锁定，点左侧「复试电路」不会进入。";
      if (days) days.textContent = String(reached ? 0 : v93RetestDaysLeft());
      if (cancel) cancel.textContent = reached ? "继续锁定" : "继续等初试结束";
      if (confirm) {
        confirm.style.display = reached ? "" : "none";
        confirm.disabled = !reached;
        confirm.textContent = "重新解锁";
      }
      const welcome = document.getElementById("v93RetestWelcome");
      if (welcome) welcome.classList.add("hidden");
      el.classList.remove("hidden");
      v93SyncGateOpenState();
      setTimeout(() => { if (cancel) cancel.focus(); }, 40);
    }
    function v93SyncGateOpenState() {
      const gate = document.getElementById("v93RetestGate");
      const welcome = document.getElementById("v93RetestWelcome");
      const open = (gate && !gate.classList.contains("hidden")) || (welcome && !welcome.classList.contains("hidden"));
      document.documentElement.classList.toggle("v93-gate-open", !!open);
    }
    function v93CloseRetestGate() {
      const el = document.getElementById("v93RetestGate");
      if (el) el.classList.add("hidden");
      v93SyncGateOpenState();
    }
    function v93ConfirmRetestUnlock() {
      if (!v93RetestOpenTimeReached()) {
        showToast("初试还没结束，复试电路暂不开放");
        return;
      }
      const prev = v93RetestGate();
      v68LSSet(V93_RETEST_GATE_KEY, { mode: "examEnd", unlocked: true, manualLocked: false, at: new Date().toISOString(), lastAt: prev.lastAt || "" });
      v93CloseRetestGate();
      v93RenderRetestLockUI();
      v93EnterStudyMode();
    }
    function v93RelockRetest() {
      try { v70MockReset(); } catch (e) {}
      const cur = v93RetestGate();
      const reached = v93RetestOpenTimeReached();
      const ok = window.confirm(reached
        ? "重新锁定后，左侧「复试电路」会暂时关闭；因为初试已经结束，随时可以点「重新解锁」。进度不会删除，确定吗？"
        : "重新锁定后，左侧「复试电路」会保持关闭，直到初试全部结束自动解锁。进度不会删除，确定重新锁定吗？");
      if (!ok) return;
      v68LSSet(V93_RETEST_GATE_KEY, { mode: "examEnd", unlocked: false, manualLocked: true, at: cur.at || "", lockedAt: new Date().toISOString() });
      v93RenderRetestLockUI();
      if (v93StudyModeActive()) { v93CUi.legacy = false; v93SetStudyMode(false); }
      switchTab("today");
      showToast("复试电路已重新锁定");
    }
    function v93RetestWelcomeSeen() {
      return !!v68LS(V93_RETEST_WELCOME_KEY, {}).seen;
    }
    function v93MarkRetestWelcomeSeen() {
      v68LSSet(V93_RETEST_WELCOME_KEY, { seen: true, at: new Date().toISOString() });
    }
    function v93ShowRetestWelcome() {
      const el = document.getElementById("v93RetestWelcome");
      if (!el || !v93RetestUnlocked() || v93RetestWelcomeSeen()) return false;
      const gate = document.getElementById("v93RetestGate");
      if (gate && !gate.classList.contains("hidden")) return false;
      el.classList.remove("hidden");
      v93SyncGateOpenState();
      setTimeout(() => { const btn = document.getElementById("v93WelcomeEnter"); if (btn) btn.focus(); }, 40);
      return true;
    }
    function v93CloseRetestWelcome(markSeen = true) {
      if (markSeen) v93MarkRetestWelcomeSeen();
      const el = document.getElementById("v93RetestWelcome");
      if (el) el.classList.add("hidden");
      v93SyncGateOpenState();
    }
    function v93EnterRetestFromWelcome() {
      v93EnterStudyMode();
    }
    // ==================== V64 月报 / 院校卡 / 番茄钟 / 重做卷 / 总分看板 / 背记库 ====================
    const V64_SCHOOL_KEY = "kaoyan28_school_v64";
    const V64_POMO_KEY = "kaoyan28_pomo_v64";
    const V64_GOALREF_KEY = "kaoyan28_goalref_v64";
    const V64_MEMO_STAR_KEY = "kaoyan28_memo_star_v64";
    const V64_SUBS = [{ k: "math", n: "数学" }, { k: "signal", n: "844" }, { k: "english", n: "英语" }, { k: "politics", n: "政治" }];
    const V64_SUB_CN = { math: "考研数学", signal: "西大844信号", english: "英语", politics: "考研政治" };

    function v64ReadJSON(key, dft) {
      try { const v = JSON.parse(localStorage.getItem(key) || "null"); return v == null ? dft : v; } catch (e) { return dft; }
    }
    function v64WriteJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { } }

    // ---------- 1. 月报 ----------
    const v64m = { offset: 0, last: null };
    function v64MonthRange(offset) {
      const base = new Date(v61Today() + "T00:00:00");
      const s = new Date(base.getFullYear(), base.getMonth() + offset, 1);
      const e = new Date(s.getFullYear(), s.getMonth() + 1, 0);
      return { start: v61ISO(s), end: v61ISO(e), label: (s.getMonth() + 1) + " 月 · " + s.getFullYear(), days: e.getDate() };
    }
    function v64RangeExamAvg(start, end) {
      const out = {};
      V64_SUBS.forEach(s => { out[s.k] = { n: 0, sum: 0 }; });
      Object.keys(appState.exams || {}).forEach(d => {
        if (d < start || d > end) return;
        const e = appState.exams[d] || {};
        V64_SUBS.forEach(s => {
          const rec = e[s.k];
          if (rec && rec.score !== "" && rec.score != null && isFinite(Number(rec.score))) { out[s.k].n++; out[s.k].sum += Number(rec.score); }
        });
      });
      return out;
    }
    function v64MonthTiles(st, examN, examAvg) {
      return [
        ["打卡天数", st.checkDays, "天", "#ECFEFF", "#A5F3FC", "#155E75"],
        ["完成率", st.rate, "%", "#F0FDFA", "#99F6E4", "#115E59"],
        ["学习时长", st.hrs.toFixed(1), "h", "#EFF6FF", "#BFDBFE", "#1E40AF"],
        ["新增错题", st.mistakes, "条", "#FFF7ED", "#FED7AA", "#9A3412"],
        ["标准卷", st.examDone + "/" + st.examTotal, "场", "#FFFBEB", "#FDE68A", "#78350F"],
        ["模考均分", examN ? Math.round(examAvg) : "—", "分", "#F8FAFC", "#CBD5E1", "#334155"]
      ];
    }
    function v64RenderMonth() {
      const rg = v64MonthRange(v64m.offset);
      const st = v61WeekStats(rg.start, rg.end);
      const lbl = document.getElementById("v64MonthRange");
      if (lbl) lbl.textContent = rg.label + " · " + st.checkDays + "/" + rg.days + " 天有记录";
      const ex = v64RangeExamAvg(rg.start, rg.end);
      const examN = V64_SUBS.reduce((a, s) => a + ex[s.k].n, 0);
      const examAvg = examN ? (V64_SUBS.reduce((a, s) => a + ex[s.k].sum, 0) / examN) : 0;
      const kp = document.getElementById("v64MonthKpis");
      if (kp) {
        kp.innerHTML = v64MonthTiles(st, examN, examAvg).map(t => '<div class="rounded-xl border px-2 py-1.5" style="background:' + t[3] + ";border-color:" + t[4] + '"><div class="text-[10px] font-semibold" style="color:' + t[5] + '">' + t[0] + '</div><div class="text-base font-extrabold tabular-nums" style="color:' + t[5] + '">' + t[1] + '<span class="text-[10px] font-normal ml-0.5">' + t[2] + "</span></div></div>").join("");
      }
      const mk = (appState.mistakes || []).filter(m => m.date && m.date >= rg.start && m.date <= rg.end);
      const tgt = normalizeScoreTargets(appState.scoreTargets);
      const rank = V64_SUBS.map(s => {
        const cnt = mk.filter(m => m.subject === V64_SUB_CN[s.k]).length;
        const avg = ex[s.k].n ? ex[s.k].sum / ex[s.k].n : null;
        const t = Number(tgt[s.k]) || 0;
        const gap = avg == null || !t ? 0 : Math.round((avg - t) * 10) / 10;
        return { n: s.n, cnt: cnt, avg: avg, gap: gap, w: cnt * 10 + (gap < 0 ? -gap : 0) };
      }).sort((a, b) => b.w - a.w);
      const weak = document.getElementById("v64MonthWeak");
      if (weak) {
        const top = rank.slice(0, 2).map(r => r.n + "（错题 " + r.cnt + " 条" + (r.avg != null ? "，均分 " + Math.round(r.avg) : "") + (r.gap < 0 ? "，差目标 " + (-r.gap) : "") + "）");
        weak.innerHTML = '<span class="font-bold" style="color:#155E75">📍 本月优先补：</span>' + escapeHtml(top.join(" · ")) + '<span class="block mt-1" style="color:#0E7490">' + v64MonthAdvice(rank[0]) + "</span>";
      }
      const bars = document.getElementById("v64MonthBars");
      if (bars && st.rows.length) {
        bars.innerHTML = st.rows.map(r => {
          const p = r.plan ? Math.round(r.done * 100 / r.plan) : 0;
          const h = Math.max(3, p);
          const col = p >= 80 ? "#0891B2" : (p >= 50 ? "#22D3EE" : "#E2E8F0");
          return '<div class="flex-1 flex flex-col items-center justify-end gap-0.5 h-full" title="' + r.date + ' 完成 ' + r.done + "/" + r.plan + '"><div class="w-full rounded-sm" style="height:' + h + '%;background:' + col + '"></div><span class="text-[8px] tabular-nums" style="color:#64748B">' + Number(r.date.slice(8)) + "</span></div>";
        }).join("");
      }
      v64m.last = { label: rg.label, st: st, examN: examN, examAvg: examAvg, rank: rank };
    }
    function v64MonthAdvice(r) {
      if (!r) return "先攒够数据：本月至少完整打卡 10 天再诊断";
      if (r.cnt >= 6) return "错题集中，建议每天固定 30 分钟只重做这一科的同知识点错题";
      if (r.gap <= -15) return "分数差得多，优先补基础章节，别再刷整卷";
      if (r.gap < 0) return "差一点，针对失分题型做专项 20 题即可";
      return "节奏正常，保持当前任务量";
    }
    function v64MonthCopy() {
      if (!v64m.last) v64RenderMonth();
      const L = v64m.last;
      if (!L) return;
      const lines = ["【" + L.label + " 月报】", "打卡 " + L.st.checkDays + " 天 · 完成率 " + L.st.rate + "% · 学习 " + L.st.hrs.toFixed(1) + "h · 新增错题 " + L.st.mistakes + " 条", "标准卷 " + L.st.examDone + "/" + L.st.examTotal + " 场" + (L.examN ? " · 模考 " + L.examN + " 次，均分 " + Math.round(L.examAvg) : ""), "薄弱：" + L.rank.slice(0, 2).map(r => r.n + " 错题 " + r.cnt + " 条" + (r.avg != null ? " 均分 " + Math.round(r.avg) : "")).join("；"), "建议：" + v64MonthAdvice(L.rank[0])];
      copyTextSmart(lines.join("\n"), "月报已复制");
    }

    // ---------- 2. 院校卡 ----------
    const V64_SCHOOL_DFT = { quota: "60（含推免，待核）", apply: "约 200（待核）", line: "290（自设，待核）", reexam: "电路分析（邱关源《电路》第5版）", book: "吴大正《信号与线性系统分析》第5版；邱关源《电路》第5版" };
    const V64_SCH_FIELDS = [["quota", "Quota"], ["apply", "Apply"], ["line", "Line"], ["reexam", "Reexam"], ["book", "Book"]];
    function v64SchoolLoad() { const o = v64ReadJSON(V64_SCHOOL_KEY, {}); return Object.assign({}, V64_SCHOOL_DFT, o); }
    function v64RenderSchool() {
      const d = v64SchoolLoad();
      V64_SCH_FIELDS.forEach(p => {
        const el = document.getElementById("v64Sch" + p[1]);
        if (el && el !== document.activeElement) el.value = d[p[0]] || "";
      });
    }
    function v64SaveSchool() {
      const d = {};
      V64_SCH_FIELDS.forEach(p => { const el = document.getElementById("v64Sch" + p[1]); d[p[0]] = el ? String(el.value).trim() : ""; });
      v64WriteJSON(V64_SCHOOL_KEY, d);
      v64RenderSchool();
      showToast("院校卡已保存（本机）");
    }

    // ---------- 3. 番茄钟 ----------
    const v64p = { len: 25, left: 25 * 60, run: false, tid: null };
    function v64PomoDay() { const o = v64ReadJSON(V64_POMO_KEY, {}); const d = v61Today(); return o[d] || { min: 0, n: 0 }; }
    function v64PomoSaveDay(rec) { const o = v64ReadJSON(V64_POMO_KEY, {}); o[v61Today()] = rec; v64WriteJSON(V64_POMO_KEY, o); }
    function v64PomoFmt(sec) { const s = Math.max(0, sec); return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0"); }
    function v64PomoRender() {
      const clk = document.getElementById("v64PomoClock");
      if (clk) clk.textContent = v64PomoFmt(v64p.left);
      const st = document.getElementById("v64PomoStat");
      if (st) { const d = v64PomoDay(); st.textContent = "今日专注 " + (d.min || 0) + " 分钟 · " + (d.n || 0) + " 个番茄"; }
      const btn = document.getElementById("btnV64PomoStart");
      if (btn) btn.textContent = v64p.run ? "暂停" : (v64p.left === v64p.len * 60 ? "开始" : "继续");
      const sel = document.getElementById("v64PomoLen");
      if (sel && sel !== document.activeElement) sel.value = String(v64p.len);
    }
    function v64PomoSet(len) {
      v64p.len = len; v64p.left = len * 60; v64p.run = false;
      if (v64p.tid) { clearInterval(v64p.tid); v64p.tid = null; }
      v64PomoRender();
    }
    function v167SavePomo() {
      try { localStorage.setItem("kaoyan28_v167_pomo_timer", JSON.stringify({ len: v64p.len, left: v64p.left, run: v64p.run, endAt: v64p.endAt || null })); } catch (e) {}
    }
    function v167PomoTick() {
      if (!v64p.run || !v64p.endAt) return;
      v64p.left = Math.max(0, Math.ceil((v64p.endAt - Date.now()) / 1000));
      if (v64p.left <= 0) {
        clearInterval(v64p.tid); v64p.tid = null; v64p.run = false; v64p.endAt = null;
        const d = v64PomoDay(); d.min = (d.min || 0) + v64p.len; d.n = (d.n || 0) + 1;
        v64PomoSaveDay(d);
        v64p.left = v64p.len * 60;
        v167SavePomo();
        showToast("番茄完成：" + v64p.len + " 分钟，站起来走 2 分钟");
      }
      v64PomoRender();
    }
    function v64PomoToggle() {
      if (v64p.run) {
        v167PomoTick();
        v64p.run = false; v64p.endAt = null;
        if (v64p.tid) { clearInterval(v64p.tid); v64p.tid = null; }
        v167SavePomo();
        v64PomoRender();
        return;
      }
      if (v64p.left <= 0) v64p.left = v64p.len * 60;
      v64p.run = true;
      v64p.endAt = Date.now() + v64p.left * 1000;
      v167SavePomo();
      v64p.tid = setInterval(v167PomoTick, 500);
      v64PomoRender();
    }
    function v64PomoReset() {
      if (v64p.tid) { clearInterval(v64p.tid); v64p.tid = null; }
      v64p.run = false; v64p.endAt = null; v64p.left = v64p.len * 60;
      v167SavePomo();
      v64PomoRender();
    }

    // ---------- 4. 同类重做卷 ----------
    function v64RedoSub() { const el = document.getElementById("v64RedoSub"); return (el && el.value) || "all"; }
    function v64RedoKey(m) {
      const t = String(m.title || "");
      const p = t.split("·")[0];
      return (m.subject || "") + "|" + p.trim();
    }
    function v64RedoItems() {
      const sub = v64RedoSub();
      const list = (appState.mistakes || []).filter(m => m.tag !== "√" && (sub === "all" || m.subject === sub));
      list.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      return list.slice(0, 10);
    }
    function v64RedoGroupCount(items) {
      const s = {};
      items.forEach(m => { s[v64RedoKey(m)] = 1; });
      return Object.keys(s).length;
    }
    function v64RenderRedo() {
      const items = v64RedoItems();
      const cnt = document.getElementById("v64RedoCount");
      if (cnt) cnt.textContent = items.length + " 条待重做" + (items.length ? " · " + v64RedoGroupCount(items) + " 个知识点" : "");
      const box = document.getElementById("v64RedoList");
      if (!box) return;
      if (!items.length) {
        box.innerHTML = '<div class="py-3 text-center text-[11px]" style="color:#94A3B8">这一科没有待重做的错题，换科目或先去录两条。</div>';
        return;
      }
      box.innerHTML = items.map((m, i) => '<div class="rounded-lg border px-2 py-1.5 flex items-start gap-2" style="border-color:#FED7AA;background:#FFFBEB">' +
        '<span class="text-[10px] font-bold shrink-0" style="color:#9A3412">' + (i + 1) + "</span>" +
        '<div class="min-w-0"><div class="text-[11px] font-semibold truncate" style="color:#7C2D12">' + escapeHtml(m.title || "") + "</div>" +
        '<div class="text-[10px]" style="color:#B45309">' + escapeHtml(m.subject || "") + " · " + escapeHtml(m.date || "") + " · 到期 " + escapeHtml(m.srDue || "-") + "</div></div></div>").join("");
    }
    function v64PrintRedo() {
      const items = v64RedoItems();
      if (!items.length) { showToast("没有待重做的错题"); return; }
      let html = v62PrintHead("28考研 · 同类重做卷（" + items.length + " 题）", "生成于 " + v61Today() + " · 先独立重做，再对照末尾灰色答案");
      items.forEach((m, i) => {
        html += '<div style="margin:0 0 12px;padding-top:6px;border-bottom:1px dashed #CBD5E1;page-break-inside:avoid">' +
          '<div style="font-size:11pt;font-weight:700">' + (i + 1) + ". " + escapeHtml(m.title || "") + "</div>" +
          '<div style="font-size:8.5pt;color:#94A3B8;margin-top:2px">' + escapeHtml(m.subject || "") + " · 原记录 " + escapeHtml(m.date || "") + " · 重做日期 ____</div>" +
          '<div style="height:64px;border-bottom:1px solid #E2E8F0;margin-top:8px"></div>' +
          '<div style="height:64px;border-bottom:1px solid #E2E8F0"></div>' +
          '<div style="margin-top:6px;font-size:10pt">自查：结果 □对 □错 &nbsp;&nbsp; 卡在：__________</div></div>';
      });
      html += '<div style="page-break-before:always;font-size:11pt;font-weight:700;margin-bottom:8px">答案与错因（重做完再看）</div>';
      items.forEach((m, i) => {
        html += '<div style="margin-bottom:6px;font-size:9pt;color:#64748B">' + (i + 1) + ". " + escapeHtml(String(m.note || "（没写错因）").slice(0, 300)) + "</div>";
      });
      v62DoPrint(html);
    }
    function v64MarkRedo() {
      const items = v64RedoItems();
      if (!items.length) { showToast("没有待重做的错题"); return; }
      const ok = (typeof confirm === "function") ? confirm("把这 " + items.length + " 条标记为已掌握？标记后会退出复习队列。") : true;
      if (!ok) return;
      items.forEach(m => { m.tag = "√"; m.srDue = null; if (typeof SR_INTERVALS !== "undefined") m.srStage = SR_INTERVALS.length; });
      saveState();
      v64RenderRedo();
      showToast("已标记 " + items.length + " 条");
    }

    // ---------- 5. 总分/上岸看板 ----------
    function v64LastAvg(subKey, n) {
      const arr = [];
      Object.keys(appState.exams || {}).sort().forEach(d => {
        const rec = (appState.exams[d] || {})[subKey];
        if (rec && rec.score != null && rec.score !== "" && isFinite(Number(rec.score))) arr.push(Number(rec.score));
      });
      const last = arr.slice(-(n || 3));
      return { n: last.length, avg: last.length ? last.reduce((a, b) => a + b, 0) / last.length : null };
    }
    function v64GoalRef() { const v = Number(localStorage.getItem(V64_GOALREF_KEY)); return isFinite(v) && v > 0 ? v : 320; }
    function v64GoalModel() {
      const tgt = normalizeScoreTargets(appState.scoreTargets);
      const rows = V64_SUBS.map(s => { const a = v64LastAvg(s.k, 3); return { n: s.n, t: Number(tgt[s.k]) || 0, a: a.n ? a.avg : null }; });
      const known = rows.filter(r => r.a != null);
      const totalAvg = known.reduce((a, r) => a + r.a, 0);
      const totalTgt = rows.reduce((a, r) => a + r.t, 0);
      const ref = v64GoalRef();
      const d = new Date(v61Today() + "T00:00:00");
      const days = Math.max(0, Math.round((new Date("2027-12-18T00:00:00") - d) / 86400000));
      const weeks = Math.max(1, Math.ceil(days / 7));
      const gap = ref - totalAvg;
      return { rows: rows, known: known, totalAvg: totalAvg, totalTgt: totalTgt, ref: ref, weeks: weeks, gap: gap, need: gap > 0 ? Math.ceil(gap / weeks * 10) / 10 : 0 };
    }
    function v64RenderGoal() {
      const box = document.getElementById("v64GoalBody");
      if (!box) return;
      const m = v64GoalModel();
      const refEl = document.getElementById("v64GoalRef");
      if (refEl && refEl !== document.activeElement) refEl.value = String(m.ref);
      const head = "最近三次" + (m.known.length === 4 ? "四科" : "（" + m.known.length + " 科有分）") + "合计 " + Math.round(m.totalAvg) + " 分 · 目标 " + m.totalTgt + " · 参考线 " + m.ref;
      let verdict, tone;
      if (!m.known.length) { verdict = "还没录模考分，先录一场再看上岸差距"; tone = ["#F8FAFC", "#CBD5E1", "#334155"]; }
      else if (m.gap > 0) { verdict = "距参考线还差 " + Math.round(m.gap) + " 分，剩 " + m.weeks + " 周，每周约需 +" + m.need + " 分"; tone = ["#FFF7ED", "#FED7AA", "#9A3412"]; }
      else { verdict = "按最近三次均分已过参考线 " + Math.round(-m.gap) + " 分，重点守住不滑坡"; tone = ["#EFF6FF", "#BFDBFE", "#1E40AF"]; }
      box.innerHTML = '<div class="rounded-xl border px-3 py-2" style="background:' + tone[0] + ";border-color:" + tone[1] + ";color:" + tone[2] + '"><div class="text-[11px] font-semibold">' + escapeHtml(head) + '</div><div class="text-xs font-bold mt-1">' + escapeHtml(verdict) + "</div></div>" +
        '<div class="mt-2 space-y-1">' + m.rows.map(r => {
          const a = r.a == null ? null : Math.round(r.a);
          const diff = a == null ? null : a - r.t;
          const p = r.t ? Math.min(100, Math.round((a || 0) * 100 / r.t)) : 0;
          const col = diff != null && diff >= 0 ? "#0891B2" : "#F59E0B";
          return '<div class="flex items-center gap-2"><span class="w-9 text-[10px] font-semibold shrink-0" style="color:#334155">' + r.n + '</span><div class="flex-1 h-1.5 rounded-full overflow-hidden" style="background:#E2E8F0"><div style="width:' + p + '%;height:100%;background:' + col + '"></div></div><span class="text-[10px] tabular-nums shrink-0" style="color:#475569">' + (a == null ? "未录" : a + " / " + r.t + (diff >= 0 ? " ✓" : " 差 " + (-diff))) + "</span></div>";
        }).join("") + "</div>";
    }
    function v64SaveGoalRef() {
      const el = document.getElementById("v64GoalRef");
      if (!el) return;
      const v = Number(el.value);
      if (!isFinite(v) || v <= 0 || v > 500) { showToast("参考线填 1-500 之间的总分"); return; }
      localStorage.setItem(V64_GOALREF_KEY, String(Math.round(v)));
      v64RenderGoal();
      showToast("参考线已存：" + Math.round(v) + " 分");
    }

    // ---------- 6. 背记库 ----------
    const V64_MEMO_EN = [
      { k: "图表作文·四段框架", v: "① 描述图表（1 句总体趋势 + 2 个关键数据）；② 分析原因（2-3 条，社会/经济/心理角度）；③ 影响或问题；④ 预测/建议。全文 160-200 词，别超 220。" },
      { k: "开头段·趋势描述句", v: "The chart illustrates that ... rose steadily from ... in 20xx to ... in 20xx, an increase of nearly ...%.\n占比：... accounted for nearly half of the total.\n下降：... declined slightly, from ... to ..." },
      { k: "中间段·原因三句", v: "Several factors contribute to this trend. First, ... Second, ... More importantly, ...\n换角度：经济压力 / 观念变化 / 技术进步 / 政策推动。" },
      { k: "结尾段·预测与建议", v: "In light of the above, it is reasonable to predict that ... Therefore, it is advisable for ... to ...\n若写问题：... deserves more attention from both individuals and the society." },
      { k: "小作文·书信骨架", v: "Dear ...,\nI am writing to ...（写信目的）. / I am writing to express my ...\n细节 1-2 句：时间、地点、原因、具体请求。\nI would appreciate it if you could ...\nYours sincerely,\nLi Ming" },
      { k: "小作文·通知 Notice", v: "Notice（居中）\n正文 3 句：事由（将举办…）+ 时间地点 + 参加要求/报名方式。\nStudents' Union\nJune 1st, 20xx\n注意：不用 Dear，落款单位在上、日期在下。" },
      { k: "高频替换词", v: "important→crucial / vital；think→hold the view that；many→a considerable number of；get→obtain；help→facilitate；because→owing to；show→demonstrate；more and more→an increasing number of" },
      { k: "连接与逻辑", v: "递进 besides / what is more；转折 nevertheless / whereas；因果 consequently / as a result；举例 for instance / a case in point；总结 in conclusion / to sum up" },
      { k: "语法自查 6 项", v: "主谓一致、时态统一（图表用一般现在/过去，别混）、可数不可数、冠词 a/an/the、非谓语动词、单复数与拼写。" },
      { k: "万能句·四主题", v: "教育：Education is the foundation of personal growth and social progress.\n科技：Technology has reshaped the way we study and communicate.\n环保：Protecting the environment is a shared responsibility.\n消费：Consumers tend to place more emphasis on quality than on price." },
      { k: "书信功能句", v: "感谢：I am deeply grateful for your generous help.\n道歉：I sincerely apologize for any inconvenience caused.\n请求：I would appreciate it if you could do me a favor.\n建议：It would be advisable for you to ..." },
      { k: "交卷前 90 秒清单", v: "① 题目要求是否全覆盖（几条要点逐条打勾）；② 字数是否达标；③ 段落是否清晰（3 段）；④ 时态与主谓一致；⑤ 拼写与标点；⑥ 卷面整洁，别涂改。" }
    ];
    const V64_MEMO_POL = [
      { k: "近代史时间线 1840-1949", v: "1840 鸦片战争 → 1856 二次鸦片 → 1894 甲午 → 1900 八国联军 → 1911 辛亥 → 1919 五四 → 1921 中共一大 → 1927 南昌起义 → 1931 九一八 → 1937 全面抗战 → 1945 抗战胜利 → 1949 新中国成立。口诀：鸦甲辛五，一二南九，三七四五九。" },
      { k: "党史重要会议", v: "一大 1921（建党）；八七 1927（土地革命、武装反抗）；遵义 1935（确立正确领导、转折点）；七大 1945（毛泽东思想为指导）；十一届三中全会 1978（工作重心转移、改革开放）。" },
      { k: "主要矛盾的三次表述", v: "1956 八大：先进工业国 vs 落后农业国；1981 十一届六中：人民日益增长的物质文化需要 vs 落后的社会生产；2017 十九大：人民日益增长的美好生活需要 vs 不平衡不充分的发展。" },
      { k: "新民主主义革命", v: "对象：帝国主义、封建主义、官僚资本主义；动力：工人、农民、小资产阶级、民族资产阶级；性质：资产阶级民主主义革命（新式）；前途：社会主义。领导权在无产阶级。" },
      { k: "人大 vs 政协", v: "人民代表大会：国家权力机关，行使立法、监督、决定、任免权。\n政协：爱国统一战线组织，政治协商、民主监督、参政议政，不是国家权力机关。" },
      { k: "公有制主体 vs 国有经济主导", v: "公有制主体指公有资产在社会总资产中占优势、国有经济控制国民经济命脉；国有经济主导体现在控制力上，不是数量比重。" },
      { k: "三次分配", v: "初次分配：按生产要素（劳动、资本、土地、技术）在市场中进行，讲效率；再分配：政府通过税收、社保、转移支付调节，讲公平；第三次分配：自愿公益慈善。" },
      { k: "实践与认识", v: "实践决定认识（来源、动力、标准、目的）；认识对实践有反作用（正确促进、错误阻碍）；认识过程：感性→理性，实践→认识→再实践→再认识。" },
      { k: "真理的绝对性与相对性", v: "绝对性：真理内容的客观性、发展无限性；相对性：具体真理有条件、有限度。二者统一：任何真理都是绝对与相对的统一，反对绝对主义和相对主义。" },
      { k: "矛盾的两对属性", v: "同一性（相互依存、相互转化）与斗争性（相互排斥）——同一性是有条件的、相对的，斗争性是无条件的、绝对的。\n普遍性（无处不在）与特殊性（具体问题具体分析）——共性寓于个性之中。" },
      { k: "量变质变与否定之否定", v: "量变是质变的必要准备，质变是量变的必然结果，质变又为新的量变开辟道路。\n否定之否定：两次否定、三个阶段，表现为螺旋式上升、波浪式前进。" },
      { k: "价值规律", v: "内容：价值量由社会必要劳动时间决定，等价交换。\n表现形式：价格围绕价值上下波动。\n作用：调节资源配置、刺激技术进步、优胜劣汰（可能拉大差距）。" },
      { k: "社会主义本质与根本任务", v: "本质：解放和发展生产力，消灭剥削、消除两极分化，最终达到共同富裕。\n根本任务：解放和发展社会生产力。根本目的：实现共同富裕。" },
      { k: "中国式现代化本质要求", v: "坚持中国共产党领导，坚持中国特色社会主义，实现高质量发展，发展全过程人民民主，丰富人民精神世界，实现全体人民共同富裕，促进人与自然和谐共生，推动构建人类命运共同体，创造人类文明新形态。" },
      { k: "五位一体 / 四个全面", v: "五位一体：经济、政治、文化、社会、生态文明建设。\n四个全面：全面建设社会主义现代化国家、全面深化改革、全面依法治国、全面从严治党。" },
      { k: "初级阶段与新时代", v: "变：主要矛盾转化、进入新时代；不变：仍处于并将长期处于社会主义初级阶段，基本国情没变、最大发展中国家地位没变、发展仍是我们党执政兴国的第一要务。" }
    ];
    const v64mm = { tab: "en", rnd: null, open: {} };
    function v64MemoData() { return v64mm.tab === "en" ? V64_MEMO_EN : V64_MEMO_POL; }
    function v64MemoStars() { return v64ReadJSON(V64_MEMO_STAR_KEY, {}); }
    function v64MemoTabsHtml() {
      return [["en", "英语作文"], ["pol", "政治易混"]].map(t => '<button type="button" data-v64-memo-tab="' + t[0] + '" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:' + (v64mm.tab === t[0] ? "#2563EB" : "#FFFFFF") + ";color:" + (v64mm.tab === t[0] ? "#FFFFFF" : "#1E40AF") + ';border:1px solid #BFDBFE">' + t[1] + "</button>").join("");
    }
    function v64MemoGroupName(it, idx) {
      if (v64mm.tab === "en") {
        if (idx <= 3) return "图表作文·四段骨架";
        if (idx <= 5) return "小作文·书信与通知";
        return "高分句块·替换与自查";
      }
      if (idx <= 2) return "史纲·时间线与会议";
      if (idx <= 7) return "政治理论·制度与经济";
      if (idx <= 12) return "哲学原理·核心概念";
      return "新时代·五位一体";
    }
    function v64MemoGroupOpen(key, hasQuery) { return hasQuery ? true : !!v64mm.open[key]; }
    function v64RenderMemo() {
      const tabs = document.getElementById("v64MemoTabs");
      if (tabs) tabs.innerHTML = v64MemoTabsHtml();
      const q = ((document.getElementById("v64MemoSearch") || {}).value || "").trim().toLowerCase();
      const stars = v64MemoStars();
      const all = v64MemoData();
      const items = all.filter(it => !q || (it.k + " " + it.v).toLowerCase().indexOf(q) !== -1);
      const groups = [], groupMap = {};
      items.forEach(it => {
        const key = v64mm.tab + "|" + v64MemoGroupName(it, all.indexOf(it));
        if (!groupMap[key]) { groupMap[key] = { key: key, name: v64MemoGroupName(it, all.indexOf(it)), items: [] }; groups.push(groupMap[key]); }
        groupMap[key].items.push(it);
      });
      groups.forEach(g => {
        g.items.sort((a, b) => (stars[v64mm.tab + "_" + all.indexOf(b)] ? 1 : 0) - (stars[v64mm.tab + "_" + all.indexOf(a)] ? 1 : 0));
      });
      const count = document.getElementById("v64MemoCount");
      if (count) count.textContent = q ? "筛选 " + items.length + " / " + all.length + " 条 · " + groups.length + " 组" : "共 " + items.length + " 条 · " + groups.length + " 组";
      const toggle = document.getElementById("v64MemoToggleAll");
      const hasQuery = !!q;
      const allOpen = groups.length > 0 && groups.every(g => v64MemoGroupOpen(g.key, hasQuery));
      if (toggle) {
        toggle.textContent = hasQuery ? "搜索结果全展开" : (allOpen ? "收起全部" : "展开全部");
        toggle.disabled = hasQuery;
        toggle.style.opacity = hasQuery ? ".55" : "1";
        toggle.style.cursor = hasQuery ? "not-allowed" : "pointer";
      }
      const box = document.getElementById("v64MemoBox");
      if (!box) return;
      if (!items.length) { box.innerHTML = '<div class="py-3 text-center text-[11px]" style="color:#94A3B8">没搜到，换个关键词</div>'; return; }
      box.innerHTML = groups.map(g => {
        const open = v64MemoGroupOpen(g.key, hasQuery);
        const cards = g.items.map(it => {
          const id = v64mm.tab + "_" + all.indexOf(it);
          const on = stars[id];
          return '<div class="rounded-xl border p-2" style="border-color:#BFDBFE;background:#FFFFFF">' +
            '<div class="flex items-start justify-between gap-2"><div class="text-[11px] font-bold" style="color:#1E40AF">' + escapeHtml(it.k) + "</div>" +
            '<button type="button" data-v64-star="' + id + '" class="shrink-0 text-[13px] leading-none">' + (on ? "★" : "☆") + "</button></div>" +
            '<div class="text-[11px] mt-1 whitespace-pre-wrap" style="color:#334155">' + escapeHtml(it.v) + "</div></div>";
        }).join("");
        return '<div class="rounded-xl border overflow-hidden" style="border-color:#DBEAFE;background:#FFFFFF">' +
          '<button type="button" data-v64-mgroup="' + escapeHtml(g.key) + '" class="w-full flex items-center gap-2 px-2.5 py-2 text-left" style="background:' + (open ? "#EFF6FF" : "#F8FAFC") + '">' +
            '<span class="w-4 text-center" style="color:#2563EB">' + (open ? "▾" : "▸") + "</span>" +
            '<span class="text-[11px] font-bold" style="color:#1E40AF">' + escapeHtml(g.name) + "</span>" +
            '<span class="ml-auto text-[10px] tabular-nums" style="color:#64748B">' + g.items.length + " 条</span>" +
          "</button>" +
          (open ? '<div class="space-y-2 p-2 pt-0">' + cards + "</div>" : "") +
        "</div>";
      }).join("");
    }

    function v64MemoRandom() {
      const data = v64MemoData();
      if (!data.length) return;
      const it = data[Math.floor(Math.random() * data.length)];
      v64mm.rnd = it;
      const box = document.getElementById("v64MemoRandom");
      if (!box) return;
      box.classList.remove("hidden");
      box.innerHTML = '<div class="rounded-xl border p-2.5" style="border-color:#BFDBFE;background:#EFF6FF"><div class="text-[11px] font-bold" style="color:#1E40AF">' + escapeHtml(it.k) + '</div><div class="text-[11px] mt-1" style="color:#334155">先想 10 秒，再点开答案</div><button type="button" data-v64-reveal="1" class="mt-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold" style="background:#DBEAFE;color:#1E40AF">翻开答案</button></div>';
    }
    function v64MemoReveal() {
      if (!v64mm.rnd) return;
      const box = document.getElementById("v64MemoRandom");
      if (!box) return;
      box.innerHTML = '<div class="rounded-xl border p-2.5" style="border-color:#BFDBFE;background:#EFF6FF"><div class="text-[11px] font-bold" style="color:#1E40AF">' + escapeHtml(v64mm.rnd.k) + '</div><div class="text-[11px] mt-1 whitespace-pre-wrap" style="color:#334155">' + escapeHtml(v64mm.rnd.v) + "</div></div>";
    }

    function bindV64Events() {
      const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
      on("btnV64MonthPrev", "click", () => { v64m.offset -= 1; v64RenderMonth(); });
      on("btnV64MonthNext", "click", () => { v64m.offset += 1; v64RenderMonth(); });
      on("btnV64MonthCopy", "click", v64MonthCopy);
      on("btnV64SchoolSave", "click", v64SaveSchool);
      on("v64PomoLen", "change", e => v64PomoSet(Number(e.target.value) || 25));
      on("btnV64PomoStart", "click", v64PomoToggle);
      on("btnV64PomoReset", "click", v64PomoReset);
      on("v64RedoSub", "change", v64RenderRedo);
      on("btnV64RedoPrint", "click", v64PrintRedo);
      on("btnV64RedoDone", "click", v64MarkRedo);
      on("btnV64GoalSave", "click", v64SaveGoalRef);
      on("btnV64MemoRandom", "click", v64MemoRandom);
      const mToggle = document.getElementById("v64MemoToggleAll");
      if (mToggle) mToggle.addEventListener("click", () => {
        const q = ((document.getElementById("v64MemoSearch") || {}).value || "").trim();
        if (q) return;
        const all = v64MemoData();
        const keys = [];
        all.forEach((it, idx) => {
          const k = v64mm.tab + "|" + v64MemoGroupName(it, idx);
          if (keys.indexOf(k) === -1) keys.push(k);
        });
        const allOpen = keys.length && keys.every(k => !!v64mm.open[k]);
        keys.forEach(k => { v64mm.open[k] = !allOpen; });
        v64RenderMemo();
      });
      const ms = document.getElementById("v64MemoSearch");
      if (ms) ms.addEventListener("input", v64RenderMemo);
      const box = document.getElementById("v64MemoBox");
      if (box) box.addEventListener("click", e => {
        const g = e.target.closest("[data-v64-mgroup]");
        if (g) {
          const q = ((document.getElementById("v64MemoSearch") || {}).value || "").trim();
          if (q) return;
          const key = g.getAttribute("data-v64-mgroup");
          v64mm.open[key] = !v64mm.open[key];
          v64RenderMemo();
          return;
        }
        const st = e.target.closest("[data-v64-star]");
        if (!st) return;
        const id = st.getAttribute("data-v64-star");
        const s = v64MemoStars();
        if (s[id]) delete s[id]; else s[id] = 1;
        v64WriteJSON(V64_MEMO_STAR_KEY, s);
        v64RenderMemo();
      });
      const rnd = document.getElementById("v64MemoRandom");
      if (rnd) rnd.addEventListener("click", e => { if (e.target.closest("[data-v64-reveal]")) v64MemoReveal(); });
      const tabs = document.getElementById("v64MemoTabs");
      if (tabs) tabs.addEventListener("click", e => {
        const t = e.target.closest("[data-v64-memo-tab]");
        if (!t) return;
        v64mm.tab = t.getAttribute("data-v64-memo-tab");
        v64mm.rnd = null;
        v64mm.open = {};
        v64RenderMemo();
      });
    }

    // ==================== V63 失分诊断 / 方法卡库 / 讲义速查 / 问答卡 / 作息 ====================
    const V63_WEIGHT_KEY = "kaoyan28_exam_weights_v63";
    const V63_MCSTAR_KEY = "kaoyan28_method_star_v63";
    const V63_QA_KEY = "kaoyan28_qa_v63";
    const V63_SLEEP_KEY = "kaoyan28_sleep_v63";
    const V63_WEIGHT_DEFAULT = {
      signal: { obj: 50, big: 100 }, math: { obj: 50, big: 100 },
      politics: { obj: 50, big: 50 }, english: { obj: 60, big: 40 }
    };
    const V63_SUB_NAMES = { signal: "西大844信号", math: "考研数学", politics: "考研政治", english: "英语" };

    function v63ReadJSON(key, fallback) {
      try { const raw = localStorage.getItem(key); const o = raw ? JSON.parse(raw) : null; return o || fallback; } catch (e) { return fallback; }
    }
    function v63WriteJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
    function v63NumOrNull(id) {
      const el = document.getElementById(id);
      if (!el || el.value === "" || el.value == null) return null;
      const v = Number(el.value);
      return isFinite(v) ? v : null;
    }
    function v63Weights() {
      const saved = v63ReadJSON(V63_WEIGHT_KEY, {});
      const out = {};
      Object.keys(V63_WEIGHT_DEFAULT).forEach(k => {
        const d = V63_WEIGHT_DEFAULT[k];
        const s = saved[k] || {};
        out[k] = { obj: Number(s.obj) > 0 ? Number(s.obj) : d.obj, big: Number(s.big) > 0 ? Number(s.big) : d.big };
      });
      return out;
    }

    // ---------- 1. 失分结构诊断 ----------
    function v63RenderDiag() {
      const body = document.getElementById("v63DiagBody");
      if (!body) return;
      const subEl = document.getElementById("examRecordSubject");
      const sub = (subEl && subEl.value) || "signal";
      const w = v63Weights()[sub] || V63_WEIGHT_DEFAULT.signal;
      const objMaxEl = document.getElementById("v63ObjMax");
      const bigMaxEl = document.getElementById("v63BigMax");
      if (objMaxEl) objMaxEl.textContent = String(w.obj);
      if (bigMaxEl) bigMaxEl.textContent = String(w.big);
      const subTag = document.getElementById("v63DiagSub");
      if (subTag) subTag.textContent = V63_SUB_NAMES[sub] || sub;
      const recs = [];
      Object.keys(appState.exams || {}).forEach(d => {
        const r = appState.exams[d] && appState.exams[d][sub];
        if (r) recs.push(Object.assign({ date: d }, r));
      });
      recs.sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const withSec = recs.filter(r => r.objScore != null || r.bigScore != null);
      const cnt = document.getElementById("v63DiagCount");
      if (cnt) cnt.textContent = withSec.length + " 场";
      if (!withSec.length) {
        body.innerHTML = '<div class="rounded-xl bg-white border p-3 text-[11px]" style="border-color:#BFDBFE;color:#1D4ED8">还没有分题型数据。上面录分时把「选填得分」「大题得分」填上再保存，这里会出现两条得分率条和补课建议。</div>';
        return;
      }
      const last3 = withSec.slice(0, 3);
      const avg = k => last3.reduce((a, r) => a + (Number(r[k]) || 0), 0) / last3.length;
      const objRate = Math.round(avg("objScore") * 100 / w.obj);
      const bigRate = Math.round(avg("bigScore") * 100 / w.big);
      const weak = objRate < bigRate ? "选填" : "大题";
      const gap = Math.abs(objRate - bigRate);
      const advice = gap < 8
        ? "两块比较均衡，按当天任务正常推进；下次重点看总分是否达标。"
        : (weak === "选填"
          ? "选填拖后腿：优先过公式速查卡 + 概念判断类小题，把「会但记不准」的补掉；大题暂时保步骤分即可。"
          : "大题拖后腿：优先按西大阅卷七段规范复写（文字前缀、下标、收敛域、结论），选填每天少量保温。");
      const bar = (label, rate, color) =>
        '<div class="flex items-center gap-2">' +
          '<span class="text-[11px] font-semibold w-16 shrink-0" style="color:#1E40AF">' + label + "</span>" +
          '<div class="flex-1 h-3 rounded-full overflow-hidden" style="background:#DBEAFE">' +
            '<div class="h-full rounded-full" style="width:' + Math.max(0, Math.min(100, rate)) + '%;background:' + color + '"></div>' +
          "</div>" +
          '<span class="text-[11px] font-bold tabular-nums w-10 text-right" style="color:#1E40AF">' + rate + "%</span>" +
        "</div>";
      const trend = last3.map(r => {
        const o = Math.round((Number(r.objScore) || 0) * 100 / w.obj);
        const b = Math.round((Number(r.bigScore) || 0) * 100 / w.big);
        return '<div class="rounded-lg bg-white border px-2 py-1 text-[10px] tabular-nums" style="border-color:#BFDBFE;color:#1D4ED8">' +
          '<div class="font-semibold">' + escapeHtml(String(r.date).slice(5)) + "</div>" +
          '<div>选 ' + o + "% · 大 " + b + "%</div></div>";
      }).join("");
      body.innerHTML =
        '<div class="rounded-xl bg-white border p-3 space-y-2" style="border-color:#BFDBFE">' +
          bar("选填得分率", objRate, "#2563EB") + bar("大题得分率", bigRate, "#0891B2") +
          '<div class="text-[11px] leading-relaxed pt-1" style="color:#1E40AF">近 ' + last3.length + ' 场：' + advice + "</div>" +
        "</div>" +
        '<div class="flex items-center gap-1.5"><span class="text-[10px]" style="color:#64748B">最近 3 场（左新右旧）</span><div class="flex gap-1.5 flex-wrap">' + trend + "</div></div>";
    }

    // ---------- 2. 方法卡库 ----------
    let v63McStars = null;
    function v63MethodCards() {
      const out = [];
      const reviews = appState.reviews || {};
      Object.keys(reviews).sort().reverse().forEach(date => {
        const bySub = reviews[date] || {};
        Object.keys(bySub).forEach(sub => {
          const r = bySub[sub] || {};
          const txt = String(r.methods || "").trim();
          if (!txt) return;
          const parts = txt.split(/\n+|；|;|。|①|②|③|④|⑤/).map(s => s.trim()).filter(s => s.length >= 6);
          const list = parts.length ? parts.slice(0, 4) : [txt.slice(0, 200)];
          list.forEach((p, i) => out.push({ id: date + "|" + sub + "|" + i, text: p.slice(0, 220), sub: sub, date: date }));
        });
      });
      return out;
    }
    function v63RenderMethods() {
      const list = document.getElementById("v63McList");
      const pills = document.getElementById("v63McPills");
      if (!list || !pills) return;
      if (!v63McStars) v63McStars = v63ReadJSON(V63_MCSTAR_KEY, []);
      if (!Array.isArray(v63McStars)) v63McStars = [];
      const q = ((document.getElementById("v63McSearch") || {}).value || "").trim().toLowerCase();
      const all = v63MethodCards();
      const subs = ["all", "考研数学", "西大844信号", "英语", "考研政治"];
      const curSub = v63MethodCards._sub || "all";
      pills.innerHTML = subs.map(s => {
        const on = curSub === s;
        const label = s === "all" ? "全部" : s;
        return '<button type="button" data-v63-mcsub="' + s + '" class="px-2 py-1 rounded-lg text-[11px] font-semibold border" style="background:' + (on ? "#0891B2" : "#fff") + ";color:" + (on ? "#fff" : "#0E7490") + ';border-color:' + (on ? "#0891B2" : "#99F6E4") + '">' + label + "</button>";
      }).join("");
      const shown = all.filter(c => {
        if (curSub !== "all" && c.sub !== curSub) return false;
        return !q || (c.text + c.sub + c.date).toLowerCase().indexOf(q) !== -1;
      });
      const stat = document.getElementById("v63McStat");
      if (stat) stat.textContent = "共 " + all.length + " 张 · 当前显示 " + shown.length + " 张 · 来源为每天复盘的③核心做题方法";
      const star = c => v63McStars.indexOf(c.id) !== -1;
      const sorted = shown.filter(star).concat(shown.filter(c => !star(c)));
      if (!sorted.length) {
        list.innerHTML = '<div class="py-5 text-center text-[11px]" style="color:#94A3B8">还没有方法卡：每天复盘时把③栏写成可操作的步骤，这里会自动长出来。</div>';
        return;
      }
      const subColor = s => s === "西大844信号" ? { bg: "#E0F2FE", tx: "#075985" } : (s === "考研数学" ? { bg: "#DBEAFE", tx: "#1E40AF" } : { bg: "#FEF9C3", tx: "#713F12" });
      list.innerHTML = sorted.map(c => {
        const sc = subColor(c.sub);
        return '<div class="rounded-xl border p-2.5 bg-white" style="border-color:#99F6E4">' +
          '<div class="flex items-start justify-between gap-2">' +
            '<div class="min-w-0 flex-1 space-y-1">' +
              '<div class="flex flex-wrap items-center gap-1.5">' +
                '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold" style="background:' + sc.bg + ";color:" + sc.tx + '">' + escapeHtml(c.sub) + "</span>" +
                '<span class="text-[10px] tabular-nums" style="color:#94A3B8">' + escapeHtml(c.date) + "</span>" +
              "</div>" +
              '<div class="text-xs leading-relaxed" style="color:#0F172A">' + escapeHtml(c.text) + "</div>" +
            "</div>" +
            '<button type="button" data-v63-mcstar="' + escapeHtml(c.id) + '" class="shrink-0 px-1.5 py-0.5 rounded-lg text-xs" style="background:' + (star(c) ? "#CFFAFE" : "#F8FAFC") + ";color:" + (star(c) ? "#0E7490" : "#94A3B8") + '">' + (star(c) ? "★" : "☆") + "</button>" +
          "</div></div>";
      }).join("");
      const box = document.getElementById("v63McBox");
      if (box && v63MethodCards._rand) {
        const c = v63MethodCards._rand;
        box.classList.remove("hidden");
        box.innerHTML = '<div class="rounded-xl border p-3 space-y-2" style="background:#ECFEFF;border-color:#A5F3FC">' +
          '<div class="flex items-center justify-between"><span class="text-[11px] font-bold" style="color:#0E7490">抽背 · ' + escapeHtml(c.sub) + " · " + escapeHtml(c.date) + "</span>" +
          '<button type="button" data-v63-mcclose="1" class="text-[11px] px-1.5 py-0.5 rounded bg-white/80" style="color:#0E7490">收起</button></div>' +
          '<div class="text-[11px]" style="color:#155E75">先想 10 秒：这类题的入手点、第一步写什么？</div>' +
          (v63MethodCards._open
            ? '<div class="text-xs leading-relaxed bg-white rounded-lg p-2.5" style="color:#0F172A">' + escapeHtml(c.text) + "</div>"
            : '<button type="button" data-v63-mcreveal="1" class="w-full py-2 rounded-lg bg-white text-[11px] font-semibold" style="color:#0E7490">翻开答案</button>') +
        "</div>";
      } else if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
    }

    // ---------- 3. 讲义页码速查 ----------
    function v63PageIndex() {
      const idx = {};
      const kb = (typeof FORMULA_KB !== "undefined" ? FORMULA_KB : []);
      kb.forEach(item => {
        (item.pdfPages || []).forEach(pg => {
          if (!pg || !pg.key) return;
          if (!idx[pg.key]) idx[pg.key] = { key: pg.key, label: pg.label || pg.key, titles: [], cats: [] };
          if (idx[pg.key].titles.indexOf(item.title) === -1) idx[pg.key].titles.push(item.title);
          if (idx[pg.key].cats.indexOf(item.category) === -1) idx[pg.key].cats.push(item.category);
        });
      });
      return idx;
    }
    function v63RenderPages() {
      const box = document.getElementById("v63PageList");
      const cnt = document.getElementById("v63PageCount");
      if (!box) return;
      const idx = v63PageIndex();
      const keys = Object.keys(idx);
      if (cnt) cnt.textContent = keys.length + " 页";
      const q = ((document.getElementById("v63PageSearch") || {}).value || "").trim().toLowerCase();
      const imgs = (typeof SIGNAL_PDF_PAGES !== "undefined" ? SIGNAL_PDF_PAGES : {});
      const shown = keys.filter(k => {
        const it = idx[k];
        if (!q) return true;
        return (it.label + " " + it.titles.join(" ") + " " + it.cats.join(" ")).toLowerCase().indexOf(q) !== -1;
      });
      if (!shown.length) {
        box.innerHTML = '<div class="col-span-full py-4 text-center text-[11px]" style="color:#94A3B8">没匹配到讲义页，换个词试试（如 冲激、2.7、拉氏）。</div>';
        return;
      }
      box.innerHTML = shown.slice(0, 40).map(k => {
        const it = idx[k];
        const src = imgs[k] || "";
        return '<button type="button" data-v63-page="' + escapeHtml(k) + '" class="text-left rounded-xl border bg-white overflow-hidden hover:border-[#06B6D4] transition" style="border-color:#A5F3FC">' +
          (src ? '<img src="' + src + '" alt="" class="w-full h-24 object-cover object-top bg-white" loading="lazy" />' : '<div class="w-full h-24 flex items-center justify-center text-[10px]" style="color:#94A3B8">图未加载</div>') +
          '<div class="px-1.5 py-1"><div class="text-[10px] font-bold truncate" style="color:#0E7490">' + escapeHtml(it.label) + "</div>" +
          '<div class="text-[9px] truncate" style="color:#64748B">' + escapeHtml(it.titles[0] || "") + "</div></div></button>";
      }).join("");
    }
    function v63OpenPage(key) {
      const ov = document.getElementById("v63PageOverlay");
      const img = document.getElementById("v63PageImg");
      const ttl = document.getElementById("v63PageTitle");
      const idx = v63PageIndex()[key];
      const src = (typeof SIGNAL_PDF_PAGES !== "undefined" ? SIGNAL_PDF_PAGES : {})[key];
      if (!src) { showToast("这页图还没加载好，稍后再试"); return; }
      if (img) img.src = src;
      if (ttl) ttl.textContent = idx ? idx.label + " · " + (idx.titles[0] || "") : key;
      if (ov) ov.classList.remove("hidden");
    }

    // ---------- 4. 问答自测卡 ----------
    function v63QaLoad() {
      const o = v63ReadJSON(V63_QA_KEY, []);
      return Array.isArray(o) ? o : [];
    }
    function v63QaSave(list) { v63WriteJSON(V63_QA_KEY, list); }
    function v63RenderQa() {
      const list = v63QaLoad();
      const stat = document.getElementById("v63QaStat");
      const box = document.getElementById("v63QaList");
      const due = list.filter(c => c.due && c.due <= v61Today() && c.st < 7).length;
      if (stat) stat.textContent = "共 " + list.length + " 张 · 今天到期 " + due + " 张 · 抽中后先自己答，再翻答案";
      if (box) {
        box.innerHTML = list.length ? list.slice().reverse().slice(0, 30).map(c =>
          '<div class="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">' +
            '<div class="flex-1 min-w-0"><div class="text-[11px] font-semibold" style="color:#0F172A">' + escapeHtml(String(c.q).slice(0, 60)) + "</div>" +
            '<div class="text-[10px]" style="color:#64748B">' + escapeHtml(c.sub) + " · 第 " + Math.min((c.st || 0) + 1, 7) + "/7 间隔</div></div>" +
            '<button type="button" data-v63-qadel="' + escapeHtml(c.id) + '" class="text-[10px] px-1.5 py-0.5 rounded bg-white text-slate-400 border border-slate-200">删</button>' +
          "</div>").join("") : '<div class="text-[11px]" style="color:#94A3B8">还没有卡，先添加或用批量导入。</div>';
      }
      const quiz = document.getElementById("v63QaQuiz");
      if (quiz && v63RenderQa._cur) {
        const c = v63RenderQa._cur;
        quiz.classList.remove("hidden");
        quiz.innerHTML = '<div class="rounded-xl border p-3 space-y-2" style="background:#EFF6FF;border-color:#BFDBFE">' +
          '<div class="flex items-center justify-between gap-2"><span class="text-[10px] font-bold" style="color:#1D4ED8">' + escapeHtml(c.sub) + "</span>" +
          '<button type="button" data-v63-qaclose="1" class="text-[10px] px-1.5 py-0.5 rounded bg-white/80 text-slate-500">收起</button></div>' +
          '<div class="text-xs font-semibold leading-relaxed" style="color:#0F172A">' + escapeHtml(c.q) + "</div>" +
          (v63RenderQa._open
            ? '<div class="text-xs leading-relaxed bg-white rounded-lg p-2.5 whitespace-pre-line" style="color:#334155">' + escapeHtml(c.a) + "</div>" +
              '<div class="grid grid-cols-2 gap-1.5">' +
                '<button type="button" data-v63-qaans="1" class="py-2 rounded-lg text-[11px] font-semibold" style="background:#FEF9C3;color:#92400E">✗ 没答上</button>' +
                '<button type="button" data-v63-qaans="3" class="py-2 rounded-lg text-[11px] font-semibold text-white" style="background:#2563EB">✓ 答上了</button>' +
              "</div>"
            : '<button type="button" data-v63-qareveal="1" class="w-full py-2 rounded-lg text-[11px] font-semibold" style="background:#DBEAFE;color:#1E40AF">先自己想，点开答案</button>') +
        "</div>";
      } else if (quiz) { quiz.classList.add("hidden"); quiz.innerHTML = ""; }
    }
    function v63QaAdd() {
      const q = ((document.getElementById("v63QaQ") || {}).value || "").trim();
      const a = ((document.getElementById("v63QaA") || {}).value || "").trim();
      const sub = (document.getElementById("v63QaSub") || {}).value || "西大844信号";
      if (q.length < 2 || a.length < 2) { showToast("问题和答案都至少写两个字"); return; }
      const list = v63QaLoad();
      list.push({ id: "q" + Date.now() + Math.floor(Math.random() * 999), q: q.slice(0, 300), a: a.slice(0, 600), sub: sub, st: 0, due: v61Today(), ok: 0, ng: 0 });
      v63QaSave(list);
      document.getElementById("v63QaQ").value = "";
      document.getElementById("v63QaA").value = "";
      v63RenderQa();
      showToast("已添加 1 张问答卡");
    }
    function v63QaImport() {
      const raw = (document.getElementById("v63QaBulk") || {}).value || "";
      const sub = (document.getElementById("v63QaSub") || {}).value || "西大844信号";
      const lines = raw.split("\n").map(s => s.trim()).filter(Boolean);
      let added = 0;
      const list = v63QaLoad();
      lines.forEach((ln, i) => {
        let q = "", a = "";
        if (ln.indexOf("|") !== -1) { const p = ln.split("|"); q = p[0].trim(); a = p.slice(1).join("|").trim(); }
        else if (ln.indexOf("→") !== -1) { const p = ln.split("→"); q = p[0].trim(); a = p.slice(1).join("→").trim(); }
        else if (ln.indexOf("：") !== -1) { const p = ln.split("："); q = p[0].trim(); a = p.slice(1).join("：").trim(); }
        if (q.length >= 2 && a.length >= 2) {
          list.push({ id: "q" + Date.now() + "_" + i + Math.floor(Math.random() * 99), q: q.slice(0, 300), a: a.slice(0, 600), sub: sub, st: 0, due: v61Today(), ok: 0, ng: 0 });
          added += 1;
        }
      });
      v63QaSave(list);
      v63RenderQa();
      showToast(added ? "已导入 " + added + " 张问答卡" : "没识别到「问题 | 答案」格式的行");
    }
    function v63QaRandom() {
      const list = v63QaLoad();
      if (!list.length) { showToast("还没有问答卡，先添加或用批量导入"); return; }
      const due = list.filter(c => c.due && c.due <= v61Today());
      const pool = due.length ? due : list;
      v63RenderQa._cur = pool[Math.floor(Math.random() * pool.length)];
      v63RenderQa._open = false;
      v63RenderQa();
    }
    function v63QaGrade(level) {
      const cur = v63RenderQa._cur;
      if (!cur) return;
      const list = v63QaLoad();
      const c = list.find(x => x.id === cur.id);
      if (!c) return;
      if (level === 3) { c.st = Math.min(7, (c.st || 0) + 1); c.ok = (c.ok || 0) + 1; }
      else { c.st = 0; c.ng = (c.ng || 0) + 1; }
      const ivs = [1, 2, 4, 7, 15, 30, 60];
      c.due = srAddDays(v61Today(), c.st > 0 ? ivs[Math.min(c.st, 7) - 1] : 1);
      v63QaSave(list);
      v63RenderQa._cur = null; v63RenderQa._open = false;
      v63RenderQa();
    }

    // ---------- 5. 作息与状态 ----------
    function v63SleepLoad() {
      const o = v63ReadJSON(V63_SLEEP_KEY, {});
      return o && typeof o === "object" ? o : {};
    }
    function v63SleepScore(rec) {
      if (!rec) return null;
      const h = Number(rec.h);
      let score = 40;
      if (h >= 7 && h <= 8.5) score += 35;
      else if (h >= 6) score += 22;
      else if (h > 8.5) score += 20;
      else score += 5;
      const wake = String(rec.wake || "");
      if (wake) { const hh = Number(wake.split(":")[0]); if (hh >= 5 && hh <= 7) score += 15; else if (hh <= 8) score += 8; }
      if (Number(rec.sport) > 0) score += 10;
      return Math.max(0, Math.min(100, Math.round(score)));
    }
    function v63RenderSleep() {
      const store2 = v63SleepLoad();
      const today = v61Today();
      const cur = store2[today] || {};
      const sh = document.getElementById("v63SleepH");
      const sw = document.getElementById("v63Wake");
      const ss = document.getElementById("v63Sport");
      if (sh && sh.value === "") sh.value = cur.h != null ? cur.h : "";
      if (sw && sw.value === "") sw.value = cur.wake || "";
      if (ss && ss.value === "") ss.value = cur.sport != null ? cur.sport : "";
      const score = v63SleepScore(cur);
      const badge = document.getElementById("v63SleepScore");
      const hint = document.getElementById("v63SleepHint");
      if (badge) {
        badge.textContent = score == null ? "—" : "状态 " + score;
        badge.style.background = score == null ? "#E2E8F0" : (score >= 75 ? "#CFFAFE" : (score >= 55 ? "#FEF9C3" : "#FFEDD5"));
        badge.style.color = score == null ? "#334155" : (score >= 75 ? "#0E7490" : (score >= 55 ? "#92400E" : "#9A3412"));
      }
      if (hint) {
        if (score == null) hint.textContent = "睡够了才有算力，先记这三项";
        else if (Number(cur.h) < 6) hint.textContent = "睡眠不足 6h：今天别排证明题攻坚，先做机械性强的题，晚上补觉";
        else if (score >= 75) hint.textContent = "状态不错，可以安排一场 3 小时整卷或难点攻坚";
        else hint.textContent = "状态一般：按计划推进，卡壳 5 分钟就跳";
      }
      const bars = document.getElementById("v63SleepBars");
      if (!bars) return;
      const days = [];
      const d0 = new Date(today + "T00:00:00");
      for (let i = 6; i >= 0; i--) { const d = new Date(d0); d.setDate(d0.getDate() - i); days.push(v61ISO(d)); }
      bars.innerHTML = '<div class="flex items-end gap-1 h-9">' + days.map(d => {
        const r = store2[d];
        const h = r && Number(r.h) ? Number(r.h) : 0;
        const pct = Math.min(100, Math.round(h * 100 / 9));
        const col = h >= 7 ? "#0891B2" : (h >= 6 ? "#CA8A04" : (h > 0 ? "#EA580C" : "#E2E8F0"));
        return '<div class="flex-1 flex flex-col items-center justify-end gap-0.5">' +
          '<div class="w-full rounded-t" style="height:' + (pct ? Math.max(3, Math.round(pct * 24 / 100)) : 3) + 'px;background:' + col + '"></div>' +
          '<span class="text-[9px] tabular-nums" style="color:#94A3B8">' + d.slice(8) + "</span></div>";
      }).join("") + "</div>";
    }
    function v63SaveSleep() {
      const h = Number((document.getElementById("v63SleepH") || {}).value);
      const wake = (document.getElementById("v63Wake") || {}).value || "";
      const sport = Number((document.getElementById("v63Sport") || {}).value) || 0;
      if (!isFinite(h) || h <= 0) { showToast("先填睡眠小时数"); return; }
      const store2 = v63SleepLoad();
      store2[v61Today()] = { h: Math.min(16, h), wake: wake, sport: Math.max(0, Math.min(180, sport)) };
      v63WriteJSON(V63_SLEEP_KEY, store2);
      v63RenderSleep();
      showToast("作息已记录");
    }

    // ---------- 打印：方法卡 ----------
    function v63PrintMethods() {
      const cards = v63MethodCards();
      if (!cards.length) { showToast("还没有方法卡可打印"); return; }
      let html = v62PrintHead("28考研方法卡库（打印版）", "生成于 " + v61Today() + " · 共 " + cards.length + " 张 · 来源：每日复盘③");
      ["考研数学", "西大844信号", "英语", "考研政治"].forEach(sub => {
        const items = cards.filter(c => c.sub === sub);
        if (!items.length) return;
        html += '<div style="margin-top:12px;font-size:12pt;font-weight:700;padding:4px 8px;background:#F0FDFA">' + escapeHtml(sub) + "（" + items.length + "）</div>";
        items.forEach((c, i) => {
          html += '<div style="margin:0 0 8px;padding-top:4px;border-bottom:1px dashed #CBD5E1;page-break-inside:avoid">' +
            '<div style="font-size:8.5pt;color:#94A3B8">' + escapeHtml(c.date) + " · #" + (i + 1) + "</div>" +
            '<div style="font-size:10.5pt;margin-top:2px">' + escapeHtml(c.text) + "</div></div>";
        });
      });
      v62DoPrint(html);
    }

    // ---------- 绑定 ----------
    function bindV63Events() {
      const subSel = document.getElementById("examRecordSubject");
      if (subSel) subSel.addEventListener("change", () => { v63RenderDiag(); });
      const saveBtn = document.getElementById("btnSaveExamScore");
      if (saveBtn) saveBtn.addEventListener("click", () => { setTimeout(v63RenderDiag, 0); });

      const mcList = document.getElementById("v63McList");
      if (mcList) mcList.addEventListener("click", e => {
        const b = e.target.closest("[data-v63-mcstar]");
        if (!b) return;
        const id = b.dataset.v63Mcstar;
        const i = v63McStars.indexOf(id);
        if (i === -1) v63McStars.push(id); else v63McStars.splice(i, 1);
        v63WriteJSON(V63_MCSTAR_KEY, v63McStars);
        v63RenderMethods();
      });
      const mcPills = document.getElementById("v63McPills");
      if (mcPills) mcPills.addEventListener("click", e => {
        const b = e.target.closest("[data-v63-mcsub]");
        if (!b) return;
        v63MethodCards._sub = b.dataset.v63Mcsub;
        v63RenderMethods();
      });
      const mcSearch = document.getElementById("v63McSearch");
      if (mcSearch) mcSearch.addEventListener("input", v63RenderMethods);
      const mcRandom = document.getElementById("btnV63McRandom");
      if (mcRandom) mcRandom.addEventListener("click", () => {
        const all = v63MethodCards();
        if (!all.length) { showToast("还没有方法卡"); return; }
        const curSub = v63MethodCards._sub || "all";
        const pool = curSub === "all" ? all : all.filter(c => c.sub === curSub);
        if (!pool.length) { showToast("这个科目下还没有方法卡"); return; }
        v63MethodCards._rand = pool[Math.floor(Math.random() * pool.length)];
        v63MethodCards._open = false;
        v63RenderMethods();
      });
      const mcBox = document.getElementById("v63McBox");
      if (mcBox) mcBox.addEventListener("click", e => {
        if (e.target.closest("[data-v63-mcreveal]")) { v63MethodCards._open = true; v63RenderMethods(); }
        else if (e.target.closest("[data-v63-mcclose]")) { v63MethodCards._rand = null; v63MethodCards._open = false; v63RenderMethods(); }
      });

      const pageSearch = document.getElementById("v63PageSearch");
      if (pageSearch) pageSearch.addEventListener("input", v63RenderPages);
      const pageList = document.getElementById("v63PageList");
      if (pageList) pageList.addEventListener("click", e => {
        const b = e.target.closest("[data-v63-page]");
        if (b) v63OpenPage(b.dataset.v63Page);
      });
      const pageClose = document.getElementById("btnV63PageClose");
      if (pageClose) pageClose.addEventListener("click", () => document.getElementById("v63PageOverlay").classList.add("hidden"));
      const pageOv = document.getElementById("v63PageOverlay");
      if (pageOv) pageOv.addEventListener("click", e => { if (e.target === pageOv) pageOv.classList.add("hidden"); });

      const qaRand = document.getElementById("btnV63QaRandom");
      if (qaRand) qaRand.addEventListener("click", v63QaRandom);
      const qaManage = document.getElementById("btnV63QaManage");
      if (qaManage) qaManage.addEventListener("click", () => {
        const m = document.getElementById("v63QaManage");
        m.classList.toggle("hidden");
        qaManage.textContent = m.classList.contains("hidden") ? "管理/新增" : "收起管理";
      });
      const qaAdd = document.getElementById("btnV63QaAdd");
      if (qaAdd) qaAdd.addEventListener("click", v63QaAdd);
      const qaImp = document.getElementById("btnV63QaImport");
      if (qaImp) qaImp.addEventListener("click", v63QaImport);
      const qaQuiz = document.getElementById("v63QaQuiz");
      if (qaQuiz) qaQuiz.addEventListener("click", e => {
        if (e.target.closest("[data-v63-qareveal]")) { v63RenderQa._open = true; v63RenderQa(); }
        else if (e.target.closest("[data-v63-qaclose]")) { v63RenderQa._cur = null; v63RenderQa._open = false; v63RenderQa(); }
        else {
          const g = e.target.closest("[data-v63-qaans]");
          if (g) v63QaGrade(Number(g.dataset.v63Qaans));
        }
      });
      const qaList = document.getElementById("v63QaList");
      if (qaList) qaList.addEventListener("click", e => {
        const b = e.target.closest("[data-v63-qadel]");
        if (!b) return;
        const list = v63QaLoad().filter(c => c.id !== b.dataset.v63Qadel);
        v63QaSave(list);
        v63RenderQa();
      });

      const sleepBtn = document.getElementById("btnV63SleepSave");
      if (sleepBtn) sleepBtn.addEventListener("click", v63SaveSleep);

      document.addEventListener("click", e => {
        const p = e.target.closest("[data-v63-print]");
        if (p && p.dataset.v63Print === "methods") v63PrintMethods();
      });
    }

    const V69_LS_KEYS = ["kaoyan28_words_v62", "kaoyan28_school_v64", "kaoyan28_pomo_v64", "kaoyan28_goalref_v64", "kaoyan28_memo_star_v64", "kaoyan28_view_v65", "kaoyan28_autdone_v67", "kaoyan28_onboard_v68", "kaoyan28_retest_v68", "kaoyan28_cet4_v69", "kaoyan28_english_v79", "kaoyan28_method_star_v63", "kaoyan28_qa_v63", "kaoyan28_sleep_v63", "kaoyan28_exam_weights_v63", "kaoyan28_ai_review_v62", "kaoyan28_locks_v70", "kaoyan28_snapshots_v53", "kaoyan28_badges_v94", "kaoyan28_mood_v94", "kaoyan28_split_v94", "kaoyan28_fl_v1"];
    const V69_LS_EXCLUDE = new Set(["kaoyan28_tracker_v1", "kaoyan28_sync_cfg_v1", "kaoyan28_gdrive_v54", "kaoyan28_onedrive_v55", "kaoyan28_od_pkce_v55", "kaoyan28_ai_api_cfg_v37", "kaoyan28_v115_snaps", "kaoyan28_v115_pre_rollback", "kaoyan28_v179_reloaded_at"]);
    function v69LSBundle() {
      const o = {};
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || k.indexOf("kaoyan28") !== 0 || V69_LS_EXCLUDE.has(k)) continue;
          const v = localStorage.getItem(k);
          if (v != null) o[k] = v;
        }
      } catch (e) {
        V69_LS_KEYS.forEach(k => { try { const v = localStorage.getItem(k); if (v != null) o[k] = v; } catch (er) {} });
      }
      return o;
    }
    function v69LSRestore(bundle, onlyMissing) {
      if (!bundle || typeof bundle !== "object") return;
      Object.keys(bundle).forEach(k => {
        if (!k || k.indexOf("kaoyan28") !== 0 || V69_LS_EXCLUDE.has(k)) return;
        if (typeof bundle[k] !== "string") return;
        try { if (onlyMissing && localStorage.getItem(k) != null) return; localStorage.setItem(k, bundle[k]); } catch (e) {}
      });
    }
    function v69DateAdd(date, n) { const d = new Date(date + "T00:00:00"); d.setDate(d.getDate() + n); return v66ISO(d); }
    function v69WeekStart(date) { const d = new Date(date + "T00:00:00"); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return v66ISO(d); }

    // ==================== V62 背单词 / 打印导出 / 搜索扩展 / 听读 / AI点评 ====================
    const V62_WORD_KEY = "kaoyan28_words_v62";
    const V62_AI_KEY = "kaoyan28_ai_review_v62";
    const V62_IV = [1, 2, 4, 7, 15, 30, 60];
    let v62WordMem = null;
    let v62W = null;

    function v62Words() {
      if (!v62WordMem) {
        if (!window.V95_VOCAB_DATA) return [];
        const base = window.V95_VOCAB_DATA.filter(row => row[4] > 0)
          .map(row => ({ w: row[0], d: row[2], c: row[3], lv: "KY" }));
        let custom = [];
        try {
          custom = (v79CustomWords() || []).map(x => ({ w: x.w, d: x.d || "", c: "自传", lv: "KY" }));
        } catch (e) {}
        const seen = new Set(base.map(x => String(x.w).toLowerCase()));
        custom.forEach(x => { if (x.w && !seen.has(String(x.w).toLowerCase())) { base.push(x); seen.add(String(x.w).toLowerCase()); } });
        v62WordMem = base;
      }
      return v62WordMem;
    }
    function v62WLoad() {
      let o = null;
      try { o = JSON.parse(localStorage.getItem(V62_WORD_KEY) || "null"); } catch (e) { o = null; }
      const base = { states: {}, cfg: { book: "mix", daily: 20 }, queueDate: "", queue: [], idx: 0 };
      if (!o || typeof o !== "object") return base;
      return {
        states: o.states && typeof o.states === "object" ? o.states : {},
        cfg: { book: o.cfg?.book === "KY" ? "KY" : "mix", daily: Number((o.cfg && o.cfg.daily) || 20) },
        queueDate: o.queueDate || "",
        bankVersion: o.bankVersion || "",
        queue: Array.isArray(o.queue) ? o.queue : [],
        idx: Number(o.idx || 0)
      };
    }
    function v62WSave() {
      if (!v62W) return;
      try { localStorage.setItem(V62_WORD_KEY, JSON.stringify(v62W)); } catch (e) {}
    }
    function v62BookWords() {
      const book = v62W.cfg.book;
      return v62Words().filter(x => book === "mix" || x.lv === book);
    }
    function v62BuildQueue() {
      const today = v61Today();
      const st = v62W.states;
      const words = v62BookWords();
      const due = [];
      const fresh = [];
      words.forEach(x => {
        const s = st[x.w];
        if (!s) { fresh.push(x); return; }
        if (s.st < V62_IV.length && s.due && s.due <= today) due.push(x);
      });
      const queue = due.concat(fresh.slice(0, v62W.cfg.daily)).map(x => x.w).slice(0, 70);
      v62W.queue = queue;
      v62W.queueDate = today;
      v62W.bankVersion = "6026-v7";
      v62W.idx = 0;
      v62WSave();
    }
    function v62RenderWord() {
      const box = document.getElementById("v62WordCard");
      const statEl = document.getElementById("v62WordStat");
      if (!box) return;
      if (!v62W) v62W = v62WLoad();
      if (!window.V95_VOCAB_DATA) {
        if (box.getClientRects().length && window.__loadVocabData) {
          window.__loadVocabData().then(v62RenderWord).catch(() => { statEl.textContent = "词库未载入，请联网后重试"; });
        }
        return;
      }
      if (v62W.queueDate === v61Today() && v62W.bankVersion !== "6026-v7") {
        const available = new Set(v62BookWords().map(x => x.w));
        const before = v62W.queue.slice(0, v62W.idx).filter(w => available.has(w));
        v62W.queue = before.concat(v62W.queue.slice(v62W.idx).filter(w => available.has(w)));
        v62W.idx = before.length;
        v62W.bankVersion = "6026-v7";
        if (!v62W.queue.length) v62W.queueDate = "";
        v62WSave();
      }
      if (v62W.queueDate !== v61Today()) v62BuildQueue();
      const bookSel = document.getElementById("v62WordBook");
      if (bookSel && bookSel.value !== v62W.cfg.book) bookSel.value = v62W.cfg.book;
      const words = v62Words();
      const bookWords = v62BookWords();
      const mastered = bookWords.filter(x => ((v62W.states[x.w] || {}).st || 0) >= V62_IV.length).length;
      const learning = bookWords.filter(x => { const s = v62W.states[x.w]; return s && s.st > 0 && s.st < V62_IV.length; }).length;
      const total = v62W.queue.length;
      const idx = v62W.idx;
      if (statEl) statEl.textContent = "书库 " + bookWords.length + " 词 · 已掌握 " + mastered + " · 学习中 " + learning + " · 今日 " + Math.min(idx, total) + "/" + total;
      if (!total) {
        box.innerHTML = '<div class="py-5 text-center text-xs" style="color:#C2410C">这个词库已经没有待背的词了，可在上方换书库或点「重置」。</div>';
        return;
      }
      if (idx >= total) {
        const okN = v62W.queue.filter(w => { const s = v62W.states[w]; return s && s.st > 0; }).length;
        box.innerHTML = '<div class="rounded-xl border p-3 text-center space-y-2" style="background:#FFFFFF;border-color:#FED7AA">' +
          '<div class="text-sm font-bold" style="color:#9A3412">今日 ' + total + ' 词已过完</div>' +
          '<div class="text-[11px]" style="color:#C2410C">记住 ' + okN + ' · 没记住 ' + (total - okN) + ' · 没记住的明天自动回来</div>' +
          '<button type="button" data-v62-word-more="10" class="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white" style="background:#EA580C">再背 10 个新词</button>' +
          '</div>';
        return;
      }
      const w = v62W.queue[idx];
      const x = words.find(v => v.w === w) || { w: w, d: "", c: "", lv: "" };
      const lvName = x.lv === "KY" ? "考研" : "四级";
      box.innerHTML = '<div class="rounded-xl border bg-white p-3 space-y-2" style="border-color:#FED7AA">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<div class="flex items-center gap-1.5">' +
            (x.c ? '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold" style="background:#FFEDD5;color:#9A3412">' + escapeHtml(x.c) + "</span>" : "") +
            '<span class="px-1.5 py-0.5 rounded text-[10px] font-semibold" style="background:#F1F5F9;color:#475569">' + lvName + "</span>" +
          "</div>" +
          '<span class="text-[10px] tabular-nums" style="color:#C2410C">' + (idx + 1) + " / " + total + "</span>" +
        "</div>" +
        '<div class="flex items-end justify-between gap-2">' +
          '<div class="text-2xl sm:text-3xl font-bold tracking-wide break-all" style="color:#7C2D12">' + escapeHtml(w) + "</div>" +
          '<button type="button" data-v62-word-tts="' + escapeHtml(w) + '" class="px-2 py-1 rounded-lg bg-white border text-xs" style="border-color:#FED7AA;color:#9A3412" aria-label="读音">🔊</button>' +
        "</div>" +
        '<div id="v62WordDef" class="hidden text-xs leading-relaxed rounded-lg p-2" style="background:#FFF7ED;color:#7C2D12">' + escapeHtml(x.d || "（暂无释义）") + "</div>" +
        '<div id="v62WordBtns" class="hidden grid grid-cols-3 gap-1.5">' +
          '<button type="button" data-v62-word-ans="1" class="py-2 rounded-lg text-[11px] font-semibold" style="background:#FFFBEB;color:#92400E;border:1px solid #FDE68A">不认识</button>' +
          '<button type="button" data-v62-word-ans="2" class="py-2 rounded-lg text-[11px] font-semibold" style="background:#F1F5F9;color:#475569;border:1px solid #E2E8F0">模糊</button>' +
          '<button type="button" data-v62-word-ans="3" class="py-2 rounded-lg text-[11px] font-semibold text-white" style="background:#0891B2">认识</button>' +
        "</div>" +
        '<button type="button" data-v62-word-reveal="1" class="w-full py-2 rounded-lg text-[11px] font-semibold" style="background:#FFEDD5;color:#9A3412">显示释义，开始判断</button>' +
      "</div>";
    }
    function v62WordAnswer(level) {
      if (!v62W) v62W = v62WLoad();
      const w = v62W.queue[v62W.idx];
      if (!w) return;
      const s = v62W.states[w] || (v62W.states[w] = { st: 0, due: "", ok: 0, ng: 0 });
      if (level === 3) {
        s.st = Math.min(V62_IV.length, (s.st || 0) + 1);
        s.ok = (s.ok || 0) + 1;
      } else if (level === 2) {
        s.st = Math.max(1, s.st || 0);
      } else {
        s.st = 0;
        s.ng = (s.ng || 0) + 1;
      }
      const ivIdx = s.st > 0 ? Math.min(s.st, V62_IV.length) - 1 : 0;
      s.due = srAddDays(v61Today(), V62_IV[ivIdx]);
      v62W.idx += 1;
      v62WSave();
      v62RenderWord();
    }
    function v62Speak(text, lang) {
      if (!("speechSynthesis" in window)) { showToast("当前浏览器不支持朗读"); return; }
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(String(text));
        u.lang = lang || "zh-CN";
        u.rate = lang === "en-US" ? 0.9 : (Number((document.getElementById("v62TtsRate") || {}).value) || 1);
        window.speechSynthesis.speak(u);
      } catch (e) {}
    }

    // ---------- 听读 ----------
    const v62Tts = { on: false, list: [], i: 0 };
    function v62TtsText() {
      const date = v61Today();
      const day = (typeof SCHEDULE_DATA !== "undefined" ? SCHEDULE_DATA : []).find(d => d.date === date) || {};
      const parts = ["现在是听读时间，日期 " + date + "，" + (day.weekday || "") + "，" + (day.phase || "") + "。"];
      if (day.notes) parts.push("今日备注：" + day.notes + "。");
      (day.tasks || []).forEach(t => {
        parts.push("任务：" + (t.subject || "") + "，" + (t.time_range || "") + "，" + (t.title || "") + "。" + String(t.detail || "").replace(/[|｜]/g, "，"));
      });
      let due = [];
      try { due = srDueList(date) || []; } catch (e) { due = []; }
      if (due.length) {
        parts.push("今天有 " + due.length + " 道到期错题。");
        due.slice(0, 12).forEach(m => parts.push("错题：" + (m.subject || "") + "，" + (m.title || "") + "。" + (m.note ? "错因：" + String(m.note).slice(0, 60) : "")));
      }
      const rev = (appState.reviews || {})[date] || {};
      Object.keys(rev).forEach(k => {
        const r = rev[k];
        if (!r) return;
        if (r.knowledge) parts.push(k + " 知识点：" + String(r.knowledge).slice(0, 160));
        if (r.methods) parts.push(k + " 方法：" + String(r.methods).slice(0, 120));
      });
      const qn = (appState.quickNotes || {})[date];
      if (qn) parts.push("今日速记：" + String(qn).slice(0, 160));
      const st = v62W ? v62W.states : {};
      const firsts = v62Words().slice(0, 8).map(x => x.w + "，" + x.d);
      if (firsts.length) parts.push("词汇速听：今天可以先记这几个词。" + firsts.join("；"));
      return parts.filter(Boolean).join("\n");
    }
    function v62Chunks(text) {
      const raw = String(text || "").split(/[。！？；\n]/).map(s => s.trim()).filter(Boolean);
      const out = [];
      let buf = "";
      raw.forEach(s => {
        if ((buf + s).length > 110 && buf) { out.push(buf); buf = s; }
        else { buf += (buf ? "。" : "") + s; }
      });
      if (buf) out.push(buf);
      return out;
    }
    function v62TtsStop() {
      v62Tts.on = false; v62Tts.list = []; v62Tts.i = 0;
      try { window.speechSynthesis.cancel(); } catch (e) {}
      const b = document.getElementById("btnV62TtsPlay");
      if (b) b.textContent = "▶ 播放";
    }
    function v62TtsNext() {
      if (!v62Tts.on) return;
      if (v62Tts.i >= v62Tts.list.length) { const n2 = v62Tts.list.length; v62TtsStop(); showToast("听读播完，共 " + n2 + " 段"); return; }
      const u = new SpeechSynthesisUtterance(v62Tts.list[v62Tts.i]);
      u.lang = "zh-CN";
      u.rate = Number((document.getElementById("v62TtsRate") || {}).value) || 1;
      u.onend = () => { v62Tts.i += 1; v62TtsNext(); };
      u.onerror = () => { v62Tts.i += 1; v62TtsNext(); };
      try { window.speechSynthesis.speak(u); } catch (e) { v62TtsStop(); }
    }
    async function v62TtsPlay() {
      if (!("speechSynthesis" in window)) { showToast("当前浏览器不支持语音朗读"); return; }
      if (v62Tts.on) { v62TtsStop(); return; }
      if (!window.V95_VOCAB_DATA) {
        try { await window.__loadVocabData(); }
        catch (_) { showToast("词汇速听需要先联网载入词库"); }
        if (v62Tts.on) return;
      }
      const list = v62Chunks(v62TtsText());
      if (!list.length) { showToast("今天还没有可读内容"); return; }
      v62Tts.on = true; v62Tts.list = list; v62Tts.i = 0;
      const b = document.getElementById("btnV62TtsPlay");
      if (b) b.textContent = "⏸ 暂停";
      v62TtsNext();
    }

    // ---------- 打印导出 ----------
    function v62PrintHead(title, sub) {
      return '<div style="border-bottom:2px solid #0F172A;padding-bottom:6px;margin-bottom:12px">' +
        '<div style="font-size:16pt;font-weight:700">' + escapeHtml(title) + "</div>" +
        '<div style="font-size:9pt;color:#64748B;margin-top:3px">' + escapeHtml(sub) + "</div></div>";
    }
    function v62DoPrint(html) {
      let area = document.getElementById("v62PrintArea");
      if (!area) { area = document.createElement("div"); area.id = "v62PrintArea"; document.body.appendChild(area); }
      area.innerHTML = html;
      document.body.classList.add("v62-printing");
      const off = () => document.body.classList.remove("v62-printing");
      window.addEventListener("afterprint", off, { once: true });
      setTimeout(() => {
        try { window.print(); } catch (e) { showToast("请改用浏览器菜单里的「打印」"); }
        setTimeout(off, 45000);
      }, 60);
    }
    function v62PrintMistakes() {
      const date = v61Today();
      const list = (appState.mistakes || []).slice();
      const order = ["考研数学", "西大844信号", "英语", "考研政治"];
      const groups = order.map(s => ({ s: s, items: list.filter(m => m.subject === s) })).filter(g => g.items.length);
      const others = list.filter(m => order.indexOf(m.subject) === -1);
      if (others.length) groups.push({ s: "其他", items: others });
      if (!groups.length) { showToast("错题本是空的，没东西可打印"); return; }
      let html = v62PrintHead("28考研错题本 · 作答复盘版", "生成于 " + date + " · 共 " + list.length + " 条 · 答案在灰色小字，先用纸笔独立重做");
      groups.forEach(g => {
        html += '<div style="margin-top:12px;font-size:12pt;font-weight:700;padding:4px 8px;background:#E0F2FE">' + escapeHtml(g.s) + "（" + g.items.length + "）</div>";
        g.items.forEach((m, i) => {
          html += '<div style="margin:0 0 10px;padding-top:6px;border-bottom:1px dashed #CBD5E1;page-break-inside:avoid">' +
            '<div style="font-size:11pt;font-weight:600">' + (i + 1) + ". [" + escapeHtml(m.tag || "×") + "] " + escapeHtml(m.date || "") + " · " + escapeHtml(m.title || "") + "</div>" +
            (m.note ? '<div style="font-size:8.5pt;color:#94A3B8;margin-top:3px">错因/答案：' + escapeHtml(String(m.note).slice(0, 200)) + "</div>" : "") +
            '<div style="height:44px;border-bottom:1px solid #E2E8F0;margin-top:8px"></div>' +
            '<div style="height:26px;border-bottom:1px solid #E2E8F0"></div>' +
            "</div>";
        });
      });
      html += '<div style="margin-top:14px;font-size:8.5pt;color:#64748B">自查：符号下标是否一致 · ut/ε(t)、门函数是否写全 · 收敛域/初始值是否漏 · 单位与量纲是否带</div>';
      v62DoPrint(html);
    }
    function v62PrintFormulas() {
      if (typeof V61_FORMULAS === "undefined" || !V61_FORMULAS.length) { showToast("公式卡还没加载好"); return; }
      const date = v61Today();
      let html = v62PrintHead("28考研公式速查卡（打印版）", "生成于 " + date + " · 844 / 数学二 / 政治史纲 · 共 " + V61_FORMULAS.length + " 条");
      const subs = ["844", "数学二", "政治"];
      subs.forEach(sub => {
        const items = V61_FORMULAS.filter(f => f.sub === sub);
        if (!items.length) return;
        html += '<div style="margin-top:12px;font-size:12pt;font-weight:700;padding:4px 8px;background:#F0FDFA">' + (sub === "844" ? "西大844 信号与系统" : (sub === "数学二" ? "数学二" : "政治史纲")) + "</div>";
        let lastCh = "";
        items.forEach(f => {
          if (f.ch !== lastCh) {
            html += '<div style="margin:8px 0 3px;font-size:10pt;font-weight:700;color:#155E75">' + escapeHtml(f.ch) + "</div>";
            lastCh = f.ch;
          }
          html += '<table style="width:100%;border-collapse:collapse;font-size:9.5pt;page-break-inside:avoid"><tr>' +
            '<td style="width:26%;padding:4px 6px;border:1px solid #E2E8F0;vertical-align:top;font-weight:600">' + escapeHtml(f.name) + "</td>" +
            '<td style="padding:4px 6px;border:1px solid #E2E8F0;vertical-align:top;font-family:ui-monospace,Menlo,Consolas,monospace">' + escapeHtml(f.expr) +
              '<br><span style="color:#64748B;font-family:inherit;font-size:8.5pt">' + escapeHtml(f.note) + "</span></td>" +
            "</tr></table>";
        });
      });
      v62DoPrint(html);
    }
    function v62PrintWeek() {
      const r = v61WeekRange(v61w.offset);
      const st = v61WeekStats(r.start, r.end);
      const days = (typeof SCHEDULE_DATA !== "undefined" ? SCHEDULE_DATA : []).filter(d => d.date >= r.start && d.date <= r.end);
      if (!days.length) { showToast("这一周计划表里没有任务"); return; }
      let html = v62PrintHead("28考研周计划 · " + r.start + " ~ " + r.end, "完成 " + st.done + "/" + st.plan + "（" + st.rate + "%）· 计划时长 " + st.hrs.toFixed(1) + "h · 标准卷 " + st.examDone + "/" + st.examTotal + " · 完成打勾");
      days.forEach(d => {
        const ck = (appState.checkins || {})[d.date] || {};
        html += '<div style="margin-top:10px;page-break-inside:avoid">' +
          '<div style="font-size:11pt;font-weight:700;background:#EFF6FF;padding:3px 6px">' + d.date + " " + (d.weekday || "") + " · " + escapeHtml(d.phase || "") + (d.notes ? " · " + escapeHtml(String(d.notes).slice(0, 40)) : "") + "</div>" +
          '<table style="width:100%;border-collapse:collapse;font-size:9.5pt">';
        (d.tasks || []).forEach(t => {
          const done = !!(ck[t.id] && ck[t.id].done);
          html += "<tr>" +
            '<td style="width:5%;padding:3px 4px;border:1px solid #E2E8F0;text-align:center">' + (done ? "☑" : "☐") + "</td>" +
            '<td style="width:24%;padding:3px 4px;border:1px solid #E2E8F0">' + escapeHtml(t.subject || "") + "<br><span style=\"color:#64748B;font-size:8.5pt\">" + escapeHtml(t.time_range || "") + "</span></td>" +
            '<td style="padding:3px 4px;border:1px solid #E2E8F0">' + escapeHtml(t.title || "") + '<br><span style="color:#64748B;font-size:8.5pt">' + escapeHtml(String(t.detail || "").slice(0, 120)) + "</span></td>" +
            "</tr>";
        });
        html += "</table></div>";
      });
      html += '<div style="margin-top:16px;border-top:1px solid #E2E8F0;padding-top:8px;font-size:9pt;color:#64748B">本周复盘一句话 · 下周要改的一件事：</div>' +
        '<div style="height:60px;border-bottom:1px solid #E2E8F0"></div>';
      v62DoPrint(html);
    }

    // ---------- AI 复盘点评 ----------
    function v62AiHtml(res) {
      const score = Number(res.score) || 0;
      const color = score >= 80 ? "#0891B2" : (score >= 60 ? "#CA8A04" : "#EA580C");
      const gaps = (res.gaps || []).map(x => "<li>" + escapeHtml(x) + "</li>").join("");
      const next = (res.next || []).map(x => "<li>" + escapeHtml(x) + "</li>").join("");
      return '<div class="rounded-xl bg-white border p-3 space-y-2" style="border-color:#7DD3FC">' +
        '<div class="flex items-center gap-3">' +
          '<div class="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold shrink-0" style="background:' + color + ';color:#fff">' + score + "</div>" +
          '<div class="min-w-0">' +
            '<div class="text-xs font-bold" style="color:#075985">复盘质量分</div>' +
            '<div class="text-[11px]" style="color:#0369A1">' + escapeHtml(res.good || "—") + "</div>" +
          "</div>" +
        "</div>" +
        (gaps ? '<div class="text-[11px]" style="color:#92400E"><div class="font-semibold">漏项 / 待补</div><ul class="list-disc pl-4 space-y-0.5">' + gaps + "</ul></div>" : "") +
        (next ? '<div class="text-[11px]" style="color:#0E7490"><div class="font-semibold">明日动作</div><ul class="list-disc pl-4 space-y-0.5">' + next + "</ul></div>" : "") +
        '<div class="text-[10px]" style="color:#94A3B8">' + escapeHtml(res.model || "AI") + (res.at ? " · " + escapeHtml(res.at) : "") + " · 非西大官方评分，仅作自查</div>" +
      "</div>";
    }
    function v62AiLocal(rev, keys) {
      const rows = keys.map(k => {
        const r = rev[k] || {};
        const kk = String(r.knowledge || ""), ee = String(r.errors || ""), mm = String(r.methods || "");
        const ok = [kk.length >= 20, /[0-9]|Ch|章|P[0-9]|定理|变换|公式/.test(kk), ee.length >= 12, /题|错|失|漏|算|符号|ROC|0-|0\+/.test(ee), mm.length >= 12, /先|再|步骤|套路|方法|秒/.test(mm)].filter(Boolean).length;
        return { k: k, ok: ok, kk: kk, ee: ee, mm: mm };
      });
      const total = rows.reduce((a, r) => a + r.ok, 0);
      const score = Math.round(total * 100 / (rows.length * 6));
      const gaps = [];
      rows.forEach(r => {
        if (r.ok >= 5) return;
        const tips = [];
        if (r.kk.length < 20 || !/[0-9]|Ch|章|定理|变换|公式/.test(r.kk)) tips.push("知识点写到具体公式/页码");
        if (!/题|错|失|漏|算|符号/.test(r.ee)) tips.push("错因归到可改动作（题号+失误类型）");
        if (!/先|再|步骤|方法/.test(r.mm)) tips.push("方法按步骤顺序写");
        gaps.push(r.k + "：" + tips.join("；"));
      });
      return v62AiHtml({ score: score, good: "本地体检：按「具体度/可改动作/步骤化」三项粗算，未接入 AI 时不作结论。", gaps: gaps, next: ["明天先补最弱那一栏，再开新题"], model: "本地规则", at: "" });
    }
    function v62RenderAiReview() {
      const box = document.getElementById("v62AiBox");
      if (!box) return;
      const date = v61Today();
      let saved = null;
      try { const o = JSON.parse(localStorage.getItem(V62_AI_KEY) || "{}"); saved = o[date]; } catch (e) {}
      if (!saved) { box.innerHTML = '<div class="text-[11px]" style="color:#0369A1">今天还没点评。写完四科复盘后点右上「点评今天」。</div>'; return; }
      box.innerHTML = v62AiHtml(saved);
    }
    async function v62AiReviewRun() {
      const box = document.getElementById("v62AiBox");
      const btn = document.getElementById("btnV62AiReview");
      const date = v61Today();
      const rev = (appState.reviews || {})[date] || {};
      const keys = Object.keys(rev).filter(k => { const r = rev[k]; return r && (String(r.knowledge || "").trim() || String(r.errors || "").trim() || String(r.methods || "").trim()); });
      if (!keys.length) { box.innerHTML = '<div class="text-[11px]" style="color:#B45309">今天还没写复盘：先去今日页三栏写一点（哪怕一句话），再回来点评。</div>'; return; }
      const cfg = typeof aiGetCfg === "function" ? aiGetCfg() : {};
      if (!cfg.endpoint || !cfg.key || !cfg.model) {
        box.innerHTML = '<div class="text-[11px] mb-1.5" style="color:#B45309">未配置 AI 接口，先给本地体检（到「数据与设置 → 接口配置」填 Key 后可换 AI 点评）：</div>' + v62AiLocal(rev, keys);
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = "点评中…"; }
      box.innerHTML = '<div class="text-[11px]" style="color:#0369A1">AI 正在读你的复盘，约 15–30 秒…</div>';
      try {
        const text = keys.map(k => { const r = rev[k]; return "【" + k + "】\n① 学习知识点：" + (r.knowledge || "（空）") + "\n② 错因：" + (r.errors || "（空）") + "\n③ 方法：" + (r.methods || "（空）"); }).join("\n\n");
        const prompt = [
          "你是 28 考研（西南大学 085401 新一代电子信息技术，844 信号与系统、数二、英语二、政治）的复盘教练。",
          "请点评学生当天四科的三栏复盘，严格只输出一个 JSON 对象，不要解释、不要代码块围栏。",
          '字段：{"score": 0-100整数, "good": "一句最亮的地方（30字内）", "gaps": ["漏项或含糊点，每条25字内，最多3条"], "next": ["明天可执行动作，每条25字内，最多3条"]}',
          "标准：知识点要能定位到公式/页码/题型；错因要归到可改动作（题号+失误类型）；方法要写成步骤顺序。空泛、只写情绪、只抄目录的最高 60 分。",
          "",
          "【我的当日复盘】",
          text
        ].join("\n");
        const resp = await v51FetchRetry(cfg.endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.key },
          body: JSON.stringify({ model: cfg.model, messages: [{ role: "user", content: prompt }], max_tokens: 900 })
        }, box);
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        const j = await resp.json();
        const t = ((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "").trim();
        const mm = t.match(/\{[\s\S]*\}/);
        if (!mm) throw new Error("返回不是 JSON");
        const r = JSON.parse(mm[0]);
        const res = {
          score: Math.max(0, Math.min(100, Number(r.score) || 0)),
          good: String(r.good || ""),
          gaps: Array.isArray(r.gaps) ? r.gaps.slice(0, 3).map(String) : [],
          next: Array.isArray(r.next) ? r.next.slice(0, 3).map(String) : [],
          model: cfg.model,
          at: new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
        };
        let o = {};
        try { o = JSON.parse(localStorage.getItem(V62_AI_KEY) || "{}"); } catch (e) { o = {}; }
        o[date] = res;
        try { localStorage.setItem(V62_AI_KEY, JSON.stringify(o)); } catch (e) {}
        box.innerHTML = v62AiHtml(res);
      } catch (e) {
        box.innerHTML = '<div class="text-[11px] mb-1.5" style="color:#B45309">AI 点评失败：' + escapeHtml(String(e && e.message || e).slice(0, 90)) + '。先用本地体检：</div>' + v62AiLocal(rev, keys);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "🤖 点评今天"; }
      }
    }

    // ---------- 绑定 ----------
    function bindV62Events() {
      if (!v62W) v62W = v62WLoad();
      const box = document.getElementById("v62WordCard");
      if (box) box.addEventListener("click", e => {
        const tts = e.target.closest("[data-v62-word-tts]");
        if (tts) { v62Speak(tts.dataset.v62WordTts, "en-US"); return; }
        const reveal = e.target.closest("[data-v62-word-reveal]");
        if (reveal) {
          const d = document.getElementById("v62WordDef");
          const b = document.getElementById("v62WordBtns");
          if (d) d.classList.remove("hidden");
          if (b) b.classList.remove("hidden");
          reveal.classList.add("hidden");
          return;
        }
        const ans = e.target.closest("[data-v62-word-ans]");
        if (ans) { v62WordAnswer(Number(ans.dataset.v62WordAns)); return; }
        const more = e.target.closest("[data-v62-word-more]");
        if (more) {
          const st = v62W.states;
          const extra = v62BookWords().filter(x => !st[x.w] && v62W.queue.indexOf(x.w) === -1).slice(0, Number(more.dataset.v62WordMore) || 10).map(x => x.w);
          v62W.queue = v62W.queue.concat(extra);
          v62WSave(); v62RenderWord();
        }
      });
      const bookSel = document.getElementById("v62WordBook");
      if (bookSel) bookSel.addEventListener("change", () => {
        v62W.cfg.book = bookSel.value;
        if (v62W.queueDate !== v61Today()) v62W.queueDate = "";
        v62BuildQueue();
        v62RenderWord();
      });
      const resetBtn = document.getElementById("btnV62WordReset");
      if (resetBtn) resetBtn.addEventListener("click", () => {
        if (!window.confirm("重置会清空所有单词进度（错题和打卡不受影响），确定？")) return;
        v62W = { states: {}, cfg: v62W.cfg, queueDate: "", queue: [], idx: 0 };
        v62WSave(); v62BuildQueue(); v62RenderWord();
        showToast("单词进度已重置");
      });
      const playBtn = document.getElementById("btnV62TtsPlay");
      if (playBtn) playBtn.addEventListener("click", v62TtsPlay);
      const stopBtn = document.getElementById("btnV62TtsStop");
      if (stopBtn) stopBtn.addEventListener("click", v62TtsStop);
      const aiBtn = document.getElementById("btnV62AiReview");
      if (aiBtn) aiBtn.addEventListener("click", v62AiReviewRun);
      document.addEventListener("click", e => {
        const g = e.target.closest("[data-v62-goto]");
        if (g) {
          const t = g.dataset.v62Goto;
          const modal = document.getElementById("globalSearchModal");
          if (modal) modal.classList.add("hidden");
          if (t) switchTab(t);
          return;
        }
        const p = e.target.closest("[data-v62-print]");
        if (p) {
          const k = p.dataset.v62Print;
          if (k === "mistakes") v62PrintMistakes();
          else if (k === "formulas") v62PrintFormulas();
          else if (k === "week") v62PrintWeek();
        }
      });
    }

    // ==================== V61 闯关自测 / 公式速查 / 关键节点 / 本周速览 ====================
    const V61_NODES_KEY = "kaoyan28_nodes_v61";
    const V61_STAR_KEY = "kaoyan28_formula_star_v61";
    const V61_SUB_STYLE = {
      "844": { bg: "#E0F2FE", bd: "#7DD3FC", tx: "#075985", solid: "#0891B2" },
      "数学二": { bg: "#DBEAFE", bd: "#BFDBFE", tx: "#1E40AF", solid: "#2563EB" },
      "政治": { bg: "#FEF9C3", bd: "#FDE68A", tx: "#713F12", solid: "#CA8A04" }
    };
    const V61_DEFAULT_NODES = [
      { id: "cet4", name: "26年12月四级", date: "2026-12-12", note: "官方·12-12笔试" },
      { id: "winter", name: "寒假强化启动", date: "2027-01-16", note: "自定里程碑" },
      { id: "pre", name: "28考研预报名", date: "2027-09-24", note: "估·往年9月下旬" },
      { id: "reg", name: "正式报名", date: "2027-10-08", note: "估·往年10月上旬" },
      { id: "confirm", name: "网上确认", date: "2027-11-05", note: "估·往年11月上旬" },
      { id: "exam", name: "28考研初试（预计）", date: "2027-12-18", note: "2027年12月18日：预计初试第一天，具体考试日期及科目安排以教育部和西南大学最终公布的官方通知为准。" },
      { id: "re", name: "复试 / 调剂", date: "2028-03-25", note: "估·次年3月下旬" }
    ];

    function v61ISO(d) {
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function v61Today() { return appState.selectedDate || v61ISO(new Date()); }
    function v61DaysFromTo(a, b) {
      return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
    }
    function v61FmtSec(sec) {
      const s = Math.max(0, Math.round(sec));
      return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
    }

    // ---------- 1. 关键节点板 ----------
    function v61LoadNodes() {
      try {
        const raw = localStorage.getItem(V61_NODES_KEY);
        if (raw) {
          let arr = JSON.parse(raw);
          if (Array.isArray(arr) && arr.length) {
            let changed = false;
            arr = arr.map(n => {
              if (n && n.id === "cet4" && n.date === "2026-12-19") {
                changed = true;
                return Object.assign({}, n, { date: "2026-12-12", note: "官方·12-12笔试" });
              }
              return n;
            });
            if (changed) { try { localStorage.setItem(V61_NODES_KEY, JSON.stringify(arr)); } catch (e) {} }
            return arr;
          }
        }
      } catch (e) {}
      return V61_DEFAULT_NODES.map(n => Object.assign({}, n));
    }
    function v61SaveNodes(list) {
      try { localStorage.setItem(V61_NODES_KEY, JSON.stringify(list)); } catch (e) {}
    }
    function v61RenderNodes() {
      const wrap = document.getElementById("v61NodeList");
      if (!wrap) return;
      const today = v61Today();
      const list = v61LoadNodes().slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const exam = list.find(x => x.id === "exam");
      const ex = document.getElementById("v61NodeExam");
      if (ex) {
        if (exam) {
          const dd = v61DaysFromTo(today, exam.date);
          ex.textContent = dd >= 0 ? "初试 D-" + dd : "初试已过 " + Math.abs(dd) + " 天";
        } else ex.textContent = "D-—";
      }
      wrap.innerHTML = list.map(item => {
        const dd = v61DaysFromTo(today, item.date);
        const passed = dd < 0;
        const soon = !passed && dd <= 30;
        const bg = passed ? "#F8FAFC" : (soon ? "#FEF3C7" : "#FFFBEB");
        const bd = passed ? "#E2E8F0" : (soon ? "#FCD34D" : "#FDE68A");
        return '<div class="shrink-0 rounded-xl px-3 py-2 border min-w-[8rem]" style="background:' + bg + ";border-color:" + bd + '">' +
          '<div class="text-[11px] font-semibold" style="color:' + (passed ? "#64748B" : "#713F12") + '">' + escapeHtml(item.name) + "</div>" +
          '<div class="text-base font-bold tabular-nums" style="color:' + (passed ? "#94A3B8" : "#B45309") + '">' + (passed ? "已过" : "D-" + dd) + "</div>" +
          '<div class="text-[10px] tabular-nums" style="color:#94A3B8">' + escapeHtml(item.date) + (item.note ? " · " + escapeHtml(item.note) : "") + "</div>" +
          "</div>";
      }).join("");
      const box = document.getElementById("v61NodeEdit");
      if (box) {
        box.innerHTML = list.map(item =>
          '<div class="flex items-center justify-between gap-2 bg-white/80 rounded-lg px-2.5 py-1.5">' +
          '<span class="text-[11px] font-semibold" style="color:#713F12">' + escapeHtml(item.name) + "</span>" +
          '<input type="date" data-v61-node="' + escapeHtml(item.id) + '" value="' + escapeHtml(item.date) + '" class="rounded-lg border px-2 py-1 text-[11px] tabular-nums" style="border-color:#FCD34D" />' +
          "</div>").join("") +
          '<p class="text-[10px]" style="color:#A16207">官方日期未公布，全部为估计值；公布后在这里改即可。</p>';
      }
    }

    // ---------- 2. 错题闯关自测 ----------
    const v61q = { on: false, queue: [], idx: 0, startAt: 0, qStart: 0, per: [], results: [], tick: null };

    function v61QuizOpen() {
      const today = v61Today();
      try { srInitAll(); } catch (e) {}
      let pool = [];
      try { pool = srDueList(today).slice(); } catch (e) { pool = []; }
      if (!pool.length) {
        pool = (appState.mistakes || []).filter(m => m.tag !== "√").slice();
        for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
        pool = pool.slice(0, 5);
      }
      if (!pool.length) { showToast("没有可自测的错题，先录几条或导入清单"); return; }
      v61q.queue = pool;
      v61q.idx = 0; v61q.per = []; v61q.results = []; v61q.startAt = Date.now(); v61q.qStart = Date.now(); v61q.on = true;
      const ov = document.getElementById("v61qOverlay");
      if (ov) ov.classList.remove("hidden");
      if (v61q.tick) clearInterval(v61q.tick);
      v61q.tick = setInterval(() => {
        const t = document.getElementById("v61qTimer");
        if (t) t.textContent = v61FmtSec((Date.now() - v61q.startAt) / 1000);
      }, 1000);
      v61QuizShow();
    }
    function v61QuizClose() {
      v61q.on = false;
      if (v61q.tick) { clearInterval(v61q.tick); v61q.tick = null; }
      const ov = document.getElementById("v61qOverlay");
      if (ov) ov.classList.add("hidden");
      try { renderSrToday(); } catch (e) {}
      try { renderMistakeBank(); } catch (e) {}
    }
    function v61QuizShow() {
      const body = document.getElementById("v61qBody");
      const prog = document.getElementById("v61qProgress");
      if (!body) return;
      if (prog) prog.textContent = String(Math.min(v61q.idx + 1, v61q.queue.length)) + " / " + v61q.queue.length;
      if (v61q.idx >= v61q.queue.length) { v61QuizFinish(); return; }
      const m = v61q.queue[v61q.idx];
      const st = V61_SUB_STYLE[m.subject] || V61_SUB_STYLE["数学二"];
      const stage = "第 " + Math.min((m.srStage || 0) + 1, 5) + "/5 间隔";
      body.innerHTML =
        '<div class="rounded-xl border p-3 space-y-2" style="background:' + st.bg + ";border-color:" + st.bd + '">' +
          '<div class="flex flex-wrap items-center gap-1.5 text-[11px]">' +
            '<span class="px-2 py-0.5 rounded-md font-bold bg-white/80" style="color:' + st.tx + '">' + escapeHtml(m.subject || "未分类") + "</span>" +
            '<span class="px-1.5 py-0.5 rounded border bg-white/70 font-bold" style="color:' + st.tx + '">' + escapeHtml(m.tag || "×") + "</span>" +
            '<span style="color:' + st.tx + '">' + stage + "</span>" +
            (Number(m.repeat) > 1 ? '<span class="px-1.5 py-0.5 rounded bg-white/80 font-bold" style="color:#B45309">错' + m.repeat + "次</span>" : "") +
          "</div>" +
          '<div class="text-sm sm:text-base font-semibold leading-relaxed" style="color:#0F172A">' + escapeHtml(m.title || m.source || "（无题干）") + "</div>" +
          '<div class="text-[11px]" style="color:#64748B">先在纸上独立重做，做不出来再点「看解析」。</div>' +
        "</div>" +
        '<div id="v61qAnswer" class="hidden rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs whitespace-pre-line" style="color:#334155">' + escapeHtml(m.note || "（这条没写错因/解析，可去错题本补一条）") + "</div>" +
        '<div class="grid grid-cols-2 gap-2">' +
          '<button type="button" data-v61q-act="reveal" class="py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">👀 看解析</button>' +
          '<button type="button" data-v61q-act="no" class="py-2 rounded-xl text-xs font-semibold" style="background:#FEF3C7;color:#92400E">✗ 没想起来 · 明天再来</button>' +
        "</div>" +
        '<button type="button" data-v61q-act="ok" class="w-full py-2.5 rounded-xl text-white text-sm font-bold" style="background:#0891B2">✓ 独立做对了 · 进入下一间隔</button>' +
        '<button type="button" data-v61q-act="close" class="w-full py-1 text-[11px] text-slate-400">先不测了，退出</button>';
    }
    function v61QuizAnswer(ok) {
      const m = v61q.queue[v61q.idx];
      if (!m) return;
      const used = Math.max(0, Math.round((Date.now() - v61q.qStart) / 1000));
      v61q.per.push(used);
      v61q.results.push({ title: (m.title || m.source || ""), subject: m.subject || "", ok: !!ok, used: used });
      try { srReview(m, !!ok, v61Today()); } catch (e) {}
      try { saveState(true); } catch (e) {}
      v61q.idx += 1; v61q.qStart = Date.now();
      v61QuizShow();
    }
    function v61QuizFinish() {
      if (v61q.tick) { clearInterval(v61q.tick); v61q.tick = null; }
      const body = document.getElementById("v61qBody");
      const total = Math.round((Date.now() - v61q.startAt) / 1000);
      const okN = v61q.results.filter(r => r.ok).length;
      const n0 = v61q.results.length || 1;
      const rate = Math.round(okN * 100 / n0);
      const avg = Math.round(total / n0);
      if (!body) return;
      body.innerHTML =
        '<div class="text-center space-y-1">' +
          '<div class="text-2xl font-bold tabular-nums" style="color:#0369A1">' + rate + '%</div>' +
          '<div class="text-xs" style="color:#64748B">记住率 · ' + okN + "/" + v61q.results.length + " 题 · 总用时 " + v61FmtSec(total) + " · 平均每题 " + avg + " 秒</div>" +
        "</div>" +
        '<div class="space-y-1.5">' + v61q.results.map((r, i) =>
          '<div class="flex items-start gap-2 rounded-lg px-2.5 py-1.5 border" style="background:' + (r.ok ? "#F0FDFA" : "#FFFBEB") + ";border-color:" + (r.ok ? "#99F6E4" : "#FDE68A") + '">' +
            '<span class="text-[11px] font-bold" style="color:' + (r.ok ? "#0F766E" : "#B45309") + '">' + (r.ok ? "✓" : "✗") + "</span>" +
            '<span class="flex-1 text-[11px] min-w-0" style="color:#0F172A">' + escapeHtml(r.subject) + " · " + escapeHtml(String(r.title).slice(0, 40)) + "</span>" +
            '<span class="text-[10px] tabular-nums" style="color:#94A3B8">' + r.used + "s</span>" +
          "</div>").join("") + "</div>" +
        '<p class="text-[11px] text-center" style="color:#64748B">做对的已自动升到下一间隔，没记住的滚到明天。</p>' +
        '<div class="grid grid-cols-2 gap-2">' +
          '<button type="button" data-v61q-act="again" class="py-2 rounded-xl text-[11px] font-semibold" style="background:#E0F2FE;color:#0369A1">再来一轮</button>' +
          '<button type="button" data-v61q-act="close" class="py-2 rounded-xl text-[11px] font-semibold text-white" style="background:#0891B2">收工</button>' +
        "</div>";
      const prog = document.getElementById("v61qProgress");
      if (prog) prog.textContent = "完成 · " + v61q.results.length + " 题";
    }

    // ---------- 3. 公式速查卡 ----------
    const V61_FORMULAS = [
      { sub: "844", ch: "s域·变换对", name: "冲激 δ(t)", expr: "δ(t) ↔ 1", note: "收敛域整个 s 平面；δ(t−t₀) ↔ e^(−st₀)" },
      { sub: "844", ch: "s域·变换对", name: "阶跃 ε(t)", expr: "ε(t) ↔ 1/s", note: "收敛域 σ>0；ε(t−t₀) ↔ e^(−st₀)/s" },
      { sub: "844", ch: "s域·变换对", name: "斜坡 tε(t)", expr: "t ε(t) ↔ 1/s²", note: "通式 tⁿε(t) ↔ n!/s^(n+1)，σ>0" },
      { sub: "844", ch: "s域·变换对", name: "指数 e^(−at)ε(t)", expr: "e^(−at)ε(t) ↔ 1/(s+a)", note: "收敛域 σ>−a；a 可为复数" },
      { sub: "844", ch: "s域·变换对", name: "t·指数", expr: "t e^(−at)ε(t) ↔ 1/(s+a)²", note: "s 域微分性质的直接结果" },
      { sub: "844", ch: "s域·变换对", name: "正弦", expr: "sin(ω₀t)ε(t) ↔ ω₀/(s²+ω₀²)", note: "分母配方成共轭极点 ±jω₀" },
      { sub: "844", ch: "s域·变换对", name: "余弦", expr: "cos(ω₀t)ε(t) ↔ s/(s²+ω₀²)", note: "分母无 s 项时为 sin，有 s 项为 cos" },
      { sub: "844", ch: "s域·变换对", name: "衰减正弦", expr: "e^(−at)sin(ω₀t)ε(t) ↔ ω₀/((s+a)²+ω₀²)", note: "频移：把 s 换成 s+a 即可" },
      { sub: "844", ch: "s域·变换对", name: "衰减余弦", expr: "e^(−at)cos(ω₀t)ε(t) ↔ (s+a)/((s+a)²+ω₀²)", note: "拉氏逆变换配方凑三角的标准形" },
      { sub: "844", ch: "s域·性质", name: "线性", expr: "a·f₁(t)+b·f₂(t) ↔ aF₁(s)+bF₂(s)", note: "最基础，拆项必用" },
      { sub: "844", ch: "s域·性质", name: "时移", expr: "f(t−t₀)ε(t−t₀) ↔ e^(−st₀)F(s)", note: "易错：ε(t−t₀) 不能漏写，否则要补 0~t₀ 段" },
      { sub: "844", ch: "s域·性质", name: "频移", expr: "e^(s₀t)f(t) ↔ F(s−s₀)", note: "常用来把 1/(s+a) 型配方" },
      { sub: "844", ch: "s域·性质", name: "尺度变换", expr: "f(at) ↔ (1/a)F(s/a)，a>0", note: "a<0 需另加符号讨论" },
      { sub: "844", ch: "s域·性质", name: "时域微分", expr: "f′(t) ↔ sF(s) − f(0₋)", note: "二阶：s²F(s)-s f(0₋)-f′(0₋)" },
      { sub: "844", ch: "s域·性质", name: "时域积分", expr: "f⁽⁻¹⁾(t) ↔ F(s)/s + f⁽⁻¹⁾(0₋)/s", note: "定积分型常忘记初始值那一项" },
      { sub: "844", ch: "s域·性质", name: "s 域微分", expr: "t·f(t) ↔ −dF(s)/ds", note: "解 t·e^(−at) 型必用" },
      { sub: "844", ch: "s域·性质", name: "初值定理", expr: "f(0₊) = lim(s→∞) sF(s)", note: "要求 sF(s) 极限存在（真分式）" },
      { sub: "844", ch: "s域·性质", name: "终值定理", expr: "f(∞) = lim(s→0) sF(s)", note: "条件：sF(s) 极点全在左半平面（原点至多一阶）" },
      { sub: "844", ch: "s域·性质", name: "卷积定理", expr: "f₁(t)*f₂(t) ↔ F₁(s)·F₂(s)", note: "时域卷积 = s 域相乘，系统响应核心" },
      { sub: "844", ch: "频域·变换对", name: "冲激", expr: "δ(t) ↔ 1", note: "频域也是常数 1，全频等幅" },
      { sub: "844", ch: "频域·变换对", name: "阶跃", expr: "ε(t) ↔ πδ(ω) + 1/(jω)", note: "直流分量那项别丢" },
      { sub: "844", ch: "频域·变换对", name: "单边指数", expr: "e^(−at)ε(t) ↔ 1/(a+jω)", note: "a>0；幅频 1/√(a²+ω²)" },
      { sub: "844", ch: "频域·变换对", name: "门函数", expr: "g_τ(t) ↔ τ·Sa(ωτ/2)", note: "Sa(x)=sin x/x；宽度越窄频带越宽" },
      { sub: "844", ch: "频域·变换对", name: "移位冲激", expr: "δ(t−t₀) ↔ e^(−jωt₀)", note: "时移→线性相位" },
      { sub: "844", ch: "频域·定理", name: "时移 / 频移", expr: "f(t−t₀) ↔ F(ω)e^(−jωt₀)", note: "f(t)e^(jω₀t) ↔ F(ω−ω₀)" },
      { sub: "844", ch: "频域·定理", name: "抽样定理", expr: "f_s ≥ 2f_m", note: "奈奎斯特速率 2f_m，间隔 1/(2f_m)；欠采样会混叠" },
      { sub: "844", ch: "频域·定理", name: "无失真传输", expr: "|H(jω)| = K，φ(ω) = −ωt_d", note: "幅频常数 + 相频线性，两者缺一都失真" },
      { sub: "844", ch: "系统函数", name: "系统函数", expr: "H(jω) = Y(jω)/X(jω)", note: "拉氏域 H(s)；极点全在左半平面 → 稳定" },
      { sub: "844", ch: "z域·变换对", name: "单位序列", expr: "δ(n) ↔ 1", note: "收敛域整个 z 平面" },
      { sub: "844", ch: "z域·变换对", name: "单位阶跃", expr: "ε(n) ↔ z/(z−1)", note: "|z|>1；离散与连续的 1/s 对应" },
      { sub: "844", ch: "z域·变换对", name: "指数序列", expr: "aⁿε(n) ↔ z/(z−a)", note: "|z|>|a|；a 可为复数" },
      { sub: "844", ch: "z域·变换对", name: "斜变序列", expr: "n·ε(n) ↔ z/(z−1)²", note: "|z|>1" },
      { sub: "844", ch: "z域·变换对", name: "余弦序列", expr: "cos(βn)ε(n) ↔ z(z−cosβ)/(z²−2z cosβ+1)", note: "共轭极点对在单位圆上" },
      { sub: "844", ch: "z域·变换对", name: "正弦序列", expr: "sin(βn)ε(n) ↔ z sinβ/(z²−2z cosβ+1)", note: "注意分子是 z·sinβ 而不是 sinβ" },
      { sub: "数学二", ch: "极限", name: "等价无穷小（x→0）", expr: "sinx~x, tanx~x, arcsinx~x, arctanx~x", note: "乘除可换、加减慎用；1−cosx~x²/2" },
      { sub: "数学二", ch: "极限", name: "等价无穷小（续）", expr: "ln(1+x)~x, e^x−1~x, a^x−1~x·lna", note: "(1+x)^α−1~αx；换元后 x 可整体替换" },
      { sub: "数学二", ch: "极限", name: "重要极限", expr: "lim(x→0) sinx/x = 1；lim(x→0)(1+x)^(1/x) = e", note: "1^∞ 型化 e 的指数：lim (1+u)^v = e^(uv)" },
      { sub: "数学二", ch: "极限", name: "洛必达前提", expr: "0/0 或 ∞/∞，且导数比极限存在", note: "先等价替换降阶，再用洛必达更省" },
      { sub: "数学二", ch: "导数", name: "基本导数", expr: "(tanx)′=sec²x, (arctanx)′=1/(1+x²)", note: "(arcsinx)′=1/√(1−x²)；(ln|x|)′=1/x" },
      { sub: "数学二", ch: "导数", name: "指数对数", expr: "(a^x)′=a^x·lna, (log_a x)′=1/(x·lna)", note: "a=e 时退化为 e^x、1/x" },
      { sub: "数学二", ch: "导数", name: "隐函数 / 参数方程", expr: "dy/dx = −F_x/F_y；dy/dx = y′(t)/x′(t)", note: "二阶导要再对 t 求一次再除以 x′(t)" },
      { sub: "数学二", ch: "泰勒", name: "e^x / sinx", expr: "e^x = 1+x+x²/2!+…；sinx = x−x³/3!+…", note: "佩亚诺余项 o(xⁿ)，求极限按最低阶配平" },
      { sub: "数学二", ch: "泰勒", name: "cosx / ln(1+x)", expr: "cosx = 1−x²/2!+…；ln(1+x) = x−x²/2+x³/3−…", note: "ln 展开收敛域 −1<x≤1" },
      { sub: "数学二", ch: "泰勒", name: "(1+x)^α", expr: "1+αx+α(α−1)x²/2!+…", note: "α 为任意实数，与等价无穷小衔接" },
      { sub: "数学二", ch: "积分", name: "三角积分", expr: "∫sec²x dx = tanx；∫secx·tanx dx = secx", note: "∫csc²x dx = −cotx" },
      { sub: "数学二", ch: "积分", name: "反三角型", expr: "∫dx/(a²+x²) = (1/a)arctan(x/a)", note: "∫dx/√(a²−x²) = arcsin(x/a)" },
      { sub: "数学二", ch: "积分", name: "有理分式", expr: "∫dx/(x²−a²) = (1/2a)·ln|(x−a)/(x+a)|", note: "先裂项再积分，别硬套公式" },
      { sub: "数学二", ch: "积分", name: "分部积分", expr: "∫u dv = uv − ∫v du", note: "口诀：反对幂指三，谁前谁做 u" },
      { sub: "数学二", ch: "应用", name: "旋转体体积", expr: "绕x：V=π∫y²dx；绕y：V=2π∫x|f(x)|dx", note: "绕 y 用柱壳法，注意半径是 x" },
      { sub: "数学二", ch: "应用", name: "弧长 / 曲率", expr: "s=∫√(1+y′²)dx；K=|y″|/(1+y′²)^(3/2)", note: "参数方程弧长 dx 换成 √(x′²+y′²)dt" },
      { sub: "数学二", ch: "应用", name: "二重积分（极坐标）", expr: "dxdy = r·dr·dθ", note: "先画区域定 θ 与 r 上下限，雅可比 r 别漏" },
      { sub: "政治", ch: "史纲·时间线", name: "1840", expr: "鸦片战争", note: "近代史起点，中国开始沦为半殖民地半封建" },
      { sub: "政治", ch: "史纲·时间线", name: "1919", expr: "五四运动", note: "新民主主义革命开端，无产阶级登上舞台" },
      { sub: "政治", ch: "史纲·时间线", name: "1921", expr: "中国共产党成立", note: "开天辟地大事变" },
      { sub: "政治", ch: "史纲·时间线", name: "1935", expr: "遵义会议", note: "确立毛泽东领导地位，党从幼稚走向成熟" },
      { sub: "政治", ch: "史纲·时间线", name: "1945", expr: "抗日战争胜利", note: "近代以来第一次完全胜利的民族解放战争" },
      { sub: "政治", ch: "史纲·时间线", name: "1949", expr: "新中国成立", note: "新民主主义革命胜利，进入过渡时期" },
      { sub: "政治", ch: "史纲·时间线", name: "1956", expr: "三大改造完成", note: "社会主义制度基本确立" },
      { sub: "政治", ch: "史纲·时间线", name: "1978", expr: "十一届三中全会", note: "改革开放起点，工作重心转向经济建设" },
      { sub: "政治", ch: "史纲·时间线", name: "2012 / 2017 / 2022", expr: "十八大 / 十九大 / 二十大", note: "新时代三步：进入、形成、新征程" }
    ];

    const v61f = { sub: "all", q: "", stars: [], rnd: null, rndOpen: false, open: {} };
    function v61LoadStars() {
      try { const raw = localStorage.getItem(V61_STAR_KEY); if (raw) v61f.stars = JSON.parse(raw) || []; } catch (e) { v61f.stars = []; }
      if (!Array.isArray(v61f.stars)) v61f.stars = [];
    }
    function v61SaveStars() { try { localStorage.setItem(V61_STAR_KEY, JSON.stringify(v61f.stars)); } catch (e) {} }
    function v61FormulaId(f, i) { return f.sub + "|" + f.ch + "|" + f.name + "|" + i; }
    function v61FGroupKey(f) { return f.sub + "|" + f.ch; }
    function v61FGroupOpen(key, hasQuery) { return hasQuery ? true : !!v61f.open[key]; }
    function v61RenderFormulas() {
      const list = document.getElementById("v61FList");
      const pills = document.getElementById("v61FPills");
      if (!list || !pills) return;
      const subs = ["all", "844", "数学二", "政治"];
      const subNames = { all: "全部", "844": "西大844", "数学二": "数学二", "政治": "政治" };
      pills.innerHTML = subs.map(s => {
        const on = v61f.sub === s;
        return '<button type="button" data-v61-fsub="' + s + '" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border" style="background:' + (on ? "#0891B2" : "#FFFFFF") + ";color:" + (on ? "#FFFFFF" : "#0E7490") + ';border-color:' + (on ? "#0891B2" : "#99F6E4") + '">' + subNames[s] + "</button>";
      }).join("");
      const q = (v61f.q || "").trim().toLowerCase();
      const items = V61_FORMULAS.map((f, i) => Object.assign({ _id: v61FormulaId(f, i) }, f));
      const shown = items.filter(f => {
        if (v61f.sub !== "all" && f.sub !== v61f.sub) return false;
        if (!q) return true;
        return (f.name + " " + f.expr + " " + f.note + " " + f.ch).toLowerCase().indexOf(q) !== -1;
      });
      const groups = [], groupMap = {};
      shown.forEach(f => {
        const key = v61FGroupKey(f);
        if (!groupMap[key]) { groupMap[key] = { key: key, sub: f.sub, ch: f.ch, items: [] }; groups.push(groupMap[key]); }
        groupMap[key].items.push(f);
      });
      groups.forEach(g => {
        g.items.sort((a, b) => (v61f.stars.indexOf(b._id) !== -1 ? 1 : 0) - (v61f.stars.indexOf(a._id) !== -1 ? 1 : 0));
      });
      const count = document.getElementById("v61FCount");
      if (count) count.textContent = q ? "筛选 " + shown.length + " / " + items.length + " 条 · " + groups.length + " 组" : "共 " + shown.length + " 条 · " + groups.length + " 组";
      const toggle = document.getElementById("v61FToggleAll");
      const hasQuery = !!q;
      const allOpen = groups.length > 0 && groups.every(g => v61FGroupOpen(g.key, hasQuery));
      if (toggle) {
        toggle.textContent = hasQuery ? "搜索结果全展开" : (allOpen ? "收起全部" : "展开全部");
        toggle.disabled = hasQuery;
        toggle.style.opacity = hasQuery ? ".55" : "1";
        toggle.style.cursor = hasQuery ? "not-allowed" : "pointer";
      }
      if (!shown.length) {
        list.innerHTML = '<div class="py-6 text-center text-xs" style="color:#94A3B8">没搜到，换个关键词（如 时移 / Sa / 泰勒 / 抽样）</div>';
        return;
      }
      list.innerHTML = groups.map(g => {
        const st = V61_SUB_STYLE[g.sub] || V61_SUB_STYLE["844"];
        const open = v61FGroupOpen(g.key, hasQuery);
        const cards = g.items.map(f => {
          const star = v61f.stars.indexOf(f._id) !== -1;
          return '<div class="rounded-xl border p-2.5 bg-white" style="border-color:' + st.bd + '">' +
            '<div class="flex items-start justify-between gap-2">' +
              '<div class="min-w-0 flex-1">' +
                '<div class="flex flex-wrap items-center gap-1.5">' +
                  '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold" style="background:' + st.bg + ";color:" + st.tx + '">' + escapeHtml(f.ch) + "</span>" +
                  '<span class="text-[11px] font-bold" style="color:' + st.tx + '">' + escapeHtml(f.name) + "</span>" +
                "</div>" +
                '<div class="mt-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50/90 border border-slate-200/70" style="color:#0F172A">' + (typeof window.formatMathHtml === "function" ? window.formatMathHtml(f.expr) : escapeHtml(f.expr)) + "</div>" +
                '<div class="mt-1 text-[11px] leading-relaxed" style="color:#64748B">' + escapeHtml(f.note) + "</div>" +
              "</div>" +
              '<button type="button" data-v61-fstar="' + escapeHtml(f._id) + '" class="shrink-0 px-1.5 py-0.5 rounded-lg text-xs" style="background:' + (star ? st.bg : "#F8FAFC") + ";color:" + (star ? st.tx : "#94A3B8") + '" aria-label="收藏">' + (star ? "★" : "☆") + "</button>" +
            "</div>" +
          "</div>";
        }).join("");
        return '<div class="rounded-xl border overflow-hidden" style="border-color:#CCFBF1;background:#FFFFFF">' +
          '<button type="button" data-v61-fgroup="' + escapeHtml(g.key) + '" class="w-full flex items-center gap-2 px-2.5 py-2 text-left" style="background:' + (open ? "#ECFEFF" : "#F8FAFC") + '">' +
            '<span class="w-4 text-center" style="color:#0891B2">' + (open ? "▾" : "▸") + "</span>" +
            '<span class="px-1.5 py-0.5 rounded text-[10px] font-bold" style="background:' + st.bg + ";color:" + st.tx + '">' + subNames[g.sub] + "</span>" +
            '<span class="text-[11px] font-bold" style="color:' + st.tx + '">' + escapeHtml(g.ch) + "</span>" +
            '<span class="ml-auto text-[10px] tabular-nums" style="color:#64748B">' + g.items.length + " 条</span>" +
          "</button>" +
          (open ? '<div class="space-y-2 p-2 pt-0">' + cards + "</div>" : "") +
        "</div>";
      }).join("");
      const rnd = document.getElementById("v61FRandomBox");
      if (rnd && v61f.rnd) {
        const f = v61f.rnd;
        const st = V61_SUB_STYLE[f.sub] || V61_SUB_STYLE["844"];
        rnd.classList.remove("hidden");
        rnd.innerHTML = '<div class="rounded-xl border p-3 space-y-2" style="background:' + st.bg + ";border-color:" + st.bd + '">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<span class="text-[11px] font-bold" style="color:' + st.tx + '">随机抽背 · ' + escapeHtml(f.ch) + "</span>" +
            '<button type="button" data-v61-fclose="1" class="text-[11px] px-1.5 py-0.5 rounded bg-white/80" style="color:' + st.tx + '">收起</button>' +
          "</div>" +
          '<div class="text-sm font-bold" style="color:' + st.tx + '">' + escapeHtml(f.name) + "</div>" +
          (v61f.rndOpen
            ? '<div class="font-mono text-[12px] bg-white rounded-lg px-2.5 py-2 break-words" style="color:#0F172A">' + escapeHtml(f.expr) + "</div>" +
              '<div class="text-[11px] bg-white/70 rounded-lg px-2.5 py-1.5" style="color:#475569">' + escapeHtml(f.note) + "</div>"
            : '<button type="button" data-v61-freveal="1" class="w-full py-2 rounded-lg bg-white text-[11px] font-semibold" style="color:' + st.tx + '">先想 10 秒，点我翻开答案</button>') +
        "</div>";
      } else if (rnd) {
        rnd.classList.add("hidden");
        rnd.innerHTML = "";
      }
    }

    // ---------- 4. 本周速览 ----------
    const v61w = { offset: 0 };
    function v61ParseHours(task, rec) {
      if (rec && rec.actualHours !== undefined && rec.actualHours !== "" && isFinite(Number(rec.actualHours))) return Math.max(0, Number(rec.actualHours));
      const s = String((task && task.duration) || "0");
      const m = s.match(/([0-9]+(?:\.[0-9]+)?)/);
      if (!m) return 0;
      const v = Number(m[1]);
      return /m/i.test(s) && !/h/i.test(s) ? v / 60 : v;
    }
    function v61WeekRange(offset) {
      const base = new Date(v61Today() + "T00:00:00");
      const dow = (base.getDay() + 6) % 7;
      const start = new Date(base);
      start.setDate(base.getDate() - dow + offset * 7);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return { start: v61ISO(start), end: v61ISO(end) };
    }
    function v61WeekStats(start, end) {
      const days = (typeof SCHEDULE_DATA !== "undefined" ? SCHEDULE_DATA : []).filter(d => d.date >= start && d.date <= end);
      const rows = days.map(d => {
        const ck = appState.checkins[d.date] || {};
        const tasks = (d.tasks || []).filter(t => t.id !== "review");
        let plan = tasks.length, done = 0, hrs = 0, examTotal = 0, examDone = 0;
        tasks.forEach(t => {
          const rec = ck[t.id] || {};
          const isDone = !!(rec && rec.done);
          if (isDone) done += 1;
          if (t.is_exam) { examTotal += 1; if (isDone) examDone += 1; }
          if (isDone || rec.actualHours) hrs += v61ParseHours(t, rec);
        });
        return { date: d.date, weekday: d.weekday, plan: plan, done: done, hrs: hrs, examTotal: examTotal, examDone: examDone };
      });
      const plan = rows.reduce((a, r) => a + r.plan, 0);
      const done = rows.reduce((a, r) => a + r.done, 0);
      const hrs = rows.reduce((a, r) => a + r.hrs, 0);
      const examTotal = rows.reduce((a, r) => a + r.examTotal, 0);
      const examDone = rows.reduce((a, r) => a + r.examDone, 0);
      const checkDays = rows.filter(r => r.done > 0).length;
      const mistakes = (appState.mistakes || []).filter(m => m.date && m.date >= start && m.date <= end).length;
      const rate = plan ? Math.round(done * 100 / plan) : 0;
      return { rows: rows, plan: plan, done: done, hrs: hrs, examTotal: examTotal, examDone: examDone, checkDays: checkDays, mistakes: mistakes, rate: rate };
    }
    function v61StreakBase() {
      let n = 0;
      const d = new Date(v61Today() + "T00:00:00");
      for (let i = 0; i < 500; i++) {
        const ck = appState.checkins[v61ISO(d)] || {};
        const any = Object.keys(ck).some(k => ck[k] && ck[k].done) || v65IsRestDay(v61ISO(d));
        if (!any) break;
        n += 1; d.setDate(d.getDate() - 1);
      }
      return n;
    }
    function v61WeekText(start, end, st) {
      return [
        "28考研周简报 " + start + " ~ " + end,
        "任务完成 " + st.done + "/" + st.plan + "（" + st.rate + "%）",
        "学习时长 " + st.hrs.toFixed(1) + " h · 打卡 " + st.checkDays + "/7 天",
        "标准卷 " + st.examDone + "/" + st.examTotal + " · 新增错题 " + st.mistakes + " 条",
        "连续打卡 " + v61StreakBase() + " 天"
      ].join("\n");
    }
    function v61RenderWeek() {
      const kpis = document.getElementById("v61WeekKpis");
      const bars = document.getElementById("v61WeekBars");
      const label = document.getElementById("v61WeekRange");
      if (!kpis || !bars) return;
      const r = v61WeekRange(v61w.offset);
      const st = v61WeekStats(r.start, r.end);
      if (label) label.textContent = r.start + " ~ " + r.end + (v61w.offset === 0 ? " · 本周" : (v61w.offset < 0 ? " · 上 " + (-v61w.offset) + " 周" : " · 下 " + v61w.offset + " 周"));
      const tile = (t, v, unit, bg, bd, tx) =>
        '<div class="rounded-xl p-2.5 border" style="background:' + bg + ";border-color:" + bd + '">' +
        '<div class="text-[10px] font-semibold" style="color:' + tx + '">' + t + "</div>" +
        '<div class="mt-0.5 text-base font-bold tabular-nums" style="color:#0F172A">' + v + '<span class="text-[10px] font-normal" style="color:#64748B"> ' + unit + "</span></div>" +
        "</div>";
      kpis.innerHTML =
        tile("完成率", st.rate + "%", st.done + "/" + st.plan, "#EFF6FF", "#BFDBFE", "#1E40AF") +
        tile("学习时长", st.hrs.toFixed(1), "h", "#F0FDFA", "#99F6E4", "#155E75") +
        tile("新增错题", st.mistakes, "条", "#FFFBEB", "#FDE68A", "#713F12") +
        tile("标准卷", st.examDone + "/" + st.examTotal, "套", "#FEF3C7", "#FCD34D", "#92400E") +
        tile("打卡", st.checkDays + "/7", "天", "#F1F5F9", "#E2E8F0", "#475569");
      if (!st.rows.length) {
        bars.innerHTML = '<div class="py-3 text-center text-[11px]" style="color:#94A3B8">这一周计划表里没有任务（可能超出 391 天排期）</div>';
        return;
      }
      bars.innerHTML = st.rows.map(row => {
        const pct = row.plan ? Math.round(row.done * 100 / row.plan) : 0;
        const isExam = row.examTotal > 0;
        return '<div class="flex items-center gap-2">' +
          '<span class="text-[10px] font-semibold tabular-nums w-12 shrink-0" style="color:#475569">' + escapeHtml(row.date.slice(5)) + "</span>" +
          '<span class="text-[10px] shrink-0" style="color:#94A3B8">' + escapeHtml(row.weekday || "") + "</span>" +
          '<div class="flex-1 h-2.5 rounded-full overflow-hidden" style="background:#E2E8F0">' +
            '<div class="h-full rounded-full" style="width:' + pct + '%;background:' + (isExam ? "#0891B2" : "#2563EB") + '"></div>' +
          "</div>" +
          '<span class="text-[10px] tabular-nums shrink-0" style="color:#475569">' + row.done + "/" + row.plan + (row.hrs ? " · " + row.hrs.toFixed(1) + "h" : "") + "</span>" +
          (isExam ? '<span class="text-[9px] px-1 rounded shrink-0" style="background:#E0F2FE;color:#0369A1">卷' + row.examDone + "/" + row.examTotal + "</span>" : "") +
        "</div>";
      }).join("");
    }

    // ---------- 绑定 ----------
    function bindV61Events() {
      v61LoadStars();
      const ov = document.getElementById("v61qOverlay");
      if (ov) ov.addEventListener("click", e => {
        const act = e.target.closest("[data-v61q-act]");
        if (act) {
          const a = act.dataset.v61qAct;
          if (a === "reveal") { const box = document.getElementById("v61qAnswer"); if (box) box.classList.remove("hidden"); }
          else if (a === "ok") v61QuizAnswer(true);
          else if (a === "no") v61QuizAnswer(false);
          else if (a === "again") v61QuizOpen();
          else if (a === "close") v61QuizClose();
          return;
        }
        if (e.target === ov) v61QuizClose();
      });
      const qc = document.getElementById("btnV61qClose");
      if (qc) qc.addEventListener("click", v61QuizClose);

      const nodeEdit = document.getElementById("btnV61NodeEdit");
      if (nodeEdit) nodeEdit.addEventListener("click", () => {
        const box = document.getElementById("v61NodeEdit");
        if (!box) return;
        const open = box.classList.contains("hidden");
        box.classList.toggle("hidden", !open);
        nodeEdit.textContent = open ? "收起" : "✎ 改日期";
      });
      document.addEventListener("change", e => {
        const inp = e.target.closest("[data-v61-node]");
        if (!inp) return;
        const list = v61LoadNodes();
        const id = inp.dataset.v61Node;
        const item = list.find(x => x.id === id);
        if (!item) return;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(inp.value)) return;
        item.date = inp.value;
        v61SaveNodes(list);
        v61RenderNodes();
        showToast("节点「" + item.name + "」已改为 " + inp.value);
      });

      const fs = document.getElementById("v61FSearch");
      if (fs) fs.addEventListener("input", () => { v61f.q = fs.value; v61RenderFormulas(); });
      const fBox = document.getElementById("v61FPills");
      if (fBox) fBox.addEventListener("click", e => {
        const b = e.target.closest("[data-v61-fsub]");
        if (!b) return;
        v61f.sub = b.dataset.v61Fsub;
        v61RenderFormulas();
      });
      const fToggle = document.getElementById("v61FToggleAll");
      if (fToggle) fToggle.addEventListener("click", () => {
        if (v61f.q) return;
        const keys = [];
        V61_FORMULAS.forEach(f => {
          if (v61f.sub !== "all" && f.sub !== v61f.sub) return;
          const k = v61FGroupKey(f);
          if (keys.indexOf(k) === -1) keys.push(k);
        });
        const allOpen = keys.length && keys.every(k => !!v61f.open[k]);
        keys.forEach(k => { v61f.open[k] = !allOpen; });
        v61RenderFormulas();
      });
      const fList = document.getElementById("v61FList");
      if (fList) fList.addEventListener("click", e => {
        const g = e.target.closest("[data-v61-fgroup]");
        if (g) {
          if (v61f.q) return;
          const key = g.getAttribute("data-v61-fgroup");
          v61f.open[key] = !v61f.open[key];
          v61RenderFormulas();
          return;
        }
        const b = e.target.closest("[data-v61-fstar]");
        if (!b) return;
        const id = b.dataset.v61Fstar;
        const i = v61f.stars.indexOf(id);
        if (i !== -1) v61f.stars.splice(i, 1); else v61f.stars.push(id);
        v61SaveStars();
        v61RenderFormulas();
      });
      const rndBtn = document.getElementById("btnV61FRandom");
      if (rndBtn) rndBtn.addEventListener("click", () => {
        const pool = V61_FORMULAS.filter(f => v61f.sub === "all" || f.sub === v61f.sub);
        if (!pool.length) return;
        v61f.rnd = pool[Math.floor(Math.random() * pool.length)];
        v61f.rndOpen = false;
        v61RenderFormulas();
      });
      const rndBox = document.getElementById("v61FRandomBox");
      if (rndBox) rndBox.addEventListener("click", e => {
        if (e.target.closest("[data-v61-freveal]")) { v61f.rndOpen = true; v61RenderFormulas(); }
        else if (e.target.closest("[data-v61-fclose]")) { v61f.rnd = null; v61f.rndOpen = false; v61RenderFormulas(); }
      });

      const wp = document.getElementById("btnV61WeekPrev");
      if (wp) wp.addEventListener("click", () => { v61w.offset -= 1; v61RenderWeek(); });
      const wn = document.getElementById("btnV61WeekNext");
      if (wn) wn.addEventListener("click", () => { v61w.offset += 1; v61RenderWeek(); });
      const wc = document.getElementById("btnV61WeekCopy");
      if (wc) wc.addEventListener("click", () => {
        const r = v61WeekRange(v61w.offset);
        const st = v61WeekStats(r.start, r.end);
        const txt = v61WeekText(r.start, r.end, st);
        const done = () => showToast("本周简报已复制，可直接粘给 AI 或发群里");
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => window.prompt("复制失败，手动复制：", txt));
        else window.prompt("手动复制：", txt);
      });

      document.addEventListener("click", e => {
        const open = e.target.closest("[data-v61-quiz-open]");
        if (open) v61QuizOpen();
      });
    }

