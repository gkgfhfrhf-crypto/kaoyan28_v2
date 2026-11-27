/* v123-plan-import.js — External Plan Upload, Smart Parsing, Free-Slot Allocation & Live Schedule Editor (v125) */
(function () {
  if (window.__v123PlanImportInit) return;
  window.__v123PlanImportInit = true;

  var BATCH_KEY = "kaoyan28_v123_import_batches";
  var previewItems = [];
  var lastText = "";
  var resultFilterMode = "recent"; // "recent" | "all"
  var lastCommittedDates = [];

  var st = document.createElement("style");
  st.id = "v123-plan-import-css";
  st.textContent = [
    ".v123-card { background:#FFFFFF; border:1px solid #E2E8F0; border-radius:16px; padding:16px; }",
    ".v123-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }",
    ".v123-input, .v123-select, .v123-textarea {",
    "  border:1px solid #CBD5E1; border-radius:10px; background:#FFFFFF; color:#0F172A; font-size:12px; padding:6px 10px;",
    "}",
    ".v123-textarea { width:100%; min-height:110px; font-family:ui-monospace,Menlo,Consolas,monospace; line-height:1.55; resize:vertical; }",
    ".v123-btn {",
    "  padding:6px 11px; border-radius:10px; border:1px solid #CBD5E1; background:#FFFFFF; color:#334155;",
    "  font-size:11.5px; font-weight:700; cursor:pointer; white-space:nowrap;",
    "}",
    ".v123-btn:hover { background:#F1F5F9; }",
    ".v123-btn-primary { background:#0284C7; border-color:#0284C7; color:#FFFFFF; }",
    ".v123-btn-primary:hover { opacity:0.92; background:#0284C7; }",
    ".v123-btn-ok { background:#059669; border-color:#059669; color:#FFFFFF; }",
    ".v123-btn-ok:hover { opacity:0.92; background:#059669; }",
    ".v123-btn-danger { background:#FEF2F2; border-color:#FCA5A5; color:#B91C1C; }",
    ".v123-tbl-wrap { overflow-x:auto; border:1px solid #E2E8F0; border-radius:12px; margin-top:10px; }",
    ".v123-tbl { width:100%; border-collapse:collapse; font-size:12px; }",
    ".v123-tbl th, .v123-tbl td { padding:7px 8px; border-bottom:1px solid #F1F5F9; text-align:left; vertical-align:middle; }",
    ".v123-tbl th { background:#F8FAFC; color:#475569; font-weight:700; white-space:nowrap; }",
    ".v123-badge { display:inline-block; padding:2px 7px; border-radius:999px; font-size:10.5px; font-weight:700; white-space:nowrap; }",
    ".v123-b-auto { background:#E0F2FE; color:#0369A1; }",
    ".v123-b-ok { background:#DCFCE7; color:#15803D; }",
    ".v123-b-warn { background:#FEE2E2; color:#B91C1C; }",
    ".v123-b-plan { background:#F1F5F9; color:#475569; }",
    ".v123-day-card { border:1px solid #CBD5E1; border-radius:14px; padding:12px; background:#F8FAFC; }",
    ".v123-plan-ref { display:flex; flex-wrap:wrap; align-items:center; gap:6px; padding:5px 9px; border-radius:8px; background:#FFFFFF; border:1px dashed #CBD5E1; font-size:11.5px; color:#64748B; }",
    ".v123-edit-item { display:flex; flex-wrap:wrap; align-items:center; gap:6px; padding:8px 10px; border-radius:10px; background:#FFFFFF; border:1.5px solid #BAE6FD; }",
    ".v123-edit-item.is-warn { border-color:#F87171; background:#FFF5F5; }",
    "html.dark-mode .v123-card { background:#1E293B !important; border-color:#334155 !important; color:#E2E8F0 !important; }",
    "html.dark-mode .v123-input, html.dark-mode .v123-select, html.dark-mode .v123-textarea { background:#0F172A !important; border-color:#475569 !important; color:#F8FAFC !important; }",
    "html.dark-mode .v123-btn { background:#0F172A !important; border-color:#475569 !important; color:#E2E8F0 !important; }",
    "html.dark-mode .v123-btn-primary { background:#0284C7 !important; border-color:#0284C7 !important; color:#FFFFFF !important; }",
    "html.dark-mode .v123-btn-ok { background:#059669 !important; border-color:#059669 !important; color:#FFFFFF !important; }",
    "html.dark-mode .v123-tbl-wrap { border-color:#334155 !important; }",
    "html.dark-mode .v123-tbl th { background:#0F172A !important; color:#94A3B8 !important; }",
    "html.dark-mode .v123-tbl td { border-color:#334155 !important; }",
    "html.dark-mode .v123-day-card { background:#0F172A !important; border-color:#334155 !important; }",
    "html.dark-mode .v123-plan-ref { background:#1E293B !important; border-color:#475569 !important; color:#94A3B8 !important; }",
    "html.dark-mode .v123-edit-item { background:#1E293B !important; border-color:#0369A1 !important; }",
    "html.dark-mode .v123-edit-item.is-warn { background:rgba(127,29,29,0.28) !important; border-color:#EF4444 !important; }"
  ].join("\n");
  document.head.appendChild(st);

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function pad2(n) { return String(n).padStart(2, "0"); }

  function fmtHm(m) {
    return pad2(Math.floor(m / 60)) + ":" + pad2(m % 60);
  }

  function addDaysIso(iso, delta) {
    var parts = String(iso || "").split("-").map(Number);
    if (parts.length !== 3 || isNaN(parts[0])) {
      var now = new Date();
      now.setDate(now.getDate() + delta);
      return now.getFullYear() + "-" + pad2(now.getMonth() + 1) + "-" + pad2(now.getDate());
    }
    var d = new Date(parts[0], parts[1] - 1, parts[2] + delta);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function defaultStartDate() {
    try {
      if (typeof appState !== "undefined" && appState && appState.selectedDate) return appState.selectedDate;
      if (typeof getRealTodayIso === "function") return getRealTodayIso();
    } catch (e) {}
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function parseRangesLocal(str) {
    if (!str) return [];
    var out = [];
    var re = /(\d{1,2}):(\d{2})\s*[-~–—]\s*(\d{1,2}):(\d{2})/g;
    var m;
    while ((m = re.exec(String(str))) !== null) {
      var s = (+m[1]) * 60 + (+m[2]);
      var e = (+m[3]) * 60 + (+m[4]);
      if (e > s && s >= 0 && e <= 1440) out.push({ s: s, e: e });
    }
    return out;
  }

  function firstStartMin(rangeStr) {
    var rs = parseRangesLocal(rangeStr);
    return rs.length ? rs[0].s : 9999;
  }

  function inferSubject(text) {
    var t = String(text || "");
    if (/信号|844|拉普拉斯|傅里叶|卷积|z变换|系统函数|微分方程/i.test(t)) return "西大844信号与系统";
    if (/数学|高数|线代|概率|严选题|660|880|微积分|积分|泰勒|矩阵|武忠祥|李永乐/i.test(t)) return "考研数学";
    if (/英语|单词|词汇|阅读|长难句|作文|完形|翻译|四级|六级|真题阅读/i.test(t)) return "考研英语";
    if (/政治|肖秀荣|1000题|马原|毛中特|史纲|思修|腿姐|徐涛/i.test(t)) return "考研政治";
    if (/电路|复试|邱关源/i.test(t)) return "复试电路";
    return "计划导入";
  }

  function normalizeDateToken(tok, baseYear) {
    if (!tok) return null;
    var m1 = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(tok.trim());
    if (m1) return m1[1] + "-" + pad2(m1[2]) + "-" + pad2(m1[3]);
    var m2 = /^(\d{1,2})[-/.月](\d{1,2})日?$/.exec(tok.trim());
    if (m2) return String(baseYear) + "-" + pad2(m2[1]) + "-" + pad2(m2[2]);
    return null;
  }

  function parseDurationMinutes(text, defaultMin) {
    var mH = /(\d+(?:\.\d+)?)\s*(?:h|小时|时)/i.exec(text);
    if (mH) return Math.max(15, Math.min(360, Math.round(parseFloat(mH[1]) * 60)));
    var mM = /(\d+)\s*(?:m|min|分钟|分)/i.exec(text);
    if (mM) return Math.max(15, Math.min(360, parseInt(mM[1], 10)));
    return defaultMin;
  }

  function getBusyIntervalsForDate(dateIso, extraByDate, excludeCustomId) {
    var busy = [];
    try {
      var rec = (typeof SCHEDULE_MAP !== "undefined" && SCHEDULE_MAP) ? SCHEDULE_MAP[dateIso] : null;
      var skipped = (typeof appState !== "undefined" && appState && appState.skippedTasks && Array.isArray(appState.skippedTasks[dateIso]))
        ? appState.skippedTasks[dateIso] : [];
      if (rec && Array.isArray(rec.tasks)) {
        rec.tasks.forEach(function (t) {
          if (skipped.indexOf(t.id) !== -1) return;
          parseRangesLocal(t.time_range).forEach(function (r) { busy.push(r); });
        });
      }
      var cts = (typeof appState !== "undefined" && appState && appState.customTasks && Array.isArray(appState.customTasks[dateIso]))
        ? appState.customTasks[dateIso] : [];
      cts.forEach(function (ct) {
        if (ct.done || (excludeCustomId && ct.id === excludeCustomId)) return;
        parseRangesLocal(ct.timeRange).forEach(function (r) { busy.push(r); });
      });
    } catch (e) {}
    if (extraByDate && extraByDate[dateIso]) {
      extraByDate[dateIso].forEach(function (r) { busy.push(r); });
    }
    busy.sort(function (a, b) { return a.s - b.s; });
    return busy;
  }

  function findFreeSlot(dateIso, durMin, winStart, winEnd, extraByDate, excludeCustomId) {
    var busy = getBusyIntervalsForDate(dateIso, extraByDate, excludeCustomId);
    var cur = winStart;
    for (var i = 0; i < busy.length; i++) {
      var b = busy[i];
      if (b.e <= cur) continue;
      if (b.s - cur >= durMin) return { s: cur, e: cur + durMin };
      cur = Math.max(cur, b.e);
      if (cur >= winEnd) break;
    }
    if (winEnd - cur >= durMin) return { s: cur, e: cur + durMin };
    return null;
  }

  function hasOverlap(dateIso, rangeStr, extraByDate, excludeCustomId) {
    var rs = parseRangesLocal(rangeStr);
    if (!rs.length) return false;
    var busy = getBusyIntervalsForDate(dateIso, extraByDate, excludeCustomId);
    return rs.some(function (r) {
      return busy.some(function (b) { return Math.max(r.s, b.s) < Math.min(r.e, b.e); });
    });
  }

  function parseCsvLine(line) {
    var out = [], cur = "", inQ = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if ((ch === ',' || ch === '\t' || ch === '，') && !inQ) {
        out.push(cur.trim()); cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function parsePlanText(raw, opts) {
    raw = String(raw || "").replace(/^\uFEFF/, "").trim();
    if (!raw) return [];
    var baseYear = Number(String(opts.startDate || defaultStartDate()).slice(0, 4)) || new Date().getFullYear();
    var items = [];

    if (raw.charAt(0) === "[" || raw.charAt(0) === "{") {
      try {
        var parsed = JSON.parse(raw);
        var arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.items) ? parsed.items : (Array.isArray(parsed.tasks) ? parsed.tasks : []));
        if (arr.length) {
          arr.forEach(function (o) {
            if (!o || typeof o !== "object") return;
            var title = String(o.title || o.task || o.name || o.content || "").trim();
            if (!title) return;
            var d = normalizeDateToken(o.date || o.day || "", baseYear);
            var tr = String(o.timeRange || o.time_range || o.time || "").trim();
            var subj = String(o.subject || "").trim() || inferSubject(title);
            var dur = o.minutes ? Number(o.minutes) : (o.hours ? Math.round(Number(o.hours) * 60) : parseDurationMinutes(String(o.duration || ""), opts.defaultMin));
            items.push({ date: d, timeRange: tr, subject: subj, title: title, durMin: dur || opts.defaultMin });
          });
          return assignMissingDatesAndSlots(items, opts);
        }
      } catch (e) {}
    }

    var lines = raw.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    lines.forEach(function (line) {
      if (/^\|?[\s:-]+\|[\s|:-]*$/.test(line)) return;
      if (/^(日期|date)\s*[,，\t|]/i.test(line)) return;

      var clean = line.replace(/^[-*•]\s+/, "").replace(/^\d+[\.、\)]\s+/, "");
      var cols = null;
      if (clean.indexOf("|") !== -1) {
        cols = clean.replace(/^\||\|$/g, "").split("|").map(function (x) { return x.trim(); }).filter(Boolean);
      } else if (/[,，\t]/.test(clean)) {
        cols = parseCsvLine(clean);
      }

      var date = null, timeRange = "", subject = "", title = "", durMin = opts.defaultMin;
      if (cols && cols.length >= 2) {
        var leftover = [];
        cols.forEach(function (c) {
          if (!c) return;
          if (!date) {
            var nd = normalizeDateToken(c, baseYear);
            if (nd) { date = nd; return; }
          }
          if (!timeRange && parseRangesLocal(c).length) { timeRange = c; return; }
          if (/^\d+(?:\.\d+)?\s*(?:h|小时|时|m|min|分钟|分)$/i.test(c)) {
            durMin = parseDurationMinutes(c, opts.defaultMin); return;
          }
          if (!subject && /^(考研数学|数学|高数|线代|西大844信号与系统|西大844信号|信号|844|考研英语|英语|考研政治|政治|复试电路|电路|专业课|临时事务)$/.test(c)) {
            subject = inferSubject(c); return;
          }
          leftover.push(c);
        });
        title = leftover.join(" · ").trim();
      } else {
        var dm = clean.match(/(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}|\d{1,2}月\d{1,2}日?)/);
        if (dm) { date = normalizeDateToken(dm[1], baseYear); clean = clean.replace(dm[0], " "); }
        var tm = clean.match(/(\d{1,2}:\d{2}\s*[-~–—]\s*\d{1,2}:\d{2})/);
        if (tm) { timeRange = tm[1].replace(/\s+/g, ""); clean = clean.replace(tm[0], " "); }
        durMin = parseDurationMinutes(clean, opts.defaultMin);
        title = clean.replace(/\s+/g, " ").trim();
      }

      if (!title) return;
      if (!subject) subject = inferSubject(title);
      items.push({ date: date, timeRange: timeRange, subject: subject, title: title, durMin: durMin });
    });

    return assignMissingDatesAndSlots(items, opts);
  }

  function assignMissingDatesAndSlots(items, opts) {
    var winStart = parseRangesLocal(opts.windowRange || "07:00-22:30")[0];
    var wS = winStart ? winStart.s : 420;
    var wE = winStart ? winStart.e : 1350;
    var curDate = opts.startDate || defaultStartDate();
    var perDayLimit = Math.max(1, Number(opts.perDayLimit) || 3);
    var undatedCountOnDay = 0;
    var extraByDate = {};

    return items.map(function (it, idx) {
      var d = it.date;
      if (!d) {
        if (undatedCountOnDay >= perDayLimit) { curDate = addDaysIso(curDate, 1); undatedCountOnDay = 0; }
        d = curDate;
        undatedCountOnDay++;
      }

      var status = "ok";
      var tr = it.timeRange;
      if (tr && parseRangesLocal(tr).length) {
        status = hasOverlap(d, tr, extraByDate) ? "conflict" : "ok";
      } else {
        var slot = findFreeSlot(d, it.durMin, wS, wE, extraByDate);
        if (slot) { tr = fmtHm(slot.s) + "-" + fmtHm(slot.e); status = "auto"; }
        else { tr = ""; status = "full"; }
      }

      if (tr) {
        if (!extraByDate[d]) extraByDate[d] = [];
        parseRangesLocal(tr).forEach(function (r) { extraByDate[d].push(r); });
      }

      return {
        uid: "imp_" + Date.now() + "_" + idx,
        date: d, timeRange: tr, subject: it.subject, title: it.title, durMin: it.durMin, status: status
      };
    });
  }

  function loadBatches() {
    try {
      var arr = JSON.parse(localStorage.getItem(BATCH_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }

  function saveBatches(arr) {
    try { localStorage.setItem(BATCH_KEY, JSON.stringify(arr.slice(0, 12))); } catch (e) {}
  }

  var COURSES_KEY = "kaoyan28_v115_courses";
  var syncCoursesChecked = true;

  function normCourseSub(sub) {
    var s = String(sub || "");
    if (/信号|844/.test(s)) return "西大844信号";
    if (/数学/.test(s)) return "考研数学二";
    if (/英语/.test(s)) return "考研英语";
    if (/政治/.test(s)) return "考研政治";
    if (/电路|复试/.test(s)) return "复试电路";
    return s || "导入资料";
  }

  function extractBookAndChapter(it) {
    var rawTitle = String(it.title || "").trim();
    var sub = normCourseSub(it.subject);
    var bookName = "";
    var chapterName = rawTitle;

    // 1) Explicit 《书名》
    var bm = rawTitle.match(/《([^》]{2,30})》/);
    if (bm) {
      bookName = "《" + bm[1].trim() + "》";
      var rest = rawTitle.replace(bm[0], "").replace(/^[\s·\-:：,，]+/, "").trim();
      chapterName = rest || rawTitle;
    } else {
      // 2) Match known book keywords or fallback to subject import group
      var kwMap = [
        [/基础讲义/, "西大844信号 · 基础讲义（P1-P301）"],
        [/强化讲义/, "西大844信号 · 27强化讲义 & 强化习题（专题1-18）"],
        [/27基础习题|基础习题/, "西大844信号 · 27基础习题集（Ch.1-7）"],
        [/吴大正/, "吴大正《信号与线性系统分析》第5版"],
        [/严选题|高数基础篇/, "武忠祥《高数基础篇》+《严选题》（Ch.1-9）"],
        [/高数辅导讲义|330题|十七堂课/, "《高数辅导讲义》+《330题》+《十七堂课》"],
        [/线代辅导讲义|李永乐/, "李永乐《线代辅导讲义》（Ch.1-6）"],
        [/660题|660/, "《660题》数二选填专项"],
        [/880题|880/, "《880题》习题册"],
        [/1800题|1800/, "《1800题》习题册"],
        [/1000题|肖秀荣/, "肖秀荣《1000题》"]
      ];
      for (var i = 0; i < kwMap.length; i++) {
        if (kwMap[i][0].test(rawTitle)) { bookName = kwMap[i][1]; break; }
      }
      if (!bookName) bookName = sub + " · 导入计划资料";
    }
    return { sub: sub, bookName: bookName, chapterName: chapterName.slice(0, 60) };
  }

  function syncItemsToCourses(items, batchId) {
    var list = [];
    try {
      var raw = JSON.parse(localStorage.getItem(COURSES_KEY) || "null");
      if (Array.isArray(raw)) list = raw;
    } catch (e) {}
    var addedChapters = 0;
    var addedBooks = 0;

    items.forEach(function (it, idx) {
      if (!it || !it.title) return;
      var info = extractBookAndChapter(it);
      var target = list.find(function (c) {
        return c && (c.name === info.bookName || (info.bookName.indexOf("《") === 0 && c.name && c.name.indexOf(info.bookName) !== -1));
      });
      if (!target) {
        target = {
          id: "c_imp_" + Date.now() + "_" + idx,
          sub: info.sub,
          name: info.bookName,
          batchId: batchId,
          chapters: []
        };
        list.push(target);
        addedBooks++;
      }
      if (!Array.isArray(target.chapters)) target.chapters = [];
      var dup = target.chapters.some(function (ch) {
        return ch && String(ch.name || "").trim() === info.chapterName;
      });
      if (!dup) {
        target.chapters.push({
          id: "ch_imp_" + Date.now() + "_" + idx,
          name: info.chapterName,
          batchId: batchId,
          sourceTaskId: it.taskId || (batchId + "_" + idx),
          s: [0, 0, 0, 0]
        });
        addedChapters++;
      }
    });

    if (addedChapters > 0 || addedBooks > 0) {
      try { localStorage.setItem(COURSES_KEY, JSON.stringify(list)); } catch (e) {}
    }
    return { addedBooks: addedBooks, addedChapters: addedChapters };
  }

  function removeTaskFromCourses(taskId, fallbackTitle) {
    if (!taskId && !fallbackTitle) return 0;
    var removed = 0;
    try {
      var list = JSON.parse(localStorage.getItem(COURSES_KEY) || "null");
      if (!Array.isArray(list)) return 0;
      var next = [];
      list.forEach(function (c) {
        if (!c) return;
        if (Array.isArray(c.chapters)) {
          var before = c.chapters.length;
          c.chapters = c.chapters.filter(function (ch) {
            if (!ch) return false;
            if (taskId && ch.sourceTaskId === taskId) { removed++; return false; }
            if (!ch.sourceTaskId && ch.batchId && fallbackTitle && String(ch.name || "").trim() === String(fallbackTitle).trim()) {
              removed++; return false;
            }
            return true;
          });
        }
        var isAutoCourse = Boolean(c.batchId) || String(c.id || "").indexOf("c_imp_") === 0;
        if (isAutoCourse && (!c.chapters || !c.chapters.length)) return;
        next.push(c);
      });
      if (removed > 0 || next.length !== list.length) {
        localStorage.setItem(COURSES_KEY, JSON.stringify(next));
      }
    } catch (e) {}
    return removed;
  }

  function undoBatchFromCourses(batchId) {
    try {
      var list = JSON.parse(localStorage.getItem(COURSES_KEY) || "null");
      if (!Array.isArray(list)) return;
      var changed = false;
      var next = [];
      list.forEach(function (c) {
        if (!c) return;
        if (Array.isArray(c.chapters)) {
          var before = c.chapters.length;
          c.chapters = c.chapters.filter(function (ch) {
            return ch && ch.batchId !== batchId;
          });
          if (c.chapters.length !== before) changed = true;
        }
        var isAutoCourse = (c.batchId === batchId) || String(c.id || "").indexOf("c_imp_") === 0;
        if (isAutoCourse && (!c.chapters || !c.chapters.length)) {
          changed = true;
          return;
        }
        next.push(c);
      });
      if (changed) localStorage.setItem(COURSES_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  function syncAppUI() {
    try { if (typeof saveState === "function") saveState(); } catch (err) {}
    try { if (typeof renderMiniCalendar === "function") renderMiniCalendar(); } catch (err) {}
    try { if (typeof renderTodayView === "function") renderTodayView(); } catch (err) {}
    try { if (typeof liveTick === "function") liveTick(); } catch (err) {}
  }

  function toast(msg) {
    if (typeof window.showToast === "function") window.showToast(msg);
  }

  function refreshHost() {
    if (typeof window.v95RenderHubNow === "function") window.v95RenderHubNow();
  }

  function collectScheduleResultDates() {
    var cts = (typeof appState !== "undefined" && appState && appState.customTasks) ? appState.customTasks : {};
    var allDates = Object.keys(cts).filter(function (d) {
      return Array.isArray(cts[d]) && cts[d].length > 0;
    }).sort();
    if (resultFilterMode === "recent" && lastCommittedDates.length) {
      var recent = lastCommittedDates.filter(function (d) { return allDates.indexOf(d) !== -1; }).sort();
      if (recent.length) return { dates: recent, totalDates: allDates.length };
    }
    return { dates: allDates, totalDates: allDates.length };
  }

  function renderPostImportScheduleEditor() {
    var info = collectScheduleResultDates();
    var dates = info.dates;
    var h = '<div class="v123-card" style="margin-top:12px;display:flex;flex-direction:column;gap:10px">';
    h += '<div class="v123-row" style="justify-content:space-between">' +
         '<div><h3 style="font-size:14.5px;font-weight:800;margin:0">📅 已写入排期结果预览与自由编辑</h3>' +
         '<p style="font-size:11.5px;color:#64748B;margin:2px 0 0">按天对照当天主计划查看最终时间轴，可直接改日期、改时段、重算空闲档、增删条目，改动实时同步到打卡主页。</p></div>' +
         '<div class="v123-row">' +
         (lastCommittedDates.length ? '<button type="button" id="v123FilterRecent" class="v123-btn ' + (resultFilterMode === "recent" ? "v123-btn-primary" : "") + '">本次导入 (' + lastCommittedDates.length + '天)</button>' : '') +
         '<button type="button" id="v123FilterAll" class="v123-btn ' + (resultFilterMode === "all" || !lastCommittedDates.length ? "v123-btn-primary" : "") + '">全部排期 (' + info.totalDates + '天)</button>' +
         '<button type="button" id="v123AddManualItem" class="v123-btn v123-btn-ok">+ 手动新增一条</button>' +
         '</div></div>';

    if (!dates.length) {
      h += '<p style="font-size:12px;color:#94A3B8;margin:4px 0">当前还没有外部导入或自定义的排期安排。上方解析并点击「确认写入日程」后，这里会自动展示每天的完整排期结果并支持随时自由修改。</p></div>';
      return h;
    }

    dates.forEach(function (d) {
      var rec = (typeof SCHEDULE_MAP !== "undefined" && SCHEDULE_MAP) ? SCHEDULE_MAP[d] : null;
      var skipped = (typeof appState !== "undefined" && appState && appState.skippedTasks && Array.isArray(appState.skippedTasks[d])) ? appState.skippedTasks[d] : [];
      var planTasks = (rec && Array.isArray(rec.tasks)) ? rec.tasks.filter(function (t) { return skipped.indexOf(t.id) === -1; }) : [];
      var customList = ((appState && appState.customTasks && appState.customTasks[d]) || []).slice().sort(function (a, b) {
        return firstStartMin(a.timeRange) - firstStartMin(b.timeRange);
      });

      h += '<div class="v123-day-card" style="display:flex;flex-direction:column;gap:8px">';
      h += '<div class="v123-row" style="justify-content:space-between">' +
           '<div class="v123-row"><strong style="font-size:13px">' + esc(d) + '</strong>' +
           '<span class="v123-badge v123-b-plan">内置主计划 ' + planTasks.length + ' 项</span>' +
           '<span class="v123-badge v123-b-auto">已排导入/自定义 ' + customList.length + ' 项</span></div>' +
           '<button type="button" class="v123-btn" data-v123-goto-day="' + esc(d) + '">前往当天打卡页 →</button>' +
           '</div>';

      if (planTasks.length) {
        h += '<div style="display:flex;flex-direction:column;gap:4px">';
        planTasks.forEach(function (pt) {
          h += '<div class="v123-plan-ref"><span class="v123-badge v123-b-plan">主计划</span>' +
               '<span style="font-family:ui-monospace,monospace;font-weight:700">' + esc(pt.time_range || "全天") + '</span>' +
               '<span>' + esc(pt.subject || "") + ' · ' + esc(pt.title || "") + '</span></div>';
        });
        h += '</div>';
      }

      customList.forEach(function (ct) {
        var warn = !ct.done && ct.timeRange && hasOverlap(d, ct.timeRange, null, ct.id);
        h += '<div class="v123-edit-item ' + (warn ? "is-warn" : "") + '" data-v123-live-row="' + esc(ct.id) + '" data-v123-live-date="' + esc(d) + '">' +
             '<input type="date" class="v123-input" data-v123-live-f="date" value="' + esc(d) + '" style="width:124px" />' +
             '<input type="text" autocomplete="off" class="v123-input" data-v123-live-f="timeRange" value="' + esc(ct.timeRange || "") + '" placeholder="如 19:00-20:30" style="width:116px" />' +
             '<input type="text" autocomplete="off" class="v123-input" data-v123-live-f="subject" value="' + esc(ct.subject || "") + '" style="width:110px" />' +
             '<input type="text" autocomplete="off" class="v123-input" data-v123-live-f="title" value="' + esc(ct.title || "") + '" style="flex:1 1 160px;min-width:140px" />' +
             (warn ? '<span class="v123-badge v123-b-warn">⚠ 与当天重叠</span>' : '<span class="v123-badge v123-b-ok">✅ 无冲突</span>') +
             '<button type="button" class="v123-btn" data-v123-live-auto="' + esc(ct.id) + '" data-v123-live-date="' + esc(d) + '" title="按当天空闲时段自动重新分配">✨ 重算时段</button>' +
             '<button type="button" class="v123-btn v123-btn-primary" data-v123-live-save="' + esc(ct.id) + '" data-v123-live-date="' + esc(d) + '">保存</button>' +
             '<button type="button" class="v123-btn v123-btn-danger" data-v123-live-del="' + esc(ct.id) + '" data-v123-live-date="' + esc(d) + '">删</button>' +
             '</div>';
      });
      h += '</div>';
    });

    h += '</div>';
    return h;
  }

  window.v123RenderPlanImport = function () {
    var startD = defaultStartDate();
    var batches = loadBatches();
    var h = '<div class="v123-card" style="display:flex;flex-direction:column;gap:12px">';
    h += '<div class="v123-row" style="justify-content:space-between">';
    h += '<div><h3 style="font-size:15px;font-weight:800;margin:0">📥 外部计划安排导入与智能时段分配</h3>' +
         '<p style="font-size:11.5px;color:#64748B;margin:3px 0 0">支持上传 CSV / TXT / Markdown / JSON 文件或直接粘贴清单；未写时段时自动避开已有日程分配空闲时间段。</p></div>';
    h += '<div class="v123-row">' +
         '<button type="button" id="v123BtnTpl" class="v123-btn">📄 下载CSV模板</button>' +
         '<button type="button" id="v123BtnAiPrompt" class="v123-btn">📋 复制AI排期提示词</button>' +
         '</div></div>';

    h += '<div class="v123-row">' +
         '<label class="v123-btn v123-btn-primary" style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">📂 上传计划文件 (.csv/.txt/.md/.json)<input type="file" id="v123PlanFile" accept=".csv,.txt,.md,.json" style="display:none" /></label>' +
         '<button type="button" id="v123BtnSample" class="v123-btn">填入示例</button>' +
         '<button type="button" id="v123BtnClearText" class="v123-btn">清空</button>' +
         '</div>';

    h += '<textarea id="v123PlanText" class="v123-textarea" autocomplete="off" placeholder="直接粘贴计划（每行一条），支持以下任意写法：\n2026-11-28, 08:30-10:30, 考研数学, 武忠祥严选题第4章习题\n2026-11-28, , 西大844信号与系统, 2h, 冲激函数与卷积专项（留空时段将自动分配空闲档）\n考研英语 真题阅读精读2篇 1.5h（不写日期将从起始日期起自动按天排布）">' + esc(lastText) + '</textarea>';

    h += '<div class="v123-row" style="padding:8px 10px;border-radius:12px;background:rgba(148,163,184,0.08)">' +
         '<label style="font-size:11.5px">起始日期 <input type="date" id="v123StartDate" class="v123-input" value="' + esc(startD) + '" /></label>' +
         '<label style="font-size:11.5px">默认时长 <select id="v123DefDur" class="v123-select"><option value="60">1.0h</option><option value="90" selected>1.5h</option><option value="120">2.0h</option><option value="180">3.0h</option></select></label>' +
         '<label style="font-size:11.5px">空闲分配窗口 <select id="v123Win" class="v123-select"><option value="07:00-22:30" selected>全天 07:00-22:30</option><option value="08:00-22:00">日间 08:00-22:00</option><option value="18:30-22:30">仅晚间 18:30-22:30</option></select></label>' +
         '<label style="font-size:11.5px">无日期每日上限 <select id="v123PerDay" class="v123-select"><option value="2">2项/天</option><option value="3" selected>3项/天</option><option value="4">4项/天</option></select></label>' +
         '<button type="button" id="v123BtnParse" class="v123-btn v123-btn-primary">✨ 解析并自动分配时段</button>' +
         '</div>';

    if (previewItems.length) {
      h += '<div><div class="v123-row" style="justify-content:space-between;margin-top:4px">' +
           '<span style="font-size:12.5px;font-weight:800">待写入预览（共 ' + previewItems.length + ' 项，可修改后写入）</span>' +
           '<div class="v123-row">' +
           '<label style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:700;cursor:pointer"><input type="checkbox" id="v123SyncCourses" ' + (syncCoursesChecked ? 'checked' : '') + ' /> 自动同步到「📖 资料进度」</label><button type="button" id="v123BtnCommit" class="v123-btn v123-btn-ok">✅ 确认写入日程</button>' +
           '<button type="button" id="v123BtnDropPreview" class="v123-btn">清空预览</button>' +
           '</div></div>';
      h += '<div class="v123-tbl-wrap"><table class="v123-tbl"><thead><tr><th>日期</th><th>分配时段</th><th>科目</th><th>任务内容</th><th>状态</th><th>操作</th></tr></thead><tbody>';
      previewItems.forEach(function (it, idx) {
        var bCls = it.status === "auto" ? "v123-b-auto" : (it.status === "ok" ? "v123-b-ok" : "v123-b-warn");
        var bTxt = it.status === "auto" ? "✨ 自动分配" : (it.status === "ok" ? "✅ 空闲可用" : (it.status === "full" ? "⚠ 当日已满" : "⚠ 与已有重叠"));
        h += '<tr>' +
             '<td><input type="date" class="v123-input" data-v123-field="date" data-v123-idx="' + idx + '" value="' + esc(it.date) + '" style="width:128px" /></td>' +
             '<td><input type="text" autocomplete="off" class="v123-input" data-v123-field="timeRange" data-v123-idx="' + idx + '" value="' + esc(it.timeRange) + '" placeholder="如 19:00-20:30" style="width:118px" /></td>' +
             '<td><input type="text" autocomplete="off" class="v123-input" data-v123-field="subject" data-v123-idx="' + idx + '" value="' + esc(it.subject) + '" style="width:115px" /></td>' +
             '<td><input type="text" autocomplete="off" class="v123-input" data-v123-field="title" data-v123-idx="' + idx + '" value="' + esc(it.title) + '" style="width:200px" /></td>' +
             '<td><span class="v123-badge ' + bCls + '">' + bTxt + '</span></td>' +
             '<td><button type="button" class="v123-btn v123-btn-danger" data-v123-del="' + idx + '">删</button></td>' +
             '</tr>';
      });
      h += '</tbody></table></div></div>';
    }

    h += '<details style="margin-top:4px;border:1px solid #E2E8F0;border-radius:12px;padding:8px 12px">' +
         '<summary style="cursor:pointer;font-size:12px;font-weight:700;color:#475569">🕒 导入批次记录与一键撤销（共 ' + batches.length + ' 批）</summary>';
    if (!batches.length) {
      h += '<p style="font-size:11.5px;color:#94A3B8;margin:8px 0 2px">暂无外部导入记录。导入后若不满意可随时一键撤回整批日程。</p>';
    } else {
      h += '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">';
      batches.forEach(function (b) {
        h += '<div class="v123-row" style="justify-content:space-between;padding:6px 10px;border-radius:10px;background:rgba(148,163,184,0.08);font-size:11.5px">' +
             '<span><b>' + esc(b.at) + '</b> · 导入 ' + b.count + ' 项（' + esc(b.range) + '）</span>' +
             '<button type="button" class="v123-btn v123-btn-danger" data-v123-undo="' + esc(b.id) + '">↩ 撤销此批</button>' +
             '</div>';
      });
      h += '</div>';
    }
    h += '</details></div>';

    // Always append Post-Import Schedule Result Preview & Free Live Editor
    h += renderPostImportScheduleEditor();
    return h;
  };

  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "v123SyncCourses") { syncCoursesChecked = Boolean(e.target.checked); return; }
    var fileInp = e.target && e.target.id === "v123PlanFile" ? e.target : null;
    if (fileInp && fileInp.files && fileInp.files[0]) {
      var reader = new FileReader();
      reader.onload = function () {
        lastText = String(reader.result || "");
        var ta = document.getElementById("v123PlanText");
        if (ta) ta.value = lastText;
        toast("已读取文件「" + fileInp.files[0].name + "」，点击「解析并自动分配时段」即可预览");
      };
      reader.readAsText(fileInp.files[0], "utf-8");
      return;
    }

    var fld = e.target && e.target.getAttribute ? e.target.getAttribute("data-v123-field") : null;
    if (fld) {
      var idx = Number(e.target.getAttribute("data-v123-idx"));
      if (previewItems[idx]) {
        previewItems[idx][fld] = e.target.value;
        if (fld === "date" || fld === "timeRange") {
          previewItems[idx].status = !previewItems[idx].timeRange ? "full"
            : (hasOverlap(previewItems[idx].date, previewItems[idx].timeRange, null) ? "conflict" : "ok");
          refreshHost();
        }
      }
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target && e.target.id === "v123PlanText") {
      lastText = e.target.value;
    }
  });

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    if (t.closest("#v123BtnTpl")) {
      var csv = "\uFEFF日期,时段,科目,时长,任务内容\n" +
        defaultStartDate() + ",08:30-10:30,考研数学,2h,武忠祥严选题第4章例题与习题\n" +
        defaultStartDate() + ",,西大844信号与系统,1.5h,冲激函数与卷积练习（时段留空将自动分配空闲档）\n" +
        addDaysIso(defaultStartDate(), 1) + ",,考研英语,1.5h,真题阅读精读2篇+长难句拆解\n";
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "考研计划导入模板.csv";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast("已下载 CSV 模板");
      return;
    }

    if (t.closest("#v123BtnAiPrompt")) {
      var promptTxt = "请按以下 CSV 格式输出我的学习计划（每行一条，不要多余解释，时段留空可由系统自动分配空闲时段）：\n日期,时段,科目,时长,任务内容\n示例：\n" +
        defaultStartDate() + ",,考研数学,2h,高数第三章中值定理习题\n" +
        defaultStartDate() + ",19:00-20:30,西大844信号与系统,1.5h,卷积性质与系统响应";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(promptTxt).then(function () { toast("已复制 AI 排期提示词"); }).catch(function () {});
      } else {
        toast("请直接粘贴标准格式：日期,时段,科目,时长,任务内容");
      }
      return;
    }

    if (t.closest("#v123BtnSample")) {
      var d0 = defaultStartDate();
      lastText = d0 + ",,考研数学,1.5h,严选题错题二刷（自动找空闲时段）\n" +
        d0 + ",,西大844信号与系统,1.5h,拉普拉斯变换ROC习题\n" +
        addDaysIso(d0, 1) + ",19:00-20:30,考研英语,1.5h,真题阅读精读+长难句整理";
      var ta = document.getElementById("v123PlanText");
      if (ta) ta.value = lastText;
      toast("已填入示例计划，可点击「解析并自动分配时段」体验");
      return;
    }

    if (t.closest("#v123BtnClearText")) {
      lastText = ""; previewItems = []; refreshHost(); return;
    }

    if (t.closest("#v123BtnParse")) {
      var ta2 = document.getElementById("v123PlanText");
      if (ta2) lastText = ta2.value;
      var startD = (document.getElementById("v123StartDate") && document.getElementById("v123StartDate").value) || defaultStartDate();
      var defMin = Number((document.getElementById("v123DefDur") && document.getElementById("v123DefDur").value) || 90);
      var winRange = (document.getElementById("v123Win") && document.getElementById("v123Win").value) || "07:00-22:30";
      var perDay = Number((document.getElementById("v123PerDay") && document.getElementById("v123PerDay").value) || 3);
      previewItems = parsePlanText(lastText, { startDate: startD, defaultMin: defMin, windowRange: winRange, perDayLimit: perDay });
      toast(previewItems.length ? ("已解析 " + previewItems.length + " 项并完成空闲时段分配") : "未识别到有效计划条目，请先上传文件或粘贴内容");
      refreshHost();
      return;
    }

    var delBtn = t.closest("[data-v123-del]");
    if (delBtn) {
      previewItems.splice(Number(delBtn.getAttribute("data-v123-del")), 1);
      refreshHost();
      return;
    }

    if (t.closest("#v123BtnDropPreview")) {
      previewItems = []; refreshHost(); return;
    }

    if (t.closest("#v123BtnCommit")) {
      if (!previewItems.length) return;
      if (typeof appState === "undefined" || !appState) { toast("主状态未就绪"); return; }
      if (!appState.customTasks) appState.customTasks = {};
      var batchId = "b123_" + Date.now();
      var dateSet = {};
      var added = 0;
      var committedItems = [];
      previewItems.forEach(function (it, i) {
        if (!it.date || !it.title) return;
        if (!Array.isArray(appState.customTasks[it.date])) appState.customTasks[it.date] = [];
        var tid = batchId + "_" + i;
        appState.customTasks[it.date].push({
          id: tid,
          batchId: batchId,
          title: it.title,
          subject: it.subject || "计划导入",
          timeRange: it.timeRange || "",
          duration: it.durMin ? (it.durMin / 60).toFixed(1) + "h" : "",
          done: false
        });
        committedItems.push(Object.assign({}, it, { taskId: tid }));
        dateSet[it.date] = true;
        added++;
      });
      if (added) {
        var dates = Object.keys(dateSet).sort();
        lastCommittedDates = dates.slice();
        resultFilterMode = "recent";
        var batches = loadBatches();
        var now = new Date();
        var atStr = pad2(now.getMonth() + 1) + "-" + pad2(now.getDate()) + " " + pad2(now.getHours()) + ":" + pad2(now.getMinutes());
        batches.unshift({
          id: batchId, at: atStr, count: added,
          range: dates[0] === dates[dates.length - 1] ? dates[0] : (dates[0] + " ~ " + dates[dates.length - 1])
        });
        saveBatches(batches);
        var syncRes = syncCoursesChecked ? syncItemsToCourses(committedItems, batchId) : { addedBooks: 0, addedChapters: 0 };
        syncAppUI();
        previewItems = [];
        lastText = "";
        var syncMsg = (syncRes.addedChapters > 0)
          ? ("，并自动补齐 " + syncRes.addedChapters + " 条资料进度")
          : "";
        toast("已写入 " + added + " 项计划" + syncMsg + "，下方可预览与自由修改");
        refreshHost();
      }
      return;
    }

    // Post-import schedule result controls
    if (t.closest("#v123FilterRecent")) { resultFilterMode = "recent"; refreshHost(); return; }
    if (t.closest("#v123FilterAll")) { resultFilterMode = "all"; refreshHost(); return; }

    if (t.closest("#v123AddManualItem")) {
      if (typeof appState === "undefined" || !appState) return;
      if (!appState.customTasks) appState.customTasks = {};
      var dAdd = (lastCommittedDates[0]) || defaultStartDate();
      var slot = findFreeSlot(dAdd, 90, 420, 1350, null);
      var trAdd = slot ? (fmtHm(slot.s) + "-" + fmtHm(slot.e)) : "";
      if (!Array.isArray(appState.customTasks[dAdd])) appState.customTasks[dAdd] = [];
      appState.customTasks[dAdd].push({
        id: "m125_" + Date.now(),
        title: "新计划任务（可自由修改）",
        subject: "计划导入",
        timeRange: trAdd,
        duration: "1.5h",
        done: false
      });
      if (lastCommittedDates.indexOf(dAdd) === -1) lastCommittedDates.push(dAdd);
      syncAppUI();
      toast("已在 " + dAdd + " 新增一条计划" + (trAdd ? "（" + trAdd + "）" : ""));
      refreshHost();
      return;
    }

    var gotoDay = t.closest("[data-v123-goto-day]");
    if (gotoDay) {
      var targetDate = gotoDay.getAttribute("data-v123-goto-day");
      if (typeof appState !== "undefined" && appState && targetDate) {
        appState.selectedDate = targetDate;
        syncAppUI();
      }
      if (typeof window.switchTab === "function") window.switchTab("today");
      else { var tb = document.querySelector(".tab-btn[data-tab='today']"); if (tb) tb.click(); }
      return;
    }

    var liveAuto = t.closest("[data-v123-live-auto]");
    if (liveAuto) {
      var cid = liveAuto.getAttribute("data-v123-live-auto");
      var oldD = liveAuto.getAttribute("data-v123-live-date");
      var row = liveAuto.closest("[data-v123-live-row]");
      var newD = (row && row.querySelector("[data-v123-live-f='date']") && row.querySelector("[data-v123-live-f='date']").value) || oldD;
      var trInp = row && row.querySelector("[data-v123-live-f='timeRange']");
      var curRanges = parseRangesLocal(trInp ? trInp.value : "");
      var dur = curRanges.length ? Math.max(30, curRanges[0].e - curRanges[0].s) : 90;
      var slot2 = findFreeSlot(newD, dur, 420, 1350, null, cid);
      if (!slot2) {
        toast(newD + " 当天 07:00-22:30 暂无足够空闲档，可换个日期或手动输入时段");
      } else {
        if (trInp) trInp.value = fmtHm(slot2.s) + "-" + fmtHm(slot2.e);
        toast("已为你找到空闲时段 " + fmtHm(slot2.s) + "-" + fmtHm(slot2.e) + "，点「保存」即可生效");
      }
      return;
    }

    var liveSave = t.closest("[data-v123-live-save]");
    if (liveSave) {
      var cidS = liveSave.getAttribute("data-v123-live-save");
      var oldDS = liveSave.getAttribute("data-v123-live-date");
      var rowS = liveSave.closest("[data-v123-live-row]");
      if (!rowS || typeof appState === "undefined" || !appState || !appState.customTasks) return;
      var arrS = appState.customTasks[oldDS] || [];
      var pos = arrS.findIndex(function (x) { return x && x.id === cidS; });
      if (pos === -1) return;
      var item = arrS[pos];
      var newDS = (rowS.querySelector("[data-v123-live-f='date']") && rowS.querySelector("[data-v123-live-f='date']").value) || oldDS;
      var newTr = (rowS.querySelector("[data-v123-live-f='timeRange']") && rowS.querySelector("[data-v123-live-f='timeRange']").value || "").trim();
      var newSub = (rowS.querySelector("[data-v123-live-f='subject']") && rowS.querySelector("[data-v123-live-f='subject']").value || "").trim() || "计划导入";
      var newTtl = (rowS.querySelector("[data-v123-live-f='title']") && rowS.querySelector("[data-v123-live-f='title']").value || "").trim();
      if (!newTtl) { toast("任务内容不能为空"); return; }
      item.timeRange = newTr;
      item.subject = newSub;
      item.title = newTtl;
      if (newDS !== oldDS) {
        arrS.splice(pos, 1);
        if (!arrS.length) delete appState.customTasks[oldDS];
        if (!Array.isArray(appState.customTasks[newDS])) appState.customTasks[newDS] = [];
        appState.customTasks[newDS].push(item);
        if (lastCommittedDates.indexOf(newDS) === -1) lastCommittedDates.push(newDS);
      }
      syncAppUI();
      toast("已保存修改并同步到 " + newDS);
      refreshHost();
      return;
    }

    var liveDel = t.closest("[data-v123-live-del]");
    if (liveDel) {
      var cidD = liveDel.getAttribute("data-v123-live-del");
      var oldDD = liveDel.getAttribute("data-v123-live-date");
      if (typeof appState !== "undefined" && appState && appState.customTasks && Array.isArray(appState.customTasks[oldDD])) {
        var victim = appState.customTasks[oldDD].find(function (x) { return x && x.id === cidD; });
        appState.customTasks[oldDD] = appState.customTasks[oldDD].filter(function (x) { return x && x.id !== cidD; });
        if (!appState.customTasks[oldDD].length) delete appState.customTasks[oldDD];
        var rmC = removeTaskFromCourses(cidD, victim && victim.title);
        syncAppUI();
        toast(rmC ? "已删除该条计划及对应资料进度" : "已删除该条计划安排");
        refreshHost();
      }
      return;
    }

    var undoBtn = t.closest("[data-v123-undo]");
    if (undoBtn) {
      var bid = undoBtn.getAttribute("data-v123-undo");
      var removed = 0;
      if (typeof appState !== "undefined" && appState && appState.customTasks) {
        Object.keys(appState.customTasks).forEach(function (d) {
          var arr = appState.customTasks[d];
          if (!Array.isArray(arr)) return;
          var kept = arr.filter(function (ct) {
            var hit = ct && (ct.batchId === bid || String(ct.id || "").indexOf(bid + "_") === 0);
            if (hit) removed++;
            return !hit;
          });
          if (kept.length) appState.customTasks[d] = kept;
          else delete appState.customTasks[d];
        });
        syncAppUI();
      }
      undoBatchFromCourses(bid);
      saveBatches(loadBatches().filter(function (b) { return b.id !== bid; }));
      toast("已撤销该批导入（共移除 " + removed + " 项日程并清理未勾选的联动资料）");
      refreshHost();
    }
  });

  // Sync course deletion when user deletes an imported task directly on Today's check-in page
  document.addEventListener("click", function (e) {
    var delBtn = e.target && e.target.closest ? e.target.closest("[data-custom-del]") : null;
    if (!delBtn) return;
    var cid = delBtn.getAttribute("data-custom-del");
    if (!cid) return;
    var victimTitle = "";
    try {
      var d = (typeof appState !== "undefined" && appState && appState.selectedDate) || "";
      var arr = (appState && appState.customTasks && appState.customTasks[d]) || [];
      var hit = arr.find(function (x) { return x && x.id === cid; });
      if (hit) victimTitle = hit.title || "";
    } catch (err) {}
    removeTaskFromCourses(cid, victimTitle);
  }, true);
})();
