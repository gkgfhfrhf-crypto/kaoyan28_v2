/* v94 新增功能：成就徽章 / 每日状态 / 拍照记错题 / 战报长图 / 目标倒推 / 分屏看题
   依赖主页面的全局变量：appState、SCHEDULE_MAP、SUBJECT_HUB_META、computeStats、getDayProgress、
   getSubjectExamEntries、normalizeScoreTargets、saveState、showToast、switchTab、Chart、pdfjsLib */
(function () {
  "use strict";
  var SUBS = ["math", "signal", "english", "politics"];
  var SUB_COLOR = { math: "#3B82F6", signal: "#14B8A6", english: "#F59E0B", politics: "#8B5CF6" };
  var EXAM_END = "2027-12-18";
  var K_BADGE = "kaoyan28_badges_v94", K_MOOD = "kaoyan28_mood_v94", K_SPLIT = "kaoyan28_split_v94";

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function todayIso() { return iso(new Date()); }
  function toast(m) { try { showToast(m); } catch (e) {} }
  function subName(id) { try { return SUBJECT_HUB_META[id].short; } catch (e) { return id; } }
  function selDate() { try { return appState.selectedDate || todayIso(); } catch (e) { return todayIso(); } }
  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
  function fmt(n, d) { return n == null ? "—" : (Math.round(n * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).toString(); }

  /* ---------- 公共样式 ---------- */
  var css = document.createElement("style");
  css.textContent = [
    ".v94-btn{display:inline-flex;align-items:center;gap:4px;padding:6px 12px;border-radius:12px;border:1.5px solid var(--pn-bd,#cbd5e1);background:var(--pn-in,#fff);color:var(--pn-ttl,#334155);font-size:12px;font-weight:700;cursor:pointer}",
    ".v94-btn:active{transform:scale(.97)}",
    ".v94-btn.on{background:var(--pn-ttl,#334155);color:#fff;border-color:var(--pn-ttl,#334155)}",
    ".v94-btn.danger{color:#B91C1C;border-color:#FCA5A5}",
    ".v94-emo{width:42px;height:42px;border-radius:12px;border:1.5px solid var(--pn-bd,#cbd5e1);background:var(--pn-in,#fff);font-size:22px;line-height:1;cursor:pointer}",
    ".v94-emo.on{background:var(--pn-ttl,#334155);box-shadow:0 2px 8px rgba(0,0,0,.25);transform:translateY(-1px)}",
    ".v94-badge{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px;border-radius:14px;border:1.5px solid var(--pn-bd,#cbd5e1);background:var(--pn-in,#fff);text-align:center;min-width:0}",
    ".v94-badge .ic{font-size:26px;line-height:1}",
    ".v94-badge .nm{font-size:11px;font-weight:800}",
    ".v94-badge .ds{font-size:10px;opacity:.75;line-height:1.25}",
    ".v94-badge.lock{filter:grayscale(1);opacity:.55}",
    ".v94-bar{height:7px;border-radius:99px;background:rgba(100,116,139,.2);overflow:hidden}",
    ".v94-bar>i{display:block;height:100%;border-radius:99px}",
    ".v94-mask{position:fixed;inset:0;z-index:120;background:rgba(15,23,42,.72);display:flex;align-items:center;justify-content:center;padding:14px}",
    ".v94-dlg{background:#fff;color:#0f172a;border-radius:18px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:14px}",
    "html.dark-mode .v94-dlg{background:#1e293b;color:#e2e8f0}",
    ".v94-dlg input,.v94-dlg select,.v94-dlg textarea{width:100%;border:1px solid #cbd5e1;border-radius:10px;padding:7px 9px;font-size:13px;background:transparent;color:inherit}",
    ".v94-thumb{position:relative;aspect-ratio:1/1;border-radius:12px;overflow:hidden;border:1.5px solid var(--pn-bd,#cbd5e1);background:#e2e8f0;cursor:pointer}",
    ".v94-thumb img{width:100%;height:100%;object-fit:cover;display:block}",
    ".v94-thumb span{position:absolute;left:0;right:0;bottom:0;padding:2px 5px;font-size:10px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.7));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#v94SplitTopBtn[aria-pressed=\"true\"]{background:rgba(255,255,255,.55)!important}",
    "#v94SplitNavBtn[aria-pressed=\"true\"]{background:#FFF3D8!important}",
    "#v94SplitPane{position:fixed;left:0;top:0;bottom:0;width:var(--sp-w,46%);z-index:55;background:#0f172a;color:#e2e8f0;display:none;flex-direction:column;border-right:3px solid #B98A1E}",
    "body.v94-split #v94SplitPane{display:flex}",
    "body.v94-split{padding-left:var(--sp-w,46%)}",
    "body.v94-split nav[aria-label=\"底部导航\"]{left:var(--sp-w,46%)}",
    "#v94SplitPane .tb{display:flex;flex-wrap:wrap;gap:6px;padding:8px;background:#111827;align-items:center}",
    "#v94SplitPane .tb button,#v94SplitPane .tb label{border:0;border-radius:9px;padding:6px 10px;font-size:12px;font-weight:700;background:#374151;color:#fff;cursor:pointer}",
    "#v94SplitBody{flex:1;overflow:auto;background:#1f2937;-webkit-overflow-scrolling:touch}",
    "#v94SplitBody canvas,#v94SplitBody img{display:block;margin:6px auto;background:#fff;max-width:none}",
    ".opacity-70{opacity:.7}",
    "@media(min-width:640px){.sm\\:grid-cols-6{grid-template-columns:repeat(6,minmax(0,1fr))}}",
    "@media(min-width:1024px){.lg\\:grid-cols-6{grid-template-columns:repeat(6,minmax(0,1fr))}}"
  ].join("\n");
  document.head.appendChild(css);

  /* ---------- 数据读取 ---------- */
  function scoresOf(sub) {
    var a = [];
    try { a = getSubjectExamEntries(sub); } catch (e) {}
    return a.filter(function (x) { return x.score !== null && x.score !== undefined && x.score !== "" && isFinite(Number(x.score)); })
      .map(function (x) { return { date: x.date, score: Number(x.score) }; })
      .sort(function (p, q) { return p.date < q.date ? -1 : 1; });
  }
  function countReviews() {
    var r = appState.reviews || {};
    return Object.keys(r).filter(function (d) {
      var o = r[d]; if (!o || typeof o !== "object") return false;
      return Object.keys(o).some(function (k) {
        var x = o[k]; return x && typeof x === "object" && Object.keys(x).some(function (f) { return typeof x[f] === "string" && x[f].trim(); });
      });
    }).length;
  }
  function metrics() {
    var st = { streak: 0, partialOrFullDays: 0, totalCompletedDays: 0 };
    try { st = computeStats(); } catch (e) {}
    var exams = 0, pass = 0;
    SUBS.forEach(function (s) {
      var sc = scoresOf(s); exams += sc.length;
      try { var pm = SUBJECT_HUB_META[s].passScore; if (sc.some(function (x) { return x.score >= pm; })) pass = 1; } catch (e) {}
    });
    return { streak: st.streak, days: st.partialOrFullDays, full: st.totalCompletedDays, exams: exams, pass: pass, mistakes: (appState.mistakes || []).length, reviews: countReviews() };
  }

  /* ---------- 1. 成就徽章 ---------- */
  var BADGES = [
    { id: "st3", ic: "🔥", nm: "三天不断", k: "streak", g: 3 }, { id: "st7", ic: "🔥", nm: "一周连击", k: "streak", g: 7 },
    { id: "st14", ic: "⚡", nm: "两周稳住", k: "streak", g: 14 }, { id: "st30", ic: "🏆", nm: "月度坚持", k: "streak", g: 30 },
    { id: "st60", ic: "💎", nm: "六十天", k: "streak", g: 60 }, { id: "st100", ic: "👑", nm: "百日连击", k: "streak", g: 100 },
    { id: "d10", ic: "📅", nm: "打卡10天", k: "days", g: 10 }, { id: "d50", ic: "📅", nm: "打卡50天", k: "days", g: 50 },
    { id: "d150", ic: "🗓️", nm: "打卡150天", k: "days", g: 150 }, { id: "d300", ic: "🌟", nm: "打卡300天", k: "days", g: 300 },
    { id: "f7", ic: "✅", nm: "满勤7天", k: "full", g: 7 }, { id: "f30", ic: "✅", nm: "满勤30天", k: "full", g: 30 }, { id: "f100", ic: "🎖️", nm: "满勤100天", k: "full", g: 100 },
    { id: "e1", ic: "📝", nm: "首套真题", k: "exams", g: 1 }, { id: "e10", ic: "📝", nm: "十套真题", k: "exams", g: 10 },
    { id: "e30", ic: "📚", nm: "三十套", k: "exams", g: 30 }, { id: "e60", ic: "🏅", nm: "六十套", k: "exams", g: 60 },
    { id: "pass", ic: "🎯", nm: "首次达标", k: "pass", g: 1 },
    { id: "m10", ic: "📕", nm: "错题10道", k: "mistakes", g: 10 }, { id: "m50", ic: "📕", nm: "错题50道", k: "mistakes", g: 50 }, { id: "m100", ic: "📖", nm: "错题100道", k: "mistakes", g: 100 },
    { id: "r7", ic: "📓", nm: "复盘7天", k: "reviews", g: 7 }, { id: "r30", ic: "📓", nm: "复盘30天", k: "reviews", g: 30 }
  ];
  var DESC = { streak: "连续打卡", days: "累计打卡天数", full: "任务全部完成的天数", exams: "已录分真题", pass: "任一科上线", mistakes: "错题本数量", reviews: "写过复盘的天数" };
  var badgeOpen = false;
  function badgeState() {
    var m = metrics(), saved = lsGet(K_BADGE, null), first = saved === null; saved = saved || {};
    var fresh = [];
    BADGES.forEach(function (b) { if (m[b.k] >= b.g && !saved[b.id]) { saved[b.id] = todayIso(); if (!first) fresh.push(b); } });
    if (first || fresh.length) lsSet(K_BADGE, saved);
    fresh.forEach(function (b) { toast("🏅 解锁成就：" + b.nm); });
    return { m: m, saved: saved };
  }
  function renderBadges() {
    var el = $("#v94Badges"); if (!el) return;
    var s = badgeState(), got = BADGES.filter(function (b) { return s.saved[b.id]; });
    var next = BADGES.filter(function (b) { return !s.saved[b.id]; }).sort(function (a, b) { return (s.m[b.k] / b.g < s.m[a.k] / a.g) ? 1 : -1; }).slice(0, 3);
    var list = badgeOpen ? BADGES : got.slice(-6).concat(next);
    el.innerHTML =
      '<div class="flex flex-wrap items-center gap-2"><h3 class="text-sm font-bold">🏅 成就徽章 <span class="text-xs font-semibold opacity-70">已解锁 ' + got.length + ' / ' + BADGES.length + '</span></h3>' +
      '<span class="flex-1"></span>' +
      '<button type="button" class="v94-btn" data-v94="badge-toggle">' + (badgeOpen ? "收起" : "成就墙") + '</button>' +
      '<button type="button" class="v94-btn" data-v94="poster-week">📸 本周战报</button>' +
      '<button type="button" class="v94-btn" data-v94="poster-month">📸 本月战报</button></div>' +
      '<div class="grid grid-cols-3 sm:grid-cols-6 gap-2">' + list.map(function (b) {
        var ok = !!s.saved[b.id], cur = Math.min(s.m[b.k], b.g);
        return '<div class="v94-badge ' + (ok ? "" : "lock") + '"><span class="ic">' + b.ic + '</span><span class="nm">' + esc(b.nm) + '</span>' +
          '<span class="ds">' + (ok ? "已达成 " + esc(s.saved[b.id]) : esc(DESC[b.k]) + " " + cur + "/" + b.g) + '</span></div>';
      }).join("") + '</div>';
  }

  /* ---------- 2. 每日状态 ---------- */
  var MOOD_ROWS = [
    { k: "e", nm: "精力", em: ["😵", "🥱", "😐", "🙂", "⚡"] },
    { k: "m", nm: "情绪", em: ["😫", "😕", "😐", "🙂", "😄"] },
    { k: "s", nm: "睡眠", em: ["😴", "🥴", "😐", "😌", "🌙"] }
  ];
  var moodChart = null, moodSig = "", moodOpen = false;
  function moodAll() { return lsGet(K_MOOD, {}); }
  function renderMood(force) {
    var el = $("#v94Mood"); if (!el) return;
    var d = selDate(), all = moodAll(), cur = all[d] || {};
    var sig = d + JSON.stringify(all) + "|" + (moodOpen ? "1" : "0"); if (!force && sig === moodSig) return; moodSig = sig;
    var picked = MOOD_ROWS.map(function (r) { return cur[r.k] ? r.em[cur[r.k] - 1] : ""; }).filter(Boolean).join(" ");
    el.innerHTML =
      '<details id="v94MoodDetails"' + (moodOpen ? ' open' : '') + '>' +
      '<summary class="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none list-none">' +
      '<div class="flex flex-wrap items-center gap-2"><h3 class="text-sm font-bold">🌤 每日状态 · ' + esc(d) + '</h3>' +
      (picked ? '<span class="text-xs px-2 py-0.5 rounded-full bg-white/80">' + picked + '</span>' : '<span class="text-[11px] opacity-70">晚上复盘时点开填也行</span>') +
      '</div><span class="text-[11px] opacity-70">展开/收起 ▾</span></summary>' +
      '<div class="mt-3 space-y-2.5">' +
      MOOD_ROWS.map(function (r) {
        return '<div class="flex items-center gap-2"><span class="w-10 text-xs font-bold shrink-0">' + r.nm + '</span><div class="flex gap-1.5 flex-wrap">' +
          r.em.map(function (e, i) { return '<button type="button" class="v94-emo ' + (cur[r.k] === i + 1 ? "on" : "") + '" data-v94-mood="' + r.k + ':' + (i + 1) + '" aria-label="' + r.nm + (i + 1) + '">' + e + '</button>'; }).join("") + '</div></div>';
      }).join("") +
      '<div style="height:150px;position:relative"><canvas id="v94MoodChart"></canvas></div><p id="v94MoodTip" class="text-xs leading-relaxed"></p>' +
      '</div></details>';
    var det = $("#v94MoodDetails");
    if (det) {
      det.addEventListener("toggle", function () {
        moodOpen = !!det.open;
        if (moodOpen) setTimeout(function () { drawMoodChart(moodAll()); }, 30);
      });
    }
    if (moodOpen) drawMoodChart(all);
  }
  function lastDates(n, endIso) {
    var out = [], d = new Date(endIso + "T00:00:00");
    for (var i = n - 1; i >= 0; i--) { var x = new Date(d); x.setDate(d.getDate() - i); out.push(iso(x)); }
    return out;
  }
  function drawMoodChart(all) {
    var cv = $("#v94MoodChart"); if (!cv || typeof Chart === "undefined") return;
    var days = lastDates(14, selDate());
    var ds = MOOD_ROWS.map(function (r, i) {
      return { label: r.nm, data: days.map(function (d) { return all[d] && all[d][r.k] ? all[d][r.k] : null; }), borderColor: ["#F59E0B", "#EC4899", "#6366F1"][i], backgroundColor: ["#F59E0B", "#EC4899", "#6366F1"][i], tension: .3, spanGaps: true, pointRadius: 3, borderWidth: 2 };
    });
    try { if (moodChart) moodChart.destroy(); } catch (e) {}
    moodChart = new Chart(cv.getContext("2d"), { type: "line", data: { labels: days.map(function (d) { return d.slice(5); }), datasets: ds },
      options: { responsive: true, maintainAspectRatio: false, animation: false, scales: { y: { min: 1, max: 5, ticks: { stepSize: 1 } } }, plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 10 } } } } } });
    // 精力与完成率的关系
    var hi = [], lo = [];
    Object.keys(all).forEach(function (d) {
      var e = all[d] && all[d].e; if (!e) return;
      var p = 0; try { p = getDayProgress(d).pct || 0; } catch (x) {}
      if (e >= 4) hi.push(p); else if (e <= 2) lo.push(p);
    });
    var tip = $("#v94MoodTip"); if (!tip) return;
    var days7 = lastDates(7, selDate()), vals = { e: [], m: [], s: [] };
    days7.forEach(function (d) { MOOD_ROWS.forEach(function (r) { if (all[d] && all[d][r.k]) vals[r.k].push(all[d][r.k]); }); });
    var t = "近7天平均：精力 " + fmt(mean(vals.e), 1) + "、情绪 " + fmt(mean(vals.m), 1) + "、睡眠 " + fmt(mean(vals.s), 1) + "。";
    if (hi.length >= 2 && lo.length >= 2) t += " 精力好的日子平均完成 " + fmt(mean(hi), 0) + "%，精力差的日子只有 " + fmt(mean(lo), 0) + "%。";
    else t += " 记录满一周后，这里会告诉你状态和完成率的关系。";
    var sl = vals.s.length >= 3 && mean(vals.s) < 2.5; if (sl) t += " ⚠️ 睡眠偏差，今晚早点休息。";
    tip.textContent = t;
  }
  function setMood(k, v) {
    var all = moodAll(), d = selDate(); all[d] = all[d] || {};
    all[d][k] = all[d][k] === v ? 0 : v; if (!all[d][k]) delete all[d][k];
    lsSet(K_MOOD, all); renderMood(true);
  }

  /* ---------- 4. 战报长图 ---------- */
  function rangeOf(kind) {
    var d = new Date(selDate() + "T00:00:00"), a, b;
    if (kind === "month") { a = new Date(d.getFullYear(), d.getMonth(), 1); b = new Date(d.getFullYear(), d.getMonth() + 1, 0); }
    else { var wd = (d.getDay() + 6) % 7; a = new Date(d); a.setDate(d.getDate() - wd); b = new Date(a); b.setDate(a.getDate() + 6); }
    return { a: iso(a), b: iso(b) };
  }
  function posterStats(kind) {
    var r = rangeOf(kind), today = todayIso(), days = [];
    Object.keys(SCHEDULE_MAP).sort().forEach(function (d) { if (d >= r.a && d <= r.b && d <= today) days.push(d); });
    var done = 0, total = 0, active = 0, full = 0, per = {};
    SUBS.forEach(function (s) { per[s] = { d: 0, t: 0 }; });
    days.forEach(function (d) {
      var p = getDayProgress(d); done += p.done; total += p.total; if (p.done > 0) active++; if (p.total > 0 && p.done === p.total) full++;
      var rec = SCHEDULE_MAP[d], dc = appState.checkins[d] || {};
      (rec.tasks || []).forEach(function (t) { if (per[t.id]) { per[t.id].t++; if (dc[t.id] && dc[t.id].done) per[t.id].d++; } });
    });
    var ex = [];
    SUBS.forEach(function (s) { var mx = 100; try { mx = SUBJECT_HUB_META[s].maxScore; } catch (e) {} scoresOf(s).forEach(function (x) { if (x.date >= r.a && x.date <= r.b) ex.push({ s: s, pct: x.score / mx * 100 }); }); });
    var mis = (appState.mistakes || []).filter(function (m) { return m.date >= r.a && m.date <= r.b; }).length;
    var mood = moodAll(), mv = [];
    Object.keys(mood).forEach(function (d) { if (d >= r.a && d <= r.b && mood[d].e) mv.push(mood[d].e); });
    var st = { streak: 0 }; try { st = computeStats(); } catch (e) {}
    var left = Math.max(0, Math.ceil((new Date(EXAM_END + "T00:00:00") - new Date(todayIso() + "T00:00:00")) / 864e5));
    return { r: r, kind: kind, days: days.length, active: active, full: full, pct: total ? done / total * 100 : 0, per: per, exN: ex.length, exAvg: mean(ex.map(function (x) { return x.pct; })), mis: mis, energy: mean(mv), streak: st.streak, left: left };
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawPoster(kind) {
    var s = posterStats(kind), W = 1080, H = 1520, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    var c = cv.getContext("2d"), F = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    c.fillStyle = "#FFF8E8"; c.fillRect(0, 0, W, H);
    var g = c.createLinearGradient(0, 0, W, 420); g.addColorStop(0, "#2B1D05"); g.addColorStop(.5, "#6F4F10"); g.addColorStop(1, "#B98A1E");
    c.fillStyle = g; c.fillRect(0, 0, W, 420);
    c.fillStyle = "#fff"; c.font = "700 46px " + F; c.fillText("28考研 · " + (kind === "month" ? "月度" : "每周") + "战报", 60, 120);
    c.font = "500 30px " + F; c.globalAlpha = .85; c.fillText(s.r.a + "  ~  " + s.r.b, 60, 175); c.fillText("距初试还有 " + s.left + " 天 · 西南大学 844", 60, 225); c.globalAlpha = 1;
    // 完成率环
    var cx = 880, cy = 230, R = 110;
    c.lineWidth = 24; c.strokeStyle = "rgba(255,255,255,.25)"; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = "#FDE68A"; c.lineCap = "round"; c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, s.pct / 100)); c.stroke();
    c.fillStyle = "#fff"; c.textAlign = "center"; c.font = "800 64px " + F; c.fillText(Math.round(s.pct) + "%", cx, cy + 14); c.font = "500 24px " + F; c.fillText("任务完成率", cx, cy + 52); c.textAlign = "left";
    // 数据卡
    var cards = [["打卡天数", s.active + "/" + s.days, "天"], ["满勤天数", s.full, "天"], ["连续打卡", s.streak, "天"],
      ["真题套数", s.exN, s.exAvg == null ? "" : "均分率 " + Math.round(s.exAvg) + "%"], ["新增错题", s.mis, "道"], ["平均精力", s.energy == null ? "—" : fmt(s.energy, 1), "满分 5"]];
    cards.forEach(function (cd, i) {
      var x = 60 + (i % 3) * 330, y = 470 + Math.floor(i / 3) * 210;
      rr(c, x, y, 300, 180, 26); c.fillStyle = "#fff"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#F3D9A0"; c.stroke();
      c.fillStyle = "#8A6414"; c.font = "600 26px " + F; c.fillText(cd[0], x + 24, y + 46);
      c.fillStyle = "#2B1D05"; c.font = "800 62px " + F; c.fillText(String(cd[1]), x + 24, y + 124);
      c.fillStyle = "#9A7B3A"; c.font = "500 22px " + F; c.fillText(cd[2], x + 24, y + 160);
    });
    // 分科进度
    c.fillStyle = "#2B1D05"; c.font = "800 38px " + F; c.fillText("分科完成度", 60, 960);
    SUBS.forEach(function (sub, i) {
      var p = s.per[sub], pct = p.t ? p.d / p.t : 0, y = 1000 + i * 90;
      c.fillStyle = "#4B3A12"; c.font = "600 30px " + F; c.fillText(subName(sub), 60, y + 36);
      rr(c, 260, y + 8, 620, 36, 18); c.fillStyle = "#EBDDB8"; c.fill();
      if (pct > 0) { rr(c, 260, y + 8, Math.max(36, 620 * pct), 36, 18); c.fillStyle = SUB_COLOR[sub]; c.fill(); }
      c.fillStyle = "#4B3A12"; c.font = "700 28px " + F; c.fillText(p.d + "/" + p.t, 905, y + 38);
    });
    c.fillStyle = "#8A6414"; c.font = "500 26px " + F; c.fillText("坚持每一天，终点会回报你。", 60, 1420);
    c.font = "400 22px " + F; c.fillStyle = "#B59A55"; c.fillText("生成于 " + todayIso(), 60, 1462);
    return cv;
  }
  function showPoster(kind) {
    var cv; try { cv = drawPoster(kind); } catch (e) { toast("生成失败：" + e.message); return; }
    var m = document.createElement("div"); m.className = "v94-mask";
    m.innerHTML = '<div class="v94-dlg"><img alt="战报" style="width:100%;border-radius:12px" src="' + cv.toDataURL("image/png") + '">' +
      '<div class="flex flex-wrap gap-2 mt-3 justify-end"><button type="button" class="v94-btn" data-act="save">💾 保存图片</button>' +
      '<button type="button" class="v94-btn" data-act="share">📤 分享</button><button type="button" class="v94-btn" data-act="close">关闭</button></div></div>';
    document.body.appendChild(m);
    m.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-act");
      if (e.target === m || a === "close") { m.remove(); return; }
      if (a === "save" || a === "share") cv.toBlob(function (b) {
        if (!b) return;
        var name = "考研战报_" + todayIso() + ".png";
        if (a === "share") {
          try { var f = new File([b], name, { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: "考研战报" }).catch(function () {}); return; } } catch (er) {}
          toast("此设备不支持直接分享，请用“保存图片”"); return;
        }
        var u = URL.createObjectURL(b), l = document.createElement("a"); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
        toast("已保存到下载目录");
      }, "image/png");
    });
  }

  /* ---------- 6. 目标倒推 ---------- */
  var planSig = "";
  function planRows() {
    var tg = normalizeScoreTargets(appState.scoreTargets), today = new Date(todayIso() + "T00:00:00");
    var daysLeft = Math.max(1, Math.ceil((new Date(EXAM_END + "T00:00:00") - today) / 864e5)), weeks = Math.max(1, daysLeft / 7);
    return SUBS.map(function (s) {
      var sc = scoresOf(s), mx = 100; try { mx = SUBJECT_HUB_META[s].maxScore; } catch (e) {}
      var last3 = sc.slice(-3).map(function (x) { return x.score; }), avg = mean(last3), target = tg[s];
      var slope = null, span = sc.length >= 2 ? (new Date(sc[sc.length - 1].date).getTime() - new Date(sc[0].date).getTime()) / 864e5 : 0;
      if (sc.length >= 3 && span >= 14) {
        var t0 = new Date(sc[0].date + "T00:00:00").getTime(), xs = sc.map(function (x) { return (new Date(x.date + "T00:00:00").getTime() - t0) / 864e5; }), ys = sc.map(function (x) { return x.score; });
        var mx_ = mean(xs), my_ = mean(ys), num = 0, den = 0;
        xs.forEach(function (x, i) { num += (x - mx_) * (ys[i] - my_); den += (x - mx_) * (x - mx_); });
        slope = den > 0 ? num / den * 7 : null;
      }
      var proj = avg == null || slope == null ? null : Math.min(mx, avg + Math.max(-1.5, Math.min(2.5, slope)) * weeks);
      var gap = avg == null ? null : target - avg, need = gap != null && gap > 0 ? gap / weeks : 0;
      var state = avg == null ? "none" : avg >= target ? "ok" : (proj != null && proj >= target) || need <= 1.5 ? "trend" : "behind";
      return { s: s, n: sc.length, avg: avg, last: sc.length ? sc[sc.length - 1].score : null, target: target, mx: mx, slope: slope, proj: proj, gap: gap, need: need, state: state, weeks: weeks };
    });
  }
  function renderPlan(force) {
    var el = $("#v94Plan"); if (!el) return;
    var rows = planRows(), sig = JSON.stringify(rows.map(function (r) { return [r.target, r.avg, r.last, r.n]; })) + todayIso();
    if (!force && sig === planSig) return; planSig = sig;
    var cand = rows.filter(function (r) { return r.gap != null && r.gap > 0; }).sort(function (a, b) { return b.gap / b.mx - a.gap / a.mx; })[0];
    var label = { none: "暂无成绩", ok: "✅ 已达标", trend: "🟡 稳步提升可达标", behind: "🔴 需要加练" };
    el.innerHTML =
      '<details>' +
      '<summary class="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none list-none"><h3 class="text-sm font-bold">🎯 目标倒推 <span class="text-xs font-semibold opacity-70">距初试约 ' + Math.ceil(rows[0].weeks) + ' 周</span></h3><span class="text-[11px] opacity-70">展开/收起 ▾</span></summary>' +
      '<div class="mt-3 space-y-2.5"><div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">' + rows.map(function (r) {
        var pct = r.avg == null ? 0 : Math.min(100, r.avg / r.target * 100);
        var line = r.state === "none" ? "录入真题成绩后自动推算。" :
          "近3套均分 <b>" + fmt(r.avg, 1) + "</b>（最近 " + fmt(r.last, 1) + "）" + (r.gap > 0 ? "，还差 <b>" + fmt(r.gap, 1) + "</b> 分，平均每周需提高 <b>" + fmt(r.need, 1) + "</b> 分" : "，已超过目标 " + fmt(-r.gap, 1) + " 分") +
          (r.slope != null ? "；近期趋势 " + (r.slope >= 0 ? "+" : "") + fmt(r.slope, 1) + " 分/周，保守估计到考试约 <b>" + fmt(r.proj, 0) + "</b> 分" : "；成绩样本还少，趋势暂不判断");
        return '<div class="rounded-xl border p-3 space-y-1.5" style="border-color:' + SUB_COLOR[r.s] + '66;background:var(--pn-in,#fff)">' +
          '<div class="flex items-center gap-2"><b class="text-sm" style="color:' + SUB_COLOR[r.s] + '">' + esc(subName(r.s)) + '</b><span class="text-[11px] font-bold">' + label[r.state] + '</span><span class="flex-1"></span>' +
          '<label class="text-[11px] flex items-center gap-1">目标 <input type="number" min="0" max="' + r.mx + '" step="0.5" value="' + r.target + '" data-v94-target="' + r.s + '" style="width:64px;border:1px solid #cbd5e1;border-radius:8px;padding:2px 6px;background:transparent;color:inherit"> /' + r.mx + '</label></div>' +
          '<div class="v94-bar"><i style="width:' + pct + '%;background:' + SUB_COLOR[r.s] + '"></i></div><p class="text-[11px] leading-relaxed">' + line + '</p></div>';
      }).join("") + '</div>' +
      '<p class="text-xs font-semibold">' + (cand ? "👉 下周优先加练：<b>" + esc(subName(cand.s)) + "</b>（相对差距最大，建议多做 1–2 套并认真复盘失分点）" : "目前没有落后的科目，继续保持节奏。") + '</p></div></details>';
  }

  /* ---------- 3. 拍照记错题 ---------- */
  var DB = null, thumbURLs = [], photoFilter = "all";
  function openDB() {
    if (DB) return Promise.resolve(DB);
    return new Promise(function (res, rej) {
      var r = indexedDB.open("kaoyan28_photos_v94", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("photos", { keyPath: "id" }); };
      r.onsuccess = function () { DB = r.result; res(DB); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function dbOp(mode, fn) {
    return openDB().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction("photos", mode), st = tx.objectStore("photos"), rq = fn(st); tx.oncomplete = function () { res(rq && rq.result); }; tx.onerror = function () { rej(tx.error); }; }); });
  }
  function compress(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var sc = Math.min(1, 1400 / Math.max(img.width, img.height)), cv = document.createElement("canvas");
        cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
        cv.toBlob(function (b) { b ? res(b) : rej(new Error("压缩失败")); }, "image/jpeg", .82);
      };
      img.onerror = function () { URL.revokeObjectURL(u); rej(new Error("无法读取图片")); };
      img.src = u;
    });
  }
  var SUBJ_OPTS = ["考研数学", "西大844信号", "英语", "考研政治"];
  function renderPhotos() {
    var el = $("#v94Photos"); if (!el) return;
    dbOp("readonly", function (s) { return s.getAll(); }).then(function (list) {
      list = (list || []).sort(function (a, b) { return b.createdAt - a.createdAt; });
      thumbURLs.forEach(function (u) { URL.revokeObjectURL(u); }); thumbURLs = [];
      var shown = list.filter(function (p) { return photoFilter === "all" || p.subject === photoFilter; });
      el.innerHTML =
        '<details>' +
        '<summary class="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none list-none"><h3 class="text-sm font-bold">📷 错题相册 <span class="text-xs font-semibold opacity-70">共 ' + list.length + ' 张</span></h3><span class="text-[11px] opacity-70">展开/拍照 ▾</span></summary>' +
        '<div class="mt-3 space-y-2.5"><div class="flex flex-wrap items-center gap-2">' +
        '<select id="v94PhotoFilter" class="rounded-xl border px-2 py-1 text-xs"><option value="all">全部科目</option>' + SUBJ_OPTS.map(function (s) { return '<option ' + (photoFilter === s ? "selected" : "") + ">" + s + "</option>"; }).join("") + '</select>' +
        '<label class="v94-btn">📷 拍照 / 选图<input id="v94PhotoInput" type="file" accept="image/*" multiple hidden></label></div>' +
        (shown.length ? '<div class="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-6 gap-2">' + shown.map(function (p) {
          var u = URL.createObjectURL(p.blob); thumbURLs.push(u);
          return '<div class="v94-thumb" data-v94-photo="' + esc(p.id) + '"><img alt="" src="' + u + '"><span>' + esc(p.subject) + " · " + esc(p.date.slice(5)) + '</span></div>';
        }).join("") + '</div>' : '<p class="text-xs opacity-70">还没有照片。遇到不想重新打字的错题，直接拍下来，写一句错因即可。</p>') +
        '</div></details>';
    }).catch(function () { el.innerHTML = '<p class="text-xs">当前浏览器不支持照片存储。</p>'; });
  }
  function photoForm(files) {
    var m = document.createElement("div"); m.className = "v94-mask";
    m.innerHTML = '<div class="v94-dlg space-y-2"><b class="text-sm">记录错题照片（' + files.length + ' 张）</b>' +
      '<div class="grid grid-cols-2 gap-2"><label class="text-xs">科目<select id="pfSub">' + SUBJ_OPTS.map(function (s) { return "<option>" + s + "</option>"; }).join("") + '</select></label>' +
      '<label class="text-xs">日期<input id="pfDate" type="date" value="' + esc(selDate()) + '"></label></div>' +
      '<label class="text-xs block">知识点 / 章节（选填）<input id="pfKn" placeholder="如：中值定理、拉氏变换"></label>' +
      '<label class="text-xs block">错因 / 备注（选填）<textarea id="pfNote" rows="2" placeholder="一句话写清楚错在哪"></textarea></label>' +
      '<label class="text-xs flex items-center gap-2"><input id="pfMis" type="checkbox" checked style="width:auto"> 同时记入错题本（带入复习提醒）</label>' +
      '<div class="flex justify-end gap-2"><button type="button" class="v94-btn" data-act="cancel">取消</button><button type="button" class="v94-btn on" data-act="ok">保存</button></div></div>';
    document.body.appendChild(m);
    m.addEventListener("click", function (e) {
      var a = e.target.getAttribute && e.target.getAttribute("data-act");
      if (e.target === m || a === "cancel") { m.remove(); return; }
      if (a !== "ok") return;
      var sub = $("#pfSub", m).value, date = $("#pfDate", m).value || selDate(), kn = $("#pfKn", m).value.trim(), note = $("#pfNote", m).value.trim(), toMis = $("#pfMis", m).checked;
      m.remove();
      Promise.all(files.map(function (f) { return compress(f); })).then(function (blobs) {
        return Promise.all(blobs.map(function (b, i) {
          var id = "ph_" + Date.now() + "_" + i + Math.random().toString(36).slice(2, 5), misId = null;
          if (toMis) {
            misId = "m_" + Date.now() + "_" + i + Math.random().toString(36).slice(2, 5);
            var it = { id: misId, date: date, subject: sub, tag: "×", title: note ? note.slice(0, 24) : "拍照错题 " + date.slice(5), knowledge: kn, note: note || "（见错题相册照片）", photoId: id };
            appState.mistakes.unshift(it); try { srEnsure(it); } catch (e) {}
          }
          return dbOp("readwrite", function (s) { return s.put({ id: id, subject: sub, date: date, knowledge: kn, note: note, blob: b, createdAt: Date.now() + i, mistakeId: misId }); });
        }));
      }).then(function () { if (toMis) { try { saveState(); } catch (e) {} } toast("已保存 " + files.length + " 张错题照片"); renderPhotos(); })
        .catch(function (e) { toast("保存失败：" + (e && e.message || e)); });
    });
  }
  function photoView(id) {
    dbOp("readonly", function (s) { return s.get(id); }).then(function (p) {
      if (!p) return;
      var u = URL.createObjectURL(p.blob), m = document.createElement("div"); m.className = "v94-mask";
      m.innerHTML = '<div class="v94-dlg space-y-2"><img alt="" style="width:100%;border-radius:12px" src="' + u + '">' +
        '<p class="text-xs"><b>' + esc(p.subject) + "</b> · " + esc(p.date) + (p.knowledge ? " · " + esc(p.knowledge) : "") + (p.mistakeId ? " · 已在错题本" : "") + '</p>' +
        (p.note ? '<p class="text-sm">' + esc(p.note) + '</p>' : "") +
        '<div class="flex justify-end gap-2"><button type="button" class="v94-btn danger" data-act="del">删除</button><button type="button" class="v94-btn" data-act="close">关闭</button></div></div>';
      document.body.appendChild(m);
      var armed = false;
      m.addEventListener("click", function (e) {
        var a = e.target.getAttribute && e.target.getAttribute("data-act");
        if (e.target === m || a === "close") { URL.revokeObjectURL(u); m.remove(); return; }
        if (a === "del") {
          if (!armed) { armed = true; e.target.textContent = "再点一次确认删除"; return; }
          dbOp("readwrite", function (s) { return s.delete(id); }).then(function () { URL.revokeObjectURL(u); m.remove(); toast("已删除照片"); renderPhotos(); });
        }
      });
    });
  }

  /* ---------- 7. 分屏看题 ---------- */
  var split = lsGet(K_SPLIT, { w: 46 }), zoom = 1, pdfDoc = null, pdfIO = null;
  function applySplitWidth() { document.documentElement.style.setProperty("--sp-w", split.w + "%"); }
  function buildSplit() {
    if ($("#v94SplitPane")) return;
    var p = document.createElement("div"); p.id = "v94SplitPane";
    p.innerHTML = '<div class="tb"><label>📂 打开题目 / PDF<input id="v94SplitFile" type="file" accept=".pdf,image/*,.txt,.md,.csv,.doc,.docx,.ppt,.pptx" hidden></label>' +
      '<button type="button" data-sp="zi">放大＋</button><button type="button" data-sp="zo">缩小－</button><button type="button" data-sp="fit">适应宽度</button>' +
      '<button type="button" data-sp="w-">窄</button><button type="button" data-sp="w+">宽</button><span style="flex:1"></span><button type="button" data-sp="close">关闭分屏 ✕</button></div>' +
      '<div id="v94SplitBody"><p style="padding:24px;text-align:center;opacity:.7;font-size:14px;line-height:1.8">点左上角“打开题目 / PDF”，选择试卷 PDF 或错题图片。<br>右边继续打卡、勾选、写错因，不用来回切换。</p></div>';
    document.body.appendChild(p); applySplitWidth();
  }
  function toggleSplit(on) {
    document.body.classList.toggle("v94-split", on);
    Array.prototype.slice.call(document.querySelectorAll("[data-v94-split-open]")).forEach(function (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); });
    var menu = $("#topMoreDropdown"); if (menu) menu.classList.add("hidden");
    try { window.dispatchEvent(new Event("resize")); } catch (e) {}
  }
  function renderPdfPage(w) {
    if (w._done || !pdfDoc) return; w._done = true;
    pdfDoc.getPage(Number(w.dataset.p)).then(function (pg) {
      var base = pg.getViewport({ scale: 1 }), cssW = w.clientWidth || 600, dpr = Math.min(2, window.devicePixelRatio || 1);
      var vp = pg.getViewport({ scale: cssW / base.width * dpr }), cv = document.createElement("canvas");
      cv.width = vp.width; cv.height = vp.height; cv.style.width = "100%"; cv.style.height = "auto"; w.innerHTML = ""; w.appendChild(cv);
      return pg.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
    }).catch(function () {});
  }
  function openFile(f) {
    var body = $("#v94SplitBody"); zoom = 1; body.innerHTML = '<div style="padding:24px;text-align:center;color:#64748b;font-size:13px">⏳ 正在打开「' + esc(f.name) + '」...</div>';
    if (pdfIO) { try { pdfIO.disconnect(); } catch (e) {} pdfIO = null; } pdfDoc = null;
    var name = f.name || "", type = f.type || "";
    var isPdf = /pdf/i.test(type) || /\.pdf$/i.test(name);
    var isImg = /^image\//i.test(type) || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name);
    var isTxt = /^text\//i.test(type) || /\.(txt|md|csv|json|log)$/i.test(name);

    if (isPdf) {
      if (!window.pdfjsLib) { body.innerHTML = '<div style="padding:24px;text-align:center;color:#ef4444">PDF 解析组件未加载，请刷新页面后重试。</div>'; return; }
      try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.js"; } catch (e) {}
      f.arrayBuffer().then(function (buf) {
        var u8 = new Uint8Array(buf);
        return window.pdfjsLib.getDocument({ data: u8 }).promise.catch(function () {
          return window.pdfjsLib.getDocument({ data: u8, disableWorker: true }).promise;
        });
      }).then(function (doc) {
        pdfDoc = doc; body.innerHTML = "";
        var wrap = document.createElement("div"); wrap.id = "v94PdfWrap"; wrap.style.width = "100%"; body.appendChild(wrap);
        pdfIO = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) renderPdfPage(en.target); }); }, { root: body, rootMargin: "800px" });
        return doc.getPage(1).then(function (p1) {
          var v = p1.getViewport({ scale: 1 }), ratio = v.height / v.width;
          for (var i = 1; i <= doc.numPages; i++) {
            var d = document.createElement("div"); d.dataset.p = i;
            d.style.cssText = "width:100%;aspect-ratio:1/" + ratio.toFixed(4) + ";margin:6px 0;background:#fff;position:relative";
            wrap.appendChild(d); pdfIO.observe(d);
          }
          // Immediately render first 2 pages so user never sees blank
          if (wrap.children[0]) renderPdfPage(wrap.children[0]);
          if (wrap.children[1]) renderPdfPage(wrap.children[1]);
        });
      }).catch(function (e) {
        body.innerHTML = '<div style="padding:24px;text-align:center;color:#ef4444;font-size:13px">PDF 打开失败：' + esc(e && e.message || e) + '<br><span style="color:#64748b">请确认文件未加密或未损坏。</span></div>';
      });
    } else if (isImg) {
      var fr = new FileReader();
      fr.onload = function () {
        body.innerHTML = "";
        var im = document.createElement("img"); im.id = "v94SplitImg"; im.src = fr.result; im.style.cssText = "width:100%;height:auto;display:block";
        body.appendChild(im);
      };
      fr.onerror = function () { body.innerHTML = '<div style="padding:24px;text-align:center;color:#ef4444">图片读取失败</div>'; };
      fr.readAsDataURL(f);
    } else if (isTxt) {
      var fr2 = new FileReader();
      fr2.onload = function () {
        body.innerHTML = '<div data-p="1" style="background:#fff;padding:18px;border-radius:10px;white-space:pre-wrap;font-size:13.5px;line-height:1.7;color:#0f172a;min-height:600px;position:relative">' + esc(fr2.result) + '</div>';
      };
      fr2.readAsText(f, "utf-8");
    } else {
      body.innerHTML = '<div style="padding:28px;text-align:center;line-height:1.8;font-size:13.5px;color:#334155">' +
        '<div style="font-size:28px;margin-bottom:8px">📄</div>' +
        '<b>' + esc(name) + '</b><br>' +
        '<span style="color:#b45309">浏览器离线环境无法直接渲染 Word (.docx) / PPT (.pptx) 等格式。</span><br>' +
        '<span style="color:#64748b;font-size:12.5px">建议先在 WPS/Word 中「另存为 PDF」或截图后打开，即可在分屏中直接高清浏览与手写涂改。</span></div>';
    }
  }
  window.v94OpenSplitFile = openFile;
  function setZoom(z) {
    zoom = Math.max(.5, Math.min(4, z));
    var w = $("#v94PdfWrap"), im = $("#v94SplitImg"), pct = zoom * 100 + "%";
    if (w) { w.style.width = pct; Array.prototype.forEach.call(w.children, function (c) { c._done = false; if (c.firstChild && c.firstChild.tagName === "CANVAS") { c.innerHTML = ""; } }); setTimeout(function () { Array.prototype.forEach.call(w.children, function (c) { pdfIO && pdfIO.unobserve(c); pdfIO && pdfIO.observe(c); }); }, 30); }
    if (im) im.style.width = pct;
  }

  /* ---------- 挂载 ---------- */
  function mkCard(id, pn) { var d = document.createElement("div"); d.id = id; d.className = "pn pn-" + pn + " rounded-2xl border p-3 sm:p-4 shadow-sm space-y-2.5"; return d; }
  function ensure() {
    var today = $("#view-today"), exam = $("#view-exam"), rev = $("#view-review");
    if (today && !$("#v94Mood")) {
      var a = mkCard("v94Mood", "sky");
      today.insertBefore(a, today.children[1] || null);
      renderMood(true);
    }
    var badgeHost = $("#v100BadgesHost");
    if (badgeHost && !$("#v94Badges")) {
      var b = mkCard("v94Badges", "gold");
      badgeHost.appendChild(b);
      renderBadges();
    }
    if (exam && !$("#v94Plan")) { exam.insertBefore(mkCard("v94Plan", "mint"), exam.firstChild); renderPlan(true); }
    if (rev && !$("#v94Photos")) { rev.insertBefore(mkCard("v94Photos", "sakura"), rev.firstChild); renderPhotos(); }
    buildSplit();
  }
  var tick = 0;
  function refresh() {
    ensure(); renderMood(false); renderPlan(false);
    if (++tick % 3 === 0) renderBadges();
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target : null; if (!t) return;
    var b = t.closest("[data-v94]"); if (b) {
      var a = b.getAttribute("data-v94");
      if (a === "badge-toggle") { badgeOpen = !badgeOpen; renderBadges(); }
      else if (a === "poster-week") showPoster("week"); else if (a === "poster-month") showPoster("month");
      return;
    }
    var mo = t.closest("[data-v94-mood]"); if (mo) { var p = mo.getAttribute("data-v94-mood").split(":"); setMood(p[0], Number(p[1])); setTimeout(renderBadges, 0); return; }
    var ph = t.closest("[data-v94-photo]"); if (ph) { photoView(ph.getAttribute("data-v94-photo")); return; }
    if (t.closest("[data-v94-split-open]")) { toggleSplit(true); return; }
    var sp = t.closest("[data-sp]"); if (sp) {
      var k = sp.getAttribute("data-sp");
      if (k === "close") toggleSplit(false);
      else if (k === "zi") setZoom(zoom + .25); else if (k === "zo") setZoom(zoom - .25); else if (k === "fit") setZoom(1);
      else if (k === "w+" || k === "w-") { split.w = Math.max(30, Math.min(70, split.w + (k === "w+" ? 6 : -6))); lsSet(K_SPLIT, split); applySplitWidth(); setTimeout(function () { setZoom(zoom); }, 50); }
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "v94PhotoInput") { var fs = Array.prototype.slice.call(t.files || []); t.value = ""; if (fs.length) photoForm(fs); }
    else if (t.id === "v94PhotoFilter") { photoFilter = t.value; renderPhotos(); }
    else if (t.id === "v94SplitFile") { if (t.files && t.files[0]) openFile(t.files[0]); t.value = ""; }
    else if (t.getAttribute && t.getAttribute("data-v94-target")) {
      var s = t.getAttribute("data-v94-target"), v = Number(t.value); if (!isFinite(v) || v < 0) return;
      var tg = normalizeScoreTargets(appState.scoreTargets); tg[s] = v; appState.scoreTargets = tg; try { saveState(); } catch (er) {} renderPlan(true); toast("目标已更新");
    }
  });

  window.v94Refresh = refresh;
  window.v94Debug = { metrics: metrics, posterStats: posterStats, planRows: planRows, drawPoster: drawPoster, setMood: setMood };
  function start() { ensure(); setInterval(function(){ if (!document.hidden) refresh(); }, 3500); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else setTimeout(start, 0);
})();
