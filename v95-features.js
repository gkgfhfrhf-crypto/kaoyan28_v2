/* v95 全面升级模块：覆盖全部 13 项内容与学习闭环升级
   1. 6026考研核心词库 + 词频分组 + 每日新词/SRS间隔复习推送
   2. 844信号与系统 & 数学二可搜索公式结论库 + 一键加入闪卡
   3. 四科交互式知识框架树（点击节点看关联公式、错题与考频 + 掌握度）
   4. 西南大学 844 专属资料馆（2027官方大纲 + 历年分数线/报录比自填追踪）
   5. 英语大小作文句型范文库 & 政治材料分析模板（搜索/遮盖背诵/朗读）
   6. 落后一周自动压缩低优先级任务（智能计划重排）
   7. 薄弱点自动生成每日 10 道「今日小测」（答题联动更新掌握度与SRS）
   8. 按科目 & 按时段实际学习时长统计（快速计时 + 手动补记 + 黄金时段识别）
   9. 月度与阶段总结自动生成（完成度/模考均分/薄弱Top5/下阶段建议）
   10. 完整数据备份（含IndexedDB错题照片与v95数据）+ 7天备份提醒
   11. 错题本与公式卡片一键导出可打印 PDF
   12. 节假日/生病/请假一键「顺延」与撤销
   13. 单词与作文句型语音朗读、跟读与听写模式 */
