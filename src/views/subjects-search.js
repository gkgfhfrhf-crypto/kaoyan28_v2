/* 28考研打卡 · v208 等价重构模块: src/views/subjects-search.js (原 index.html L7125-L8520) */
    // ==================== NAVIGATION & TAB SWITCHING ====================

    // ==================== SUBJECT HUB (科目分区) ====================
    const SUBJECT_HUB_META = {
      math: {
        id: "math", name: "考研数学（数二）", short: "考研数学", icon: "📐", iconName: "calculator",
        mistakeKey: "考研数学", kbSubject: "考研数学",
        maxScore: 150, passPct: 85, passScore: 127.5, examWindow: "初试 08:30–11:30（180分钟）",
        badgeCls: "bg-blue-50 text-[#1D4ED8] border-blue-200",
        softBg: "bg-blue-50 text-[#2563EB]",
        activeCardCls: "border-[#2563EB] bg-blue-50/60 ring-2 ring-[#2563EB]/20", accent: "#2563EB",
        barCls: "bg-[#2563EB]",
        pillActive: "text-white shadow-sm", pillColor: "#1D4ED8",
        sheetDesc: "选择题 10×5分 + 填空题 6×5分 + 解答题 6题70分（满分150分）"
      },
      signal: {
        id: "signal", name: "西大844信号与系统", short: "西大844信号", icon: "📡", iconName: "radio",
        mistakeKey: "西大844信号", kbSubject: "西大844信号",
        maxScore: 150, passPct: 85, passScore: 127.5, examWindow: "初试 14:00–17:00（180分钟）",
        badgeCls: "bg-cyan-50 text-[#0891B2] border-cyan-200",
        softBg: "bg-cyan-50 text-[#0891B2]",
        activeCardCls: "border-[#0891B2] bg-cyan-50/60 ring-2 ring-[#0891B2]/20", accent: "#0891B2",
        barCls: "bg-[#0891B2]",
        pillActive: "text-white shadow-sm", pillColor: "#0891B2",
        sheetDesc: "客观题 10×5分 + 综合解答大题 6题100分（满分150分）"
      },
      english: {
        id: "english", name: "考研英语", short: "考研英语", icon: "📖", iconName: "book-open",
        mistakeKey: "英语", kbSubject: "考研英语",
        maxScore: 100, passPct: 75, passScore: 75, examWindow: "初试 14:00–17:00（180分钟）",
        badgeCls: "bg-amber-50 text-[#B45309] border-amber-200",
        softBg: "bg-amber-50 text-[#B45309]",
        activeCardCls: "border-[#D97706] bg-amber-50/60 ring-2 ring-[#D97706]/20", accent: "#D97706",
        barCls: "bg-[#D97706]",
        pillActive: "text-white shadow-sm", pillColor: "#B45309",
        sheetDesc: "完形10分 + 阅读4篇40分 + 新题型10分 + 翻译15分 + 大小作文25分（满分100分）"
      },
      politics: {
        id: "politics", name: "考研政治", short: "考研政治", icon: "🏛️", iconName: "landmark",
        mistakeKey: "考研政治", kbSubject: "考研政治",
        maxScore: 100, passPct: 75, passScore: 75, examWindow: "初试 08:30–11:30（180分钟）",
        badgeCls: "bg-sky-50 text-[#0369A1] border-sky-200",
        softBg: "bg-sky-50 text-[#0369A1]",
        activeCardCls: "border-[#0891B2] bg-sky-50/60 ring-2 ring-[#0891B2]/20", accent: "#0369A1",
        barCls: "bg-[#0891B2]",
        pillActive: "text-white shadow-sm", pillColor: "#0369A1",
        sheetDesc: "单选 16×1分 + 多选 17×2分 + 材料分析 5×10分（满分100分）"
      }
    };
    const SUBJECT_HUB_ORDER = ["english", "math", "signal", "politics"];
    let activeSubjectHub = "math";
    let activeSubjectSection = "all";
    let subPlanPhaseFilter = "all";
    let subPlanStatusFilter = "all";
    let subPlanSearchQuery = "";
    let subPlanExpanded = false;
    let subPapersSearchQuery = "";
    let subPapersExpanded = false;
    let subPlanCollapsed = false;
    let subPapersCollapsed = false;
    const FL_KEY = "kaoyan28_fl_v1";
    const FL = (() => { let o = {}; try { o = JSON.parse(localStorage.getItem(FL_KEY) || "{}") || {}; } catch (e) {}
      o.plan = o.plan || { block: false, def: false, open: {} }; o.papers = o.papers || { block: false, def: false, open: {} }; return o; })();
    function flSave() { try { localStorage.setItem(FL_KEY, JSON.stringify(FL)); } catch (e) {} }
    function flOpen(sec, key) { const m = FL[sec].open; return key in m ? m[key] : FL[sec].def; }
    function flBar(sec, label, countId, count) {
      const st = FL[sec];
      const bt = 'px-2.5 py-1 rounded-lg border bg-white/80 hover:bg-white text-[11px] font-semibold pn-t';
      return `<div class="flex flex-wrap items-center gap-1.5">
        <button type="button" data-fl-act="block" data-fl-sec="${sec}" class="${bt}">${st.block ? "▸ 展开" + label : "▾ 折叠" + label}</button>
        <button type="button" data-fl-act="open-all" data-fl-sec="${sec}" class="${bt}">全部展开</button>
        <button type="button" data-fl-act="close-all" data-fl-sec="${sec}" class="${bt}">全部折叠</button>
        <span id="${countId}" class="text-[11px] text-slate-500 tabular-nums ml-1">共 ${count} 条</span>
      </div>`;
    }
    let examListCollapsed = false;
    let subMistakeTagFilter = "all";
    let subKbSearchQuery = "";

    function isSubjectTaskDone(dateStr, task) {
      const dayChecks = appState.checkins[dateStr] || {};
      const rec = dayChecks[task.id];
      return Boolean(rec && rec.done);
    }

    function getSubjectScheduleRows(subId) {
      const rows = [];
      SCHEDULE_DATA.forEach(d => {
        const task = (d.tasks || []).find(t => t.id === subId);
        if (task) {
          rows.push({
            day: d.day,
            date: d.date,
            weekday: d.weekday,
            phase: d.phase,
            week: d.week,
            notes: d.notes || "",
            task,
            done: isSubjectTaskDone(d.date, task)
          });
        }
      });
      return rows;
    }

    function getSubjectExamEntries(subId) {
      const entries = [];
      Object.keys(appState.exams || {}).sort((a, b) => b.localeCompare(a)).forEach(d => {
        const rec = appState.exams[d] && appState.exams[d][subId];
        if (rec) {
          const dayRec = SCHEDULE_MAP[d];
          const task = dayRec ? (dayRec.tasks || []).find(t => t.id === subId) : null;
          entries.push({
            date: d,
            sub: subId,
            title: rec.customTitle || (task ? task.title : `${SUBJECT_HUB_META[subId].short} 模考/真题`),
            score: rec.score,
            corrected: !!rec.corrected,
            note: rec.note || "",
            sheet: rec.sheet || null,
            aiAnswerText: rec.aiAnswerText || ""
          });
        }
      });
      return entries;
    }

    function getSubjectScheduledExams(subId) {
      const items = [];
      SCHEDULE_DATA.forEach(d => {
        const task = (d.tasks || []).find(t => t.id === subId && t.is_exam);
        if (task) {
          const savedRec = appState.exams[d.date] && appState.exams[d.date][subId];
          items.push({
            seq: items.length + 1,
            day: d.day,
            date: d.date,
            weekday: d.weekday,
            phase: d.phase,
            title: (savedRec && savedRec.customTitle) || task.title,
            timeRange: task.time_range,
            score: savedRec && savedRec.score !== undefined && savedRec.score !== "" ? savedRec.score : null,
            corrected: Boolean(savedRec && savedRec.corrected),
            hasSaved: Boolean(savedRec)
          });
        }
      });
      return items;
    }

    function applySubjectPageTheme(subId, mode = "subject") {
      document.body.removeAttribute("data-subject-theme");
      document.body.removeAttribute("data-paperlib-theme");
      if (subId && ["math", "signal", "english", "politics"].includes(subId)) {
        document.body.setAttribute(mode === "paperlib" ? "data-paperlib-theme" : "data-subject-theme", subId);
      }
    }

    function renderSubjectNavBadges() {
      SUBJECT_HUB_ORDER.forEach(subId => {
        const rows = getSubjectScheduleRows(subId);
        const doneCnt = rows.filter(r => r.done).length;
        const pct = rows.length ? Math.round((doneCnt / rows.length) * 100) : 0;
        const badge = document.getElementById(`navSubBadge_${subId}`);
        if (badge) badge.textContent = pct + "%";
      });
    }

    function renderSubjectsView() {
      renderSubjectNavBadges();
      if (appState.activeTab === "subjects") applySubjectPageTheme(activeSubjectHub);
      const cardsEl = document.getElementById("subHubCards");
      if (!cardsEl) return;

      // 1. Render Four-Subject List
      cardsEl.innerHTML = SUBJECT_HUB_ORDER.map(subId => {
        const meta = SUBJECT_HUB_META[subId];
        const rows = getSubjectScheduleRows(subId);
        const doneCnt = rows.filter(r => r.done).length;
        const pct = rows.length ? Math.round((doneCnt / rows.length) * 100) : 0;
        const mCnt = (appState.mistakes || []).filter(m => m.subject === meta.mistakeKey).length;
        const eCnt = getSubjectExamEntries(subId).length;
        const schedExamCnt = getSubjectScheduledExams(subId).length;
        const isActive = subId === activeSubjectHub;
        const next = rows.find(r => !r.done);
        return `
          <button type="button" data-select-sub="${subId}"
            class="w-full text-left rounded-xl border px-3 py-2.5 transition ${isActive ? "" : "border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300"}"
            ${isActive ? `style="border-color:${meta.accent};background:${meta.accent}0F;box-shadow:0 0 0 2px ${meta.accent}26"` : ""}>
            <div class="flex items-start gap-3">
              <span class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.softBg}" style="color:${meta.accent};background:${meta.accent}12"><i data-lucide="${meta.iconName}" class="w-4 h-4"></i></span>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-slate-800">${meta.short}</span>
                  ${isActive ? '<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-white/80 border border-slate-200 text-slate-500">当前</span>' : ""}
                  <span class="ml-auto shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full border tabular-nums" style="color:${meta.accent};background:${meta.accent}12;border-color:${meta.accent}40">${pct}%</span>
                </div>
                <div class="mt-1 h-1 w-full bg-slate-200/80 rounded-full overflow-hidden">
                  <div class="h-full rounded-full ${meta.barCls}" style="width:${pct}%"></div>
                </div>
                <div class="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 tabular-nums">
                  <span>任务日 ${doneCnt}/${rows.length}</span>
                  <span>错题 ${mCnt}</span>
                  <span>试卷 ${eCnt}${schedExamCnt ? ` / 排期 ${schedExamCnt}` : ""}</span>
                </div>
                <div class="mt-1 flex items-center gap-1.5 text-[10px] min-w-0">
                  <span class="shrink-0 text-slate-400">${next ? "下一项 " + next.date.slice(5).replace("-", "/") : "全周期已完成"}</span>
                  <span class="truncate text-slate-600">${next ? escapeHtml(next.task.title) : ""}</span>
                </div>
              </div>
            </div>
          </button>
        `;
      }).join("");

      // 2. Render Active Subject Header & Section Tabs
      const meta = SUBJECT_HUB_META[activeSubjectHub];
      const rows = getSubjectScheduleRows(activeSubjectHub);
      const doneCnt = rows.filter(r => r.done).length;
      const mList = (appState.mistakes || []).filter(m => m.subject === meta.mistakeKey);
      const eList = getSubjectExamEntries(activeSubjectHub);
      const schedExams = getSubjectScheduledExams(activeSubjectHub);
      const kbList = FORMULA_KB.filter(k => k.subject === meta.kbSubject);

      document.getElementById("subActiveHeader").innerHTML = `
        <div class="flex items-center gap-2.5">
          <span class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.softBg}" style="color:${meta.accent};background:${meta.accent}12"><i data-lucide="${meta.iconName}" class="w-5 h-5"></i></span>
          <div>
            <h3 class="text-base font-bold text-[#78350F]">${meta.name}</h3>
            <p class="text-[11px] text-slate-500">${meta.examWindow} · 满分 ${meta.maxScore} 分 · 目标达标 ≥ ${meta.passScore} 分（${meta.passPct}%）</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 tabular-nums">任务日 ${doneCnt}/${rows.length} 天</span>
          <span class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 tabular-nums">错题 ${mList.length}</span>
          <span class="px-2.5 py-1 rounded-lg bg-blue-50 text-[#1D4ED8] tabular-nums">试卷 ${eList.length}${schedExams.length ? ` / 排期${schedExams.length}` : ""}</span>
        </div>
      `;

      document.querySelectorAll(".subsec-btn").forEach(btn => {
        if (btn.dataset.subsec === activeSubjectSection) {
          btn.className = `subsec-btn px-3 py-1.5 rounded-xl text-xs font-semibold transition ${meta.pillActive}`;
          btn.style.backgroundColor = meta.pillColor;
          btn.style.color = "#fff";
          btn.dataset.on = "1";
        } else {
          btn.className = "subsec-btn px-3 py-1.5 rounded-xl text-xs font-semibold transition bg-slate-100 text-slate-600 hover:bg-slate-200";
          btn.style.backgroundColor = "";
          btn.style.color = "";
          btn.dataset.on = "0";
        }
      });

      // 3. Render Active Section Body (all blocks stacked as distinct sections OR single focused block)
      const hmCard = document.getElementById("v70HeatmapCard");
      if (hmCard) hmCard.classList.toggle("hidden", activeSubjectSection !== "all");
      const engPanel = document.getElementById("v79EnglishPanel");
      if (engPanel && activeSubjectSection !== "all") engPanel.classList.add("hidden");
      if (activeSubjectSection === "time") activeSubjectSection = "plan";
      else if (activeSubjectSection === "sheets") activeSubjectSection = "papers";
      else if (activeSubjectSection === "reviews" || activeSubjectSection === "repo") activeSubjectSection = "mistakes";
      const body = document.getElementById("subSectionBody");
      if (activeSubjectSection === "all") {
        body.innerHTML = `<div class="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>上方为本科<b>知识点掌握热力图</b>；点上方标签可直达对应专项，或快捷进入外部总库：</span>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" data-v108-jump="paperlib:${meta.id}" class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold hover:bg-amber-100">📂 打开本科题目与试卷库</button>
            <button type="button" data-v108-jump="review:${meta.mistakeKey}" class="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-700 font-semibold hover:bg-sky-100">✅ 打开错题复盘总库</button>
            <button type="button" data-v108-jump="exam:${meta.id}" class="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 font-semibold hover:bg-slate-200">⏱ 3小时标准考卷</button>
          </div>
        </div>`;
      } else if (activeSubjectSection === "plan") {
        body.innerHTML = `<div class="space-y-4">${buildSubTimeHtml(meta, rows, false)}${buildSubPlanHtml(meta, rows, false)}</div>`;
      } else if (activeSubjectSection === "matrix") {
        body.innerHTML = buildSubMatrixHtml(meta, false);
      } else if (activeSubjectSection === "papers") {
        body.innerHTML = `<div class="space-y-4">
          <div class="flex justify-end"><button type="button" data-v108-jump="exam:${meta.id}" class="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold hover:bg-amber-100">⏱ 前往 3 小时标准考卷计时舱 →</button></div>
          ${buildSubPapersHtml(meta, eList, schedExams, false)}
          ${buildSubSheetsHtml(meta, eList, schedExams, false)}
        </div>`;
      } else if (activeSubjectSection === "mistakes") {
        body.innerHTML = `<div class="space-y-4">
          <div class="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="font-semibold text-amber-900">📂 题目与试卷库已统一归口，点右侧直接切到本科文件库：</span>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" data-v108-jump="paperlib:${meta.id}" class="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-semibold hover:opacity-90">📂 打开本科试卷库 →</button>
              <button type="button" data-v108-jump="review:${meta.mistakeKey}" class="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-50">✅ 去错题总库 →</button>
            </div>
          </div>
          <details class="v17-card bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-sm">
            <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none">
              <span class="text-sm font-bold text-[#78350F]">📕 ${meta.short || meta.name} · 错题本（共 ${mList.length} 条）</span>
              <span class="text-[11px] text-slate-400">展开/收起 ▾</span>
            </summary>
            <div class="mt-3">${buildSubMistakesHtml(meta, mList, false)}</div>
          </details>
          <details class="v17-card bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 shadow-sm">
            <summary class="flex items-center justify-between gap-2 cursor-pointer select-none list-none">
              <span class="text-sm font-bold text-[#0369A1]">📓 ${meta.short || meta.name} · 三栏复盘自动归档</span>
              <span class="text-[11px] text-slate-400">展开/收起 ▾</span>
            </summary>
            <div class="mt-3">${buildSubReviewsHtml(meta, false)}</div>
          </details>
        </div>`;
      } else if (activeSubjectSection === "kb") {
        body.innerHTML = buildSubKbHtml(meta, kbList, false);
      }

      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    const SUB_PN = { time:"sky", plan:"mint", mistakes:"sakura", papers:"amber", sheets:"violet", matrix:"lime", reviews:"indigo", repo:"coral", kb:"teal" };
    function wrapSubBlock(num, title, secKey, meta, innerHtml) {
      return `
        <div class="pn pn-${SUB_PN[secKey] || "steel"} rounded-2xl border p-3 sm:p-4 space-y-3 shadow-xs">
          <div class="flex items-center justify-between gap-2 pb-1 border-b border-slate-200/70">
            <div class="flex items-center gap-2">
              <span class="w-5 h-5 rounded-md ${meta.barCls} text-white text-[11px] font-bold flex items-center justify-center tabular-nums">${num}</span>
              <h4 class="text-sm font-bold text-[#78350F]">${meta.short} · ${title}</h4>
            </div>
            <button type="button" data-subsec="${secKey}" class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-[#78350F] transition">
              单独展开 →
            </button>
          </div>
          <div class="space-y-3">${innerHtml}</div>
        </div>
      `;
    }

    function buildSubTimeHtml(meta, rows, compact = false) {
      const phaseOrder = [];
      const phaseMap = {};
      rows.forEach(r => {
        if (!phaseMap[r.phase]) {
          phaseOrder.push(r.phase);
          phaseMap[r.phase] = { phase: r.phase, start: r.date, end: r.date, count: 0, done: 0, totalHrs: 0, slotFreq: {} };
        }
        const p = phaseMap[r.phase];
        p.end = r.date;
        p.count++;
        if (r.done) p.done++;
        p.totalHrs += parseHoursValue(r.task.duration);
        const tr = r.task.time_range || "弹性安排";
        p.slotFreq[tr] = (p.slotFreq[tr] || 0) + 1;
      });

      const phaseCards = phaseOrder.map(pName => {
        const p = phaseMap[pName];
        const topSlot = Object.entries(p.slotFreq).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";
        const avgH = p.count ? (p.totalHrs / p.count).toFixed(1) : "0.0";
        const pct = p.count ? Math.round((p.done / p.count) * 100) : 0;
        return `
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-bold text-[#78350F]">${escapeHtml(p.phase)}</span>
              <span class="text-[11px] text-slate-500 tabular-nums">${p.start} ~ ${p.end}（${p.count}天）</span>
            </div>
            <div class="flex flex-wrap items-center gap-2 text-[11px]">
              <span class="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700">⏰ 常用时段：${escapeHtml(topSlot)}</span>
              <span class="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 tabular-nums">日均 ${avgH}h · 累计 ${Math.round(p.totalHrs)}h</span>
              <span class="ml-auto font-bold text-[#78350F] tabular-nums">${p.done}/${p.count}（${pct}%）</span>
            </div>
            <div class="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div class="h-full rounded-full ${meta.barCls}" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      }).join("");

      const foundIdx = rows.findIndex(r => r.date >= appState.selectedDate);
      const startIdx = foundIdx >= 0 ? foundIdx : Math.max(0, rows.length - 5);
      const upcoming = rows.slice(startIdx, startIdx + (compact ? 4 : 7));
      const upcomingHtml = upcoming.length ? upcoming.map(r => `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 border-b border-slate-100 last:border-0">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5 text-xs">
              <span class="font-bold text-[#78350F] tabular-nums">Day ${r.day} · ${r.date}（${r.weekday}）</span>
              <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold ${meta.badgeCls}">${escapeHtml(r.task.time_range)}</span>
              <span class="text-[11px] text-slate-500">${escapeHtml(r.task.duration)}</span>
              ${r.done ? '<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">✓ 已打卡</span>' : ''}
            </div>
            <p class="text-xs text-slate-700 mt-1 truncate">${escapeHtml(r.task.title)}${r.task.detail ? ' — ' + escapeHtml(r.task.detail) : ''}</p>
          </div>
          <button type="button" data-sub-jump="${r.date}" class="shrink-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#78350F]">去打卡 →</button>
        </div>
      `).join("") : '<p class="text-xs text-slate-400 py-4 text-center">该科在后续日期暂无排程</p>';

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
          <h4 class="text-sm font-bold text-[#78350F]">各备考阶段时间段与时长分配</h4>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">${phaseCards}</div>
        </div>
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-2">
          <div class="flex items-center justify-between">
            <h4 class="text-sm font-bold text-[#78350F]">近期 ${compact ? 4 : 7} 天本科精确时间表（自 ${appState.selectedDate} 起）</h4>
            <span class="text-[11px] text-slate-400">点击右侧直接跳转当天打卡</span>
          </div>
          <div>${upcomingHtml}</div>
        </div>
      `;
    }

    function buildSubPlanHtml(meta, rows, compact = false) {
      const phases = [...new Set(rows.map(r => r.phase))];
      if (subPlanPhaseFilter !== "all" && !phases.includes(subPlanPhaseFilter)) subPlanPhaseFilter = "all";

      const q = subPlanSearchQuery.trim().toLowerCase();
      const filtered = rows.filter(r => {
        if (subPlanPhaseFilter !== "all" && r.phase !== subPlanPhaseFilter) return false;
        if (subPlanStatusFilter === "done" && !r.done) return false;
        if (subPlanStatusFilter === "todo" && r.done) return false;
        if (subPlanStatusFilter === "exam" && !r.task.is_exam) return false;
        if (q) {
          const txt = `${r.date} day${r.day} ${r.phase} ${r.task.title} ${r.task.detail || ""} ${r.task.time_range}`.toLowerCase();
          if (!txt.includes(q)) return false;
        }
        return true;
      });

      const listHtml = filtered.length ? filtered.map(r => `
        <details class="fl-item rounded-xl border ${r.done ? "border-amber-200/80 bg-amber-50/30" : "border-slate-200/80 bg-white"}" data-fl-sec="plan" data-fl-key="${r.date}" data-fl-text="${escapeHtml(`${r.date} day${r.day} ${r.weekday} ${r.phase} ${r.task.title} ${r.task.detail || ""} ${r.task.time_range}`.toLowerCase())}" ${flOpen("plan", r.date) ? "open" : ""}>
          <summary class="fl-sum px-3 py-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span class="fl-chev text-slate-400">▸</span>
            <span class="font-bold tabular-nums">Day ${r.day}</span>
            <span class="text-slate-500 tabular-nums">${r.date} ${r.weekday}</span>
            <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${escapeHtml(r.phase)}</span>
            ${r.task.is_exam ? '<span class="px-1.5 py-0.5 rounded bg-red-50 text-[#B91C1C] font-bold">考卷日</span>' : ''}
            ${r.done ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-bold">✓ 已完成</span>' : '<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-400">未打卡</span>'}
            <span class="fl-ttl text-xs font-semibold text-slate-800">${escapeHtml(r.task.title)}</span>
          </summary>
          <div class="px-3 pb-2.5 pt-0.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="min-w-0 space-y-1">
              <span class="inline-block px-1.5 py-0.5 rounded border ${meta.badgeCls} font-medium text-[11px]">${escapeHtml(r.task.time_range)}</span>
              <p class="text-xs font-semibold text-slate-800">${escapeHtml(r.task.title)}</p>
              ${r.task.detail ? `<p class="text-[11px] text-slate-500">${escapeHtml(r.task.detail)}</p>` : '<p class="text-[11px] text-slate-400">（无更多说明）</p>'}
            </div>
            <button type="button" data-sub-jump="${r.date}" class="shrink-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-[#78350F]">跳转当天 →</button>
          </div>
        </details>
      `).join("") : '<p class="text-xs text-slate-400 py-8 text-center">没有符合条件的计划条目</p>';

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3" data-fl-wrap="plan">
          <div class="flex flex-wrap items-center gap-2">
            <h4 class="text-sm font-bold mr-1">📅 ${meta.short}学习计划</h4>
            <select id="subPlanPhaseSel" class="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
              <option value="all">全部阶段（${rows.length}天）</option>
              ${phases.map(p => `<option value="${escapeHtml(p)}" ${subPlanPhaseFilter === p ? "selected" : ""}>${escapeHtml(p)}</option>`).join("")}
            </select>
            <select id="subPlanStatusSel" class="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">
              <option value="all" ${subPlanStatusFilter === "all" ? "selected" : ""}>全部状态</option>
              <option value="todo" ${subPlanStatusFilter === "todo" ? "selected" : ""}>未完成</option>
              <option value="done" ${subPlanStatusFilter === "done" ? "selected" : ""}>已完成</option>
              <option value="exam" ${subPlanStatusFilter === "exam" ? "selected" : ""}>仅考卷日</option>
            </select>
            <input id="subPlanSearchInput" type="search" value="${escapeHtml(subPlanSearchQuery)}" placeholder="搜索章节、题集、日期、阶段…" class="flex-1 min-w-[160px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none" />
          </div>
          ${flBar("plan", "计划列表", "subPlanCount", filtered.length)}
          <div data-fl-body="plan" class="fl-scroll space-y-2 ${compact ? "fl-compact" : ""}" ${FL.plan.block ? "hidden" : ""}>${listHtml}</div>
        </div>
      `;
    }

    function buildSubMistakesHtml(meta, mList, compact = false) {
      const cntX = mList.filter(m => m.tag === "×").length;
      const cntTri = mList.filter(m => m.tag === "△").length;
      const cntStar = mList.filter(m => m.tag === "⭐").length;
      const cntOk = mList.filter(m => m.tag === "√").length;
      const filtered = subMistakeTagFilter === "all" ? mList : mList.filter(m => m.tag === subMistakeTagFilter);

      const listHtml = filtered.length ? filtered.map(m => {
        const titleTxt = m.title || m.source || "未标注题源";
        const noteTxt = m.note || m.reason || "";
        return `
        <div class="py-2.5 px-3 rounded-xl border border-slate-200/80 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="min-w-0 space-y-0.5">
            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span class="px-2 py-0.5 rounded-md font-bold ${m.tag === "√" ? "bg-amber-50 text-amber-700" : m.tag === "×" ? "bg-red-50 text-[#B91C1C]" : m.tag === "⭐" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-[#1D4ED8]"}">${escapeHtml(m.tag)}</span>
              <span class="font-bold text-slate-800">${escapeHtml(titleTxt)}</span>
              <span class="text-slate-400 tabular-nums">${escapeHtml(m.date || "")}</span>
            </div>
            ${noteTxt ? `<p class="text-xs text-slate-600">${escapeHtml(noteTxt)}</p>` : ''}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-sub-cycle-m="${m.id}" class="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700">切换状态</button>
            <button type="button" data-sub-del-m="${m.id}" class="px-2 py-1 rounded-lg border border-red-200 bg-red-50/50 hover:bg-red-50 text-[11px] font-semibold text-[#B91C1C]">删除</button>
          </div>
        </div>
      `;
      }).join("") : '<p class="text-xs text-slate-400 py-5 text-center">本科目暂无匹配错题，可在上方直接录入（与全局错题库实时同步）</p>';

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <button type="button" data-sub-mtag="all" class="px-2.5 py-1 rounded-lg ${subMistakeTagFilter === "all" ? "bg-[#78350F] text-white" : "bg-slate-100 text-slate-600"}">全部 ${mList.length}</button>
              <button type="button" data-sub-mtag="×" class="px-2.5 py-1 rounded-lg ${subMistakeTagFilter === "×" ? "bg-[#B91C1C] text-white" : "bg-red-50 text-[#B91C1C]"}">× 错题 ${cntX}</button>
              <button type="button" data-sub-mtag="△" class="px-2.5 py-1 rounded-lg ${subMistakeTagFilter === "△" ? "bg-[#1D4ED8] text-white" : "bg-blue-50 text-[#1D4ED8]"}">△ 模糊 ${cntTri}</button>
              <button type="button" data-sub-mtag="⭐" class="px-2.5 py-1 rounded-lg ${subMistakeTagFilter === "⭐" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-700"}">⭐ 重点 ${cntStar}</button>
              <button type="button" data-sub-mtag="√" class="px-2.5 py-1 rounded-lg ${subMistakeTagFilter === "√" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-700"}">√ 已会 ${cntOk}</button>
            </div>
            <button type="button" id="subRandomQuizBtn" class="px-3 py-1.5 rounded-xl bg-[#78350F] hover:bg-[#451A03] text-white text-xs font-semibold">🎲 随机盲测本科错题</button>
          </div>
          <div id="subQuizResultBox" class="hidden rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900"></div>
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input id="subMDate" type="date" value="${appState.selectedDate}" class="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
            <select id="subMTag" class="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold">
              <option value="×">× 不会/错</option>
              <option value="△">△ 思路模糊</option>
              <option value="⭐">⭐ 高频经典</option>
              <option value="√">√ 已掌握</option>
            </select>
            <input id="subMSource" type="text" placeholder="题源（如：严选题Ch.3 第5题 / 2022真题T18）" class="sm:col-span-7 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
            <input id="subMReason" type="text" placeholder="错因归类与核心做题方法（一句话总结避坑点）" class="sm:col-span-9 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
            <button type="button" id="subAddMistakeBtn" class="sm:col-span-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold py-1.5">+ 录入${meta.short}错题</button>
          </div>
          <div class="space-y-2 ${compact ? "max-h-72 overflow-y-auto pr-1" : ""}">${listHtml}</div>
        </div>
      `;
    }

    function buildSubPapersHtml(meta, eList, schedExams, compact = false) {
      const scored = eList.filter(e => typeof e.score === "number" && !isNaN(e.score));
      const avg = scored.length ? (scored.reduce((s, e) => s + e.score, 0) / scored.length).toFixed(1) : "—";
      const best = scored.length ? Math.max(...scored.map(e => e.score)).toFixed(1) : "—";
      const passCnt = scored.filter(e => e.score >= meta.passScore).length;

      const listHtml = eList.length ? eList.map(e => {
        const hasScore = typeof e.score === "number" && !isNaN(e.score);
        const pct = hasScore ? ((e.score / meta.maxScore) * 100).toFixed(1) : null;
        const passed = hasScore && e.score >= meta.passScore;
        return `
          <div class="py-3 px-3.5 rounded-xl border ${passed ? "border-amber-200 bg-amber-50/30" : "border-slate-200 bg-white"} flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-1.5 text-xs">
                <span class="font-bold text-[#78350F] tabular-nums">${e.date}</span>
                <span class="font-semibold text-slate-800">${escapeHtml(e.title)}</span>
                ${hasScore ? `<span class="px-2 py-0.5 rounded-full font-bold tabular-nums ${passed ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"}">${e.score} / ${meta.maxScore}（${pct}%）</span>` : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[11px]">未录分</span>'}
                ${e.corrected ? '<span class="px-1.5 py-0.5 rounded bg-blue-50 text-[#1D4ED8] text-[10px] font-bold">已订正</span>' : ''}
              </div>
              ${e.note ? `<p class="text-[11px] text-slate-500">${escapeHtml(e.note)}</p>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-sub-open-sheet="${e.date}" class="px-2.5 py-1.5 rounded-lg bg-[#78350F] hover:bg-[#451A03] text-white text-[11px] font-semibold">📋 答题卡 / 试卷原件</button>
              <button type="button" data-sub-del-exam="${e.date}" class="px-2 py-1.5 rounded-lg border border-red-200 bg-red-50/50 hover:bg-red-50 text-[11px] font-semibold text-[#B91C1C]">删除</button>
            </div>
          </div>
        `;
      }).join("") : '<p class="text-xs text-slate-400 py-4 text-center">本科目暂无已录试卷，可在上方直接登记成绩或点击下方排期场次开考</p>';

      const schedHtml = schedExams.length ? `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-2.5" data-fl-wrap="papers">
          <div class="flex flex-wrap items-center gap-2">
            <h4 class="text-sm font-bold mr-1">本科目391天标准考卷排期（共 ${schedExams.length} 场）</h4>
            <input id="subPapersSearchInput" type="search" value="${escapeHtml(subPapersSearchQuery)}" placeholder="搜索考卷、日期、阶段、分数…" class="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs outline-none" />
          </div>
          ${flBar("papers", "考卷排期", "subPapersCount", schedExams.length)}
          <div data-fl-body="papers" class="fl-scroll space-y-1.5 ${compact ? "fl-compact" : ""}" ${FL.papers.block ? "hidden" : ""}>
            ${schedExams.map(ex => `
              <details class="fl-item rounded-xl border border-slate-200/80 bg-white" data-fl-sec="papers" data-fl-key="${ex.date}" data-fl-text="${escapeHtml(`${ex.date} day${ex.day} 第${ex.seq}套 ${ex.weekday} ${ex.phase} ${ex.title} ${ex.score !== null ? ex.score : "待考"}`.toLowerCase())}" ${flOpen("papers", ex.date) ? "open" : ""}>
                <summary class="fl-sum px-3 py-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span class="fl-chev text-slate-400">▸</span>
                  ${(() => { const st = v59Style(meta.id); return `<span class="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white tabular-nums shrink-0" style="background:${st.solid}" title="全周期第 ${ex.seq} 场 · ${meta.short}第 ${ex.seq} 套">${ex.seq}</span>`; })()}
                  <span class="font-bold tabular-nums">Day ${ex.day} · ${ex.date}（${ex.weekday}）</span>
                  ${ex.score !== null ? `<span class="px-1.5 py-0.5 rounded font-bold tabular-nums ${Number(ex.score) >= meta.passScore ? "bg-amber-100 text-amber-800" : "bg-amber-50 text-amber-800"}">${ex.score}/${meta.maxScore}</span>` : '<span class="text-slate-400">待考/待录分</span>'}
                  <span class="fl-ttl text-xs text-slate-700">${escapeHtml(ex.title)}</span>
                </summary>
                <div class="px-3 pb-2.5 pt-0.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div class="min-w-0 space-y-1">
                    <span class="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]">${escapeHtml(ex.phase)}</span>
                    <p class="text-xs text-slate-700">${escapeHtml(ex.title)}</p>
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    ${v43UpBtn(ex.date, meta.id)}
                    ${v42PillsHtml(ex.date, meta.id)}
                    ${v42BtnsHtml(ex.date, meta.id, true)}
                    <button type="button" data-sub-jump="${ex.date}" class="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-600">去当天</button>
                  </div>
                </div>
              </details>`).join("")}
            <p data-fl-empty class="text-xs text-slate-400 py-4 text-center" hidden>没有匹配的考卷场次</p>
          </div>
        </div>
      ` : "";

      return `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="bg-white rounded-xl border border-slate-200/80 p-3"><div class="text-[11px] text-slate-500">已录试卷</div><div class="text-lg font-bold text-[#78350F] tabular-nums">${eList.length} 场</div></div>
          <div class="bg-white rounded-xl border border-slate-200/80 p-3"><div class="text-[11px] text-slate-500">平均得分</div><div class="text-lg font-bold text-[#2563EB] tabular-nums">${avg}</div></div>
          <div class="bg-white rounded-xl border border-slate-200/80 p-3"><div class="text-[11px] text-slate-500">最高得分</div><div class="text-lg font-bold text-amber-700 tabular-nums">${best}</div></div>
          <div class="bg-white rounded-xl border border-slate-200/80 p-3"><div class="text-[11px] text-slate-500">达标（≥${meta.passScore}）</div><div class="text-lg font-bold text-amber-700 tabular-nums">${passCnt} 场</div></div>
        </div>
        ${buildSubLossAnalysisHtml(meta, eList)}
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-sm font-bold text-[#78350F]">+ 登记${meta.short}试卷 / 模考成绩</h4>
            <button type="button" data-subsec="repo" class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] text-xs font-semibold transition">📂 去自由上传题目 / 试卷 →</button>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input id="subExamDate" type="date" value="${appState.selectedDate}" class="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
            <input id="subExamTitle" type="text" placeholder="试卷名称（如：2023真题 / 李林六套卷一）" class="sm:col-span-5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
            <input id="subExamScore" type="number" step="0.5" min="0" max="${meta.maxScore}" placeholder="得分（0–${meta.maxScore}）" class="sm:col-span-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
            <label class="sm:col-span-2 flex items-center gap-1.5 text-xs text-slate-700 px-1"><input id="subExamCorrected" type="checkbox" class="rounded" />已订正</label>
            <input id="subExamNote" type="text" placeholder="失分反思与复盘备注（选填）" class="sm:col-span-9 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
            <button type="button" id="subSaveExamBtn" class="sm:col-span-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold py-1.5">保存试卷记录</button>
          </div>
          <div class="space-y-2">${listHtml}</div>
        </div>
        ${schedHtml}
      `;
    }

    function buildSubSheetsHtml(meta, eList, schedExams, compact = false) {
      const sheetRows = eList.map(e => {
        const hasSheet = e.sheet && Object.keys(e.sheet).length > 0;
        const sheetTotal = hasSheet ? computeSheetTotal(meta.id, e.sheet) : null;
        const hasAi = !!(e.aiAnswerText && e.aiAnswerText.trim());
        return `
          <div class="py-3 px-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-1.5 text-xs">
                <span class="font-bold text-[#78350F] tabular-nums">${e.date}</span>
                <span class="font-semibold text-slate-800">${escapeHtml(e.title)}</span>
                ${sheetTotal !== null ? `<span class="px-2 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] font-bold tabular-nums">逐题总分 ${sheetTotal}/${meta.maxScore}</span>` : '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[11px]">待逐题填分</span>'}
                ${hasAi ? '<span class="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 text-[10px] font-bold">已录AI标准答案</span>' : ''}
              </div>
              <p class="text-[11px] text-slate-500">支持：逐题打分网格 · 试卷/手写答题卡照片与PDF上传 · 我的答题卡 vs AI标准答题卡同屏对比</p>
            </div>
            <button type="button" data-sub-open-sheet="${e.date}" class="shrink-0 px-3 py-1.5 rounded-xl bg-[#78350F] hover:bg-[#451A03] text-white text-xs font-semibold">打开完整答题卡 →</button>
          </div>
        `;
      }).join("");

      const quickSchedChips = schedExams.length ? `
        <div class="pt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span class="text-slate-500 font-medium">快速打开排期场次答题卡：</span>
          ${schedExams.slice(0, 5).map(ex => `
            <button type="button" data-sub-open-sheet="${ex.date}" class="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 text-[#78350F] font-semibold tabular-nums">第${ex.seq}套 · ${ex.date}</button>
          `).join("")}
        </div>
      ` : "";

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-sm font-bold text-[#78350F]">${meta.icon} ${meta.name} · 完整答题卡与 AI 对比中心</h4>
              <p class="text-[11px] text-slate-500 mt-0.5">题型结构：${meta.sheetDesc}</p>
            </div>
          </div>
          <div class="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 flex flex-wrap items-center gap-2">
            <span class="text-xs font-semibold text-[#78350F]">新建 / 打开指定日期答题卡：</span>
            <input id="subNewSheetDate" type="date" value="${appState.selectedDate}" class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
            <button type="button" id="subOpenNewSheetBtn" class="px-3.5 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold">📋 打开答题卡 & 上传原件</button>
          </div>
          ${quickSchedChips}
          <div class="space-y-2 ${compact ? "max-h-72 overflow-y-auto pr-1" : ""}">
            ${sheetRows || '<p class="text-xs text-slate-400 py-5 text-center">本科目暂无已保存答题卡，点击上方按钮即可创建第一份逐题答题卡或上传手写答题卡</p>'}
          </div>
        </div>
      `;
    }

    function buildSubKbHtml(meta, kbList, compact = false) {
      const q = subKbSearchQuery.trim().toLowerCase();
      const filtered = kbList.filter(item => {
        if (!q) return true;
        const plain = `${item.category} ${item.title} ${(item.items || []).join(" ").replace(/<[^>]+>/g, "")} ${item.tip || ""}`.toLowerCase();
        return plain.includes(q);
      });

      const displayList = compact && !q ? filtered.slice(0, 4) : filtered;

      const cardsHtml = displayList.length ? displayList.map(item => {
        const itemsHtml = (item.items || []).map((line, i) => `
          <div class="flex items-start gap-2 py-1 border-b border-slate-100/90 last:border-0">
            <span class="shrink-0 w-5 h-5 rounded-md bg-slate-100 text-[#78350F] text-[10px] font-bold flex items-center justify-center mt-0.5 tabular-nums">${i + 1}</span>
            <div class="text-xs text-slate-700 leading-relaxed flex-1">${typeof window.formatMathInlineHtml === "function" ? window.formatMathInlineHtml(line) : line}</div>
          </div>
        `).join("");

        let mediaHtml = "";
        const builtinSvg = MATH_DIAGRAMS_SVG[item.id] || "";
        const builtinPdfPages = (item.pdfPages || []).filter(pg => SIGNAL_PDF_PAGES && SIGNAL_PDF_PAGES[pg.key]);
        if (builtinSvg) {
          mediaHtml = `
            <div class="mt-2.5 rounded-xl border border-blue-200/80 bg-blue-50/30 p-2.5">
              <div class="flex items-center justify-between text-[11px] mb-1.5">
                <span class="font-semibold text-[#1D4ED8]">📐 内置函数 / 几何矢量示意图</span>
                <button type="button" data-sub-svg-kb="${item.id}" class="text-[#1D4ED8] font-bold hover:underline">放大查看 →</button>
              </div>
              <div class="overflow-x-auto bg-white rounded-lg p-1.5 border border-slate-100">${builtinSvg}</div>
            </div>
          `;
        } else if (builtinPdfPages.length) {
          const thumbs = builtinPdfPages.slice(0, 4).map((pg, idx) => `
            <button type="button" data-sub-sig-kb="${item.id}" data-sub-sig-idx="${idx}" class="group relative rounded-lg border border-slate-200 overflow-hidden bg-white hover:border-[#0891B2] transition text-left">
              <img src="${SIGNAL_PDF_PAGES[pg.key]}" alt="${escapeHtml(pg.title || pg.key)}" class="w-full h-24 object-cover object-top" loading="lazy" />
              <div class="px-1.5 py-1 text-[10px] font-semibold text-slate-600 truncate bg-slate-50">${escapeHtml(pg.title || ("第" + (idx + 1) + "页"))}</div>
            </button>
          `).join("");
          mediaHtml = `
            <div class="mt-2.5 space-y-1.5">
              <div class="flex items-center justify-between text-[11px]">
                <span class="font-semibold text-[#0891B2]">📄 内置高清公式讲义（共 ${builtinPdfPages.length} 页，点击大图翻页）</span>
                <button type="button" data-sub-sig-kb="${item.id}" data-sub-sig-idx="0" class="text-[#0891B2] font-bold hover:underline">全屏浏览 →</button>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${thumbs}</div>
            </div>
          `;
        }

        return `
          <div class="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2 py-0.5 rounded-md border text-[11px] font-bold ${meta.badgeCls}">${escapeHtml(item.category)}</span>
              <h5 class="text-sm font-bold text-[#78350F]">${escapeHtml(item.title)}</h5>
            </div>
            <div class="space-y-0.5">${itemsHtml}</div>
            ${mediaHtml}
            ${item.tip ? `<div class="mt-2 rounded-lg bg-slate-50 border border-slate-200/70 px-3 py-2 text-[11px] text-slate-600">💡 ${escapeHtml(item.tip)}</div>` : ''}
          </div>
        `;
      }).join("") : '<p class="text-xs text-slate-400 py-6 text-center">未找到匹配的本科知识卡</p>';

      const moreBtn = (compact && !q && filtered.length > 4)
        ? `<div class="text-center pt-1"><button type="button" data-subsec="kb" class="px-4 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#78350F]">展开查看全部 ${filtered.length} 张${meta.short}知识卡 →</button></div>`
        : "";

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-sm flex flex-wrap items-center gap-2">
          <input id="subKbSearchInput" type="text" value="${escapeHtml(subKbSearchQuery)}" placeholder="在${meta.short}知识卡 / 方法库中搜索关键词..." class="flex-1 min-w-[200px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-[#2563EB] focus:bg-white" />
          <span class="text-[11px] text-slate-500 tabular-nums">共 ${filtered.length} 张知识卡</span>
        </div>
        <div class="space-y-3">${cardsHtml}</div>
        ${moreBtn}
      `;
    }

    function switchTab(tabName) {
      if (tabName === "today" && v93StudyModeActive() && !v93CUi.legacy) tabName = "circuitplan";
      if (tabName === "circuitplan" && (!v93StudyModeActive() || v93CUi.legacy)) tabName = "today";
      if (tabName === "retest") {
        if (!v93RetestUnlocked()) {
          v93OpenRetestGate();
          return;
        }
        if (!v93StudyModeActive()) {
          if (v93MaybeShowRetestWelcome()) return;
          v93EnterStudyMode();
          return;
        }
      }
      if (tabName === "english") {
        activeSubjectHub = "english";
        activeSubjectSection = "all";
        tabName = "subjects";
      }
      appState.activeTab = tabName;
      if (tabName === "subjects") applySubjectPageTheme(activeSubjectHub);
      else if (tabName === "paperlib") applySubjectPageTheme(paperLibSubject === "all" ? null : paperLibSubject, "paperlib");
      else applySubjectPageTheme(null);
      document.querySelectorAll(".view-panel").forEach(p => p.classList.add("hidden")); ["view-v95hub","view-v97freenote","view-v100-hub"].forEach(id => { const el = document.getElementById(id); if (el) el.classList.add("hidden"); });
      const activePanel = document.getElementById(`view-${tabName}`);
      if (activePanel) activePanel.classList.remove("hidden");


      document.querySelectorAll(".tab-btn").forEach(btn => {
        if (btn.dataset.subnav) {
          btn.classList.toggle("nav-active", tabName === "subjects" && btn.dataset.subnav === activeSubjectHub);
          return;
        }
        if (btn.dataset.tab === tabName) btn.classList.add("nav-active");
        else btn.classList.remove("nav-active");
      });
      document.querySelectorAll(".mobile-tab-btn").forEach(btn => {
        if (btn.dataset.subnav) {
          btn.classList.toggle("mobile-nav-active", tabName === "subjects" && btn.dataset.subnav === activeSubjectHub);
          return;
        }
        if (btn.dataset.tab === tabName) {
          if (tabName === "subjects" && !btn.dataset.subnav && activeSubjectHub === "english") btn.classList.remove("mobile-nav-active");
          else btn.classList.add("mobile-nav-active");
        }
        else btn.classList.remove("mobile-nav-active");
      });
      document.querySelectorAll(".v93c-mobile-btn").forEach(btn => {
        const kind = btn.dataset.v93Scroll || (btn.dataset.v93Go === "circuitplan" ? "today" : "");
        btn.classList.toggle("is-active", tabName === "circuitplan" && !v93CUi.legacy && v93CUi.cpSection === kind);
      });

      if (tabName === "today") { renderTodayView(); renderSubjectNavBadges(); v61RenderNodes(); v62RenderWord(); v63RenderSleep(); v64PomoRender(); v65RenderRest(); try { v68RenderOnboard(); } catch (e) {} }
      else if (tabName === "subjects") {
        v63RenderPages();
        try { v68RenderRetest(); } catch (e) {}
        try { v70RenderHeatmap(); } catch (e) {}
        renderSubjectsView();
        const enPanel = document.getElementById("v79EnglishPanel");
        if (enPanel) enPanel.classList.toggle("hidden", activeSubjectHub !== "english");
        if (activeSubjectHub === "english") {
          try { v79RenderAll(); } catch (e) {}
        }
        if (!Object.keys(SIGNAL_PDF_PAGES).length) ensureSignalPagesLoaded(() => { if (appState.activeTab === "subjects") { const y = window.scrollY; renderSubjectsView(); window.scrollTo(0, y); v63RenderPages(); } });
      }
      else if (tabName === "exam") { syncExamFormFields(); renderExamList(); updateTimerUI(); requestAnimationFrame(() => { try { renderExamChecklist(); v63RenderDiag(); v64RenderGoal(); v70RenderExamDetail(); v77RenderPaperReview(); v71RenderExamTimer(); v71RenderExamCheck(); } catch (e) {} }); }
      else if (tabName === "review") {
        document.getElementById("mDate").value = appState.selectedDate;
        v62RenderAiReview();
        renderReviewFlashcards();
        renderMistakeBank();
        renderReviewArchive();
        v63RenderMethods(); v63RenderQa(); v64RenderRedo();
      }
      else if (tabName === "calendar") { renderFullCalendarAndStats(); requestAnimationFrame(() => { try { v61RenderWeek(); v64RenderMonth(); v66RenderWeekReview(); v67RenderSignup(); v68RenderPages(); v70RenderRebalance(); v70RenderDataCard(); v71RenderPlanActual(); } catch (e) {} }); }
      else if (tabName === "circuitplan") { try { v93CPRender(); } catch (e) { console.warn("circuit plan render", e); } }
      else if (tabName === "retest") { try { v68RenderRetest(); } catch (e) { console.warn("retest render", e); } }
      else if (tabName === "examday") renderExamDayView();
      else if (tabName === "paperlib") { renderPaperLibView(); v61RenderFormulas(); v64RenderMemo(); }
      else if (tabName === "plotter") {
        if (!plotterInitialized) {
          const frame = document.getElementById("plotterFrame");
          if (frame) frame.srcdoc = PLOTTER_HTML;
          plotterInitialized = true;
        }
      }
      // Sync top 2-page switcher pill & give plotter full width on desktop
      const isPlotter = tabName === "plotter";
      const topC = document.getElementById("topSwitchCheckin");
      const topP = document.getElementById("topSwitchPlotter");
      if (topC && topP) {
        topC.className = !isPlotter
          ? "px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold bg-white text-[#0369A1] transition"
          : "px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium text-[#083344]/70 hover:text-[#083344] transition";
        topP.className = isPlotter
          ? "px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold bg-white text-[#0369A1] transition"
          : "px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium text-[#083344]/70 hover:text-[#083344] transition";
      }
      const aside = document.querySelector("aside");
      if (aside) {
        if (isPlotter) aside.classList.add("lg:hidden");
        else aside.classList.remove("lg:hidden");
      }
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
      try { v93CPUpdateNavActive(); } catch (e) {}
      try { window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } catch (e) {}
    }

    function selectDate(dateStr, goTodayTab = true) {
      if (!SCHEDULE_MAP[dateStr]) return;
      appState.selectedDate = dateStr;
      appState.calYear = Number(dateStr.slice(0, 4));
      appState.calMonth = Number(dateStr.slice(5, 7));
      renderMiniCalendar();
      renderSrToday();
      if (appState.activeTab === "calendar") { try { v66RenderWeekReview(); } catch (e) {} }
      if (goTodayTab) switchTab("today");
      else renderTodayView();
    }

    function shiftMonth(delta) {
      let y = appState.calYear;
      let m = appState.calMonth + delta;
      if (m < 1) { m = 12; y -= 1; }
      if (m > 12) { m = 1; y += 1; }
      // Bound between 2026-11 and 2027-12
      if (y < 2026 || (y === 2026 && m < 11)) { y = 2026; m = 11; }
      if (y > 2027 || (y === 2027 && m > 12)) { y = 2027; m = 12; }
      appState.calYear = y;
      appState.calMonth = m;
      renderMiniCalendar();
      if (appState.activeTab === "calendar") renderFullCalendarAndStats();
    }

    // ==================== WEEKLY STUDY HOURS ANALYTICS ====================
    function parseHoursValue(str) {
      if (!str) return 0;
      const s = String(str).trim();
      const hm = s.match(/(\d+(?:\.\d+)?)\s*h\s*(\d+)\s*m/i);
      if (hm) return Number(hm[1]) + Number(hm[2]) / 60;
      const mOnly = s.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|分钟)$/i);
      if (mOnly) return Number(mOnly[1]) / 60;
      const num = s.match(/(\d+(?:\.\d+)?)/);
      if (num) return Number(num[1]);
      return 0;
    }

    function renderWeeklyHoursChart() {
      const canvas = document.getElementById("weeklyHoursChart");
      if (!canvas) return;
      const weekBuckets = {};
      let grandTotal = 0;

      SCHEDULE_DATA.forEach(d => {
        const dc = appState.checkins[d.date] || {};
        let dayH = 0;
        d.tasks.forEach(t => {
          const ck = dc[t.id];
          if (!ck) return;
          const customH = parseHoursValue(ck.actualHours);
          if (customH > 0) dayH += customH;
          else if (ck.done) dayH += parseHoursValue(t.duration) || 1.0;
        });
        ((appState.customTasks || {})[d.date] || []).forEach(ct => {
          if (ct.done) dayH += parseHoursValue(ct.duration);
        });
        if (dayH > 0) {
          grandTotal += dayH;
          const wk = d.week || d.date.slice(0, 7);
          weekBuckets[wk] = (weekBuckets[wk] || 0) + dayH;
        }
      });

      const summaryEl = document.getElementById("weeklyHoursSummary");
      if (summaryEl) summaryEl.textContent = `全周期累计已学 ${grandTotal.toFixed(1)} 小时`;

      const keys = Object.keys(weekBuckets);
      const displayLabels = keys.length ? keys.slice(-10) : ["暂无打卡"];
      const displayValues = keys.length ? displayLabels.map(k => Number(weekBuckets[k].toFixed(1))) : [0];

      const ctx = canvas.getContext("2d");
      if (weeklyHoursChartInstance) weeklyHoursChartInstance.destroy();
      weeklyHoursChartInstance = new Chart(ctx, {
        type: "bar",
        data: {
          labels: displayLabels,
          datasets: [{
            label: "每周有效学习时长 (h)",
            data: displayValues,
            backgroundColor: "rgba(27, 54, 93, 0.82)",
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, title: { display: true, text: "小时 (h)", font: { size: 11 } } }
          },
          plugins: {
            legend: { display: false }
          }
        }
      });
    }

    // ==================== GLOBAL SEARCH (FORMULAS + KNOWLEDGE + 391 DAYS + NOTES) ====================
    async function renderGlobalSearchResults() {
      const q = (document.getElementById("globalSearchInput").value || "").trim().toLowerCase();
      const box = document.getElementById("globalSearchResults");
      const scope = activeSearchScope;
      const reqSeq = window.__globalSearchSeq = (window.__globalSearchSeq || 0) + 1;
      const showKb = scope === "all" || scope === "formula";
      const uploadBar = document.getElementById("kbUploadBar");
      const subBar = document.getElementById("kbSubjectBar");
      if (uploadBar) uploadBar.classList.toggle("hidden", !showKb);
      if (subBar) subBar.classList.toggle("hidden", !showKb);

      let htmlParts = [];

      // 1. Formula & Knowledge Cards (Text + Side-by-Side Image per Knowledge Point + Whole Files)
      if (scope === "all" || scope === "formula") {
        // 1A: Whole uploaded PDF/Formula files
        const allKbFiles = await getExamFiles(KB_FILES_KEY);
        const matchedFiles = allKbFiles.filter(f => {
          if (!q) return true;
          return `${f.category || ""} ${f.name || ""} ${f.keywords || ""}`.toLowerCase().includes(q);
        });
        if (matchedFiles.length > 0) {
          htmlParts.push(`
            <div class="space-y-2">
              <div class="text-xs font-bold text-[#78350F]">📁 已上传的整份公式 / 知识点文件（${matchedFiles.length} 份）</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${matchedFiles.map(f => {
                  const isImg = f.mime && f.mime.startsWith("image/");
                  return `
                    <div class="rounded-xl border border-slate-200/80 bg-white p-2 flex items-center gap-2">
                      ${isImg ? `<img src="${f.dataUrl}" alt="" class="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 cursor-pointer" data-kb-view="${f.id}" data-kb-key="${KB_FILES_KEY}" />` : `<div class="w-10 h-10 rounded-lg bg-red-50 text-[#B91C1C] border border-red-100 flex items-center justify-center shrink-0 cursor-pointer" data-kb-view="${f.id}" data-kb-key="${KB_FILES_KEY}"><i data-lucide="file-text" class="w-5 h-5"></i></div>`}
                      <div class="flex-1 min-w-0 cursor-pointer" data-kb-view="${f.id}" data-kb-key="${KB_FILES_KEY}">
                        <div class="text-xs font-bold text-[#78350F] truncate">${escapeHtml(f.name)}</div>
                        <div class="text-[10px] text-slate-400 truncate">${escapeHtml(f.category || "资料")}${f.keywords ? " · " + escapeHtml(f.keywords) : ""}</div>
                      </div>
                      <button type="button" data-kb-del="${f.id}" class="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-[#B91C1C]"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          `);
        }

        // 1B: Knowledge Point Cards — strictly separated by Subject (考研数学 / 西大844信号 / 考研英语 / 考研政治)
        const matchedFormulas = FORMULA_KB.filter(item => {
          if (activeKbSubject !== "all" && item.subject !== activeKbSubject) return false;
          if (!q) return true;
          const joinedItems = (item.items || []).join(" ").replace(/<[^>]+>/g, "");
          const plainText = `${item.subject} ${item.category} ${item.title} ${joinedItems} ${item.tip}`.toLowerCase();
          return plainText.includes(q);
        });
        if (matchedFormulas.length > 0) {
          const subjectOrder = ["考研数学", "西大844信号", "考研英语", "考研政治"];
          const subjectMeta = {
            "考研数学": { cls: "bg-blue-50 text-[#1D4ED8] border-blue-200", icon: "📐", emptyHint: "暂无配图" },
            "西大844信号": { cls: "bg-cyan-50 text-[#0891B2] border-cyan-200", icon: "📡", emptyHint: "待传信号配图" },
            "考研英语": { cls: "bg-amber-50 text-[#B45309] border-amber-200", icon: "📖", emptyHint: "待传英语笔记图" },
            "考研政治": { cls: "bg-sky-50 text-[#0891B2] border-sky-200", icon: "🏛️", emptyHint: "待传政治框架图" }
          };
          for (const subGroup of subjectOrder) {
            const subItems = matchedFormulas.filter(x => x.subject === subGroup);
            if (subItems.length === 0) continue;
            const meta = subjectMeta[subGroup];
            const selectedItemId = activeKbItemBySub[subGroup] || "all";
            const visibleItems = (selectedItemId !== "all" && subItems.some(x => x.id === selectedItemId))
              ? subItems.filter(x => x.id === selectedItemId)
              : subItems;
            const topicPillsHtml = `
              <div class="flex flex-wrap gap-1.5 pt-0.5">
                <button type="button" data-kb-pick-sub="${subGroup}" data-kb-pick-id="all"
                  class="px-2 py-1 rounded-lg text-[11px] font-semibold transition ${selectedItemId === "all" || !subItems.some(x => x.id === selectedItemId) ? "bg-[#78350F] text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}">
                  全部 (${subItems.length})
                </button>
                ${subItems.map((it, i) => `
                  <button type="button" data-kb-pick-sub="${subGroup}" data-kb-pick-id="${it.id}"
                    class="px-2 py-1 rounded-lg text-[11px] font-medium transition ${selectedItemId === it.id ? "bg-[#78350F] text-white font-semibold" : "bg-white border border-slate-200 text-slate-700 hover:border-[#78350F]/40"}">
                    ${i + 1}. ${escapeHtml(it.title)}
                  </button>
                `).join("")}
              </div>
            `;
            const cardsHtml = [];
            for (const f of visibleItems) {
            const itemKey = `kb_item__${f.id}`;
            const itemImgs = await getExamFiles(itemKey);
            const builtinSvg = MATH_DIAGRAMS_SVG[f.id] || "";
            const builtinPdfPages = (f.pdfPages || []).filter(pg => SIGNAL_PDF_PAGES && SIGNAL_PDF_PAGES[pg.key]);
            const pdfThumbsHtml = builtinPdfPages.length > 0
              ? `<div class="grid grid-cols-2 gap-1.5">${builtinPdfPages.map((pg, pIdx) => `
                  <button type="button" data-sig-pdf-item="${f.id}" data-sig-pdf-idx="${pIdx}" class="group rounded-lg overflow-hidden border border-cyan-200/80 bg-white hover:border-[#0891B2] transition text-left shadow-2xs">
                    <img src="${SIGNAL_PDF_PAGES[pg.key]}" alt="${escapeHtml(pg.label)}" loading="lazy" class="w-full h-24 object-cover object-top bg-white" />
                    <div class="px-1.5 py-0.5 text-[10px] font-semibold text-[#0891B2] bg-cyan-50/70 truncate">${escapeHtml(pg.label)}</div>
                  </button>
                `).join("")}</div>`
              : "";
            const userImgsHtml = itemImgs.map(img => `
              <div class="relative group w-24 h-24 rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs shrink-0">
                ${img.mime === "application/pdf"
                  ? `<div data-kb-view="${img.id}" data-kb-key="${itemKey}" class="w-full h-full bg-red-50 text-[#B91C1C] flex flex-col items-center justify-center cursor-pointer text-[10px] font-semibold p-1 text-center"><i data-lucide="file-text" class="w-6 h-6 mb-1"></i>PDF点击看</div>`
                  : `<img src="${img.dataUrl}" alt="${escapeHtml(f.title)}" data-kb-view="${img.id}" data-kb-key="${itemKey}" class="w-full h-full object-cover cursor-pointer" />`}
                <button type="button" data-kb-del="${img.id}" class="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/70 text-white text-[10px] flex items-center justify-center hover:bg-[#B91C1C]" title="删除图片">×</button>
              </div>
            `).join("");
            const builtinHtml = builtinSvg
              ? `<div data-kb-svg="${f.id}" class="w-full rounded-xl overflow-hidden border border-blue-200/80 bg-white shadow-xs cursor-pointer hover:border-[#1D4ED8] transition" title="点击放大示意图">${builtinSvg}</div>`
              : "";
            const imgStripHtml = (builtinHtml || pdfThumbsHtml || userImgsHtml)
              ? `<div class="space-y-2">${builtinHtml}${pdfThumbsHtml}${userImgsHtml ? `<div class="flex flex-wrap gap-2">${userImgsHtml}</div>` : ""}</div>`
              : `<div class="h-full min-h-[5.5rem] rounded-xl border border-dashed border-slate-300 bg-white/70 flex flex-col items-center justify-center p-2 text-center text-[11px] text-slate-400">
                   <span>暂无配图</span>
                   <span class="text-[10px] mt-0.5">点右上角 + 配图上传</span>
                 </div>`;

              cardsHtml.push(`
                <div class="rounded-xl border border-slate-200/80 bg-[#F6F8FB]/70 p-3 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span class="px-2 py-0.5 rounded-md border text-[10px] font-semibold ${meta.cls} shrink-0">${escapeHtml(f.category)}</span>
                      <span class="text-xs sm:text-sm font-bold text-[#78350F] truncate">${escapeHtml(f.title)}</span>
                    </div>
                    <label class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-blue-50 text-[#78350F] border border-slate-200 text-[11px] font-semibold cursor-pointer transition shrink-0">
                      <i data-lucide="image-plus" class="w-3 h-3"></i> + 配图
                      <input type="file" data-kb-item-upload="${f.id}" accept="image/*,application/pdf" multiple class="hidden" />
                    </label>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
                    <div class="sm:col-span-8 space-y-1.5">
                      <ol class="bg-white rounded-xl border border-slate-200/70 divide-y divide-slate-100 overflow-hidden">
                        ${(f.items || []).map((lineHtml, idx) => `
                          <li class="px-2.5 py-1.5 flex items-baseline gap-2 text-xs sm:text-[13px] text-slate-800 leading-snug">
                            <span class="w-4 h-4 rounded-full bg-slate-100 text-[#78350F] text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums">${idx + 1}</span>
                            <span class="flex-1 min-w-0">${lineHtml}</span>
                          </li>
                        `).join("")}
                      </ol>
                      <div class="text-[11px] text-[#B45309]">💡 避坑要点：${escapeHtml(f.tip)}</div>
                    </div>
                    <div class="sm:col-span-4">
                      ${imgStripHtml}
                    </div>
                  </div>
                </div>
              `);
            }

            htmlParts.push(`
              <div class="space-y-2.5">
                <div class="px-3 py-2 rounded-xl border ${meta.cls} space-y-2">
                  <div class="text-xs font-bold flex items-center justify-between gap-2">
                    <span>${meta.icon} ${subGroup}专区（${subItems.length} 组知识点）</span>
                    <span class="text-[10px] font-normal opacity-80">${subGroup === "考研数学" ? "内置矢量示意图，点击可放大" : subGroup === "西大844信号" ? "已内嵌两份公式汇总全部48页原图，点击放大翻页" : "支持整份PDF拆页或右侧传图"}</span>
                  </div>
                  ${topicPillsHtml}
                </div>
                <div class="space-y-2.5">${cardsHtml.join("")}</div>
              </div>
            `);
          }
        }
      }

      // 2. 391-Day Schedule
      if ((scope === "all" || scope === "schedule") && q) {
        const matchedDays = [];
        SCHEDULE_DATA.forEach(d => {
          const hitTasks = d.tasks.filter(t => `${t.subject} ${t.title} ${t.detail}`.toLowerCase().includes(q));
          if (hitTasks.length > 0 || `${d.date} ${d.phase} ${d.notes} ${d.milestone}`.toLowerCase().includes(q)) {
            matchedDays.push({ day: d, hitTasks });
          }
        });
        if (matchedDays.length > 0) {
          htmlParts.push(`
            <div class="space-y-2">
              <div class="text-xs font-bold text-[#78350F]">📅 391天规划日程（命中 ${matchedDays.length} 天${matchedDays.length > 20 ? "，仅显示前20天" : ""}）</div>
              <div class="space-y-1.5">
                ${matchedDays.slice(0, 20).map(({ day, hitTasks }) => `
                  <button type="button" data-search-jump="${day.date}" class="w-full text-left rounded-xl border border-slate-200/80 bg-white hover:bg-blue-50/40 p-2.5 transition space-y-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-bold text-[#78350F] tabular-nums">${day.date} ${day.weekday} · Day ${day.day}</span>
                      <span class="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">${escapeHtml(day.phase)}</span>
                    </div>
                    <div class="text-xs text-slate-600 truncate">${escapeHtml(hitTasks.length ? hitTasks.map(t => `[${t.subject}] ${t.title}`).join(" ｜ ") : day.milestone || day.notes)}</div>
                  </button>
                `).join("")}
              </div>
            </div>
          `);
        }
      }

      // 2B. Exam records & single-paper reviews
      if ((scope === "all" || scope === "exam") && (q || scope === "exam")) {
        const rows = [];
        Object.keys(appState.exams || {}).forEach((d) => {
          Object.keys(appState.exams[d] || {}).forEach((sub) => {
            const ex = appState.exams[d][sub];
            if (!ex || typeof ex !== "object") return;
            const meta = v77ExamMeta(d, sub);
            const qItems = Array.isArray(ex.qItems) ? ex.qItems : [];
            const hay = `${d} ${sub} ${meta.title} ${ex.note || ""} ${ex.score || ""} ${qItems.map(x => `第${x.no || ""}题 ${x.ch || ""} ${x.why || ""}`).join(" ")}`.toLowerCase();
            if (q && hay.indexOf(q) === -1) return;
            rows.push({ d: d, sub: sub, meta: meta, ex: ex, qItems: qItems });
          });
        });
        rows.sort((a, b) => b.d.localeCompare(a.d));
        if (rows.length > 0) {
          htmlParts.push(`
            <div class="space-y-2">
              <div class="text-xs font-bold text-[#78350F]">🧾 考卷记录与单卷复盘（命中 ${rows.length} 场${rows.length > 12 ? "，仅显示前12场" : ""}）</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${rows.slice(0, 12).map(r => {
                  const maxScore = getExamMaxScore(r.sub, r.date);
                  const sc = r.ex.score !== null && r.ex.score !== undefined && r.ex.score !== "" ? `${r.ex.score}/${maxScore}` : "未录分";
                  const kn = Array.from(new Set(r.qItems.map(x => String(x.ch || "").trim()).filter(Boolean))).slice(0, 3);
                  return `<button type="button" data-search-exam="${escapeHtml(r.d)}|${escapeHtml(r.sub)}" class="w-full text-left rounded-xl border border-cyan-200/80 bg-cyan-50/40 hover:bg-cyan-50 p-2.5 transition">
                    <div class="flex items-center justify-between gap-2"><span class="text-xs font-bold text-[#0369A1] tabular-nums">${escapeHtml(r.d)} · ${escapeHtml(r.meta.short)}</span><span class="text-[11px] font-bold tabular-nums ${sc === "未录分" ? "text-slate-400" : "text-[#0369A1]"}">${sc}</span></div>
                    <div class="text-[11px] text-slate-600 truncate mt-0.5">${escapeHtml(r.meta.title)}</div>
                    <div class="text-[10px] text-slate-400 mt-1">${r.qItems.length ? "逐题 " + r.qItems.length + " 条" + (kn.length ? " · " + kn.join(" / ") : "") : "还没有逐题失分"}</div>
                  </button>`;
                }).join("")}
              </div>
            </div>
          `);
        }
      }

      // 3. Mistakes & Daily Reviews
      if ((scope === "all" || scope === "notes") && q) {
        const matchedMistakes = appState.mistakes.filter(m => `${m.subject} ${m.title} ${m.note} ${m.date} ${m.knowledge || ""} ${m.questionNo || ""} ${m.paperTitle || ""}`.toLowerCase().includes(q));
        const matchedReviews = [];
        Object.keys(appState.reviews).forEach(dateStr => {
          Object.keys(appState.reviews[dateStr]).forEach(sub => {
            const r = appState.reviews[dateStr][sub];
            if (r && `${dateStr} ${sub} ${r.knowledge} ${r.errors} ${r.methods}`.toLowerCase().includes(q)) {
              matchedReviews.push({ dateStr, sub, r });
            }
          });
        });
        if (matchedMistakes.length > 0 || matchedReviews.length > 0) {
          htmlParts.push(`
            <div class="space-y-2">
              <div class="text-xs font-bold text-[#78350F]">📝 我的错题与复盘记录（命中 ${matchedMistakes.length + matchedReviews.length} 条）</div>
              <div class="space-y-1.5">
                ${matchedMistakes.slice(0, 10).map(m => `
                  <div class="rounded-xl border border-amber-200/80 bg-amber-50/40 p-2.5 text-xs">
                    <div class="font-bold text-[#78350F]">[${m.tag}] ${escapeHtml(m.subject)} · ${escapeHtml(m.title)}</div>
                    ${m.note ? `<div class="text-slate-600 mt-0.5">${escapeHtml(m.note)}</div>` : ""}
                  </div>
                `).join("")}
                ${matchedReviews.slice(0, 10).map(({ dateStr, sub, r }) => `
                  <button type="button" data-search-jump="${dateStr}" class="w-full text-left rounded-xl border border-slate-200 bg-white hover:bg-slate-50 p-2.5 text-xs">
                    <div class="font-bold text-[#78350F]">${dateStr} · ${escapeHtml(sub)} 复盘</div>
                    <div class="text-slate-600 truncate mt-0.5">${escapeHtml(r.knowledge || r.errors || r.methods)}</div>
                  </button>
                `).join("")}
              </div>
            </div>
          `);
        }
      }

      // 4. v62 速记 / 单词 / 公式速查卡
      if ((scope === "all" || scope === "notes") && q) {
        const qn = appState.quickNotes || {};
        const matchedNotes = Object.keys(qn).filter(d => String(qn[d] || "").toLowerCase().indexOf(q) !== -1).sort().reverse();
        const matchedWords = v62Words().filter(x => x.w.toLowerCase().indexOf(q) !== -1 || String(x.d || "").indexOf(q) !== -1).slice(0, 8);
        const matchedF = (typeof V61_FORMULAS !== "undefined" ? V61_FORMULAS : []).filter(f => (f.name + " " + f.expr + " " + f.note).toLowerCase().indexOf(q) !== -1).slice(0, 8);
        if (matchedNotes.length || matchedWords.length || matchedF.length) {
          htmlParts.push([
            '<div class="space-y-2">',
            '<div class="text-xs font-bold text-[#78350F]">🗒 速记 / 单词 / 公式卡（命中 ' + (matchedNotes.length + matchedWords.length + matchedF.length) + ' 条）</div>',
            '<div class="space-y-1.5">',
            matchedNotes.slice(0, 8).map(d => '<button type="button" data-search-jump="' + d + '" class="w-full text-left rounded-xl border border-slate-200 bg-white hover:bg-blue-50/40 p-2.5 text-xs"><div class="font-bold text-[#78350F] tabular-nums">' + d + ' 速记</div><div class="text-slate-600 mt-0.5 line-clamp-2">' + escapeHtml(String(qn[d]).slice(0, 120)) + '</div></button>').join(""),
            matchedWords.map(x => '<div class="rounded-xl border border-amber-200/80 bg-amber-50/40 p-2.5 text-xs"><div class="font-bold text-[#9A3412]">' + escapeHtml(x.w) + ' <span class="font-normal text-[10px] text-slate-400">' + escapeHtml(x.lv === "KY" ? "考研" : "四级") + (x.c ? " · " + x.c : "") + '</span></div><div class="text-slate-600 mt-0.5">' + escapeHtml(x.d) + '</div></div>').join(""),
            matchedF.map(f => '<button type="button" data-v62-goto="paperlib" class="w-full text-left rounded-xl border border-cyan-200/80 bg-cyan-50/40 p-2.5 text-xs hover:bg-cyan-50"><div class="font-bold text-[#155E75]">' + escapeHtml(f.name) + ' <span class="font-normal text-[10px] text-slate-400">' + escapeHtml(f.ch) + '</span></div><div class="font-mono text-[11px] text-slate-700 mt-0.5 break-words">' + escapeHtml(f.expr) + '</div></button>').join(""),
            '</div></div>'
          ].join(""));
        }
      }

      if (window.__globalSearchSeq !== reqSeq) return;
      if (htmlParts.length === 0) {
        box.innerHTML = `<div class="py-10 text-center text-xs text-slate-400">未找到包含「${escapeHtml(q)}」的文件、日程或记录，可点击上方上传对应公式 PDF 或截图~</div>`;
      } else {
        box.innerHTML = htmlParts.join("");
      }
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    // ==================== AUTO-SPLIT PDF & SMART ASSIGN TO KNOWLEDGE CARDS ====================
    function matchKnowledgeIds(text) {
      const low = String(text || "").toLowerCase();
      if (!low) return [];
      const scored = [];
      FORMULA_KB.forEach(item => {
        const kws = KB_AUTO_KEYWORDS[item.id] || [];
        let score = 0;
        kws.forEach(kw => {
          if (low.includes(kw.toLowerCase())) score += kw.length >= 3 ? 3 : 2;
        });
        if (score > 0) scored.push({ id: item.id, score });
      });
      scored.sort((a, b) => b.score - a.score);
      if (scored.length === 0) return [];
      const topScore = scored[0].score;
      // Assign to top 1–2 best matching knowledge points for this page
      return scored.filter(x => x.score >= Math.max(2, topScore * 0.6)).slice(0, 2).map(x => x.id);
    }

    async function handleAutoAssignKbFiles(fileList) {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;
      const progEl = document.getElementById("kbAutoProgress");
      const setProg = msg => {
        if (!progEl) return;
        if (!msg) progEl.classList.add("hidden");
        else { progEl.textContent = msg; progEl.classList.remove("hidden"); }
      };

      let totalPages = 0;
      let assignedCount = 0;
      let unmatchedPages = 0;

      for (const file of files) {
        const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
        if (isPdf) {
          // Also save whole PDF into general library
          try {
            const rawUrl = await readFileAsDataUrl(file);
            await putExamFile({
              id: "kb_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              examKey: KB_FILES_KEY,
              name: file.name,
              mime: "application/pdf",
              category: (activeKbSubject !== "all" ? activeKbSubject : "公式资料"),
              keywords: (document.getElementById("kbFileKeywords").value || "").trim(),
              createdAt: new Date().toISOString(),
              dataUrl: rawUrl
            });
          } catch (e) {}

          if (!window.pdfjsLib) {
            showToast("PDF 拆页组件未加载（离线状态），已将整份 PDF 存入上方文件库");
            continue;
          }
          try {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.js";
            const ab = await file.arrayBuffer();
            const pdf = await window.pdfjsLib.getDocument({ data: ab }).promise;
            const numPages = pdf.numPages;
            const pageLimit = Math.min(numPages, 60);

            for (let pNo = 1; pNo <= pageLimit; pNo++) {
              totalPages += 1;
              setProg(`正在智能拆解《${file.name}》第 ${pNo} / ${pageLimit} 页并匹配对应知识点...`);
              const page = await pdf.getPage(pNo);
              // 1. Extract text for smart keyword matching
              let pageText = "";
              try {
                const tc = await page.getTextContent();
                pageText = tc.items.map(it => it.str || "").join(" ");
              } catch (e) {}

              // 2. Render page to crisp JPEG
              const viewport = page.getViewport({ scale: 1.5 });
              const canvas = document.createElement("canvas");
              canvas.width = viewport.width;
              canvas.height = viewport.height;
              const ctx = canvas.getContext("2d");
              await page.render({ canvasContext: ctx, viewport }).promise;
              const imgDataUrl = canvas.toDataURL("image/jpeg", 0.82);

              const matchedIds = matchKnowledgeIds(`${file.name} ${pageText}`);
              if (matchedIds.length > 0) {
                for (const kid of matchedIds) {
                  await putExamFile({
                    id: `kba_${Date.now()}_${pNo}_${kid}_${Math.random().toString(36).slice(2, 5)}`,
                    examKey: `kb_item__${kid}`,
                    name: `${file.name} · 第${pNo}页`,
                    mime: "image/jpeg",
                    category: "自动分配配图",
                    createdAt: new Date().toISOString(),
                    dataUrl: imgDataUrl
                  });
                  assignedCount += 1;
                }
              } else {
                unmatchedPages += 1;
              }
            }
          } catch (err) {
            showToast("PDF 拆页解析失败，已保留整份 PDF 在文件库中");
          }
        } else if (file.type && file.type.startsWith("image/")) {
          totalPages += 1;
          setProg(`正在按文件名匹配图片：${file.name}...`);
          try {
            const imgDataUrl = await compressImageToDataUrl(file);
            const matchedIds = matchKnowledgeIds(file.name);
            if (matchedIds.length > 0) {
              for (const kid of matchedIds) {
                await putExamFile({
                  id: `kba_${Date.now()}_${kid}_${Math.random().toString(36).slice(2, 5)}`,
                  examKey: `kb_item__${kid}`,
                  name: file.name,
                  mime: "image/jpeg",
                  category: "自动分配配图",
                  createdAt: new Date().toISOString(),
                  dataUrl: imgDataUrl
                });
                assignedCount += 1;
              }
            } else {
              unmatchedPages += 1;
              await putExamFile({
                id: "kb_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
                examKey: KB_FILES_KEY,
                name: file.name,
                mime: "image/jpeg",
                category: (activeKbSubject !== "all" ? activeKbSubject : "公式资料"),
                keywords: (document.getElementById("kbFileKeywords").value || "").trim(),
                createdAt: new Date().toISOString(),
                dataUrl: imgDataUrl
              });
            }
          } catch (e) {}
        }
      }

      setProg("");
      await renderGlobalSearchResults();
      if (assignedCount > 0) {
        showToast(`处理完 ${totalPages} 页，已自动分配 ${assignedCount} 张配图到对应知识点！${unmatchedPages > 0 ? `（另有 ${unmatchedPages} 页未命中关键词，整份文件已存上方）` : ""}`);
      } else {
        showToast(`共扫描 ${totalPages} 页但未提取到匹配关键词（可能是纯扫描图片版 PDF），整份文件已存在上方，可点各条右上角「+ 配图」手动配图`);
      }
    }

    // ==================== AI PROMPT GENERATORS ====================
    function copyTextSmart(text, okMsg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(okMsg)).catch(() => { fallbackCopy(text); showToast(okMsg); });
      } else {
        fallbackCopy(text);
        showToast(okMsg);
      }
    }

