/* 28考研打卡 · v208 等价重构模块: src/core/runtime-init.js (原 index.html L13062-L13715) */
    // ==================== v25: 实时时间表 ====================
    function v35BuildPlanExport(mode) {
      const L = [];
      L.push("# 28考研全部安排导出（供AI重新制定学习计划）");
      L.push(`导出时间：${new Date().toLocaleString("zh-CN", { hour12: false })} · 目标：西南大学085401新一代电子信息技术 · 初试：101政治/204英语二/302数学二/844信号与系统`);
      L.push(`口径：时段已含改期；[临时]为手动加项；完成状态与实际耗时来自打卡。模式：${mode === "full" ? "完整391天" : "精简·今日起"}`);
      const startIso = mode === "full" ? FIRST_DATE : getRealTodayIso();
      const pm = appState.planMoves || {};
      if (Object.keys(pm).length) {
        L.push("## 改期记录（原时段 → 新时段）");
        Object.keys(pm).forEach(d => Object.keys(pm[d]).forEach(tid => L.push(`- ${d} ${tid}: ${pm[d][tid].from} → ${pm[d][tid].to}`)));
      }
      SCHEDULE_DATA.forEach(rec => {
        if (rec.date < startIso) return;
        const dc = appState.checkins[rec.date] || {};
        L.push(`## Day ${rec.day} · ${rec.date} ${rec.weekday} · ${rec.phase} · ${rec.week}${rec.is_exam_day ? " · 考卷日" : ""}`);
        if (rec.notes) L.push(`备注：${rec.notes}`);
        if (rec.milestone) L.push(`里程碑：${rec.milestone}`);
        rec.tasks.forEach(t => {
          const ck = dc[t.id] || {};
          if (mode === "full") {
            L.push(`- ${t.subject} | ${t.time_range} | ${t.duration || ""} | ${ck.done ? "已完成" : "未完成"}${ck.actualHours ? ` | 实际${ck.actualHours}h` : ""} | ${t.title}${t.detail ? " | " + t.detail : ""}`);
          } else {
            L.push(`- ${t.time_range} ${t.subject} ${t.title}`);
          }
        });
        ((appState.customTasks || {})[rec.date] || []).forEach(ct => {
          L.push(`- [临时] ${ct.timeRange || "无时段"} ${ct.subject} ${ct.title}${ct.done ? "（已完成）" : ""}`);
        });
      });
      return L.join("\n");
    }
    function v35DownloadPlan(mode) {
      const text = v35BuildPlanExport(mode);
      const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = mode === "full" ? "28考研全部安排_完整.md" : "28考研安排_精简_今日起.md";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      showToast("已导出所有安排，发给 AI 即可重新制定学习计划");
    }
    function v33ReapplyMoves() {
      if (!appState.planMoves) return;
      Object.keys(appState.planMoves).forEach(d => {
        const rec = SCHEDULE_MAP[d]; if (!rec) return;
        Object.keys(appState.planMoves[d]).forEach(tid => {
          const t = rec.tasks.find(x => x.id === tid);
          const to = appState.planMoves[d][tid] && appState.planMoves[d][tid].to;
          if (t && to) t.time_range = to;
        });
      });
    }
    function v32FreeGaps(d, excludeTaskId, extraBusy) {
      const rec = SCHEDULE_MAP[d]; if (!rec) return [];
      const skipped = (appState.skippedTasks && Array.isArray(appState.skippedTasks[d])) ? appState.skippedTasks[d] : [];
      const busy = (extraBusy || []).map(x => ({ s: x.s, e: x.e }));
      rec.tasks.forEach(t => {
        if (t.id === excludeTaskId || skipped.includes(t.id)) return;
        v29ParseRanges(t.time_range).forEach(r => busy.push(r));
      });
      ((appState.customTasks || {})[d] || []).forEach(ct => {
        if (ct.done) return;
        v29ParseRanges(ct.timeRange).forEach(r => busy.push(r));
      });
      busy.sort((a, b) => a.s - b.s);
      const gaps = [];
      let cur = 6 * 60 + 30;
      busy.forEach(b => {
        if (b.s > cur) gaps.push({ s: cur, e: b.s });
        cur = Math.max(cur, b.e);
      });
      if (cur < 23 * 60 + 30) gaps.push({ s: cur, e: 23 * 60 + 30 });
      return gaps;
    }
    function v32SuggestMove(d, taskId) {
      const rec = SCHEDULE_MAP[d]; if (!rec) return null;
      const t = rec.tasks.find(x => x.id === taskId); if (!t) return null;
      const segs = v29ParseRanges(t.time_range);
      if (!segs.length) return null;
      const skipped = (appState.skippedTasks && Array.isArray(appState.skippedTasks[d])) ? appState.skippedTasks[d] : [];
      const cts = ((appState.customTasks || {})[d] || []).filter(ct => !ct.done);
      const blockerRanges = [];
      cts.forEach(ct => v29ParseRanges(ct.timeRange).forEach(r => blockerRanges.push(r)));
      rec.tasks.forEach(other => {
        if (other.id === taskId || skipped.includes(other.id)) return;
        v29ParseRanges(other.time_range).forEach(r => blockerRanges.push(r));
      });
      const overlapsCt = seg => blockerRanges.some(r => Math.max(r.s, seg.s) < Math.min(r.e, seg.e));
      const kept = [];
      const needMove = [];
      segs.forEach(seg => {
        if (overlapsCt(seg)) needMove.push(seg);
        else kept.push(seg);
      });
      if (!needMove.length) return null;
      const now = new Date();
      const nowMin = d === getRealTodayIso() ? now.getHours() * 60 + now.getMinutes() : 0;
      const extraBusy = kept.slice();
      const placed = kept.slice();
      for (const seg of needMove) {
        const L = seg.e - seg.s;
        const gaps = v32FreeGaps(d, taskId, extraBusy);
        const g = gaps.find(x => x.e - x.s >= L && x.s >= nowMin) || gaps.find(x => x.e - x.s >= L);
        if (!g) return null;
        const slot = { s: g.s, e: g.s + L };
        placed.push(slot);
        extraBusy.push(slot);
      }
      placed.sort((a, b) => a.s - b.s);
      const hm = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      return placed.map(p => `${hm(p.s)}-${hm(p.e)}`).join(" / ");
    }
    function v32ApplyMove(d, tid, to) {
      const rec = SCHEDULE_MAP[d]; if (!rec) return;
      const t = rec.tasks.find(x => x.id === tid); if (!t) return;
      if (!appState.planMoves) appState.planMoves = {};
      if (!appState.planMoves[d]) appState.planMoves[d] = {};
      const from = (appState.planMoves[d][tid] && appState.planMoves[d][tid].from) || t.time_range;
      appState.planMoves[d][tid] = { from, to };
      t.time_range = to;
      saveState(); renderMiniCalendar(); renderTodayView(); liveTick();
      showToast(`已改期至 ${to}，冲突解除`);
    }
    function v32MoveBack(d, tid) {
      const mv = ((appState.planMoves || {})[d] || {})[tid];
      if (!mv) return;
      const rec = SCHEDULE_MAP[d];
      const t = rec && rec.tasks.find(x => x.id === tid);
      if (t) t.time_range = mv.from;
      delete appState.planMoves[d][tid];
      if (!Object.keys(appState.planMoves[d]).length) delete appState.planMoves[d];
      saveState(); renderMiniCalendar(); renderTodayView(); liveTick();
      showToast(`已恢复原时段 ${mv.from}`);
    }
    function v32LogFocus(mins, completed) {
      const d = (appState.timer && appState.timer.creditDate) || getRealTodayIso();
      const t = appState.timer;
      const rec = SCHEDULE_MAP[d];
      const tid = t.creditTaskId;
      const task = rec && tid ? rec.tasks.find(x => x.id === tid) : null;
      if (task) {
        if (!appState.checkins[d]) appState.checkins[d] = {};
        if (!appState.checkins[d][tid]) appState.checkins[d][tid] = { done: false, actualHours: "", note: "" };
        const ck = appState.checkins[d][tid];
        const prev = parseHoursValue(ck.actualHours);
        ck.actualHours = String(Math.round((prev + mins / 60) * 10) / 10);
        if (completed && v67AutoDoneOn() && !task.is_exam) ck.done = true;
        saveState();
        if (typeof renderWeeklyHoursChart === "function") renderWeeklyHoursChart();
        showToast(`已自动入账 ${mins} 分钟 → ${task.subject} 实际耗时`);
      } else {
        if (!appState.customTasks) appState.customTasks = {};
        if (!Array.isArray(appState.customTasks[d])) appState.customTasks[d] = [];
        appState.customTasks[d].push({ id: "ct_focus_" + Date.now(), subject: "临时事务", title: `计时专注 · ${t.modeLabel}`, timeRange: "", duration: (mins / 60).toFixed(1) + "h", done: true });
        saveState();
        renderTodayView();
        showToast(`已自动入账 ${mins} 分钟专注时长`);
      }
      if (completed) { t.creditTaskId = null; t.creditDate = null; }
      if (completed && v67AutoDoneOn()) { try { renderTodayView(); } catch (e) {} }
    }
    function bindV32Events() {
      const roll = document.getElementById("btnRollUnfinished");
      if (roll) roll.addEventListener("click", () => {
        const d = appState.selectedDate;
        const rec = SCHEDULE_MAP[d]; if (!rec) return;
        const dc = appState.checkins[d] || {};
        const undone = rec.tasks.filter(t => !(dc[t.id] || {}).done);
        if (!undone.length) { showToast("今日计划已全部完成，无需滚入"); return; }
        const nd = new Date(d + "T00:00:00"); nd.setDate(nd.getDate() + 1);
        const niso = `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}-${String(nd.getDate()).padStart(2, "0")}`;
        if (!appState.customTasks) appState.customTasks = {};
        if (!Array.isArray(appState.customTasks[niso])) appState.customTasks[niso] = [];
        let n = 0;
        undone.forEach(t => {
          const title = `补做·${t.title}`;
          if (appState.customTasks[niso].some(x => x.title === title)) return;
          appState.customTasks[niso].push({ id: "ct_roll_" + Date.now() + "_" + t.id, subject: t.subject, timeRange: t.time_range, duration: t.duration || "", title, done: false });
          n++;
        });
        saveState(); renderMiniCalendar();
        showToast(n ? `已将 ${n} 项未完成滚入 ${niso} 临时任务` : "明日已存在同名补做项");
      });
      const pf = document.getElementById("btnExportPlanFull");
      if (pf) pf.addEventListener("click", () => v35DownloadPlan("full"));
      const pl = document.getElementById("btnExportPlanLite");
      if (pl) pl.addEventListener("click", () => v35DownloadPlan("lite"));
      const qf57 = document.getElementById("v57QuickInput");
      if (qf57) qf57.addEventListener("change", e => {
        v57QuickAttach(e.target.files).catch(err => showToast("速记附件失败：" + (err.message || err)));
        e.target.value = "";
      });
      const qbox57 = document.getElementById("v57QuickFiles");
      if (qbox57) qbox57.addEventListener("click", e => {
        const v = e.target.closest("[data-v57-qview]");
        if (v) { v57ViewFile("quick__" + appState.selectedDate, v.dataset.v57Qview, "速记附件"); return; }
        const del = e.target.closest("[data-v57-qdel]");
        if (del) {
          deleteExamFile(del.dataset.v57Qdel).then(() => { v57RenderQuickFiles(); showToast("已删除速记附件"); }).catch(() => showToast("删除失败"));
        }
      });
      const qn = document.getElementById("quickNoteInput");
      if (qn) qn.addEventListener("input", () => {
        if (!appState.quickNotes) appState.quickNotes = {};
        appState.quickNotes[appState.selectedDate] = qn.value;
        saveState();
        const sv = document.getElementById("quickNoteSaved");
        if (sv) sv.textContent = "已保存";
      });
    }
    function v29NormTime(str) {
      return String(str || "").replace(/[：]/g, ":").replace(/[－—–~～至到]/g, "-").replace(/[点時时]/g, ":00").replace(/\s+/g, "");
    }
    function v29ParseRanges(str) {
      const out = [];
      const pad2 = n => String(n).padStart(2, "0");
      String(str || "").split(/[\/、,，;；+]|和|及/).forEach(part => {
        const cleaned = v29NormTime(part).replace(/[（(][^）)]*[）)]/g, "").trim();
        const m = /(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})/.exec(cleaned);
        if (!m) return;
        const s = +m[1] * 60 + +m[2], e = +m[3] * 60 + +m[4];
        if (e > s) out.push({ s, e, label: `${pad2(+m[1])}:${m[2]}-${pad2(+m[3])}:${m[4]}` });
      });
      out.sort((a, b) => a.s - b.s);
      return out;
    }
    function v164ResolveLiveSegment(rangeStr, nowSec, isToday) {
      const rs = v29ParseRanges(rangeStr);
      if (!rs.length) return null;
      if (isToday) {
        // 1. Inside an active segment -> count down remaining time to segment end
        for (let i = 0; i < rs.length; i++) {
          if (nowSec >= rs[i].s * 60 && nowSec < rs[i].e * 60) {
            return { seg: rs[i], idx: i, count: rs.length, mode: "active", totalSec: (rs[i].e - rs[i].s) * 60, remainSec: Math.max(60, rs[i].e * 60 - nowSec) };
          }
        }
        // 2. Before or between segments -> next upcoming segment
        for (let i = 0; i < rs.length; i++) {
          if (nowSec < rs[i].s * 60) {
            const tot = (rs[i].e - rs[i].s) * 60;
            return { seg: rs[i], idx: i, count: rs.length, mode: "upcoming", totalSec: tot, remainSec: tot };
          }
        }
        // 3. Past all segments -> last segment full duration
        const last = rs[rs.length - 1];
        const tot = (last.e - last.s) * 60;
        return { seg: last, idx: rs.length - 1, count: rs.length, mode: "past", totalSec: tot, remainSec: tot };
      }
      const first = rs[0];
      const tot = (first.e - first.s) * 60;
      return { seg: first, idx: 0, count: rs.length, mode: "planned", totalSec: tot, remainSec: tot };
    }
    function v29ParseRange(str) {
      const m = /^(\d{1,2}):(\d{2})\s*[-–~]\s*(\d{1,2}):(\d{2})$/.exec((str || "").trim());
      if (m) { const s = +m[1] * 60 + +m[2], e = +m[3] * 60 + +m[4]; return e > s ? { s, e } : null; }
      const all = v29ParseRanges(str);
      return all.length === 1 ? all[0] : null;
    }
    function v29ConflictKey(d, taskId, ct) {
      return `${d}|${taskId}|${(ct && ct.title) || ""}|${(ct && ct.timeRange) || ""}`;
    }
    function v29ConflictsForDay(d) {
      const out = [];
      const rec = SCHEDULE_MAP[d];
      const cts = (appState.customTasks && appState.customTasks[d]) || [];
      const dismissed = appState.dismissedConflicts || {};
      const skipped = (appState.skippedTasks && Array.isArray(appState.skippedTasks[d])) ? appState.skippedTasks[d] : [];
      const dayCk = (appState.checkins && appState.checkins[d]) || {};
      if (!rec || !rec.tasks) return out;
      const activeTasks = rec.tasks.filter(t => !skipped.includes(t.id));
      // 1) Custom task vs Planned task
      cts.forEach(ct => {
        if (ct.done) return;
        const rs = v29ParseRanges(ct.timeRange);
        if (!rs.length) return;
        activeTasks.forEach(t => {
          if (dismissed[v29ConflictKey(d, t.id, ct)]) return;
          const ps = v29ParseRanges(t.time_range);
          rs.forEach(r => ps.forEach(p => {
            const os = Math.max(r.s, p.s), oe = Math.min(r.e, p.e);
            if (os < oe) out.push({ kind: "custom", ct, taskId: t.id, task: t, os, oe, ctEnd: r.e, taskEnd: p.e });
          }));
        });
      });
      // 2) Planned task vs Planned task
      for (let i = 0; i < activeTasks.length; i++) {
        for (let j = i + 1; j < activeTasks.length; j++) {
          const t1 = activeTasks[i], t2 = activeTasks[j];
          if ((dayCk[t1.id] && dayCk[t1.id].done) || (dayCk[t2.id] && dayCk[t2.id].done)) continue;
          const p1s = v29ParseRanges(t1.time_range), p2s = v29ParseRanges(t2.time_range);
          p1s.forEach(p1 => p2s.forEach(p2 => {
            const os = Math.max(p1.s, p2.s), oe = Math.min(p1.e, p2.e);
            if (os < oe) {
              const fake2 = { title: t2.subject || t2.title || t2.id, timeRange: t2.time_range, isPlan: true };
              const fake1 = { title: t1.subject || t1.title || t1.id, timeRange: t1.time_range, isPlan: true };
              if (!dismissed[v29ConflictKey(d, t1.id, fake2)]) {
                out.push({ kind: "plan", ct: fake2, taskId: t1.id, task: t1, os, oe, ctEnd: p2.e, taskEnd: p1.e });
              }
              if (!dismissed[v29ConflictKey(d, t2.id, fake1)]) {
                out.push({ kind: "plan", ct: fake1, taskId: t2.id, task: t2, os, oe, ctEnd: p1.e, taskEnd: p2.e });
              }
            }
          }));
        }
      }
      return out;
    }
    function v29CustomConflicts(d, ct) {
      const hits = [];
      if (!ct || ct.done) return hits;
      const rs = v29ParseRanges(ct.timeRange);
      if (!rs.length) return hits;
      const rec = SCHEDULE_MAP[d];
      const skipped = (appState.skippedTasks && Array.isArray(appState.skippedTasks[d])) ? appState.skippedTasks[d] : [];
      const dayCk = (appState.checkins && appState.checkins[d]) || {};
      if (rec && rec.tasks) {
        rec.tasks.forEach(t => {
          if (skipped.includes(t.id) || (dayCk[t.id] && dayCk[t.id].done)) return;
          const ps = v29ParseRanges(t.time_range);
          const overlap = rs.some(r => ps.some(p => Math.max(r.s, p.s) < Math.min(r.e, p.e)));
          if (overlap) hits.push(`计划「${t.subject || t.title}」`);
        });
      }
      const list = (appState.customTasks && Array.isArray(appState.customTasks[d])) ? appState.customTasks[d] : [];
      list.forEach(other => {
        if (!other || other.id === ct.id || other.done) return;
        const ors = v29ParseRanges(other.timeRange);
        const overlap = rs.some(r => ors.some(p => Math.max(r.s, p.s) < Math.min(r.e, p.e)));
        if (overlap) hits.push(`临时「${other.title}」`);
      });
      return hits;
    }
    function v29QuickStart(btn) {
      const now = new Date();
      const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const isToday = (typeof getRealTodayIso === "function") ? (appState.selectedDate === getRealTodayIso()) : true;
      const resolved = v164ResolveLiveSegment(btn.dataset.range || "", nowSec, isToday);
      const t = appState.timer;
      const total = resolved ? resolved.totalSec : 180 * 60;
      const remain = resolved ? resolved.remainSec : total;
      const segSuffix = resolved ? ` · ${resolved.seg.label}` : "";
      if (t.intervalId) clearInterval(t.intervalId);
      t.totalSec = total; t.remainingSec = remain;
      t.modeLabel = `${btn.dataset.subjectLabel || "学习"}${segSuffix}`;
      t.focusSubject = btn.dataset.subjectLabel || "学习";
      t.focusRange = resolved ? resolved.seg.label : (btn.dataset.range || "");
      const cardEl = btn.closest("[data-task-id]");
      const titleEl = cardEl ? cardEl.querySelector("h3, .task-title, .font-semibold") : null;
      t.focusTitle = (btn.dataset.title || (titleEl ? titleEl.textContent.trim() : "") || t.modeLabel);
      t.isFocusMode = true;
      t.activeAffair = null;
      t.affairLogs = [];
      t.running = true; t.startedRemainingSec = remain; t.creditTaskId = btn.dataset.taskId || null;
      t.creditDate = appState.selectedDate;
      t.endAt = Date.now() + remain * 1000;
      t.intervalId = setInterval(timerTick, 500);
      acquireWake();
      if (typeof v167SaveMainTimer === "function") v167SaveMainTimer();
      updateTimerUI();
      switchTab("focus");
      if (typeof v167RenderFocusView === "function") v167RenderFocusView();
      const modeTip = resolved && resolved.mode === "active" ? "当前段剩余" : "本段时长";
      showToast(`已启动「${t.modeLabel}」，${modeTip} ${Math.ceil(remain / 60)} 分钟`);
    }
    function fmtDur(sec) {
      sec = Math.max(0, Math.floor(sec));
      const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), ss = sec % 60;
      const p2 = n => String(n).padStart(2, "0");
      return h > 0 ? `${h}:${p2(m)}:${p2(ss)}` : `${p2(m)}:${p2(ss)}`;
    }
    function liveTick() {
      if (document.hidden) return;
      const tEl = document.getElementById("liveClockTime");
      if (!tEl) return;
      const now = new Date();
      const p2 = n => String(n).padStart(2, "0");
      const _tStr = `${p2(now.getHours())}:${p2(now.getMinutes())}:${p2(now.getSeconds())}`;
      if (tEl.textContent !== _tStr) tEl.textContent = _tStr;
      const dEl = document.getElementById("liveClockDate");
      if (dEl) {
        const _dStr = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 · ${["周日","周一","周二","周三","周四","周五","周六"][now.getDay()]} · 每秒实时刷新`;
        if (dEl.textContent !== _dStr) dEl.textContent = _dStr;
      }
      const nowMinLive = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
      const nowSecLive = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const v29cfl = v29ConflictsForDay(appState.selectedDate);
      const _v164IsToday = (typeof getRealTodayIso === "function") ? (appState.selectedDate === getRealTodayIso()) : true;
      document.querySelectorAll("#timelineContainer [data-action='quick-start']").forEach(btn => {
        const res = v164ResolveLiveSegment(btn.dataset.range || "", nowSecLive, _v164IsToday);
        if (!res) return;
        const mins = Math.ceil(res.remainSec / 60);
        let txt = "▶ 一键开始计时";
        if (_v164IsToday && res.mode === "active") {
          txt = `▶ 一键开始计时（当前段 ${res.seg.label} · 剩${mins}分）`;
        } else if (_v164IsToday && res.mode === "upcoming" && res.count >= 2) {
          txt = `▶ 一键开始计时（下段 ${res.seg.label} · ${mins}分）`;
        } else if (res.count >= 2) {
          txt = `▶ 一键开始计时（${res.seg.label} · ${mins}分）`;
        } else {
          txt = `▶ 一键开始计时（${mins}分）`;
        }
        if (btn.textContent !== txt) if (btn.textContent !== txt) btn.textContent = txt;
      });
      document.querySelectorAll("#timelineContainer [data-live-start]").forEach(el => {
        const s = Number(el.dataset.liveStart), e = Number(el.dataset.liveEnd);
        const strip = el.querySelector("[data-live-strip]");
        {
          const cE0 = el.querySelector("[data-live-conflict]");
          if (cE0) {
            const cf0 = v29cfl.filter(c => c.taskId === el.dataset.taskId);
            cE0.innerHTML = "";
          }
        }
        if (!strip || isNaN(s) || isNaN(e) || el.dataset.liveStart === "null") return;
        const sSec = s * 60, eSec = e * 60;
        const actC = v29cfl.find(c => c.taskId === el.dataset.taskId && nowSecLive >= c.os * 60 && nowSecLive < c.oe * 60);
        // v143: countdown badge & stardust hourglass are rendered exclusively by v121-core.js?v=157 in [data-v142-live] (zero flicker)
        if (strip.innerHTML) strip.innerHTML = "";
        const cEl = el.querySelector("[data-live-conflict]");
        if (cEl) {
          const cf = v29cfl.filter(c => c.taskId === el.dataset.taskId);
          if (!cf.length) { cEl.innerHTML = ""; }
          else {
            const act = cf.find(c => nowSecLive >= c.os * 60 && nowSecLive < c.oe * 60);
            cEl.innerHTML = act
              ? `<div class="text-[11px] font-semibold tabular-nums" style="color:#B45309">⚠ 与临时「${escapeHtml(act.ct.title)}」重叠中 · 距重叠结束 ${fmtDur(act.oe * 60 - nowSecLive)}</div>`
              : "";
          }
        }
        const stEl = el.querySelector("[data-live-status]");
        if (stEl && stEl.dataset.done !== "1") {
          if (actC) {
            stEl.textContent = "⏸ 已暂停 · 临时占用";
            stEl.className = "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800";
            stEl.dataset.pausedFlag = "1";
          } else if ((stEl.textContent || "").indexOf("⏸") === 0) {
            stEl.dataset.pausedFlag = "";
            if (nowSecLive >= s * 60 && nowSecLive < e * 60) {
              stEl.textContent = "● 正在进行中";
              stEl.className = "inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800";
            } else if (nowSecLive >= e * 60) {
              stEl.textContent = "时段已结束";
              stEl.className = "inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400";
            } else {
              stEl.textContent = "待打卡";
              stEl.className = "inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400";
            }
          }
        }
      });
      const tl = document.getElementById("timelineContainer");
      if (tl) {
        let anyLive = false;
        const realTodayLive = appState.selectedDate === getRealTodayIso();
        tl.querySelectorAll("article[data-task-id]").forEach(el => {
          const st = el.querySelector("[data-live-status]");
          const done = st && st.dataset.done === "1";
          const s = Number(el.dataset.liveStart), e = Number(el.dataset.liveEnd);
          const live = realTodayLive && !done && !isNaN(s) && !isNaN(e) && nowSecLive >= s * 60 && nowSecLive < e * 60;
          el.classList.toggle("v86-spotlight", live);
          if (live) anyLive = true;
        });
        tl.classList.toggle("v86-has-live", anyLive);
      }
      const rec = SCHEDULE_MAP[getRealTodayIso()];
      const box = document.getElementById("liveNowBox");
      const list = document.getElementById("liveSlotList");
      if (!rec || !rec.tasks || !box || !list) return;
      const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
      const slots = rec.tasks.map(t => {
        const m = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/.exec(t.time_range || "");
        if (!m) return null;
        return { t, s: +m[1] * 60 + +m[2], e: +m[3] * 60 + +m[4] };
      }).filter(Boolean).sort((a, b) => a.s - b.s);
      const cflT = v29ConflictsForDay(getRealTodayIso());
      const actOv = cflT.find(c => nowMin >= c.os && nowMin < c.oe);
      const cur = slots.find(x => nowMin >= x.s && nowMin < x.e);
      const next = slots.find(x => x.s > nowMin);
      const hm = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      if (actOv) {
        box.innerHTML = `<div class="flex items-center justify-between gap-2 text-xs font-semibold" style="color:#B45309"><span>⏸ ${escapeHtml(actOv.task.subject)} 已暂停 · 临时「${escapeHtml(actOv.ct.title)}」进行中</span><span class="tabular-nums">距临时结束 ${fmtDur(Math.round((actOv.ctEnd - nowMin) * 60))}</span></div><div class="mt-1 text-[11px] text-slate-500">${actOv.oe < actOv.taskEnd ? `计划 ${hm(actOv.oe)} 自动恢复 · 恢复后还剩 ${fmtDur(Math.round((actOv.taskEnd - actOv.oe) * 60))}` : "本段被临时任务整段占用，今日无需补做"}</div>`;
      } else if (cur) {
        const pct = Math.min(100, Math.round(((nowMin - cur.s) / (cur.e - cur.s)) * 100));
        box.innerHTML = `<div class="flex items-center justify-between gap-2 text-xs font-semibold" style="color:#0369A1"><span>进行中 · ${escapeHtml(cur.t.subject)}</span><span class="tabular-nums">距结束 ${fmtDur(Math.round((cur.e - nowMin) * 60))} · ${pct}%</span></div><div class="mt-1.5 h-1.5 rounded-full bg-white overflow-hidden"><div class="h-full rounded-full" style="width:${pct}%;background:#0EA5E9"></div></div><div class="mt-1 text-[11px] text-slate-500">${escapeHtml(cur.t.title || "")}</div>`;
      } else if (next) {
        box.innerHTML = `<div class="text-xs font-semibold tabular-nums" style="color:#0369A1">当前空闲 · 下一时段 ${escapeHtml(next.t.subject)} ${escapeHtml(next.t.time_range)}，还有 ${fmtDur(Math.round((next.s - nowMin) * 60))}</div>`;
      } else {
        box.innerHTML = `<div class="text-xs font-semibold text-slate-500">今日时段已全部结束，好好休息。</div>`;
      }
      const ctAct = ((appState.customTasks || {})[getRealTodayIso()] || []).map(ct => { const r = v29ParseRange(ct.timeRange); return r && !ct.done ? { ct, s: r.s, e: r.e } : null; }).filter(Boolean).find(x => nowMin >= x.s && nowMin < x.e);
      if (!actOv && ctAct) box.innerHTML += `<div class="mt-1.5 text-[11px] font-semibold tabular-nums" style="color:#0369A1">临时任务进行中 · ${escapeHtml(ctAct.ct.title)} · 距结束 ${fmtDur(Math.round((ctAct.e - nowMin) * 60))}</div>`;
      const slotRenderKey = getRealTodayIso() + "|" + slots.map(x => {
        const st = nowMin >= x.e ? "past" : (nowMin >= x.s ? "cur" : "next");
        const pz = st === "cur" && cflT.some(c => c.taskId === x.t.id && nowMin >= c.os && nowMin < c.oe);
        return x.t.id + ":" + x.t.time_range + ":" + st + ":" + (pz ? 1 : 0);
      }).join(",");
      if (list.dataset.v199Key !== slotRenderKey) {
        list.dataset.v199Key = slotRenderKey;
        list.innerHTML = slots.map(x => {
          const st = nowMin >= x.e ? "past" : (nowMin >= x.s ? "cur" : "next");
          const pz = st === "cur" && cflT.some(c => c.taskId === x.t.id && nowMin >= c.os && nowMin < c.oe);
          const wrap = pz ? "border:1px solid #FCD34D;background:#FFFBEB;" : st === "cur" ? "border:1px solid #38BDF8;background:#F0F9FF;" : st === "past" ? "border:1px solid #E2E8F0;background:#F8FAFC;opacity:.65;" : "border:1px solid #E2E8F0;background:#FFFFFF;";
          const mark = pz ? "⏸" : st === "past" ? "✓" : st === "cur" ? "▶" : "·";
          return `<div class="px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-[11px]" style="${wrap}"><span class="font-bold tabular-nums" style="color:#0284C7">${mark}</span><span class="tabular-nums text-slate-500">${escapeHtml(x.t.time_range)}</span><span class="font-semibold text-slate-700 truncate">${escapeHtml(x.t.subject)}</span><span class="text-slate-400 truncate hidden sm:inline">${escapeHtml(x.t.title || "")}</span></div>`;
        }).join("");
      }
    }

    function bindV93Events() {
      const gate = document.getElementById("v93RetestGate");
      const confirmBtn = document.getElementById("v93GateConfirm");
      const cancelBtn = document.getElementById("v93GateCancel");
      const welcome = document.getElementById("v93RetestWelcome");
      const welcomeEnter = document.getElementById("v93WelcomeEnter");
      const welcomeLater = document.getElementById("v93WelcomeLater");
      if (gate && cancelBtn) cancelBtn.addEventListener("click", v93CloseRetestGate);
      if (gate && confirmBtn) {
        confirmBtn.addEventListener("click", v93ConfirmRetestUnlock);
        gate.addEventListener("click", ev => { if (ev.target === gate) v93CloseRetestGate(); });
      }
      if (welcome && welcomeEnter) welcomeEnter.addEventListener("click", v93EnterRetestFromWelcome);
      if (welcome && welcomeLater) welcomeLater.addEventListener("click", () => v93CloseRetestWelcome());
      if (welcome) welcome.addEventListener("click", ev => { if (ev.target === welcome) v93CloseRetestWelcome(); });
      document.addEventListener("keydown", ev => {
        if (ev.key !== "Escape") return;
        if (welcome && !welcome.classList.contains("hidden")) { v93CloseRetestWelcome(); return; }
        if (gate && !gate.classList.contains("hidden")) v93CloseRetestGate();
      });
      document.addEventListener("click", ev => {
        const relock = ev.target.closest("[data-v93-retest-relock]");
        if (relock) { ev.preventDefault(); v93RelockRetest(); return; }
        const legacy = ev.target.closest("[data-v93-legacy]");
        if (legacy) { ev.preventDefault(); v93OpenInitialArchive(); return; }
        const back = ev.target.closest("#v93LegacyBack");
        if (back) { ev.preventDefault(); v93ExitInitialArchive(); return; }
        const retestSec = ev.target.closest("[data-v93-retest-sec]");
        if (retestSec) { ev.preventDefault(); v93CPGoRetestSection(retestSec.dataset.v93RetestSec); return; }
        const go = ev.target.closest("[data-v93-go]");
        if (go) {
          ev.preventDefault();
          if ((go.dataset.v93Go || "") === "circuitplan") v93CPGoSection(go.dataset.v93Scroll || "today");
          return;
        }
        const nav = ev.target.closest("[data-v93cp-nav]");
        if (nav) {
          ev.preventDefault();
          const d = v93CPAddDays(v93CPSelectedDate(), Number(nav.dataset.v93cpNav || 0));
          v93CPSetDate(d); v93CPRender(); return;
        }
        const today = ev.target.closest("[data-v93cp-today]");
        if (today) {
          ev.preventDefault();
          v93CPSetDate(v93CPClampDate(getRealTodayIso()));
          v93CPRender(); return;
        }
        const jump = ev.target.closest("[data-v93cp-jump]");
        if (jump) {
          ev.preventDefault();
          v93CPSetDate(jump.dataset.v93cpJump);
          v93CUi.cpSection = "today";
          v93CPRender();
          return;
        }
      });
      document.addEventListener("change", ev => {
        if (ev.target && ev.target.id === "v93CPDate") {
          v93CPSetDate(ev.target.value); v93CPRender(); return;
        }
        const task = ev.target && ev.target.closest("[data-v93cp-task]");
        if (task) {
          const iso = task.dataset.v93cpDate || v93CPSelectedDate();
          const examNo = task.dataset.v93cpExamNo;
          v93CPToggleTask(iso, task.dataset.v93cpTask, task.checked, examNo);
          return;
        }
        const note = ev.target && ev.target.closest("[data-v93cp-note]");
        if (note) {
          const st = v93CPState();
          st.notes[note.dataset.v93cpNote] = note.value;
          v68LSSet(V93_CP_KEY, st);
        }
      });
      v93RenderRetestLockUI();
      setTimeout(v93MaybeShowRetestWelcome, 350);
    }

    // ==================== INIT ====================
    document.addEventListener("DOMContentLoaded", () => {
      ensureMasteryMatrix();
      initThemeToggle();
      initNetworkStatusIndicator();
      registerPwaServiceWorker();
      bindEnhancedFeatureEvents();
      bindEvents();
      bindV8Events();
      bindV9Events();
      bindV10Events();
      bindV12Events();
      bindV15Events();
      bindV19Events();
      try { bindV61Events(); v61RenderNodes(); v61RenderFormulas(); v61RenderWeek(); } catch (e) { console.warn("v61 init", e); }
      try { bindV62Events(); v62RenderWord(); v62RenderAiReview(); } catch (e) { console.warn("v62 init", e); }
      try { bindV63Events(); v63RenderDiag(); v63RenderMethods(); v63RenderPages(); v63RenderQa(); v63RenderSleep(); } catch (e) { console.warn("v63 init", e); }
      try { bindV64Events(); v64RenderMonth(); v64RenderSchool(); v64PomoRender(); v64RenderRedo(); v64RenderGoal(); v64RenderMemo(); } catch (e) { console.warn("v64 init", e); }
      try { bindV93Events(); } catch (e) { console.warn("v93 init", e); }
      try { bindV65Events(); v65RenderViewMode(); v65RenderRest(); v67InitTimerPref(); } catch (e) { console.warn("v65 init", e); }
      bindV20Events();
      bindV32Events();
      v33ReapplyMoves();
      try { v53AutoSnapshot(); } catch (e) {}
      try { v55HandleRedirect(); } catch (e) {}
      setTimeout(() => { try { v55AutoDaily(); } catch (e) {} }, 1500);
      setInterval(notifTick, 20000);
      liveTick();
      setInterval(liveTick, 1000);
      updateNavPaperLibBadge();
      renderMilestonesSidebar();
      renderMiniCalendar();
      try { v93ApplyStudyModeUI(); } catch (e) { console.warn("study mode init", e); }
      switchTab(v93StudyModeActive() && !v93CUi.legacy ? "circuitplan" : (isExamWeekWindow() ? "examday" : "today"));
      try { v68RenderRetest(); } catch (e) {}
      if (syncConfig.token && syncConfig.gistId) {
        setSyncIndicator("ok", "云同步已就绪");
        if (syncConfig.autoSync) pullFromCloud(true);
      }
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
      let _lastTodayRefresh = Date.now();
      let _lastTodayDate = getRealTodayIso();
      setInterval(() => {
        if (document.hidden) return;
        const curDate = getRealTodayIso();
        // v196: 仅在跨零点日期变化时重建今日视图，避免每60秒重绘DOM导致页面抽搐抖动（实时倒计时已由liveTick每秒平滑更新）
        if (curDate !== _lastTodayDate) {
          _lastTodayDate = curDate;
          if (appState.activeTab === "today") {
            _lastTodayRefresh = Date.now();
            renderTodayView();
          }
        }
      }, 60000);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          liveTick();
          if (syncConfig.autoSync && syncConfig.token && syncConfig.gistId && Date.now() - _lastCloudPullTryAt > 120000) {
            pullFromCloud(true);
          }
          if (Date.now() - _lastTodayRefresh > 60000 && appState.activeTab === "today" && appState.selectedDate === getRealTodayIso()) {
            _lastTodayRefresh = Date.now();
            renderTodayView();
          }
        }
      });
    });