(function () {
  "use strict";

  var K = {
    VOCAB_SRS: "kaoyan28_v95_vocab_srs",
    VOCAB_CFG: "kaoyan28_v95_vocab_cfg",
    FLASH: "kaoyan28_v95_flashcards",
    TREE: "kaoyan28_v95_tree_mastery",
    SWU_HIST: "kaoyan28_v95_swu_hist",
    QUIZ: "kaoyan28_v95_daily_quiz",
    LOGS: "kaoyan28_v95_study_logs",
    POSTPONE: "kaoyan28_v95_postpone",
    COMPRESS: "kaoyan28_v95_compress",
    BACKUP_AT: "kaoyan28_v95_last_backup"
  };

  var SUB_NAME = { math: "数学二", signal: "844信号", english: "考研英语", politics: "考研政治" };
  var SUB_CLR = { math: "#3B82F6", signal: "#14B8A6", english: "#F59E0B", politics: "#8B5CF6" };
  var SLOTS = [
    { id: "dawn", label: "早晨 06-09" },
    { id: "morning", label: "上午 09-12" },
    { id: "afternoon", label: "下午 12-18" },
    { id: "evening", label: "晚间 18-22" },
    { id: "night", label: "深夜 22-02" }
  ];
  var SRS_DAYS = [1, 2, 4, 7, 15, 30];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayIso() { return iso(new Date()); }
  function addDays(dateStr, delta) {
    var d = new Date(dateStr + "T00:00:00");
    d.setDate(d.getDate() + delta);
    return iso(d);
  }
  function toast(m) { try { if (typeof showToast === "function") showToast(m); else alert(m); } catch (e) {} }

  function vocabList() {
    return window.V95_VOCAB_DATA || [];
  }
  var loadingView = false, loadFailed = false;
  function vocabularyStatus() {
    if (!loadingView && !loadFailed) {
      loadingView = true;
      window.__loadVocabData().catch(function () { loadFailed = true; }).finally(function () {
        loadingView = false;
        var host = $("#view-v95hub");
        if (host && !host.classList.contains("hidden")) renderHub();
      });
    }
    return loadFailed
      ? '<div class="v95-card">词库暂未载入。<button class="v95-btn" data-v95="retry-vocab">重新加载</button></div>'
      : '<div class="v95-card" role="status">正在载入 6026 词库…</div>';
  }
  function kb() { return window.V95_KNOWLEDGE_DATA || { formulas: [], tree: {}, swu844: { syllabus: [], officialLinks: [] }, writingPolitics: { english: [], politics: [] } }; }

  // ================= Speech / Dictation / Shadowing (#13) =================
  function speakText(text, lang, rate) {
    try {
      if (!("speechSynthesis" in window)) { toast("当前浏览器不支持语音朗读"); return; }
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = lang || "en-US";
      u.rate = rate || 0.95;
      window.speechSynthesis.speak(u);
    } catch (e) { toast("朗读启动失败"); }
  }

  // ================= UI State =================
  var state = { vocabSOpen: false, fSOpen: false, fAllOpen: false, wpAllOpen: false, treeAllOpen: false, wpSOpen: false,
    subtab: "vocab",
    vocabTier: "all",
    vocabQ: "",
    vocabMode: "study", // study | dictation | browse
    vocabIdx: 0,
    vocabReveal: false,
    vocabDictInput: "",
    vocabDictMsg: "",
    vocabRate: 0.95,
    vocabLang: "en-US",
    fSub: "all",
    fCh: "all",
    fQ: "",
    fView: "list", // list | flashcards
    flashIdx: 0,
    flashReveal: false,
    treeSub: "signal",
    treeSel: null,
    wpSub: "english",
    wpQ: "",
    wpMask: false,
    quizIdx: 0,
    quizReveal: false,
    timerRunning: false,
    timerSec: 0,
    timerSub: "signal",
    timerHandle: null,
    summaryScope: "month"
  };

  // ================= Styles =================
  function injectStyle() {
    if ($("#v95Style")) return;
    var st = document.createElement("style");
    st.id = "v95Style";
    st.textContent = [
      ".v95-wrap{max-width:1120px;margin:0 auto}",
      ".v95-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}",
      ".v95-tab{padding:7px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-size:13px;font-weight:600;cursor:pointer;transition:.15s}",
      ".v95-tab.active{background:#4f46e5;color:#fff;border-color:#4f46e5;box-shadow:0 2px 8px rgba(79,70,229,.22)}",
      ".v95-card{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:16px;box-shadow:0 1px 3px rgba(15,23,42,.04);margin-bottom:12px}",
      ".v95-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}",
      ".v95-grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}",
      ".v95-btn{display:inline-flex;align-items:center;gap:5px;padding:6px 12px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;color:#1e293b;font-size:12px;font-weight:600;cursor:pointer}",
      ".v95-btn:hover{background:#f8fafc}",
      ".v95-btn.pri{background:#4f46e5;color:#fff;border-color:#4f46e5}",
      ".v95-btn.pri:hover{background:#4338ca}",
      ".v95-btn.ok{background:#0d9488;color:#fff;border-color:#0d9488}",
      ".v95-btn.warn{background:#f59e0b;color:#fff;border-color:#f59e0b}",
      ".v95-btn.err{background:#ef4444;color:#fff;border-color:#ef4444}",
      ".v95-inp{padding:7px 10px;border-radius:9px;border:1px solid #cbd5e1;font-size:13px;background:#fff;color:#0f172a}",
      ".v95-pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;background:#eef2ff;color:#4338ca}",
      ".v95-formula{white-space:pre-wrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;line-height:1.65;color:#0f172a}",
      ".v95-blank{display:inline-block;min-width:64px;padding:0 6px;border-bottom:2px solid #4f46e5;background:#eef2ff;color:transparent;border-radius:4px;cursor:pointer;user-select:none;transition:.15s}",
      ".v95-blank.shown{color:#312e81;background:#e0e7ff}",
      ".v95-bar{height:10px;border-radius:999px;background:#e2e8f0;overflow:hidden}",
      ".v95-bar>i{display:block;height:100%;border-radius:999px}",
      ".v95-node{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;cursor:pointer;margin-bottom:6px}",
      ".v95-node.sel{border-color:#4f46e5;background:#eef2ff}",
      ".v95-dot{width:10px;height:10px;border-radius:50%;display:inline-block;flex-shrink:0}",
      ".v95-banner{background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:12px;padding:10px 14px;font-size:12.5px;display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}",
      "html.dark .v95-card,body.dark .v95-card{background:#1e293b;border-color:#334155;color:#e2e8f0}",
      "html.dark .v95-tab,body.dark .v95-tab{background:#1e293b;border-color:#334155;color:#cbd5e1}",
      "html.dark .v95-formula,body.dark .v95-formula,html.dark .v95-node,body.dark .v95-node{background:#0f172a;border-color:#334155;color:#e2e8f0}",
      "html.dark .v95-btn,body.dark .v95-btn,html.dark .v95-inp,body.dark .v95-inp{background:#0f172a;border-color:#475569;color:#e2e8f0}"
    ].join("\n");
    st.textContent += 'html.dark-mode .v95-card,html.dark-mode .v95-f-det,html.dark-mode .v95-wp-det,html.dark-mode .v95-tr-det{background:#1e293b!important;border-color:#334155!important;color:#e2e8f0!important}html.dark-mode .v95-wp-body,html.dark-mode .v95-tr-det summary{color:#e2e8f0!important}html.dark-mode .v95-formula{background:#0f172a!important;color:#e2e8f0!important;border-color:#334155!important}html.dark-mode .v95-btn,html.dark-mode .v95-tab,html.dark-mode .v95-inp{background:#0f172a!important;border-color:#334155!important;color:#e2e8f0!important}html.dark-mode .v95-btn.pri,html.dark-mode .v95-tab.active{background:#4f46e5!important;border-color:#4f46e5!important;color:#fff!important}html.dark-mode .v95-node{background:#0f172a!important;border-color:#334155!important;color:#e2e8f0!important}html.dark-mode .v95-node.sel{background:#1e1b4b!important;border-color:#6366f1!important}';
    document.head.appendChild(st);
  }

  // ================= 1 & 13. Vocab + SRS + Dictation =================
  function getVocabCfg() { return lsGet(K.VOCAB_CFG, { dailyNew: 30, targetTier: "all" }); }
  function getVocabSrs() { return lsGet(K.VOCAB_SRS, {}); }

  var dailyDate = "";
  function setScope(date) {
    dailyDate = date;
    state.vocabTier = "all"; state.vocabIdx = 0; state.vocabQ = "";
    state.vocabReveal = false; state.vocabDictMsg = ""; state.vocabDictInput = "";
  }
  window.openDailyVocab = function(date) { setScope(date); openV95Hub("vocab"); };
  let indexedPool, indexedCount, wordRows;
  function vocabIndex(pool) {
    if (pool !== indexedPool || pool.length !== indexedCount) {
      wordRows = new Map(pool.map(row => [row[0], row]));
      indexedPool = pool;
      indexedCount = pool.length;
    }
    return wordRows;
  }
  function buildVocabQueue(all, srs, cfg) {
    var today = todayIso();
    var due = [], fresh = [];
    for (var i = 0; i < all.length; i++) {
      var item = all[i];
      if (state.vocabTier !== "all" && String(item[4]) !== String(state.vocabTier)) continue;
      var rec = srs[item[0]];
      if (rec) {
        if (!rec.mastered && rec.next <= today) due.push(item);
      } else {
        fresh.push(item);
      }
    }
    // Prioritize higher tiers (考研/六级/四级) when targetTier is all
    fresh.sort(function (a, b) { return b[4] - a[4]; });
    return { due: due, fresh: fresh.slice(0, cfg.dailyNew || 30), totalLearned: all.filter(function (word) { return Object.hasOwn(srs, word[0]); }).length };
  }

  function recordVocabAnswer(word, quality) {
    // quality: 0=forgot, 1=hard, 2=good, 3=mastered
    var srs = getVocabSrs();
    var rec = srs[word] || { step: 0, reviews: 0, wrong: 0 };
    rec.reviews = (rec.reviews || 0) + 1;
    if (quality === 0) {
      rec.step = 0;
      rec.wrong = (rec.wrong || 0) + 1;
      rec.next = addDays(todayIso(), 1);
      rec.mastered = false;
    } else if (quality === 1) {
      rec.step = Math.max(0, rec.step);
      rec.next = addDays(todayIso(), 1);
      rec.mastered = false;
    } else if (quality === 2 && !rec.mastered) {
      var d = SRS_DAYS[Math.min(rec.step, SRS_DAYS.length - 1)];
      rec.step = Math.min(rec.step + 1, SRS_DAYS.length - 1);
      rec.next = addDays(todayIso(), d);
      rec.mastered = false;
    } else {
      rec.mastered = true;
      rec.next = "2099-12-31";
    }
    rec.last = todayIso();
    srs[word] = rec;
    lsSet(K.VOCAB_SRS, srs);
  }
  window.recordVocabAnswer = recordVocabAnswer;

  function openInlinePdfViewer(url, title) {
    var old = document.getElementById("v216PdfOverlay");
    if (old) old.remove();
    var ov = document.createElement("div");
    ov.id = "v216PdfOverlay";
    ov.className = "fixed inset-0 flex items-center justify-center p-2 sm:p-4";
    ov.style.cssText = "z-index:9995;background:rgba(15,23,42,.58);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)";
    var sep = url.indexOf("?") >= 0 ? "&" : "?";
    var src = url + sep + "v=217";
    var savedSpd = Number(lsGet("kaoyan28_pdf_scroll_speed", 1) || 1);
    var SPEED_OPTS = [
      { v: 0.1,  label: "0.1x 超慢细读", px: 5 },
      { v: 0.25, label: "0.25x 极慢精读", px: 12 },
      { v: 0.5,  label: "0.5x 慢速",     px: 24 },
      { v: 0.75, label: "0.75x 稍慢",    px: 36 },
      { v: 1,    label: "1.0x 标准",     px: 52 },
      { v: 1.5,  label: "1.5x 稍快",     px: 78 },
      { v: 2,    label: "2.0x 快速",     px: 110 },
      { v: 3,    label: "3.0x 极速刷词", px: 165 },
      { v: 4,    label: "4.0x 闪电过词", px: 230 }
    ];
    var spdOptsHtml = SPEED_OPTS.map(function (o) {
      return '<option value="' + o.v + '"' + (o.v === savedSpd ? " selected" : "") + '>' + o.label + '</option>';
    }).join("");
    ov.innerHTML =
      '<div style="width:min(1060px,96vw);height:min(92dvh,92vh);background:#fff;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,.35);border:1.5px solid #cbd5e1">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:#fff7ed;border-bottom:1px solid #fed7aa;flex-shrink:0">' +
          '<div style="font-size:13.5px;font-weight:800;color:#9a3412;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:140px">📄 ' + esc(title || "单词 PDF 预览") + ' <span id="v216PdfMeta" style="font-weight:500;font-size:11.5px;color:#b45309;margin-left:6px">加载中…</span></div>' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex-shrink:0">' +
            '<button type="button" id="v217PdfPlayBtn" style="padding:5px 11px;border-radius:8px;border:1px solid #f59e0b;background:#fef3c7;color:#92400e;font-size:12px;font-weight:800;cursor:pointer">▶ 滚动播放</button>' +
            '<select id="v217PdfSpeedSel" aria-label="滚动速度" style="padding:4px 8px;border-radius:8px;border:1px solid #fdba74;background:#fff;color:#9a3412;font-size:12px;font-weight:700;cursor:pointer">' + spdOptsHtml + '</select>' +
            '<a href="' + esc(src) + '" download style="padding:5px 10px;border-radius:8px;border:1px solid #fdba74;background:#fff;color:#9a3412;font-size:12px;font-weight:700;text-decoration:none">⬇ 下载</a>' +
            '<a href="' + esc(src) + '" target="_blank" rel="noopener" style="padding:5px 10px;border-radius:8px;border:1px solid #fdba74;background:#fff;color:#9a3412;font-size:12px;font-weight:700;text-decoration:none">↗ 新标签</a>' +
            '<button type="button" id="v216PdfClose" style="padding:5px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:12px;font-weight:700;cursor:pointer">✕ 关闭</button>' +
          '</div>' +
        '</div>' +
        '<div id="v216PdfBody" style="flex:1;overflow-y:auto;background:#e2e8f0;padding:12px;display:flex;flex-direction:column;align-items:center;gap:12px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch"></div>' +
      '</div>';
    document.body.appendChild(ov);
    var closed = false;
    var scrolling = false;
    var scrollRaf = 0;
    var lastTs = 0;
    var subPx = 0;
    var bodyEl = document.getElementById("v216PdfBody");
    var metaEl = document.getElementById("v216PdfMeta");
    var playBtn = document.getElementById("v217PdfPlayBtn");
    var spdSel = document.getElementById("v217PdfSpeedSel");

    function getPxPerSec() {
      var val = spdSel ? Number(spdSel.value) : 1;
      var found = SPEED_OPTS.find(function (o) { return o.v === val; });
      return found ? found.px : 52;
    }
    function syncPlayBtn() {
      if (!playBtn) return;
      if (scrolling) {
        playBtn.textContent = "⏸ 暂停滚动";
        playBtn.style.background = "#ea580c";
        playBtn.style.color = "#fff";
        playBtn.style.borderColor = "#ea580c";
      } else {
        playBtn.textContent = "▶ 滚动播放";
        playBtn.style.background = "#fef3c7";
        playBtn.style.color = "#92400e";
        playBtn.style.borderColor = "#f59e0b";
      }
    }
    function stopScroll() {
      scrolling = false;
      if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
      syncPlayBtn();
    }
    function stepScroll(ts) {
      if (!scrolling || closed || !bodyEl) return;
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      subPx += getPxPerSec() * dt;
      if (subPx >= 1) {
        var move = Math.floor(subPx);
        subPx -= move;
        var maxTop = bodyEl.scrollHeight - bodyEl.clientHeight;
        if (maxTop <= 0 || bodyEl.scrollTop >= maxTop - 1) {
          stopScroll();
          toast("已滚动到 PDF 底部");
          return;
        }
        bodyEl.scrollTop += move;
      }
      scrollRaf = requestAnimationFrame(stepScroll);
    }
    function toggleScroll() {
      if (scrolling) { stopScroll(); return; }
      if (bodyEl && bodyEl.scrollTop >= bodyEl.scrollHeight - bodyEl.clientHeight - 2) {
        bodyEl.scrollTop = 0;
      }
      scrolling = true;
      lastTs = 0;
      subPx = 0;
      syncPlayBtn();
      scrollRaf = requestAnimationFrame(stepScroll);
    }
    if (playBtn) playBtn.onclick = toggleScroll;
    if (spdSel) spdSel.onchange = function () { lsSet("kaoyan28_pdf_scroll_speed", Number(spdSel.value) || 1); };
    // Pause gently when user manually drags/wheels on tablet or desktop
    if (bodyEl) {
      bodyEl.addEventListener("wheel", function () { if (scrolling) stopScroll(); }, { passive: true });
      bodyEl.addEventListener("touchstart", function () { if (scrolling) stopScroll(); }, { passive: true });
    }

    var closeFn = function () { closed = true; stopScroll(); ov.remove(); document.removeEventListener("keydown", onKey); };
    var onKey = function (ev) {
      if (ev.key === "Escape") closeFn();
      else if (ev.code === "Space" && !/INPUT|TEXTAREA|SELECT/i.test((ev.target && ev.target.tagName) || "")) {
        ev.preventDefault();
        toggleScroll();
      }
    };
    document.addEventListener("keydown", onKey);
    ov.addEventListener("click", function (ev) { if (ev.target === ov) closeFn(); });
    var cb = document.getElementById("v216PdfClose");
    if (cb) cb.onclick = closeFn;
    if (window.pdfjsLib && typeof window.pdfjsLib.getDocument === "function") {
      try {
        if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.js";
        }
        window.pdfjsLib.getDocument(src).promise.then(function (pdf) {
          if (closed) return;
          if (metaEl) metaEl.textContent = "共 " + pdf.numPages + " 页";
          var maxW = Math.min(920, (bodyEl.clientWidth || 860) - 24);
          var dpr = Math.min(window.devicePixelRatio || 1, 2);
          var renderPage = function (num) {
            if (closed || num > pdf.numPages) return;
            pdf.getPage(num).then(function (page) {
              if (closed) return;
              var vp0 = page.getViewport({ scale: 1 });
              var scale = maxW / vp0.width;
              var vp = page.getViewport({ scale: scale * dpr });
              var cv = document.createElement("canvas");
              cv.width = Math.floor(vp.width);
              cv.height = Math.floor(vp.height);
              cv.style.cssText = "width:" + Math.floor(vp0.width * scale) + "px;height:" + Math.floor(vp0.height * scale) + "px;background:#fff;border-radius:8px;box-shadow:0 4px 16px rgba(15,23,42,.14);display:block";
              bodyEl.appendChild(cv);
              var ctx = cv.getContext("2d");
              page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
                renderPage(num + 1);
              });
            });
          };
          renderPage(1);
        }).catch(function () {
          if (closed) return;
          if (metaEl) metaEl.textContent = "";
          bodyEl.style.padding = "0";
          bodyEl.innerHTML = '<iframe src="' + esc(src) + '#view=FitH" style="flex:1;width:100%;height:100%;border:0;background:#fff"></iframe>';
        });
      } catch (_) {
        bodyEl.style.padding = "0";
        bodyEl.innerHTML = '<iframe src="' + esc(src) + '#view=FitH" style="flex:1;width:100%;height:100%;border:0;background:#fff"></iframe>';
      }
    } else {
      if (metaEl) metaEl.textContent = "";
      bodyEl.style.padding = "0";
      bodyEl.innerHTML = '<iframe src="' + esc(src) + '#view=FitH" style="flex:1;width:100%;height:100%;border:0;background:#fff"></iframe>';
    }
  }
  window.openInlineVocabPdf = openInlinePdfViewer;

  document.addEventListener("click", function (e) {
    var link = e.target && e.target.closest && e.target.closest('a[href*="vocab-pdf-v7/"]');
    if (!link) return;
    if (link.closest("#v216PdfOverlay")) return;
    e.preventDefault();
    openInlinePdfViewer(link.getAttribute("href"), (link.textContent || "").replace(/[↗\s]+$/g, "").trim());
  });

  function rateWord(word, quality) {
    var curRow = null;
    if (state.vocabBackIdx >= 0 && state.vocabHistory[state.vocabBackIdx]) {
      curRow = state.vocabHistory[state.vocabBackIdx];
    } else {
      var allNow = vocabList();
      curRow = vocabIndex(allNow).get(word) || null;
    }
    if (curRow) {
      if (!Array.isArray(state.vocabHistory)) state.vocabHistory = [];
      if (state.vocabBackIdx >= 0) {
        state.vocabBackIdx = -1;
      } else {
        var last = state.vocabHistory[state.vocabHistory.length - 1];
        if (!last || last[0] !== curRow[0]) {
          state.vocabHistory.push(curRow);
          if (state.vocabHistory.length > 30) state.vocabHistory.shift();
        }
      }
    }
    if (dailyDate) DailyWords.mark(dailyDate, word, quality >= 2);
    recordVocabAnswer(word, quality);
    state.vocabReveal = false;
    state.vocabDictInput = "";
    state.vocabDictMsg = "";
    renderHub();
  }

  var MEANING_MARK_KEY = "kaoyan28_v95_meaning_marks";
  function getMeaningMarks() { return lsGet(MEANING_MARK_KEY, {}); }
  function toggleMeaningMark(word, segIdx) {
    var marks = getMeaningMarks();
    var arr = Array.isArray(marks[word]) ? marks[word].slice() : [];
    var pos = arr.indexOf(segIdx);
    if (pos >= 0) arr.splice(pos, 1);
    else arr.push(segIdx);
    if (arr.length) marks[word] = arr;
    else delete marks[word];
    lsSet(MEANING_MARK_KEY, marks);
    renderHub();
  }

  function normalizePosGroup(seg) {
    var m = String(seg || "").trim().match(/^(vt|vi|adj|adv|ad|prep|conj|pron|num|art|aux|int|n|v|a)\./i);
    if (!m) return "";
    var p = m[1].toLowerCase();
    if (p === "vt" || p === "vi" || p === "v") return "v";
    if (p === "a" || p === "adj") return "adj";
    if (p === "ad" || p === "adv") return "adv";
    return p;
  }

  function formatVocabMeaning(word, meaningStr) {
    var raw = String(meaningStr || "").trim();
    if (!raw) return "";
    var marks = getMeaningMarks();
    var userSet = new Set(Array.isArray(marks[word]) ? marks[word] : []);
    // Split by semicolon and group into vertical lines: start a new line whenever a segment begins with a POS tag
    var parts = raw.split(/[；;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!parts.length) return esc(raw);
    var seenPos = {};
    var lines = [];
    parts.forEach(function (seg, idx) {
      var posGrp = normalizePosGroup(seg);
      var isUser = userSet.has(idx);
      var isAutoKey = false;
      if (idx === 0) {
        isAutoKey = true;
        if (posGrp) seenPos[posGrp] = true;
      } else if (posGrp && !seenPos[posGrp]) {
        isAutoKey = true;
        seenPos[posGrp] = true;
      }
      var segHtml = esc(seg).replace(/\b(vt|vi|adj|adv|ad|prep|conj|pron|num|art|aux|int|n|v|a)\./gi,
        '<span class="v95-pos-tag">$1.</span>');
      var cls = "v95-sense-chip" + (isUser ? " is-user-mark" : (isAutoKey ? " is-key-sense" : ""));
      var star = isUser ? "★ " : "";
      var chipHtml = '<span class="' + cls + '" data-v95-mmark="' + esc(word) + '::' + idx + '" title="点击标记/取消重点释义">' + star + segHtml + '</span>';
      if (idx === 0 || posGrp) {
        lines.push([chipHtml]);
      } else {
        lines[lines.length - 1].push(chipHtml);
      }
    });
    return '<div class="v95-sense-list">' + lines.map(function (row) {
      return '<div class="v95-sense-row">' + row.join('<span class="v95-sense-sep">；</span>') + '</div>';
    }).join("") + '</div>';
  }

  function renderVocab() {
    var all = vocabList();
    var srs = getVocabSrs();
    var cfg = getVocabCfg();
    var q;
    if (dailyDate) {
      const deck = DailyWords.deck(dailyDate);
      const rows = vocabIndex(all);
      all = deck.all.map(w => rows.get(w));
      q = {due: [], fresh: deck.remaining.map(w => rows.get(w)), totalLearned: deck.completed};
    } else {
      q = buildVocabQueue(all, srs, cfg);
    }
    var masteredCnt = all.filter(function (word) { return srs[word[0]] && srs[word[0]].mastered; }).length;
    var queue = q.due.concat(q.fresh);

    var html = '<div class="v95-card">';
    const date = appState.selectedDate;
    if (DailyWords.calendar(date)) {
      const first = DailyWords.calendar(date).start + 1;
      html += '<div class="v95-tabs"><button class="v95-tab '+(dailyDate?'active':'')+'" data-v95="scope:daily">当天任务 · 单元 '+first+'–'+(first+3)+'</button><button class="v95-tab '+(!dailyDate?'active':'')+'" data-v95="scope:all">全局 · 所有单词</button></div>';
    }
    if (dailyDate) {
      html += '<p style="margin:8px 0 14px;display:flex;flex-wrap:wrap;gap:8px"><a class="v95-btn" target="_blank" rel="noopener" href="' + DailyWords.pdfUrl(dailyDate) + '">打开当天四单元 PDF ↗</a><button type="button" class="v95-btn ok" data-v95="print-vocab-marked">🖨️ 导出带重点标记 PDF</button></p>';
    } else {
      html += '<div style="margin:8px 0 14px"><a class="v95-btn" href="./vocab-pdf-v7/all.pdf" target="_blank" rel="noopener">打开全库 PDF · 6026 词 ↗</a> <button type="button" class="v95-btn ok" data-v95="print-vocab-marked">🖨️ 导出当前筛选带重点标记 PDF</button>';
      html += '<details><summary style="cursor:pointer;padding:8px 0">按分类、单元打开 PDF</summary>';
      const groups = new Map();
      for (const unit of window.vocabBookUnits) {
        if (!groups.has(unit.category)) groups.set(unit.category, []);
        groups.get(unit.category).push(unit);
      }
      for (const [category, units] of groups) {
        html += '<details style="margin:6px 12px"><summary style="cursor:pointer">' + esc(units[0].label) + ' · ' + units.length + ' 单元</summary>';
        html += '<a class="v95-btn" target="_blank" rel="noopener" href="./vocab-pdf-v7/' + esc(category) + '.pdf">整类 PDF ↗</a> ';
        for (const u of units) html += '<a class="v95-btn" target="_blank" rel="noopener" href="./vocab-pdf-v7/unit-' + u.number + '.pdf">单元 ' + u.number + '</a> ';
        html += '</details>';
      }
      html += '</details></div>';
    }
    html += '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">';
    html += '<div><div style="font-size:15px;font-weight:700">📚 考研英语 6026 核心词库 & 听写朗读</div>';
    html += '<div style="font-size:12px;color:#64748b">总词量 <b>' + all.length + '</b> · 已学 <b>' + q.totalLearned + '</b> · 已斩 <b>' + masteredCnt + '</b> · 今日待复习 <b style="color:#d97706">' + q.due.length + '</b> · 今日新词 <b style="color:#4f46e5">' + q.fresh.length + '</b></div></div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px">';
    html += '<button class="v95-btn ' + (state.vocabMode === "study" ? "pri" : "") + '" data-v95="vmode:study">闪卡背词</button>';
    html += '<button class="v95-btn ' + (state.vocabMode === "dictation" ? "pri" : "") + '" data-v95="vmode:dictation">🎧 听写/跟读模式</button>';
    html += '<button class="v95-btn ' + (state.vocabMode === "browse" ? "pri" : "") + '" data-v95="vmode:browse">词库检索</button>';
    html += '</div></div>';

    // Filters & voice controls
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:12px">';
    if (!dailyDate) {
    html += '<select class="v95-inp" id="v95VocabTier"><option value="all">全部分类</option>';
    window.vocabGroups.forEach(function (group) {
      html += '<option value="' + group.rank + '"' + (String(group.rank) === state.vocabTier ? " selected" : "") + '>' + esc(group.label) + '</option>';
    });
    html += '</select>';
    html += '<label style="font-size:12px;color:#475569">每日新词:<input id="v95DailyNew" type="number" min="5" max="200" value="' + (cfg.dailyNew || 30) + '" class="v95-inp" style="width:66px;margin-left:4px"></label>';
    }
    html += '<select class="v95-inp" id="v95VoiceLang"><option value="en-US"' + (state.vocabLang === "en-US" ? " selected" : "") + '>美音 US</option><option value="en-GB"' + (state.vocabLang === "en-GB" ? " selected" : "") + '>英音 UK</option></select>';
    html += '<select class="v95-inp" id="v95VoiceRate"><option value="0.75"' + (state.vocabRate === 0.75 ? " selected" : "") + '>0.75x 慢速跟读</option><option value="0.95"' + (state.vocabRate === 0.95 ? " selected" : "") + '>0.95x 标准</option><option value="1.15"' + (state.vocabRate === 1.15 ? " selected" : "") + '>1.15x 提速</option></select>';
    html += '</div>';

    if (state.vocabMode === "browse") {
      html += '<input class="v95-inp" id="v95VocabSearch" type="search" aria-label="搜索英文或中文释义" placeholder="搜索英文或中文释义" value="' + esc(state.vocabQ) + '">';
      var kw = state.vocabQ.trim().toLowerCase();
      var list = all.filter(function (it) {
        if (state.vocabTier !== "all" && String(it[4]) !== String(state.vocabTier)) return false;
        if (!kw) return true;
        return it[0].toLowerCase().indexOf(kw) >= 0 || it[2].toLowerCase().indexOf(kw) >= 0;
      });
      html += '<div style="font-size:12px;color:#64748b;margin-bottom:6px">匹配 ' + list.length + ' 词（显示前 80 条）</div>';
      html += '<div style="max-height:420px;overflow:auto;border:1px solid #e2e8f0;border-radius:10px">';
      list.slice(0, 80).forEach(function (it) {
        var r = srs[it[0]];
        var stBadge = r ? (r.mastered ? '<span class="v95-pill" style="background:#dcfce7;color:#166534">已斩</span>' : '<span class="v95-pill">复习×' + r.reviews + '</span>') : '';
        html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid #f1f5f9;font-size:13px">';
        html += '<div><b>' + esc(it[0]) + '</b> <span style="color:#64748b;font-size:12px">' + esc(it[1]) + '</span> <span class="v95-pill" style="background:#f1f5f9;color:#475569">' + esc(it[3]) + '</span> ' + stBadge + '<div style="font-size:12.5px;color:#334155;margin-top:4px;line-height:1.7">' + formatVocabMeaning(it[0], it[2]) + '</div></div>';
        html += '<button class="v95-btn" data-v95-speak="' + esc(it[0]) + '">🔊</button></div>';
      });
      html += '</div>';
    } else if (queue.length === 0 && !(state.vocabBackIdx >= 0 && state.vocabHistory && state.vocabHistory[state.vocabBackIdx])) {
      html += '<div style="text-align:center;padding:30px;color:#0d9488;font-weight:700">🎉 今日该分组的复习词与新词已全部完成！';
      if (state.vocabHistory && state.vocabHistory.length) {
        html += '<div style="margin-top:12px"><button class="v95-btn" data-v95="vprev">← 回看上一个单词</button></div>';
      }
      html += '</div>';
    } else {
      var isBack = (state.vocabBackIdx >= 0 && state.vocabHistory && state.vocabHistory[state.vocabBackIdx]);
      var cur = isBack ? state.vocabHistory[state.vocabBackIdx] : queue[state.vocabIdx % queue.length];
      var isDict = state.vocabMode === "dictation";
      var canPrev = Boolean(state.vocabHistory && state.vocabHistory.length && (!isBack || state.vocabBackIdx > 0));
      html += '<div style="border:1px solid #e0e7ff;background:#f8fafc;border-radius:14px;padding:20px;text-align:center">';
      html += '<div style="margin-bottom:8px"><span class="v95-pill">' + esc(cur[3]) + '</span> ';
      if (isBack) {
        html += '<span class="v95-pill" style="background:#fef3c7;color:#92400e">正在回看第 ' + (state.vocabBackIdx + 1) + '/' + state.vocabHistory.length + ' 个历史词</span>';
      } else {
        html += '<span style="font-size:12px;color:#64748b;margin-left:6px">今日队列剩余 ' + queue.length + ' 词</span>';
      }
      html += '</div>';
      if (isDict && !state.vocabReveal && !isBack) {
        html += '<div style="font-size:20px;font-weight:700;color:#4f46e5;margin:10px 0">🎧 点击朗读听写拼写</div>';
        html += '<div style="font-size:14px;color:#334155;margin-bottom:10px;line-height:1.8">提示释义：' + formatVocabMeaning(cur[0], cur[2]) + '</div>';
        html += '<div style="display:flex;justify-content:center;gap:8px;margin-bottom:10px">';
        html += '<button class="v95-btn pri" data-v95-speak="' + esc(cur[0]) + '">🔊 朗读单词</button>';
        html += '<button class="v95-btn" data-v95-shadow="' + esc(cur[0]) + '">🔁 慢速跟读×2</button></div>';
        html += '<div style="display:flex;justify-content:center;gap:6px;max-width:340px;margin:0 auto">';
        html += '<input id="v95DictInp" class="v95-inp" style="flex:1" placeholder="输入听到的英文拼写..." value="' + esc(state.vocabDictInput) + '">';
        html += '<button class="v95-btn ok" data-v95="dict-check:' + esc(cur[0]) + '">校验</button></div>';
        if (state.vocabDictMsg) html += '<div style="margin-top:8px;font-size:13px;font-weight:700">' + state.vocabDictMsg + '</div>';
      } else {
        html += '<div style="font-size:30px;font-weight:800;color:#0f172a;letter-spacing:.3px">' + esc(cur[0]) + '</div>';
        html += '<div style="font-size:14px;color:#64748b;margin:4px 0 10px">' + esc(cur[1]) + ' <button class="v95-btn" data-v95-speak="' + esc(cur[0]) + '">🔊 朗读</button> <button class="v95-btn" data-v95-shadow="' + esc(cur[0]) + '">🔁 跟读×2</button></div>';
        if (state.vocabReveal || isDict || isBack) {
          html += '<div style="font-size:15px;color:#1e293b;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 16px;margin:10px auto;max-width:560px;text-align:left;line-height:1.8">' + formatVocabMeaning(cur[0], cur[2]) + '<div style="font-size:11px;color:#94a3b8;margin-top:8px;padding-top:6px;border-top:1px dashed #e2e8f0;text-align:center">💡 每个词性第一核心义已自动高亮；点击任意释义可手动标星重点</div></div>';
        } else {
          html += '<button class="v95-btn pri" data-v95="vreveal">显示中文释义</button>';
        }
      }
      html += '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:14px">';
      html += '<button class="v95-btn" data-v95="vprev"' + (canPrev ? '' : ' disabled style="opacity:.45;cursor:not-allowed"') + '>← 上一个</button>';
      if (isBack) {
        html += '<button class="v95-btn pri" data-v95="vreturn">回到当前 →</button>';
      }
      html += '<button class="v95-btn err" data-v95="vrate:0:' + esc(cur[0]) + '">不认识(明重来)</button>';
      html += '<button class="v95-btn warn" data-v95="vrate:1:' + esc(cur[0]) + '">模糊(1天后)</button>';
      html += '<button class="v95-btn ok" data-v95="vrate:2:' + esc(cur[0]) + '">认识(SRS推进)</button>';
      html += '<button class="v95-btn" data-v95="vrate:3:' + esc(cur[0]) + '">✓ 已斩词</button>';
      html += '</div></div>';
    }
    html += '</div>';
    return html;
  }

  // ================= 2. Formula Library + 1-Click Flashcard =================
  function getFlashcards() { return lsGet(K.FLASH, []); }

  function addFormulaToFlashcard(fid) {
    var f = kb().formulas.find(function (x) { return x.id === fid; });
    if (!f) return;
    var list = getFlashcards();
    if (list.some(function (x) { return x.id === fid; })) { toast("已在闪卡库中"); return; }
    list.unshift({ id: f.id, subject: f.subject, chapter: f.chapter, title: f.title, formula: f.formula, tip: f.tip, next: todayIso(), step: 0 });
    lsSet(K.FLASH, list);
    toast("已加入公式闪卡库");
    renderHub();
  }

  function renderFormulas() {
    var forms = kb().formulas;
    var flashes = getFlashcards();
    var flashIds = {};
    flashes.forEach(function (x) { flashIds[x.id] = 1; });

    var html = '<div class="v95-card">';
    html += '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">';
    html += '<div><div style="font-size:15px;font-weight:700">📐 844 信号与系统 & 数学二公式结论库</div>';
    html += '<div style="font-size:12px;color:#64748b">整合《27信号与系统公式总结》《27补充内容公式总结》及数二高频结论，共 <b>' + forms.length + '</b> 组核心卡 · 闪卡库 <b>' + flashes.length + '</b> 张</div></div>';
    html += '<div style="display:flex;gap:6px">';
    html += '<button class="v95-btn ' + (state.fView === "list" ? "pri" : "") + '" data-v95="fview:list">公式检索</button>';
    html += '<button class="v95-btn ' + (state.fView === "flashcards" ? "pri" : "") + '" data-v95="fview:flashcards">⚡ 闪卡自测(' + flashes.length + ')</button>';
    html += '<button class="v95-btn ok" data-v95="print-formulas">🖨️ 导出公式PDF</button>';
    html += '</div></div>';

    if (state.fView === "flashcards") {
      if (!flashes.length) {
        html += '<div style="padding:24px;text-align:center;color:#64748b">还没有加入公式闪卡，先去「公式检索」点击任意公式的「+ 加入闪卡」吧。</div>';
      } else {
        var fc = flashes[state.flashIdx % flashes.length];
        html += '<div style="border:1px solid #cbd5e1;border-radius:14px;padding:18px;background:#f8fafc">';
        html += '<div style="display:flex;justify-content:space-between;margin-bottom:8px"><span class="v95-pill">' + esc(SUB_NAME[fc.subject] || fc.subject) + ' · ' + esc(fc.chapter) + '</span><span style="font-size:12px;color:#64748b">' + ((state.flashIdx % flashes.length) + 1) + ' / ' + flashes.length + '</span></div>';
        html += '<div style="font-size:18px;font-weight:700;margin-bottom:12px">' + esc(fc.title) + '</div>';
        if (state.flashReveal) {
          html += '<div class="v95-formula">' + (typeof window.formatMathHtml === "function" ? window.formatMathHtml(fc.formula) : esc(fc.formula)) + '</div>';
          if (fc.tip) html += '<div style="font-size:12px;color:#0f766e;margin-top:8px">💡 ' + esc(fc.tip) + '</div>';
        } else {
          html += '<button class="v95-btn pri" data-v95="freveal">翻看公式与易错点</button>';
        }
        html += '<div style="display:flex;gap:8px;margin-top:12px">';
        html += '<button class="v95-btn" data-v95="fnext">下一张 →</button>';
        html += '<button class="v95-btn err" data-v95="fdel:' + esc(fc.id) + '">移出闪卡</button>';
        html += '</div></div>';
      }
      html += '</div>';
      return html;
    }

    var chapters = [];
    forms.forEach(function (f) {
      if (state.fSub !== "all" && f.subject !== state.fSub) return;
      if (chapters.indexOf(f.chapter) < 0) chapters.push(f.chapter);
    });
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">';
    html += '<select class="v95-inp" id="v95FSub"><option value="all"' + (state.fSub === "all" ? " selected" : "") + '>全部科目</option><option value="signal"' + (state.fSub === "signal" ? " selected" : "") + '>844 信号与系统</option><option value="math"' + (state.fSub === "math" ? " selected" : "") + '>数学二</option></select>';
    html += '<select class="v95-inp" id="v95FCh"><option value="all">全部章节</option>' + chapters.map(function (c) { return '<option value="' + esc(c) + '"' + (state.fCh === c ? " selected" : "") + '>' + esc(c) + '</option>'; }).join("") + '</select>';
    html += '<button type="button" class="v95-btn ' + (state.fSOpen ? 'pri' : '') + '" data-v95="toggle-fs">' + (state.fSOpen ? '🔍 收起搜索' : '🔍 搜索公式') + '</button>';
    html += '<button type="button" class="v95-btn" data-v95="toggle-fall">' + (state.fAllOpen ? '📁 全部收起' : '📂 全部展开') + '</button>';
    if (state.fSOpen) {
      html += '<div style="width:100%;display:flex;gap:6px;margin-top:4px"><input id="v95FQ" type="search" autocomplete="off" class="v95-inp" style="flex:1" placeholder="搜公式、定理、关键词（如 梅森 / 卷积 / 泰勒 / 抽样）..." value="' + esc(state.fQ) + '"><button type="button" class="v95-btn" data-v95="clr-fq">清空</button></div>';
    }
    html += '</div>';

    var kw = state.fQ.trim().toLowerCase();
    var filtered = forms.filter(function (f) {
      if (state.fSub !== "all" && f.subject !== state.fSub) return false;
      if (state.fCh !== "all" && f.chapter !== state.fCh) return false;
      if (!kw) return true;
      return (f.title + " " + f.chapter + " " + f.formula + " " + f.tip + " " + (f.tags || []).join(" ")).toLowerCase().indexOf(kw) >= 0;
    });

    html += '<div class="v95-grid2">';
    filtered.forEach(function (f) {
      var inF = !!flashIds[f.id];
      html += '<details class="v95-f-det" style="border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;background:#fff"' + (state.fAllOpen ? ' open' : '') + '>';
      html += '<summary style="display:flex;justify-content:space-between;align-items:center;gap:6px;cursor:pointer;list-style:none">';
      html += '<div style="min-width:0"><span class="v95-pill" style="background:' + (f.subject === "signal" ? "#ccfbf1;color:#0f766e" : "#dbeafe;color:#1d4ed8") + '">' + esc(f.chapter) + '</span><div style="font-weight:700;font-size:13.5px;margin-top:4px">' + esc(f.title) + '</div></div>';
      html += '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0"><button type="button" class="v95-btn ' + (inF ? "ok" : "pri") + '" style="padding:4px 8px;font-size:11px" data-v95="add-flash:' + esc(f.id) + '">' + (inF ? "✓ 闪卡" : "+ 闪卡") + '</button><span style="font-size:11px;color:#94a3b8">▾</span></div></summary>';
      html += '<div style="margin-top:8px"><div class="v95-formula">' + (typeof window.formatMathHtml === "function" ? window.formatMathHtml(f.formula) : esc(f.formula)) + '</div>';
      if (f.tip) html += '<div style="font-size:12px;color:#475569;margin-top:6px">💡 ' + esc(f.tip) + '</div>';
      html += '</div></details>';
    });
    html += '</div></div>';
    return html;
  }

  // ================= 3. Knowledge Tree =================
  var MASTERY_META = [
    { label: "未学", clr: "#94a3b8" },
    { label: "薄弱", clr: "#ef4444" },
    { label: "掌握中", clr: "#f59e0b" },
    { label: "已掌握", clr: "#10b981" }
  ];
  function getTreeMastery() { return lsGet(K.TREE, {}); }

  function findRelatedMistakes(kwStr) {
    var kws = (kwStr || "").split(/\s+/).filter(Boolean);
    var res = [];
    try {
      var rev = (window.appState && appState.reviews) || {};
      Object.keys(rev).forEach(function (dt) {
        var dayObj = rev[dt] || {};
        Object.keys(dayObj).forEach(function (sub) {
          var txt = JSON.stringify(dayObj[sub] || "");
          if (kws.some(function (k) { return txt.indexOf(k) >= 0; })) {
            res.push({ date: dt, sub: sub, text: (dayObj[sub].wrong || dayObj[sub].points || "").slice(0, 80) });
          }
        });
      });
    } catch (e) {}
    return res.slice(0, 6);
  }

  function renderTree() {
    var tree = kb().tree || {};
    var mMap = getTreeMastery();
    var chs = tree[state.treeSub] || [];
    var selNode = null;

    var html = '<div class="v95-card">';
    html += '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px">';
    html += '<div><div style="font-size:15px;font-weight:700">🌳 四科交互式知识框架树</div><div style="font-size:12px;color:#64748b">点击圆点切换掌握度（未学→薄弱→掌握中→已掌握）；点击知识点查看关联公式与复盘错题</div></div>';
    html += '<div style="display:flex;gap:6px">';
    ["signal", "math", "english", "politics"].forEach(function (s) {
      html += '<button class="v95-btn ' + (state.treeSub === s ? "pri" : "") + '" data-v95="tsub:' + s + '">' + SUB_NAME[s] + '</button>';
    });
    html += '<button class="v95-btn" data-v95="toggle-trall">' + (state.treeAllOpen ? "📁 全部收起" : "📂 全部展开") + '</button>';
    html += '</div></div>';

    html += '<div class="v95-grid2"><div>';
    chs.forEach(function (ch) {
      html += '<details class="v95-tr-det" style="margin-bottom:8px;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;background:#fff"' + (state.treeAllOpen ? ' open' : '') + '><summary style="font-size:13px;font-weight:700;color:#334155;display:flex;justify-content:space-between;align-items:center;cursor:pointer;list-style:none"><span>' + esc(ch.ch) + '</span><span style="display:flex;align-items:center;gap:6px"><span class="v95-pill">' + esc(ch.weight) + '</span><span style="font-size:11px;color:#94a3b8">▾</span></span></summary><div style="margin-top:8px">';
      ch.nodes.forEach(function (nd) {
        var lv = mMap[nd.id] || 0;
        var mm = MASTERY_META[lv];
        if (state.treeSel === nd.id) selNode = nd;
        html += '<div class="v95-node ' + (state.treeSel === nd.id ? "sel" : "") + '" data-v95="tsel:' + esc(nd.id) + '">';
        html += '<div style="display:flex;align-items:center;gap:8px"><span class="v95-dot" style="background:' + mm.clr + '"></span><span style="font-size:13px;font-weight:600">' + esc(nd.name) + '</span></div>';
        html += '<button class="v95-btn" style="padding:2px 8px;font-size:11px;color:' + mm.clr + '" data-v95="tcycle:' + esc(nd.id) + '">' + mm.label + '</button></div>';
      });
      html += '</div></details>';
    });
    html += '</div>';

    // Detail drawer
    html += '<div style="border:1px solid #e2e8f0;border-radius:12px;padding:14px;background:#f8fafc">';
    if (!selNode && chs[0] && chs[0].nodes[0]) selNode = chs[0].nodes[0];
    if (selNode) {
      var lv = mMap[selNode.id] || 0;
      html += '<div style="font-size:15px;font-weight:700;margin-bottom:6px">' + esc(selNode.name) + ' <span class="v95-pill" style="background:' + MASTERY_META[lv].clr + '22;color:' + MASTERY_META[lv].clr + '">' + MASTERY_META[lv].label + '</span></div>';
      var relF = (selNode.fids || []).map(function (id) { return kb().formulas.find(function (x) { return x.id === id; }); }).filter(Boolean);
      html += '<div style="font-size:12px;font-weight:700;color:#475569;margin:10px 0 6px">📐 关联核心公式 (' + relF.length + ')</div>';
      if (!relF.length) html += '<div style="font-size:12px;color:#64748b">该节点偏向方法论/词汇记忆，可到词库或作文政治板块练习。</div>';
      relF.forEach(function (f) {
        html += '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:8px">';
        html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px"><b style="font-size:13px">' + esc(f.title) + '</b><button class="v95-btn pri" style="padding:2px 8px" data-v95="add-flash:' + esc(f.id) + '">+闪卡</button></div>';
        html += '<div class="v95-formula">' + esc(f.formula) + '</div></div>';
      });
      var relM = findRelatedMistakes(selNode.kw);
      html += '<div style="font-size:12px;font-weight:700;color:#475569;margin:10px 0 6px">🧩 关联复盘/错题记录 (' + relM.length + ')</div>';
      if (!relM.length) html += '<div style="font-size:12px;color:#64748b">暂未匹配到含关键词「' + esc(selNode.kw) + '」的复盘错题，复盘时写上关键词即可自动关联。</div>';
      relM.forEach(function (m) {
        html += '<div style="font-size:12px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:6px 8px;margin-bottom:4px"><b>' + esc(m.date) + '</b> · ' + esc(m.text || "已记录复盘") + '</div>';
      });
    }
    html += '</div></div></div>';
    return html;
  }

  // ================= 4. SWU 844 Exclusive Dossier =================
  function renderSwu() {
    var d = kb().swu844;
    var hist = lsGet(K.SWU_HIST, [
      { year: "2027(改革首年)", code: "085401", scoreLine: "待官网公布", ratio: "待公布", retestPct: "待学院细则", note: "专硕由原891调整为844信号与系统" },
      { year: "2028(目标年份)", code: "085401", scoreLine: "自定目标 ≥340", ratio: "—", retestPct: "按学院细则", note: "初试2027-12-18，复试电路分析" }
    ]);

    var html = '<div class="v95-card">';
    html += '<div style="font-size:16px;font-weight:800;margin-bottom:4px">🎓 ' + esc(d.school) + ' · 844 专属备考档案</div>';
    html += '<div style="font-size:12.5px;color:#475569;margin-bottom:10px"><b>目标专业：</b>' + esc(d.major) + '<br><b>初试科目：</b>' + esc(d.subject) + '<br><b>官方教材：</b>' + esc(d.textbook) + '</div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">';
    (d.officialLinks || []).forEach(function (lk) {
      html += '<a href="' + esc(lk.url) + '" target="_blank" rel="noopener" class="v95-btn pri" style="text-decoration:none">🔗 ' + esc(lk.name) + '</a>';
    });
    html += '</div>';

    html += '<div style="font-size:13.5px;font-weight:700;margin:10px 0 6px">📋 2027 官方大纲 8 章重点分布</div>';
    html += '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12.5px">';
    html += '<tr style="background:#f1f5f9"><th style="padding:7px;border:1px solid #e2e8f0;text-align:left">章节</th><th style="padding:7px;border:1px solid #e2e8f0;text-align:left">官方参阅考查重点</th><th style="padding:7px;border:1px solid #e2e8f0">权重</th></tr>';
    (d.syllabus || []).forEach(function (s) {
      html += '<tr><td style="padding:7px;border:1px solid #e2e8f0;font-weight:600">' + esc(s.ch) + '</td><td style="padding:7px;border:1px solid #e2e8f0">' + esc(s.focus) + '</td><td style="padding:7px;border:1px solid #e2e8f0;text-align:center"><span class="v95-pill">' + esc(s.level) + '</span></td></tr>';
    });
    html += '</table></div>';

    html += '<div style="font-size:12px;color:#0f766e;background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;padding:10px;margin:12px 0">💡 ' + esc(d.retestNote) + '</div>';

    html += '<div style="font-size:13.5px;font-weight:700;margin:10px 0 6px">📊 历年分数线 / 报录比 / 复试比例追踪表（可自行补充最新官网数据）</div>';
    html += '<div style="overflow-x:auto;margin-bottom:8px"><table style="width:100%;border-collapse:collapse;font-size:12.5px">';
    html += '<tr style="background:#f1f5f9"><th style="padding:6px;border:1px solid #e2e8f0">年份</th><th style="padding:6px;border:1px solid #e2e8f0">专业代码</th><th style="padding:6px;border:1px solid #e2e8f0">复试线</th><th style="padding:6px;border:1px solid #e2e8f0">报录比</th><th style="padding:6px;border:1px solid #e2e8f0">复试比例</th><th style="padding:6px;border:1px solid #e2e8f0">备注</th></tr>';
    hist.forEach(function (h) {
      html += '<tr><td style="padding:6px;border:1px solid #e2e8f0">' + esc(h.year) + '</td><td style="padding:6px;border:1px solid #e2e8f0">' + esc(h.code) + '</td><td style="padding:6px;border:1px solid #e2e8f0">' + esc(h.scoreLine) + '</td><td style="padding:6px;border:1px solid #e2e8f0">' + esc(h.ratio) + '</td><td style="padding:6px;border:1px solid #e2e8f0">' + esc(h.retestPct) + '</td><td style="padding:6px;border:1px solid #e2e8f0">' + esc(h.note) + '</td></tr>';
    });
    html += '</table></div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px">';
    html += '<input id="v95SwuY" class="v95-inp" style="width:90px" placeholder="年份(如2026)">';
    html += '<input id="v95SwuS" class="v95-inp" style="width:90px" placeholder="复试线">';
    html += '<input id="v95SwuR" class="v95-inp" style="width:90px" placeholder="报录比">';
    html += '<input id="v95SwuP" class="v95-inp" style="width:100px" placeholder="复试比例">';
    html += '<input id="v95SwuN" class="v95-inp" style="flex:1;min-width:120px" placeholder="备注">';
    html += '<button class="v95-btn pri" data-v95="swu-add">+ 记录一条</button></div>';
    html += '</div>';
    return html;
  }

  // ================= 5. English Writing & Politics Templates =================
  function renderWritingPolitics() {
    var wp = kb().writingPolitics || { english: [], politics: [] };
    var list = wp[state.wpSub] || [];
    var kw = state.wpQ.trim().toLowerCase();
    var filtered = list.filter(function (x) {
      if (!kw) return true;
      return (x.type + " " + x.title + " " + x.content).toLowerCase().indexOf(kw) >= 0;
    });

    var html = '<div class="v95-card">';
    html += '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">';
    html += '<div><div style="font-size:15px;font-weight:700">✍️ 英语大小作文 & 政治分析题模板库</div><div style="font-size:12px;color:#64748b">支持关键词搜索、一键遮盖背诵自测与英语范句语音跟读</div></div>';
    html += '<div style="display:flex;gap:6px">';
    html += '<button class="v95-btn ' + (state.wpSub === "english" ? "pri" : "") + '" data-v95="wpsub:english">英语作文模板</button>';
    html += '<button class="v95-btn ' + (state.wpSub === "politics" ? "pri" : "") + '" data-v95="wpsub:politics">政治大题模板</button>';
    html += '<button class="v95-btn ' + (state.wpMask ? "warn" : "") + '" data-v95="wpmask">' + (state.wpMask ? "👁️ 退出遮盖" : "🙈 遮盖关键词自测") + '</button>';
    html += '<button class="v95-btn" data-v95="toggle-wpall">' + (state.wpAllOpen ? "📁 全部收起" : "📂 全部展开") + '</button>';
    html += '</div></div>';

    filtered.forEach(function (it) {
      var body = esc(it.content);
      if (state.wpMask && it.keywords) {
        it.keywords.forEach(function (k) {
          var ek = esc(k);
          body = body.split(ek).join('<span class="v95-blank" data-v95-blank="1">' + ek + '</span>');
        });
      }
      html += '<details class="v95-wp-det" style="border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;margin-bottom:8px;background:#f8fafc"' + (state.wpAllOpen ? ' open' : '') + '>';
      html += '<summary style="display:flex;justify-content:space-between;align-items:center;gap:6px;cursor:pointer;list-style:none"><div><span class="v95-pill">' + esc(it.type) + '</span> <b style="font-size:13.5px;margin-left:4px">' + esc(it.title) + '</b></div>';
      html += '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0">';
      if (state.wpSub === "english") {
        html += '<button type="button" class="v95-btn" style="padding:3px 8px;font-size:11px" data-v95-speak="' + esc(it.content.replace(/\[[^\]]+\]/g, "something")) + '">🔊 朗读</button>';
      }
      html += '<span style="font-size:11px;color:#94a3b8">▾</span></div></summary>';
      html += '<div class="v95-wp-body" style="margin-top:8px;white-space:pre-wrap;font-size:13.5px;line-height:1.75;color:#1e293b">' + body + '</div></details>';
    });
    html += '</div>';
    return html;
  }

  // ================= 7. Daily 10-Question Auto Quiz =================
  function generateDailyQuiz(force) {
    var today = todayIso();
    var saved = lsGet(K.QUIZ, null);
    if (!force && saved && saved.date === today && saved.items && saved.items.length === 10) return saved;

    var items = [];
    var mMap = getTreeMastery();
    var forms = kb().formulas || [];
    // 1) Up to 4 formula recall questions from weak/unlearned nodes first
    var weakFids = [];
    Object.keys(kb().tree || {}).forEach(function (sub) {
      (kb().tree[sub] || []).forEach(function (ch) {
        ch.nodes.forEach(function (nd) {
          if ((mMap[nd.id] || 0) <= 1) (nd.fids || []).forEach(function (fid) { weakFids.push({ fid: fid, nid: nd.id }); });
        });
      });
    });
    weakFids.sort(function () { return Math.random() - 0.5; });
    var usedF = {};
    weakFids.forEach(function (w) {
      if (items.length >= 4 || usedF[w.fid]) return;
      var f = forms.find(function (x) { return x.id === w.fid; });
      if (!f) return;
      usedF[w.fid] = 1;
      items.push({ kind: "formula", id: f.id, nodeId: w.nid, tag: (SUB_NAME[f.subject] || f.subject) + "·公式默写", q: "请默写/回忆：" + f.title, a: f.formula + (f.tip ? "\n💡 " + f.tip : ""), status: null });
    });
    // Fill up to 4 formulas if needed
    forms.slice().sort(function () { return Math.random() - 0.5; }).forEach(function (f) {
      if (items.length >= 4 || usedF[f.id]) return;
      usedF[f.id] = 1;
      items.push({ kind: "formula", id: f.id, nodeId: null, tag: (SUB_NAME[f.subject] || f.subject) + "·公式默写", q: "请默写/回忆：" + f.title, a: f.formula + (f.tip ? "\n💡 " + f.tip : ""), status: null });
    });

    // 2) Up to 6 vocab questions prioritizing wrong/due words
    var srs = getVocabSrs();
    var allV = vocabList();
    var dueV = allV.filter(function (v) { var r = srs[v[0]]; return r && !r.mastered && (r.wrong > 0 || r.next <= today); });
    var poolV = dueV.concat(allV.filter(function (v) { return v[4] >= 4; }).sort(function () { return Math.random() - 0.5; }).slice(0, 30));
    var usedV = {};
    poolV.forEach(function (v) {
      if (items.length >= 10 || usedV[v[0]]) return;
      usedV[v[0]] = 1;
      items.push({ kind: "vocab", id: v[0], tag: "英语·" + v[3], q: v[0] + " 的中文释义是？", a: v[2], word: v[0], status: null });
    });

    var quiz = { date: today, items: items.slice(0, 10) };
    lsSet(K.QUIZ, quiz);
    state.quizIdx = 0;
    state.quizReveal = false;
    return quiz;
  }

  function answerQuiz(ok) {
    var quiz = generateDailyQuiz(false);
    var it = quiz.items[state.quizIdx];
    if (!it) return;
    it.status = ok ? "right" : "wrong";
    lsSet(K.QUIZ, quiz);
    if (it.kind === "vocab") rateWord(it.id, ok ? 2 : 0);
    if (it.kind === "formula" && it.nodeId) {
      var mMap = getTreeMastery();
      var cur = mMap[it.nodeId] || 0;
      mMap[it.nodeId] = ok ? Math.min(3, cur + 1) : 1;
      lsSet(K.TREE, mMap);
    }
    state.quizReveal = false;
    if (state.quizIdx < quiz.items.length - 1) state.quizIdx++;
    renderHub();
  }

  function renderQuiz() {
    var quiz = generateDailyQuiz(false);
    var done = quiz.items.filter(function (x) { return x.status; }).length;
    var right = quiz.items.filter(function (x) { return x.status === "right"; }).length;
    var cur = quiz.items[state.quizIdx] || quiz.items[0];

    var html = '<div class="v95-card">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">';
    html += '<div><div style="font-size:15px;font-weight:700">🎯 每日薄弱点 10 题小测（' + esc(quiz.date) + '）</div><div style="font-size:12px;color:#64748b">根据知识树薄弱点与错词自动抽题；答完自动更新掌握度与记忆曲线</div></div>';
    html += '<button class="v95-btn" data-v95="quiz-regen">🔄 重新抽10题</button></div>';
    html += '<div style="display:flex;gap:6px;margin-bottom:12px">';
    quiz.items.forEach(function (x, i) {
      var bg = x.status === "right" ? "#10b981;color:#fff" : (x.status === "wrong" ? "#ef4444;color:#fff" : (i === state.quizIdx ? "#4f46e5;color:#fff" : "#e2e8f0;color:#334155"));
      html += '<button data-v95="qjump:' + i + '" style="width:28px;height:28px;border-radius:8px;border:none;font-size:12px;font-weight:700;cursor:pointer;background:' + bg + '">' + (i + 1) + '</button>';
    });
    html += '</div>';

    if (cur) {
      html += '<div style="border:1px solid #cbd5e1;border-radius:14px;padding:18px;background:#f8fafc">';
      html += '<div style="margin-bottom:8px"><span class="v95-pill">' + esc(cur.tag) + '</span> <span style="font-size:12px;color:#64748b;margin-left:6px">第 ' + (state.quizIdx + 1) + ' / ' + quiz.items.length + ' 题 · 已答 ' + done + '（对 ' + right + '）</span></div>';
      html += '<div style="font-size:17px;font-weight:700;margin-bottom:12px">' + esc(cur.q) + (cur.word ? ' <button class="v95-btn" data-v95-speak="' + esc(cur.word) + '">🔊</button>' : '') + '</div>';
      if (state.quizReveal || cur.status) {
        html += '<div class="v95-formula" style="margin-bottom:12px">' + esc(cur.a) + '</div>';
        html += '<div style="display:flex;gap:8px">';
        html += '<button class="v95-btn ok" data-v95="qans:1">✓ 答对了（提升掌握度）</button>';
        html += '<button class="v95-btn err" data-v95="qans:0">✗ 答错了（标为薄弱/重练）</button>';
        html += '</div>';
      } else {
        html += '<button class="v95-btn pri" data-v95="qreveal">核对答案</button>';
      }
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  // ================= 6 & 12. Smart Plan Compress & Holiday Postpone =================
  function getOverduePast7() {
    var out = [];
    try {
      var sm = window.SCHEDULE_MAP || {};
      var ck = (window.appState && appState.checkins) || {};
      var today = todayIso();
      for (var d = 1; d <= 7; d++) {
        var ds = addDays(today, -d);
        var dayPlan = sm[ds];
        if (!dayPlan || !Array.isArray(dayPlan.tasks)) continue;
        var doneMap = ck[ds] || {};
        dayPlan.tasks.forEach(function (t, idx) {
          var tid = t.id || (ds + "_" + idx);
          if (!doneMap[tid]) {
            var txt = (t.title || t.text || "") + " " + (t.subject || "");
            var high = /数学|844|信号|真题|模考|核心/.test(txt);
            out.push({ date: ds, id: tid, title: t.title || t.text || "学习任务", subject: t.subject || "general", priority: high ? "high" : "low" });
          }
        });
      }
    } catch (e) {}
    return out;
  }

  function compressOverdue() {
    var ov = getOverduePast7();
    var low = ov.filter(function (x) { return x.priority === "low"; });
    var high = ov.filter(function (x) { return x.priority === "high"; });
    var rec = { at: todayIso(), compressedLow: low, keptHigh: high };
    lsSet(K.COMPRESS, rec);
    // Mark compressed low-priority items as skipped in checkins if appState exists
    try {
      if (window.appState && appState.checkins) {
        low.forEach(function (x) {
          if (!appState.checkins[x.date]) appState.checkins[x.date] = {};
          appState.checkins[x.date][x.id] = true;
        });
        if (typeof saveState === "function") saveState();
      }
    } catch (e) {}
    toast("已自动压缩 " + low.length + " 项低优先级落后任务，保留 " + high.length + " 项核心任务");
    renderHub();
  }

  function restoreCompressed() {
    var comp = lsGet(K.COMPRESS, null);
    if (!comp || !comp.compressedLow || !comp.compressedLow.length) { toast("没有可恢复的压缩记录"); return; }
    try {
      if (window.appState && appState.checkins) {
        comp.compressedLow.forEach(function (x) {
          if (appState.checkins[x.date]) delete appState.checkins[x.date][x.id];
        });
        if (typeof saveState === "function") saveState();
      }
    } catch (e) {}
    localStorage.removeItem(K.COMPRESS);
    toast("已恢复上次压缩的 " + comp.compressedLow.length + " 项任务");
    renderHub();
  }

  function applyPostpone(startDate, days, reason) {
    var list = lsGet(K.POSTPONE, []);
    list.unshift({ id: String(Date.now()), start: startDate, days: days, reason: reason || "请假/节假日", createdAt: todayIso() });
    lsSet(K.POSTPONE, list);
    toast("已记录「" + reason + "」顺延 " + days + " 天（从 " + startDate + " 起任务顺延）");
    renderHub();
  }

  function renderPlanTools() {
    var ov = getOverduePast7();
    var lowCnt = ov.filter(function (x) { return x.priority === "low"; }).length;
    var highCnt = ov.length - lowCnt;
    var comp = lsGet(K.COMPRESS, null);
    var posts = lsGet(K.POSTPONE, []);

    var html = '<div class="v95-grid2">';
    // #6 Auto-compress behind-schedule tasks
    html += '<div class="v95-card"><div style="font-size:15px;font-weight:700;margin-bottom:6px">⚡ 落后一周自动压缩低优先级任务</div>';
    html += '<div style="font-size:12.5px;color:#475569;margin-bottom:10px">近 7 天未完成任务共 <b>' + ov.length + '</b> 项（高优核心 <b>' + highCnt + '</b> 项 / 低优可压缩 <b>' + lowCnt + '</b> 项），避免积压导致心态崩溃。</div>';
    html += '<button class="v95-btn pri" data-v95="compress-run">一键压缩低优先级落后任务</button>';
    if (comp) {
      html += '<div style="margin-top:10px;font-size:12px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:10px;padding:8px;display:flex;align-items:center;justify-content:space-between;gap:8px"><span>上次压缩（' + esc(comp.at) + '）：已折叠 <b>' + comp.compressedLow.length + '</b> 项低优任务，聚焦 <b>' + comp.keptHigh.length + '</b> 项核心任务。</span><button class="v95-btn" data-v95="compress-restore">↩️ 恢复原计划</button></div>';
    }
    html += '</div>';

    // #12 Holiday / sick day 1-click postpone
    html += '<div class="v95-card"><div style="font-size:15px;font-weight:700;margin-bottom:6px">🏖️ 节假日 / 生病 / 请假一键「顺延」</div>';
    html += '<div style="font-size:12.5px;color:#475569;margin-bottom:10px">遇到生病、期末考、春节或临时有事，登记顺延区间，后续计划自动顺移且不计断签焦虑。</div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">';
    html += '<input id="v95PostDate" type="date" class="v95-inp" value="' + todayIso() + '">';
    html += '<input id="v95PostDays" type="number" min="1" max="14" value="1" class="v95-inp" style="width:72px" title="顺延天数">';
    html += '<input id="v95PostReason" class="v95-inp" style="flex:1;min-width:110px" placeholder="原因（如 生病/春节/请假）" value="请假休息">';
    html += '<button class="v95-btn warn" data-v95="postpone-add">一键顺延</button></div>';
    if (posts.length) {
      html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span style="font-size:12px;font-weight:700">已生效顺延记录（' + posts.length + ' 条）：</span><button class="v95-btn" style="padding:2px 8px" data-v95="postpone-reset">↩️ 全部恢复原计划</button></div>';
      posts.forEach(function (p) {
        html += '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;padding:6px 8px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;margin-bottom:4px"><span>' + esc(p.start) + ' 起顺延 <b>' + p.days + ' 天</b>（' + esc(p.reason) + '）</span><button class="v95-btn" style="padding:2px 8px" data-v95="postpone-del:' + esc(p.id) + '">↩️ 恢复/撤销</button></div>';
      });
    }
    html += '<div style="margin-top:12px;padding-top:10px;border-top:1px dashed #cbd5e1;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px"><span style="font-size:11.5px;color:#475569">改完计划后，一键复制变更口令发给 AI 同步定时推送：</span><button class="v95-btn pri" data-v95="copy-ai-sync">📋 一键复制同步指令给 AI</button></div>';
    html += '</div></div>';
    return html;
  }

  // ================= 8. Study Time Analytics (Subject & Time Slot) =================
  function guessSlot() {
    var h = new Date().getHours();
    if (h >= 6 && h < 9) return "dawn";
    if (h >= 9 && h < 12) return "morning";
    if (h >= 12 && h < 18) return "afternoon";
    if (h >= 18 && h < 22) return "evening";
    return "night";
  }

  function renderStats() {
    var logs = lsGet(K.LOGS, []);
    var bySub = { math: 0, signal: 0, english: 0, politics: 0 };
    var bySlot = { dawn: 0, morning: 0, afternoon: 0, evening: 0, night: 0 };
    var totalMin = 0;
    logs.forEach(function (l) {
      var m = Number(l.min) || 0;
      totalMin += m;
      if (bySub[l.sub] != null) bySub[l.sub] += m;
      if (bySlot[l.slot] != null) bySlot[l.slot] += m;
    });
    var bestSlot = SLOTS.slice().sort(function (a, b) { return (bySlot[b.id] || 0) - (bySlot[a.id] || 0); })[0];

    var html = '<div class="v95-card">';
    html += '<div style="font-size:15px;font-weight:700;margin-bottom:8px">⏱️ 学习时长统计（按科目 & 按时段效率分析）</div>';
    // Quick stopwatch + manual entry
    html += '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:12px">';
    html += '<select id="v95LogSub" class="v95-inp"><option value="math">数学二</option><option value="signal" selected>844信号</option><option value="english">考研英语</option><option value="politics">考研政治</option></select>';
    html += '<select id="v95LogSlot" class="v95-inp">' + SLOTS.map(function (s) { return '<option value="' + s.id + '"' + (s.id === guessSlot() ? " selected" : "") + '>' + s.label + '</option>'; }).join("") + '</select>';
    html += '<input id="v95LogMin" type="number" min="1" max="360" value="45" class="v95-inp" style="width:78px"> <span style="font-size:12px">分钟</span>';
    html += '<button class="v95-btn pri" data-v95="log-add">+ 补记时长</button>';
    html += '<span style="margin-left:auto;font-family:monospace;font-weight:700;font-size:15px" id="v95TimerDisp">' + pad(Math.floor(state.timerSec / 60)) + ':' + pad(state.timerSec % 60) + '</span>';
    html += '<button class="v95-btn ' + (state.timerRunning ? "err" : "ok") + '" data-v95="timer-toggle">' + (state.timerRunning ? "⏹ 结束并入账" : "▶ 开始计时") + '</button>';
    html += '</div>';

    html += '<div class="v95-grid2">';
    html += '<div><div style="font-size:13px;font-weight:700;margin-bottom:6px">分科累计时长（共 ' + (totalMin / 60).toFixed(1) + ' 小时）</div>';
    ["math", "signal", "english", "politics"].forEach(function (s) {
      var pct = totalMin ? Math.round(bySub[s] * 100 / totalMin) : 0;
      html += '<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:2px"><span>' + SUB_NAME[s] + '</span><b>' + (bySub[s] / 60).toFixed(1) + 'h (' + pct + '%)</b></div><div class="v95-bar"><i style="width:' + pct + '%;background:' + SUB_CLR[s] + '"></i></div></div>';
    });
    html += '</div>';

    html += '<div><div style="font-size:13px;font-weight:700;margin-bottom:6px">分时段专注分布' + (totalMin > 0 ? ' · 🏆 黄金时段：<span style="color:#4f46e5">' + bestSlot.label + '</span>' : '') + '</div>';
    var maxSlot = Math.max(1, Math.max.apply(null, SLOTS.map(function (s) { return bySlot[s.id] || 0; })));
    SLOTS.forEach(function (s) {
      var pct = Math.round((bySlot[s.id] || 0) * 100 / maxSlot);
      html += '<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:2px"><span>' + s.label + '</span><b>' + (bySlot[s.id] || 0) + ' 分钟</b></div><div class="v95-bar"><i style="width:' + pct + '%;background:#6366f1"></i></div></div>';
    });
    html += '</div></div></div>';
    return html;
  }

  // ================= 9. Monthly & Stage Summary =================
  function renderSummary() {
    var srs = getVocabSrs();
    var mastered = Object.keys(srs).filter(function (w) { return srs[w].mastered; }).length;
    var logs = lsGet(K.LOGS, []);
    var totalHrs = (logs.reduce(function (a, b) { return a + (Number(b.min) || 0); }, 0) / 60).toFixed(1);
    var mMap = getTreeMastery();
    var weakNodes = [];
    Object.keys(kb().tree || {}).forEach(function (sub) {
      (kb().tree[sub] || []).forEach(function (ch) {
        ch.nodes.forEach(function (nd) {
          if ((mMap[nd.id] || 0) <= 1) weakNodes.push(SUB_NAME[sub] + " · " + nd.name);
        });
      });
    });
    var daysDone = 0;
    try { daysDone = Object.keys((window.appState && appState.checkins) || {}).length; } catch (e) {}

    var html = '<div class="v95-card" id="v95SummaryPrintArea">';
    html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">';
    html += '<div><div style="font-size:16px;font-weight:800">📊 阶段与月度备考复盘总结</div><div style="font-size:12px;color:#64748b">自动汇总打卡完成度、词库进度、专注时长与薄弱知识点 Top 5</div></div>';
    html += '<button class="v95-btn pri" data-v95="print-summary">🖨️ 打印/存PDF</button></div>';

    html += '<div class="v95-grid3" style="margin-bottom:12px">';
    html += '<div style="padding:12px;border-radius:12px;background:#eef2ff"><div style="font-size:12px;color:#4338ca">累计打卡天数</div><div style="font-size:22px;font-weight:800">' + daysDone + ' 天</div></div>';
    html += '<div style="padding:12px;border-radius:12px;background:#f0fdfa"><div style="font-size:12px;color:#0f766e">词库已学 / 已斩</div><div style="font-size:22px;font-weight:800">' + Object.keys(srs).length + ' / ' + mastered + '</div></div>';
    html += '<div style="padding:12px;border-radius:12px;background:#fffbeb"><div style="font-size:12px;color:#b45309">累计记录专注时长</div><div style="font-size:22px;font-weight:800">' + totalHrs + ' h</div></div>';
    html += '</div>';

    html += '<div style="font-size:13.5px;font-weight:700;margin-bottom:6px">⚠️ 当前优先攻克薄弱知识点 Top 5</div>';
    html += '<ul style="margin:0 0 12px 18px;font-size:13px;line-height:1.8">' + (weakNodes.slice(0, 5).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join("") || '<li>暂无标红薄弱点，保持每日 10 题小测巩固！</li>') + '</ul>';
    html += '<div style="font-size:13px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px"><b>🧭 下阶段行动建议：</b><br>1. 每日保持「词库新词 + SRS 复习」与「每日 10 题小测」，把薄弱点转绿；<br>2. 844 信号与系统优先吃透第四章傅里叶、第五章拉氏与第七章梅森公式；<br>3. 每周日一键导出含错题照片的完整备份，确保多端数据零丢失。</div>';
    html += '</div>';
    return html;
  }

  // ================= 10 & 11. Full Backup (with IndexedDB Photos) & Print PDF =================
  function dumpIdb(dbName) {
    return new Promise(function (resolve) {
      try {
        var req = indexedDB.open(dbName);
        req.onerror = function () { resolve({}); };
        req.onsuccess = function () {
          var db = req.result;
          var stores = Array.prototype.slice.call(db.objectStoreNames || []);
          if (!stores.length) { db.close(); resolve({}); return; }
          var out = {}, left = stores.length;
          stores.forEach(function (stName) {
            try {
              var tx = db.transaction(stName, "readonly").objectStore(stName);
              var allReq = tx.getAll();
              allReq.onsuccess = function () { out[stName] = allReq.result || []; if (--left === 0) { db.close(); resolve(out); } };
              allReq.onerror = function () { if (--left === 0) { db.close(); resolve(out); } };
            } catch (e) { if (--left === 0) { db.close(); resolve(out); } }
          });
        };
      } catch (e) { resolve({}); }
    });
  }

  function exportFullBackup() {
    toast("正在打包全部数据与错题照片，请稍候...");
    Promise.all([dumpIdb("kaoyan28_photos_v94"), dumpIdb("kaoyan28_exam_files_db")]).then(function (dbs) {
      var lsDump = {};
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("kaoyan28") >= 0) lsDump[k] = localStorage.getItem(k);
      }
      var payload = {
        version: "v95-full",
        exportedAt: new Date().toISOString(),
        localStorage: lsDump,
        indexedDB: { kaoyan28_photos_v94: dbs[0], kaoyan28_exam_files_db: dbs[1] }
      };
      var blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "kaoyan28_v95_full_backup_" + todayIso() + ".json";
      a.click();
      lsSet(K.BACKUP_AT, todayIso());
      toast("完整备份（含错题照片）已导出！");
      renderHub();
    });
  }

  function importFullBackup(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var data = JSON.parse(fr.result);
        if (data.localStorage) {
          Object.keys(data.localStorage).forEach(function (k) { localStorage.setItem(k, data.localStorage[k]); });
        }
        // Restore v94 photos store if present
        if (data.indexedDB && data.indexedDB.kaoyan28_photos_v94) {
          var req = indexedDB.open("kaoyan28_photos_v94");
          req.onsuccess = function () {
            var db = req.result;
            Object.keys(data.indexedDB.kaoyan28_photos_v94).forEach(function (st) {
              if (!db.objectStoreNames.contains(st)) return;
              var tx = db.transaction(st, "readwrite").objectStore(st);
              (data.indexedDB.kaoyan28_photos_v94[st] || []).forEach(function (item) { try { tx.put(item); } catch (e) {} });
            });
          };
        }
        toast("备份已恢复！即将刷新页面生效...");
        setTimeout(function () { location.reload(); }, 900);
      } catch (e) { toast("备份文件格式无效"); }
    };
    fr.readAsText(file);
  }

  function openPrintWindow(title, bodyHtml) {
    var w = window.open("", "_blank");
    if (!w) { toast("浏览器拦截了打印窗口，请允许弹窗后重试"); return; }
    w.document.write('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;color:#0f172a;line-height:1.6}h1{font-size:20px;border-bottom:2px solid #0f172a;padding-bottom:6px}.card{border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:10px;page-break-inside:avoid}.f{white-space:pre-wrap;font-family:ui-monospace,Menlo,monospace;font-size:12px;background:#f8fafc;padding:8px;border-radius:6px;margin-top:6px}@media print{.no-print{display:none}}</style></head><body>');
    w.document.write('<div class="no-print" style="margin-bottom:14px"><button onclick="window.print()" style="padding:8px 16px;background:#4f46e5;color:#fff;border:none;border-radius:8px;cursor:pointer;font-weight:700">🖨️ 立即打印 / 另存为 PDF</button></div>');
    w.document.write('<h1>' + esc(title) + '</h1>' + bodyHtml + '</body></html>');
    w.document.close();
  }

  function printFormulas() {
    var forms = kb().formulas;
    var body = forms.map(function (f) {
      return '<div class="card"><b>[' + esc(SUB_NAME[f.subject] || f.subject) + ' · ' + esc(f.chapter) + '] ' + esc(f.title) + '</b><div class="f">' + esc(f.formula) + '</div>' + (f.tip ? '<div style="font-size:12px;color:#475569;margin-top:4px">💡 ' + esc(f.tip) + '</div>' : '') + '</div>';
    }).join("");
    openPrintWindow("28考研 · 844信号与系统 & 数学二核心公式卡片集", body);
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve) {
      if (!blob || typeof FileReader === "undefined") { resolve(""); return; }
      try {
        var fr = new FileReader();
        fr.onload = function () { resolve(typeof fr.result === "string" ? fr.result : ""); };
        fr.onerror = function () { resolve(""); };
        fr.readAsDataURL(blob);
      } catch (e) { resolve(""); }
    });
  }

  function printMistakes() {
    Promise.all([dumpIdb("kaoyan28_photos_v94"), dumpIdb("kaoyan28_media_v149")]).then(function (dbs) {
      var photos = [];
      Object.keys(dbs[0] || {}).forEach(function (k) { photos = photos.concat(dbs[0][k] || []); });
      var v149Imgs = [];
      Object.keys(dbs[1] || {}).forEach(function (k) { v149Imgs = v149Imgs.concat(dbs[1][k] || []); });
      v149Imgs = v149Imgs.filter(function (m) { return m && m.kind === "mistake" && m.dataUrl; });
      return Promise.all(photos.map(function (p) {
        if (p && p.dataUrl) return Promise.resolve(p);
        if (p && p.blob) return blobToDataUrl(p.blob).then(function (u) { return Object.assign({}, p, { dataUrl: u }); });
        return Promise.resolve(p);
      })).then(function (normPhotos) {
        var rev = (window.appState && appState.reviews) || {};
        var body = "";
        Object.keys(rev).sort().reverse().forEach(function (dt) {
          var day = rev[dt] || {};
          Object.keys(day).forEach(function (sub) {
            var o = day[sub];
            if (o && (o.wrong || o.method)) {
              body += '<div class="card"><b>' + esc(dt) + ' · ' + esc(SUB_NAME[sub] || sub) + '</b><div><b>错题与错因：</b>' + esc(o.wrong || "—") + '</div><div><b>核心方法：</b>' + esc(o.method || "—") + '</div></div>';
            }
          });
        });
        normPhotos.concat(v149Imgs).forEach(function (p) {
          if (!p) return;
          body += '<div class="card"><b>拍照错题 · ' + esc(p.date || "") + ' ' + esc(p.subject || "") + ' ' + esc(p.note || p.title || "") + '</b>' + (p.dataUrl ? '<div style="margin-top:6px"><img src="' + p.dataUrl + '" style="max-width:100%;max-height:320px;border-radius:6px"></div>' : '') + '</div>';
        });
        if (!body) body = '<p>当前尚未记录复盘错题或拍照错题，记录后即可在此一键导出打印版 PDF。</p>';
        openPrintWindow("28考研 · 专属错题本打印版", body);
      });
    });
  }

  function renderTools() {
    var lastBk = lsGet(K.BACKUP_AT, "");
    var mainBkRaw = "";
    try { mainBkRaw = localStorage.getItem("kaoyan28_last_backup") || ""; } catch (e) {}
    var lastLabel = "";
    var tsList = [lastBk, mainBkRaw].map(function (v) {
      if (!v) return 0;
      var s = String(v).trim().replace(/^"|"$/g, "");
      if (/^\d{10,13}$/.test(s)) return Number(s);
      var t = new Date(s).getTime();
      return isFinite(t) ? t : 0;
    }).filter(function (n) { return n > 0; });
    if (tsList.length) lastLabel = iso(new Date(Math.max.apply(null, tsList)));
    var html = '<div class="v95-grid2">';
    html += '<div class="v95-card"><div style="font-size:14px;font-weight:700;margin-bottom:6px">☁️ 数据备份与恢复提示</div>';
    html += '<div style="font-size:12.5px;color:#475569">完整备份导入/导出与云同步已统一收归右上角 <b>「⚙ 数据与设置」</b> 菜单（上次完整备份：<b>' + esc(lastLabel || "尚未备份") + '</b>）。</div></div>';

    html += '<div class="v95-card"><div style="font-size:15px;font-weight:700;margin-bottom:6px">🖨️ 错题本 & 公式卡片一键导出打印 PDF</div>';
    html += '<div style="font-size:12.5px;color:#475569;margin-bottom:10px">生成专为 A4 纸张排版的清晰打印视图，点击打印弹窗中的「另存为 PDF」即可离线保存或打印考前翻看。</div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:8px">';
    html += '<button class="v95-btn ok" data-v95="print-formulas">📄 导出公式卡片 PDF</button>';
    html += '<button class="v95-btn warn" data-v95="print-mistakes">📄 导出错题本 PDF（含照片）</button>';
    html += '</div></div></div>';
    return html;
  }

  // ================= Main Hub Mount =================
  function backupOverdueBanner() { return ""; }

  function renderHub() {
    var host = $("#view-v95hub");
    if (!host) return;
    var tabGroups = [
      { label: "背记资料", items: [["vocab", "📚 词库&听写"], ["formulas", "📐 公式库"], ["tree", "🌳 知识树"], ["writing", "✍️ 作文政治"], ["sentences", "📜 长难句"]] },
      { label: "自测院校", items: [["quiz", "🎯 每日10题"], ["swu", "🎓 西大844"]] },
      { label: "计划输出", items: [["plan", "🏖️ 压缩&顺延"], ["importplan", "📥 导入计划"], ["courses", "📖 资料进度"], ["tools", "🖨️ 打印PDF"]] }
    ];
    var html = '<div class="v95-wrap">' + backupOverdueBanner() + '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px">';
    tabGroups.forEach(function (g) {
      html += '<div style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:4px 6px">';
      html += '<span style="font-size:10.5px;font-weight:700;color:#64748b;padding:0 4px">' + g.label + '</span>';
      g.items.forEach(function (t) {
        html += '<button class="v95-tab ' + (state.subtab === t[0] ? "active" : "") + '" style="padding:5px 9px;font-size:12px" data-v95="subtab:' + t[0] + '">' + t[1] + '</button>';
      });
      html += '</div>';
    });
    html += '</div>';
    if ((state.subtab === "vocab" || state.subtab === "quiz") && !window.V95_VOCAB_DATA) html += vocabularyStatus();
    else if (state.subtab === "vocab") html += renderVocab();
    else if (state.subtab === "formulas") html += renderFormulas();
    else if (state.subtab === "tree") html += renderTree();
    else if (state.subtab === "quiz") html += renderQuiz();
    else if (state.subtab === "swu") html += renderSwu();
    else if (state.subtab === "writing") html += renderWritingPolitics();
    else if (state.subtab === "plan") html += renderPlanTools();
    else if (state.subtab === "stats") html += renderStats();
    else if (state.subtab === "summary") html += renderSummary();
    else if (state.subtab === "sentences" && typeof window.v115RenderSentences === "function") html += window.v115RenderSentences();
    else if (state.subtab === "importplan" && typeof window.v123RenderPlanImport === "function") html += window.v123RenderPlanImport();
    else if (state.subtab === "courses" && typeof window.v115RenderCourses === "function") html += window.v115RenderCourses();
    else if (state.subtab === "tools") html += renderTools();
    html += '</div>';
    host.innerHTML = html;
  }

  window.openV95Vocab = function () { openV95Hub("vocab"); };
  window.openV95Tab = function (t) { openV95Hub(t || "vocab"); };
  window.v95RenderHubNow = function () { renderHub(); };
  function openV95Hub(sub) {
    if (dailyDate && dailyDate !== appState.selectedDate) setScope("");
    if (sub) state.subtab = sub;
    ensureMount();
    if (window.KaoyanRouter) {
      window.KaoyanRouter.show("view-v95hub", { activeBtn: "#v95NavBtn" });
    } else {
      $$("main section[id^='view-']").forEach(function (s) { s.classList.add("hidden"); });
      var hub = $("#view-v95hub");
      if (hub) hub.classList.remove("hidden");
    }
    renderHub();
  }

  function ensureMount() {
    injectStyle();
    var nav = $("#initialSidebarNav");
    if (nav && !$("#v95NavBtn")) {
      var b = document.createElement("button");
      b.id = "v95NavBtn";
      b.type = "button";
      b.className = "tab-btn w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition text-slate-700 hover:bg-slate-100";
      b.innerHTML = '<span>🚀</span><span>提分与词库中心</span>';
      b.addEventListener("click", function () { openV95Hub(); });
      var slot = $("#v102V95Slot"); if (slot) slot.appendChild(b); else nav.appendChild(b);
    }
    var main = $("main") || $("#view-today").parentNode;
    if (main && !$("#view-v95hub")) {
      var sec = document.createElement("section");
      sec.id = "view-v95hub";
      sec.className = "hidden space-y-4";
      main.appendChild(sec);
    }
    // Hide v95hub when user clicks any original nav button
    if (!window._v95NavHooked) {
      window._v95NavHooked = true;
      document.addEventListener("click", function (e) {
        var ob = e.target.closest && e.target.closest(".tab-btn[data-tab], #v100NavBtn, #topSwitchPlotter, #topSwitchCheckin");
        if (ob) {
          var hub = $("#view-v95hub");
          if (hub) hub.classList.add("hidden");
        }
      }, true);
    }
  }

  // ================= Global Event Delegation =================
  document.addEventListener("click", function (e) {
    var sp = e.target.closest && e.target.closest("[data-v95-speak]");
    if (sp) { speakText(sp.getAttribute("data-v95-speak"), state.vocabLang, state.vocabRate); return; }
    var sh = e.target.closest && e.target.closest("[data-v95-shadow]");
    if (sh) {
      var txt = sh.getAttribute("data-v95-shadow");
      speakText(txt, state.vocabLang, 0.78);
      setTimeout(function () { speakText(txt, state.vocabLang, 0.78); }, 1800);
      toast("慢速跟读播放×2，请大声跟读");
      return;
    }
    var bl = e.target.closest && e.target.closest("[data-v95-blank]");
    if (bl) { bl.classList.toggle("shown"); return; }

    var mm = e.target.closest && e.target.closest("[data-v95-mmark]");
    if (mm) {
      var mp = mm.getAttribute("data-v95-mmark").split("::");
      toggleMeaningMark(mp[0], Number(mp[1]));
      return;
    }

    var el = e.target.closest && e.target.closest("[data-v95]");
    if (!el) return;
    var act = el.getAttribute("data-v95");
    if (act.indexOf("subtab:") === 0) { state.subtab = act.slice(7); renderHub(); }
    else if (act.indexOf("vmode:") === 0) { state.vocabMode = act.slice(6); state.vocabReveal = false; state.vocabDictMsg = ""; state.vocabBackIdx = -1; renderHub(); }
    else if (act === "retry-vocab") { loadFailed = false; renderHub(); }
    else if (act === "scope:daily" || act === "scope:all") { state.vocabHistory = []; state.vocabBackIdx = -1; setScope(act === "scope:daily" ? appState.selectedDate : ""); renderHub(); }
    else if (act === "vreveal") { state.vocabReveal = true; renderHub(); }
    else if (act === "vprev") {
      if (state.vocabHistory && state.vocabHistory.length) {
        if (state.vocabBackIdx < 0) state.vocabBackIdx = state.vocabHistory.length - 1;
        else if (state.vocabBackIdx > 0) state.vocabBackIdx--;
        state.vocabReveal = true;
        renderHub();
      }
    }
    else if (act === "vreturn") { state.vocabBackIdx = -1; state.vocabReveal = false; renderHub(); }
    else if (act === "print-vocab-marked") {
      var listP = vocabList();
      var titleP = "考研英语 6026 词 · 重点标记版";
      if (dailyDate) {
        var selSet = new Set(DailyWords.deck(dailyDate).all);
        listP = listP.filter(function (r) { return selSet.has(r[0]); });
        var calP = DailyWords.calendar(dailyDate);
        if (calP) titleP = "当天四单元（单元 " + (calP.start + 1) + "–" + (calP.start + 4) + "）· 重点标记版";
      } else if (state.vocabTier !== "all") {
        listP = listP.filter(function (r) { return String(r[4]) === String(state.vocabTier); });
      }
      var rowsHtml = listP.slice(0, 400).map(function (it, idx) {
        return '<tr><td style="padding:5px 6px;border-bottom:1px solid #e2e8f0;color:#64748b;width:36px">' + (idx + 1) + '</td>' +
          '<td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-weight:800;width:150px">' + esc(it[0]) + '</td>' +
          '<td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;line-height:1.65">' + formatVocabMeaning(it[0], it[2]) + '</td></tr>';
      }).join("");
      var printHtml = '<div style="-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:system-ui,-apple-system,sans-serif;padding:12px">' +
        '<h2 style="margin:0 0 6px;font-size:16px">' + esc(titleP) + '（共 ' + Math.min(listP.length, 400) + ' 词）</h2>' +
        '<div style="font-size:11px;color:#64748b;margin-bottom:10px">暖橙底纹 = 核心义项自动高亮 · 黄色荧光笔 ★ = 个人手动标记重点</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12.5px">' + rowsHtml + '</table></div>';
      var pa = document.getElementById("v62PrintArea");
      if (pa) {
        pa.innerHTML = printHtml;
        document.body.classList.add("v62-printing");
        window.print();
        setTimeout(function () { document.body.classList.remove("v62-printing"); }, 500);
      } else {
        window.print();
      }
    }
    else if (act.indexOf("vrate:") === 0) { var ps = act.split(":"); rateWord(ps.slice(2).join(":"), Number(ps[1])); }
    else if (act.indexOf("dict-check:") === 0) {
      var target = act.slice(11).trim().toLowerCase();
      var inp = ($("#v95DictInp") && $("#v95DictInp").value || "").trim().toLowerCase();
      state.vocabDictInput = inp;
      if (inp === target) { state.vocabDictMsg = '<span style="color:#10b981">✓ 拼写完全正确！</span>'; state.vocabReveal = true; }
      else { state.vocabDictMsg = '<span style="color:#ef4444">✗ 拼写有误，正确答案：' + esc(target) + '</span>'; state.vocabReveal = true; }
      renderHub();
    }
    else if (act.indexOf("fview:") === 0) { state.fView = act.slice(6); renderHub(); }
    else if (act.indexOf("add-flash:") === 0) { addFormulaToFlashcard(act.slice(10)); }
    else if (act === "freveal") { state.flashReveal = true; renderHub(); }
    else if (act === "fnext") { state.flashIdx++; state.flashReveal = false; renderHub(); }
    else if (act.indexOf("fdel:") === 0) {
      var fid = act.slice(5);
      lsSet(K.FLASH, getFlashcards().filter(function (x) { return x.id !== fid; }));
      state.flashReveal = false; renderHub();
    }
    else if (act.indexOf("tsub:") === 0) { state.treeSub = act.slice(5); state.treeSel = null; renderHub(); }
    else if (act.indexOf("tcycle:") === 0) {
      e.stopPropagation();
      var nid = act.slice(7), mm = getTreeMastery();
      mm[nid] = ((mm[nid] || 0) + 1) % 4;
      lsSet(K.TREE, mm); renderHub();
    }
    else if (act.indexOf("tsel:") === 0) { state.treeSel = act.slice(5); renderHub(); }
    else if (act === "swu-add") {
      var y = ($("#v95SwuY") && $("#v95SwuY").value || "").trim();
      if (!y) { toast("请先填写年份"); return; }
      var h = lsGet(K.SWU_HIST, []);
      h.unshift({ year: y, code: "085401", scoreLine: ($("#v95SwuS").value || "—").trim(), ratio: ($("#v95SwuR").value || "—").trim(), retestPct: ($("#v95SwuP").value || "—").trim(), note: ($("#v95SwuN").value || "").trim() });
      lsSet(K.SWU_HIST, h); toast("已保存记录"); renderHub();
    }
    else if (act.indexOf("wpsub:") === 0) { state.wpSub = act.slice(6); renderHub(); }
    else if (act === "toggle-vs") { state.vocabSOpen = !state.vocabSOpen; if (!state.vocabSOpen) state.vocabQ = ""; renderHub(); }
    else if (act === "toggle-fs") { state.fSOpen = !state.fSOpen; if (!state.fSOpen) state.fQ = ""; renderHub(); }
    else if (act === "toggle-fall") { state.fAllOpen = !state.fAllOpen; renderHub(); }
    else if (act === "toggle-wpall") { state.wpAllOpen = !state.wpAllOpen; renderHub(); }
    else if (act === "toggle-trall") { state.treeAllOpen = !state.treeAllOpen; renderHub(); }
    else if (act === "toggle-wps") { state.wpSOpen = !state.wpSOpen; if (!state.wpSOpen) state.wpQ = ""; renderHub(); }
    else if (act === "clr-fq") { state.fQ = ""; renderHub(); }
    else if (act === "clr-vocabq") { state.vocabQ = ""; renderHub(); }
    else if (act === "clr-wpq") { state.wpQ = ""; renderHub(); }
    else if (act === "wpmask") { state.wpMask = !state.wpMask; renderHub(); }
    else if (act === "quiz-regen") { generateDailyQuiz(true); renderHub(); }
    else if (act.indexOf("qjump:") === 0) { state.quizIdx = Number(act.slice(6)); state.quizReveal = false; renderHub(); }
    else if (act === "qreveal") { state.quizReveal = true; renderHub(); }
    else if (act.indexOf("qans:") === 0) { answerQuiz(act.slice(5) === "1"); }
    else if (act === "compress-run") { compressOverdue(); }
    else if (act === "compress-restore") { restoreCompressed(); }
    else if (act === "postpone-reset") {
      if (!confirm("确定清空所有顺延记录并恢复原计划？")) return;
      lsSet(K.POSTPONE, []); toast("已全部恢复原计划"); renderHub();
    }
    else if (act === "postpone-add") {
      applyPostpone($("#v95PostDate").value || todayIso(), Math.max(1, Number($("#v95PostDays").value) || 1), ($("#v95PostReason").value || "请假").trim());
    }
    else if (act.indexOf("postpone-del:") === 0) {
      var pid = act.slice(13);
      lsSet(K.POSTPONE, lsGet(K.POSTPONE, []).filter(function (x) { return x.id !== pid; }));
      toast("已撤销该顺延记录"); renderHub();
    }
    else if (act === "copy-ai-sync") {
      var posts = lsGet(K.POSTPONE, []);
      var comp = lsGet(K.COMPRESS, null);
      var shifts = (typeof appState !== "undefined" && appState && Array.isArray(appState.shiftLogs)) ? appState.shiftLogs : [];
      var lines = ["【考研打卡计划同步指令】请帮我按以下最新变更同步更新 Gemini 笔记本总控表和对应的定时推送："];
      if (posts.length) {
        lines.push("1. 整天顺延记录：");
        posts.forEach(function (p) { lines.push("   - " + p.start + " 起顺延 " + p.days + " 天（原因：" + p.reason + "）"); });
      }
      if (shifts.length) {
        lines.push("2. 单科顺延/改期记录：");
        shifts.slice(0, 10).forEach(function (s) { lines.push("   - " + s.originDate + " " + s.subject + "（" + s.title + "）：" + s.summary); });
      }
      if (comp && comp.compressedLow && comp.compressedLow.length) {
        lines.push("3. 低优任务压缩：" + comp.at + " 已折叠 " + comp.compressedLow.length + " 项低优任务。");
      }
      if (lines.length === 1) lines.push("当前已恢复为原计划（无生效中的顺延或改期）。");
      var out = lines.join("\n");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(out).then(function () { toast("已复制同步指令！粘贴发给 AI 即可更新推送"); }).catch(function () { prompt("请复制以下同步指令发给 AI：", out); });
      } else {
        prompt("请复制以下同步指令发给 AI：", out);
      }
    }
    else if (act === "log-add") {
      var min = Number($("#v95LogMin").value) || 0;
      if (min <= 0) return;
      var logs = lsGet(K.LOGS, []);
      logs.unshift({ date: todayIso(), sub: $("#v95LogSub").value, slot: $("#v95LogSlot").value, min: min });
      lsSet(K.LOGS, logs); toast("已记录 " + min + " 分钟"); renderHub();
    }
    else if (act === "timer-toggle") {
      if (state.timerRunning) {
        clearInterval(state.timerHandle); state.timerRunning = false;
        var mins = Math.max(1, Math.round(state.timerSec / 60));
        var logs = lsGet(K.LOGS, []);
        logs.unshift({ date: todayIso(), sub: ($("#v95LogSub") && $("#v95LogSub").value) || state.timerSub, slot: guessSlot(), min: mins });
        lsSet(K.LOGS, logs); state.timerSec = 0; toast("计时结束，已自动入账 " + mins + " 分钟"); renderHub();
      } else {
        state.timerRunning = true; state.timerSub = ($("#v95LogSub") && $("#v95LogSub").value) || "signal";
        state.timerHandle = setInterval(function () {
          state.timerSec++;
          var d = $("#v95TimerDisp");
          if (d) d.textContent = pad(Math.floor(state.timerSec / 60)) + ":" + pad(state.timerSec % 60);
        }, 1000);
        renderHub();
      }
    }
    else if (act === "bk-export") { exportFullBackup(); }
    else if (act === "print-formulas") { printFormulas(); }
    else if (act === "print-mistakes") { printMistakes(); }
    else if (act === "print-summary") {
      var elSum = $("#v95SummaryPrintArea");
      openPrintWindow("28考研 · 阶段与月度备考复盘总结", elSum ? elSum.innerHTML : "");
    }
  });

  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "v95VocabTier") { state.vocabTier = t.value; state.vocabIdx = 0; renderHub(); }
    else if (t.id === "v95DailyNew") { var c = getVocabCfg(); c.dailyNew = Math.max(5, Math.min(200, Number(t.value) || 30)); lsSet(K.VOCAB_CFG, c); renderHub(); }
    else if (t.id === "v95VoiceLang") { state.vocabLang = t.value; }
    else if (t.id === "v95VoiceRate") { state.vocabRate = Number(t.value) || 0.95; }
    else if (t.id === "v95FSub") { state.fSub = t.value; state.fCh = "all"; renderHub(); }
    else if (t.id === "v95FCh") { state.fCh = t.value; renderHub(); }
    else if (t.id === "v95BkImport" && t.files && t.files[0]) { importFullBackup(t.files[0]); t.value = ""; }
  });

  document.addEventListener("input", function (e) {
    var t = e.target;
    if (e && e.isComposing) return;
    if (t.id === "v95VocabSearch" || t.id === "v95FQ" || t.id === "v95WPQ") {
      if (t.id === "v95VocabSearch") state.vocabQ = t.value;
      else if (t.id === "v95FQ") state.fQ = t.value;
      else state.wpQ = t.value;
      clearTimeout(window._v95SearchTimer);
      var tid = t.id;
      window._v95SearchTimer = setTimeout(function () {
        renderHub();
        var el = $("#" + tid);
        if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (er) {} }
      }, 220);
    }
  });

  window.openV95Hub = openV95Hub;
  function boot() { ensureMount(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else setTimeout(boot, 100);
})();
