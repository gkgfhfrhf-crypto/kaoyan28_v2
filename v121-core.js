/* v121-core.js — Unified Core View Router, Modal Scroll Lock & Tablet Input Stability Layer */
(function () {
  if (window.__v121CoreInit) return;
  window.__v121CoreInit = true;

  // ==================== 1. Unified Core View Router ====================
  var ACTIVE_SIDEBAR_CLASSES = [
    "bg-[#78350F]", "text-white", "bg-indigo-50", "text-indigo-700", "font-semibold", "shadow-xs"
  ];

  function syncTopModePills(activeMode) {
    var topC = document.getElementById("topSwitchCheckin");
    var topP = document.getElementById("topSwitchPlotter");
    var topF = document.getElementById("topSwitchFreenote");
    var onCls = "px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-semibold bg-white text-[#0369A1] transition";
    var offCls = "px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium text-[#083344]/70 hover:text-[#083344] transition";
    if (topC) topC.className = (activeMode === "checkin") ? onCls : offCls;
    if (topP) topP.className = (activeMode === "plotter") ? onCls : offCls;
    if (topF) {
      topF.classList.toggle("bg-white", activeMode === "freenote");
      topF.classList.toggle("font-semibold", activeMode === "freenote");
      topF.classList.toggle("is-active", activeMode === "freenote");
    }
  }

  function clearSidebarHighlights() {
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      ACTIVE_SIDEBAR_CLASSES.forEach(function (c) { btn.classList.remove(c); });
    });
  }

  function blurActiveInput() {
    var ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) {
      try { ae.blur(); } catch (e) {}
    }
  }

  function hideAllMainViews() {
    document.querySelectorAll("main section[id^='view-'], .view-panel").forEach(function (sec) {
      sec.classList.add("hidden");
    });
  }

  var KaoyanRouter = {
    current: "view-today",

    show: function (sectionId, opts) {
      opts = opts || {};
      blurActiveInput();
      hideAllMainViews();

      var target = document.getElementById(sectionId);
      if (target) target.classList.remove("hidden");
      this.current = sectionId;

      if (opts.activeBtn !== false) {
        clearSidebarHighlights();
        var btn = typeof opts.activeBtn === "string"
          ? document.getElementById(opts.activeBtn) || document.querySelector(opts.activeBtn)
          : opts.activeBtn;
        if (btn) {
          btn.classList.add("bg-[#78350F]", "text-white", "font-semibold");
        }
      }

      if (sectionId === "view-plotter") syncTopModePills("plotter");
      else if (sectionId === "view-v97freenote") syncTopModePills("freenote");
      else syncTopModePills("checkin");

      if (opts.scrollTop !== false) {
        try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); }
      }
    },

    hideSpecialViews: function () {
      ["view-v100-hub", "view-v95hub", "view-v97freenote"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.classList.add("hidden");
      });
    },

    syncTopModePills: syncTopModePills,
    clearSidebarHighlights: clearSidebarHighlights
  };

  window.KaoyanRouter = KaoyanRouter;

  // Wrap global switchTab once available so every standard tab cleanly hides special views & syncs pills
  function hookSwitchTab() {
    if (typeof window.switchTab === "function" && !window.switchTab.__v121Wrapped) {
      var orig = window.switchTab;
      var wrapped = function (tab) {
        blurActiveInput();
        KaoyanRouter.hideSpecialViews();
        var res = orig.apply(this, arguments);
        KaoyanRouter.current = "view-" + tab;
        syncTopModePills(tab === "plotter" ? "plotter" : "checkin");
        return res;
      };
      wrapped.__v121Wrapped = true;
      window.switchTab = wrapped;
    }
  }
  hookSwitchTab();
  document.addEventListener("DOMContentLoaded", hookSwitchTab);

  // ==================== 2. Unified Modal Scroll Lock & Touch Anti-Chaining ====================
  var st = document.createElement("style");
  st.id = "v121-core-css";
  st.textContent = [
    "html.v121-modal-lock, html.v121-modal-lock body {",
    "  overflow: hidden !important;",
    "  overscroll-behavior: none !important;",
    "}",
    ".fixed.inset-0, [id*='Modal'].fixed, [id*='Overlay'].fixed {",
    "  overscroll-behavior: contain !important;",
    "}",
    ".fixed.inset-0 .overflow-y-auto, .fixed.inset-0 .overflow-auto, #globalSearchResults {",
    "  overscroll-behavior: contain !important;",
    "  -webkit-overflow-scrolling: touch;",
    "}"
  ].join("\n");
  document.head.appendChild(st);

  var activeOverlay = null;
  var MODAL_SEL = ".fixed.inset-0, #globalSearchModal, #exportModal, #importModal, #syncModal, #examSheetModal, #fileViewerModal, #weeklyReportModal, #featureMapModal, #v61qOverlay, #v63PageOverlay, #v110RescheduleModal";

  function findOpenModalOverlay() {
    var candidates = document.querySelectorAll(MODAL_SEL);
    for (var i = candidates.length - 1; i >= 0; i--) {
      var el = candidates[i];
      if (!el || el.classList.contains("hidden")) continue;
      var cs = window.getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.pointerEvents === "none") continue;
      if (cs.position !== "fixed") continue;
      var r = el.getBoundingClientRect();
      if (r.width >= window.innerWidth * 0.85 && r.height >= window.innerHeight * 0.85) {
        return el;
      }
    }
    return null;
  }

  var lockTimer = null;
  function syncModalLock() {
    if (lockTimer) return;
    lockTimer = setTimeout(function () {
      lockTimer = null;
      activeOverlay = findOpenModalOverlay();
      document.documentElement.classList.toggle("v121-modal-lock", Boolean(activeOverlay));
    }, 60);
  }

  // ==================== 3. Unified Tablet Autofill Guard ====================
  function sweepAutocompleteOff() {
    document.querySelectorAll("input[type='search'], input[type='text']").forEach(function (inp) {
      if (!inp.hasAttribute("autocomplete")) inp.setAttribute("autocomplete", "off");
    });
  }

  function startObservers() {
    if (!document.body) return;
    var attrMo = new MutationObserver(syncModalLock);
    function attachModalObservers() {
      document.querySelectorAll(MODAL_SEL).forEach(function (el) {
        if (el.__v144MoBound) return;
        el.__v144MoBound = true;
        attrMo.observe(el, { attributes: true, attributeFilter: ["class", "style"] });
      });
    }
    attachModalObservers();
    // Only watch direct body childList additions/removals (zero full-DOM subtree attribute storm!)
    var bodyMo = new MutationObserver(function () {
      attachModalObservers();
      syncModalLock();
    });
    bodyMo.observe(document.body, { childList: true });
    syncModalLock();
    sweepAutocompleteOff();
    setTimeout(sweepAutocompleteOff, 800);
  }

  if (document.body) startObservers();
  else document.addEventListener("DOMContentLoaded", startObservers);

  var lastTouchY = 0;
  document.addEventListener("touchstart", function (e) {
    if (e.touches && e.touches.length === 1) lastTouchY = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener("touchmove", function (e) {
    if (!document.documentElement.classList.contains("v121-modal-lock")) return;
    if (!activeOverlay) {
      activeOverlay = findOpenModalOverlay();
      if (!activeOverlay) return;
    }
    if (!e.touches || e.touches.length !== 1) return;

    var curY = e.touches[0].clientY;
    var deltaY = curY - lastTouchY;
    lastTouchY = curY;

    var target = e.target;
    if (target && ((target.tagName === "INPUT" && target.type === "range") || target.tagName === "CANVAS")) {
      return;
    }

    var scrollable = null;
    var node = target;
    while (node && node !== document.body && node !== document.documentElement) {
      if (node === activeOverlay) break;
      var cs = window.getComputedStyle(node);
      var oy = cs.overflowY;
      if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 1) {
        scrollable = node;
        break;
      }
      node = node.parentElement;
    }

    if (!scrollable) {
      e.preventDefault();
      return;
    }
    var atTop = scrollable.scrollTop <= 0;
    var atBottom = scrollable.scrollTop + scrollable.clientHeight >= scrollable.scrollHeight - 1;
    if ((atTop && deltaY > 0) || (atBottom && deltaY < 0)) {
      e.preventDefault();
    }
  }, { passive: false });

  // Escape closes top open modal cleanly
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var ov = findOpenModalOverlay();
    if (!ov) return;
    var closeBtn = ov.querySelector("[id*='Close'], [id*='close'], [data-close], .modal-close");
    if (closeBtn) closeBtn.click();
    else ov.classList.add("hidden");
  });
})();

