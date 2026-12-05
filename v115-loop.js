/* v115 学习闭环全能增强：
   1. 全局搜索增强（打通自由笔记 / 6026词汇 / 844&数二公式 / 长难句 / 资料进度）
   2. 错因分析与高频失分知识点看板（合并进错题复盘页，默认折叠）
   3. 教材与网课 4 步进度表（看课/做题/整理/复盘，接入提分中心，默认折叠+折叠搜索）
   4. 每周复盘周记（自动带出完成率/模考分/错题数 + 历史周记回看，合并进成就战报页）
   5. 英语精读与长难句库（结构拆解/跟读/复习/生词一键进词库，接入提分中心，默认折叠+折叠搜索）
   6. 作息与精力高效洞察（合并进今日页默认折叠的「每日状态」卡）
   7. 14 天每日自动快照与一键回滚（收归顶栏「数据与设置」）
   8. 到点提醒升级（学习/复习到期/备份提醒，合并进今日页默认折叠的「科目开始提醒」卡）
*/
(function () {
  if (window.__v115Loaded) return;
  window.__v115Loaded = true;

  var K = {
    COURSES: "kaoyan28_v115_courses",
    WEEKLY: "kaoyan28_v115_weekly",
    SENTENCES: "kaoyan28_v115_sentences",
    SLEEP: "kaoyan28_v115_sleep",
    SNAPS: "kaoyan28_v115_snaps",
    CUSTOM_VOCAB: "kaoyan28_v115_custom_vocab",
    NOTIF_OPT: "kaoyan28_v115_notif_opt"
  };

  var REASONS = ["粗心", "概念不清", "不会算", "没思路", "审题漏条件"];
  var REASON_COLORS = {
    "粗心": "#f59e0b",
    "概念不清": "#ef4444",
    "不会算": "#0284c7",
    "没思路": "#8b5cf6",
    "审题漏条件": "#10b981"
  };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function toast(m) {
    if (typeof window.showToast === "function") { try { window.showToast(m); return; } catch (e) {} }
    var d = document.createElement("div");
    d.textContent = m;
    d.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#0f172a;color:#fff;padding:8px 16px;border-radius:999px;font-size:12.5px;font-weight:600;z-index:99999;box-shadow:0 8px 24px rgba(0,0,0,.25)";
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 2500);
  }
  function speakEn(txt) {
    try {
      if (!window.speechSynthesis) { toast("当前浏览器不支持语音朗读"); return; }
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(txt || ""));
      u.lang = "en-US"; u.rate = 0.92;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  // ==================== Inject Compact Dark-Mode Friendly CSS ====================
  function injectV115Style() {
    if ($("#v115Style")) return;
    var st = document.createElement("style");
    st.id = "v115Style";
    st.textContent = [
      ".v115-pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}",
      ".v115-bar{height:8px;border-radius:999px;background:#e2e8f0;overflow:hidden}",
      ".v115-bar>i{display:block;height:100%;border-radius:999px}",
      ".v115-chk{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:8px;border:1px solid #cbd5e1;font-size:11.5px;cursor:pointer;background:#fff;color:#334155;user-select:none}",
      ".v115-chk.on{background:#e0f2fe;border-color:#38bdf8;color:#0369a1;font-weight:700}",
      ".v115-wordchip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;border:1px solid #fde68a;background:#fffbeb;color:#92400e;font-size:11.5px;font-weight:600;cursor:pointer}",
      ".v115-wordchip:hover{background:#fef3c7}",
      "html.dark-mode .v115-card,html.dark-mode #v115ErrorAnalysis,html.dark-mode #v115WeeklyCard{background:#1e293b!important;border-color:#334155!important;color:#e2e8f0!important}",
      "html.dark-mode .v115-subbox{background:#0f172a!important;border-color:#334155!important;color:#e2e8f0!important}",
      "html.dark-mode .v115-chk{background:#0f172a!important;border-color:#334155!important;color:#cbd5e1!important}",
      "html.dark-mode .v115-chk.on{background:#1e3a5f!important;border-color:#38bdf8!important;color:#7dd3fc!important}",
      "html.dark-mode .v115-bar{background:#334155!important}",
      "html.dark-mode .v115-wordchip{background:#2b2110!important;border-color:#92400e!important;color:#fde68a!important}"
    ].join("");
    document.head.appendChild(st);
  }

  // ==================== 1. Custom Vocab Merge Helper (for Sentences -> 6026 Vocab) ====================
  function injectCustomVocabIntoPool() {
    try {
      var list = lsGet(K.CUSTOM_VOCAB, []);
      var pool = Array.isArray(window.V95_VOCAB_DATA) ? window.V95_VOCAB_DATA : null;
      if (!list.length || !pool) return;
      var seen = {};
      pool.forEach(function (v) {
        var w = Array.isArray(v) ? v[0] : (v && v.w);
        if (w) seen[String(w).toLowerCase()] = true;
      });
      list.forEach(function (item) {
        var lw = String((item && item.w) || "").toLowerCase();
        if (lw && !seen[lw]) {
          seen[lw] = true;
          pool.unshift([item.w, item.p || "", item.m || "精读长难句生词", "长难句生词", 0]);
        }
      });
    } catch (e) {}
  }
  window.addEventListener("v147-vocab-ready", function () {
    injectCustomVocabIntoPool();
    var inp = $("#globalSearchInput");
    if (inp && inp.value && inp.value.trim()) renderV115GlobalHits(inp.value);
  });

  // ==================== 2. Global Search Multi-Source Extension ====================
  var fnBooksCache = [];
  function refreshFreeNoteCache() {
    try {
      var req = indexedDB.open("kaoyan28_freenote_db_v97", 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains("notebooks")) db.createObjectStore("notebooks", { keyPath: "id" });
      };
      req.onsuccess = function () {
        var db = req.result;
        try {
          if (!db.objectStoreNames.contains("notebooks")) { db.close(); return; }
          var tx = db.transaction("notebooks", "readonly");
          var r = tx.objectStore("notebooks").getAll();
          r.onsuccess = function () { fnBooksCache = r.result || []; db.close();
            const input = $("#globalSearchInput");
            if (input?.value && input.getClientRects().length) renderV115GlobalHits(input.value); };
          r.onerror = function () { db.close(); };
        } catch (e) { try { db.close(); } catch (e2) {} }
      };
    } catch (e) {}
  }

  var gsCat = "all";
  var _v115GsRendering = false;
  function ensureGlobalSearchObserver() {
    var box = $("#globalSearchResults");
    if (!box || box.__v115GsObserved || typeof MutationObserver === "undefined") return;
    box.__v115GsObserved = true;
    var mo = new MutationObserver(function () {
      if (_v115GsRendering) return;
      var inp = $("#globalSearchInput");
      if (!inp || !inp.value || !inp.value.trim()) return;
      if (!$("#v115GsBlock", box)) renderV115GlobalHits(inp.value);
    });
    mo.observe(box, { childList: true });
  }
  function renderV115GlobalHits(rawQ) {
    var box = $("#globalSearchResults");
    if (!box) return;
    ensureGlobalSearchObserver();
    _v115GsRendering = true;
    try {
      var old = $("#v115GsBlock", box);
      if (old) old.remove();
      var q = String(rawQ || "").trim().toLowerCase();
      if (!q) return;

    var hits = [];
    // A. Free Notes
    (fnBooksCache || []).forEach(function (bk) {
      var matched = (bk.name || "").toLowerCase().indexOf(q) >= 0;
      var sn = "";
      (bk.pages || []).forEach(function (pg, idx) {
        if ((pg.title || "").toLowerCase().indexOf(q) >= 0) { matched = true; sn = "第" + (idx + 1) + "页：" + pg.title; }
        (pg.texts || []).forEach(function (tx) {
          if ((tx.text || "").toLowerCase().indexOf(q) >= 0) { matched = true; sn = "第" + (idx + 1) + "页文字：" + tx.text.slice(0, 60); }
        });
      });
      if (matched) hits.push({ cat: "note", tag: "📝 自由笔记", title: bk.name, sub: sn || ("共 " + (bk.pages || []).length + " 页"), go: "freenote" });
    });

    // B. 844/Math-2 Formulas (V95_KNOWLEDGE_DATA)
    var kbData = window.V95_KNOWLEDGE_DATA || window.V95_KB || null;
    var forms = (kbData && kbData.formulas) || [];
    forms.forEach(function (f) {
      if ((f.title + " " + f.chapter + " " + f.formula + " " + (f.tip || "")).toLowerCase().indexOf(q) >= 0) {
        hits.push({ cat: "formula", tag: "📐 公式库", title: f.title, sub: f.chapter + " · " + String(f.formula || "").slice(0, 60), go: "v95:formulas" });
      }
    });

    // C. 6026 Vocab (V95_VOCAB_DATA)
    var voc = Array.isArray(window.V95_VOCAB_DATA) ? window.V95_VOCAB_DATA : [];
    if (!voc.length && typeof window.__loadVocabData === "function") {
      window.__loadVocabData().catch(function () { /* 其他搜索结果仍可用，下次输入时重试。 */ });
    }
    var vocabHits = [];
    var exactWord = null;
    for (var i = 0; i < voc.length; i++) {
      var v = voc[i];
      var vw = Array.isArray(v) ? String(v[0] || "") : String((v && v.w) || "");
      var vp = Array.isArray(v) ? String(v[1] || "") : String((v && v.p) || "");
      var vm = Array.isArray(v) ? String(v[2] || "") : String((v && v.m) || "");
      if ((vw + " " + vm).toLowerCase().indexOf(q) >= 0) {
        if (vw.toLowerCase() !== q && vocabHits.length >= 10) continue;
        const hit = { cat: "vocab", tag: "📚 6026词库", title: vw + (vp ? " /" + vp + "/" : ""), sub: vm, go: "v95:vocab" };
        if (vw.toLowerCase() === q) exactWord = hit;
        else vocabHits.push(hit);
        if (exactWord && vocabHits.length >= 10) break;
      }
    }

    // D. English Sentences
    getSentences().forEach(function (s) {
      if ((s.en + " " + s.zh + " " + s.struct + " " + (s.source || "")).toLowerCase().indexOf(q) >= 0) {
        hits.push({ cat: "sent", tag: "📜 长难句", title: (s.source || "精读长难句") + " · " + s.en.slice(0, 48) + "...", sub: s.zh.slice(0, 60), go: "v95:sentences" });
      }
    });

    // E. Courses/Books
    getCourses().forEach(function (c) {
      var m = (c.name + " " + c.sub).toLowerCase().indexOf(q) >= 0;
      var chHit = (c.chapters || []).find(function (ch) { return (ch.name || "").toLowerCase().indexOf(q) >= 0; });
      if (m || chHit) {
        hits.push({ cat: "course", tag: "📖 资料进度", title: c.name, sub: chHit ? ("匹配章节：" + chHit.name) : c.sub, go: "v95:courses" });
      }
    });

    if (exactWord) hits.unshift(exactWord);
    hits.push(...vocabHits.slice(0, exactWord ? 9 : 10));
    if (!hits.length) return;
    var filtered = gsCat === "all" ? hits : hits.filter(function (h) { return h.cat === gsCat; });
    var wrap = document.createElement("div");
    wrap.id = "v115GsBlock";
    wrap.className = "rounded-2xl border border-sky-200 bg-sky-50/70 p-3 space-y-2";
    var cats = [["all", "全部(" + hits.length + ")"], ["note", "自由笔记"], ["formula", "公式"], ["vocab", "词汇"], ["sent", "长难句"], ["course", "资料进度"]];
    var h = '<div class="flex flex-wrap items-center justify-between gap-1.5"><span class="text-xs font-bold text-sky-900">🔎 扩展全站命中（自由笔记 · 公式 · 6026词 · 长难句 · 资料）</span><div class="flex flex-wrap gap-1">';
    cats.forEach(function (c) {
      h += '<button type="button" data-v115-gscat="' + c[0] + '" style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid #bae6fd;cursor:pointer;background:' + (gsCat === c[0] ? "#0284c7;color:#fff" : "#fff;color:#0369a1") + '">' + c[1] + '</button>';
    });
    h += '</div></div><div class="space-y-1.5">';
    filtered.slice(0, 18).forEach(function (it) {
      h += '<button type="button" data-v115-gsgo="' + esc(it.go) + '" class="w-full text-left rounded-xl border border-sky-100 bg-white hover:bg-sky-50 px-3 py-2 flex items-start justify-between gap-2 transition">' +
        '<div class="min-w-0"><div class="text-xs font-bold text-slate-800 truncate">' + esc(it.title) + '</div>' +
        '<div class="text-[11px] text-slate-500 truncate mt-0.5">' + esc(it.sub) + '</div></div>' +
        '<span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800">' + it.tag + '</span></button>';
    });
    h += '</div>';
    wrap.innerHTML = h;
    if (hits.every(hit => hit.cat === "vocab") && !exactWord) box.appendChild(wrap);
    else box.insertBefore(wrap, box.firstChild);
    } finally {
      _v115GsRendering = false;
    }
  }

  // ==================== 3. Error Reason Analytics (in #view-review) ====================
  var errSubFilter = "all";
  function ensureErrorReasonUI() {
    var rev = $("#view-review");
    if (!rev) return;

    // 3a. Inject "错因标签" selector into Quick Add Mistake form
    var tagSel = $("#mistakeTag");
    if (tagSel && !$("#v115MistakeReason")) {
      var rSel = document.createElement("select");
      rSel.id = "v115MistakeReason";
      rSel.className = "rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium";
      rSel.innerHTML = '<option value="">错因标签（可选）</option>' + REASONS.map(function (r) { return '<option value="' + r + '">错因：' + r + '</option>'; }).join("");
      tagSel.parentNode.insertBefore(rSel, tagSel.nextSibling);
    }

    // 3b. Mount collapsible Error Reason Analytics card at top of #view-review
    var card = $("#v115ErrorAnalysis");
    if (!card) {
      card = document.createElement("details");
      card.id = "v115ErrorAnalysis";
      card.className = "v17-card bg-white rounded-2xl border border-rose-200/80 p-3.5 sm:p-4 shadow-sm";
      rev.insertBefore(card, rev.firstChild);
    }
    renderErrorAnalysis();
  }

  function renderErrorAnalysis() {
    var card = $("#v115ErrorAnalysis");
    if (!card || typeof appState === "undefined") return;
    var all = Array.isArray(appState.mistakes) ? appState.mistakes : [];
    var list = errSubFilter === "all" ? all : all.filter(function (m) { return m.subject === errSubFilter; });
    var counts = {}; REASONS.forEach(function (r) { counts[r] = 0; });
    var tagged = 0, untagged = [];
    var kpMap = {};
    list.forEach(function (m) {
      if (m.reason && counts[m.reason] !== undefined) { counts[m.reason]++; tagged++; }
      else untagged.push(m);
      var kp = String(m.knowledge || "").trim();
      if (kp) kpMap[kp] = (kpMap[kp] || 0) + 1;
    });
    var topReason = REASONS.slice().sort(function (a, b) { return counts[b] - counts[a]; })[0];
    var topKps = Object.keys(kpMap).sort(function (a, b) { return kpMap[b] - kpMap[a]; }).slice(0, 6);
    var adviceMap = {
      "概念不清": "概念类失分最多：建议先回看「提分中心 → 知识树 & 公式库」把定义与前提条件过一遍。",
      "不会算": "计算类失分最多：建议每天限时练 3–5 道纯计算题，步骤写全不跳步。",
      "没思路": "思路卡壳最多：建议按题型总结「看到什么条件→联想到什么方法」进方法卡。",
      "粗心": "粗心失分最多：做完大题留 5 分钟专查符号、上下限、系数和漏抄条件。",
      "审题漏条件": "审题漏条件最多：读题时用笔圈出定义域、初始条件和因果/稳定等限定词。"
    };
    var wasOpen = card.open;
    var h = '<summary class="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none list-none">' +
      '<span class="text-sm font-bold text-rose-800">📊 错因分析与高频失分知识点 <span class="text-xs font-normal text-slate-500 ml-1">共 ' + all.length + ' 题 · 已标错因 ' + tagged + ' 题</span></span>' +
      '<span class="text-[11px] text-slate-400">展开/收起 ▾</span></summary>' +
      '<div class="mt-3 space-y-3">' +
      '<div class="flex flex-wrap items-center gap-1.5">' +
      ["all", "考研数学", "西大844信号", "英语", "考研政治"].map(function (s) {
        return '<button type="button" data-v115-esub="' + s + '" class="px-2.5 py-1 rounded-lg text-xs font-semibold border ' + (errSubFilter === s ? "bg-rose-600 text-white border-rose-600" : "bg-white text-slate-600 border-slate-200") + '">' + (s === "all" ? "全部科目" : s) + '</button>';
      }).join("") + '</div>';

    h += '<div class="grid grid-cols-1 md:grid-cols-2 gap-3">';
    // Left: Reason bars
    h += '<div class="v115-subbox rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"><div class="text-xs font-bold text-slate-700">错因占比统计</div>';
    REASONS.forEach(function (r) {
      var n = counts[r], pct = tagged ? Math.round(n * 100 / tagged) : 0;
      h += '<div><div class="flex justify-between text-[11.5px] mb-0.5"><span>' + r + '</span><span class="font-bold tabular-nums">' + n + ' 题（' + pct + '%）</span></div>' +
        '<div class="v115-bar"><i style="width:' + pct + '%;background:' + REASON_COLORS[r] + '"></i></div></div>';
    });
    if (tagged > 0) h += '<div class="text-[11.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 mt-2">💡 ' + adviceMap[topReason] + '</div>';
    else h += '<div class="text-[11.5px] text-slate-500 mt-1">给错题打上错因标签后，这里会自动算出占比和复习建议。</div>';
    h += '</div>';

    // Right: Top Knowledge Points + Quick Tagging for untagged
    h += '<div class="v115-subbox rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"><div class="text-xs font-bold text-slate-700">🔥 失分最多的知识点 Top 6</div>';
    if (!topKps.length) h += '<div class="text-xs text-slate-400">录入错题时填上「知识点」，这里会自动排行。</div>';
    else {
      h += '<div class="flex flex-wrap gap-1.5">';
      topKps.forEach(function (kp) {
        h += '<span class="v115-pill" style="background:#fee2e2;color:#991b1b">' + esc(kp) + ' × ' + kpMap[kp] + '</span>';
      });
      h += '</div>';
    }
    if (untagged.length) {
      h += '<details class="mt-2"><summary class="text-xs font-bold text-sky-700 cursor-pointer list-none">🏷️ 给未标错因的 ' + untagged.length + ' 道旧错题补打标签 ▾</summary><div class="mt-2 space-y-1.5 max-h-48 overflow-y-auto">';
      untagged.slice(0, 15).forEach(function (m) {
        h += '<div class="rounded-lg bg-white border border-slate-200 p-2 text-[11px] flex flex-wrap items-center justify-between gap-1.5">' +
          '<span class="font-semibold text-slate-700 truncate" style="max-width:220px">' + esc(m.subject + " · " + (m.title || m.note || "错题")) + '</span>' +
          '<div class="flex flex-wrap gap-1">' + REASONS.map(function (r) {
            return '<button type="button" data-v115-tagm="' + esc(m.id) + '|' + r + '" class="px-1.5 py-0.5 rounded border border-slate-200 hover:bg-rose-50 text-[10.5px]">' + r + '</button>';
          }).join("") + '</div></div>';
      });
      h += '</div></details>';
    }
    h += '</div></div></div>';
    card.innerHTML = h;
    if (wasOpen) card.open = true;
  }

  // ==================== 4. Textbook & Course 4-Step Progress (in v95 Hub) ====================
  var SIGNAL_NOTES_COURSE = {
    id: "c_844_notes", sub: "西大844信号", name: "西大844信号 · 基础讲义（P1-P301）", chapters: [
      { id: "sn0", name: "预备篇 + 选学电路拓展（P1-P12）", s: [0,0,0,0] },
      { id: "sn1", name: "Ch.1 信号与连续系统特性（P13-P54）", s: [0,0,0,0] },
      { id: "sn2", name: "Ch.2 连续系统时域分析、卷积与微分方程（P55-P85）", s: [0,0,0,0] },
      { id: "sn3", name: "Ch.3 傅里叶级数、傅里叶变换与通信系统（P86-P154）", s: [0,0,0,0] },
      { id: "sn4", name: "Ch.4 拉普拉斯变换、梅森公式与系统函数（P155-P212）", s: [0,0,0,0] },
      { id: "sn5", name: "Ch.5 离散信号、卷积和与差分方程（P213-P241）", s: [0,0,0,0] },
      { id: "sn6", name: "Ch.6 Z变换、逆Z变换与离散系统函数（P242-P285）", s: [0,0,0,0] },
      { id: "sn7", name: "Ch.7 系统状态变量分析（P286-P301）", s: [0,0,0,0] }
    ]
  };
  var DEFAULT_COURSES = [
    SIGNAL_NOTES_COURSE,
    { id: "c_844_book", sub: "西大844信号", name: "吴大正《信号与线性系统分析》第5版", chapters: [
      { id: "ch1", name: "第1章 信号与系统基础", s: [0,0,0,0] },
      { id: "ch2", name: "第2章 连续系统时域分析与卷积", s: [0,0,0,0] },
      { id: "ch3", name: "第3章 傅里叶变换与频域分析", s: [0,0,0,0] },
      { id: "ch4", name: "第4章 拉普拉斯变换与s域分析", s: [0,0,0,0] },
      { id: "ch5", name: "第5章 离散系统时域分析", s: [0,0,0,0] },
      { id: "ch6", name: "第6章 Z变换与z域分析", s: [0,0,0,0] },
      { id: "ch7", name: "第7章 系统状态变量分析", s: [0,0,0,0] }
    ]},
    { id: "c_844_base_ex", sub: "西大844信号", name: "西大844信号 · 27基础习题集（Ch.1-7）", chapters: [
      { id: "sbe1", name: "Ch.1 信号与连续系统特性习题", s: [0,0,0,0] },
      { id: "sbe2", name: "Ch.2 卷积与微分方程习题", s: [0,0,0,0] },
      { id: "sbe3", name: "Ch.3 傅里叶变换与通信习题", s: [0,0,0,0] },
      { id: "sbe4", name: "Ch.4 拉普拉斯变换与梅森公式习题", s: [0,0,0,0] },
      { id: "sbe5", name: "Ch.5 离散卷积和与差分方程习题", s: [0,0,0,0] },
      { id: "sbe6", name: "Ch.6 Z变换与离散系统函数习题", s: [0,0,0,0] },
      { id: "sbe7", name: "Ch.7 状态变量分析习题", s: [0,0,0,0] }
    ]},
    { id: "c_844_adv", sub: "西大844信号", name: "西大844信号 · 27强化讲义 & 强化习题（专题1-18）", chapters: [
      { id: "sa1", name: "专题1-5 时域信号、冲激运算与微分/差分方程（P1-P67）", s: [0,0,0,0] },
      { id: "sa2", name: "专题6-8 傅里叶级数、FT性质与通信系统（P68-P119）", s: [0,0,0,0] },
      { id: "sa3", name: "专题9-12 拉氏变换、z变换、收敛域与逆变换（P120-P162）", s: [0,0,0,0] },
      { id: "sa4", name: "专题13-14 系统函数、稳定性与梅森公式（P163-P207）", s: [0,0,0,0] },
      { id: "sa5", name: "专题15-16 状态变量分析与综合框图（P208-P235）", s: [0,0,0,0] },
      { id: "sa6", name: "专题17-18 逻辑推理题与高频证明题（P236-P246）", s: [0,0,0,0] }
    ]},
    { id: "c_844_real", sub: "西大844信号", name: "西大844历年真题 + 阶段验收 & 全真模拟卷", chapters: [
      { id: "sr1", name: "一轮/二轮基础与强化阶段验收卷", s: [0,0,0,0] },
      { id: "sr2", name: "西大844历年真题套卷（第1-10套）", s: [0,0,0,0] },
      { id: "sr3", name: "西大844历年真题套卷（第11-20套）", s: [0,0,0,0] },
      { id: "sr4", name: "考前全真模拟卷（5套闭卷实战）", s: [0,0,0,0] }
    ]},
    { id: "c_m2_base", sub: "考研数学二", name: "武忠祥《高数基础篇》+《严选题》（Ch.1-9）", chapters: [
      { id: "mb1", name: "Ch.1 函数极限与连续", s: [0,0,0,0] },
      { id: "mb2", name: "Ch.2 导数与微分", s: [0,0,0,0] },
      { id: "mb3", name: "Ch.3 微分中值定理及导数应用", s: [0,0,0,0] },
      { id: "mb4", name: "Ch.4 不定积分", s: [0,0,0,0] },
      { id: "mb5", name: "Ch.5 定积分与反常积分", s: [0,0,0,0] },
      { id: "mb6", name: "Ch.6 定积分的几何与物理应用", s: [0,0,0,0] },
      { id: "mb7", name: "Ch.7 微分方程", s: [0,0,0,0] },
      { id: "mb8", name: "Ch.8 多元函数微分学", s: [0,0,0,0] },
      { id: "mb9", name: "Ch.9 二重积分", s: [0,0,0,0] }
    ]},
    { id: "c_m2_adv", sub: "考研数学二", name: "《高数辅导讲义》+《330题》+《十七堂课》", chapters: [
      { id: "ma1", name: "Ch.1-Ch.3 极限、导数与中值定理强化", s: [0,0,0,0] },
      { id: "ma2", name: "Ch.4-Ch.6 积分计算与应用强化", s: [0,0,0,0] },
      { id: "ma3", name: "Ch.7 微分方程专题突破", s: [0,0,0,0] },
      { id: "ma4", name: "Ch.8-Ch.9 多元微分与二重积分强化", s: [0,0,0,0] },
      { id: "ma5", name: "《十七堂课》重难点压轴突破", s: [0,0,0,0] }
    ]},
    { id: "c_m2_la_full", sub: "考研数学二", name: "李永乐《线代辅导讲义》（Ch.1-6）", chapters: [
      { id: "la1", name: "Ch.1 行列式", s: [0,0,0,0] },
      { id: "la2", name: "Ch.2 矩阵及其运算", s: [0,0,0,0] },
      { id: "la3", name: "Ch.3 向量组与线性相关性", s: [0,0,0,0] },
      { id: "la4", name: "Ch.4 线性方程组", s: [0,0,0,0] },
      { id: "la5", name: "Ch.5 特征值、特征向量与相似对角化", s: [0,0,0,0] },
      { id: "la6", name: "Ch.6 二次型", s: [0,0,0,0] }
    ]},
    { id: "c_m2_660", sub: "考研数学二", name: "《660题》数二选填专项", chapters: [
      { id: "s61", name: "高数选填（Ch.1-Ch.5）", s: [0,0,0,0] },
      { id: "s62", name: "高数选填（Ch.6-Ch.9）", s: [0,0,0,0] },
      { id: "s63", name: "线代选填（Ch.1-Ch.6）", s: [0,0,0,0] },
      { id: "s64", name: "跨章乱序脱敏与错题二刷", s: [0,0,0,0] }
    ]},
    { id: "c_m2_real", sub: "考研数学二", name: "考研数二历年真题 + 冲刺模拟卷", chapters: [
      { id: "mr1", name: "2010-2015 年真题套卷", s: [0,0,0,0] },
      { id: "mr2", name: "2016-2020 年真题套卷", s: [0,0,0,0] },
      { id: "mr3", name: "2021-2026 年新大纲真题套卷", s: [0,0,0,0] },
      { id: "mr4", name: "冲刺模拟卷（决胜6套 / 考场觉醒3套）", s: [0,0,0,0] }
    ]},
    { id: "c_en_read", sub: "考研英语", name: "历年真题阅读精刷（2010-2026）", chapters: [
      { id: "e1", name: "2010–2015 真题精读与长难句", s: [0,0,0,0] },
      { id: "e2", name: "2016–2021 真题精读与错题复盘", s: [0,0,0,0] },
      { id: "e3", name: "2022–2026 近五年套卷模考", s: [0,0,0,0] }
    ]},
    { id: "c_pol", sub: "考研政治", name: "核心考案 + 肖1000题 + 肖四肖八", chapters: [
      { id: "p1", name: "马原与毛中特", s: [0,0,0,0] },
      { id: "p2", name: "史纲与思修法基", s: [0,0,0,0] },
      { id: "p3", name: "肖八选择题 + 肖四大题背诵", s: [0,0,0,0] }
    ]}
  ];
  var STEP_NAMES = ["看课", "做题", "整理", "复盘"];
  var courseState = { sub: "all", q: "", sOpen: false, allOpen: false };

  function getCourses() {
    var list = lsGet(K.COURSES, null);
    if (!Array.isArray(list) || !list.length) {
      list = JSON.parse(JSON.stringify(DEFAULT_COURSES));
      lsSet(K.COURSES, list);
      return list;
    }
    var changed = false;
    // Remove untouched old generic math placeholders when upgrading to detailed Math II list
    var hasProgress = function (c) {
      return c && Array.isArray(c.chapters) && c.chapters.some(function (ch) {
        return ch && Array.isArray(ch.s) && ch.s.some(Boolean);
      });
    };
    var filtered = list.filter(function (c) {
      if (c && (c.id === "c_m2_calc" || c.id === "c_m2_la") && !hasProgress(c)) {
        changed = true;
        return false;
      }
      return true;
    });
    var existingIds = {};
    filtered.forEach(function (c) { if (c && c.id) existingIds[c.id] = true; });
    DEFAULT_COURSES.forEach(function (dc) {
      if (!existingIds[dc.id]) {
        filtered.push(JSON.parse(JSON.stringify(dc)));
        existingIds[dc.id] = true;
        changed = true;
      }
    });
    if (changed) lsSet(K.COURSES, filtered);
    return filtered;
  }

  window.v115RenderCourses = function () {
    var list = getCourses();
    var kw = courseState.q.trim().toLowerCase();
    var filtered = list.filter(function (c) {
      if (courseState.sub !== "all" && c.sub !== courseState.sub) return false;
      if (!kw) return true;
      return (c.name + " " + c.sub + " " + (c.chapters || []).map(function (x) { return x.name; }).join(" ")).toLowerCase().indexOf(kw) >= 0;
    });
    var html = '<div class="v95-card">';
    html += '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">';
    html += '<div><div style="font-size:15px;font-weight:700">📖 教材与网课四步进度表</div><div style="font-size:12px;color:#64748b">按资料维度追踪「看课 → 做题 → 整理 → 复盘」四步闭环</div></div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px">';
    html += '<button type="button" class="v95-btn pri" data-v115="course-add">＋ 新增教材/网课</button>';
    html += '<button type="button" class="v95-btn ' + (courseState.sOpen ? "pri" : "") + '" data-v115="course-ts">' + (courseState.sOpen ? "🔍 收起搜索" : "🔍 搜索资料") + '</button>';
    html += '<button type="button" class="v95-btn" data-v115="course-all">' + (courseState.allOpen ? "📁 全部收起" : "📂 全部展开") + '</button>';
    html += '</div></div>';

    html += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">';
    ["all", "西大844信号", "考研数学二", "考研英语", "考研政治"].forEach(function (s) {
      html += '<button type="button" class="v95-btn ' + (courseState.sub === s ? "pri" : "") + '" data-v115="csub:' + s + '">' + (s === "all" ? "全部科目" : s) + '</button>';
    });
    html += '</div>';
    if (courseState.sOpen) {
      html += '<div style="display:flex;gap:6px;margin-bottom:10px"><input id="v115CourseQ" type="search" autocomplete="off" class="v95-inp" style="flex:1" placeholder="搜教材、网课或章节名..." value="' + esc(courseState.q) + '"><button type="button" class="v95-btn" data-v115="course-clrq">清空</button></div>';
    }

    filtered.forEach(function (c) {
      var totalSteps = (c.chapters || []).length * 4;
      var doneSteps = 0;
      (c.chapters || []).forEach(function (ch) { (ch.s || []).forEach(function (v) { if (v) doneSteps++; }); });
      var pct = totalSteps ? Math.round(doneSteps * 100 / totalSteps) : 0;
      html += '<details class="v95-f-det" style="border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;margin-bottom:8px;background:#fff"' + (courseState.allOpen ? ' open' : '') + '>';
      html += '<summary style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;list-style:none">';
      html += '<div><span class="v95-pill" style="background:#e0f2fe;color:#0369a1">' + esc(c.sub) + '</span> <b style="font-size:13.5px;margin-left:4px">' + esc(c.name) + '</b></div>';
      html += '<div style="display:flex;align-items:center;gap:8px"><span style="font-size:12px;font-weight:700;color:#0284c7">' + pct + '%（' + doneSteps + '/' + totalSteps + '步）</span><span style="font-size:11px;color:#94a3b8">▾</span></div></summary>';
      html += '<div style="margin-top:10px"><div class="v115-bar" style="margin-bottom:10px"><i style="width:' + pct + '%;background:#0284c7"></i></div>';
      (c.chapters || []).forEach(function (ch) {
        html += '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;padding:6px 0;border-bottom:1px dashed #e2e8f0">';
        html += '<span style="font-size:12.5px;font-weight:600">' + esc(ch.name) + '</span><div style="display:flex;flex-wrap:wrap;gap:4px">';
        STEP_NAMES.forEach(function (sn, idx) {
          var on = !!(ch.s && ch.s[idx]);
          html += '<button type="button" class="v115-chk ' + (on ? "on" : "") + '" data-v115="cstep:' + esc(c.id) + '|' + esc(ch.id) + '|' + idx + '">' + (on ? "✓ " : "") + sn + '</button>';
        });
        html += '</div></div>';
      });
      html += '<div style="display:flex;justify-content:space-between;margin-top:8px"><button type="button" class="v95-btn" style="font-size:11px" data-v115="ch-add:' + esc(c.id) + '">＋ 添加章节</button>';
      html += '<button type="button" class="v95-btn" style="font-size:11px;color:#ef4444" data-v115="course-del:' + esc(c.id) + '">删除资料</button></div>';
      html += '</div></details>';
    });
    html += '</div>';
    return html;
  };

  // ==================== 5. English Reading & Long Sentences Library (in v95 Hub) ====================
  var DEFAULT_SENTENCES = [
    {
      id: "s_demo1",
      source: "考研真题示范 · 科技与社会",
      en: "What makes the new technology particularly compelling is not merely its capacity to automate routine tasks, but the subtle way in which it reshapes how people evaluate expertise.",
      struct: "主语从句 [What makes... compelling] + 系动词 is + 表语并列结构 [not merely its capacity..., but the subtle way (in which 定语从句 + how 宾语从句)]",
      zh: "让这项新技术格外引人注目的，不仅仅是它自动化常规任务的能力，更是它潜移默化重塑人们评估专业能力的方式。",
      words: [{ w: "compelling", m: "adj. 引人注目的；令人信服的" }, { w: "subtle", m: "adj. 微妙的；潜移默化的" }, { w: "expertise", m: "n. 专业知识；专长" }],
      mastered: false
    },
    {
      id: "s_demo2",
      source: "考研真题示范 · 经济与政策",
      en: "While critics contend that stricter regulations could stifle innovation, proponents argue that clear standards actually foster long-term trust among consumers.",
      struct: "让步状语从句 [While critics contend that...] + 主句 [proponents argue that...]",
      zh: "尽管批评者认为更严格的监管可能会扼杀创新，但支持者主张明确的标准实际上能在消费者中培育长期信任。",
      words: [{ w: "contend", m: "v. 主张；争辩" }, { w: "stifle", m: "v. 扼杀；抑制" }, { w: "foster", m: "v. 培育；促进" }],
      mastered: false
    }
  ];
  var sentState = { filter: "all", q: "", sOpen: false, allOpen: false };

  function getSentences() {
    var list = lsGet(K.SENTENCES, null);
    if (!Array.isArray(list) || !list.length) { list = JSON.parse(JSON.stringify(DEFAULT_SENTENCES)); lsSet(K.SENTENCES, list); }
    return list;
  }

  window.v115RenderSentences = function () {
    var list = getSentences();
    var kw = sentState.q.trim().toLowerCase();
    var filtered = list.filter(function (s) {
      if (sentState.filter === "todo" && s.mastered) return false;
      if (sentState.filter === "done" && !s.mastered) return false;
      if (!kw) return true;
      return (s.en + " " + s.zh + " " + s.struct + " " + (s.source || "")).toLowerCase().indexOf(kw) >= 0;
    });

    var html = '<div class="v95-card">';
    html += '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">';
    html += '<div><div style="font-size:15px;font-weight:700">📜 英语精读与长难句库（共 ' + list.length + ' 句）</div><div style="font-size:12px;color:#64748b">拆解真题阅读长难句、语音跟读复习，点生词标签一键加入 6026 词库</div></div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:6px">';
    html += '<button type="button" class="v95-btn pri" data-v115="sent-add">＋ 录入长难句</button>';
    html += '<button type="button" class="v95-btn ' + (sentState.sOpen ? "pri" : "") + '" data-v115="sent-ts">' + (sentState.sOpen ? "🔍 收起搜索" : "🔍 搜索长难句") + '</button>';
    html += '<button type="button" class="v95-btn" data-v115="sent-all">' + (sentState.allOpen ? "📁 全部收起" : "📂 全部展开") + '</button>';
    html += '</div></div>';

    html += '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">';
    [["all", "全部"], ["todo", "待复习"], ["done", "已掌握"]].forEach(function (f) {
      html += '<button type="button" class="v95-btn ' + (sentState.filter === f[0] ? "pri" : "") + '" data-v115="sflt:' + f[0] + '">' + f[1] + '</button>';
    });
    html += '</div>';
    if (sentState.sOpen) {
      html += '<div style="display:flex;gap:6px;margin-bottom:10px"><input id="v115SentQ" type="search" autocomplete="off" class="v95-inp" style="flex:1" placeholder="搜原句、译文、语法结构或来源..." value="' + esc(sentState.q) + '"><button type="button" class="v95-btn" data-v115="sent-clrq">清空</button></div>';
    }

    if (!filtered.length) html += '<div style="font-size:12.5px;color:#64748b;padding:12px 0">当前筛选下暂无长难句，点右上角「＋ 录入长难句」添加真题好句。</div>';
    filtered.forEach(function (s) {
      html += '<details class="v95-wp-det" style="border:1px solid #e2e8f0;border-radius:12px;padding:10px 12px;margin-bottom:8px;background:#fff"' + (sentState.allOpen ? ' open' : '') + '>';
      html += '<summary style="display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;list-style:none">';
      html += '<div style="min-width:0"><span class="v95-pill" style="background:' + (s.mastered ? "#dcfce7;color:#166534" : "#fef3c7;color:#92400e") + '">' + (s.mastered ? "✓ 已掌握" : "待复习") + '</span> <span style="font-size:11.5px;color:#64748b;margin-left:4px">' + esc(s.source || "精读") + '</span><div style="font-size:13px;font-weight:700;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(s.en) + '</div></div>';
      html += '<span style="font-size:11px;color:#94a3b8;flex-shrink:0">▾</span></summary>';
      html += '<div style="margin-top:10px;space-y:6px">';
      html += '<div style="font-size:13.5px;line-height:1.7;font-weight:600;margin-bottom:6px">' + esc(s.en) + '</div>';
      if (s.struct) html += '<div class="v115-subbox" style="font-size:12px;padding:8px 10px;border-radius:8px;background:#f0f9ff;border:1px solid #bae6fd;margin-bottom:6px"><b>🧩 结构拆解：</b>' + esc(s.struct) + '</div>';
      if (s.zh) html += '<div style="font-size:12.5px;color:#475569;margin-bottom:8px"><b>译文：</b>' + esc(s.zh) + '</div>';
      if (s.words && s.words.length) {
        html += '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px"><span style="font-size:11.5px;font-weight:700;color:#64748b">生词（点即入词库）：</span>';
        s.words.forEach(function (w) {
          html += '<button type="button" class="v115-wordchip" data-v115="add-vocab:' + esc(w.w) + '|' + esc(w.m || "") + '">＋ ' + esc(w.w) + (w.m ? " (" + esc(w.m) + ")" : "") + '</button>';
        });
        html += '</div>';
      }
      html += '<div style="display:flex;flex-wrap:wrap;gap:6px">';
      html += '<button type="button" class="v95-btn" data-v115="sent-speak:' + esc(s.id) + '">🔊 语音跟读</button>';
      html += '<button type="button" class="v95-btn ' + (s.mastered ? "" : "pri") + '" data-v115="sent-toggle:' + esc(s.id) + '">' + (s.mastered ? "↻ 改为待复习" : "✓ 标为已掌握") + '</button>';
      html += '<button type="button" class="v95-btn" style="color:#ef4444" data-v115="sent-del:' + esc(s.id) + '">删除</button>';
      html += '</div></div></details>';
    });
    html += '</div>';
    return html;
  };

  // ==================== 6. Weekly Reflection Journal (inside #view-v100-hub) ====================
  function getWeekBounds() {
    var d = new Date();
    var wd = (d.getDay() + 6) % 7;
    var mon = new Date(d); mon.setDate(d.getDate() - wd);
    var sun = new Date(mon); sun.setDate(mon.getDate() + 6);
    var fmt = function (x) { return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
    return { start: fmt(mon), end: fmt(sun), key: fmt(mon) + "~" + fmt(sun) };
  }

  function computeWeekMetrics(start, end) {
    var done = 0, total = 0, exScores = [], misCnt = 0;
    try {
      if (typeof SCHEDULE_MAP !== "undefined") {
        Object.keys(SCHEDULE_MAP).forEach(function (d) {
          if (d >= start && d <= end) {
            var p = typeof getDayProgress === "function" ? getDayProgress(d) : { done: 0, total: 0 };
            done += p.done || 0; total += p.total || 0;
          }
        });
      }
      if (typeof appState !== "undefined") {
        Object.keys(appState.exams || {}).forEach(function (d) {
          if (d >= start && d <= end) {
            Object.keys(appState.exams[d] || {}).forEach(function (sub) {
              var sc = appState.exams[d][sub] && appState.exams[d][sub].score;
              if (sc !== "" && sc != null) exScores.push(sub + ":" + sc + "分");
            });
          }
        });
        misCnt = (appState.mistakes || []).filter(function (m) { return m.date >= start && m.date <= end; }).length;
      }
    } catch (e) {}
    return { pct: total ? Math.round(done * 100 / total) : 0, done: done, total: total, exScores: exScores, misCnt: misCnt };
  }

  function renderWeeklyJournal() {
    var hub = $("#view-v100-hub");
    if (!hub) return;
    var host = $("#v115WeeklyCard");
    if (!host) {
      host = document.createElement("div");
      host.id = "v115WeeklyCard";
      host.className = "v17-card bg-white rounded-2xl border border-indigo-200/80 p-4 sm:p-5 shadow-sm space-y-3";
      hub.appendChild(host);
    }
    var wk = getWeekBounds();
    var m = computeWeekMetrics(wk.start, wk.end);
    var all = lsGet(K.WEEKLY, {});
    var cur = all[wk.key] || { good: "", fix: "", next: "" };
    var pastKeys = Object.keys(all).filter(function (k) { return k !== wk.key; }).sort().reverse();

    var h = '<div class="flex flex-wrap items-center justify-between gap-2">' +
      '<div><h3 class="text-sm font-bold text-indigo-900">📝 每周复盘周记（' + wk.start.slice(5) + ' ~ ' + wk.end.slice(5) + '）</h3>' +
      '<p class="text-[11px] text-slate-500 mt-0.5">每周日自动汇总本周完成率、模考分与错题数，记下微调方向</p></div>' +
      '<button type="button" id="v115WkSave" class="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:opacity-90">💾 保存本周周记</button></div>' +
      '<div class="grid grid-cols-3 gap-2 text-center">' +
      '<div class="v115-subbox rounded-xl bg-sky-50 border border-sky-200 p-2.5"><div class="text-[11px] text-sky-700">本周任务完成率</div><div class="text-lg font-extrabold text-sky-800">' + m.pct + '%</div><div class="text-[10px] text-slate-500">' + m.done + '/' + m.total + ' 项</div></div>' +
      '<div class="v115-subbox rounded-xl bg-amber-50 border border-amber-200 p-2.5"><div class="text-[11px] text-amber-700">本周模考记录</div><div class="text-sm font-extrabold text-amber-800 mt-1">' + (m.exScores.length ? esc(m.exScores.join(" / ")) : "暂无录分") + '</div></div>' +
      '<div class="v115-subbox rounded-xl bg-rose-50 border border-rose-200 p-2.5"><div class="text-[11px] text-rose-700">本周新增错题</div><div class="text-lg font-extrabold text-rose-800">' + m.misCnt + ' <span class="text-xs font-normal">道</span></div></div>' +
      '</div>' +
      '<div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">' +
      '<div><label class="block text-xs font-bold text-emerald-700 mb-1">✅ 本周做得好</label><textarea id="v115WkGood" rows="3" autocomplete="off" class="w-full rounded-xl border border-slate-200 p-2 text-xs" placeholder="坚持得好的习惯、拿下的难点...">' + esc(cur.good) + '</textarea></div>' +
      '<div><label class="block text-xs font-bold text-amber-700 mb-1">⚠️ 需要改进</label><textarea id="v115WkFix" rows="3" autocomplete="off" class="w-full rounded-xl border border-slate-200 p-2 text-xs" placeholder="拖延的时段、反复错的题型...">' + esc(cur.fix) + '</textarea></div>' +
      '<div><label class="block text-xs font-bold text-sky-700 mb-1">🎯 下周调整</label><textarea id="v115WkNext" rows="3" autocomplete="off" class="w-full rounded-xl border border-slate-200 p-2 text-xs" placeholder="下周具体要加练或减负的安排...">' + esc(cur.next) + '</textarea></div>' +
      '</div>';

    h += '<details class="rounded-xl border border-slate-200 p-3"><summary class="text-xs font-bold text-slate-700 cursor-pointer select-none list-none flex justify-between"><span>📚 历史每周复盘回看（共 ' + pastKeys.length + ' 周）</span><span class="text-slate-400">展开/收起 ▾</span></summary><div class="mt-2.5 space-y-2">';
    if (!pastKeys.length) h += '<div class="text-xs text-slate-400">保存第一篇周记后，往期每周复盘会自动归档在这里。</div>';
    pastKeys.forEach(function (k) {
      var r = all[k];
      h += '<details class="v115-subbox rounded-lg border border-slate-200 p-2.5 bg-slate-50"><summary class="text-xs font-bold cursor-pointer list-none flex justify-between"><span>' + esc(k) + '（完成率 ' + (r.pct || 0) + '% · 错题 ' + (r.misCnt || 0) + '）</span><span>▾</span></summary>' +
        '<div class="mt-2 text-xs space-y-1"><div><b>做得好：</b>' + esc(r.good || "—") + '</div><div><b>要改：</b>' + esc(r.fix || "—") + '</div><div><b>下周调整：</b>' + esc(r.next || "—") + '</div></div></details>';
    });
    h += '</div></details>';
    host.innerHTML = h;
  }

  // ==================== 7. Sleep & Energy Correlation (merged into #v94Mood) ====================
  function enhanceMoodWithSleep() {
    var det = $("#v94MoodDetails");
    if (!det || $("#v115SleepRow", det)) return;
    var body = det.querySelector("div");
    if (!body) return;
    var d = (typeof appState !== "undefined" && appState.selectedDate) || todayIso();
    var all = lsGet(K.SLEEP, {});
    var cur = all[d] || { h: "", wake: "" };

    // Calculate efficiency insight across recorded sleep days
    var high = [], low = [];
    Object.keys(all).forEach(function (dt) {
      var hrs = Number(all[dt] && all[dt].h);
      if (!isFinite(hrs) || hrs <= 0) return;
      var p = (typeof getDayProgress === "function") ? getDayProgress(dt) : null;
      if (!p || !p.total) return;
      var pct = Math.round(p.done * 100 / p.total);
      if (hrs >= 7) high.push(pct); else low.push(pct);
    });
    var avg = function (a) { return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length) : null; };
    var aH = avg(high), aL = avg(low);
    var insight = (aH != null && aL != null)
      ? ("⚡ 效率洞察：睡满 7h+ 的日子平均完成率 <b>" + aH + "%</b>，少于 7h 为 <b>" + aL + "%</b>。")
      : "记满 3 天以上睡眠与打卡后，这里会自动对比不同作息下的任务完成率。";

    var row = document.createElement("div");
    row.id = "v115SleepRow";
    row.className = "pt-2 mt-2 border-t border-sky-200/70 space-y-2";
    row.innerHTML = '<div class="flex flex-wrap items-center gap-2 text-xs">' +
      '<span class="font-bold text-sky-900">🌙 昨晚作息</span>' +
      '<label class="inline-flex items-center gap-1">睡眠 <input id="v115SleepH" type="number" step="0.5" min="2" max="14" value="' + esc(cur.h) + '" placeholder="7.5" autocomplete="off" class="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"> h</label>' +
      '<label class="inline-flex items-center gap-1">起床 <input id="v115Wake" type="time" value="' + esc(cur.wake) + '" class="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"></label>' +
      '<button type="button" id="v115SleepSave" class="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-xs font-semibold">保存作息</button></div>' +
      '<div class="text-[11.5px] text-slate-600">' + insight + '</div>';
    body.appendChild(row);
  }

  // ==================== 8. 14-Day Auto Snapshots & Rollback ====================
  function buildSnapshotPayload() {
    var st = (typeof appState !== "undefined" && appState) ? appState : {};
    var doneDays = 0;
    Object.keys(st.checkins || {}).forEach(function (d) {
      var obj = st.checkins[d] || {};
      if (Object.keys(obj).some(function (k) { return obj[k] && obj[k].done; })) doneDays++;
    });
    return {
      date: todayIso(),
      at: new Date().toISOString(),
      meta: {
        doneDays: doneDays,
        mistakes: (st.mistakes || []).length,
        exams: Object.keys(st.exams || {}).length
      },
      appStateCore: {
        checkins: st.checkins || {},
        mistakes: st.mistakes || [],
        reviews: st.reviews || {},
        exams: st.exams || {},
        skippedTasks: st.skippedTasks || {},
        customTasks: st.customTasks || {},
        shiftLogs: st.shiftLogs || []
      },
      extra: {
        courses: lsGet(K.COURSES, []),
        weekly: lsGet(K.WEEKLY, {}),
        sentences: lsGet(K.SENTENCES, []),
        sleep: lsGet(K.SLEEP, {})
      }
    };
  }

  function saveDailySnapshot(force) {
    try {
      var snaps = lsGet(K.SNAPS, []);
      var td = todayIso();
      if (!force && snaps.some(function (s) { return s.date === td; })) return;
      var snap = buildSnapshotPayload();
      snaps = snaps.filter(function (s) { return s.date !== td; });
      snaps.unshift(snap);
      snaps = snaps.slice(0, 14);
      lsSet(K.SNAPS, snaps);
    } catch (e) {}
  }

  function openSnapshotModal() {
    var old = $("#v115SnapModal"); if (old) old.remove();
    var snaps = lsGet(K.SNAPS, []);
    var m = document.createElement("div");
    m.id = "v115SnapModal";
    m.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px";
    var rows = snaps.length ? snaps.map(function (s, idx) {
      return '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:6px;background:#f8fafc">' +
        '<div><b style="font-size:13px">' + esc(s.date) + '</b> <span style="font-size:11px;color:#64748b">' + esc((s.at || "").slice(11, 16)) + '</span>' +
        '<div style="font-size:11.5px;color:#475569">打卡 ' + (s.meta ? s.meta.doneDays : 0) + ' 天 · 错题 ' + (s.meta ? s.meta.mistakes : 0) + ' 道 · 考卷 ' + (s.meta ? s.meta.exams : 0) + ' 天</div></div>' +
        '<button type="button" data-v115-rollback="' + idx + '" style="padding:5px 10px;border-radius:8px;border:0;background:#d97706;color:#fff;font-size:11.5px;font-weight:700;cursor:pointer">↩️ 回滚到此日</button></div>';
    }).join("") : '<div style="font-size:12.5px;color:#64748b;padding:12px 0">暂无快照，点下方「立即拍一张快照」保存当前状态。</div>';

    m.innerHTML = '<div style="background:#fff;color:#0f172a;border-radius:16px;max-width:500px;width:100%;max-height:85vh;overflow:auto;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.25)">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:15px">🕒 14天自动快照与误删恢复</b><button type="button" id="v115SnapClose" style="border:0;background:#f1f5f9;width:28px;height:28px;border-radius:999px;cursor:pointer;font-weight:700">✕</button></div>' +
      '<div style="font-size:12px;color:#475569;margin-bottom:10px">系统每天首次打开自动留存 1 份快照（滚动保留近 14 天）。回滚前会自动先备份当前数据防后悔。</div>' +
      '<div style="margin-bottom:10px"><button type="button" id="v115SnapNow" style="padding:6px 12px;border-radius:8px;border:0;background:#0284c7;color:#fff;font-size:12px;font-weight:700;cursor:pointer">📸 立即手动留存快照</button></div>' +
      rows + '</div>';
    document.body.appendChild(m);
    m.onclick = function (e) {
      if (e.target === m || e.target.id === "v115SnapClose") { m.remove(); return; }
      if (e.target.id === "v115SnapNow") { saveDailySnapshot(true); toast("已保存今日最新快照"); openSnapshotModal(); return; }
      var rb = e.target.closest && e.target.closest("[data-v115-rollback]");
      if (rb) {
        var idx = Number(rb.getAttribute("data-v115-rollback"));
        var target = snaps[idx];
        if (!target || !confirm("确定回滚到 " + target.date + " 的快照？回滚后页面将自动刷新。")) return;
        try {
          // Safety snapshot first
          lsSet("kaoyan28_v115_pre_rollback", buildSnapshotPayload());
          if (typeof appState !== "undefined" && target.appStateCore) {
            Object.keys(target.appStateCore).forEach(function (k) { appState[k] = target.appStateCore[k]; });
            if (typeof saveState === "function") saveState();
          }
          if (target.extra) {
            if (target.extra.courses) lsSet(K.COURSES, target.extra.courses);
            if (target.extra.weekly) lsSet(K.WEEKLY, target.extra.weekly);
            if (target.extra.sentences) lsSet(K.SENTENCES, target.extra.sentences);
            if (target.extra.sleep) lsSet(K.SLEEP, target.extra.sleep);
          }
          toast("已回滚到 " + target.date + "，即将刷新...");
          setTimeout(function () { location.reload(); }, 700);
        } catch (err) { toast("回滚失败：" + err.message); }
      }
    };
  }

  function mountSnapshotMenuBtn() {
    var dd = $("#topMoreDropdown");
    if (!dd || $("#btnV115Snaps")) return;
    var imp = $("#btnOpenImport");
    var b = document.createElement("button");
    b.id = "btnV115Snaps";
    b.type = "button";
    b.className = "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 text-xs font-medium text-left transition";
    b.innerHTML = '<span>🕒</span><span>14天自动快照与回滚</span>';
    b.onclick = function () { dd.classList.add("hidden"); openSnapshotModal(); };
    if (imp && imp.parentNode === dd) dd.insertBefore(b, imp.nextSibling);
    else dd.appendChild(b);
  }

  // ==================== 9. Enhanced Reminders (merged into #notifCard) ====================
  function enhanceNotifCard() {
    var card = $("#notifCard");
    if (!card || $("#v115NotifExtra")) return;
    var inner = card.querySelector("div");
    if (!inner) return;
    var opt = lsGet(K.NOTIF_OPT, { review: true, backup: true });
    var box = document.createElement("div");
    box.id = "v115NotifExtra";
    box.className = "pt-2 mt-2 border-t border-slate-200/70 flex flex-wrap items-center gap-3 text-xs text-slate-600";
    box.innerHTML =
      '<label class="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="v115NotifRev" ' + (opt.review ? "checked" : "") + '> 错题/词库复习到期提醒</label>' +
      '<label class="inline-flex items-center gap-1.5 cursor-pointer"><input type="checkbox" id="v115NotifBk" ' + (opt.backup ? "checked" : "") + '> 超 3 天未备份提醒</label>';
    inner.appendChild(box);
  }

  // ==================== Global Event Delegation ====================
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    // 1) Global search category & jump
    var gc = t.closest("[data-v115-gscat]");
    if (gc) { gsCat = gc.getAttribute("data-v115-gscat"); var inp = $("#globalSearchInput"); renderV115GlobalHits(inp ? inp.value : ""); return; }
    var gg = t.closest("[data-v115-gsgo]");
    if (gg) {
      var dest = gg.getAttribute("data-v115-gsgo");
      var sm = $("#globalSearchModal"); if (sm) sm.classList.add("hidden");
      if (dest === "freenote") { var fb = $("#topSwitchFreenote"); if (fb) fb.click(); }
      else if (dest.indexOf("v95:") === 0) {
        var sub = dest.slice(4);
        if (typeof window.openV95Tab === "function") window.openV95Tab(sub);
        else { var nb = $("#v95NavBtn"); if (nb) nb.click(); }
      }
      return;
    }

    // 2) Error analysis subject filter & quick tagging
    var es = t.closest("[data-v115-esub]");
    if (es) { errSubFilter = es.getAttribute("data-v115-esub"); renderErrorAnalysis(); return; }
    var tm = t.closest("[data-v115-tagm]");
    if (tm && typeof appState !== "undefined") {
      var p = tm.getAttribute("data-v115-tagm").split("|");
      var item = (appState.mistakes || []).find(function (x) { return x.id === p[0]; });
      if (item) { item.reason = p[1]; if (typeof saveState === "function") saveState(); renderErrorAnalysis(); toast("已标注错因：" + p[1]); }
      return;
    }

    // 3) Weekly journal save
    if (t.id === "v115WkSave") {
      var wk = getWeekBounds();
      var m = computeWeekMetrics(wk.start, wk.end);
      var all = lsGet(K.WEEKLY, {});
      all[wk.key] = {
        good: ($("#v115WkGood") && $("#v115WkGood").value || "").trim(),
        fix: ($("#v115WkFix") && $("#v115WkFix").value || "").trim(),
        next: ($("#v115WkNext") && $("#v115WkNext").value || "").trim(),
        pct: m.pct, misCnt: m.misCnt, savedAt: new Date().toISOString()
      };
      lsSet(K.WEEKLY, all);
      toast("本周复盘周记已保存！");
      renderWeeklyJournal();
      return;
    }

    // 4) Sleep save
    if (t.id === "v115SleepSave") {
      var d = (typeof appState !== "undefined" && appState.selectedDate) || todayIso();
      var allS = lsGet(K.SLEEP, {});
      allS[d] = { h: ($("#v115SleepH") && $("#v115SleepH").value) || "", wake: ($("#v115Wake") && $("#v115Wake").value) || "" };
      lsSet(K.SLEEP, allS);
      var oldRow = $("#v115SleepRow"); if (oldRow) oldRow.remove();
      enhanceMoodWithSleep();
      toast("已保存今日作息记录");
      return;
    }

    // 5) v115 Hub actions (Courses & Sentences)
    var actEl = t.closest("[data-v115]");
    if (actEl) {
      var act = actEl.getAttribute("data-v115");
      var rerenderHub = function () { if (typeof window.v95RenderHubNow === "function") window.v95RenderHubNow(); };
      if (act === "course-ts") { courseState.sOpen = !courseState.sOpen; if (!courseState.sOpen) courseState.q = ""; rerenderHub(); }
      else if (act === "course-clrq") { courseState.q = ""; rerenderHub(); }
      else if (act === "course-all") { courseState.allOpen = !courseState.allOpen; rerenderHub(); }
      else if (act.indexOf("csub:") === 0) { courseState.sub = act.slice(5); rerenderHub(); }
      else if (act === "course-add") {
        var nm = prompt("输入新教材或网课名称（如：张宇1000题 / 信号强化班）：");
        if (!nm || !nm.trim()) return;
        var sb = prompt("所属科目（西大844信号 / 考研数学二 / 考研英语 / 考研政治）：", "西大844信号") || "西大844信号";
        var cs = getCourses();
        cs.unshift({ id: "c_" + Date.now(), sub: sb.trim(), name: nm.trim(), chapters: [{ id: "ch_" + Date.now(), name: "第1章", s: [0,0,0,0] }] });
        lsSet(K.COURSES, cs); rerenderHub(); toast("已添加资料：" + nm.trim());
      }
      else if (act.indexOf("ch-add:") === 0) {
        var cid = act.slice(7);
        var chn = prompt("输入新章节名称：");
        if (!chn || !chn.trim()) return;
        var cs2 = getCourses();
        var bk = cs2.find(function (x) { return x.id === cid; });
        if (bk) { bk.chapters.push({ id: "ch_" + Date.now(), name: chn.trim(), s: [0,0,0,0] }); lsSet(K.COURSES, cs2); rerenderHub(); }
      }
      else if (act.indexOf("course-del:") === 0) {
        if (!confirm("确定删除这本教材/网课进度？")) return;
        var did = act.slice(11);
        lsSet(K.COURSES, getCourses().filter(function (x) { return x.id !== did; })); rerenderHub();
      }
      else if (act.indexOf("cstep:") === 0) {
        var sp = act.slice(6).split("|");
        var cs3 = getCourses();
        var cObj = cs3.find(function (x) { return x.id === sp[0]; });
        var chObj = cObj && (cObj.chapters || []).find(function (x) { return x.id === sp[1]; });
        if (chObj) {
          chObj.s = chObj.s || [0,0,0,0];
          chObj.s[Number(sp[2])] = chObj.s[Number(sp[2])] ? 0 : 1;
          lsSet(K.COURSES, cs3); rerenderHub();
        }
      }
      else if (act === "sent-ts") { sentState.sOpen = !sentState.sOpen; if (!sentState.sOpen) sentState.q = ""; rerenderHub(); }
      else if (act === "sent-clrq") { sentState.q = ""; rerenderHub(); }
      else if (act === "sent-all") { sentState.allOpen = !sentState.allOpen; rerenderHub(); }
      else if (act.indexOf("sflt:") === 0) { sentState.filter = act.slice(5); rerenderHub(); }
      else if (act === "sent-add") {
        var en = prompt("粘贴真题英文长难句：");
        if (!en || !en.trim()) return;
        var src = prompt("来源（如：2023 Text 2，可选）：", "真题精读") || "真题精读";
        var st = prompt("结构拆解（主干/从句，可选）：", "") || "";
        var zh = prompt("中文译文（可选）：", "") || "";
        var wRaw = prompt("难词（可选，格式：词:释义，逗号分隔，如 stifle:扼杀, foster:促进）：", "") || "";
        var words = wRaw.split(/[,，]+/).map(function (x) {
          var kv = x.trim().split(/[:：]/);
          return kv[0] ? { w: kv[0].trim(), m: (kv[1] || "").trim() } : null;
        }).filter(Boolean);
        var sl = getSentences();
        sl.unshift({ id: "s_" + Date.now(), source: src.trim(), en: en.trim(), struct: st.trim(), zh: zh.trim(), words: words, mastered: false });
        lsSet(K.SENTENCES, sl); rerenderHub(); toast("已加入长难句库");
      }
      else if (act.indexOf("sent-speak:") === 0) {
        var sid = act.slice(11);
        var so = getSentences().find(function (x) { return x.id === sid; });
        if (so) speakEn(so.en);
      }
      else if (act.indexOf("sent-toggle:") === 0) {
        var sid2 = act.slice(12);
        var sl2 = getSentences();
        var so2 = sl2.find(function (x) { return x.id === sid2; });
        if (so2) { so2.mastered = !so2.mastered; lsSet(K.SENTENCES, sl2); rerenderHub(); }
      }
      else if (act.indexOf("sent-del:") === 0) {
        if (!confirm("确定删除这条长难句？")) return;
        var sid3 = act.slice(9);
        lsSet(K.SENTENCES, getSentences().filter(function (x) { return x.id !== sid3; })); rerenderHub();
      }
      else if (act.indexOf("add-vocab:") === 0) {
        var wp = act.slice(10).split("|");
        var cw = lsGet(K.CUSTOM_VOCAB, []);
        if (!cw.some(function (x) { return String(x.w).toLowerCase() === wp[0].toLowerCase(); })) {
          cw.unshift({ w: wp[0], m: wp[1] || "长难句生词" });
          lsSet(K.CUSTOM_VOCAB, cw);
          injectCustomVocabIntoPool();
          toast("已将「" + wp[0] + "」加入 6026 词库！");
        } else {
          toast("「" + wp[0] + "」已在词库中");
        }
      }
    }
  });

  // Attach mistake reason when user clicks Add Mistake button
  document.addEventListener("click", function (e) {
    if (e.target && (e.target.id === "btnAddMistake" || (e.target.closest && e.target.closest("#btnAddMistake")))) {
      var rVal = ($("#v115MistakeReason") && $("#v115MistakeReason").value) || "";
      if (!rVal) return;
      setTimeout(function () {
        if (typeof appState !== "undefined" && Array.isArray(appState.mistakes) && appState.mistakes[0] && !appState.mistakes[0].reason) {
          appState.mistakes[0].reason = rVal;
          if (typeof saveState === "function") saveState();
          renderErrorAnalysis();
        }
      }, 80);
    }
  });

  // Search inputs inside Courses & Sentences + Global Search hook
  document.addEventListener("input", function (e) {
    var t = e.target; if (!t) return;
    if (t.id === "globalSearchInput") {
      setTimeout(function () { renderV115GlobalHits(t.value); }, 30);
    } else if (t.id === "v115CourseQ" && !e.isComposing) {
      courseState.q = t.value;
      clearTimeout(window._v115CTimer);
      window._v115CTimer = setTimeout(function () {
        if (typeof window.v95RenderHubNow === "function") window.v95RenderHubNow();
        var el = $("#v115CourseQ"); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (er) {} }
      }, 220);
    } else if (t.id === "v115SentQ" && !e.isComposing) {
      sentState.q = t.value;
      clearTimeout(window._v115STimer);
      window._v115STimer = setTimeout(function () {
        if (typeof window.v95RenderHubNow === "function") window.v95RenderHubNow();
        var el = $("#v115SentQ"); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (er) {} }
      }, 220);
    }
  });

  document.addEventListener("change", function (e) {
    var t = e.target; if (!t) return;
    if (t.id === "v115NotifRev" || t.id === "v115NotifBk") {
      lsSet(K.NOTIF_OPT, {
        review: !!($("#v115NotifRev") && $("#v115NotifRev").checked),
        backup: !!($("#v115NotifBk") && $("#v115NotifBk").checked)
      });
      toast("提醒偏好已保存");
    }
  });

  function boot() {
    injectV115Style();
    injectCustomVocabIntoPool();
    ensureGlobalSearchObserver();
    saveDailySnapshot(false);
    mountSnapshotMenuBtn();
    ensureErrorReasonUI();
    renderWeeklyJournal();
    enhanceMoodWithSleep();
    enhanceNotifCard();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  function runLightChecks() {
    mountSnapshotMenuBtn();
    ensureErrorReasonUI();
    enhanceMoodWithSleep();
    enhanceNotifCard();
  }
  setInterval(function () {
    if (document.hidden) return;
    runLightChecks();
  }, 12000);
  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest(".tab-btn, .mobile-tab-btn")) {
      setTimeout(runLightChecks, 180);
    }
  });
  window.addEventListener("freenotes-changed", function () {
    const input = $("#globalSearchInput");
    if (input?.value.trim() && input.getClientRects().length) refreshFreeNoteCache();
  });
  document.addEventListener("focusin", function (event) {
    if (event.target.id === "globalSearchInput") refreshFreeNoteCache();
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && document.activeElement?.id === "globalSearchInput") refreshFreeNoteCache();
  });
})();
