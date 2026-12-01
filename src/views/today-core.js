/* 28考研打卡 · v208 等价重构模块: src/views/today-core.js (原 index.html L3901-L4904) */
    // ==================== RENDER: TODAY CHECK-IN VIEW ====================
    function renderTodayView() {
      const rec = SCHEDULE_MAP[appState.selectedDate];
      if (!rec) return;
      try { v52RenderTodayPanel(); } catch (e) {}
      renderMissedTasksPanel();
      renderCustomTasksList();
      const qnEl = document.getElementById("quickNoteInput");
      if (qnEl) qnEl.value = (appState.quickNotes || {})[appState.selectedDate] || "";
      try { v57RenderQuickFiles(); } catch (e) {}

      const realToday = getRealTodayIso();
      const countdownBase = realToday <= EXAM_DAY_DATE ? realToday : appState.selectedDate;
      const daysLeft = Math.max(0, daysBetween(countdownBase, EXAM_DAY_DATE));

      document.getElementById("headerCountdownText").textContent = `距28初试 ${daysLeft} 天`;
      document.getElementById("kpiCountdown").textContent = daysLeft;

      // Dynamic banner (pre-start or milestone)
      const banner = document.getElementById("todayBanner");
      if (rec.milestone) {
        banner.className = "rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium flex items-center justify-between gap-2 bg-[#78350F] text-white shadow-sm";
        banner.innerHTML = `<span class="flex items-center gap-2"><span>★ 里程碑日：</span><strong>${escapeHtml(rec.milestone)}</strong></span><span class="text-xs text-blue-200 tabular-nums">${rec.date}</span>`;
      } else if (realToday < FIRST_DATE && appState.selectedDate === FIRST_DATE) {
        const diff = daysBetween(realToday, FIRST_DATE);
        banner.className = "rounded-xl px-4 py-2.5 text-xs sm:text-sm font-medium flex items-center justify-between gap-2 bg-amber-50 text-amber-900 border border-amber-200";
        banner.innerHTML = `<span>距离 Day 1（2026-11-23）开跑还有 ${diff} 天，当前已自动定位至 Day 1 预览。</span><span class="text-xs font-semibold">加油！</span>`;
      } else {
        banner.className = "hidden";
      }

      // Header fields
      document.getElementById("datePickerInput").value = rec.date;
      const _v162Lbl = document.getElementById("v162DatePickerLabel"); if (_v162Lbl) _v162Lbl.textContent = rec.date.replace(/-/g, "/");
      document.getElementById("todayDayBadge").textContent = `Day ${rec.day} / 391 · ${rec.weekday}`;
      document.getElementById("todayPhaseBadge").textContent = rec.phase;
      const examFlag = document.getElementById("todayExamFlag");
      if (rec.is_exam_day) {
        examFlag.classList.remove("hidden");
        examFlag.classList.add("inline-flex");
      } else {
        examFlag.classList.add("hidden");
        examFlag.classList.remove("inline-flex");
      }

      // Progress & KPIs
      const prog = getDayProgress(rec.date);
      const stats = computeStats();
      document.getElementById("kpiTodayPct").textContent = `${prog.pct}%`;
      document.getElementById("kpiTodayCount").textContent = `${prog.done}/${prog.total}`;
      document.getElementById("kpiStreak").textContent = stats.streak;
      document.getElementById("kpiTotalDays").textContent = stats.partialOrFullDays;
      document.getElementById("todayProgressBar").style.width = `${prog.pct}%`;
      document.getElementById("navTodayBadge").textContent = `${prog.pct}%`;
      document.getElementById("navMistakeBadge").textContent = appState.mistakes.length;

      document.getElementById("todayScheduleMeta").textContent = rec.notes ? `课表 / 备注：${rec.notes}` : "全天无课 · 24小时制加量推进";
      document.getElementById("todayWeekLabel").textContent = rec.week;
      try { v65RenderRest(); } catch (e) {}
      try { v65RenderWeeklyRest(); } catch (e) {}
      try { v66RenderLoad(); } catch (e) {}
      try { v66RenderPool(); } catch (e) {}

      const polTag = document.getElementById("politicsHintTag");
      if (rec.has_politics) polTag.classList.remove("hidden");
      else polTag.classList.add("hidden");

      // Live current time-slot banner (only when viewing real today)
      const liveInfo = getLiveSlotInfo(rec);
      const nowBanner = document.getElementById("nowPlayingBanner");
      if (liveInfo && liveInfo.activeTask && liveInfo.activeInterval) {
        const t = liveInfo.activeTask;
        const iv = liveInfo.activeInterval;
        const totalM = Math.max(1, iv.end - iv.start);
        const elapsedM = Math.max(0, liveInfo.nowMin - iv.start);
        const remainM = Math.max(0, iv.end - liveInfo.nowMin);
        const pct = Math.min(100, Math.round((elapsedM / totalM) * 100));
        nowBanner.className = "rounded-2xl border border-amber-300/90 bg-gradient-to-r from-amber-50 via-white to-blue-50/60 p-3.5 sm:p-4 shadow-xs space-y-2";
        nowBanner.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <span class="relative flex h-2.5 w-2.5 shrink-0">
                <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
              </span>
              <span class="text-xs font-bold text-amber-800">正在进行中 · ${liveInfo.clockStr}</span>
              <span class="px-2 py-0.5 rounded-md bg-amber-600 text-white text-[11px] font-semibold">${escapeHtml(t.subject)}</span>
            </div>
            <span class="text-xs font-semibold text-[#78350F] tabular-nums">本时段剩余 ${fmtRemainMin(remainM)}</span>
            <button type="button" data-v76-jump="${t.id}" class="px-2 py-0.5 rounded-md bg-white/80 border border-amber-300 text-[11px] font-semibold text-amber-800 hover:bg-white">直达本时段 ↓</button>
          </div>
          <div class="text-xs sm:text-sm font-bold text-slate-800 leading-snug">${escapeHtml(t.title)}</div>
          <div class="h-1.5 w-full rounded-full bg-amber-100 overflow-hidden">
            <div class="h-full rounded-full bg-amber-500 transition-all duration-500" style="width: ${pct}%"></div>
          </div>
        `;
      } else if (liveInfo && liveInfo.nextTask) {
        const waitM = Math.max(1, liveInfo.nextStart - liveInfo.nowMin);
        nowBanner.className = "rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2 text-xs";
        nowBanner.innerHTML = `
          <span class="text-slate-600">☕ 当前为休息 / 过渡时段（<strong class="tabular-nums text-[#78350F]">${liveInfo.clockStr}</strong>）</span>
          <span class="font-semibold text-[#78350F]">下一项：${escapeHtml(liveInfo.nextTask.subject)}（${fmtRemainMin(waitM)}后开始）</span>
          <button type="button" data-v76-jump="${liveInfo.nextTask.id}" class="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800 hover:bg-amber-100">直达下一项 ↓</button>
        `;
      } else {
        nowBanner.className = "hidden";
        nowBanner.innerHTML = "";
      }

      // Render 24h timeline cards
      const container = document.getElementById("timelineContainer");
      const dayChecks = appState.checkins[rec.date] || {};
      const dayExams = appState.exams[rec.date] || {};

      const visibleTasks = rec.tasks.filter(t => v65SkippedList(rec.date).indexOf(t.id) === -1);
      const v65CoreTasks = visibleTasks.filter(t => v65Tier(t) === "core");
      const v65ExtraTasks = visibleTasks.filter(t => v65Tier(t) !== "core");
      const v65Stat = arr => {
        let done = 0, hours = 0;
        arr.forEach(t => {
          if ((dayChecks[t.id] || {}).done) done++;
          hours += v65DurH(t.duration);
        });
        return { done: done, total: arr.length, hours: hours };
      };
      const v65CoreStat = v65Stat(v65CoreTasks);
      const v65ExtraStat = v65Stat(v65ExtraTasks);
      let v65TimelineHtml = visibleTasks.map(task => {
        const st = getSubjectStyle(task);
        const tier = v65Tier(task);
        const ck = dayChecks[task.id] || { done: false, actualHours: "", note: "", segments: [] };
        const segLabels = parseSegmentLabels(task.time_range);
        const isSplit = segLabels.length >= 2;
        const segStates = isSplit
          ? segLabels.map((_, idx) => (Array.isArray(ck.segments) && ck.segments[idx] !== undefined ? Boolean(ck.segments[idx]) : Boolean(ck.done)))
          : [];
        const segDoneCount = isSplit ? segStates.filter(Boolean).length : 0;
        const examRec = dayExams[task.id];
        const movedRec = ((appState.planMoves || {})[rec.date] || {})[task.id];
        const cfForTask = v29ConflictsForDay(rec.date).filter(c => c.taskId === task.id);
        let moveSuggestHtml = "";
        if (movedRec && !cfForTask.length) {
          moveSuggestHtml = `<div class="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border" style="color:#0369A1;background:#F0F9FF;border-color:#BAE6FD">⇄ 已调时段（原 ${escapeHtml(movedRec.from)}）<button type="button" data-action="move-back" data-task-id="${task.id}" class="px-2 py-0.5 rounded-md border bg-white hover:opacity-80" style="border-color:#7DD3FC;color:#0369A1">恢复原时段</button></div>`;
        } else if (cfForTask.length && !ck.done) {
          const sug = v32SuggestMove(rec.date, task.id);
          const overlapMin = cfForTask.reduce((acc, c) => acc + Math.max(0, c.oe - c.os), 0);
          const overlapText = overlapMin >= 60 ? `${(overlapMin / 60).toFixed(1)}h` : `${overlapMin}分钟`;
          const canShift = ["math", "signal", "english", "politics"].includes(task.id) && !task.is_exam;
          moveSuggestHtml = `
            <div class="v117-conflict-box">
              <div class="v117-conflict-title">
                <span class="v117-conflict-badge">🚨 时段冲突</span>
                <span>与${cfForTask[0].kind === "plan" ? "计划" : "临时"}「${escapeHtml(cfForTask[0].ct.title)}」(${escapeHtml(cfForTask[0].ct.timeRange)}) 重叠 ${overlapText}</span>
              </div>
              <div class="v117-conflict-actions">
                ${sug ? `<button type="button" data-action="conflict-move" data-task-id="${task.id}" data-to="${escapeHtml(sug)}" class="v117-btn-primary">✨ 自动改到空闲时段 (${escapeHtml(sug)})</button>` : ""}
                <button type="button" data-action="conflict-custom-toggle" data-task-id="${task.id}" class="v117-btn-sec">🕒 自选时段</button>
                ${canShift ? `<button type="button" data-action="shift-task" data-task-id="${task.id}" class="v117-btn-sec">⇥ 顺延到改天</button>` : ""}
                <button type="button" data-action="skip-task" data-task-id="${task.id}" class="v117-btn-sec">⏭ 移走今日</button>
                <button type="button" data-action="conflict-dismiss" data-task-id="${task.id}" class="v117-btn-ghost">忽略</button>
                ${movedRec ? `<button type="button" data-action="move-back" data-task-id="${task.id}" class="v117-btn-ghost">恢复原时段</button>` : ""}
              </div>
              <div class="v117-custom-editor hidden" data-conflict-editor="${task.id}">
                <input type="text" autocomplete="off" data-conflict-input="${task.id}" value="${escapeHtml(task.time_range || "")}" placeholder="如 10:15-12:15 / 20:30-22:30" class="v117-custom-input" />
                <button type="button" data-action="conflict-custom-save" data-task-id="${task.id}" class="v117-btn-primary">确认修改</button>
                <button type="button" data-action="conflict-custom-toggle" data-task-id="${task.id}" class="v117-btn-ghost">取消</button>
              </div>
            </div>`;
        }
        const isLiveNow = Boolean(liveInfo && liveInfo.activeTask && liveInfo.activeTask.id === task.id);
        const lm = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/.exec(task.time_range || "");
        const liveS = lm ? (+lm[1] * 60 + +lm[2]) : null;
        const liveE = lm ? (+lm[3] * 60 + +lm[4]) : null;

        let splitSegmentsHtml = "";
        if (isSplit) {
          splitSegmentsHtml = `
            <div class="mt-2.5 flex flex-wrap items-center gap-2">
              <span class="text-[11px] font-semibold text-slate-500">分段打卡：</span>
              ${segLabels.map((lbl, idx) => {
                const checked = segStates[idx];
                return `
                  <label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition tabular-nums ${checked ? "bg-amber-50 border-amber-400 text-amber-800" : "bg-slate-50 border-slate-200 text-slate-700 hover:border-[#78350F]/40"}">
                    <input type="checkbox" data-action="toggle-segment" data-task-id="${task.id}" data-seg-idx="${idx}" data-seg-total="${segLabels.length}" ${checked ? "checked" : ""}
                      class="w-3.5 h-3.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer" />
                    <span>时段${idx + 1} · ${escapeHtml(lbl)}</span>
                  </label>
                `;
              }).join("")}
            </div>
          `;
        }
        const doneClass = ck.done
          ? "bg-amber-50/40 border-amber-200/80"
          : cfForTask.length
            ? "v117-conflict-card"
            : isLiveNow
              ? "bg-amber-50/25 border-amber-400 ring-2 ring-amber-500/20"
              : "bg-white border-slate-200/80";

        let examExtraHtml = "";
        if (task.is_exam) {
          const scoreBadge = (examRec && examRec.score !== null && examRec.score !== undefined && examRec.score !== "")
            ? (() => {
                const sc = Number(examRec.score);
                const maxSc = getExamMaxScore(task.id, dayData.date);
                const pct = ((sc / maxSc) * 100).toFixed(1);
                const pass = sc >= maxSc * ((task.id === "politics" || task.id === "english") ? 0.75 : 0.85);
                return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${pass ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}">已考 ${sc}/${maxSc} (${pct}%)${pass ? " · 达标" : ""}</span>`;
              })()
            : "";
          examExtraHtml = `
            <div class="mt-2.5 flex flex-wrap items-center gap-2">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#78350F] text-white text-[11px] font-semibold">
                3小时标准考卷
              </span>
              ${scoreBadge}
              <button type="button" data-action="launch-exam" data-date="${rec.date}" data-subject="${task.id}" data-slot="${escapeHtml(task.exam_slot_hint)}"
                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#78350F] border border-[#FDE68A] text-xs font-semibold transition">
                启动180分钟计时 &amp; 录分 →
              </button>
              ${typeof window.__v152DualLockBtnsHtml === "function" ? window.__v152DualLockBtnsHtml(rec.date, task.id) : ""}
              ${v43UpBtn(rec.date, task.id)}
              ${v42PillsHtml(rec.date, task.id)}
              ${v42BtnsHtml(rec.date, task.id, true)}
            </div>
          `;
        }

        let leisureHtml = "";
        if (task.id === "english" && task.has_leisure) {
          leisureHtml = `
            <div class="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50/90 border border-amber-200/80 text-[11px] text-[#B45309]">
              <span>📖 ${escapeHtml(task.leisure_note || "消遣泛读（纯读不写）")}</span>
              <span class="text-amber-600/80">· 轻量提示，不计入必交进度</span>
            </div>
          `;
        }

        return `<!--TIER:${tier}-->
          <article class="rounded-2xl border ${doneClass} ${st.bar} v85-task v85-task-${tier}${isLiveNow && !ck.done ? " v86-spotlight" : ""}${ck.done ? " v86-task-done" : ""} p-4 shadow-xs transition" data-task-id="${task.id}" data-live-start="${liveS}" data-live-end="${liveE}">
            <div class="flex items-start gap-3">
              <input type="checkbox" data-action="toggle-task" data-task-id="${task.id}" ${ck.done ? "checked" : ""}
                class="mt-1 w-5 h-5 rounded-md border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer shrink-0" />
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-xs sm:text-sm font-bold tabular-nums ${st.timeColor}">${escapeHtml(task.time_range)}</span>
                    <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold ${st.pillBg}">${escapeHtml(task.subject)}</span>
                    ${task.duration ? `<span class="text-[11px] text-slate-400 tabular-nums">${escapeHtml(task.duration)}</span>` : ""}
                    ${task.is_exam ? v58Chip(rec.date, task.id) : ""}
                  </div>
                  <span data-live-status="${task.id}" data-done="${ck.done ? 1 : 0}" class="inline-flex items-center gap-1 text-[11px] font-semibold ${ck.done ? "text-amber-700" : isLiveNow ? "px-2 py-0.5 rounded-full bg-amber-100 text-amber-800" : (isSplit && segDoneCount > 0) ? "px-2 py-0.5 rounded-full bg-amber-50 text-[#B45309]" : "text-slate-400"}">${ck.done ? '<span class="v86-mini-stamp">✓ 已完成</span>' : isLiveNow ? "● 正在进行中" : (isSplit && segDoneCount > 0) ? `已完成 ${segDoneCount}/${segLabels.length} 时段` : "待打卡"}</span>
                  ${(["math", "signal", "english", "politics"].includes(task.id)) && !task.is_exam ? `<button type="button" data-action="shift-task" data-task-id="${task.id}" class="shrink-0 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold" style="border-color:#BAE6FD;color:#0369A1;background:#F0F9FF" title="顺延后续日程或改期到指定日期">⇥ 顺延/改期</button>` : ""}
                  <button type="button" data-action="skip-task" data-task-id="${task.id}" class="shrink-0 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold" style="border-color:#E2E8F0;color:#94A3B8;background:#FFFFFF" title="今天做不了？移走它">⏭ 移走</button>
                </div>
                <div data-live-strip class="mt-1.5"></div>
                <div data-live-conflict class="mt-1"></div>
                ${moveSuggestHtml}

                <h3 class="mt-1.5 text-sm sm:text-[15px] font-bold ${ck.done ? "line-through text-slate-400" : "text-slate-800"} leading-snug">
                  ${escapeHtml(task.title)}
                </h3>
                ${task.detail ? `<p class="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">${escapeHtml(task.detail)}</p>` : ""}

                ${splitSegmentsHtml}
                ${examExtraHtml}
                ${leisureHtml}
                <div class="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" data-action="quick-start" data-task-id="${task.id}" data-range="${escapeHtml(task.time_range)}" data-subject-label="${escapeHtml(task.subject)}"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition border hover:opacity-80" style="background:#E0F2FE;color:#0369A1;border-color:#7DD3FC">▶ 一键开始计时</button>
                  <button type="button" onclick="window.__v192OpenTaskGuidePdf && window.__v192OpenTaskGuidePdf('${escapeHtml(rec.date)}','${escapeHtml(task.id)}')"
                    class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition border hover:opacity-80" style="background:#FEF7D6;color:#786010;border-color:#E8D174">📄 今日学习指南 PDF</button>
                </div>

                <!-- Actual Hours & Personal Note Inline Controls -->
                <div class="mt-3 pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div class="sm:col-span-4 flex items-center gap-1.5">
                    <span class="text-[11px] text-slate-400 shrink-0">实际耗时</span>
                    <input type="text" data-action="task-hours" data-task-id="${task.id}" value="${escapeHtml(ck.actualHours)}"
                      placeholder="${escapeHtml(task.duration || '如 4.5h')}"
                      class="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#78350F]/30" />
                  </div>
                  <div class="sm:col-span-8 flex items-center gap-1.5">
                    <span class="text-[11px] text-slate-400 shrink-0">个人备注</span>
                    <input type="text" data-action="task-note" data-task-id="${task.id}" value="${escapeHtml(ck.note)}"
                      placeholder="微调进度、卡壳题号或心得..."
                      class="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#78350F]/30" />
                  </div>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join("");
      const v65CoreLabel = v65SubjectSummary(v65CoreTasks, "主线任务");
      const v65ExtraLabel = v65SubjectSummary(v65ExtraTasks, "有余力再做");
      v65TimelineHtml = v65TimelineHtml
        .replace(/<!--TIER:core-->/, v65GroupHeader("core", v65CoreStat.done, v65CoreStat.total, v65CoreStat.hours, 0, v65CoreLabel))
        .replace(/<!--TIER:extra-->/, v65GroupHeader("extra", v65ExtraStat.done, v65ExtraStat.total, v65ExtraStat.hours, 0, v65ExtraLabel));
      v86RenderGate(v65CoreStat, v65ExtraStat, visibleTasks, v65CoreTasks, v65ExtraTasks);
      container.innerHTML = v99TopShiftRestoreHtml(rec.date) + v65TimelineHtml;
      container.classList.toggle("v86-has-live", container.querySelectorAll(".v86-spotlight").length > 0);
      liveTick();

      renderInlineReviewPanel();
      if (typeof syncAllReviewExpandHeights === "function") syncAllReviewExpandHeights();
    }

    // ==================== RENDER: INLINE 3-COLUMN REVIEW PANEL ====================
    function renderInlineReviewPanel() {
      if (!document.getElementById("reviewPanelDate")) return;
      const rec = SCHEDULE_MAP[appState.selectedDate];
      if (!rec) return;
      document.getElementById("reviewPanelDate").textContent = `${rec.date} (${rec.weekday})`;

      const baseSubs = rec.has_politics
        ? ["英语", "考研数学", "西大844信号", "考研政治"]
        : ["英语", "考研数学", "西大844信号"];
      const extraSubs = [];
      (rec.tasks || []).forEach(t => {
        const s = String((t && t.subject) || "").trim();
        if (!s || s === "晚间日清复盘" || s === "英语" || s === "考研数学" || s === "西大844信号与系统" || s === "西大844信号" || s === "考研政治") return;
        if (!extraSubs.includes(s)) extraSubs.push(s);
      });
      const subjects = extraSubs.concat(baseSubs);
      if (!subjects.includes(appState.activeReviewSubject)) {
        appState.activeReviewSubject = extraSubs[0] || "考研数学";
      }

      const tabContainer = document.getElementById("reviewSubjectTabs");
      tabContainer.innerHTML = subjects.map(sub => {
        const active = sub === appState.activeReviewSubject;
        const dayRev = (appState.reviews[rec.date] && appState.reviews[rec.date][sub]) || {};
        const hasContent = Boolean(dayRev.knowledge || dayRev.errors || dayRev.methods || dayRev.aiSummary);
        return `
          <button type="button" data-review-subject="${sub}"
            class="review-sub-btn px-3 py-1.5 rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 ${active ? "bg-[#78350F] text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}">
            <span>${sub}</span>
            ${hasContent ? `<span class="w-1.5 h-1.5 rounded-full ${active ? "bg-amber-300" : "bg-amber-500"}"></span>` : ""}
          </button>
        `;
      }).join("");

      const cur = (appState.reviews[rec.date] && appState.reviews[rec.date][appState.activeReviewSubject]) || {
        knowledge: "", errors: "", methods: ""
      };
      document.getElementById("revKnowledge").value = cur.knowledge || "";
      document.getElementById("revErrors").value = cur.errors || "";
      document.getElementById("revMethods").value = cur.methods || "";
      const aiRawEl = document.getElementById("revAiRawSummary");
      if (aiRawEl) aiRawEl.value = cur.aiSummary || "";
      renderReviewAttachments();
    }

    async function renderReviewAttachments() {
      const cols = ["knowledge", "errors", "methods"];
      const d = appState.selectedDate;
      const sub = appState.activeReviewSubject;
      for (const col of cols) {
        const key = `review__${d}__${sub}__${col}`;
        const box = document.getElementById(`revFiles-${col}`);
        if (!box) continue;
        const files = await getExamFiles(key);
        if (files.length === 0) {
          box.innerHTML = "";
          continue;
        }
        box.innerHTML = `<div class="text-[10px] font-semibold text-slate-400 tabular-nums">${sub} · 附件 ${files.length}</div>` + files.map(f => {
          const isImg = f.mime && f.mime.startsWith("image/");
          return `
            <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px]">
              <button type="button" data-rev-view-key="${escapeHtml(key)}" data-rev-view-id="${f.id}" class="flex items-center gap-1.5 min-w-0 text-left text-[#78350F] hover:underline font-medium">
                ${isImg ? `<img src="${f.dataUrl}" alt="" class="w-6 h-6 rounded object-cover border border-slate-200 shrink-0" />` : `<i data-lucide="file-text" class="w-3.5 h-3.5 text-[#78350F] shrink-0"></i>`}
                <span class="truncate">${escapeHtml(f.name)}</span>
              </button>
              <button type="button" data-rev-del-id="${f.id}" class="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-[#B91C1C] shrink-0" aria-label="删除附件">
                <i data-lucide="x" class="w-3 h-3"></i>
              </button>
            </div>
          `;
        }).join("");
      }
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
      try { v60RenderRevSummary(); } catch (e) {}
      v49RenderExamSummary();
    }

    function saveInlineReviewField() {
      const d = appState.selectedDate;
      const sub = appState.activeReviewSubject;
      if (!appState.reviews[d]) appState.reviews[d] = {};
      const aiRawEl = document.getElementById("revAiRawSummary");
      appState.reviews[d][sub] = {
        knowledge: document.getElementById("revKnowledge").value,
        errors: document.getElementById("revErrors").value,
        methods: document.getElementById("revMethods").value,
        aiSummary: aiRawEl ? aiRawEl.value : ((appState.reviews[d][sub] && appState.reviews[d][sub].aiSummary) || "")
      };
      saveState();
      renderInlineReviewPanelDotsOnly();
    }

    function renderInlineReviewPanelDotsOnly() {
      const d = appState.selectedDate;
      document.querySelectorAll(".review-sub-btn").forEach(btn => {
        const sub = btn.dataset.reviewSubject;
        const r = (appState.reviews[d] && appState.reviews[d][sub]) || {};
        const has = Boolean(r.knowledge || r.errors || r.methods);
        const dot = btn.querySelector("span.rounded-full");
        if (has && !dot) {
          const s = document.createElement("span");
          s.className = `w-1.5 h-1.5 rounded-full ${sub === appState.activeReviewSubject ? "bg-amber-300" : "bg-amber-500"}`;
          btn.appendChild(s);
        } else if (!has && dot) {
          dot.remove();
        }
      });
    }

    // ==================== V66 待补池 / 负荷监测 / 本周复盘 ====================
    function v66ISO(d) { return d.getFullYear() + "-" + v65Pad2(d.getMonth() + 1) + "-" + v65Pad2(d.getDate()); }
    function v66AddDays(date, n) { const d = new Date(date + "T00:00:00"); d.setDate(d.getDate() + n); return v66ISO(d); }
    function v66PoolList() { return Array.isArray(appState.makeupPool) ? appState.makeupPool : []; }
    function v66DayPlannedHours(date) {
      const rec = SCHEDULE_MAP[date];
      if (!rec) return 0;
      const sk = v65SkippedList(date);
      return (rec.tasks || []).filter(t => sk.indexOf(t.id) === -1).reduce((a, t) => a + v65DurH(t.duration), 0);
    }
    function v66DayActualHours(date) {
      const rec = SCHEDULE_MAP[date];
      if (!rec) return 0;
      const ck = appState.checkins[date] || {};
      let h = 0;
      (rec.tasks || []).forEach(t => {
        const st = ck[t.id] || {};
        const num = parseFloat(String(st.actualHours || "").replace(/[^0-9.]/g, ""));
        if (!isNaN(num) && num > 0) h += num;
        else if (st.done) h += v65DurH(t.duration);
      });
      return h;
    }
    function v66AddToPool(date, tid) {
      const rec = SCHEDULE_MAP[date];
      if (!rec) return;
      const task = (rec.tasks || []).find(t => t.id === tid);
      if (!task) return;
      const pool = v66PoolList().slice();
      if (pool.some(p => p.date === date && p.tid === tid)) return;
      pool.push({ id: "mk_" + date.replace(/-/g, "") + "_" + tid, date: date, tid: tid, subject: task.subject || "", title: task.title || "", detail: task.detail || "", duration: task.duration || "", timeRange: task.time_range || "" });
      appState.makeupPool = pool;
    }
    function v66DropPoolDay(date) {
      appState.makeupPool = v66PoolList().filter(p => p.date !== date);
    }
    function v66DelPool(id) {
      appState.makeupPool = v66PoolList().filter(p => p.id !== id);
      saveState();
      v66RenderPool();
      showToast("已从待补池移除");
    }
    function v66PickMakeupDate(fromDate) {
      let best = "", bestH = 1e9;
      for (let i = 1; i <= 60; i++) {
        const d = v66AddDays(fromDate, i);
        if (!SCHEDULE_MAP[d]) continue;
        if (v65IsWeeklyRest(d) || v65IsRestDay(d)) continue;
        const h = v66DayPlannedHours(d);
        if (h <= 8.6 && h > 0) return { date: d, hours: h };
        if (h > 0 && h < bestH) { bestH = h; best = d; }
      }
      return best ? { date: best, hours: bestH } : null;
    }
    function v66AssignPool(id, target) {
      const pool = v66PoolList();
      const item = pool.find(p => p.id === id);
      if (!item) return;
      const date = target || (v66PickMakeupDate(item.date) || {}).date || "";
      if (!date) { showToast("没找到合适的补位日"); return; }
      if (!appState.customTasks) appState.customTasks = {};
      if (!Array.isArray(appState.customTasks[date])) appState.customTasks[date] = [];
      appState.customTasks[date].push({ id: "ctmk_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), subject: "补做", title: "【补做】" + item.title, timeRange: "", duration: item.duration, done: false, fromDate: item.date });
      appState.makeupPool = pool.filter(p => p.id !== id);
      saveState();
      v66RenderPool();
      if (appState.selectedDate === date) renderTodayView();
      showToast("已排到 " + date + "，当天在临时任务里打卡");
    }
    function v66RenderPool() {
      const box = document.getElementById("v66PoolCard");
      if (!box) return;
      const pool = v66PoolList();
      if (!pool.length) { box.classList.add("hidden"); box.innerHTML = ""; return; }
      box.classList.remove("hidden");
      box.className = "v17-card rounded-2xl border p-3.5 shadow-sm space-y-2.5";
      box.style.background = "#FFFBEB";
      box.style.borderColor = "#FDE68A";
      const rec = v66PickMakeupDate(appState.selectedDate);
      const recTxt = rec ? rec.date + "（计划 " + (Math.round(rec.hours * 10) / 10) + "h）" : "暂无空档";
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2">'
        + '<span class="text-xs font-bold" style="color:#78350F">📌 待补池 · ' + pool.length + ' 项</span>'
        + '<span class="text-[11px] font-semibold" style="color:#B45309">推荐补位：' + recTxt + '</span></div>'
        + pool.map(p => '<div class="rounded-xl bg-white/80 border border-amber-200/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2">'
          + '<div class="min-w-0"><div class="text-[11px] font-semibold" style="color:#B45309">原 ' + p.date + ' · ' + escapeHtml(p.subject) + (p.duration ? " · " + escapeHtml(p.duration) : "") + '</div>'
          + '<div class="text-xs font-bold text-slate-800 truncate">' + escapeHtml(p.title) + '</div></div>'
          + '<div class="flex items-center gap-1.5 shrink-0">'
          + '<button type="button" data-v66-pool="' + p.id + '" data-v66-target="' + (rec ? rec.date : "") + '" class="px-2.5 py-1 rounded-lg text-white text-[11px] font-semibold" style="background:#0891B2">排到推荐日</button>'
          + '<button type="button" data-v66-pool="' + p.id + '" data-v66-target="' + appState.selectedDate + '" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold" style="border-color:#BAE6FD;color:#0369A1;background:#F0F9FF">补到今天</button>'
          + '<button type="button" data-v66-delpool="' + p.id + '" class="px-2 py-1 rounded-lg text-[11px] text-slate-500 hover:bg-slate-100">删除</button>'
          + '</div></div>').join("");
    }
    function v66HeavyStreak(endDate) {
      let n = 0;
      for (let i = 0; i < 90; i++) {
        const d = v66AddDays(endDate, -i);
        if (!SCHEDULE_MAP[d]) break;
        if (v65IsRestDay(d)) break;
        if (v66DayPlannedHours(d) >= 11) n++;
        else break;
      }
      return n;
    }
    function v66RenderLoad() {
      const box = document.getElementById("v66LoadCard");
      if (!box) return;
      const days = [];
      for (let i = 6; i >= 0; i--) days.push(v66AddDays(appState.selectedDate, -i));
      let planH = 0, actH = 0, coreDone = 0, coreTot = 0;
      days.forEach(d => {
        const rec = SCHEDULE_MAP[d];
        if (!rec) return;
        planH += v66DayPlannedHours(d);
        actH += v66DayActualHours(d);
        const sk = v65SkippedList(d);
        (rec.tasks || []).forEach(t => {
          if (sk.indexOf(t.id) !== -1) return;
          if (v65Tier(t) !== "core") return;
          coreTot++;
          if (((appState.checkins[d] || {})[t.id] || {}).done) coreDone++;
        });
      });
      const heavy = v66HeavyStreak(appState.selectedDate);
      const rest = v65IsRestDay(appState.selectedDate);
      const maxH = Math.max(12, ...days.map(d => v66DayPlannedHours(d)));
      const advice = heavy >= 3 && !rest
        ? "连续 " + heavy + " 天计划 ≥11h，建议今天直接设休整，只做保底。"
        : heavy >= 3 && rest ? "已处于休整保底，保持。" : "负荷正常：先把今日保底主线做完，加分项有余力再说。";
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2">'
        + '<span class="text-xs font-bold" style="color:#0369A1">📈 负荷监测 · 近 7 天</span>'
        + '<span class="px-2 py-0.5 rounded-md text-[11px] font-bold" style="background:' + (heavy >= 3 ? "#FEF3C7" : "#E0F2FE") + ';color:' + (heavy >= 3 ? "#78350F" : "#0369A1") + '">连续≥11h ' + heavy + ' 天</span></div>'
        + '<div class="grid grid-cols-3 gap-2 text-center">'
        + '<div class="rounded-xl bg-white/80 py-1.5"><div class="text-[10px] text-slate-500">计划总时长</div><div class="text-base font-extrabold tabular-nums" style="color:#0369A1">' + (Math.round(planH * 10) / 10) + 'h</div></div>'
        + '<div class="rounded-xl bg-white/80 py-1.5"><div class="text-[10px] text-slate-500">实际打卡</div><div class="text-base font-extrabold tabular-nums" style="color:#0891B2">' + (Math.round(actH * 10) / 10) + 'h</div></div>'
        + '<div class="rounded-xl bg-white/80 py-1.5"><div class="text-[10px] text-slate-500">保底完成</div><div class="text-base font-extrabold tabular-nums" style="color:#0369A1">' + coreDone + '/' + coreTot + '</div></div>'
        + '</div>'
        + '<div class="flex items-end gap-1 h-10 px-0.5">' + days.map(d => {
            const h = v66DayPlannedHours(d);
            const bh = Math.max(3, Math.round((h / maxH) * 38));
            return '<div class="flex-1 flex flex-col items-center justify-end gap-0.5"><div class="w-full rounded-t" style="height:' + bh + 'px;background:' + (h >= 11 ? "#7DD3FC" : "#BAE6FD") + '" title="' + d + ' 计划 ' + (Math.round(h * 10) / 10) + 'h"></div><span class="text-[9px] text-slate-400">' + d.slice(8) + '</span></div>';
          }).join("") + '</div>'
        + '<div class="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold" style="color:#B45309">'
        + '<span>' + advice + '</span>'
        + (heavy >= 3 && !rest ? '<button type="button" data-v66-rest="1" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold" style="border-color:#FDE68A;background:#FEF3C7;color:#78350F">设为休整</button>' : "")
        + '</div>';
    }
    function v66WeekRange(date) {
      const d = new Date(date + "T00:00:00");
      const dow = (d.getDay() + 6) % 7;
      const s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow);
      const e = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
      return { start: v66ISO(s), end: v66ISO(e) };
    }
    function v66RenderWeekReview() {
      const box = document.getElementById("v66WeekCard");
      if (!box) return;
      const rg = v66WeekRange(appState.selectedDate);
      let coreD = 0, coreT = 0, exD = 0, exT = 0, sk = 0, planH = 0, actH = 0, examN = 0, examSum = 0;
      for (let d = rg.start; d <= rg.end; d = v66AddDays(d, 1)) {
        const rec = SCHEDULE_MAP[d];
        if (!rec) continue;
        planH += v66DayPlannedHours(d);
        actH += v66DayActualHours(d);
        sk += v65SkippedList(d).length;
        const ck = appState.checkins[d] || {};
        (rec.tasks || []).forEach(t => {
          if (v65SkippedList(d).indexOf(t.id) !== -1) return;
          const core = v65Tier(t) === "core";
          if (core) coreT++; else exT++;
          if ((ck[t.id] || {}).done) { if (core) coreD++; else exD++; }
        });
        Object.keys(appState.exams[d] || {}).forEach(s => {
          const e = appState.exams[d][s];
          if (e && e.score !== null && e.score !== "" && e.score !== undefined) { examN++; examSum += Number(e.score) || 0; }
        });
      }
      const poolN = v66PoolList().length;
      const coreRate = coreT ? Math.round(coreD / coreT * 100) : 0;
      const exRate = exT ? Math.round(exD / exT * 100) : 0;
      const avg = examN ? Math.round(examSum / examN) : 0;
      const tips = [];
      if (coreT && coreRate < 80) tips.push("保底完成率 " + coreRate + "%：下周把数学、信号固定在精力最好的两段，先做再做加分。");
      if (exT && exRate < 50) tips.push("加分项只完成 " + exRate + "%：每天最多留 2 项，其余直接移走，别硬撑。");
      if (v66HeavyStreak(appState.selectedDate) >= 3) tips.push("连续多天 ≥11h：固定周日休整，保底做完就收工。");
      if (poolN) tips.push("待补池还有 " + poolN + " 项：优先排到最近轻量日，别攒到下周。");
      if (examN && avg < 128) tips.push("本周试卷均分 " + avg + "：挑 2 道丢分最多的母题重算，不看答案。");
      if (!tips.length) tips.push("执行稳定：保持当前节奏，下周只微调加分项。");
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2">'
        + '<div><h2 class="text-sm font-bold" style="color:#0369A1">🧭 本周执行复盘</h2>'
        + '<p class="text-[11px] mt-0.5" style="color:#0E7490">' + rg.start + ' ~ ' + rg.end + ' · 自动汇总</p></div>'
        + '<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:#E0F2FE;color:#0369A1">待补 ' + poolN + ' 项 · 移走 ' + sk + ' 项</span></div>'
        + '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">'
        + '<div class="rounded-xl bg-white/80 py-2"><div class="text-[10px] text-slate-500">保底完成</div><div class="text-lg font-extrabold tabular-nums" style="color:#0369A1">' + coreRate + '%</div><div class="text-[10px] text-slate-400 tabular-nums">' + coreD + '/' + coreT + '</div></div>'
        + '<div class="rounded-xl bg-white/80 py-2"><div class="text-[10px] text-slate-500">加分完成</div><div class="text-lg font-extrabold tabular-nums" style="color:#0891B2">' + exRate + '%</div><div class="text-[10px] text-slate-400 tabular-nums">' + exD + '/' + exT + '</div></div>'
        + '<div class="rounded-xl bg-white/80 py-2"><div class="text-[10px] text-slate-500">计划 / 实际</div><div class="text-lg font-extrabold tabular-nums" style="color:#0369A1">' + (Math.round(planH * 10) / 10) + ' / ' + (Math.round(actH * 10) / 10) + 'h</div></div>'
        + '<div class="rounded-xl bg-white/80 py-2"><div class="text-[10px] text-slate-500">试卷均分</div><div class="text-lg font-extrabold tabular-nums" style="color:#B45309">' + (examN ? avg : "—") + '</div><div class="text-[10px] text-slate-400 tabular-nums">' + examN + ' 场</div></div>'
        + '</div>'
        + '<div class="rounded-xl bg-white/80 px-3 py-2 space-y-1">' + tips.slice(0, 3).map((t, i) => '<div class="text-[11px] font-semibold" style="color:#155E75">' + (i + 1) + '. ' + escapeHtml(t) + '</div>').join("") + '</div>';
    }


    // ==================== V67 降载 / 顺延链 / 计时回填 / 报名节点 ====================
    const V67_SIGNUP = [
      { k: "guide", label: "招生简章 · 专业目录发布", start: "2027-09-10", end: "2027-09-10", note: "核对西大 085401 科目代码与参考书是否变动" },
      { k: "pre", label: "预报名", start: "2027-09-24", end: "2027-09-27", note: "应届生可提前填信息，往届生留意户籍/工作证明" },
      { k: "formal", label: "正式报名（研招网）", start: "2027-10-05", end: "2027-10-25", note: "生成报名号后截图保存，检查报考点" },
      { k: "confirm", label: "网上确认 · 上传材料", start: "2027-11-01", end: "2027-11-05", note: "身份证、学历学籍、证件照，逾期不补" },
      { k: "ticket", label: "准考证下载打印", start: "2027-12-10", end: "2027-12-25", note: "多打两份，正反面不得涂写" },
      { k: "exam", label: "初试（预计 12/18 起，待官方确认）", start: "2027-12-18", end: "2027-12-19", note: "2027年12月18日：预计初试第一天，具体考试日期及科目安排以教育部和西南大学最终公布的官方通知为准。" }
    ];
    const V67_MATERIALS = [
      { k: "id", t: "身份证（有效期覆盖 2027-12-18）" },
      { k: "chsi", t: "学信网账号 + 学籍/学历在线验证报告" },
      { k: "photo", t: "电子证件照（白底、按报考点尺寸）" },
      { k: "pay", t: "报名号 / 缴费凭证截图" },
      { k: "file", t: "档案所在地、学习工作经历信息" },
      { k: "suda", t: "西大 085401 招生目录与复试科目截图" }
    ];
    function v67AutoDoneOn() { try { return localStorage.getItem("kaoyan28_autdone_v67") !== "0"; } catch (e) { return true; } }
    function v67InitTimerPref() {
      const el = document.getElementById("v67AutoDone");
      if (el) el.checked = v67AutoDoneOn();
    }
    function v67UnloadDay() {
      const d = appState.selectedDate;
      const rec = SCHEDULE_MAP[d];
      if (!rec) return;
      const sk = v65SkippedList(d);
      const extras = (rec.tasks || []).filter(t => v65Tier(t) === "extra" && t.id !== "review" && sk.indexOf(t.id) === -1);
      if (!extras.length) { showToast("今天没有可降载的加分项"); return; }
      if (!appState.skippedTasks) appState.skippedTasks = {};
      if (!Array.isArray(appState.skippedTasks[d])) appState.skippedTasks[d] = [];
      extras.forEach(t => {
        if (appState.skippedTasks[d].indexOf(t.id) === -1) appState.skippedTasks[d].push(t.id);
        try { v66AddToPool(d, t.id); } catch (e) {}
      });
      saveState();
      renderTodayView();
      showToast("已降载 " + extras.length + " 项，只留今日保底主线；底部可恢复");
    }
    function v99AddDaysIso(iso, delta) {
      const dt = new Date(iso + "T00:00:00");
      dt.setDate(dt.getDate() + delta);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const day = String(dt.getDate()).padStart(2, "0");
      return y + "-" + m + "-" + day;
    }
    function v99ComputeChainPreview(d, tid, maxSteps) {
      const rec = SCHEDULE_MAP[d];
      const task = rec ? (rec.tasks || []).find(t => t.id === tid) : null;
      if (!task) return { hops: [], overflow: null };
      let carry = { title: task.title, subject: task.subject || "", duration: task.duration || "", from: d };
      const hops = [];
      let lastFrom = d;
      const dates = SCHEDULE_DATA.map(x => x.date).filter(x => x > d);
      for (let i = 0; i < dates.length; i++) {
        const nd = dates[i];
        const r = SCHEDULE_MAP[nd];
        if (!r) continue;
        if (r.is_exam_day && (r.exam_subjects || []).indexOf(tid) !== -1) break;
        const own = (r.tasks || []).find(t => t.id === tid && !t.is_exam);
        if (!own) continue;
        if (hops.length >= maxSteps) break;
        hops.push({ toDate: nd, fromDate: carry.from, title: carry.title, subject: carry.subject || own.subject, duration: carry.duration, replacedTitle: own.title });
        lastFrom = nd;
        carry = { title: own.title, subject: own.subject || "", duration: own.duration || "", from: nd };
      }
      return { hops, overflow: { date: lastFrom, tid, subject: carry.subject, title: carry.title, duration: carry.duration } };
    }
    function v99TopShiftRestoreHtml(date) {
      const logs = Array.isArray(appState.shiftLogs) ? appState.shiftLogs.filter(x => x && x.originDate === date) : [];
      const skipped = v65SkippedList(date);
      if (!logs.length && !skipped.length) return "";
      let html = '<div class="mb-3 space-y-2">';
      logs.forEach(log => {
        const modeTxt = log.mode === "move" ? "改期" : "顺延";
        html += '<div class="rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs" style="background:#FFFBEB;border-color:#FCD34D">'
          + '<div class="min-w-0 flex-1">'
          + '<div class="text-xs font-bold text-[#92400E]">⏭️ 今日「' + escapeHtml(log.subject || log.tid) + '」已' + modeTxt + '</div>'
          + '<div class="text-[11px] text-[#78350F] mt-0.5">' + escapeHtml(log.summary || "") + '</div>'
          + '</div>'
          + '<div class="flex flex-wrap items-center gap-1.5 shrink-0">'
          + '<button type="button" data-action="undo-shift-log" data-log-id="' + escapeHtml(log.id) + '" class="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white hover:opacity-90" style="background:#D97706">↩️ 一键恢复原计划</button>'
          + '<button type="button" data-action="copy-shift-ai" data-log-id="' + escapeHtml(log.id) + '" class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold bg-white hover:bg-sky-50" style="border-color:#7DD3FC;color:#0369A1">📋 复制给AI同步推送</button>'
          + '</div></div>';
      });
      const loggedTids = new Set(logs.map(x => x.tid));
      const otherSkipped = skipped.filter(tid => !loggedTids.has(tid));
      if (otherSkipped.length) {
        html += '<div class="rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2" style="background:#F0F9FF;border-color:#7DD3FC">'
          + '<span class="text-xs font-semibold text-[#0369A1]">⏭️ 今日已移走/顺延 ' + otherSkipped.length + ' 项任务（可在此直接还原）</span>'
          + '<button type="button" data-action="restore-skipped" class="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white hover:opacity-90" style="background:#0284C7">↩️ 恢复本日任务</button>'
          + '</div>';
      }
      html += '</div>';
      return html;
    }
    function v99UndoShiftLog(logId, silent) {
      if (!Array.isArray(appState.shiftLogs)) return;
      const idx = appState.shiftLogs.findIndex(x => x && x.id === logId);
      if (idx === -1) return;
      const log = appState.shiftLogs[idx];
      // 1) Remove generated customTasks
      if (appState.customTasks && Array.isArray(log.createdCustomIds)) {
        log.createdCustomIds.forEach(item => {
          const arr = appState.customTasks[item.date];
          if (Array.isArray(arr)) {
            appState.customTasks[item.date] = arr.filter(ct => ct && ct.id !== item.id);
          }
        });
      }
      // 2) Remove skippedTasks entries added by this shift
      if (appState.skippedTasks && Array.isArray(log.skippedPairs)) {
        log.skippedPairs.forEach(sp => {
          const arr = appState.skippedTasks[sp.date];
          if (Array.isArray(arr)) {
            appState.skippedTasks[sp.date] = arr.filter(t => t !== sp.tid);
            if (!appState.skippedTasks[sp.date].length) delete appState.skippedTasks[sp.date];
          }
        });
      }
      // 3) Remove makeupPool tail item
      if (log.makeupId && Array.isArray(appState.makeupPool)) {
        appState.makeupPool = appState.makeupPool.filter(m => m && m.id !== log.makeupId);
      }
      appState.shiftLogs.splice(idx, 1);
      if (!silent) {
        saveState();
        renderTodayView();
        showToast("已完整恢复「" + (log.subject || log.tid) + "」原计划（含后续受影响日期）");
      }
    }
    function v99CopyShiftAiPrompt(logId) {
      const log = (appState.shiftLogs || []).find(x => x && x.id === logId);
      if (!log) return;
      const text = log.mode === "move"
        ? "【考研打卡计划同步指令】我把 " + log.originDate + " 的「" + log.subject + "」（" + log.title + "）改期到了 " + log.targetDate + "（" + (log.summary || "") + "）。请帮我同步更新 Gemini 笔记本里的总控表和对应的定时推送，后续推送按最新计划发。"
        : "【考研打卡计划同步指令】我把 " + log.originDate + " 的「" + log.subject + "」（" + log.title + "）做了按科链式顺延：" + (log.summary || "") + "。请帮我同步更新 Gemini 笔记本里的总控表和对应的定时推送，后续推送按最新计划发。";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast("已复制同步指令！直接粘贴发给 AI 即可更新推送")).catch(() => { prompt("请复制以下同步指令发给 AI：", text); });
      } else {
        prompt("请复制以下同步指令发给 AI：", text);
      }
    }
    function v67ShiftTask(tid) {
      const d = appState.selectedDate;
      const rec = SCHEDULE_MAP[d];
      if (!rec) return;
      const task = (rec.tasks || []).find(t => t.id === tid);
      if (!task) return;
      if (task.is_exam) { showToast("考卷日不支持顺延"); return; }
      const sk = v65SkippedList(d);
      if (sk.indexOf(tid) !== -1) { showToast("该项已移走，可在顶部恢复"); return; }
      v99OpenShiftModal(d, tid, task);
    }
    function v99OpenShiftModal(d, tid, task) {
      const old = document.getElementById("v99ShiftModal");
      if (old) old.remove();
      const tomorrow = v99AddDaysIso(d, 1);
      const dayAfter = v99AddDaysIso(d, 2);
      const sunday = (typeof v65WeekRestDate === "function") ? v65WeekRestDate(d) : v99AddDaysIso(d, 3);
      let mode = "chain";
      let steps = 3;
      let toPool = true;
      let targetDate = tomorrow;
      let targetTime = task.time_range || "";

      const overlay = document.createElement("div");
      overlay.id = "v99ShiftModal";
      overlay.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.52);display:flex;align-items:center;justify-content:center;padding:16px";
      overlay.innerHTML = '<div style="background:#fff;border-radius:18px;max-width:520px;width:100%;max-height:88vh;overflow:auto;box-shadow:0 20px 50px rgba(15,23,42,.25);border:1px solid #E2E8F0">'
        + '<div style="padding:14px 16px;border-bottom:1px solid #F1F5F9;display:flex;align-items:center;justify-content:space-between;gap:8px">'
        + '<div><div style="font-size:15px;font-weight:800;color:#0F172A">⇥ 顺延或改期：' + escapeHtml(task.subject) + '</div>'
        + '<div style="font-size:11.5px;color:#64748B;margin-top:2px">原日期 ' + escapeHtml(d) + ' · ' + escapeHtml(task.title) + '</div></div>'
        + '<button type="button" id="v99ShiftClose" style="border:0;background:#F1F5F9;color:#475569;width:30px;height:30px;border-radius:999px;font-weight:700;cursor:pointer">✕</button>'
        + '</div>'
        + '<div style="padding:14px 16px">'
        + '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">'
        + '<button type="button" id="v99ModeChain" style="padding:9px 10px;border-radius:11px;font-size:12.5px;font-weight:700;cursor:pointer;border:1.5px solid #0284C7;background:#E0F2FE;color:#0369A1">⏭️ 按科链式顺延</button>'
        + '<button type="button" id="v99ModeMove" style="padding:9px 10px;border-radius:11px;font-size:12.5px;font-weight:700;cursor:pointer;border:1.5px solid #E2E8F0;background:#fff;color:#475569">📅 改期到指定某天</button>'
        + '</div>'
        + '<div id="v99ChainBox">'
        + '<div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px">顺延节数（按该科目后续有课日依次后推）：</div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:10px">'
        + [1,2,3,5,7].map(n => '<button type="button" class="v99-step-btn" data-step="' + n + '" style="padding:5px 11px;border-radius:8px;border:1px solid #CBD5E1;background:' + (n===3?'#0284C7':'#fff') + ';color:' + (n===3?'#fff':'#334155') + ';font-size:12px;font-weight:700;cursor:pointer">' + n + ' 节</button>').join("")
        + '<label style="margin-left:auto;font-size:11.5px;color:#475569;display:inline-flex;align-items:center;gap:4px;cursor:pointer"><input id="v99PoolChk" type="checkbox" checked> 末端 1 节进待补池</label>'
        + '</div>'
        + '<div id="v99ChainPreview" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:10px 12px;font-size:12px;color:#334155;line-height:1.65"></div>'
        + '</div>'
        + '<div id="v99MoveBox" style="display:none">'
        + '<div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px">选择要把今天这项任务改期到哪一天：</div>'
        + '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px">'
        + '<input id="v99TargetDate" type="date" value="' + escapeHtml(targetDate) + '" style="border:1px solid #CBD5E1;border-radius:9px;padding:7px 10px;font-size:12.5px;color:#0F172A">'
        + '<button type="button" class="v99-qdate" data-date="' + escapeHtml(tomorrow) + '" style="padding:6px 10px;border-radius:8px;border:1px solid #BAE6FD;background:#F0F9FF;color:#0369A1;font-size:11.5px;font-weight:700;cursor:pointer">明天 ' + escapeHtml(tomorrow.slice(5)) + '</button>'
        + '<button type="button" class="v99-qdate" data-date="' + escapeHtml(dayAfter) + '" style="padding:6px 10px;border-radius:8px;border:1px solid #BAE6FD;background:#F0F9FF;color:#0369A1;font-size:11.5px;font-weight:700;cursor:pointer">后天 ' + escapeHtml(dayAfter.slice(5)) + '</button>'
        + (sunday && sunday !== d ? '<button type="button" class="v99-qdate" data-date="' + escapeHtml(sunday) + '" style="padding:6px 10px;border-radius:8px;border:1px solid #FDE68A;background:#FFFBEB;color:#92400E;font-size:11.5px;font-weight:700;cursor:pointer">本周日 ' + escapeHtml(sunday.slice(5)) + '</button>' : '')
        + '</div>'
        + '<div style="margin-bottom:10px"><input id="v99TargetTime" type="text" value="' + escapeHtml(targetTime) + '" placeholder="可选：目标时段，如 19:00-21:00（留空则不限时段）" style="width:100%;border:1px solid #CBD5E1;border-radius:9px;padding:7px 10px;font-size:12px;color:#334155"></div>'
        + '<div id="v99MovePreview" style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:12px;padding:10px 12px;font-size:12px;color:#166534;line-height:1.65"></div>'
        + '</div>'
        + '<div style="margin-top:12px;font-size:11px;color:#64748B">提示：确认后，今日任务列表<b>最上方</b>会立即显示「↩️ 一键恢复原计划」与「📋 复制给AI同步推送」按钮，随时可完整撤回。</div>'
        + '</div>'
        + '<div style="padding:12px 16px;border-top:1px solid #F1F5F9;display:flex;justify-content:flex-end;gap:8px">'
        + '<button type="button" id="v99ShiftCancel" style="padding:8px 14px;border-radius:10px;border:1px solid #CBD5E1;background:#fff;color:#475569;font-size:12.5px;font-weight:700;cursor:pointer">取消</button>'
        + '<button type="button" id="v99ShiftConfirm" style="padding:8px 16px;border-radius:10px;border:0;background:#0284C7;color:#fff;font-size:12.5px;font-weight:700;cursor:pointer">确认顺延</button>'
        + '</div></div>';
      document.body.appendChild(overlay);

      function refreshPreview() {
        const btnC = overlay.querySelector("#v99ModeChain");
        const btnM = overlay.querySelector("#v99ModeMove");
        const boxC = overlay.querySelector("#v99ChainBox");
        const boxM = overlay.querySelector("#v99MoveBox");
        const btnOk = overlay.querySelector("#v99ShiftConfirm");
        if (mode === "chain") {
          btnC.style.cssText = "padding:9px 10px;border-radius:11px;font-size:12.5px;font-weight:700;cursor:pointer;border:1.5px solid #0284C7;background:#E0F2FE;color:#0369A1";
          btnM.style.cssText = "padding:9px 10px;border-radius:11px;font-size:12.5px;font-weight:700;cursor:pointer;border:1.5px solid #E2E8F0;background:#fff;color:#475569";
          boxC.style.display = "block"; boxM.style.display = "none";
          btnOk.textContent = "确认顺延（" + steps + " 节）";
          const pv = v99ComputeChainPreview(d, tid, steps);
          let h = "";
          if (!pv.hops.length) {
            h = "<div>后续暂无可顺延的同科目常规安排，将把今日此项直接转入待补池。</div>";
          } else {
            h += '<div style="font-weight:700;margin-bottom:4px;color:#0369A1">将涉及以下 ' + pv.hops.length + ' 天（' + pv.hops.map(x => x.toDate.slice(5)).join("、") + '）：</div>';
            pv.hops.forEach(hp => {
              h += '<div>• <b>' + escapeHtml(hp.fromDate.slice(5)) + '</b> → 移至 <b>' + escapeHtml(hp.toDate.slice(5)) + '</b>：' + escapeHtml(hp.title) + '</div>';
            });
            if (toPool && pv.overflow) {
              h += '<div style="margin-top:4px;color:#B45309">• 末端溢出：<b>' + escapeHtml(pv.overflow.date.slice(5)) + '</b> 原任务「' + escapeHtml(pv.overflow.title) + '」进入待补池</div>';
            }
          }
          overlay.querySelector("#v99ChainPreview").innerHTML = h;
        } else {
          btnM.style.cssText = "padding:9px 10px;border-radius:11px;font-size:12.5px;font-weight:700;cursor:pointer;border:1.5px solid #059669;background:#ECFDF5;color:#047857";
          btnC.style.cssText = "padding:9px 10px;border-radius:11px;font-size:12.5px;font-weight:700;cursor:pointer;border:1.5px solid #E2E8F0;background:#fff;color:#475569";
          boxC.style.display = "none"; boxM.style.display = "block";
          btnOk.textContent = "确认改期到 " + (targetDate || "目标日");
          overlay.querySelector("#v99MovePreview").innerHTML = '将 <b>' + escapeHtml(d) + '</b> 的「' + escapeHtml(task.title) + '」移走，并作为 <b>【改期】</b> 任务安排到 <b>' + escapeHtml(targetDate || "未选择") + '</b>' + (targetTime ? '（时段 ' + escapeHtml(targetTime) + '）' : '') + '，不影响中间其他日期的计划。';
        }
      }

      overlay.querySelector("#v99ModeChain").onclick = () => { mode = "chain"; refreshPreview(); };
      overlay.querySelector("#v99ModeMove").onclick = () => { mode = "move"; refreshPreview(); };
      overlay.querySelectorAll(".v99-step-btn").forEach(b => {
        b.onclick = () => {
          steps = Number(b.dataset.step) || 3;
          overlay.querySelectorAll(".v99-step-btn").forEach(x => {
            const on = Number(x.dataset.step) === steps;
            x.style.background = on ? "#0284C7" : "#fff";
            x.style.color = on ? "#fff" : "#334155";
          });
          refreshPreview();
        };
      });
      overlay.querySelector("#v99PoolChk").onchange = e => { toPool = !!e.target.checked; refreshPreview(); };
      overlay.querySelector("#v99TargetDate").onchange = e => { targetDate = e.target.value; refreshPreview(); };
      overlay.querySelector("#v99TargetTime").oninput = e => { targetTime = e.target.value.trim(); refreshPreview(); };
      overlay.querySelectorAll(".v99-qdate").forEach(b => {
        b.onclick = () => {
          targetDate = b.dataset.date;
          overlay.querySelector("#v99TargetDate").value = targetDate;
          refreshPreview();
        };
      });
      const closeModal = () => overlay.remove();
      overlay.querySelector("#v99ShiftClose").onclick = closeModal;
      overlay.querySelector("#v99ShiftCancel").onclick = closeModal;
      overlay.onclick = e => { if (e.target === overlay) closeModal(); };

      overlay.querySelector("#v99ShiftConfirm").onclick = () => {
        if (!appState.skippedTasks) appState.skippedTasks = {};
        if (!appState.customTasks) appState.customTasks = {};
        if (!appState.makeupPool) appState.makeupPool = [];
        if (!Array.isArray(appState.shiftLogs)) appState.shiftLogs = [];
        const logId = "shlog_" + Date.now().toString(36);
        const createdCustomIds = [];
        const skippedPairs = [];
        let makeupId = null;
        let summary = "";

        if (mode === "move") {
          if (!targetDate) { showToast("请先选择目标日期"); return; }
          if (targetDate === d) { showToast("目标日期不能和原日期相同"); return; }
          if (!Array.isArray(appState.skippedTasks[d])) appState.skippedTasks[d] = [];
          if (appState.skippedTasks[d].indexOf(tid) === -1) {
            appState.skippedTasks[d].push(tid);
            skippedPairs.push({ date: d, tid });
          }
          if (!Array.isArray(appState.customTasks[targetDate])) appState.customTasks[targetDate] = [];
          const cid = "ctmove_" + Date.now().toString(36);
          appState.customTasks[targetDate].push({
            id: cid, subject: task.subject || "", title: "【改期】" + task.title,
            timeRange: targetTime || "", duration: task.duration || "", done: false, shiftFrom: d, shiftLogId: logId
          });
          createdCustomIds.push({ date: targetDate, id: cid });
          summary = d.slice(5) + " 改期至 " + targetDate.slice(5) + (targetTime ? "（" + targetTime + "）" : "");
          appState.shiftLogs.unshift({
            id: logId, mode: "move", originDate: d, tid, subject: task.subject || tid, title: task.title,
            targetDate, summary, createdCustomIds, skippedPairs, makeupId: null, createdAt: new Date().toISOString()
          });
          saveState();
          closeModal();
          renderTodayView();
          showToast("已改期到 " + targetDate + "，顶部可随时一键恢复");
        } else {
          const pv = v99ComputeChainPreview(d, tid, steps);
          if (!Array.isArray(appState.skippedTasks[d])) appState.skippedTasks[d] = [];
          if (appState.skippedTasks[d].indexOf(tid) === -1) {
            appState.skippedTasks[d].push(tid);
            skippedPairs.push({ date: d, tid });
          }
          pv.hops.forEach((hp, idx) => {
            if (!Array.isArray(appState.customTasks[hp.toDate])) appState.customTasks[hp.toDate] = [];
            const cid = "ctshift_" + Date.now().toString(36) + "_" + idx;
            appState.customTasks[hp.toDate].push({
              id: cid, subject: hp.subject, title: "【顺延】" + hp.title,
              timeRange: "", duration: hp.duration, done: false, shiftFrom: hp.fromDate, shiftLogId: logId
            });
            createdCustomIds.push({ date: hp.toDate, id: cid });
            if (!Array.isArray(appState.skippedTasks[hp.toDate])) appState.skippedTasks[hp.toDate] = [];
            if (appState.skippedTasks[hp.toDate].indexOf(tid) === -1) {
              appState.skippedTasks[hp.toDate].push(tid);
              skippedPairs.push({ date: hp.toDate, tid });
            }
          });
          if (toPool && pv.overflow) {
            makeupId = "mkshift_" + Date.now().toString(36);
            appState.makeupPool.push({
              id: makeupId, date: pv.overflow.date, tid, subject: pv.overflow.subject,
              title: pv.overflow.title, detail: "顺延链末端", duration: pv.overflow.duration, timeRange: "", shiftLogId: logId
            });
          }
          summary = pv.hops.length
            ? d.slice(5) + " → " + pv.hops.map(x => x.toDate.slice(5)).join("、") + "（顺延 " + pv.hops.length + " 节" + (makeupId ? " + 末端进待补池" : "") + "）"
            : d.slice(5) + " 已移入待补池";
          appState.shiftLogs.unshift({
            id: logId, mode: "chain", originDate: d, tid, subject: task.subject || tid, title: task.title,
            steps: pv.hops.length, summary, createdCustomIds, skippedPairs, makeupId, createdAt: new Date().toISOString()
          });
          saveState();
          closeModal();
          renderTodayView();
          showToast("已顺延 " + pv.hops.length + " 节，顶部可随时一键恢复");
        }
      };

      refreshPreview();
    }
    function v67RenderSignup() {
      const box = document.getElementById("v67SignupCard");
      if (!box) return;
      const today = getRealTodayIso();
      const checks = appState.signupChecks || {};
      const rows = V67_SIGNUP.map(s => {
        let status = "", cls = "";
        if (today < s.start) {
          const n = Math.round((new Date(s.start + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
          status = "距开始 " + n + " 天"; cls = "background:#E0F2FE;color:#0369A1";
        } else if (today <= s.end) {
          const n = Math.round((new Date(s.end + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
          status = "进行中 · 剩 " + n + " 天"; cls = "background:#FEF3C7;color:#78350F";
        } else {
          status = "已结束"; cls = "background:#F1F5F9;color:#64748B";
        }
        return '<div class="flex flex-wrap items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">'
          + '<div class="min-w-0"><div class="text-xs font-bold text-slate-800">' + s.label + '</div>'
          + '<div class="text-[10px] text-slate-400 tabular-nums">' + s.start + (s.start === s.end ? "" : " ~ " + s.end) + ' · ' + escapeHtml(s.note) + '</div></div>'
          + '<span class="px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0" style="' + cls + '">' + status + '</span></div>';
      }).join("");
      const mats = V67_MATERIALS.map(m => '<label class="flex items-start gap-1.5 text-[11px] text-slate-700 py-0.5 cursor-pointer">'
        + '<input type="checkbox" data-v67-mat="' + m.k + '" ' + (checks[m.k] ? "checked" : "") + ' class="mt-0.5 rounded" />'
        + '<span class="' + (checks[m.k] ? "line-through text-slate-400" : "") + '">' + escapeHtml(m.t) + '</span></label>').join("");
      const done = V67_MATERIALS.filter(m => checks[m.k]).length;
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2">'
        + '<div><h2 class="text-sm font-bold" style="color:#0369A1">🎫 报名与初试节点板</h2>'
        + '<p class="text-[11px] mt-0.5" style="color:#64748B">按近三年规律预估，以研招网和西大研招办正式通知为准</p></div>'
        + '<span class="px-2 py-0.5 rounded-md text-[11px] font-semibold" style="background:#E0F2FE;color:#0369A1">材料 ' + done + '/' + V67_MATERIALS.length + '</span></div>'
        + '<div>' + rows + '</div>'
        + '<div class="rounded-xl bg-white/80 border border-slate-200 p-3"><div class="text-xs font-bold text-slate-700 mb-1">报名材料清单</div>' + mats + '</div>';
    }


