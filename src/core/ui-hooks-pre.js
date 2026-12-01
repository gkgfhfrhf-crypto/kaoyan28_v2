/* 28考研打卡 · v208 等价重构模块: src/core/ui-hooks-pre.js */
(function () {
  function hasData() {
    try {
      return [appState.checkins, appState.exams, appState.reviews, appState.mistakes].some(function (o) {
        return o && (Array.isArray(o) ? o.length : Object.keys(o).length);
      });
    } catch (e) { return false; }
  }
  function show() {
    var last = 0, snooze = "", today = "";
    try { last = Number(localStorage.getItem("kaoyan28_last_backup")) || 0; snooze = localStorage.getItem("kaoyan28_backup_snooze") || ""; } catch (e) {}
    try { today = getRealTodayIso(); } catch (e) { today = new Date().toISOString().slice(0, 10); }
    if (!hasData() || snooze === today) return;
    var days = last ? Math.floor((Date.now() - last) / 864e5) : null;
    if (last && days < 7) return;
    var bar = document.createElement("div");
    bar.id = "backupReminder";
    bar.setAttribute("role", "status");
    bar.style.cssText = "background:#FEF3C7;color:#78350F;border-bottom:1px solid #FCD34D;padding:8px 16px;font-size:13px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:center";
    bar.innerHTML = "<span>" + (last ? "已经 " + days + " 天没有导出备份了。" : "你还没有导出过备份。") + "记录只保存在这台平板的浏览器里，建议现在导出一份。</span>" +
      '<button type="button" id="bkNow" style="background:#78350F;color:#fff;border-radius:8px;padding:4px 12px;font-weight:600">立即导出</button>' +
      '<button type="button" id="bkLater" style="border:1px solid #B45309;border-radius:8px;padding:4px 12px">今天不再提醒</button>';
    var hd = document.querySelector("header");
    hd.parentNode.insertBefore(bar, hd.nextSibling);
    document.getElementById("bkNow").onclick = function () { exportBackupJson(); };
    document.getElementById("bkLater").onclick = function () {
      try { localStorage.setItem("kaoyan28_backup_snooze", today); } catch (e) {}
      bar.remove();
    };
  }
  window.addEventListener("load", function () { setTimeout(show, 1200); });
})();
;
/* v16/v189: 语义一一对应配色（每个功能块与导航、分科四科严格同色） + fold/search behaviour */
(function () {
  var PAL = ["sky","mint","amber","violet","coral","teal","indigo","gold","rose","lime","plum","lake","sakura","steel"];
  var SEL = '[class*="v15-card-"],.v17-card,div.rounded-2xl.border.shadow-sm:not(.p-2),div.rounded-2xl.border.shadow-xs';
  function pickSemanticPal(el, host, n) {
    var id = el.id || "", cls = typeof el.className === "string" ? el.className : "", hid = host ? (host.id || "") : "";
    // 1. 左侧常驻模块（固定专属暖色，与桔黄背景和谐统一）
    if (id === "initialSidebarCal") return "gold";
    if (id === "initialSidebarMilestones") return "rose";
    // 2. 今日打卡主页（暖杏桔橙/暖金/玫瑰暖色与桔黄背景和谐统一，仅保留顶部倒计时蓝色）
    if (cls.indexOf("v17c-today") > -1) return "coral";
    if (id === "liveClockCard" || cls.indexOf("v17c-liveclock") > -1) return "amber";
    if (id === "notifCard" || cls.indexOf("v17c-notif") > -1) return "gold";
    if (id === "missedTasksSection" || cls.indexOf("v17c-missed") > -1) return "rose";
    if (id === "customTaskForm" || cls.indexOf("v17c-customform") > -1) return "amber";
    if (id.indexOf("v101") > -1 || id.indexOf("status") > -1 || cls.indexOf("v101") > -1) return "amber";
    // 3. 分科区（与当前选中四科颜色严格一一对应）
    if (hid === "view-subjects") {
      var subTheme = document.body.getAttribute("data-subject-theme") || "";
      if (cls.indexOf("v17c-subbody") > -1 || cls.indexOf("v17c-subhub") > -1 || id === "v70HeatmapCard") {
        if (subTheme === "math") return "sky";
        if (subTheme === "signal") return "teal";
        if (subTheme === "english") return "amber";
        if (subTheme === "politics") return "violet";
      }
      if (el.querySelector && el.querySelector("#v63PageSearch")) return "lake";
    }
    // 4. 各功能大页与左栏导航严格一一对应
    if (hid === "view-review") {
      if (cls.indexOf("v17c-sr") > -1) return "sky";
      if (cls.indexOf("v17c-flashcard") > -1) return "violet";
      if (cls.indexOf("v17c-mistake-import") > -1) return "indigo";
      if (cls.indexOf("v17c-mistake-quiz") > -1) return "lake";
      if (cls.indexOf("v17c-review-archive") > -1) return "steel";
      return "sakura";
    }
    if (hid === "view-paperlib") {
      if (cls.indexOf("v17c-pl-drop") > -1) return "lake";
      if (cls.indexOf("v17c-pl-list") > -1) return "indigo";
      return "plum";
    }
    if (hid === "view-exam") {
      if (cls.indexOf("v17c-exam-timer") > -1) return "sky";
      if (cls.indexOf("v17c-exam-check") > -1) return "amber";
      if (cls.indexOf("v17c-exam-list") > -1) return "indigo";
      return "coral";
    }
    if (hid === "view-calendar") {
      if (cls.indexOf("v17c-cal-weekly") > -1) return "sky";
      if (cls.indexOf("v17c-cal-score") > -1) return "teal";
      if (cls.indexOf("v17c-cal-compare") > -1) return "rose";
      if (cls.indexOf("v17c-cal-full") > -1) return "indigo";
      return "gold";
    }
    if (hid === "view-cet4") return "lime";
    if (hid === "view-retest" || hid === "view-circuitplan") return "lake";
    if (hid === "view-examday") return "rose";
    if (hid === "view-plotter") return "teal";
    if (hid === "view-v100-hub") return ["sky","mint","amber","violet","coral","indigo"][n % 6];
    // 默认按板块顺序取暖杏/暖金/蜜桃/玫瑰/丁香，适配桔黄背景
    var fallback = ["amber","gold","rose","coral","sakura","violet"];
    return fallback[n % fallback.length];
  }
  function syncSubjectCardTheme() {
    var subTheme = document.body.getAttribute("data-subject-theme");
    if (!subTheme) return;
    var map = { math: "sky", signal: "teal", english: "amber", politics: "violet" };
    var targetPal = map[subTheme];
    if (!targetPal) return;
    var sec = document.getElementById("view-subjects");
    if (!sec) return;
    sec.querySelectorAll(".v17c-subbody.pn, .v17c-subhub.pn, #v70HeatmapCard.pn").forEach(function (el) {
      PAL.forEach(function (p) { el.classList.remove("pn-" + p); });
      el.classList.add("pn-" + targetPal);
    });
  }
  function paint() {
    var counters = new Map();
    document.querySelectorAll(SEL).forEach(function (el) {
      if (el.classList.contains("pn")) return;
      if (el.closest(".fixed") || el.parentElement && el.parentElement.closest(".pn")) return;
      if (el.matches(".hidden") || el.className.indexOf("shadow-xl") > -1) return;
      var host = el.closest("section[id],main,[id^=view]") || document.body;
      var n = counters.get(host) || 0; counters.set(host, n + 1);
      var palName = pickSemanticPal(el, host, n);
      el.classList.add("pn", "pn-" + palName);
      if (!el.querySelector(":scope > .pn-fl")) {
        var f1 = document.createElement("i"); f1.className = "pn-fl"; f1.textContent = "✿"; f1.style.right = (14 + (n * 7) % 26) + "px"; f1.style.top = "-6px";
        var f2 = document.createElement("i"); f2.className = "pn-fl"; f2.textContent = "·"; f2.style.left = (30 + (n * 11) % 40) + "px"; f2.style.bottom = "-8px"; f2.style.fontSize = "18px";
        el.appendChild(f1); el.appendChild(f2);
      }
    });
    syncSubjectCardTheme();
  }
  var t = null;
  var PADRE = /(^|\s)(sm:|md:)?p-(2\.5|3|3\.5|4|5)(\s|$)/, RDRE = /rounded-(xl|2xl)/;
  function paintMini() {
    var k = 0;
    document.querySelectorAll('div[class*="rounded-"][class*="border"]').forEach(function (el) {
      if (el.dataset.pm || el.classList.contains("pn") || el.classList.contains("pm")) return;
      var c = el.className; if (typeof c !== "string" || !PADRE.test(c) || !RDRE.test(c) || !/(^|\s)border(\s|$)/.test(c)) return;
      if (el.closest(".fl-scroll,details,.fixed,.hidden,nav,header") || el.classList.contains("hidden")) return;
      el.dataset.pm = "1"; el.classList.add("pm");
      if (!el.closest(".pn")) el.classList.add("pn-" + PAL[(k * 5 + 2) % PAL.length]);
      k++;
    });
  }
  function sched(muts) {
    if (muts && muts.length) {
      var hasDiv = false;
      for (var i = 0; i < muts.length; i++) {
        var tg = muts[i].target;
        if (tg && (tg.id === "v122TopDigits" || tg.id === "v122FsDigits" || (tg.closest && tg.closest("[data-v142-live], #v122TopCountdownCard")))) continue;
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          if (added[j].nodeType === 1 && added[j].tagName !== "SPAN" && added[j].tagName !== "CANVAS") { hasDiv = true; break; }
        }
        if (hasDiv) break;
      }
      if (!hasDiv) return;
    }
    clearTimeout(t); t = setTimeout(function () { paint(); paintMini(); }, 260);
  }
  function init() {
    paint(); paintMini();
    new MutationObserver(sched).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(function () { syncSubjectCardTheme(); }).observe(document.body, { attributes: true, attributeFilter: ["data-subject-theme"] });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();

  /* ---- fold & search ---- */
  window.flFilter = function (sec) {
    var wrap = document.querySelector('[data-fl-wrap="' + sec + '"]'); if (!wrap) return;
    var q = (sec === "plan" ? subPlanSearchQuery : subPapersSearchQuery).trim().toLowerCase();
    var terms = q.split(/\s+/).filter(Boolean), shown = 0;
    wrap.querySelectorAll("details.fl-item").forEach(function (d) {
      var txt = d.getAttribute("data-fl-text") || "";
      var ok = terms.every(function (w) { return txt.indexOf(w) > -1; });
      d.hidden = !ok; if (ok) shown++;
    });
    var c = document.getElementById(sec === "plan" ? "subPlanCount" : "subPapersCount");
    if (c) c.textContent = q ? "匹配 " + shown + " 条" : "共 " + shown + " 条";
    var em = wrap.querySelector("[data-fl-empty]"); if (em) em.hidden = shown > 0;
    if (q && sec === "papers" || q && sec === "plan") { /* searching auto-reveals the list */ }
  };
  function applyAll() { ["plan", "papers"].forEach(function (s) { if (document.querySelector('[data-fl-wrap="' + s + '"]')) {
      var q = (s === "plan" ? subPlanSearchQuery : subPapersSearchQuery); if (q && q.trim()) window.flFilter(s); } }); }
  new MutationObserver(function () { if ((!subPlanSearchQuery || !subPlanSearchQuery.trim()) && (!subPapersSearchQuery || !subPapersSearchQuery.trim())) return; clearTimeout(applyAll._t); applyAll._t = setTimeout(applyAll, 150); }).observe(document.body, { childList: true, subtree: true });

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-fl-act]"); if (!b) return;
    var sec = b.getAttribute("data-fl-sec"), act = b.getAttribute("data-fl-act"), st = FL[sec];
    var wrap = b.closest("[data-fl-wrap]"); if (!wrap) return;
    if (act === "block") {
      st.block = !st.block;
      var body = wrap.querySelector("[data-fl-body]"); if (body) body.hidden = st.block;
      b.textContent = (st.block ? "▸ 展开" : "▾ 折叠") + (sec === "plan" ? "计划列表" : "考卷排期");
    } else {
      var open = act === "open-all"; st.def = open; st.open = {};
      wrap.querySelectorAll("details.fl-item").forEach(function (d) { d.open = open; });
      if (open && st.block) { st.block = false; var bd = wrap.querySelector("[data-fl-body]"); if (bd) bd.hidden = false;
        var bb = wrap.querySelector('[data-fl-act="block"]'); if (bb) bb.textContent = "▾ 折叠" + (sec === "plan" ? "计划列表" : "考卷排期"); }
    }
    flSave();
  });
  document.addEventListener("toggle", function (e) {
    var d = e.target; if (!d.matches || !d.matches("details.fl-item")) return;
    var sec = d.getAttribute("data-fl-sec"); FL[sec].open[d.getAttribute("data-fl-key")] = d.open; flSave();
  }, true);
})();