/* V122_TODAY_TOP_COUNTDOWN */
(function initV122TopCountdown() {
  if (window.__v122CountdownInit) return;
  window.__v122CountdownInit = true;

  var PREF_KEY = "kaoyan28_top_cd_v122";
  var TARGET_ISO = "2027-12-18T08:30:00";
  var MODES = ["dhms", "hms", "seconds"];
  var MODE_LABELS = { dhms: "天:时:分:秒", hms: "时:分:秒", seconds: "纯总秒数" };

  var pref = { mode: "dhms", fsTheme: "dark" };
  try {
    var saved = JSON.parse(localStorage.getItem(PREF_KEY) || "null");
    if (saved && typeof saved === "object") {
      if (MODES.indexOf(saved.mode) !== -1) pref.mode = saved.mode;
      if (saved.fsTheme === "dark" || saved.fsTheme === "paper") pref.fsTheme = saved.fsTheme;
    }
  } catch (e) {}

  function savePref() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(pref)); } catch (e) {}
  }

  var css = document.createElement("style");
  css.id = "v122-top-countdown-css";
  css.textContent = [
    "#v122TopCountdownCard {",
    "  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;",
    "  padding: 14px 16px; border-radius: 16px; border: 1.5px solid #BAE6FD; text-align: center;",
    "  background: linear-gradient(135deg, rgba(240, 249, 255, 0.86) 0%, rgba(255, 255, 255, 0.82) 58%, rgba(255, 251, 235, 0.86) 100%);",
    "  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);",
    "  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.08);",
    "}",
    "@media (min-width: 768px) {",
    "  #v122TopCountdownCard { min-height: 62px; padding: 14px 175px; }",
    "  #v122TopCountdownCard .v122-cd-btns { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); }",
    "}",
    "#v122TopDigits {",
    "  font-family: ui-monospace, 'SF Mono', 'JetBrains Mono', 'DIN Alternate', Menlo, Consolas, monospace;",
    "  font-variant-numeric: tabular-nums; font-feature-settings: 'tnum' 1, 'zero' 1;",
    "  font-weight: 800; letter-spacing: 0.02em; line-height: 1.05;",
    "  font-size: clamp(1.55rem, 3.8vw, 2.35rem); color: #0F172A; white-space: nowrap;",
    "}",
    "#v122TopDigits .v122-sep { opacity: 0.35; margin: 0 0.08em; font-weight: 600; }",
    ".v122-cd-btns { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }",
    ".v122-cd-btn {",
    "  padding: 5px 10px; border-radius: 9px; border: 1px solid #CBD5E1; background: rgba(255,255,255,0.85);",
    "  color: #334155; font-size: 11px; font-weight: 700; cursor: pointer; white-space: nowrap;",
    "}",
    ".v122-cd-btn:hover { background: #E0F2FE; border-color: #7DD3FC; color: #0369A1; }",
    "html.dark-mode #v122TopCountdownCard {",
    "  background: linear-gradient(135deg, #0F172A 0%, #1E293B 100%) !important;",
    "  border-color: #334155 !important; box-shadow: 0 4px 16px rgba(0,0,0,0.35) !important;",
    "}",
    "html.dark-mode #v122TopDigits { color: #F8FAFC !important; }",
    "html.dark-mode .v122-cd-btn {",
    "  background: rgba(30, 41, 59, 0.9) !important; border-color: #475569 !important; color: #CBD5E1 !important;",
    "}",
    "#v122FsOverlay {",
    "  position: fixed; inset: 0; z-index: 9999; display: flex; flex-direction: column;",
    "  align-items: center; justify-content: center; padding: 24px 16px; user-select: none;",
    "  background: radial-gradient(ellipse at 50% 38%, #0C2340 0%, #071324 52%, #040812 100%); color: #F8FAFC;",
    "  transition: background 0.45s ease, color 0.3s ease;",
    "}",
    "#v122FsOverlay.hidden { display: none !important; }",
    "#v122FsOverlay.is-hg-blue { background: radial-gradient(ellipse 85% 60% at 50% 34%, #0B2545 0%, #061326 42%, #020712 100%); color: #B8E3FF; }",
    "#v122FsOverlay.is-hg-amber { background: radial-gradient(ellipse 85% 60% at 50% 34%, #2B1A06 0%, #140C03 42%, #070402 100%); color: #FCE5A6; }",
    "#v122FsOverlay.is-hg-blue #v122FsDigits { text-shadow: 0 0 34px rgba(56, 189, 248, 0.30); }",
    "#v122FsOverlay.is-hg-amber #v122FsDigits { text-shadow: 0 0 34px rgba(245, 158, 11, 0.28); }",
    "#v122FsOverlay.is-hg-blue .v177-fs-clock { color: #8FD2FF; text-shadow: 0 0 22px rgba(56, 189, 248, 0.24); }",
    "#v122FsOverlay.is-hg-amber .v177-fs-clock { color: #F7D488; text-shadow: 0 0 22px rgba(245, 158, 11, 0.24); }",
    "#v122FsOverlay.is-paper { background: radial-gradient(ellipse at 50% 38%, #EBF6FF 0%, #F2F8FD 58%, #E6F1FA 100%); color: #1E5F8A; }",
    "#v122FsOverlay.is-paper.is-hg-blue { background: radial-gradient(ellipse at 50% 38%, #EBF6FF 0%, #F2F8FD 58%, #E6F1FA 100%); color: #1E5F8A; }",
    "#v122FsOverlay.is-paper.is-hg-amber { background: radial-gradient(ellipse at 50% 38%, #FEF7E4 0%, #FBF5E6 58%, #F6ECD4 100%); color: #9A6315; }",
    "#v122FsOverlay.is-paper #v122FsDigits, #v122FsOverlay.is-paper .v177-fs-clock { text-shadow: none; }",
    "#v122FsOverlay.is-paper.is-hg-blue .v177-fs-clock { color: #2B74A3; }",
    "#v122FsOverlay.is-paper.is-hg-amber .v177-fs-clock { color: #A66E1E; }",
    "[data-v126-hg=\"fs\"], .v173-fs-hg-wrap { display: inline-flex !important; align-items: center; justify-content: center; margin: clamp(34px, 5.5vh, 56px) 0 clamp(16px, 3vh, 28px) 0 !important; }",
    "[data-v126-hg=\"fs\"] canvas, .v173-fs-hg-wrap canvas { height: clamp(150px, 30vh, 250px) !important; width: auto !important; }",
    "#v173TimerFsOverlay { position: fixed; inset: 0; z-index: 10090; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 24px 16px; user-select: none; background: radial-gradient(ellipse 85% 60% at 50% 34%, #2B1A06 0%, #140C03 42%, #070402 100%); color: #FCE5A6; transition: background 0.45s ease, color 0.3s ease; }",
    "#v173TimerFsOverlay.hidden { display: none !important; }",
    "#v173TimerFsOverlay.is-hg-blue { background: radial-gradient(ellipse 85% 60% at 50% 34%, #0B2545 0%, #061326 42%, #020712 100%); color: #B8E3FF; }",
    "#v173TimerFsOverlay.is-hg-amber { background: radial-gradient(ellipse 85% 60% at 50% 34%, #2B1A06 0%, #140C03 42%, #070402 100%); color: #FCE5A6; }",
    "#v173TimerFsOverlay.is-hg-blue #v173TimerFsDigits { text-shadow: 0 0 34px rgba(56, 189, 248, 0.30); }",
    "#v173TimerFsOverlay.is-hg-amber #v173TimerFsDigits { text-shadow: 0 0 34px rgba(245, 158, 11, 0.28); }",
    "#v173TimerFsOverlay.is-hg-blue .v177-fs-clock { color: #8FD2FF; text-shadow: 0 0 22px rgba(56, 189, 248, 0.24); }",
    "#v173TimerFsOverlay.is-hg-amber .v177-fs-clock { color: #F7D488; text-shadow: 0 0 22px rgba(245, 158, 11, 0.24); }",
    "#v173TimerFsOverlay.is-paper { background: radial-gradient(ellipse at 50% 38%, #FEF7E4 0%, #FBF5E6 58%, #F6ECD4 100%); color: #9A6315; }",
    "#v173TimerFsOverlay.is-paper.is-hg-blue { background: radial-gradient(ellipse at 50% 38%, #EBF6FF 0%, #F2F8FD 58%, #E6F1FA 100%); color: #1E5F8A; }",
    "#v173TimerFsOverlay.is-paper.is-hg-amber { background: radial-gradient(ellipse at 50% 38%, #FEF7E4 0%, #FBF5E6 58%, #F6ECD4 100%); color: #9A6315; }",
    "#v173TimerFsOverlay.is-paper #v173TimerFsDigits, #v173TimerFsOverlay.is-paper .v177-fs-clock { text-shadow: none; }",
    "#v173TimerFsOverlay.is-paper.is-hg-blue .v177-fs-clock { color: #2B74A3; }",
    "#v173TimerFsOverlay.is-paper.is-hg-amber .v177-fs-clock { color: #A66E1E; }",
    ".v187-fs-particles { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0; display: block; }",
    "#v122FsOverlay > *:not(.v187-fs-particles):not(.v177-fs-clock):not(.v122-fs-bar), #v173TimerFsOverlay > *:not(.v187-fs-particles):not(.v177-fs-clock):not(.v122-fs-bar) { position: relative; z-index: 1; }",
    ".v177-fs-clock, .v122-fs-bar { z-index: 2; }",
    "#v173TimerFsDigits { font-family: 'Segoe UI Light', 'Outfit', 'Helvetica Neue', 'PingFang SC', sans-serif; font-variant-numeric: tabular-nums; font-weight: 200; line-height: 1; letter-spacing: 0.03em; white-space: nowrap; text-align: center; font-size: clamp(3rem, 12.8vw, 10.6rem); }",
    "#v173TimerFsDigits .v122-sep { opacity: 0.28; margin: 0 0.08em; font-weight: 100; position: relative; top: -0.05em; }",
    "#v173TimerFsMeta { margin-top: 14px; font-size: 13px; font-weight: 600; opacity: 0.62; letter-spacing: 0.04em; text-align: center; max-width: 86vw; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
    "#v173TimerFsOverlay.is-paper .v122-fs-bar { background: rgba(15,23,42,0.06); border-color: rgba(15,23,42,0.14); }",
    "#v122FsDigits {",
    "  font-family: 'Segoe UI Light', 'Outfit', 'Helvetica Neue', 'PingFang SC', sans-serif;",
    "  font-variant-numeric: tabular-nums; font-weight: 200; line-height: 1; letter-spacing: 0.03em;",
    "  white-space: nowrap; text-align: center; font-size: clamp(3rem, 12.8vw, 10.6rem);",
    "}",
    "#v122FsDigits .v122-sep { opacity: 0.28; margin: 0 0.08em; font-weight: 100; position: relative; top: -0.05em; }",
    ".v177-fs-clock {",
    "  position: fixed; top: max(26px, env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);",
    "  display: flex; flex-direction: row-reverse; align-items: baseline; justify-content: center; gap: 16px; pointer-events: none; text-align: center; white-space: nowrap;",
    "  font-family: 'Segoe UI Light', 'Outfit', 'Helvetica Neue', 'PingFang SC', sans-serif; font-variant-numeric: tabular-nums;",
    "}",
    ".v177-fs-clock-date { font-size: clamp(1.05rem, 1.8vw, 1.38rem); font-weight: 300; letter-spacing: 0.14em; opacity: 0.78; line-height: 1.2; }",
    ".v177-fs-clock-time { font-size: clamp(2.1rem, 3.8vw, 3.1rem); font-weight: 200; letter-spacing: 0.08em; opacity: 0.94; line-height: 1.05; }",
    "@media (max-height: 540px) { .v177-fs-clock { top: 12px; gap: 10px; } .v177-fs-clock-date { font-size: 0.92rem; } .v177-fs-clock-time { font-size: 1.55rem; } }",
    ".v122-fs-bar {",
    "  position: fixed; bottom: max(20px, env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%);",
    "  display: flex; align-items: center; gap: 6px; padding: 6px; border-radius: 999px;",
    "  background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); backdrop-filter: blur(12px);",
    "}",
    "#v122FsOverlay.is-paper .v122-fs-bar { background: rgba(15,23,42,0.06); border-color: rgba(15,23,42,0.14); }",
    ".v122-fs-btn {",
    "  padding: 6px 12px; border-radius: 999px; border: none; background: transparent;",
    "  color: inherit; opacity: 0.72; font-size: 12px; font-weight: 700; cursor: pointer; white-space: nowrap;",
    "}",
    ".v122-fs-btn:hover { opacity: 1; background: rgba(148,163,184,0.18); }"
  ].join("\n");
  document.head.appendChild(css);

  function pad2(n) { return String(n).padStart(2, "0"); }

  function formatPureDigitsHtml(mode) {
    var targetMs = new Date(TARGET_ISO).getTime();
    var diffSec = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
    if (mode === "seconds") return String(diffSec);
    if (mode === "hms") {
      var th = Math.floor(diffSec / 3600);
      var m1 = Math.floor((diffSec % 3600) / 60);
      var s1 = diffSec % 60;
      return String(th) + '<span class="v122-sep">:</span>' + pad2(m1) + '<span class="v122-sep">:</span>' + pad2(s1);
    }
    var d = Math.floor(diffSec / 86400);
    var h = Math.floor((diffSec % 86400) / 3600);
    var m = Math.floor((diffSec % 3600) / 60);
    var s = diffSec % 60;
    return String(d) + '<span class="v122-sep">:</span>' + pad2(h) + '<span class="v122-sep">:</span>' + pad2(m) + '<span class="v122-sep">:</span>' + pad2(s);
  }

  function mountCountdown() {
    var todaySec = document.getElementById("view-today");
    if (!todaySec || document.getElementById("v122TopCountdownCard")) return;

    var card = document.createElement("div");
    card.id = "v122TopCountdownCard";
    card.innerHTML =
      '<div id="v122TopDigits" aria-label="考研倒计时纯数字">000:00:00:00</div>' +
      '<div class="v122-cd-btns">' +
        '<button type="button" id="v122BtnMode" class="v122-cd-btn">' + MODE_LABELS[pref.mode] + '</button>' +
        '<button type="button" id="v122BtnFs" class="v122-cd-btn">⛶ 纯净全屏</button>' +
      '</div>';

    todaySec.insertBefore(card, todaySec.firstChild);

    // Fullscreen pure overlay
    var initHomeHg = "blue";
    try { if (localStorage.getItem("kaoyan28_v176_home_hg") === "amber") initHomeHg = "amber"; } catch (er) {}
    var ov = document.createElement("div");
    ov.id = "v122FsOverlay";
    ov.className = "hidden" + (pref.fsTheme === "paper" ? " is-paper" : "") + (initHomeHg === "amber" ? " is-hg-amber" : " is-hg-blue");
    ov.innerHTML =
      '<div class="v177-fs-clock" aria-live="off"><div class="v177-fs-clock-date" id="v177FsDate"></div><div class="v177-fs-clock-time" id="v177FsTime"></div></div>' +
      '<div id="v122FsDigits">000:00:00:00</div>' +
      '<div class="v122-fs-bar">' +
        '<button type="button" id="v122FsMode" class="v122-fs-btn">' + MODE_LABELS[pref.mode] + '</button>' +
        '<button type="button" id="v122FsHgColor" class="v122-fs-btn">' + (initHomeHg === "amber" ? "蓝色沙漏" : "金色沙漏") + '</button>' +
        '<button type="button" id="v122FsTheme" class="v122-fs-btn">' + (pref.fsTheme === "paper" ? "极简黑" : "护眼白") + '</button>' +
        '<button type="button" id="v122FsClose" class="v122-fs-btn">退出</button>' +
      '</div>';
    document.body.appendChild(ov);

    var topDigits = document.getElementById("v122TopDigits");
    var fsDigits = document.getElementById("v122FsDigits");
    var btnMode = document.getElementById("v122BtnMode");
    var btnFs = document.getElementById("v122BtnFs");
    var fsMode = document.getElementById("v122FsMode");
    var fsTheme = document.getElementById("v122FsTheme");
    var fsClose = document.getElementById("v122FsClose");

    var fsDateEl = document.getElementById("v177FsDate");
    var fsTimeEl = document.getElementById("v177FsTime");
    var lastClockKey = "";
    function syncFsClock(forceClock) {
      if (!fsDateEl || !fsTimeEl || ov.classList.contains("hidden")) return;
      var now = new Date();
      var dStr = now.getFullYear() + "." + pad2(now.getMonth() + 1) + "." + pad2(now.getDate());
      var tStr = pad2(now.getHours()) + ":" + pad2(now.getMinutes());
      var key = dStr + "|" + tStr;
      if (!forceClock && key === lastClockKey) return;
      lastClockKey = key;
      fsDateEl.textContent = dStr;
      fsTimeEl.textContent = tStr;
    }
    var lastTickHtml = "";
    function tick(force) {
      if (!force && document.hidden) return;
      syncFsClock(force);
      var html = formatPureDigitsHtml(pref.mode);
      if (!force && html === lastTickHtml) return;
      lastTickHtml = html;
      if (topDigits) topDigits.innerHTML = html;
      if (fsDigits && !ov.classList.contains("hidden")) fsDigits.innerHTML = html;
    }

    function cycleMode() {
      var idx = MODES.indexOf(pref.mode);
      pref.mode = MODES[(idx + 1) % MODES.length];
      if (btnMode) btnMode.textContent = MODE_LABELS[pref.mode];
      if (fsMode) fsMode.textContent = MODE_LABELS[pref.mode];
      savePref();
      tick(true);
    }

    function closeFs() {
      ov.classList.add("hidden");
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function(){}); } catch (e) {}
    }

    if (btnMode) btnMode.addEventListener("click", cycleMode);
    if (fsMode) fsMode.addEventListener("click", function (e) { e.stopPropagation(); cycleMode(); });
    if (btnFs) btnFs.addEventListener("click", function () {
      ov.classList.remove("hidden");
      tick(true);
      try { if (ov.requestFullscreen) ov.requestFullscreen().catch(function(){}); } catch (e) {}
    });
    if (fsTheme) fsTheme.addEventListener("click", function (e) {
      e.stopPropagation();
      pref.fsTheme = pref.fsTheme === "paper" ? "dark" : "paper";
      ov.classList.toggle("is-paper", pref.fsTheme === "paper");
      fsTheme.textContent = pref.fsTheme === "paper" ? "极简黑" : "护眼白";
      savePref();
    });
    var fsHgColor = document.getElementById("v122FsHgColor");
    if (fsHgColor) fsHgColor.addEventListener("click", function (e) {
      e.stopPropagation();
      var cur = "blue"; try { cur = localStorage.getItem("kaoyan28_v176_home_hg") === "amber" ? "amber" : "blue"; } catch (er) {}
      var nxt = cur === "amber" ? "blue" : "amber";
      try { localStorage.setItem("kaoyan28_v176_home_hg", nxt); } catch (er) {}
      this.textContent = nxt === "amber" ? "蓝色沙漏" : "金色沙漏";
      ov.classList.toggle("is-hg-amber", nxt === "amber");
      ov.classList.toggle("is-hg-blue", nxt !== "amber");
      var hgEl = document.querySelector('[data-v126-hg="fs"]');
      if (hgEl && window.__v121SetHourglassState && hgEl.__v138Engine) window.__v121SetHourglassState(hgEl, hgEl.__v138Engine.prog, hgEl.__v138Engine.flowing, nxt);
    });
    if (fsClose) fsClose.addEventListener("click", function (e) { e.stopPropagation(); closeFs(); });
    /* v180: 禁止点击全屏空白/数字误退出，仅支持点“退出”按钮或 Esc */

    tick(true);
    setInterval(tick, 1000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(true); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountCountdown);
  } else {
    mountCountdown();
  }
})();

