/* 28考研打卡 · v208 等价重构模块: src/core/ui-hooks-post.js */
(function(){
  function mountV100Nav(){
    var nav = document.getElementById("initialSidebarNav");
    if (!nav || document.getElementById("v100NavBtn")) return;
    var b = document.createElement("button");
    b.id = "v100NavBtn";
    b.type = "button";
    b.className = "tab-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition text-slate-700 hover:bg-slate-100";
    b.innerHTML = '<span>🏅</span><span>成就 · 战报 · 视图</span>';
    b.addEventListener("click", function(){
      if (window.KaoyanRouter) {
        window.KaoyanRouter.show("view-v100-hub", { activeBtn: b });
      } else {
        document.querySelectorAll("main section[id^='view-'], .view-panel").forEach(function(p){ p.classList.add("hidden"); });
        var hub = document.getElementById("view-v100-hub");
        if (hub) hub.classList.remove("hidden");
      }
      try { if (typeof v52RenderToday === "function") v52RenderToday(); } catch(e){}
      try { if (typeof v65RenderViewMode === "function") v65RenderViewMode(); } catch(e){}
    });
    b.className = "tab-btn w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition text-slate-700 hover:bg-slate-100";
    var statsBody = document.getElementById("v102StatsBody");
    if (statsBody) statsBody.appendChild(b);
    else nav.appendChild(b);
  }
  document.addEventListener("click", function(e){
    var vb = e.target && e.target.closest ? e.target.closest("[data-v69-go='v95vocab']") : null;
    if (vb) {
      e.preventDefault();
      e.stopPropagation();
      var hub100 = document.getElementById("view-v100-hub");
      if (hub100) hub100.classList.add("hidden");
      if (typeof window.openV95Vocab === "function") {
        window.openV95Vocab();
      } else {
        var btn = document.getElementById("v95NavBtn");
        if (btn) btn.click();
      }
      return;
    }
    var v65Btn = e.target && e.target.closest ? e.target.closest("#btnV65Focus, #btnV65Full") : null;
    if (v65Btn) {
      e.preventDefault();
      e.stopPropagation();
      var m65 = v65Btn.id === "btnV65Full" ? "full" : "focus";
      if (typeof window.v65SetView === "function") window.v65SetView(m65);
      return;
    }
    var goToday = e.target && e.target.closest ? e.target.closest("[data-v119-go-today]") : null;
    if (goToday) {
      e.preventDefault();
      var hubT = document.getElementById("view-v100-hub");
      if (hubT) hubT.classList.add("hidden");
      var todayTab = document.querySelector(".tab-btn[data-tab='today']");
      if (todayTab) todayTab.click();
      return;
    }
    var j108 = e.target && e.target.closest ? e.target.closest("[data-v108-jump]") : null;
    if (j108) {
      e.preventDefault();
      var spec = String(j108.getAttribute("data-v108-jump") || "");
      var parts = spec.split(":");
      var dest = parts[0], subKey = parts[1] || "";
      var hubH = document.getElementById("view-v100-hub");
      if (hubH) hubH.classList.add("hidden");
      var v95H = document.getElementById("view-v95hub");
      if (v95H) v95H.classList.add("hidden");
      var v97H = document.getElementById("view-v97freenote");
      if (v97H) v97H.classList.add("hidden");
      if (dest === "paperlib") {
        if (typeof switchTab === "function") switchTab("paperlib");
        else { var tb1 = document.querySelector(".tab-btn[data-tab='paperlib']"); if (tb1) tb1.click(); }
        if (subKey) {
          setTimeout(function(){
            var sel = document.getElementById("paperLibSubjectFilter") || document.querySelector("#view-paperlib select");
            if (sel) {
              var map = { math: "考研数学", signal: "西大844信号与系统", english: "考研英语", politics: "考研政治" };
              var want = map[subKey] || subKey;
              for (var i = 0; i < sel.options.length; i++) {
                if (sel.options[i].value === want || sel.options[i].value === subKey || sel.options[i].text.indexOf(want) !== -1) {
                  sel.value = sel.options[i].value;
                  sel.dispatchEvent(new Event("change", { bubbles: true }));
                  break;
                }
              }
            }
          }, 60);
        }
      } else if (dest === "review") {
        if (typeof switchTab === "function") switchTab("review");
        else { var tb2 = document.querySelector(".tab-btn[data-tab='review']"); if (tb2) tb2.click(); }
        if (subKey) {
          setTimeout(function(){
            var sel = document.getElementById("mistakeFilterSubject") || document.querySelector("#view-review select");
            if (sel) {
              for (var i = 0; i < sel.options.length; i++) {
                if (sel.options[i].value === subKey || sel.options[i].text.indexOf(subKey) !== -1) {
                  sel.value = sel.options[i].value;
                  sel.dispatchEvent(new Event("change", { bubbles: true }));
                  break;
                }
              }
            }
          }, 60);
        }
      } else if (dest === "exam") {
        if (typeof switchTab === "function") switchTab("exam");
        else { var tb3 = document.querySelector(".tab-btn[data-tab='exam']"); if (tb3) tb3.click(); }
      }
      return;
    }
    var topChk = e.target && e.target.closest ? e.target.closest("#topSwitchCheckin") : null;
    if (topChk) {
      var h100 = document.getElementById("view-v100-hub");
      var h95 = document.getElementById("view-v95hub");
      var wasSpecial = (h100 && !h100.classList.contains("hidden")) || (h95 && !h95.classList.contains("hidden"));
      if (h100) h100.classList.add("hidden");
      if (h95) h95.classList.add("hidden");
      if (wasSpecial) {
        setTimeout(function(){
          if (typeof switchTab === "function") switchTab("today");
          else { var tt = document.querySelector(".tab-btn[data-tab='today']"); if (tt) tt.click(); }
        }, 0);
      }
    }
    var ob = e.target && e.target.closest ? e.target.closest(".tab-btn[data-tab], #v95NavBtn, #topSwitchPlotter") : null;
    if (ob) {
      var hub = document.getElementById("view-v100-hub");
      if (hub) hub.classList.add("hidden");
    }
  }, true);
  document.addEventListener("click", function(e){
    var pb = e.target && e.target.closest ? e.target.closest(".exam-phase-btn") : null;
    if (!pb) return;
    window._v107ExamPhase = pb.dataset.phase || "all";
    document.querySelectorAll(".exam-phase-btn").forEach(function(x){
      var on = (x.dataset.phase || "all") === window._v107ExamPhase;
      x.className = on
        ? "exam-phase-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0369A1] text-white"
        : "exam-phase-btn px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white text-slate-600 border border-slate-200 hover:bg-slate-50";
    });
    try { if (typeof renderExamList === "function") renderExamList(); } catch(err){}
  });
  // v109/v181: 3-day backup/sync gentle reminder dot on top-right Data & Settings button
  function parseBackupTs(raw){
    if (!raw) return 0;
    var s = String(raw).trim().replace(/^"|"$/g, "");
    if (!s) return 0;
    if (/^\d{10,13}$/.test(s)) return Number(s);
    var n = new Date(s).getTime();
    return isFinite(n) && n > 0 ? n : 0;
  }
  function checkBackupFreshness(){
    try {
      var dot = document.getElementById("syncHeaderDot");
      var btn = document.getElementById("btnTopMoreMenu");
      if (!dot || !btn) return;
      var ts = [
        localStorage.getItem("kaoyan28_v95_last_backup"),
        localStorage.getItem("kaoyan28_v95_last_bk"),
        localStorage.getItem("kaoyan28_last_backup"),
        (typeof syncConfig !== "undefined" && syncConfig && syncConfig.lastSyncedAt) || ""
      ].map(parseBackupTs).filter(function(n){ return n > 0; });
      var latest = ts.length ? Math.max.apply(null, ts) : 0;
      var stale = !latest || (Date.now() - latest) > 3 * 86400000;
      if (stale) {
        dot.style.background = "#F59E0B";
        dot.classList.add("animate-pulse");
        btn.title = "距上次备份/云同步已超 3 天，点此导出或同步防丢";
      } else {
        dot.style.background = "";
        dot.classList.remove("animate-pulse");
        btn.title = "云同步、备份恢复与周报";
      }
    } catch(e){}
  }
  window.__v181RefreshBackupDot = checkBackupFreshness;
  setTimeout(checkBackupFreshness, 1200);
  // v110b: Disable browser autofill on all inputs/textareas so Edge never auto-fills old text into search boxes
  function disableAutofillEverywhere(){
    try {
      document.querySelectorAll("input, textarea").forEach(function(el){
        if (el.type === "file" || el.type === "checkbox" || el.type === "radio") return;
        if (!el.getAttribute("autocomplete")) el.setAttribute("autocomplete", "off");
      });
    } catch(e){}
  }
  document.addEventListener("focusin", function(e){ var el = e.target; if (el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && el.type !== "file" && el.type !== "checkbox" && el.type !== "radio" && !el.getAttribute("autocomplete")) el.setAttribute("autocomplete", "off"); }, true);
  setTimeout(disableAutofillEverywhere, 200);
  // v106b: Prevent tablet on-screen keyboard from popping up when switching sections/tabs/modals
  document.addEventListener("click", function(e){
    var navHit = e.target && e.target.closest ? e.target.closest(".tab-btn, .subsec-btn, [data-v95-tab], [data-v95], [data-v69-go], summary, #btnOpenSearch, #topSwitchCheckin, #topSwitchPlotter, #topSwitchFreenote") : null;
    if (navHit) {
      var ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) {
        try { ae.blur(); } catch (err) {}
      }
    }
  }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountV100Nav);
  else mountV100Nav();
  setTimeout(mountV100Nav, 400);
})();
;
/* ==================== v167: Minimalist Focus Countdown + Original Golden Hourglass + Universal Timer Persistence + Temporary Affairs ==================== */
  (function () {
    const MAIN_TIMER_KEY = "kaoyan28_v167_main_timer";
    let v167HgEl = null;
    let v167ModalAction = null;

    function fmtMMSS(sec) {
      sec = Math.max(0, Math.floor(sec));
      const m = Math.floor(sec / 60), s = sec % 60;
      return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    }
    function fmtHM(ms) {
      const d = new Date(ms);
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }

    function v167SaveMainTimer() {
      try {
        const t = appState.timer;
        const payload = {
          totalSec: t.totalSec,
          remainingSec: t.remainingSec,
          running: !!t.running,
          endAt: t.endAt || null,
          modeLabel: t.modeLabel || "",
          presetSlot: t.presetSlot || "",
          startedRemainingSec: t.startedRemainingSec || t.totalSec,
          creditTaskId: t.creditTaskId || null,
          creditDate: t.creditDate || null,
          isFocusMode: !!t.isFocusMode,
          focusSubject: t.focusSubject || "",
          focusTitle: t.focusTitle || "",
          focusRange: t.focusRange || "",
          activeAffair: t.activeAffair || null,
          affairLogs: Array.isArray(t.affairLogs) ? t.affairLogs : [],
          savedAt: Date.now()
        };
        localStorage.setItem(MAIN_TIMER_KEY, JSON.stringify(payload));
      } catch (e) {}
    }
    window.v167SaveMainTimer = v167SaveMainTimer;

    function ensureFocusHourglass() {
      const mount = document.getElementById("v167FocusHgMount");
      if (!mount) return null;
      if (v167HgEl && v167HgEl.isConnected) return v167HgEl;
      if (typeof window.__v121CreateHourglass === "function") {
        mount.innerHTML = "";
        v167HgEl = window.__v121CreateHourglass(96, 122, "hero");
        mount.appendChild(v167HgEl);
        return v167HgEl;
      }
      return null;
    }

    function v167RenderFocusView() {
      const t = appState.timer;
      const clk = document.getElementById("v167FocusClock");
      if (!clk) return;

      const total = Math.max(1, Number(t.totalSec) || 1);
      const rem = Math.max(0, Number(t.remainingSec) || 0);
      const elapsedFrac = Math.max(0.02, Math.min(1, 1 - rem / total));
      const remainPct = Math.max(0, Math.min(100, Math.round((rem / total) * 100)));

      clk.textContent = formatClock(rem);
      const bar = document.getElementById("v167FocusBar");
      if (bar) bar.style.width = remainPct + "%";
      const pctEl = document.getElementById("v167FocusPctText");
      if (pctEl) pctEl.textContent = remainPct + "%";

      const subEl = document.getElementById("v167FocusSubjectBadge");
      if (subEl) subEl.textContent = t.focusSubject || (t.modeLabel ? t.modeLabel.split(" · ")[0] : "专注学习");
      const rngEl = document.getElementById("v167FocusRangeBadge");
      if (rngEl) rngEl.textContent = t.focusRange || t.presetSlot || "";
      const titleEl = document.getElementById("v167FocusTitle");
      if (titleEl) titleEl.textContent = t.focusTitle || t.modeLabel || "专注倒计时";

      const etaEl = document.getElementById("v167FocusFinishEta");
      if (etaEl) {
        if (t.running && t.endAt) etaEl.textContent = "预计 " + fmtHM(t.endAt) + " 结束";
        else if (t.activeAffair) etaEl.textContent = "临时事务暂停中";
        else if (rem === 0) etaEl.textContent = "已完成";
        else etaEl.textContent = "预计 " + fmtHM(Date.now() + rem * 1000) + " 结束";
      }

      const pill = document.getElementById("v167FocusStatusPill");
      if (pill) {
        if (t.running) {
          pill.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span> 距结束 · 专注中';
          pill.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border border-amber-300 bg-amber-50 text-amber-800";
        } else if (t.activeAffair) {
          pill.innerHTML = '<span class="w-2 h-2 rounded-full bg-orange-500"></span> 临时事务已暂停';
          pill.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border border-orange-300 bg-orange-50 text-orange-800";
        } else if (rem === 0) {
          pill.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500"></span> 本段已结束';
          pill.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border border-emerald-300 bg-emerald-50 text-emerald-800";
        } else {
          pill.innerHTML = '<span class="w-2 h-2 rounded-full bg-slate-400"></span> 待开始';
          pill.className = "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border border-slate-200 bg-slate-50 text-slate-600";
        }
      }

      // Mount & sync the EXACT original v121 golden stardust hourglass (theme = "amber")
      const hg = ensureFocusHourglass();
      if (hg && typeof window.__v121SetHourglassState === "function") {
        window.__v121SetHourglassState(hg, rem === 0 ? 1 : elapsedFrac, !!t.running && rem > 0, "amber");
      }

      // Primary Start Button: LOCKED (cannot directly pause!) once running or during active affair
      const startBtn = document.getElementById("v167FocusStartBtn");
      if (startBtn) {
        if (t.running) {
          startBtn.disabled = true;
          startBtn.textContent = "🔒 专注进行中 · 无法直接暂停（需添加临时事务）";
          startBtn.className = "flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-100/80 text-amber-800/80 border border-amber-200 cursor-not-allowed";
        } else if (t.activeAffair) {
          startBtn.disabled = true;
          startBtn.textContent = "⏸ 已因临时事务暂停 · 请先结束上方事务";
          startBtn.className = "flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-orange-100/80 text-orange-800/80 border border-orange-200 cursor-not-allowed";
        } else if (rem === 0) {
          startBtn.disabled = false;
          startBtn.textContent = "↻ 重新开始本段倒计时";
          startBtn.className = "flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition";
        } else {
          startBtn.disabled = false;
          startBtn.textContent = "▶ 开始专注倒计时";
          startBtn.className = "flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition";
        }
      }

      // Active Temporary Affair Banner
      const affBox = document.getElementById("v167AffairActiveBox");
      if (affBox) {
        if (t.activeAffair) {
          affBox.classList.remove("hidden");
          const nm = document.getElementById("v167AffairActiveName");
          if (nm) nm.textContent = t.activeAffair.label || "临时有事";
          const elp = document.getElementById("v167AffairElapsed");
          if (elp) elp.textContent = "已耗时 " + fmtMMSS((Date.now() - t.activeAffair.startAt) / 1000);
        } else {
          affBox.classList.add("hidden");
        }
      }

      // Affair Logs
      const logs = Array.isArray(t.affairLogs) ? t.affairLogs : [];
      const cntBadge = document.getElementById("v167AffairCountBadge");
      if (cntBadge) cntBadge.textContent = logs.length + " 条记录";
      const logList = document.getElementById("v167AffairLogList");
      if (logList) {
        if (!logs.length) {
          logList.innerHTML = '<div class="text-slate-400">暂无临时事务记录</div>';
        } else {
          logList.innerHTML = logs.map((lg, idx) =>
            '<div class="flex items-center justify-between gap-2 py-1 border-b border-slate-100 last:border-0">' +
              '<span class="font-medium text-slate-700">' + (idx + 1) + '. ' + escapeHtml(lg.label) + '</span>' +
              '<span class="text-slate-500 tabular-nums">' + fmtHM(lg.startAt) + '–' + fmtHM(lg.endAt) + '（' + fmtMMSS(lg.durSec) + '）</span>' +
            '</div>'
          ).join("");
        }
      }
    }
    window.v167RenderFocusView = v167RenderFocusView;

    function openV167Modal(icon, title, desc, okText, cancelText, onOk) {
      const m = document.getElementById("v167ConfirmModal");
      if (!m) return;
      document.getElementById("v167ModalIcon").textContent = icon;
      document.getElementById("v167ModalTitle").textContent = title;
      document.getElementById("v167ModalDesc").textContent = desc;
      document.getElementById("v167ModalOk").textContent = okText;
      document.getElementById("v167ModalCancel").textContent = cancelText;
      v167ModalAction = onOk;
      m.classList.remove("hidden");
      m.classList.add("flex");
    }
    function closeV167Modal() {
      const m = document.getElementById("v167ConfirmModal");
      if (!m) return;
      m.classList.add("hidden");
      m.classList.remove("flex");
      v167ModalAction = null;
    }

    function requestTempAffair(label) {
      label = String(label || "").trim();
      if (!label) { showToast("请输入临时事务名称"); return; }
      const t = appState.timer;
      if (t.activeAffair) {
        showToast("当前已有进行中的临时事务，请先结束并恢复倒计时");
        return;
      }
      if (!t.running) {
        showToast("当前倒计时未在运行，无需因临时事务暂停");
        return;
      }
      openV167Modal(
        "⏸",
        "是否暂停倒计时？",
        "你添加了临时事务「" + label + "」。确认后将暂停当前倒计时，并开始记录该事务耗时；完成后可随时一键恢复。",
        "确认暂停",
        "取消",
        function () {
          timerTick();
          if (t.intervalId) clearInterval(t.intervalId);
          t.intervalId = null;
          t.running = false;
          t.endAt = null;
          t.activeAffair = { label: label, startAt: Date.now() };
          releaseWake();
          v167SaveMainTimer();
          updateTimerUI();
          showToast("已因「" + label + "」暂停倒计时");
        }
      );
    }

    function requestResumeFromAffair() {
      const t = appState.timer;
      if (!t.activeAffair) return;
      const durSec = Math.max(1, Math.round((Date.now() - t.activeAffair.startAt) / 1000));
      openV167Modal(
        "▶",
        "是否恢复倒计时？",
        "临时事务「" + t.activeAffair.label + "」已耗时 " + fmtMMSS(durSec) + "。确认后将记录本次事务，并立即从剩余时间继续倒计时。",
        "确认恢复",
        "继续暂停",
        function () {
          const aff = t.activeAffair;
          if (!Array.isArray(t.affairLogs)) t.affairLogs = [];
          t.affairLogs.push({ label: aff.label, startAt: aff.startAt, endAt: Date.now(), durSec: durSec });
          t.activeAffair = null;
          if (t.remainingSec > 0) {
            t.running = true;
            t.startedRemainingSec = t.remainingSec;
            t.endAt = Date.now() + t.remainingSec * 1000;
            if (t.intervalId) clearInterval(t.intervalId);
            t.intervalId = setInterval(timerTick, 500);
            acquireWake();
          }
          v167SaveMainTimer();
          updateTimerUI();
          showToast("已恢复倒计时，继续保持专注！");
        }
      );
    }

    function restoreAllPersistedTimers() {
      // 1. Restore Main / Focus Timer
      try {
        const raw = localStorage.getItem(MAIN_TIMER_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved && saved.totalSec > 0) {
            const t = appState.timer;
            t.totalSec = saved.totalSec;
            t.modeLabel = saved.modeLabel || t.modeLabel;
            t.presetSlot = saved.presetSlot || t.presetSlot;
            t.startedRemainingSec = saved.startedRemainingSec || saved.totalSec;
            t.creditTaskId = saved.creditTaskId || null;
            t.creditDate = saved.creditDate || null;
            t.isFocusMode = !!saved.isFocusMode;
            t.focusSubject = saved.focusSubject || "";
            t.focusTitle = saved.focusTitle || "";
            t.focusRange = saved.focusRange || "";
            t.activeAffair = saved.activeAffair || null;
            t.affairLogs = Array.isArray(saved.affairLogs) ? saved.affairLogs : [];

            if (saved.running && saved.endAt) {
              const rem = Math.max(0, Math.ceil((saved.endAt - Date.now()) / 1000));
              t.remainingSec = rem;
              if (rem > 0) {
                t.running = true;
                t.endAt = saved.endAt;
                if (t.intervalId) clearInterval(t.intervalId);
                t.intervalId = setInterval(timerTick, 500);
                acquireWake();
              } else {
                t.running = false;
                t.endAt = null;
                v167SaveMainTimer();
              }
            } else {
              t.running = false;
              t.endAt = null;
              t.remainingSec = Math.max(0, Number(saved.remainingSec) || 0);
            }
            updateTimerUI();
            if (t.isFocusMode && (t.running || t.activeAffair)) {
              switchTab("focus");
            }
          }
        }
      } catch (e) {}

      // 2. Restore Pomodoro Timer
      try {
        const rawP = localStorage.getItem("kaoyan28_v167_pomo_timer");
        if (rawP && typeof v64p !== "undefined") {
          const sp = JSON.parse(rawP);
          if (sp && sp.len) {
            v64p.len = sp.len;
            if (sp.run && sp.endAt) {
              v64p.left = Math.max(0, Math.ceil((sp.endAt - Date.now()) / 1000));
              if (v64p.left > 0) {
                v64p.run = true; v64p.endAt = sp.endAt;
                if (v64p.tid) clearInterval(v64p.tid);
                v64p.tid = setInterval(v167PomoTick, 500);
              } else {
                v64p.run = false; v64p.endAt = null; v64p.left = v64p.len * 60;
                v167SavePomo();
              }
            } else {
              v64p.run = false; v64p.endAt = null; v64p.left = Number(sp.left) || v64p.len * 60;
            }
            v64PomoRender();
          }
        }
      } catch (e) {}

      // 3. Restore Retest Circuit Mock Timer
      try {
        const rawV = localStorage.getItem("kaoyan28_v167_v70_timer");
        if (rawV && typeof v70CUi !== "undefined" && v70CUi.mock) {
          const sv = JSON.parse(rawV);
          const m = v70CUi.mock;
          if (sv && sv.len) {
            m.len = sv.len;
            if (sv.run && sv.endAt) {
              m.left = Math.max(0, Math.ceil((sv.endAt - Date.now()) / 1000));
              if (m.left > 0) {
                m.run = true; m.endAt = sv.endAt;
                if (m.tid) clearInterval(m.tid);
                m.tid = setInterval(v167V70MockTick, 500);
              } else {
                m.run = false; m.endAt = null; m.left = 0;
                v167SaveV70Mock();
              }
            } else {
              m.run = false; m.endAt = null; m.left = Number(sv.left) || m.len * 60;
            }
            v70MockRender();
          }
        }
      } catch (e) {}
    }

    function bindV167FocusEvents() {
      const backBtn = document.getElementById("v167FocusBackBtn");
      if (backBtn) backBtn.addEventListener("click", () => { switchTab("today"); });

      const startBtn = document.getElementById("v167FocusStartBtn");
      if (startBtn) startBtn.addEventListener("click", () => {
        const t = appState.timer;
        if (t.running || t.activeAffair) return;
        if (t.remainingSec <= 0) t.remainingSec = t.totalSec;
        t.running = true;
        t.startedRemainingSec = t.remainingSec;
        t.endAt = Date.now() + t.remainingSec * 1000;
        if (t.intervalId) clearInterval(t.intervalId);
        t.intervalId = setInterval(timerTick, 500);
        acquireWake();
        v167SaveMainTimer();
        updateTimerUI();
      });

      const endBtn = document.getElementById("v167FocusEndBtn");
      if (endBtn) endBtn.addEventListener("click", () => {
        openV167Modal(
          "⏹",
          "确认结束本次专注？",
          "结束将清空当前倒计时进度并返回今日打卡页。",
          "确认结束",
          "取消",
          function () {
            const t = appState.timer;
            if (t.intervalId) clearInterval(t.intervalId);
            t.intervalId = null; t.running = false; t.endAt = null;
            t.activeAffair = null; t.isFocusMode = false;
            t.remainingSec = t.totalSec;
            releaseWake();
            v167SaveMainTimer();
            updateTimerUI();
            switchTab("today");
            showToast("已结束本次专注");
          }
        );
      });

      const quickWrap = document.getElementById("v167AffairQuickBtns");
      if (quickWrap) quickWrap.addEventListener("click", e => {
        const b = e.target.closest("[data-v167-affair]");
        if (b) requestTempAffair(b.getAttribute("data-v167-affair"));
      });

      const addBtn = document.getElementById("v167AffairAddBtn");
      const custIn = document.getElementById("v167AffairCustomIn");
      if (addBtn && custIn) {
        addBtn.addEventListener("click", () => {
          const v = custIn.value.trim();
          if (!v) { showToast("请输入临时事务名称"); return; }
          custIn.value = "";
          requestTempAffair(v);
        });
      }

      const resBtn = document.getElementById("v167AffairResumeBtn");
      if (resBtn) resBtn.addEventListener("click", requestResumeFromAffair);

      const mCancel = document.getElementById("v167ModalCancel");
      const mOk = document.getElementById("v167ModalOk");
      if (mCancel) mCancel.addEventListener("click", closeV167Modal);
      if (mOk) mOk.addEventListener("click", () => {
        const fn = v167ModalAction;
        closeV167Modal();
        if (typeof fn === "function") fn();
      });

      // Keep active temporary affair elapsed clock ticking every second
      setInterval(() => {
        if (appState.timer && appState.timer.activeAffair && !document.hidden) {
          const elp = document.getElementById("v167AffairElapsed");
          if (elp) elp.textContent = "已耗时 " + fmtMMSS((Date.now() - appState.timer.activeAffair.startAt) / 1000);
        }
      }, 1000);

      // Sync ALL timers immediately when returning from background / phone lock screen
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
          if (appState.timer && appState.timer.running) timerTick();
          if (typeof v167PomoTick === "function") v167PomoTick();
          if (typeof v167V70MockTick === "function") v167V70MockTick();
          v167RenderFocusView();
        }
      });
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        bindV167FocusEvents();
        setTimeout(restoreAllPersistedTimers, 120);
      });
    } else {
      bindV167FocusEvents();
      setTimeout(restoreAllPersistedTimers, 120);
    }
  })();