/* V126_DYNAMIC_HOURGLASS */
(function initV140StardustAndTopbar() {
  if (window.__v126HourglassInit) return;
  window.__v126HourglassInit = true;

  var START_MS = new Date("2026-11-23T00:00:00").getTime();
  var TARGET_MS = new Date("2027-12-18T08:30:00").getTime();

  var css = document.createElement("style");
  css.id = "v126-hourglass-css";
  css.textContent = [
    "html.v147-particles-off .v126-hg-wrap, html.v147-particles-off #v140TopbarParticles, html.v147-particles-off .v187-fs-particles { display: none !important; }",
    ".v126-hg-wrap {",
    "  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; vertical-align: middle;",
    "  background: transparent !important; border: none !important; box-shadow: none !important; padding: 0 !important;",
    "}",
    ".v126-hg-wrap canvas { display: block; background: transparent !important; }",
    ".v126-inline-pair { display: inline-flex; align-items: center; justify-content: center; gap: 10px; }",
    "#v122TopCountdownCard .v126-inline-pair {",
    "  padding: 6px 18px 6px 12px; border-radius: 16px;",
    "  background: rgba(14, 165, 233, 0.08); border: 1.5px solid #BAE6FD;",
    "}",
    "html.dark-mode #v122TopCountdownCard .v126-inline-pair {",
    "  background: rgba(14, 165, 233, 0.14); border-color: rgba(56, 189, 248, 0.42);",
    "}",
    ".v126-strip-hg { margin-right: 4px; }",
    ".v135-dual-lines { display: flex; flex-direction: column; gap: 2px; text-align: left; }",
    ".v135-l1 { font-size: 13.5px; font-weight: 800; line-height: 1.2; }",
    ".v133-has-live { position: relative !important; }",
    ".v133-has-live [data-live-strip] { display: none !important; }",
    ".v133-live-badge > * {",
    "  display: inline-flex !important; align-items: center !important; gap: 8px !important;",
    "  font-size: 14px !important; font-weight: 800 !important; line-height: 1.25 !important;",
    "  padding: 6px 13px 6px 9px !important; border-radius: 13px !important;",
    "  background: rgba(14, 165, 233, 0.08) !important; border: 1.5px solid #BAE6FD !important;",
    "  color: #0369A1 !important; box-shadow: 0 3px 10px rgba(14, 165, 233, 0.08) !important;",
    "}",
    ".v135-dual-box[data-v135-state='active'] {",
    "  background: rgba(245, 158, 11, 0.10) !important; border-color: #FCD34D !important; color: #B45309 !important;",
    "  box-shadow: 0 3px 12px rgba(245, 158, 11, 0.12) !important;",
    "}",
    ".v135-dual-box[data-v135-state='ended'] {",
    "  background: rgba(148, 163, 184, 0.12) !important; border-color: #CBD5E1 !important; color: #64748B !important;",
    "}",
    "html.dark-mode .v133-live-badge > * {",
    "  background: rgba(14, 165, 233, 0.14) !important; border-color: rgba(56, 189, 248, 0.42) !important; color: #7DD3FC !important;",
    "}",
    "html.dark-mode .v135-dual-box[data-v135-state='active'] {",
    "  background: rgba(245, 158, 11, 0.14) !important; border-color: rgba(245, 158, 11, 0.45) !important; color: #FDE68A !important;",
    "}",
    "html.dark-mode .v135-dual-box[data-v135-state='ended'] {",
    "  background: rgba(51, 65, 85, 0.45) !important; border-color: #475569 !important; color: #94A3B8 !important;",
    "}",
    "@media (min-width: 768px) {",
    "  .v133-has-live { padding-right: 245px !important; }",
    "  #customTasksList .v133-has-live { padding-right: 275px !important; }",
    "  #customTasksList .v133-has-live [data-v142-live].v133-live-badge { right: 56px !important; }",
    "  .v133-has-live [data-v142-live].v133-live-badge {",
    "    position: absolute !important; right: 16px !important; top: 50% !important;",
    "    transform: translateY(-50%) !important; margin-top: 0 !important; z-index: 2 !important;",
    "  }",
    "  .v133-live-badge > * { font-size: 15px !important; padding: 7px 14px 7px 9px !important; }",
    "}",
    ".v135-slot-mini {",
    "  display: inline-flex; align-items: center; gap: 5px; margin-left: auto; padding: 2px 8px 2px 5px;",
    "  border-radius: 999px; background: rgba(14,165,233,0.08); border: 1px solid #BAE6FD;",
    "  color: #0369A1; font-size: 10.5px; font-weight: 700; white-space: nowrap;",
    "}",
    ".v135-slot-mini.is-amber { background: rgba(245,158,11,0.10); border-color: #FCD34D; color: #B45309; }",
    "html.dark-mode .v135-slot-mini { background: rgba(14,165,233,0.14); border-color: rgba(56,189,248,0.38); color: #7DD3FC; }",
    "html.dark-mode .v135-slot-mini.is-amber { background: rgba(245,158,11,0.14); border-color: rgba(245,158,11,0.44); color: #FDE68A; }",
    "header.sticky { position: sticky !important; overflow: visible !important; }",
    "#v140TopbarParticles { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0; display: block; clip-path: inset(0); }",
    "header.sticky #topMoreDropdown { z-index: 95 !important; }",
    "header.sticky > *:not(#v140TopbarParticles) { position: relative; z-index: 1; }"
  ].join("\n");
  document.head.appendChild(css);

  var PALETTES = {
    blue: {
      stroke: "rgba(56, 189, 248, 0.50)",
      fill: "rgba(14, 165, 233, 0.035)",
      glow1: "rgba(14, 165, 233, ",
      glow2: "rgba(29, 78, 216, ",
      waist1: "rgba(56, 189, 248, ",
      waist2: "rgba(14, 165, 233, ",
      color: function (d) {
        if (d < 0.25) { var t = d / 0.25; return "rgb(" + Math.round(72 - t * 42) + "," + Math.round(185 - t * 50) + "," + Math.round(235 - t * 20) + ")"; }
        if (d < 0.65) { var t2 = (d - 0.25) / 0.40; return "rgb(" + Math.round(30 - t2 * 14) + "," + Math.round(135 - t2 * 65) + "," + Math.round(215 - t2 * 35) + ")"; }
        var t3 = Math.min(1, (d - 0.65) / 0.35); return "rgb(" + Math.round(16 + t3 * 6) + "," + Math.round(70 - t3 * 36) + "," + Math.round(180 - t3 * 65) + ")";
      }
    },
    amber: {
      stroke: "rgba(245, 158, 11, 0.52)",
      fill: "rgba(217, 119, 6, 0.035)",
      glow1: "rgba(245, 158, 11, ",
      glow2: "rgba(180, 83, 9, ",
      waist1: "rgba(251, 191, 36, ",
      waist2: "rgba(217, 119, 6, ",
      color: function (d) {
        if (d < 0.25) { var t = d / 0.25; return "rgb(" + Math.round(238 - t * 18) + "," + Math.round(182 - t * 42) + "," + Math.round(78 - t * 44) + ")"; }
        if (d < 0.65) { var t2 = (d - 0.25) / 0.40; return "rgb(" + Math.round(220 - t2 * 45) + "," + Math.round(140 - t2 * 62) + "," + Math.round(34 - t2 * 16) + ")"; }
        var t3 = Math.min(1, (d - 0.65) / 0.35); return "rgb(" + Math.round(175 - t3 * 65) + "," + Math.round(78 - t3 * 42) + "," + Math.round(18 - t3 * 8) + ")";
      }
    }
  };

  var activeInstances = [];
  var hgObserver = (typeof IntersectionObserver === "function") ? new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var ent = entries[i];
      for (var j = 0; j < activeInstances.length; j++) {
        if (activeInstances[j].wrap === ent.target) {
          activeInstances[j].inView = ent.isIntersecting;
          break;
        }
      }
    }
  }, { rootMargin: "60px 0px" }) : null;

  function StardustCanvasEngine(canvas, w, h, tier) {
    var ctx = canvas.getContext("2d");
    var dpr = tier === "mini" ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.scale(dpr, dpr);

    var cx = w * 0.5, topY = h * 0.06, midY = h * 0.50, botY = h * 0.94, halfW = w * 0.45;
    var isMini = tier === "mini";
    var isHero = tier === "hero";

    function glassHalfW(y) {
      if (y <= midY) {
        var t = Math.max(0, Math.min(1, (midY - y) / (midY - topY)));
        return Math.max(isMini ? 1.4 : (isHero ? 4 : 2.1), halfW * Math.pow(t, 0.72));
      }
      var t2 = Math.max(0, Math.min(1, (y - midY) / (botY - midY)));
      return Math.max(isMini ? 1.4 : (isHero ? 4 : 2.1), halfW * Math.pow(t2, 0.72));
    }

    function traceGlassPath() {
      var rC = isMini ? 2 : (isHero ? 6 : 3.2);
      var neck = isMini ? 1.5 : (isHero ? 3.8 : 2.1);
      ctx.beginPath();
      ctx.moveTo(cx - halfW, topY + rC);
      ctx.quadraticCurveTo(cx - halfW, topY, cx - halfW + rC, topY);
      ctx.lineTo(cx + halfW - rC, topY);
      ctx.quadraticCurveTo(cx + halfW, topY, cx + halfW, topY + rC);
      ctx.bezierCurveTo(cx + halfW, midY - (midY - topY) * 0.25, cx + neck + 1, midY - 3, cx + neck, midY);
      ctx.bezierCurveTo(cx + neck + 1, midY + 3, cx + halfW, midY + (botY - midY) * 0.25, cx + halfW, botY - rC);
      ctx.quadraticCurveTo(cx + halfW, botY, cx + halfW - rC, botY);
      ctx.lineTo(cx - halfW + rC, botY);
      ctx.quadraticCurveTo(cx - halfW, botY, cx - halfW, botY - rC);
      ctx.bezierCurveTo(cx - halfW, midY + (botY - midY) * 0.25, cx - neck - 1, midY + 3, cx - neck, midY);
      ctx.bezierCurveTo(cx - neck - 1, midY - 3, cx - halfW, midY - (midY - topY) * 0.25, cx - halfW, topY + rC);
      ctx.closePath();
    }

    var topN = isHero ? 110 : (isMini ? 12 : 28);
    var botN = isHero ? 260 : (isMini ? 22 : 64);
    var floatN = isHero ? 55 : (isMini ? 8 : 18);

    var topPts = [], botPts = [], floaters = [];
    for (var i = 0; i < topN; i++) {
      topPts.push({
        u: Math.random(), v: Math.random(), ang: Math.random() * Math.PI * 2,
        drift: (Math.random() - 0.5) * 0.45,
        r: (isMini ? 0.34 : (isHero ? 0.44 : 0.38)) + Math.random() * (isHero ? 0.56 : 0.38),
        ph: Math.random() * Math.PI * 2, twkSpd: 1.8 + Math.random() * 2.5
      });
    }
    for (var j = 0; j < botN; j++) {
      botPts.push({
        u: Math.random(), v: Math.random(), ang: Math.random() * Math.PI * 2,
        drift: (Math.random() - 0.5) * 0.3,
        r: (isMini ? 0.34 : (isHero ? 0.44 : 0.38)) + Math.random() * (isHero ? 0.58 : 0.4),
        ph: Math.random() * Math.PI * 2, twkSpd: 1.6 + Math.random() * 2.3
      });
    }
    function resetFloater(p, rnd) {
      p.t = rnd ? Math.random() : 0;
      p.targetXNorm = (Math.random() * 2 - 1) * (0.2 + Math.random() * 0.78);
      p.swayAmp = (isMini ? 1.4 : (isHero ? 7 : 2.8)) * (0.4 + Math.random() * 0.9);
      p.swayFreq = 1.5 + Math.random() * 2.4;
      p.swayPhase = Math.random() * Math.PI * 2;
      p.spd = 0.14 + Math.random() * 0.22;
      p.r = (isMini ? 0.32 : (isHero ? 0.42 : 0.36)) + Math.random() * (isHero ? 0.52 : 0.36);
      p.twkPh = Math.random() * Math.PI * 2;
    }
    for (var k = 0; k < floatN; k++) { var fl = {}; resetFloater(fl, true); floaters.push(fl); }

    this.prog = 0.3;
    this.flowing = true;
    this.theme = "blue"; // "blue" | "amber"

    this.draw = function (tSec) {
      var prog = this.prog;
      var remain = Math.max(0, Math.min(1, 1 - prog));
      var flowing = this.flowing;
      var pal = this.theme === "amber" ? PALETTES.amber : PALETTES.blue;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      traceGlassPath();
      ctx.fillStyle = pal.fill;
      ctx.fill();
      ctx.lineWidth = isMini ? 0.8 : (isHero ? 1.3 : 1.0);
      ctx.strokeStyle = pal.stroke;
      ctx.stroke();

      ctx.clip();
      ctx.globalCompositeOperation = "source-over";

      // 1. Top chamber: genuinely depletes in count & brightness as remain -> 0
      var activeTopCount = Math.floor(topPts.length * Math.pow(remain, 1.35));
      var topSurfaceY = topY + (midY - topY - 2) * prog;
      if (activeTopCount > 0) {
        var topDim = Math.min(1, remain * 2.2);
        for (var i = 0; i < activeTopCount; i++) {
          var tp = topPts[i];
          var py = topSurfaceY + (midY - 1.5 - topSurfaceY) * Math.pow(tp.v, 0.78);
          var hw = Math.max(1, glassHalfW(py) - 1.5);
          var px = cx + Math.cos(tp.ang + (flowing ? tSec * tp.drift : 0)) * hw * Math.sqrt(tp.u);
          var dn = Math.min(1, (midY - py) / Math.max(1, midY - topY));
          var twk = 0.35 + 0.65 * Math.sin(tSec * tp.twkSpd + tp.ph);
          ctx.globalAlpha = Math.max(0.05, (0.66 - dn * 0.26) * twk * topDim);
          ctx.fillStyle = pal.color(Math.min(1, dn + (1 - remain) * 0.35));
          var d1 = tp.r * 2; ctx.fillRect(px - tp.r, py - tp.r, d1, d1);
        }
      }

      // 2. Bottom chamber: dense, rich, restrained nocturnal stardust mound
      var activeBotCount = Math.floor(botPts.length * Math.pow(prog, 0.82));
      var botSurfaceY = botY - (botY - midY - 3) * prog;
      if (activeBotCount > 0) {
        var gCenterY = (botSurfaceY + botY) * 0.54;
        var gRad = Math.max(8, (botY - botSurfaceY) * 0.85 + halfW * 0.45);
        var gBot = ctx.createRadialGradient(cx, gCenterY, 1, cx, gCenterY, gRad);
        gBot.addColorStop(0, pal.glow1 + (0.09 * Math.min(1, prog * 1.4)).toFixed(3) + ")");
        gBot.addColorStop(0.55, pal.glow2 + (0.07 * Math.min(1, prog * 1.4)).toFixed(3) + ")");
        gBot.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = gBot;
        ctx.fillRect(cx - halfW, botSurfaceY - 10, halfW * 2, botY - botSurfaceY + 12);

        for (var j = 0; j < activeBotCount; j++) {
          var bp = botPts[j];
          var xNorm = Math.cos(bp.ang + (flowing ? tSec * bp.drift : 0)) * Math.sqrt(bp.u);
          var moundLift = (1 - Math.abs(xNorm)) * (isMini ? 2 : (isHero ? 12 : 4)) * Math.min(1, prog * 1.6);
          var topOfPile = botSurfaceY - moundLift;
          var py2 = topOfPile + (botY - 1 - topOfPile) * Math.pow(bp.v, 0.65);
          if (py2 < midY + 2.5) py2 = midY + 2.5;
          var hw2 = Math.max(1, glassHalfW(py2) - 1.2);
          var px2 = cx + xNorm * hw2;
          var depthInPile = Math.max(0, Math.min(1, (py2 - topOfPile) / Math.max(6, botY - topOfPile)));
          var twk2 = 0.45 + 0.55 * Math.sin(tSec * bp.twkSpd + bp.ph);
          ctx.globalAlpha = Math.max(0.10, (0.62 - depthInPile * 0.26) * twk2);
          ctx.fillStyle = pal.color(0.16 + depthInPile * 0.78);
          var d2 = bp.r * 2; ctx.fillRect(px2 - bp.r, py2 - bp.r, d2, d2);
        }
      }

      // 3. Dispersed weightless floating micro-particles tapering off as remain -> 0
      var activeFloatCount = (!flowing || remain <= 0.005) ? 0 : Math.max(2, Math.floor(floaters.length * Math.pow(remain, 0.95)));
      var landY = Math.max(midY + 4, botSurfaceY - (isMini ? 1.5 : (isHero ? 7 : 3)) * Math.min(1, prog * 1.6));
      if (activeFloatCount > 0) {
        var floatDim = Math.min(1, 0.25 + remain * 1.6);
        for (var k = 0; k < activeFloatCount; k++) {
          var fl = floaters[k];
          fl.t += fl.spd * 0.026;
          if (fl.t >= 1) resetFloater(fl, false);
          var fy = midY + fl.t * (landY - midY);
          var availW = Math.max(1.2, glassHalfW(fy) - 1.5);
          var spreadFactor = Math.pow(fl.t, 0.48);
          var sway = Math.sin(tSec * fl.swayFreq + fl.swayPhase) * fl.swayAmp * spreadFactor;
          var fx = cx + fl.targetXNorm * availW * spreadFactor + sway;
          var maxX = glassHalfW(fy) - 1.2;
          if (fx < cx - maxX) fx = cx - maxX;
          if (fx > cx + maxX) fx = cx + maxX;
          var twkF = 0.42 + 0.58 * Math.sin(tSec * 4.2 + fl.twkPh);
          var fade = Math.min(1, fl.t * 4.5) * Math.min(1, (1 - fl.t) * 3.5);
          ctx.globalAlpha = Math.max(0.05, fade * twkF * 0.65 * floatDim);
          ctx.fillStyle = pal.color(Math.min(1, fl.t * 0.92 + (1 - remain) * 0.25));
          var d3 = fl.r * 2; ctx.fillRect(fx - fl.r, fy - fl.r, d3, d3);
        }
      }

      // 4. Subtle waist glow that fades away as the sand depletes
      var waistStrength = flowing ? Math.pow(remain, 1.4) : 0;
      if (waistStrength > 0.02) {
        var pulse = 1 + 0.08 * Math.sin(tSec * 2.8);
        var coreR = (isMini ? 2 : (isHero ? 5 : 3)) * pulse * (0.4 + 0.6 * waistStrength);
        var cg = ctx.createRadialGradient(cx, midY, 0, cx, midY, coreR);
        cg.addColorStop(0, pal.waist1 + (0.26 * waistStrength).toFixed(3) + ")");
        cg.addColorStop(0.5, pal.waist2 + (0.12 * waistStrength).toFixed(3) + ")");
        cg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(cx, midY, coreR, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };
  }

  function createHourglass(pxW, pxH, tier) {
    var wrap = document.createElement("span");
    wrap.className = "v126-hg-wrap" + (tier === "mini" ? " v126-hg-mini" : (tier === "hero" ? " v126-hg-hero" : ""));
    wrap.setAttribute("aria-hidden", "true");
    var canvas = document.createElement("canvas");
    wrap.appendChild(canvas);
    var eng = new StardustCanvasEngine(canvas, pxW, pxH, tier || "med");
    wrap.__v138Engine = eng;
    var item = { wrap: wrap, eng: eng, inView: true };
    activeInstances.push(item);
    if (hgObserver) hgObserver.observe(wrap);
    return wrap;
  }

  function setHourglassState(wrap, progress, flowing, theme) {
    if (!wrap || !wrap.__v138Engine) return;
    wrap.__v138Engine.prog = Math.max(0, Math.min(1, Number(progress) || 0));
    wrap.__v138Engine.flowing = Boolean(flowing);
    var th = theme === "amber" ? "amber" : "blue";
    wrap.__v138Engine.theme = th;
    wrap.classList.toggle("is-amber", th === "amber");
  }

  function attachBefore(el, w, h, tier, key, wrapPair) {
    if (!el || !el.parentNode) return null;
    var existing = document.querySelector('[data-v126-hg="' + key + '"]');
    if (existing && existing.isConnected) return existing;
    var hg = createHourglass(w, h, tier);
    hg.setAttribute("data-v126-hg", key);
    if (wrapPair) {
      var pair = document.createElement("div");
      pair.className = "v126-inline-pair";
      el.parentNode.insertBefore(pair, el);
      pair.appendChild(hg);
      pair.appendChild(el);
    } else {
      hg.style.marginRight = "5px";
      el.parentNode.insertBefore(hg, el);
    }
    return hg;
  }

  // ==================== Top-Bar Free-Drifting Stardust Particles (Dense 140, Auto-Theme) ====================
  var topbarEng = null;
  function mountTopbarParticles() {
    var hdr = document.querySelector("header.sticky") || document.querySelector("header");
    if (!hdr || document.getElementById("v140TopbarParticles")) return;
    var canvas = document.createElement("canvas");
    canvas.id = "v140TopbarParticles";
    hdr.insertBefore(canvas, hdr.firstChild); if (particlesOff) canvas.style.display = "none";
    var ctx = canvas.getContext("2d");
    var W = 1000, H = 64;
    var pts = [];

    function resize() {
      var r = hdr.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = Math.max(300, Math.round(r.width));
      H = Math.max(44, Math.round(r.height));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var want = W < 640 ? 45 : 75; // Lightweight 75 on tablet/PC, 45 on phone (24fps smooth)
      while (pts.length < want) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 0.08 + Math.random() * 0.24;
        pts.push({
          x: Math.random() * W, y: Math.random() * H,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd * 0.55,
          r: 0.45 + Math.random() * 1.0, ph: Math.random() * Math.PI * 2,
          twk: 1.2 + Math.random() * 2.4, sway: 0.4 + Math.random() * 1.1, tone: Math.random()
        });
      }
      if (pts.length > want) pts.length = want;
    }

    resize();
    window.addEventListener("resize", resize);
    topbarEng = {
      draw: function (t) {
        if (hdr.offsetParent === null) return;
        var isDark = document.documentElement.classList.contains("dark-mode");
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i];
          p.x += (p.vx + Math.sin(t * p.sway + p.ph) * 0.06) * 2.2;
          p.y += (p.vy + Math.cos(t * p.sway * 0.8 + p.ph) * 0.05) * 2.2;
          if (p.x < -4) p.x = W + 4;
          if (p.x > W + 4) p.x = -4;
          if (p.y < -4) p.y = H + 4;
          if (p.y > H + 4) p.y = -4;
          ctx.globalAlpha = 0.18 + 0.50 * (0.5 + 0.5 * Math.sin(t * p.twk + p.ph));
          if (isDark) {
            ctx.fillStyle = p.tone < 0.33 ? "rgb(125,211,252)" : (p.tone < 0.7 ? "rgb(56,189,248)" : "rgb(37,99,235)");
          } else {
            ctx.fillStyle = p.tone < 0.35 ? "rgb(254,243,199)" : (p.tone < 0.72 ? "rgb(252,211,77)" : "rgb(245,158,11)");
          }
          var pd = p.r * 2;
          ctx.fillRect(p.x - p.r, p.y - p.r, pd, pd);
        }
      }
    };
  }

  // v147: User toggleable particle power-save mode
  var particlesOff = false;
  try { particlesOff = localStorage.getItem("kaoyan28_particles_off") === "1"; } catch (e) {}
  function applyParticlesMode() {
    document.documentElement.classList.toggle("v147-particles-off", particlesOff);
    var tb = document.getElementById("v140TopbarParticles");
    if (tb) tb.style.display = particlesOff ? "none" : "";
    var badge = document.getElementById("v147ParticlesBadge");
    if (badge) {
      badge.textContent = particlesOff ? "省电已关" : "已开启";
      badge.className = particlesOff
        ? "px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 text-slate-600"
        : "px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-sky-100 text-sky-700";
    }
  }
  function bindParticleToggle() {
    var btn = document.getElementById("btnV147ToggleParticles");
    if (!btn || btn.__v147Bound) return;
    btn.__v147Bound = true;
    applyParticlesMode();
    btn.addEventListener("click", function () {
      particlesOff = !particlesOff;
      try { localStorage.setItem("kaoyan28_particles_off", particlesOff ? "1" : "0"); } catch (e) {}
      applyParticlesMode();
      if (typeof showToast === "function") showToast(particlesOff ? "已切换省电模式（关闭星尘粒子特效）" : "已开启星尘粒子特效");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindParticleToggle);
  else bindParticleToggle();

  // ==================== v187: Fullscreen Countdown Hourglass Particle Background ====================
  var fsBgEngines = [];
  function mountFsBgParticles(ov) {
    if (!ov || ov.__v187BgMounted) return;
    ov.__v187BgMounted = true;
    var canvas = document.createElement("canvas");
    canvas.className = "v187-fs-particles";
    canvas.setAttribute("aria-hidden", "true");
    ov.insertBefore(canvas, ov.firstChild);
    var ctx = canvas.getContext("2d");
    var W = window.innerWidth || 1280, H = window.innerHeight || 720;
    var pts = [];

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = Math.max(320, window.innerWidth || 1280);
      H = Math.max(320, window.innerHeight || 720);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var want = W < 640 ? 150 : 280;
      while (pts.length < want) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 0.04 + Math.random() * 0.20;
        var softDust = Math.random() > 0.78;
        pts.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: softDust ? (1.3 + Math.random() * 1.1) : (0.4 + Math.random() * 0.95),
          ph: Math.random() * Math.PI * 2,
          fadeSpd: 0.28 + Math.random() * 0.85,
          sway: 0.22 + Math.random() * 0.65,
          swayAmp: 0.05 + Math.random() * 0.14,
          tone: Math.random(),
          soft: softDust
        });
      }
      if (pts.length > want) pts.length = want;
    }

    resize();
    window.addEventListener("resize", resize);
    fsBgEngines.push({
      ov: ov,
      draw: function (t) {
        if (!ov.isConnected || ov.classList.contains("hidden")) return;
        var isAmber = ov.classList.contains("is-hg-amber");
        var isPaper = ov.classList.contains("is-paper");
        var pal = isAmber ? PALETTES.amber : PALETTES.blue;

        ctx.clearRect(0, 0, W, H);

        // Grand cosmic nebula layers (vast deep-space atmosphere)
        if (!isPaper) {
          // Layer 1: Upper-left vast cosmic cloud
          var g1 = ctx.createRadialGradient(W * 0.22, H * 0.20, 0, W * 0.22, H * 0.20, Math.max(W, H) * 0.62);
          g1.addColorStop(0, isAmber ? "rgba(180, 83, 9, 0.16)" : "rgba(30, 64, 175, 0.20)");
          g1.addColorStop(0.5, isAmber ? "rgba(120, 53, 15, 0.06)" : "rgba(14, 116, 144, 0.07)");
          g1.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = g1;
          ctx.fillRect(0, 0, W, H);

          // Layer 2: Lower-right distant nebula sweep
          var g2 = ctx.createRadialGradient(W * 0.80, H * 0.78, 0, W * 0.80, H * 0.78, Math.max(W, H) * 0.65);
          g2.addColorStop(0, isAmber ? "rgba(217, 119, 6, 0.13)" : "rgba(2, 132, 199, 0.16)");
          g2.addColorStop(0.55, isAmber ? "rgba(92, 40, 10, 0.05)" : "rgba(30, 58, 138, 0.06)");
          g2.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g2;
          ctx.fillRect(0, 0, W, H);
        }

        // Layer 3: Central cosmic core glow behind the hourglass
        var cx = W * 0.5, cy = H * 0.38;
        var rad = Math.min(W, H) * 0.60;
        var halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        halo.addColorStop(0, pal.glow1 + (isPaper ? "0.14)" : "0.22)"));
        halo.addColorStop(0.48, pal.glow2 + (isPaper ? "0.05)" : "0.10)"));
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, W, H);

        // Weightless drifting cosmic dust (no sparkles, ethereal fade in & out)
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i];
          p.x += (p.vx + Math.sin(t * p.sway + p.ph) * p.swayAmp) * 1.45;
          p.y += (p.vy + Math.cos(t * p.sway * 0.75 + p.ph) * p.swayAmp) * 1.45;
          if (p.x < -10) p.x = W + 10;
          if (p.x > W + 10) p.x = -10;
          if (p.y < -10) p.y = H + 10;
          if (p.y > H + 10) p.y = -10;

          // Deep-breathing fade: smoothly vanishes and reappears like floating dust
          var wave = 0.5 + 0.5 * Math.sin(t * p.fadeSpd + p.ph);
          var fade = Math.pow(wave, 1.85);
          if (fade < 0.02) continue;

          var col;
          if (isAmber) {
            if (isPaper) {
              col = p.tone < 0.35 ? "rgb(180,83,9)" : (p.tone < 0.72 ? "rgb(217,119,6)" : "rgb(146,64,14)");
            } else {
              col = p.tone < 0.32 ? "rgb(254,243,199)" : (p.tone < 0.68 ? "rgb(245,185,72)" : "rgb(217,119,6)");
            }
          } else {
            if (isPaper) {
              col = p.tone < 0.35 ? "rgb(3,105,161)" : (p.tone < 0.72 ? "rgb(14,165,233)" : "rgb(30,64,175)");
            } else {
              col = p.tone < 0.32 ? "rgb(224,242,254)" : (p.tone < 0.68 ? "rgb(96,165,250)" : "rgb(56,189,248)");
            }
          }

          if (p.soft) {
            // Soft out-of-focus dust mote
            var gr = p.r * 2.4;
            var dg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
            var aSoft = (isPaper ? 0.24 : 0.42) * fade;
            dg.addColorStop(0, pal.waist1 + aSoft.toFixed(3) + ")");
            dg.addColorStop(1, "rgba(0,0,0,0)");
            ctx.globalAlpha = 1;
            ctx.fillStyle = dg;
            ctx.beginPath(); ctx.arc(p.x, p.y, gr, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.globalAlpha = (isPaper ? 0.38 : 0.68) * fade;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    });
  }

  // ==================== v189: Global Sky-Blue & Subject-Synced Drifting Dust Particles ====================
  var globalSkyEng = null;
  function mountGlobalSkyParticles() {
    if (document.getElementById("v189GlobalParticles")) return;
    var canvas = document.createElement("canvas");
    canvas.id = "v189GlobalParticles";
    canvas.setAttribute("aria-hidden", "true");
    document.body.insertBefore(canvas, document.body.firstChild);
    var ctx = canvas.getContext("2d");
    var W = window.innerWidth || 1440, H = window.innerHeight || 900;
    var pts = [];

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = Math.max(320, window.innerWidth || 1440);
      H = Math.max(320, window.innerHeight || 900);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var want = W < 640 ? 95 : 190;
      while (pts.length < want) {
        var ang = Math.random() * Math.PI * 2;
        var spd = 0.04 + Math.random() * 0.18;
        pts.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 0.65 + Math.random() * 1.9,
          ph: Math.random() * Math.PI * 2,
          fadeSpd: 0.25 + Math.random() * 0.75,
          sway: 0.2 + Math.random() * 0.6,
          swayAmp: 0.05 + Math.random() * 0.13,
          tone: Math.random(),
          soft: Math.random() > 0.72
        });
      }
      if (pts.length > want) pts.length = want;
    }

    resize();
    window.addEventListener("resize", resize);
    globalSkyEng = {
      draw: function (t) {
        // Pause global page particles when a fullscreen overlay is covering the screen
        var fs1 = document.getElementById("v122FsOverlay");
        var fs2 = document.getElementById("v173TimerFsOverlay");
        if ((fs1 && !fs1.classList.contains("hidden")) || (fs2 && !fs2.classList.contains("hidden"))) return;

        var isDark = document.documentElement.classList.contains("dark-mode") || document.documentElement.classList.contains("dark");
        var sub = document.body.getAttribute("data-subject-theme") || "";
        ctx.clearRect(0, 0, W, H);

        var c1, c2, c3, haloCol;
        if (sub === "signal") {
          c1 = isDark ? "rgb(204,251,241)" : "rgb(94,234,212)";
          c2 = isDark ? "rgb(45,212,191)" : "rgb(20,184,166)";
          c3 = isDark ? "rgb(13,148,136)" : "rgb(13,148,136)";
          haloCol = isDark ? "rgba(45,212,191," : "rgba(45,212,191,";
        } else if (sub === "english") {
          c1 = isDark ? "rgb(254,243,199)" : "rgb(252,211,77)";
          c2 = isDark ? "rgb(251,191,36)" : "rgb(245,158,11)";
          c3 = isDark ? "rgb(217,119,6)" : "rgb(217,119,6)";
          haloCol = isDark ? "rgba(251,191,36," : "rgba(245,158,11,";
        } else if (sub === "politics") {
          c1 = isDark ? "rgb(237,233,254)" : "rgb(196,181,253)";
          c2 = isDark ? "rgb(192,132,252)" : "rgb(139,92,246)";
          c3 = isDark ? "rgb(124,58,237)" : "rgb(109,40,217)";
          haloCol = isDark ? "rgba(192,132,252," : "rgba(139,92,246,";
        } else {
          // Exact topbar-style warm golden/tangerine stardust matching the warm canvas
          c1 = isDark ? "rgb(186,230,253)" : "rgb(245,158,11)";
          c2 = isDark ? "rgb(56,189,248)" : "rgb(217,119,6)";
          c3 = isDark ? "rgb(37,99,235)" : "rgb(251,146,60)";
          haloCol = isDark ? "rgba(56,189,248," : "rgba(245,158,11,";
        }

        for (var i = 0; i < pts.length; i++) {
          var p = pts[i];
          p.x += (p.vx + Math.sin(t * p.sway + p.ph) * p.swayAmp) * 1.85;
          p.y += (p.vy + Math.cos(t * p.sway * 0.8 + p.ph) * p.swayAmp) * 1.85;
          if (p.x < -10) p.x = W + 10;
          if (p.x > W + 10) p.x = -10;
          if (p.y < -10) p.y = H + 10;
          if (p.y > H + 10) p.y = -10;

          var twk = 0.5 + 0.5 * Math.sin(t * (p.fadeSpd * 2.2) + p.ph);
          if (p.soft) {
            var gr = p.r * 2.4;
            var dg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, gr);
            dg.addColorStop(0, haloCol + ((isDark ? 0.36 : 0.42) * twk).toFixed(3) + ")");
            dg.addColorStop(1, "rgba(255,255,255,0)");
            ctx.globalAlpha = 1;
            ctx.fillStyle = dg;
            ctx.beginPath(); ctx.arc(p.x, p.y, gr, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.globalAlpha = isDark ? (0.20 + 0.52 * twk) : (0.22 + 0.52 * twk);
            ctx.fillStyle = p.tone < 0.35 ? c1 : (p.tone < 0.72 ? c2 : c3);
            var pd = p.r * 1.9;
            ctx.fillRect(p.x - p.r, p.y - p.r, pd, pd);
          }
        }
      }
    };
  }

  // v144/v147: Single shared 24fps loop — pauses in background tab or power-save mode
  var lastAnimMs = 0;
  function animLoop(ms) {
    requestAnimationFrame(animLoop);
    if (document.hidden || particlesOff) return;
    if (ms - lastAnimMs < 42) return; // ~24fps: cuts CPU/GPU usage by 60%+ while staying silky
    lastAnimMs = ms;
    var tSec = ms / 1000;
    if (topbarEng) topbarEng.draw(tSec);
    if (globalSkyEng) globalSkyEng.draw(tSec);
    for (var b = 0; b < fsBgEngines.length; b++) fsBgEngines[b].draw(tSec);
    for (var i = activeInstances.length - 1; i >= 0; i--) {
      var item = activeInstances[i];
      if (!item.wrap || !item.wrap.isConnected) {
        if (hgObserver && item.wrap) hgObserver.unobserve(item.wrap);
        activeInstances.splice(i, 1);
        continue;
      }
      if (!item.inView) continue;
      item.eng.draw(tSec);
    }
  }
  setTimeout(function () { requestAnimationFrame(animLoop); }, 400);

  var refs = {};
  var lastTextMap = {};
  var activeUntilMap = {};

  function parseClockSeconds(txt) {
    txt = String(txt || "").trim();
    var m3 = /^(\d+):(\d{2}):(\d{2})$/.exec(txt);
    if (m3) return (+m3[1]) * 3600 + (+m3[2]) * 60 + (+m3[3]);
    var m2 = /^(\d+):(\d{2})$/.exec(txt);
    if (m2) return (+m2[1]) * 60 + (+m2[2]);
    return null;
  }

  function trackTicking(key, txt, now) {
    if (txt && lastTextMap[key] && txt !== lastTextMap[key]) activeUntilMap[key] = now + 2200;
    lastTextMap[key] = txt;
    return now < (activeUntilMap[key] || 0);
  }

  function mountAllHourglasses() {
    mountTopbarParticles();
    refs.top = attachBefore(document.getElementById("v122TopDigits"), 46, 56, "med", "top", true);
    refs.fs = attachBefore(document.getElementById("v122FsDigits"), 128, 160, "hero", "fs", false);
    refs.exam = attachBefore(document.getElementById("timerClockDisplay"), 54, 66, "med", "exam", true);
    refs.v71 = attachBefore(document.getElementById("v71ExamClock"), 46, 56, "med", "v71", true);
    refs.v70 = attachBefore(document.getElementById("v70MockClock"), 36, 44, "med", "v70", true);
    refs.pomo = attachBefore(document.getElementById("v64PomoClock"), 36, 44, "med", "pomo", false);
    refs.hero = attachBefore(document.getElementById("examDayHeroCountdown"), 38, 46, "med", "hero", true);
    refs.live = attachBefore(document.getElementById("liveClockTime"), 24, 30, "mini", "live", false);
    refs.quiz = attachBefore(document.getElementById("v61qTimer"), 18, 22, "mini", "quiz", false);
  }

  function parseAllRanges(str) {
    var out = [];
    var re = /(\d{1,2}):(\d{2})\s*[-~–—]\s*(\d{1,2}):(\d{2})/g;
    var m;
    while ((m = re.exec(String(str || ""))) !== null) {
      var s = (+m[1]) * 60 + (+m[2]);
      var e = (+m[3]) * 60 + (+m[4]);
      if (e > s) out.push({ s: s, e: e });
    }
    return out;
  }

  function fmtDur(sec) {
    sec = Math.max(0, Math.floor(sec));
    var d = Math.floor(sec / 86400);
    var h = Math.floor((sec % 86400) / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    var p = function (n) { return String(n).padStart(2, "0"); };
    return (d > 0 ? (d + "天 ") : "") + p(h) + ":" + p(m) + ":" + p(s);
  }

  function getSelectedDateMsBase() {
    try {
      if (typeof appState !== "undefined" && appState && appState.selectedDate) {
        var parts = String(appState.selectedDate).split("-").map(Number);
        if (parts.length === 3 && !isNaN(parts[0])) {
          return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).getTime();
        }
      }
    } catch (e) {}
    var now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
  }

  function computeSlotCountdown(ranges, baseDayMs, nowMs) {
    if (!ranges || !ranges.length) return null;
    var chosenIdx = -1;
    for (var i = 0; i < ranges.length; i++) {
      var sMs = baseDayMs + ranges[i].s * 60000;
      var eMs = baseDayMs + ranges[i].e * 60000;
      if (nowMs >= sMs && nowMs < eMs) { chosenIdx = i; break; }
    }
    if (chosenIdx === -1) {
      for (var j = 0; j < ranges.length; j++) {
        if (nowMs < baseDayMs + ranges[j].s * 60000) { chosenIdx = j; break; }
      }
    }
    if (chosenIdx === -1) chosenIdx = ranges.length - 1;

    var seg = ranges[chosenIdx];
    var sMs2 = baseDayMs + seg.s * 60000;
    var eMs2 = baseDayMs + seg.e * 60000;
    var tag = ranges.length > 1 ? ("时段" + (chosenIdx + 1) + " · ") : "";

    if (nowMs < sMs2) {
      return { line1: tag + "距开始 " + fmtDur((sMs2 - nowMs) / 1000), prog: 0.12, flowing: true, state: "upcoming", theme: "blue" };
    }
    if (nowMs >= sMs2 && nowMs < eMs2) {
      var frac = Math.max(0.04, Math.min(0.96, (nowMs - sMs2) / Math.max(1, eMs2 - sMs2)));
      return { line1: tag + "距结束 " + fmtDur((eMs2 - nowMs) / 1000), prog: frac, flowing: true, state: "active", theme: "amber" };
    }
    return { line1: tag + "已结束 " + fmtDur((nowMs - eMs2) / 1000), prog: 1, flowing: false, state: "ended", theme: "amber" };
  }

  function renderSingleBadge(strip, info, w, h) {
    var box = strip.querySelector(".v135-dual-box");
    if (!box) {
      strip.innerHTML = '<div class="v135-dual-box tabular-nums"><div class="v135-dual-lines"><div class="v135-l1"></div></div></div>';
      box = strip.querySelector(".v135-dual-box");
    }
    var hg = box.querySelector(".v126-strip-hg");
    if (!hg) {
      hg = createHourglass(w || 32, h || 40, "med");
      hg.classList.add("v126-strip-hg");
      box.insertBefore(hg, box.firstChild);
    }
    var l1 = box.querySelector(".v135-l1");
    if (l1 && l1.__v145Txt !== info.line1) {
      l1.__v145Txt = info.line1;
      if (l1.firstChild && l1.firstChild.nodeType === 3) l1.firstChild.nodeValue = info.line1;
      else l1.textContent = info.line1;
    }
    if (box.__v145St !== info.state) {
      box.__v145St = info.state;
      box.setAttribute("data-v135-state", info.state);
    }
    setHourglassState(hg, info.prog, info.flowing, info.theme);
  }

  function syncLiveStrips() {
    var baseDayMs = getSelectedDateMsBase();
    var nowMs = Date.now();

    document.querySelectorAll("[data-task-id][data-live-start]").forEach(function (card) {
      var slot = card.querySelector("[data-v142-live]");
      var cb = card.querySelector("input[type='checkbox'][data-action='toggle-task']");
      if (cb && cb.checked) {
        if (slot) { slot.innerHTML = ""; slot.classList.remove("v133-live-badge"); }
        card.classList.remove("v133-has-live"); return;
      }
      var timeEl = card.querySelector("span.tabular-nums");
      var ranges = parseAllRanges(timeEl ? timeEl.textContent : "");
      if (!ranges.length) {
        if (slot) { slot.innerHTML = ""; slot.classList.remove("v133-live-badge"); }
        card.classList.remove("v133-has-live"); return;
      }
      var info = computeSlotCountdown(ranges, baseDayMs, nowMs);
      if (!info) return;
      if (!slot) {
        slot = document.createElement("div");
        slot.setAttribute("data-v142-live", "1");
        slot.className = "mt-1.5";
        var anchor = card.querySelector("[data-live-strip]");
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(slot, anchor.nextSibling);
        else card.appendChild(slot);
      }
      slot.classList.add("v133-live-badge");
      card.classList.add("v133-has-live");
      renderSingleBadge(slot, info, 34, 42);
    });

    var customBox = document.getElementById("customTasksList");
    if (customBox) {
      Array.prototype.forEach.call(customBox.children, function (card) {
        var cb = card.querySelector("input[data-custom-toggle]");
        var slot = card.querySelector("[data-v142-live]");
        if (cb && cb.checked) {
          if (slot) { slot.innerHTML = ""; slot.classList.remove("v133-live-badge"); }
          card.classList.remove("v133-has-live"); return;
        }
        var timeEl = card.querySelector("span.tabular-nums");
        var ranges = parseAllRanges(timeEl ? timeEl.textContent : "");
        if (!ranges.length) {
          if (slot) { slot.innerHTML = ""; slot.classList.remove("v133-live-badge"); }
          card.classList.remove("v133-has-live"); return;
        }
        var info = computeSlotCountdown(ranges, baseDayMs, nowMs);
        if (!info) return;
        if (!slot) {
          slot = document.createElement("div");
          slot.setAttribute("data-v142-live", "1");
          card.appendChild(slot);
        }
        slot.classList.add("v133-live-badge");
        card.classList.add("v133-has-live");
        renderSingleBadge(slot, info, 30, 38);
      });
    }

    var slotList = document.getElementById("liveSlotList");
    if (slotList) {
      Array.prototype.forEach.call(slotList.children, function (row) {
        var ranges = parseAllRanges(row.textContent || "");
        if (!ranges.length) return;
        var info = computeSlotCountdown(ranges, baseDayMs, nowMs);
        if (!info) return;
        var chip = row.querySelector(".v135-slot-mini");
        if (!chip) { chip = document.createElement("span"); chip.className = "v135-slot-mini tabular-nums"; row.appendChild(chip); }
        chip.classList.toggle("is-amber", info.theme === "amber");
        var hg = chip.querySelector(".v126-strip-hg");
        if (!hg) {
          hg = createHourglass(18, 22, "mini");
          hg.classList.add("v126-strip-hg");
          chip.appendChild(hg);
          var tx = document.createElement("span"); tx.className = "v135-slot-txt"; chip.appendChild(tx);
        }
        var txEl = chip.querySelector(".v135-slot-txt");
        if (txEl) txEl.textContent = info.line1;
        setHourglassState(hg, info.prog, info.flowing, info.theme);
      });
    }
  }

  function tickHourglasses() {
    mountAllHourglasses();
    var now = Date.now();
    var dNow = new Date();
    var secOfDay = dNow.getHours() * 3600 + dNow.getMinutes() * 60 + dNow.getSeconds();
    var dayProg = Math.max(0.04, Math.min(0.96, secOfDay / 86400));

    // Overall exam countdowns (before exam start -> deep blue)
    var totalSpan = Math.max(1, TARGET_MS - START_MS);
    var examProg = Math.max(0.06, Math.min(0.98, (now - START_MS) / totalSpan));
    var examRunning = now < TARGET_MS;
    if (refs.top) setHourglassState(refs.top, examProg, examRunning, "blue");
    var _fsHgTheme = "blue"; try { if (localStorage.getItem("kaoyan28_v176_home_hg") === "amber") _fsHgTheme = "amber"; } catch (e) {}
    if (refs.fs) setHourglassState(refs.fs, examProg, examRunning, _fsHgTheme);
    if (refs.hero) setHourglassState(refs.hero, examProg, examRunning, "blue");

    if (refs.live) setHourglassState(refs.live, dayProg, true, "blue");
    syncLiveStrips();

    // 3-Hour Exam Timer & v71 Clock: amber when actively counting down to end, blue when idle
    if (typeof appState !== "undefined" && appState && appState.timer) {
      var t = appState.timer;
      var tot = Math.max(1, Number(t.totalSec) || 10800);
      var rem = Math.max(0, Math.min(tot, Number(t.remainingSec)));
      var prog = 1 - (rem / tot);
      var run = Boolean(t.running) && rem > 0;
      var th = "amber";
      if (refs.exam) setHourglassState(refs.exam, prog, run, th);
      if (refs.v71) setHourglassState(refs.v71, prog, run, th);
    }

    if (refs.pomo) {
      var pEl = document.getElementById("v64PomoClock");
      var pLenSel = document.getElementById("v64PomoLen");
      var pTxt = pEl ? String(pEl.textContent || "").trim() : "";
      var pFlow = trackTicking("pomo", pTxt, now);
      var totSec = (pLenSel ? Math.max(1, Number(pLenSel.value) || 25) : 25) * 60;
      var remSec = parseClockSeconds(pTxt);
      var pProg = remSec == null ? 0 : Math.max(0, Math.min(1, 1 - (remSec / Math.max(totSec, remSec, 1))));
      setHourglassState(refs.pomo, pProg, pFlow && remSec > 0, (pFlow || pProg > 0.01) ? "amber" : "blue");
    }

    if (refs.v70) {
      var mEl = document.getElementById("v70MockClock");
      var mTxt = mEl ? String(mEl.textContent || "").trim() : "";
      var mFlow = trackTicking("v70", mTxt, now);
      var mRem = parseClockSeconds(mTxt);
      var mLen = document.getElementById("v70MockLen");
      var mTot = (mLen ? Math.max(1, Number(mLen.value) || 90) : 90) * 60;
      var mProg = mRem == null ? 0 : Math.max(0, Math.min(1, 1 - (mRem / Math.max(mTot, mRem, 1))));
      setHourglassState(refs.v70, mProg, mFlow && mRem > 0, (mFlow || mProg > 0.01) ? "amber" : "blue");
    }

    if (refs.quiz) {
      var qEl = document.getElementById("v61qTimer");
      var qTxt = qEl ? String(qEl.textContent || "").trim() : "";
      var qFlow = trackTicking("quiz", qTxt, now);
      var qSec = parseClockSeconds(qTxt);
      var qProg = qSec == null ? 0.1 : Math.min(0.95, (qSec % 300) / 300);
      setHourglassState(refs.quiz, qProg, qFlow, qFlow ? "amber" : "blue");
    }
  }

  window.__v121CreateHourglass = createHourglass;
  window.__v121SetHourglassState = setHourglassState;

  /* ==================== v173: Unified Fullscreen Timer Overlay (Focus & Exam, Original 128x160 Hourglass) ==================== */
  (function () {
    var fsOv = null, fsHg = null, fsTimerId = null, fsMode = "focus", fsTitle = "", fsPaper = false, fsHgTheme = "amber";
    try { fsPaper = localStorage.getItem("kaoyan28_v122_fs_paper") === "1"; } catch (e) {}
    try { if (localStorage.getItem("kaoyan28_v176_timer_hg") === "blue") fsHgTheme = "blue"; } catch (e) {}

    function fmtClockHtml(sec) {
      sec = Math.max(0, Math.floor(sec));
      var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      var p = function (n) { return String(n).padStart(2, "0"); };
      if (h > 0) return p(h) + '<span class="v122-sep">:</span>' + p(m) + '<span class="v122-sep">:</span>' + p(s);
      return p(m) + '<span class="v122-sep">:</span>' + p(s);
    }

    function ensureOverlay() {
      if (fsOv && fsOv.isConnected) return fsOv;
      fsOv = document.createElement("div");
      fsOv.id = "v173TimerFsOverlay";
      fsOv.className = "hidden" + (fsPaper ? " is-paper" : "") + (fsHgTheme === "amber" ? " is-hg-amber" : " is-hg-blue");
      fsOv.innerHTML =
        '<div class="v177-fs-clock" aria-live="off"><div class="v177-fs-clock-date" id="v177TimerFsDate"></div><div class="v177-fs-clock-time" id="v177TimerFsTime"></div></div>' +
        '<div id="v173TimerFsHgMount" class="v173-fs-hg-wrap"></div>' +
        '<div id="v173TimerFsDigits">00<span class="v122-sep">:</span>00</div>' +
        '<div class="v122-fs-bar">' +
          '<button type="button" id="v173TimerFsToggle" class="v122-fs-btn">暂停</button>' +
          '<button type="button" id="v173TimerFsHgColor" class="v122-fs-btn">' + (fsHgTheme === "amber" ? "蓝色沙漏" : "金色沙漏") + '</button>' +
          '<button type="button" id="v173TimerFsTheme" class="v122-fs-btn">' + (fsPaper ? "极简黑" : "护眼白") + '</button>' +
          '<button type="button" id="v173TimerFsClose" class="v122-fs-btn">退出</button>' +
        '</div>';
      document.body.appendChild(fsOv);
      mountFsBgParticles(fsOv);

      var mount = document.getElementById("v173TimerFsHgMount");
      if (mount && typeof createHourglass === "function") {
        fsHg = createHourglass(128, 160, "hero");
        mount.appendChild(fsHg);
      }

      document.getElementById("v173TimerFsClose").addEventListener("click", function (e) { e.stopPropagation(); closeFs(); });
      document.getElementById("v173TimerFsHgColor").addEventListener("click", function (e) {
        e.stopPropagation();
        fsHgTheme = fsHgTheme === "amber" ? "blue" : "amber";
        this.textContent = fsHgTheme === "amber" ? "蓝色沙漏" : "金色沙漏";
        try { localStorage.setItem("kaoyan28_v176_timer_hg", fsHgTheme); } catch (err) {}
        syncFs();
      });
      document.getElementById("v173TimerFsTheme").addEventListener("click", function (e) {
        e.stopPropagation();
        fsPaper = !fsPaper;
        fsOv.classList.toggle("is-paper", fsPaper);
        this.textContent = fsPaper ? "极简黑" : "护眼白";
        try { localStorage.setItem("kaoyan28_v122_fs_paper", fsPaper ? "1" : "0"); } catch (err) {}
      });
      document.getElementById("v173TimerFsToggle").addEventListener("click", function (e) {
        e.stopPropagation();
        var btn = document.getElementById("v167BtnPauseResume") || document.getElementById("btnTimerToggle") || document.getElementById("v71TimerToggle");
        if (btn) btn.click();
        setTimeout(syncFs, 60);
      });
      /* v180: 禁止点击全屏空白误退出，仅支持点“退出”按钮或 Esc */
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && fsOv && !fsOv.classList.contains("hidden")) closeFs();
      });
      return fsOv;
    }

    function syncFs() {
      if (!fsOv || fsOv.classList.contains("hidden")) return;
      var t = (typeof appState !== "undefined" && appState && appState.timer) ? appState.timer : null;
      var tDateEl = document.getElementById("v177TimerFsDate");
      var tTimeEl = document.getElementById("v177TimerFsTime");
      if (tDateEl && tTimeEl) {
        var nowT = new Date();
        var dS = nowT.getFullYear() + "." + String(nowT.getMonth() + 1).padStart(2, "0") + "." + String(nowT.getDate()).padStart(2, "0");
        var tS = String(nowT.getHours()).padStart(2, "0") + ":" + String(nowT.getMinutes()).padStart(2, "0");
        if (tDateEl.textContent !== dS) tDateEl.textContent = dS;
        if (tTimeEl.textContent !== tS) tTimeEl.textContent = tS;
      }
      var dig = document.getElementById("v173TimerFsDigits");
      var meta = document.getElementById("v173TimerFsMeta");
      var tog = document.getElementById("v173TimerFsToggle");
      var tot = t ? Math.max(1, Number(t.totalSec) || 10800) : 10800;
      var rem = t ? Math.max(0, Math.min(tot, Number(t.remainingSec))) : 0;
      var prog = Math.max(0, Math.min(1, 1 - (rem / tot)));
      var running = Boolean(t && t.running && rem > 0);
      if (dig) dig.innerHTML = fmtClockHtml(rem);
      if (tog) tog.textContent = running ? "暂停" : "继续";
      fsOv.classList.toggle("is-hg-amber", fsHgTheme === "amber");
      fsOv.classList.toggle("is-hg-blue", fsHgTheme !== "amber");
      if (fsHg) setHourglassState(fsHg, prog, running, fsHgTheme);
    }

    function closeFs() {
      if (fsOv) fsOv.classList.add("hidden");
      if (fsTimerId) { clearInterval(fsTimerId); fsTimerId = null; }
      try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function(){}); } catch (e) {}
    }

    window.__v173OpenTimerFullscreen = function (opts) {
      opts = opts || {};
      fsMode = opts.mode || "focus";
      fsTitle = opts.title || "";
      var ov = ensureOverlay();
      ov.classList.remove("hidden");
      syncFs();
      if (fsTimerId) clearInterval(fsTimerId);
      fsTimerId = setInterval(function () { if (!document.hidden) syncFs(); }, 500);
      try { if (ov.requestFullscreen) ov.requestFullscreen().catch(function(){}); } catch (e) {}
    };
  })();


  function start() {
    mountGlobalSkyParticles();
    var homeFs = document.getElementById("v122FsOverlay");
    if (homeFs) mountFsBgParticles(homeFs);
    tickHourglasses();
    setInterval(function () { if (!document.hidden) tickHourglasses(); }, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 60); });
  } else {
    setTimeout(start, 60);
  }
})();


/* ===== v178 全屏体验增强：自动防息屏(Wake Lock) + 4秒无操作底栏渐隐 + 快捷键(Space/C/T) ===== */
(function () {
  if (window.__v178FsUxLoaded) return;
  window.__v178FsUxLoaded = true;

  var st = document.createElement("style");
  st.id = "v178FsUxCss";
  st.textContent = [
    ".v122-fs-bar { transition: opacity 0.35s ease, transform 0.35s ease; }",
    ".v122-fs-bar.v178-bar-idle { opacity: 0.06; transform: translateX(-50%) translateY(6px); }",
    ".v122-fs-bar.v178-bar-idle:hover { opacity: 1; transform: translateX(-50%) translateY(0); }"
  ].join("\n");
  document.head.appendChild(st);

  var wakeSentinel = null;
  var idleTimer = null;
  var barHovering = false;

  function getActiveFsOverlay() {
    var t = document.getElementById("v173TimerFsOverlay");
    if (t && !t.classList.contains("hidden")) return t;
    var h = document.getElementById("v122FsOverlay");
    if (h && !h.classList.contains("hidden")) return h;
    return null;
  }

  function acquireWakeLock() {
    if (!("wakeLock" in navigator) || !navigator.wakeLock || wakeSentinel) return;
    navigator.wakeLock.request("screen").then(function (sentinel) {
      wakeSentinel = sentinel;
      sentinel.addEventListener("release", function () { wakeSentinel = null; });
    }).catch(function () {});
  }

  function releaseWakeLock() {
    if (!wakeSentinel) return;
    var s = wakeSentinel;
    wakeSentinel = null;
    try { s.release().catch(function () {}); } catch (e) {}
  }

  function setButtonTitles() {
    var map = {
      v122FsMode: "切换显示模式 (空格)",
      v122FsHgColor: "切换蓝/金沙漏 (C)",
      v122FsTheme: "切换极简黑/护眼白 (T)",
      v122FsClose: "退出全屏 (Esc)",
      v173TimerFsToggle: "暂停/继续计时 (空格)",
      v173TimerFsHgColor: "切换蓝/金沙漏 (C)",
      v173TimerFsTheme: "切换极简黑/护眼白 (T)",
      v173TimerFsClose: "退出全屏 (Esc)"
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el.title) el.title = map[id];
    });
  }

  function wakeBar() {
    var ov = getActiveFsOverlay();
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    if (!ov) return;
    var bar = ov.querySelector(".v122-fs-bar");
    if (!bar) return;
    bar.classList.remove("v178-bar-idle");
    if (barHovering) return;
    idleTimer = setTimeout(function () {
      if (!barHovering && getActiveFsOverlay() === ov) {
        bar.classList.add("v178-bar-idle");
      }
    }, 4000);
  }

  function syncFsLifecycle() {
    var ov = getActiveFsOverlay();
    if (ov) {
      setButtonTitles();
      acquireWakeLock();
      wakeBar();
    } else {
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      releaseWakeLock();
    }
  }

  var boundOverlays = new WeakSet();
  function bindOverlay(ov) {
    if (!ov || boundOverlays.has(ov)) return;
    boundOverlays.add(ov);
    var mo = new MutationObserver(syncFsLifecycle);
    mo.observe(ov, { attributes: true, attributeFilter: ["class"] });
    var bar = ov.querySelector(".v122-fs-bar");
    if (bar) {
      bar.addEventListener("mouseenter", function () { barHovering = true; wakeBar(); });
      bar.addEventListener("mouseleave", function () { barHovering = false; wakeBar(); });
    }
    ["mousemove", "pointerdown", "touchstart"].forEach(function (ev) {
      ov.addEventListener(ev, wakeBar, { passive: true });
    });
    syncFsLifecycle();
  }

  function scanOverlays() {
    bindOverlay(document.getElementById("v122FsOverlay"));
    bindOverlay(document.getElementById("v173TimerFsOverlay"));
  }

  var bodyMo = new MutationObserver(scanOverlays);
  if (document.body) {
    bodyMo.observe(document.body, { childList: true });
    scanOverlays();
  } else {
    document.addEventListener("DOMContentLoaded", function () {
      bodyMo.observe(document.body, { childList: true });
      scanOverlays();
    });
  }

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && getActiveFsOverlay()) {
      acquireWakeLock();
      wakeBar();
    }
  });

  document.addEventListener("keydown", function (e) {
    var ov = getActiveFsOverlay();
    if (!ov) return;
    var tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target && e.target.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    var isTimer = ov.id === "v173TimerFsOverlay";
    var k = (e.key || "").toLowerCase();
    if (e.code === "Space" || k === " ") {
      e.preventDefault();
      var b1 = document.getElementById(isTimer ? "v173TimerFsToggle" : "v122FsMode");
      if (b1) b1.click();
      wakeBar();
    } else if (k === "c") {
      e.preventDefault();
      var b2 = document.getElementById(isTimer ? "v173TimerFsHgColor" : "v122FsHgColor");
      if (b2) b2.click();
      wakeBar();
    } else if (k === "t") {
      e.preventDefault();
      var b3 = document.getElementById(isTimer ? "v173TimerFsTheme" : "v122FsTheme");
      if (b3) b3.click();
      wakeBar();
    } else if (e.key !== "Escape") {
      wakeBar();
    }
  });
})();
