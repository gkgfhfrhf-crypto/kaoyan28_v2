/* 28考研打卡 · v152 全量动态双锁考卷、全站分科筛选与极速优化引擎
 * 1. 119 套密封考卷 + 完整逐题步骤解析（行内右侧双锁：原题到点二次确认拆封，答案提交答题卡批改后才解锁）
 * 2. 动态计划绑定：顺延/改期自动同步更新考卷日期、时段与解锁时间
 * 3. 全站统一分科筛选（去掉“全部”与“全部阶段”；英语/政治无阶段；已录分仅分科无阶段）
 * 4. 考后成绩录入 & 单卷复盘：分科切换 + 搜索 + 折叠展开 + 未录分快筛
 * 5. 答案一键记入错题本 + 跨设备备份自动纳入拆封/改期状态 + 绘图台静默预热与图标局部刷新
 */
(function () {
  if (window.__V152_UPGRADE_LOADED__) return;
  window.__V152_UPGRADE_LOADED__ = true;

  const UNSEAL_KEY = "kaoyan28_v152_unsealed";
  const RESCHED_KEY = "kaoyan28_v152_rescheduled";
  const SUB_META = [
    { id: "math", name: "考研数学", short: "数学", bg: "#EFF6FF", bd: "#93C5FD", fg: "#1D4ED8", solid: "#1D4ED8" },
    { id: "signal", name: "西大844信号", short: "844信号", bg: "#ECFEFF", bd: "#67E8F9", fg: "#0E7490", solid: "#0891B2" },
    { id: "english", name: "考研英语", short: "英语", bg: "#FFF7ED", bd: "#FDBA74", fg: "#C2410C", solid: "#C2410C" },
    { id: "politics", name: "考研政治", short: "政治", bg: "#F5F3FF", bd: "#C4B5FD", fg: "#6D28D9", solid: "#7C3AED" }
  ];
  const SUB_MAP = {};
  SUB_META.forEach(s => { SUB_MAP[s.id] = s; });

  /* ==================== 0. Scoped Fast Icon Refresh (Eliminates Full-DOM Lucide Lag) ==================== */
  let _iconTimer = null;
  window.__v152RefreshIcons = function () {
    if (!window.lucide || !window.lucide.createIcons) return;
    if (_iconTimer) return;
    _iconTimer = requestAnimationFrame(function () {
      _iconTimer = null;
      try {
        const unrendered = document.querySelectorAll("i[data-lucide]:not([data-v152-ic])");
        if (!unrendered.length) return;
        unrendered.forEach(el => el.setAttribute("data-v152-ic", "1"));
        window.lucide.createIcons();
      } catch (e) {}
    });
  };

  /* ==================== 1. Clean Pastel Styles & Contextual Hourglass ==================== */
  const css = document.createElement("style");
  css.id = "v152-upgrade-css";
  css.textContent = [
    ".v152-pill{display:inline-flex;align-items:center;gap:3px;padding:3px 8px;border-radius:7px;font-size:10.5px;font-weight:700;border:1px solid transparent;cursor:pointer;transition:all .15s;white-space:nowrap;line-height:1.25}",
    ".v152-pill:hover{filter:brightness(.96);transform:translateY(-0.5px)}",
    ".v152-pill.locked{background:#FFF7ED;border-color:#FDBA74;color:#9A3412}",
    ".v152-pill.ready{background:#E0F2FE;border-color:#38BDF8;color:#0369A1;box-shadow:0 0 0 1px rgba(56,189,248,.25)}",
    ".v152-pill.open{background:#DBEAFE;border-color:#60A5FA;color:#1D4ED8}",
    ".v152-pill.ans-locked{background:#F8FAFC;border-color:#CBD5E1;color:#64748B}",
    ".v152-pill.ans-open{background:#ECFDF5;border-color:#6EE7B7;color:#047857}",
    ".v152-pill.resched{background:#F5F3FF;border-color:#DDD6FE;color:#6D28D9}",
    ".v152-subbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px}",
    ".v152-subbtn{padding:4px 10px;border-radius:9px;font-size:11px;font-weight:700;border:1px solid #E2E8F0;background:#fff;color:#475569;cursor:pointer;transition:all .14s}",
    ".v152-subbtn.on{color:#fff!important;border-color:transparent!important;box-shadow:0 2px 6px rgba(15,23,42,.12)}",
    ".v152-modal-bg{position:fixed;inset:0;z-index:95;display:none;align-items:center;justify-content:center;padding:14px;background:rgba(15,23,42,.48);backdrop-filter:blur(3px)}",
    ".v152-modal-bg.open{display:flex}",
    ".v152-paper-shell{width:min(860px,calc(100vw - 24px));max-height:calc(100vh - 28px);display:flex;flex-direction:column;border-radius:20px;background:#fff;border:1.5px solid #BAE6FD;box-shadow:0 24px 64px rgba(15,23,42,.28);overflow:hidden}",
    ".v152-paper-head{padding:14px 18px;border-bottom:1px solid #E2E8F0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;background:linear-gradient(135deg,#F0F9FF,#EFF6FF)}",
    ".v152-paper-body{padding:16px 20px;overflow:auto;flex:1;line-height:1.75;font-size:13.5px;color:#1E293B}",
    ".v152-q-stem{font-family:'STSong','Songti SC','Noto Serif CJK SC','Times New Roman',Georgia,serif;font-size:16.5px;line-height:2.3;color:#0F172A;word-break:break-word}html.dark .v152-q-stem{color:#F8FAFC}.v152-ans{font-family:'STSong','Songti SC','Noto Serif CJK SC','Times New Roman',Georgia,serif;font-size:15.5px;line-height:2.25;word-break:break-word}.v152-var{font-family:'Times New Roman','STIX Two Math','Cambria Math',Georgia,serif;font-style:italic;padding:0 0.3px}.v152-rm{font-family:'Times New Roman','STIX Two Math',Georgia,serif;font-style:normal}.v152-q-stem sup,.v152-ans sup{font-family:'Times New Roman',serif;font-size:0.74em;line-height:0;vertical-align:super;position:relative;top:-0.06em}.v152-q-stem sub,.v152-ans sub{font-family:'Times New Roman',serif;font-size:0.74em;line-height:0;vertical-align:sub;position:relative;bottom:-0.05em}.v152-frac{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;margin:4px 3px;line-height:1.2;font-size:0.94em}.v152-num{padding:0 5px 2px;border-bottom:1.15px solid currentColor;text-align:center}.v152-den{padding:2px 5px 0;text-align:center}.v152-frac .v152-int-svg{width:0.62em;height:1.55em}.v152-frac .v152-op-lim{min-height:1.55em;font-size:0.68em}.v152-frac-sm{font-size:0.86em;line-height:1.06;margin:1px 1px}.v152-frac-sm .v152-num{padding:0 3px 1px;border-bottom-width:1px}.v152-frac-sm .v152-den{padding:1px 3px 0}.v152-pfrac{display:inline-flex;align-items:center;vertical-align:middle;margin:0 2px;padding:1px 5px;border-left:1.3px solid currentColor;border-right:1.3px solid currentColor;border-radius:7px / 48%}.v152-sqrt{display:inline-flex;align-items:stretch;vertical-align:middle;margin:0 2px;line-height:1.18}.v152-rad{font-family:'Times New Roman','Cambria Math',serif;font-size:1.2em;line-height:1;padding-right:1px}.v152-radicand{border-top:1.15px solid currentColor;padding:1px 4px 0 2px;font-size:0.96em}.v152-mat{display:inline-flex;align-items:center;vertical-align:middle;margin:5px 5px;padding:4px 9px;border-left:1.5px solid currentColor;border-right:1.5px solid currentColor;border-radius:9px / 48%;line-height:1.45}.v152-mat-grid{display:inline-grid;gap:3px 15px;text-align:center;font-family:'Times New Roman',serif;font-size:0.97em}.v152-op-wrap{display:inline-flex;align-items:center;vertical-align:middle;margin:3px 3px 3px 1px;line-height:1}.v152-int-svg{width:0.78em;height:2.05em;display:inline-block;flex-shrink:0;overflow:visible}.v152-iint-svg{width:1.25em}.v152-sum-sym{font-family:'Times New Roman',serif;font-size:1.65em;line-height:0.95;font-weight:400}.v152-op-lim{display:inline-flex;flex-direction:column;justify-content:space-between;font-family:'Times New Roman',serif;font-size:0.74em;line-height:1.1;margin-left:0;text-align:left;min-height:2.05em}.v152-op-hi{padding-bottom:2px}.v152-op-lo{margin-left:-0.2em;padding-top:2px}.v152-op-wrap:has(.v152-frac-sm) .v152-int-svg{height:2.55em;width:0.88em}.v152-op-wrap:has(.v152-frac-sm) .v152-op-lim{gap:4px}.v152-lim-wrap{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.08;margin:0 4px}.v152-lim-sub{font-family:'Times New Roman',serif;font-size:0.74em;margin-top:1px}.v152-opt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 24px;margin-top:12px;padding:4px 2px}.v152-opt-grid.v152-opt-4{grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 16px}.v152-opt-item{display:flex;align-items:center;gap:7px;min-width:0;line-height:2.0}.v152-opt-lbl{font-family:'Times New Roman',serif;font-weight:700;font-size:16px;color:#0F172A;flex-shrink:0}html.dark .v152-opt-lbl{color:#93C5FD}.v152-opt-txt{min-width:0;word-break:break-word}.v152-fig-box{margin:12px auto 6px;padding:12px 10px 8px;border:1px solid #E2E8F0;border-radius:10px;background:#FAFCFF;color:#0F172A;text-align:center}html.dark .v152-fig-box{background:#0F172A;border-color:#334155;color:#E2E8F0}.v152-fig-cap{margin-top:6px;font-family:-apple-system,BlinkMacSystemFont,'Noto Sans SC',sans-serif;font-size:12px;color:#475569;font-weight:600}html.dark .v152-fig-cap{color:#94A3B8}@media(max-width:600px){.v152-opt-grid{grid-template-columns:1fr;gap:10px}.v152-opt-grid.v152-opt-4{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 18px}}.v152-sec-h{margin:16px 0 10px;padding:7px 12px;border-radius:10px;background:#F1F5F9;border-left:4px solid #0284C7;font-weight:800;font-size:13px;color:#0F172A}",
    ".v152-passage{padding:12px 14px;margin:8px 0 12px;border-radius:12px;background:#FFFBEB;border:1px solid #FDE68A;font-size:13px;line-height:1.75;color:#1E293B}",
    ".v152-qcard{padding:11px 14px;margin-bottom:10px;border-radius:12px;border:1px solid #E2E8F0;background:#fff}",
    ".v152-ansbox{margin-top:9px;padding:10px 12px;border-radius:10px;background:#ECFDF5;border:1px solid #A7F3D0;font-size:12.5px;line-height:1.7;color:#064E3B}",
    ".v152-hourglass{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;background:#FFF7ED;border:1px solid #FDBA74;color:#B45309;font-size:11.5px;font-weight:800;font-variant-numeric:tabular-nums}",
    ".v152-hg-spin{display:inline-block;animation:v152HgFlip 2.4s ease-in-out infinite}",
    "@keyframes v152HgFlip{0%,70%{transform:rotate(0deg)}85%,100%{transform:rotate(180deg)}}",
    ".v152-toolbar-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px}",
    "html.dark-mode .v152-paper-shell{background:#0F172A;border-color:#0E7490;color:#E2E8F0}",
    "html.dark-mode .v152-paper-head{background:#111C2E;border-color:#1E293B}",
    "html.dark-mode .v152-paper-body{color:#E2E8F0}",
    "html.dark-mode .v152-qcard{background:#111C2E;border-color:#334155}",
    "html.dark-mode .v152-sec-h{background:#1E293B;color:#F8FAFC}",
    "html.dark-mode .v152-passage{background:#1E293B;border-color:#475569;color:#E2E8F0}",
    "html.dark-mode .v152-ansbox{background:#064E3B;border-color:#059669;color:#D1FAE5}",
    "html.dark-mode .v152-subbtn{background:#111C2E;border-color:#334155;color:#CBD5E1}",
    "html.dark-mode #v159SolPdfShell{background:#111C2E;border-color:#334155;color:#F1F5F9}",
    "html.dark-mode #v159PdfBody{background:#0B1220!important}"
  ].join("");
  document.head.appendChild(css);

  /* ==================== 2. State Helpers (Unseal + Dynamic Reschedule + Backup Sync) ==================== */
  function lsRead(k, dft) {
    try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v && typeof v === "object" ? v : dft; } catch (e) { return dft; }
  }
  function lsWrite(k, obj) {
    try { localStorage.setItem(k, JSON.stringify(obj)); } catch (e) {}
    // Mirror into appState for cross-device JSON backup / cloud sync
    try {
      if (typeof appState !== "undefined" && appState) {
        if (k === UNSEAL_KEY) appState.v152Unsealed = obj;
        if (k === RESCHED_KEY) appState.v152Rescheduled = obj;
        if (typeof saveState === "function") saveState();
      }
    } catch (e) {}
  }
  function getUnsealedMap() {
    const local = lsRead(UNSEAL_KEY, {});
    const fromState = (typeof appState !== "undefined" && appState && appState.v152Unsealed) || {};
    return Object.assign({}, fromState, local);
  }
  function getReschedMap() {
    const local = lsRead(RESCHED_KEY, {});
    const fromState = (typeof appState !== "undefined" && appState && appState.v152Rescheduled) || {};
    return Object.assign({}, fromState, local);
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }
  function toast(msg) {
    try { if (typeof showToast === "function") { showToast(msg); return; } } catch (e) {}
  }

  // Decode single sealed paper on demand (UTF-8 safe Base64)
  const _paperCache = {};
  function decodePaper(origKey) {
    if (_paperCache[origKey]) return _paperCache[origKey];
    const b64 = (window.__V152_VAULT_SEALED__ || {})[origKey];
    if (!b64) return null;
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const jsonStr = new TextDecoder("utf-8").decode(bytes);
      const obj = JSON.parse(jsonStr);
      _paperCache[origKey] = obj;
      return obj;
    } catch (e) { return null; }
  }

  // Resolve effective schedule (date, timeRange, OPEN_AT timestamp) dynamically!
  function parseStartHM(tr) {
    const m = /(\d{1,2}):(\d{2})/.exec(String(tr || ""));
    return m ? [Number(m[1]), Number(m[2])] : [8, 0];
  }
  const scheduledPapers = new Map();
  if (typeof SCHEDULE_DATA !== "undefined") {
    for (const day of SCHEDULE_DATA) {
      for (const task of day.tasks) {
        if (task.vault_orig_key) scheduledPapers.set(task.vault_orig_key, { date: day.date, task });
      }
    }
  }
  function originalPaperKey(date, sub) {
    const task = typeof SCHEDULE_MAP === "undefined" ? null :
      SCHEDULE_MAP[date]?.tasks.find(item => item.id === sub && item.is_exam);
    const key = date + "__" + sub;
    return task?.vault_orig_key || (scheduledPapers.has(key) ? null : key);
  }
  window.__v152OriginalPaperKey = originalPaperKey;
  function getEffectiveSchedule(origKey, changes = getReschedMap()) {
    const meta = (window.__V152_VAULT_META__ || {})[origKey];
    const resched = changes[origKey];
    const scheduled = scheduledPapers.get(origKey);
    let effDate = scheduled?.date || (meta ? meta.date : origKey.split("__")[0]);
    let effTime = scheduled?.task.exam_slot_hint || (meta ? meta.timeRange : "08:00-11:00");
    let moved = false;

    // 1. Explicit reschedule record
    if (resched && resched.date) {
      effDate = resched.date;
      if (resched.timeRange) effTime = resched.timeRange;
      moved = true;
    } else if (typeof appState !== "undefined" && appState && appState.customTasks && meta) {
      // 2. Auto-detect if user postponed this exam task via v149 postpone assistant
      const sub = meta.sub;
      const origDate = scheduled?.date || meta.date;
      const skipped = ((appState.skippedTasks || {})[origDate]) || [];
      if (skipped.indexOf(sub) !== -1) {
        const cDates = Object.keys(appState.customTasks).sort();
        for (let i = 0; i < cDates.length; i++) {
          const cd = cDates[i];
          const arr = appState.customTasks[cd] || [];
          const hit = arr.find(ct => ct && (ct.sourceOrigKey === origKey || (String(ct.title || "").indexOf(meta.shortTitle.slice(0, 8)) !== -1)));
          if (hit) {
            effDate = cd;
            if (hit.time_range) effTime = hit.time_range;
            moved = true;
            break;
          }
        }
      }
    }

    if (/^ext-/.test(effDate)) {
      return { origKey, date: effDate, timeRange: effTime, openAt: 0, openText: "拓展库（二次确认拆封开考，亦可点改期定时上锁）", moved };
    }
    const parts = effDate.split("-").map(Number);
    const hm = parseStartHM(effTime);
    const openAt = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1, hm[0], hm[1], 0).getTime();
    const pad2 = n => String(n).padStart(2, "0");
    const openText = parts[0] + "年" + pad2(parts[1]) + "月" + pad2(parts[2]) + "日 " + pad2(hm[0]) + ":" + pad2(hm[1]);
    return { origKey, date: effDate, timeRange: effTime, openAt, openText, moved };
  }

  function isTimeReached(origKey) {
    return Date.now() >= getEffectiveSchedule(origKey).openAt;
  }
  function isPaperUnsealed(origKey) {
    const u = getUnsealedMap()[origKey];
    if (!u || !u.unsealed) return false;
    // If user rescheduled the exam into the future AFTER unsealing, automatically re-lock!
    if (!isTimeReached(origKey)) return false;
    return true;
  }

  // Answer lock: NEVER unlocks by time! Requires answer sheet uploaded/filled AND grading completed (score/AI report/corrected)
  function getAnswerLockStatus(dateStr, sub, origKey) {
    const eff = origKey ? getEffectiveSchedule(origKey) : { date: dateStr };
    const datesToCheck = Array.from(new Set([dateStr, eff.date].filter(Boolean)));
    let hasSheet = false, hasGraded = false;
    datesToCheck.forEach(ds => {
      try {
        if (typeof v42Assets === "function") {
          const a = v42Assets(ds, sub);
          if (a && ((a.idx && a.idx.total > 0) || a.hasSheet)) hasSheet = true;
        }
      } catch (e) {}
      const rec = (typeof appState !== "undefined" && appState.exams && appState.exams[ds] && appState.exams[ds][sub]) || null;
      if (rec) {
        if (rec.sheet && Object.keys(rec.sheet).length > 0) hasSheet = true;
        const hasScore = rec.score !== "" && rec.score !== null && rec.score !== undefined;
        if (hasScore || rec.corrected || rec.aiReport) hasGraded = true;
      }
    });
    return { unlocked: hasSheet && hasGraded, hasSheet, hasGraded };
  }

  function fmtCountdown(ms) {
    if (ms <= 0) return "已到开考时间";
    const totalMin = Math.ceil(ms / 60000);
    const days = Math.floor(totalMin / 1440);
    const hrs = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    if (days > 0) return days + " 天 " + hrs + " 小时 " + mins + " 分";
    if (hrs > 0) return hrs + " 小时 " + mins + " 分";
    return mins + " 分钟";
  }

  /* ==================== 3. Row Right-Side Dual-Lock Buttons HTML ==================== */
  window.__v152DualLockBtnsHtml = function (dateStr, sub) {
    const origKey = originalPaperKey(dateStr, sub);
    const meta = (window.__V152_VAULT_META__ || {})[origKey];
    if (!meta) return "";
    const eff = getEffectiveSchedule(origKey);
    const reached = Date.now() >= eff.openAt;
    const unsealed = isPaperUnsealed(origKey);
    const ansSt = getAnswerLockStatus(dateStr, sub, origKey);

    const reschedBadge = eff.moved
      ? '<span class="v152-pill resched" data-v152-resched="' + origKey + '" title="已改期至 ' + esc(eff.openText) + '，点击调整">📅 ' + esc(eff.date.slice(5)) + '</span>'
      : '<button type="button" data-v152-resched="' + origKey + '" class="v152-pill resched" title="调整本场考试日期/时段（解锁时间同步更新）">📅 改期</button>';

    if (meta.paperType === "real_shell") {
      return '<button type="button" data-v152-paper="' + origKey + '" class="v152-pill open" style="background:#FEF3C7;border-color:#F59E0B;color:#92400E" title="配合纸质历年真题卷闭卷演练（含考场策略与180分钟计时）">📜 真题实战壳</button>' + reschedBadge;
    }

    const typeTag = meta.paperType === "chapter"
      ? '<span class="v152-pill" style="background:#ECFEFF;border-color:#A5F3FC;color:#0E7490;cursor:default" title="精简纯章测：90分钟 / 100分">90m·100分</span>'
      : (meta.paperType === "real_pdf" || meta.paperType === "real_full"
          ? '<span class="v152-pill" style="background:#FEF3C7;border-color:#F59E0B;color:#92400E;cursor:default" title="官方历年真题原卷（' + (meta.totalScore || 150) + '分 · 双锁保护）">' + (meta.isExtension ? '早年真题·' + meta.totalScore + '分' : '官方真题') + '</span>'
          : '');

    let paperBtn = "";
    if (!reached) {
      paperBtn = '<button type="button" data-v152-paper="' + origKey + '" class="v152-pill locked" title="未到开考时间：' + esc(eff.openText) + '">🔒 试卷原题</button>';
    } else if (!unsealed) {
      paperBtn = '<button type="button" data-v152-paper="' + origKey + '" class="v152-pill ready" title="已到开考时间，点击确认拆封">🔓 待确认拆封</button>';
    } else {
      paperBtn = '<button type="button" data-v152-paper="' + origKey + '" class="v152-pill open" title="已拆封，查看完整原卷">📄 查看试卷</button>';
    }

    const ansBtn = ansSt.unlocked
      ? '<button type="button" data-v152-ans="' + origKey + '" class="v152-pill ans-open" title="已完成提交与批改，查看完整三段式解析">🔑 标准答案</button>'
      : '<button type="button" data-v152-ans="' + origKey + '" class="v152-pill ans-locked" title="提交答题卡并批改完成后解锁">🔒 标准答案</button>';

    return typeTag + paperBtn + ansBtn + reschedBadge;
  };

  /* ==================== 4. Gate Modals (Exact .v93-gate Aesthetic + Confirmation + Reschedule) ==================== */
  function ensureGateModal() {
    let el = document.getElementById("v152GateModal");
    if (el) return el;
    el = document.createElement("div");
    el.id = "v152GateModal";
    el.className = "v93-gate hidden";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.innerHTML = '<div class="v93-gate-panel" id="v152GatePanel"></div>';
    document.body.appendChild(el);
    el.addEventListener("click", e => { if (e.target === el) closeGateModal(); });
    return el;
  }
  function closeGateModal() {
    const el = document.getElementById("v152GateModal");
    if (el) el.classList.add("hidden");
  }

  function openRealShellModal(origKey) {
    const meta = (window.__V152_VAULT_META__ || {})[origKey];
    const paper = decodePaper(origKey);
    if (!meta || !paper) return;
    const eff = getEffectiveSchedule(origKey);
    const modal = ensureGateModal();
    const panel = document.getElementById("v152GatePanel");
    panel.innerHTML =
      '<div class="v93-gate-icon" style="background:#FEF3C7;border-color:#F59E0B" aria-hidden="true">📜</div>' +
      '<h3>' + esc(meta.code) + ' · 历年真题实战壳</h3>' +
      '<p class="v93-gate-sub"><b>' + esc(meta.shortTitle) + '</b><br>排期：<b>' + esc(eff.openText) + '</b>（满分 ' + meta.totalScore + ' 分 / 限时 ' + meta.durationMin + ' 分钟）<br>本场为真实年份历年真题，请直接使用手头纸质真题卷闭卷作答，考后在此录分与归档错题。</p>' +
      '<div class="v93-gate-when" style="text-align:left;background:#FFFBEB;border-color:#FDE68A">' +
        '<div style="font-weight:800;color:#92400E;font-size:12px;margin-bottom:4px">考场策略与阅卷红线：</div>' +
        '<ul style="margin:0;padding-left:18px;font-size:12px;line-height:1.65;color:#1E293B">' + (paper.shellGuideHtml || '') + '</ul>' +
      '</div>' +
      '<div class="v93-gate-actions" style="flex-wrap:wrap">' +
        '<button type="button" id="v152GateClose" class="v93-gate-cancel">关闭</button>' +
        '<button type="button" id="v152ShellTimer" class="v93-gate-confirm" style="background:#0F766E">⏳ 启动' + meta.durationMin + '分钟真题计时</button>' +
        '<button type="button" id="v152ShellGrade" class="v93-gate-confirm" style="background:#0284C7">📝 答题卡 / 批改录分</button>' +
      '</div>';
    modal.classList.remove("hidden");
    document.getElementById("v152GateClose").onclick = closeGateModal;
    document.getElementById("v152ShellTimer").onclick = () => {
      closeGateModal();
      try {
        if (typeof startPresetTimer === "function") startPresetTimer(meta.durationMin || 180, meta.code + " 真题闭卷", eff.timeRange || "08:30-11:30");
      } catch (e) {}
    };
    document.getElementById("v152ShellGrade").onclick = () => {
      closeGateModal();
      const trigger = document.querySelector('[data-v42-open="' + getEffectiveSchedule(origKey).date + '"][data-v42-sub="' + meta.sub + '"][data-v42-tab="grid"]');
      if (trigger) trigger.click();
      else toast("请在下方的答题卡与成绩录入区记录本场真题得分");
    };
  }

  function openPaperGate(origKey) {
    const meta = (window.__V152_VAULT_META__ || {})[origKey];
    if (!meta) return;
    if (meta.paperType === "real_shell") { openRealShellModal(origKey); return; }
    const eff = getEffectiveSchedule(origKey);
    const now = Date.now();
    const reached = now >= eff.openAt;
    if (reached && isPaperUnsealed(origKey)) {
      openPaperViewer(origKey, false);
      return;
    }

    const modal = ensureGateModal();
    const panel = document.getElementById("v152GatePanel");
    if (!reached) {
      const leftMs = eff.openAt - now;
      const days = Math.max(0, Math.floor(leftMs / 86400000));
      panel.innerHTML =
        '<div class="v93-gate-icon" aria-hidden="true">🔒</div>' +
        '<h3>' + esc(meta.code) + ' · 未到开考时间</h3>' +
        '<p class="v93-gate-sub"><b>' + esc(meta.shortTitle) + '</b> 已严格密封；到达排期开考时刻 <b>' + esc(eff.openText) + '</b> 后开放二次确认拆封，考前无法提前查看试题。</p>' +
        '<div class="v93-gate-when">' +
          '<span>距离开考解锁</span>' +
          '<b>' + (days > 0 ? days : '&lt;1') + '</b>' +
          '<span>天（剩余 ' + esc(fmtCountdown(leftMs)) + '）</span>' +
          '<small>' + esc(eff.date) + ' ' + esc(eff.timeRange) + (eff.moved ? ' · 已随计划改期同步' : ' · 对齐当前复习计划') + '</small>' +
        '</div>' +
        '<div class="v93-gate-actions">' +
          '<button type="button" id="v152GateClose" class="v93-gate-cancel">返回复习</button>' +
          '<button type="button" id="v152GateToResched" class="v93-gate-cancel" style="border-color:#C4B5FD;color:#6D28D9;background:#F5F3FF">📅 改期/换时段</button>' +
        '</div>' +
        '<p class="v93-gate-tip">若当日有事需调整考试时间，点「改期/换时段」或在今日页顺延任务，解锁时间将自动同步更新。</p>';
      modal.classList.remove("hidden");
      document.getElementById("v152GateClose").onclick = closeGateModal;
      document.getElementById("v152GateToResched").onclick = () => { closeGateModal(); openReschedModal(origKey); };
    } else {
      // Time reached -> Mandatory User Confirmation Gate!
      panel.innerHTML =
        '<div class="v93-gate-icon" style="background:#E0F2FE;border-color:#7DD3FC" aria-hidden="true">🔓</div>' +
        '<h3>' + esc(meta.code) + ' · 确认拆封开考？</h3>' +
        '<p class="v93-gate-sub"><b>' + esc(meta.title) + '</b><br>已到达开考时间（<b>' + esc(eff.openText) + '</b>）。拆封前请确认已备好空白草稿纸与答题卡，准备进入闭卷限时作答。</p>' +
        '<div class="v93-gate-when" style="background:#F0F9FF;border-color:#BAE6FD">' +
          '<span>考试规格</span>' +
          '<b style="font-size:18px;color:#0369A1">' + meta.totalScore + ' 分 / ' + meta.durationMin + ' 分钟</b>' +
          '<small>' + esc(meta.blueprint) + '</small>' +
        '</div>' +
        '<div class="v93-gate-actions" style="flex-wrap:wrap">' +
          '<button type="button" id="v152GateClose" class="v93-gate-cancel">暂不拆封</button>' +
          '<button type="button" id="v152GateConfirmOnly" class="v93-gate-confirm" style="background:#0284C7">确认拆封查看原卷</button>' +
          '<button type="button" id="v152GateConfirmTimer" class="v93-gate-confirm" style="background:#0F766E">⏳ 拆封并启动' + (meta.durationMin || 180) + '分钟计时</button>' +
        '</div>' +
        '<p class="v93-gate-tip">提示：「标准答案与逐题解析」仍保持独立锁定，需提交答题卡并批改完成后才解锁。</p>';
      modal.classList.remove("hidden");
      document.getElementById("v152GateClose").onclick = closeGateModal;
      document.getElementById("v152GateConfirmOnly").onclick = () => {
        confirmUnseal(origKey, false);
      };
      document.getElementById("v152GateConfirmTimer").onclick = () => {
        confirmUnseal(origKey, true);
      };
    }
  }

  function confirmUnseal(origKey, startTimer) {
    const map = getUnsealedMap();
    map[origKey] = { unsealed: true, at: new Date().toISOString() };
    lsWrite(UNSEAL_KEY, map);
    closeGateModal();
    refreshAllExamViews();
    if (startTimer) {
      try {
        const meta = (window.__V152_VAULT_META__ || {})[origKey];
        const eff = getEffectiveSchedule(origKey);
        if (meta && typeof startPresetTimer === "function") {
          startPresetTimer(meta.durationMin || 180, meta.code + " 闭卷模考", eff.timeRange || "08:30-11:30");
        } else {
          const btnStart = document.getElementById("btnTimerStart");
          if (btnStart && btnStart.textContent.indexOf("开始") !== -1) btnStart.click();
        }
      } catch (e) {}
    }
    toast("已拆封 " + ((window.__V152_VAULT_META__ || {})[origKey] || {}).code);
    openPaperViewer(origKey, false);
  }

  function openAnswerGate(origKey) {
    const meta = (window.__V152_VAULT_META__ || {})[origKey];
    if (!meta) return;
    const st = getAnswerLockStatus(getEffectiveSchedule(origKey).date, meta.sub, origKey);
    if (st.unlocked) {
      openPaperViewer(origKey, true);
      return;
    }
    const modal = ensureGateModal();
    const panel = document.getElementById("v152GatePanel");
    const c1 = st.hasSheet ? '<span style="color:#059669;font-weight:800">✓ 已上传/填写答题卡</span>' : '<span style="color:#DC2626;font-weight:800">✗ 尚未上传或填写答题卡</span>';
    const c2 = st.hasGraded ? '<span style="color:#059669;font-weight:800">✓ 已完成批改录分</span>' : '<span style="color:#DC2626;font-weight:800">✗ 尚未完成批改或录分</span>';
    panel.innerHTML =
      '<div class="v93-gate-icon" style="background:#F8FAFC;border-color:#CBD5E1" aria-hidden="true">🔐</div>' +
      '<h3>' + esc(meta.code) + ' · 标准答案与解析已锁定</h3>' +
      '<p class="v93-gate-sub">为保证闭卷实战质量，<b>标准答案与逐题步骤解析不随时间自动解锁</b>，必须同时完成以下两项条件后自动开放：</p>' +
      '<div class="v93-gate-when" style="text-align:left;display:flex;flex-direction:column;gap:6px;background:#F8FAFC;border-color:#E2E8F0">' +
        '<div style="font-size:12.5px">① 提交答题卡：' + c1 + '</div>' +
        '<div style="font-size:12.5px">② 批改与录分：' + c2 + '</div>' +
      '</div>' +
      '<div class="v93-gate-actions">' +
        '<button type="button" id="v152GateClose" class="v93-gate-cancel">继续闭卷作答</button>' +
        '<button type="button" id="v152GateGoGrade" class="v93-gate-confirm" style="background:#0891B2">去上传答题卡 / 批改录分</button>' +
      '</div>';
    modal.classList.remove("hidden");
    document.getElementById("v152GateClose").onclick = closeGateModal;
    document.getElementById("v152GateGoGrade").onclick = () => {
      closeGateModal();
      const eff = getEffectiveSchedule(origKey);
      const trigger = document.querySelector('[data-v42-open="' + eff.date + '"][data-v42-sub="' + meta.sub + '"][data-v42-tab="grid"]');
      if (trigger) trigger.click();
      else {
        const selSub = document.getElementById("examRecordSubject");
        const selDate = document.getElementById("examRecordDate");
        if (selSub) { selSub.value = meta.sub; selSub.dispatchEvent(new Event("change")); }
        if (selDate) { selDate.value = eff.date; selDate.dispatchEvent(new Event("change")); }
        toast("已定位到考后成绩录入与答题卡区");
      }
    };
  }

  /* ==================== 5. Reschedule Modal (Updates Schedule + Lock Time Simultaneously) ==================== */
  function openReschedModal(origKey) {
    const meta = (window.__V152_VAULT_META__ || {})[origKey];
    if (!meta) return;
    const eff = getEffectiveSchedule(origKey);
    const modal = ensureGateModal();
    const panel = document.getElementById("v152GatePanel");
    panel.innerHTML =
      '<div class="v93-gate-icon" style="background:#F5F3FF;border-color:#DDD6FE" aria-hidden="true">📅</div>' +
      '<h3>调整考卷排期 · ' + esc(meta.code) + '</h3>' +
      '<p class="v93-gate-sub">修改日期或开始时段后，<b>总表排期</b>与<b>试卷原题定时解锁门</b>将同步自动更新（若改期至未来时间将自动重新上锁）。</p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">' +
        '<div><label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px">新考试日期</label>' +
        '<input type="date" id="v152ReDate" value="' + esc(eff.date) + '" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:10px;font-size:13px"></div>' +
        '<div><label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px">新考试时段（如 14:00-17:00）</label>' +
        '<input type="text" id="v152ReTime" value="' + esc(eff.timeRange) + '" style="width:100%;padding:7px 9px;border:1px solid #CBD5E1;border-radius:10px;font-size:13px"></div>' +
      '</div>' +
      '<div class="v93-gate-actions" style="margin-top:16px">' +
        '<button type="button" id="v152GateClose" class="v93-gate-cancel">取消</button>' +
        (eff.moved ? '<button type="button" id="v152ReReset" class="v93-gate-cancel" style="color:#B45309;border-color:#FCD34D">恢复原计划</button>' : '') +
        '<button type="button" id="v152ReSave" class="v93-gate-confirm" style="background:#6D28D9">保存并同步锁门</button>' +
      '</div>';
    modal.classList.remove("hidden");
    document.getElementById("v152GateClose").onclick = closeGateModal;
    const resetBtn = document.getElementById("v152ReReset");
    if (resetBtn) resetBtn.onclick = () => {
      const m = getReschedMap();
      delete m[origKey];
      lsWrite(RESCHED_KEY, m);
      closeGateModal();
      refreshAllExamViews();
      toast(meta.code + " 已恢复原排期与解锁时间");
    };
    document.getElementById("v152ReSave").onclick = () => {
      const nd = (document.getElementById("v152ReDate").value || "").trim();
      const nt = (document.getElementById("v152ReTime").value || "").trim() || eff.timeRange;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nd)) { toast("请输入有效的日期"); return; }
      const m = getReschedMap();
      m[origKey] = { date: nd, timeRange: nt, updatedAt: new Date().toISOString() };
      lsWrite(RESCHED_KEY, m);
      // If moved to a future time, also clear unseal state so lock re-engages strictly
      const newEff = getEffectiveSchedule(origKey);
      if (Date.now() < newEff.openAt) {
        const u = getUnsealedMap();
        delete u[origKey];
        lsWrite(UNSEAL_KEY, u);
      }
      closeGateModal();
      refreshAllExamViews();
      toast(meta.code + " 已改期至 " + nd + " " + nt + "，解锁时间已同步");
    };
  }

  /* ==================== 6. Paper & Answer Viewer Modal (with Hourglass + One-Click Mistake Log) ==================== */
  let _viewerHgTimer = null;
  let _v159PdfRenderToken = 0;
  function closeSolutionPdfViewer() {
    _v159PdfRenderToken++;
    const el = document.getElementById("v159SolPdfModal");
    if (el) el.classList.remove("open");
  }
  async function openSolutionPdfViewer(pdfUrl, titleText, dlName, expectedPages) {
    const token = ++_v159PdfRenderToken;
    let modal = document.getElementById("v159SolPdfModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "v159SolPdfModal";
      modal.className = "v152-modal-bg";
      modal.style.zIndex = "10060";
      modal.innerHTML = '<div class="v152-paper-shell" id="v159SolPdfShell" style="max-width:980px"></div>';
      document.body.appendChild(modal);
      modal.addEventListener("click", e => { if (e.target === modal) closeSolutionPdfViewer(); });
    }
    const shell = document.getElementById("v159SolPdfShell");
    shell.innerHTML =
      '<div class="v152-paper-head">' +
        '<div style="min-width:0">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">' +
            '<span style="padding:2px 8px;border-radius:7px;font-size:11px;font-weight:800;color:#fff;background:#059669">PDF 解析</span>' +
            '<span id="v159PdfStatus" style="font-size:11.5px;font-weight:700;color:#047857">正在加载 PDF（共 ' + (expectedPages || '?') + ' 页）...</span>' +
          '</div>' +
          '<div style="font-size:14px;font-weight:800;color:#0F172A;margin-top:4px">' + esc(titleText) + '</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">' +
          '<a href="' + esc(pdfUrl) + '" target="_blank" rel="noopener" class="v152-pill open" style="text-decoration:none">↗ 新窗口</a>' +
          '<a href="' + esc(pdfUrl) + '" download="' + esc(dlName) + '" class="v152-pill" style="text-decoration:none;background:#ECFDF5;border-color:#6EE7B7;color:#047857">⬇ 下载</a>' +
          '<button type="button" id="v159ClosePdfBtn" class="v152-pill ans-locked">✕ 关闭</button>' +
        '</div>' +
      '</div>' +
      '<div class="v152-paper-body" id="v159PdfBody" style="background:#F1F5F9">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#ECFDF5;border:1px solid #A7F3D0;font-size:12px;color:#065F46">' +
          '<span id="v159PdfProgText">📖 应用内高清渲染中，无需跳出 App（首次打开后自动离线缓存）</span>' +
          '<label style="display:inline-flex;align-items:center;gap:6px;font-weight:700">缩放 <input id="v159PdfZoom" type="range" min="60" max="180" value="100" style="width:92px"> <span id="v159PdfZoomVal">100%</span></label>' +
        '</div>' +
        '<div id="v159PdfPagesWrap" style="display:flex;flex-direction:column;gap:14px;align-items:center"></div>' +
      '</div>';

    modal.classList.add("open");
    document.getElementById("v159ClosePdfBtn").onclick = closeSolutionPdfViewer;

    const zoomEl = document.getElementById("v159PdfZoom");
    const zoomValEl = document.getElementById("v159PdfZoomVal");
    const wrapEl = document.getElementById("v159PdfPagesWrap");
    const statusEl = document.getElementById("v159PdfStatus");
    const progEl = document.getElementById("v159PdfProgText");

    if (zoomEl) {
      zoomEl.oninput = () => {
        const pct = zoomEl.value;
        if (zoomValEl) zoomValEl.textContent = pct + "%";
        wrapEl.querySelectorAll("canvas").forEach(cv => { cv.style.width = pct + "%"; });
      };
    }

    try {
      if (!window.pdfjsLib) throw new Error("PDF 渲染引擎尚未加载完成，请稍后重试或点右上角「新窗口」打开");
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.js";
      let resp = await fetch(pdfUrl);
      if (!resp.ok && pdfUrl.indexOf("real-exams/") !== -1) {
        const flatUrl = "./" + pdfUrl.split("/").pop();
        const r2 = await fetch(flatUrl);
        if (r2.ok) {
          resp = r2;
          const openA = modal.querySelector('a[target="_blank"]');
          const dlA = modal.querySelector('a[download]');
          if (openA) openA.href = flatUrl;
          if (dlA) dlA.href = flatUrl;
        }
      }
      if (!resp.ok) throw new Error("未找到解析文件（HTTP " + resp.status + "），请确认已上传分包 3");
      const ab = await resp.arrayBuffer();
      if (token !== _v159PdfRenderToken) return;
      const pdf = await window.pdfjsLib.getDocument({ data: ab }).promise;
      if (token !== _v159PdfRenderToken) return;
      const total = pdf.numPages;
      if (statusEl) statusEl.textContent = "共 " + total + " 页 · 渲染中 0/" + total;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const containerW = Math.min((wrapEl.clientWidth || 820) - 8, 920);

      for (let p = 1; p <= total; p++) {
        if (token !== _v159PdfRenderToken) return;
        const page = await pdf.getPage(p);
        if (token !== _v159PdfRenderToken) return;
        const vp0 = page.getViewport({ scale: 1 });
        const fitScale = Math.max(1.2, Math.min(2.2, (containerW / vp0.width) * dpr));
        const vp = page.getViewport({ scale: fitScale });

        const card = document.createElement("div");
        card.style.cssText = "width:100%;max-width:940px;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:10px;overflow:hidden;box-shadow:0 4px 14px rgba(15,23,42,.06)";
        const hdr = document.createElement("div");
        hdr.style.cssText = "padding:5px 12px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;font-size:11px;font-weight:700;color:#64748B";
        hdr.textContent = "解析第 " + p + " 页 / 共 " + total + " 页";
        const canvasWrap = document.createElement("div");
        canvasWrap.style.cssText = "overflow-x:auto;background:#FFFFFF;text-align:center";
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.style.cssText = "display:block;margin:0 auto;height:auto;width:" + (zoomEl ? zoomEl.value : 100) + "%";

        canvasWrap.appendChild(canvas);
        card.appendChild(hdr);
        card.appendChild(canvasWrap);
        wrapEl.appendChild(card);

        const ctx = canvas.getContext("2d");
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        if (statusEl) statusEl.textContent = p === total ? ("已就绪 · 共 " + total + " 页") : ("渲染中 " + p + "/" + total + " 页...");
        if (progEl && p === total) progEl.textContent = "✅ 全卷 " + total + " 页解析已加载完成（支持缩放 · 已离线缓存）";
      }
    } catch (err) {
      if (token !== _v159PdfRenderToken) return;
      if (statusEl) statusEl.textContent = "加载失败";
      wrapEl.innerHTML =
        '<div style="width:100%;max-width:680px;padding:18px;border-radius:12px;background:#FEF2F2;border:1px solid #FCA5A5;color:#991B1B;font-size:13px;line-height:1.7">' +
          '<b>⚠️ 应用内预览暂时无法加载：</b>' + esc(err && err.message ? err.message : String(err)) + '<br>' +
          '请确认已将 <b>分包 3</b> 里的解析 PDF 上传到仓库 <code>real-exams/</code> 目录，或直接点击右上角 <b>「↗ 新窗口」 / 「⬇ 下载」</b> 查看。' +
        '</div>';
    }
  }

  function ensurePaperModal() {
    let el = document.getElementById("v152PaperModal");
    if (el) return el;
    el = document.createElement("div");
    el.id = "v152PaperModal";
    el.className = "v152-modal-bg";
    el.innerHTML = '<div class="v152-paper-shell" id="v152PaperShell"></div>';
    document.body.appendChild(el);
    el.addEventListener("click", e => { if (e.target === el) closePaperViewer(); });
    return el;
  }
  function closePaperViewer() {
    const el = document.getElementById("v152PaperModal");
    if (el) el.classList.remove("open");
    if (_viewerHgTimer) { clearInterval(_viewerHgTimer); _viewerHgTimer = null; }
  }

  function currentTimerText() {
    const disp = document.getElementById("timerDisplay");
    return disp ? disp.textContent.trim() : "180:00";
  }

  function openPaperViewer(origKey, showAnswers) {
    const meta = (window.__V152_VAULT_META__ || {})[origKey];
    const paper = decodePaper(origKey);
    if (!meta || !paper) { toast("试卷数据加载中，请稍候重试"); return; }
    const ansSt = getAnswerLockStatus(getEffectiveSchedule(origKey).date, meta.sub, origKey);
    const canShowAns = showAnswers && ansSt.unlocked;

    const modal = ensurePaperModal();
    const shell = document.getElementById("v152PaperShell");
    const timerRunning = typeof appState !== "undefined" && appState.timer && appState.timer.running;

    let bodyHtml = '<div style="margin-bottom:10px;padding:9px 12px;border-radius:10px;background:#F8FAFC;border:1px solid #E2E8F0;font-size:12px;color:#475569">' +
      '<b>配分结构：</b>' + esc(paper.blueprint) + '</div>';

    const V158_SOL_PDF_MAP = {"1987": {"file": "real-exams/sol-1987.pdf", "pages": 4, "note": "高清排版完整精解（已验算）"}, "1988": {"file": "real-exams/sol-1988.pdf", "pages": 3, "note": "高清排版完整精解（已验算）"}, "1989": {"file": "real-exams/sol-1989.pdf", "pages": 9, "note": "官方完整解析（已去广告页）"}, "1990": {"file": "real-exams/sol-1990.pdf", "pages": 11, "note": "官方完整解析（已去广告页）"}, "1991": {"file": "real-exams/sol-1991.pdf", "pages": 9, "note": "官方完整解析（已去广告页）"}, "1992": {"file": "real-exams/sol-1992.pdf", "pages": 9, "note": "官方完整解析（已去广告页）"}, "1993": {"file": "real-exams/sol-1993.pdf", "pages": 10, "note": "官方完整解析（已去广告页）"}, "1994": {"file": "real-exams/sol-1994.pdf", "pages": 11, "note": "官方完整解析（已去广告页）"}, "1995": {"file": "real-exams/sol-1995.pdf", "pages": 10, "note": "官方完整解析（已去广告页）"}, "1996": {"file": "real-exams/sol-1996.pdf", "pages": 13, "note": "官方完整解析（已去广告页）"}, "1997": {"file": "real-exams/sol-1997.pdf", "pages": 11, "note": "官方完整解析（已去广告页）"}, "1998": {"file": "real-exams/sol-1998.pdf", "pages": 18, "note": "官方完整解析（已去广告页）"}, "1999": {"file": "real-exams/sol-1999.pdf", "pages": 13, "note": "官方完整解析（已去广告页）"}, "2000": {"file": "real-exams/sol-2000.pdf", "pages": 15, "note": "官方完整解析（已去广告页）"}, "2001": {"file": "real-exams/sol-2001.pdf", "pages": 16, "note": "官方完整解析（已去广告页）"}, "2002": {"file": "real-exams/sol-2002.pdf", "pages": 14, "note": "官方完整解析（已去广告页）"}, "2003": {"file": "real-exams/sol-2003.pdf", "pages": 15, "note": "官方完整解析（已去广告页）"}, "2004": {"file": "real-exams/sol-2004.pdf", "pages": 21, "note": "官方完整解析（已去广告页）"}, "2005": {"file": "real-exams/sol-2005.pdf", "pages": 18, "note": "官方完整解析（已去广告页）"}, "2006": {"file": "real-exams/sol-2006.pdf", "pages": 12, "note": "官方完整解析（已去广告页）"}, "2007": {"file": "real-exams/sol-2007.pdf", "pages": 18, "note": "官方完整解析（已去广告页）"}, "2008": {"file": "real-exams/sol-2008.pdf", "pages": 10, "note": "官方完整解析（已去广告页）"}, "2009": {"file": "real-exams/sol-2009.pdf", "pages": 14, "note": "官方完整解析（已去广告页）"}, "2010": {"file": "real-exams/sol-2010.pdf", "pages": 11, "note": "官方完整解析（已去广告页）"}, "2011": {"file": "real-exams/sol-2011.pdf", "pages": 11, "note": "官方完整解析（已去广告页）"}, "2012": {"file": "real-exams/sol-2012.pdf", "pages": 11, "note": "官方完整解析（已去广告页）"}, "2013": {"file": "real-exams/sol-2013.pdf", "pages": 10, "note": "官方完整解析（已去广告页）"}, "2014": {"file": "real-exams/sol-2014.pdf", "pages": 10, "note": "官方完整解析（已去广告页）"}, "2015": {"file": "real-exams/sol-2015.pdf", "pages": 15, "note": "官方完整解析（已去广告页）"}, "2016": {"file": "real-exams/sol-2016.pdf", "pages": 4, "note": "高清排版完整精解（已验算）"}, "2017": {"file": "real-exams/sol-2017.pdf", "pages": 10, "note": "官方完整解析（已去广告页）"}, "2018": {"file": "real-exams/sol-2018.pdf", "pages": 10, "note": "官方完整解析（已去广告页）"}, "2019": {"file": "real-exams/sol-2019.pdf", "pages": 9, "note": "官方完整解析（已去广告页）"}, "2020": {"file": "real-exams/sol-2020.pdf", "pages": 10, "note": "官方完整解析（已去广告页）"}, "2021": {"file": "real-exams/sol-2021.pdf", "pages": 11, "note": "官方完整解析（已去广告页）"}, "2022": {"file": "real-exams/sol-2022.pdf", "pages": 7, "note": "官方完整解析（已去广告页）"}, "2023": {"file": "real-exams/sol-2023.pdf", "pages": 4, "note": "高清排版完整精解（已验算）"}, "2024": {"file": "real-exams/sol-2024.pdf", "pages": 1, "note": "官方答案速查（单页高清）"}, "2025": {"file": "real-exams/sol-2025.pdf", "pages": 4, "note": "LaTeX高清排版完整精解"}, "2026": {"file": "real-exams/sol-2026.pdf", "pages": 3, "note": "LaTeX高清排版完整精解"}};
    const v158YearMatch = String(paper.title || "").match(/(19\d{2}|20\d{2})年/);
    const v158SolYear = (meta.sub === "math") ? (Number(paper.examYear) || (v158YearMatch ? Number(v158YearMatch[1]) : 0)) : 0;
    const v158SolInfo = (canShowAns && v158SolYear && V158_SOL_PDF_MAP[v158SolYear]) ? V158_SOL_PDF_MAP[v158SolYear] : null;

    if (v158SolInfo) {
      const solHref = "./" + v158SolInfo.file;
      const solDlName = v158SolYear + "年考研数学二真题解析.pdf";
      bodyHtml += '<div style="margin-bottom:12px;padding:13px 15px;border-radius:12px;background:linear-gradient(135deg,#ECFDF5 0%,#F0FDF4 100%);border:1px solid #6EE7B7;color:#065F46;font-size:13px;line-height:1.7">' +
        '<b>✅ 已完成提交与批改解锁！</b><br>已为本套 <b>' + v158SolYear + ' 年考研数学（二）真题</b> 匹配内置解析附件（共 <b>' + v158SolInfo.pages + ' 页</b> · ' + esc(v158SolInfo.note) + ' · 首次打开后永久离线缓存）。' +
        '<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" id="v159OpenSolPdfBtn" style="display:inline-flex;align-items:center;gap:5px;padding:7px 14px;border-radius:8px;border:none;background:#059669;color:#FFFFFF;font-weight:800;font-size:12.5px;cursor:pointer;box-shadow:0 2px 6px rgba(5,150,105,.25)">📖 应用内查看解析（PDF）</button>' +
        '<a href="' + esc(solHref) + '" download="' + esc(solDlName) + '" style="display:inline-flex;align-items:center;gap:5px;padding:7px 12px;border-radius:8px;border:1px solid #10B981;background:#FFFFFF;color:#047857;font-weight:700;font-size:12px;text-decoration:none">⬇ 下载解析 PDF</a>' +
        '<button type="button" id="v157OpenAttachBtn" style="padding:7px 12px;border-radius:8px;border:1px solid #3B82F6;background:#FFFFFF;color:#1D4ED8;font-weight:700;font-size:12px;cursor:pointer">🗂 个人附件</button>' +
        '<button type="button" id="v157OpenGradeBtn" style="padding:7px 12px;border-radius:8px;border:none;background:#0284C7;color:#FFFFFF;font-weight:700;font-size:12px;cursor:pointer">📝 答题卡 / AI 批改</button>' +
        '</div></div>';
    } else if (canShowAns && paper.noBuiltInAns) {
      bodyHtml += '<div style="margin-bottom:12px;padding:12px 14px;border-radius:12px;background:#EFF6FF;border:1px solid #93C5FD;color:#1E3A8A;font-size:13px;line-height:1.7">' +
        '<b>✅ 已完成提交与批改解锁！</b><br>本套为 <b>' + esc(paper.examYear || '') + ' 年官方纯真题高清原卷</b>（暂未内置官方解析 PDF）。可直接点下方按钮打开 <b>答案附件</b> 上传个人解析 PDF，或打开 <b>答题卡 / AI批改</b> 拍照核对！' +
        '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">' +
        '<button type="button" id="v157OpenAttachBtn" style="padding:6px 12px;border-radius:8px;border:1px solid #3B82F6;background:#FFFFFF;color:#1D4ED8;font-weight:700;font-size:12px;cursor:pointer">📎 打开答案附件抽屉</button>' +
        '<button type="button" id="v157OpenGradeBtn" style="padding:6px 12px;border-radius:8px;border:none;background:#0284C7;color:#FFFFFF;font-weight:700;font-size:12px;cursor:pointer">📝 打开答题卡 / AI 批改</button>' +
        '</div></div>';
    }

    if (Array.isArray(paper.imagePages) && paper.imagePages.length) {
      bodyHtml += '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:8px 12px;border-radius:10px;background:#FFFBEB;border:1px solid #FDE68A;font-size:12px;color:#92400E">' +
        '<span>📜 官方原卷共 <b>' + paper.imagePages.length + '</b> 页（高清离线原图 · 支持缩放与打印）</span>' +
        '<label style="display:inline-flex;align-items:center;gap:6px;font-weight:700">缩放 <input id="v157ZoomRange" type="range" min="60" max="150" value="100" style="width:90px"> <span id="v157ZoomVal">100%</span></label>' +
        '</div>' +
        '<div id="v157ImgPagesWrap" style="display:flex;flex-direction:column;gap:14px;align-items:center">' +
        paper.imagePages.map((src, idx) => {
          const flatSrc = src.indexOf("real-exams/") !== -1 ? "./" + src.split("/").pop() : "";
          return '<div style="width:100%;max-width:960px;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:10px;overflow:hidden;box-shadow:0 4px 14px rgba(15,23,42,.06);page-break-after:always">' +
            '<div style="padding:5px 12px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;font-size:11px;font-weight:700;color:#64748B">第 ' + (idx + 1) + ' 页 / 共 ' + paper.imagePages.length + ' 页</div>' +
            '<img src="./' + esc(src) + '" alt="真题第' + (idx + 1) + '页" loading="lazy" decoding="async"' + (flatSrc ? ' data-fb-src="' + esc(flatSrc) + '" onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=this.dataset.fbSrc;}"' : '') + ' style="display:block;width:100%;height:auto">' +
          '</div>';
        }).join("") +
        '</div>';
    }

    function formatExamMathHtml(raw) {
      let s = String(raw || "");
      // Protect embedded <div class="v152-fig-box">...</div> & <svg>...</svg> blocks from math regexes
      const figHolders = [];
      s = s.replace(/<div class="v152-fig-box">[\s\S]*?<\/div><\/div>/g, function (m) {
        figHolders.push(m);
        return "___V171_FIG_" + (figHolders.length - 1) + "___";
      });
      function findMatching(str, start, openCh, closeCh) {
        let depth = 0;
        for (let i = start; i < str.length; i++) {
          if (str[i] === openCh) depth++;
          else if (str[i] === closeCh) { depth--; if (depth === 0) return i; }
        }
        return -1;
      }
      function findClosingTag(str, startAfterOpen, tagName) {
        const openRe = new RegExp("<" + tagName + "(?:\\s[^>]*)?>", "gi");
        const closeRe = new RegExp("</" + tagName + ">", "gi");
        let depth = 1, pos = startAfterOpen;
        while (pos < str.length && depth > 0) {
          openRe.lastIndex = pos; closeRe.lastIndex = pos;
          const om = openRe.exec(str), cm = closeRe.exec(str);
          if (!cm) return -1;
          if (om && om.index < cm.index) { depth++; pos = om.index + om[0].length; }
          else { depth--; if (depth === 0) return cm.index; pos = cm.index + cm[0].length; }
        }
        return -1;
      }
      function stripOuter(expr) {
        expr = expr.trim();
        if ((expr.startsWith("(") && findMatching(expr, 0, "(", ")") === expr.length - 1) ||
            (expr.startsWith("[") && findMatching(expr, 0, "[", "]") === expr.length - 1)) {
          return expr.slice(1, -1).trim();
        }
        return expr;
      }
      function convertMatrices(str) {
        let out = "", i = 0;
        while (i < str.length) {
          if (str[i] === "[" && str[i + 1] === "[") {
            const end = findMatching(str, i, "[", "]");
            if (end !== -1) {
              const inner = str.slice(i + 1, end).trim();
              if (inner.startsWith("[") && inner.endsWith("]") && /\]\s*,\s*\[/.test(inner)) {
                const rows = inner.slice(1, -1).split(/\]\s*,\s*\[/).map(r => r.split(",").map(c => c.trim()));
                const cols = Math.max.apply(null, rows.map(r => r.length));
                if (rows.length >= 2 && cols >= 2 && rows.every(r => r.length === cols)) {
                  const cells = rows.map(r => r.map(c => "<span>" + c + "</span>").join("")).join("");
                  out += '<span class="v152-mat"><span class="v152-mat-grid" style="grid-template-columns:repeat(' + cols + ',auto)">' + cells + "</span></span>";
                  i = end + 1;
                  continue;
                }
              }
            }
          }
          out += str[i++];
        }
        return out;
      }
      function convertRadicals(str) {
        let out = "", i = 0;
        while (i < str.length) {
          if (str[i] === "√" && str[i + 1] === "(") {
            const end = findMatching(str, i + 1, "(", ")");
            if (end !== -1) {
              out += '<span class="v152-sqrt"><span class="v152-rad">√</span><span class="v152-radicand">' + convertRadicals(str.slice(i + 2, end)) + "</span></span>";
              i = end + 1;
              continue;
            }
          }
          if (str[i] === "√" && i + 1 < str.length && /[0-9a-zA-Zπ]/.test(str[i + 1])) {
            let j = i + 1;
            while (j < str.length && /[0-9a-zA-Zπ]/.test(str[j])) j++;
            out += '<span class="v152-sqrt"><span class="v152-rad">√</span><span class="v152-radicand">' + str.slice(i + 1, j) + "</span></span>";
            i = j;
            continue;
          }
          out += str[i++];
        }
        return out;
      }
      function convertBracketFractions(str) {
        let changed = true, guard = 0;
        while (changed && guard++ < 25) {
          changed = false;
          for (let i = 0; i < str.length; i++) {
            if (str[i] === "[") {
              const end1 = findMatching(str, i, "[", "]");
              if (end1 === -1 || str[i + 1] === "[") continue;
              const after = str.slice(end1 + 1);
              const mSep = after.match(/^\s*\/\s*([\[\(])/);
              if (mSep) {
                const open2 = end1 + 1 + mSep[0].length - 1;
                const end2 = findMatching(str, open2, mSep[1], mSep[1] === "[" ? "]" : ")");
                if (end2 !== -1) {
                  const num = stripOuter(str.slice(i + 1, end1)), den = stripOuter(str.slice(open2 + 1, end2));
                  if (num.indexOf("v152-frac") === -1 && den.indexOf("v152-frac") === -1) {
                    str = str.slice(0, i) + '<span class="v152-frac"><span class="v152-num">' + num + '</span><span class="v152-den">' + den + "</span></span>" + str.slice(end2 + 1);
                    changed = true; break;
                  }
                }
              }
              const mTerm = after.match(/^\s*\/\s*([0-9]*[a-zA-Zπ](?:<sup>[^<]+<\/sup>|[²³⁴⁵⁶⁷⁸⁹])?|[0-9]+)(?![a-zA-Z0-9])/);
              if (mTerm) {
                const num = stripOuter(str.slice(i + 1, end1)), den = mTerm[1];
                if (!/[\u4e00-\u9fff]{2,}/.test(num) && num.indexOf("v152-frac") === -1) {
                  str = str.slice(0, i) + '<span class="v152-frac"><span class="v152-num">' + num + '</span><span class="v152-den">' + den + "</span></span>" + str.slice(end1 + 1 + mTerm[0].length);
                  changed = true; break;
                }
              }
              const inner = str.slice(i + 1, end1);
              let dP = 0, dB = 0, inT = false, sIdx = -1, sCnt = 0;
              for (let k = 0; k < inner.length; k++) {
                const c = inner[k];
                if (c === "<") inT = true; else if (c === ">") inT = false;
                else if (!inT) {
                  if (c === "(") dP++; else if (c === ")") dP--;
                  else if (c === "[") dB++; else if (c === "]") dB--;
                  else if (c === "/" && dP === 0 && dB === 0) { sIdx = k; sCnt++; }
                }
              }
              if (sCnt === 1 && sIdx > 0 && sIdx < inner.length - 1) {
                const left = stripOuter(inner.slice(0, sIdx)), right = stripOuter(inner.slice(sIdx + 1));
                if (!/[\u4e00-\u9fff]{2,}/.test(left) && !/[\u4e00-\u9fff]{2,}/.test(right) && left.indexOf("v152-frac") === -1 && right.indexOf("v152-frac") === -1) {
                  str = str.slice(0, i) + '<span class="v152-frac"><span class="v152-num">' + left + '</span><span class="v152-den">' + right + "</span></span>" + str.slice(end1 + 1);
                  changed = true; break;
                }
              }
            }
          }
        }
        changed = true; guard = 0;
        while (changed && guard++ < 25) {
          changed = false;
          for (let i = 0; i < str.length; i++) {
            if (str[i] === "(") {
              const end1 = findMatching(str, i, "(", ")");
              if (end1 === -1) continue;
              const after = str.slice(end1 + 1);
              // Support both (A)/(B) AND (A)/[B] (for 844 Signal H(s)=(s-2)/[(s+1)(s+3)])
              const mSep = after.match(/^\s*\/\s*([\(\[])/);
              if (mSep) {
                const open2 = end1 + 1 + mSep[0].length - 1;
                const end2 = findMatching(str, open2, mSep[1], mSep[1] === "[" ? "]" : ")");
                if (end2 !== -1) {
                  const num = str.slice(i + 1, end1).trim(), den = str.slice(open2 + 1, end2).trim();
                  if (!/[\u4e00-\u9fff]{2,}/.test(num) && !/[\u4e00-\u9fff]{2,}/.test(den) && num.indexOf("v152-frac") === -1 && den.indexOf("v152-frac") === -1) {
                    str = str.slice(0, i) + '<span class="v152-frac"><span class="v152-num">' + num + '</span><span class="v152-den">' + den + "</span></span>" + str.slice(end2 + 1);
                    changed = true; break;
                  }
                }
              }
            }
          }
        }
        return str;
      }
      const INT_SVG_1 = '<svg class="v152-int-svg" viewBox="0 0 16 44" aria-hidden="true"><path d="M12.2 4.2 C10.4 2.8, 8.6 4.4, 8.2 9.2 L6.8 34.8 C6.4 39.6, 4.6 41.2, 2.8 39.8" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><circle cx="12.5" cy="4.4" r="1.15" fill="currentColor"/><circle cx="2.5" cy="39.6" r="1.15" fill="currentColor"/></svg>';
      const INT_SVG_2 = '<svg class="v152-int-svg v152-iint-svg" viewBox="0 0 26 44" aria-hidden="true"><path d="M12.2 4.2 C10.4 2.8, 8.6 4.4, 8.2 9.2 L6.8 34.8 C6.4 39.6, 4.6 41.2, 2.8 39.8" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><circle cx="12.5" cy="4.4" r="1.15" fill="currentColor"/><circle cx="2.5" cy="39.6" r="1.15" fill="currentColor"/><path d="M22.2 4.2 C20.4 2.8, 18.6 4.4, 18.2 9.2 L16.8 34.8 C16.4 39.6, 14.6 41.2, 12.8 39.8" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round"/><circle cx="22.5" cy="4.4" r="1.15" fill="currentColor"/><circle cx="12.5" cy="39.6" r="1.15" fill="currentColor"/></svg>';
      function opGlyph(ch) { return ch === "∫" ? INT_SVG_1 : ch === "∬" ? INT_SVG_2 : '<span class="v152-sum-sym">' + ch + "</span>"; }
      function convertIntegrals(str) {
        let out = "", i = 0;
        while (i < str.length) {
          const ch = str[i];
          if ((ch === "∫" || ch === "∬" || ch === "∭" || ch === "∑") && str.slice(i + 1, i + 6).toLowerCase() === "<sub>") {
            const subEnd = findClosingTag(str, i + 6, "sub");
            if (subEnd !== -1) {
              const subC = str.slice(i + 6, subEnd);
              let nxt = subEnd + 6;
              if (str.slice(nxt, nxt + 5).toLowerCase() === "<sup>") {
                const supEnd = findClosingTag(str, nxt + 5, "sup");
                if (supEnd !== -1) {
                  out += '<span class="v152-op-wrap">' + opGlyph(ch) + '<span class="v152-op-lim"><span class="v152-op-hi">' + str.slice(nxt + 5, supEnd) + '</span><span class="v152-op-lo">' + subC + "</span></span></span>";
                  i = supEnd + 6; continue;
                }
              }
              out += '<span class="v152-op-wrap">' + opGlyph(ch) + '<span class="v152-op-lim"><span class="v152-op-hi">&nbsp;</span><span class="v152-op-lo">' + subC + "</span></span></span>";
              i = nxt; continue;
            }
          }
          out += str[i++];
        }
        return out;
      }
      function italicizeVars(str) {
        const parts = str.split(/(<[^>]+>)/g);
        for (let p = 0; p < parts.length; p++) {
          const seg = parts[p];
          if (seg.startsWith("<")) continue;
          if (/[A-Za-z]{4,}\s+[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(seg)) continue;
          parts[p] = seg.replace(/(?<![A-Za-z0-9选为项除\\\/_])(?:(d)([xyztursvwθφ])|([a-zABCFGHIJMOPQXYZ]))(?![A-Za-z0-9_])/g,
            function (m, dP, dV, single) {
              if (dP && dV) return '<span class="v152-rm">d</span><i class="v152-var">' + dV + "</i>";
              if (single === "e") return '<span class="v152-rm">e</span>';
              return '<i class="v152-var">' + single + "</i>";
            });
        }
        return parts.join("");
      }

      s = s.replace(/(^|[^0-9.])1([xt])\b/g, "$1$2");
      s = s.replace(/\)\s*<sup>1<\/sup>/g, ")");
      s = s.replace(/([a-zA-Z])\s*·\s*([a-zA-Z](?![a-zA-Z]))/g, "$1$2");
      s = s.replace(/([a-zA-Z\)\]])\s*·\s*([a-zA-Z\(])/g, "$1\u2009$2");
      s = s.replace(/([\)a-zA-Z0-9\]])\s*\*\s*([\(a-zA-Z0-9\[])/g, "$1 ∗ $2");
      const uFrac = { "½": ["1","2"], "⅓": ["1","3"], "⅔": ["2","3"], "¼": ["1","4"], "¾": ["3","4"] };
      s = s.replace(/[½⅓⅔¼¾]/g, ch => '<span class="v152-frac"><span class="v152-num">' + uFrac[ch][0] + '</span><span class="v152-den">' + uFrac[ch][1] + "</span></span>");
      s = convertMatrices(s);
      s = convertRadicals(s);
      s = convertBracketFractions(s);
      s = convertIntegrals(s);
      s = s.replace(/\blim<sub>([^<]+)<\/sub>/g, '<span class="v152-lim-wrap"><span class="v152-rm">lim</span><span class="v152-lim-sub">$1</span></span>');

      const parts = s.split(/(<[^>]+>)/g);
      const stack = [];
      for (let p = 0; p < parts.length; p++) {
        const seg = parts[p];
        if (seg.startsWith("<")) {
          if (/^<\/(span|sup|sub)\b/i.test(seg)) { if (stack.length) stack.pop(); }
          else if (/^<(span|sup|sub)\b/i.test(seg) && !seg.endsWith("/>")) {
            stack.push({ prot: /^<(sup|sub)\b/i.test(seg) || /v152-(?:lim-sub|frac|num|den)\b/.test(seg), lim: /v152-(?:op-hi|op-lo)\b/.test(seg) });
          }
          continue;
        }
        if (stack.some(x => x.prot)) continue;
        const inLim = stack.some(x => x.lim);
        parts[p] = seg.replace(/(?<![0-9A-Za-z\/])(∂[a-z]|d[a-z]|[0-9]*π|[0-9]+(?:\.[0-9]+)?|[a-zA-Z](?:[²³⁴])?)\s*\/\s*(∂[a-z]|d[a-z]|[0-9]*π|[0-9]+(?:\.[0-9]+)?|[a-zA-Z](?:[²³⁴])?)(?![0-9A-Za-z\/])/g,
          function (m, a, b) {
            if (/^[A-D]$/.test(a) && /^[A-D]$/.test(b)) return m;
            if (/^\d{4}$/.test(a) || /^\d{4}$/.test(b)) return m;
            const cls = inLim ? "v152-frac v152-frac-sm" : "v152-frac";
            return '<span class="' + cls + '"><span class="v152-num">' + a + '</span><span class="v152-den">' + b + "</span></span>";
          });
      }
      s = parts.join("");
      s = s.replace(/\((<span class="v152-frac"><span class="v152-num">[\s\S]*?<\/span><span class="v152-den">[\s\S]*?<\/span><\/span>)\)/g, '<span class="v152-pfrac">$1</span>');

      const optMatch = s.match(/<br\s*\/?>\s*((?:\(A\)|A\.)[\s\S]+)$/);
      if (optMatch) {
        const stem = s.slice(0, optMatch.index);
        const tail = optMatch[1].replace(/<br\s*\/?>/g, "　");
        const isParen = /^\(A\)/.test(tail);
        const rx = isParen ? /\(([A-D])\)\s*([\s\S]*?)(?=(?:[\s　]+\([A-D]\))|$)/g : /\b([A-D])\.\s*([\s\S]*?)(?=(?:[\s　]+[A-D]\.)|$)/g;
        const opts = [], lens = [];
        let om;
        while ((om = rx.exec(tail)) !== null) {
          const body = om[2].trim();
          lens.push(body.replace(/<[^>]+>/g, "").length);
          opts.push('<div class="v152-opt-item"><span class="v152-opt-lbl">(' + om[1] + ')</span><span class="v152-opt-txt">' + italicizeVars(body) + "</span></div>");
        }
        if (opts.length === 4) {
          const gridCls = (tail.indexOf("v152-mat") === -1 && Math.max.apply(null, lens) <= 12) ? "v152-opt-grid v152-opt-4" : "v152-opt-grid";
          s = italicizeVars(stem) + '<div class="' + gridCls + '">' + opts.join("") + "</div>";
        } else {
          s = italicizeVars(s);
        }
      } else {
        s = italicizeVars(s);
      }
      return s.replace(/___V171_FIG_(\d+)___/g, (_, idx) => figHolders[Number(idx)] || "");
    }


    (paper.sections || []).forEach(sec => {
      bodyHtml += '<div class="v152-sec-h">' + esc(sec.heading) + '</div>';
      if (sec.passage) bodyHtml += '<div class="v152-passage">' + sec.passage + '</div>';
      (sec.items || []).forEach(it => {
        const mPayload = encodeURIComponent(JSON.stringify({
          sub: meta.sub,
          code: meta.code,
          no: it.no,
          date: getEffectiveSchedule(origKey).date,
          qText: String(it.q || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120)
        }));
        bodyHtml += '<div class="v152-qcard">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">' +
            '<div style="font-weight:800;color:#0F172A;font-size:13px">第 ' + esc(it.no) + ' 题 <span style="font-weight:600;color:#64748B;font-size:11.5px">（' + it.pts + ' 分）</span></div>' +
            (canShowAns ? '<button type="button" data-v152-add-mistake="' + mPayload + '" class="v152-pill" style="background:#FFF1F2;border-color:#FDA4AF;color:#BE123C">+ 记入错题本</button>' : '') +
          '</div>' +
          '<div style="margin-top:5px">' + formatExamMathHtml(it.q) + '</div>' +
          (canShowAns ? '<div class="v152-ansbox">' + formatExamMathHtml(it.a) + '</div>' : '') +
        '</div>';
      });
    });

    shell.innerHTML =
      '<div class="v152-paper-head">' +
        '<div style="min-width:0">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">' +
            '<span style="padding:2px 8px;border-radius:7px;font-size:11px;font-weight:800;color:#fff;background:' + (SUB_MAP[meta.sub] ? SUB_MAP[meta.sub].solid : '#0284C7') + '">' + esc(meta.code) + '</span>' +
            '<span style="font-size:11px;font-weight:700;color:#475569">' + esc(meta.badge) + '</span>' +
            '<span style="font-size:11px;font-weight:800;padding:2px 7px;border-radius:6px;background:' + (canShowAns ? '#D1FAE5;color:#065F46' : '#E0F2FE;color:#0369A1') + '">' + (canShowAns ? '🔑 标准答案与完整解析' : '📄 闭卷原题模式') + '</span>' +
          '</div>' +
          '<div style="font-size:14px;font-weight:800;color:#0F172A;margin-top:4px">' + esc(paper.title) + '</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">' +
          '<span id="v152ViewerHg" class="v152-hourglass" style="' + (timerRunning ? '' : 'opacity:.85') + '"><span class="' + (timerRunning ? 'v152-hg-spin' : '') + '">⏳</span><span id="v152ViewerClock">' + esc(currentTimerText()) + '</span></span>' +
          '<button type="button" id="v152ViewerFsBtn" class="v152-pill open">⛶ 全屏计时</button>' +
          '<button type="button" id="v152PrintPaper" class="v152-pill open">🖨 打印/存PDF</button>' +
          (!canShowAns ? '<button type="button" id="v152RelockPaper" class="v152-pill locked">🔒 重新密封</button>' : '') +
          '<button type="button" id="v152CloseViewer" class="v152-pill ans-locked">✕ 关闭</button>' +
        '</div>' +
      '</div>' +
      '<div class="v152-paper-body" id="v152PaperBody">' + bodyHtml + '</div>';

    modal.classList.add("open");
    document.getElementById("v152CloseViewer").onclick = closePaperViewer;
    const fsBtn = document.getElementById("v152ViewerFsBtn");
    if (fsBtn) fsBtn.onclick = () => { if (typeof window.__v173OpenTimerFullscreen === "function") window.__v173OpenTimerFullscreen({ mode: "exam", title: paper.title }); };
    document.getElementById("v152PrintPaper").onclick = () => {
      const w = window.open("", "_blank");
      if (!w) { toast("请允许弹出窗口以打印"); return; }
      w.document.write('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>' + esc(paper.title) + '</title><style>body{font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;line-height:1.7;color:#111}h2{margin:0 0 6px}.sec{margin:16px 0 8px;padding:6px 10px;background:#f1f5f9;border-left:4px solid #0284c7;font-weight:800}.q{margin:10px 0;padding:10px;border:1px solid #e2e8f0;border-radius:8px;page-break-inside:avoid}.ans{margin-top:8px;padding:8px 10px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:6px}.pas{padding:10px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;margin:8px 0}</style></head><body><h2>' + esc(paper.title) + '</h2><div style="font-size:12px;color:#555;margin-bottom:12px">' + esc(meta.badge) + ' · ' + esc(paper.blueprint) + '</div>' + bodyHtml + '<script>setTimeout(function(){window.print()},250);<\/script></body></html>');
      w.document.close();
    };
    const zr = document.getElementById("v157ZoomRange");
    if (zr) {
      zr.oninput = () => {
        const pct = zr.value;
        const zv = document.getElementById("v157ZoomVal");
        if (zv) zv.textContent = pct + "%";
        const wrap = document.getElementById("v157ImgPagesWrap");
        if (wrap) wrap.querySelectorAll("div > img").forEach(img => { img.style.width = pct + "%"; img.style.margin = "0 auto"; });
      };
    }
    const ab = document.getElementById("v157OpenAttachBtn");
    if (ab) ab.onclick = () => {
      closePaperViewer();
      const tr = document.querySelector('[data-v42-open="' + getEffectiveSchedule(origKey).date + '"][data-v42-sub="' + meta.sub + '"][data-v42-cat="标准答案"]');
      if (tr) tr.click();
    };
    const gb = document.getElementById("v157OpenGradeBtn");
    if (gb) gb.onclick = () => {
      closePaperViewer();
      const tr = document.querySelector('[data-v42-open="' + getEffectiveSchedule(origKey).date + '"][data-v42-sub="' + meta.sub + '"][data-v42-tab="grid"]');
      if (tr) tr.click();
    };
    const solBtn = document.getElementById("v159OpenSolPdfBtn");
    if (solBtn && v158SolInfo) {
      solBtn.onclick = () => openSolutionPdfViewer("./" + v158SolInfo.file, v158SolYear + "年考研数学（二）真题解析", v158SolYear + "年考研数学二真题解析.pdf", v158SolInfo.pages);
    }
    const relockBtn = document.getElementById("v152RelockPaper");
    if (relockBtn) relockBtn.onclick = () => {
      const u = getUnsealedMap();
      delete u[origKey];
      lsWrite(UNSEAL_KEY, u);
      closePaperViewer();
      refreshAllExamViews();
      toast(meta.code + " 已重新密封（再次打开需二次确认）");
    };

    if (_viewerHgTimer) clearInterval(_viewerHgTimer);
    _viewerHgTimer = setInterval(() => {
      if (document.hidden) return;
      const ck = document.getElementById("v152ViewerClock");
      if (ck) {
        const nextTxt = currentTimerText();
        if (ck.textContent !== nextTxt) ck.textContent = nextTxt;
      }
    }, 1000);
  }

  /* ==================== 7. One-Click Add to Mistake Bank from Unlocked Solutions ==================== */
  function addQuestionToMistake(payload) {
    try {
      if (typeof appState === "undefined") return;
      if (!Array.isArray(appState.mistakes)) appState.mistakes = [];
      const subName = payload.sub === "math" ? "考研数学" : payload.sub === "signal" ? "西大844信号" : payload.sub === "english" ? "英语" : "考研政治";
      const title = "[" + payload.code + " 第" + payload.no + "题] " + payload.qText;
      const dup = appState.mistakes.find(m => m && m.title === title);
      if (dup) { toast("该题已在错题本中"); return; }
      appState.mistakes.unshift({
        id: "m_v152_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        date: payload.date || (typeof getRealTodayIso === "function" ? getRealTodayIso() : new Date().toISOString().slice(0, 10)),
        subject: subName,
        knowledge: payload.code,
        tag: "×",
        title: title,
        note: "来自 " + payload.code + " 第 " + payload.no + " 题（标准答案一键归档）",
        paperDate: payload.date,
        paperSub: payload.sub,
        questionNo: String(payload.no),
        repeat: 1
      });
      if (typeof saveState === "function") saveState();
      try { if (typeof renderMistakeBank === "function") renderMistakeBank(); } catch (e) {}
      toast("已一键记入错题本：" + payload.code + " 第" + payload.no + "题");
    } catch (e) { toast("记入错题本失败"); }
  }

  /* ==================== 8. Unified Subject-First Filtering (No "全部", No "全部阶段") ==================== */
  window._v152ScoredSub = "math";
  window._v152RecCollapsed = false;
  window._v152RecOnlyPending = false;
  window._v152RecSearch = "";
  window._v152RevSub = "math";
  window._v152RevCollapsed = false;
  window._v152RevOnlyPending = false;
  window._v152RevSearch = "";

  function syncExamFilterBarsUI() {
    const flt = (typeof appState !== "undefined" && appState.examFilter) || "math";
    // Ensure "all" is never active
    if (flt === "all" && typeof appState !== "undefined") appState.examFilter = "math";
    const curFlt = (typeof appState !== "undefined" && appState.examFilter) || "math";

    const btns = document.querySelectorAll("#examFilterBtns .exam-filter-btn");
    btns.forEach(b => {
      const on = b.dataset.filter === curFlt;
      if (b.dataset.filter === "ext") {
        b.className = on
          ? "exam-filter-btn px-3 py-1 rounded-lg text-xs font-semibold bg-[#B45309] text-white"
          : "exam-filter-btn px-3 py-1 rounded-lg text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100";
      } else {
        b.className = on
          ? "exam-filter-btn px-3 py-1 rounded-lg text-xs font-semibold bg-[#78350F] text-white"
          : "exam-filter-btn px-3 py-1 rounded-lg text-xs font-medium bg-white text-slate-700 hover:bg-slate-100";
      }
    });
    const navExt = document.getElementById("navExtVaultBtn");
    if (navExt) {
      const extCount = Array.isArray(window.__V157_EXT_EXAMS__) ? window.__V157_EXT_EXAMS__.length : 41;
      const bdg = document.getElementById("navExtVaultBadge");
      if (bdg) bdg.textContent = extCount + "套";
      const inExam = typeof appState !== "undefined" && appState.activeTab === "exam";
      navExt.classList.toggle("active", !!(inExam && curFlt === "ext"));
    }

    // Stage bar ONLY for math and signal! Hidden for english, politics, and scored!
    const phaseBar = document.getElementById("examPhaseFilterBtns");
    if (phaseBar) {
      const showPhase = (curFlt === "math" || curFlt === "signal");
      phaseBar.classList.toggle("hidden", !showPhase);
      if (showPhase) {
        const extBtn = document.getElementById("examPhaseExtBtn");
        if (extBtn) extBtn.classList.toggle("hidden", curFlt !== "math");
        if (curFlt !== "math" && window._v107ExamPhase === "ext") window._v107ExamPhase = "r1";
        if (!window._v107ExamPhase || window._v107ExamPhase === "all") window._v107ExamPhase = "r1";
        phaseBar.querySelectorAll(".exam-phase-btn").forEach(b => {
          const on = b.dataset.phase === window._v107ExamPhase;
          b.className = on
            ? "exam-phase-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#0369A1] text-white"
            : "exam-phase-btn px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white text-slate-600 border border-slate-200 hover:bg-slate-50";
        });
      }
    }

    // Secondary subject bar ONLY for "scored" (已录分), NO stage bar!
    let scoredBar = document.getElementById("v152ScoredSubBar");
    if (!scoredBar && phaseBar && phaseBar.parentNode) {
      scoredBar = document.createElement("div");
      scoredBar.id = "v152ScoredSubBar";
      scoredBar.className = "v152-subbar hidden";
      phaseBar.parentNode.insertBefore(scoredBar, phaseBar.nextSibling);
    }
    if (scoredBar) {
      scoredBar.classList.toggle("hidden", curFlt !== "scored");
      if (curFlt === "scored") {
        scoredBar.innerHTML = '<span class="text-[11px] font-semibold text-slate-400 mr-0.5">已录分科目：</span>' +
          SUB_META.map(s => {
            const on = window._v152ScoredSub === s.id;
            return '<button type="button" data-v152-scored-sub="' + s.id + '" class="v152-subbtn' + (on ? ' on' : '') + '" style="' + (on ? 'background:' + s.solid : '') + '">' + s.name + '</button>';
          }).join("");
      }
    }

    // Standalone 4-Subject Extension Vault bar (Math / Signal / English / Politics) + Math sub-type bar
    let extSubBar = document.getElementById("v165ExtSubBar");
    if (!extSubBar && phaseBar && phaseBar.parentNode) {
      extSubBar = document.createElement("div");
      extSubBar.id = "v165ExtSubBar";
      extSubBar.className = "v152-subbar hidden";
      phaseBar.parentNode.insertBefore(extSubBar, phaseBar.nextSibling);
    }
    let extKindBar = document.getElementById("v165ExtKindBar");
    if (!extKindBar && extSubBar && extSubBar.parentNode) {
      extKindBar = document.createElement("div");
      extKindBar.id = "v165ExtKindBar";
      extKindBar.className = "v152-subbar hidden";
      extSubBar.parentNode.insertBefore(extKindBar, extSubBar.nextSibling);
    }
    const curExtSubject = window._v165ExtSubject || "math";
    const allExt = Array.isArray(window.__V157_EXT_EXAMS__) ? window.__V157_EXT_EXAMS__ : [];
    if (extSubBar) {
      extSubBar.classList.toggle("hidden", curFlt !== "ext");
      if (curFlt === "ext") {
        extSubBar.innerHTML = '<span class="text-[11px] font-semibold text-amber-700 mr-0.5">拓展库分科：</span>' +
          SUB_META.map(s => {
            const cnt = allExt.filter(x => (x.sub || (x.task && x.task.id) || "math") === s.id).length;
            const on = curExtSubject === s.id;
            return '<button type="button" data-v165-ext-subject="' + s.id + '" class="v152-subbtn' + (on ? ' on' : '') + '" style="' + (on ? 'background:' + s.solid : '') + '">' + s.name + ' (' + cnt + '套)</button>';
          }).join("");
      }
    }
    if (extKindBar) {
      const showMathKind = (curFlt === "ext" && curExtSubject === "math");
      extKindBar.classList.toggle("hidden", !showMathKind);
      if (showMathKind) {
        const mathExt = allExt.filter(x => (x.sub || (x.task && x.task.id) || "math") === "math");
        const simCnt = mathExt.filter(x => String(x.date || "").startsWith("ext-sim-")).length;
        const realCnt = mathExt.length - simCnt;
        const curKind = window._v165ExtMathKind || "all";
        const kindTabs = [
          { id: "all", label: "全部数学 (" + mathExt.length + "套)" },
          { id: "real", label: "早年真题 87–07 (" + realCnt + "套)" },
          { id: "sim", label: "原创模拟 #01–#20 (" + simCnt + "套)" }
        ];
        extKindBar.innerHTML = '<span class="text-[11px] font-semibold text-slate-400 mr-0.5">数学分类：</span>' +
          kindTabs.map(t => {
            const on = curKind === t.id;
            return '<button type="button" data-v165-ext-kind="' + t.id + '" class="v152-subbtn' + (on ? ' on' : '') + '" style="' + (on ? 'background:#0369A1' : '') + '">' + t.label + '</button>';
          }).join("");
      }
    }
  }
  window.__v152SyncExamFilterBarsUI = syncExamFilterBarsUI;

  /* ==================== 9. Score Recording Card Enhancement (Subject Pills + Search + Fold + Pending Filter) ==================== */
  function enhanceScoreRecordCard() {
    const subSel = document.getElementById("examRecordSubject");
    const dateSel = document.getElementById("examRecordDate");
    if (!subSel || !dateSel) return;

    // Ensure English option exists
    if (!subSel.querySelector('option[value="english"]')) {
      const opt = document.createElement("option");
      opt.value = "english";
      opt.textContent = "考研英语（英语二 · 100分）";
      const pol = subSel.querySelector('option[value="politics"]');
      if (pol) subSel.insertBefore(opt, pol);
      else subSel.appendChild(opt);
    }

    // Inject compact toolbar once above the date/subject grid
    const grid = dateSel.closest(".grid");
    const card = grid ? grid.parentElement : null;
    if (card && !document.getElementById("v152RecToolbar")) {
      const bar = document.createElement("div");
      bar.id = "v152RecToolbar";
      bar.className = "space-y-2 pb-2 border-b border-slate-100";
      bar.innerHTML =
        '<div class="v152-subbar" id="v152RecSubPills"></div>' +
        '<div class="v152-toolbar-row">' +
          '<input id="v152RecSearchIn" type="search" placeholder="搜索本科目考卷日期或名称..." class="flex-1 min-w-[150px] rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20" />' +
          '<button type="button" id="v152RecPendingBtn" class="v152-subbtn" title="只看已拆封但尚未录分的考卷">⏳ 待录分快筛</button>' +
          '<button type="button" id="v152RecFoldBtn" class="v152-subbtn" style="background:#EEF2FF;border-color:#C7D2FE;color:#3730A3">📁 折叠内容</button>' +
        '</div>';
      card.insertBefore(bar, grid);

      document.getElementById("v152RecSearchIn").addEventListener("input", e => {
        window._v152RecSearch = (e.target.value || "").trim().toLowerCase();
        window.__v152PopulateExamDatesBySubject();
      });
      document.getElementById("v152RecPendingBtn").addEventListener("click", () => {
        window._v152RecOnlyPending = !window._v152RecOnlyPending;
        renderRecToolbarState();
        window.__v152PopulateExamDatesBySubject();
      });
      document.getElementById("v152RecFoldBtn").addEventListener("click", () => {
        window._v152RecCollapsed = !window._v152RecCollapsed;
        renderRecToolbarState();
      });
    }
    renderRecToolbarState();
  }

  function renderRecToolbarState() {
    const subSel = document.getElementById("examRecordSubject");
    const curSub = subSel ? subSel.value : "math";
    const pills = document.getElementById("v152RecSubPills");
    if (pills) {
      pills.innerHTML = SUB_META.map(s => {
        const on = curSub === s.id;
        return '<button type="button" data-v152-rec-sub="' + s.id + '" class="v152-subbtn' + (on ? ' on' : '') + '" style="' + (on ? 'background:' + s.solid : '') + '">' + s.name + '</button>';
      }).join("");
    }
    const pBtn = document.getElementById("v152RecPendingBtn");
    if (pBtn) {
      pBtn.style.background = window._v152RecOnlyPending ? "#D97706" : "#fff";
      pBtn.style.color = window._v152RecOnlyPending ? "#fff" : "#B45309";
      pBtn.style.borderColor = window._v152RecOnlyPending ? "#D97706" : "#FCD34D";
    }
    const fBtn = document.getElementById("v152RecFoldBtn");
    if (fBtn) fBtn.textContent = window._v152RecCollapsed ? "📂 展开内容" : "📁 折叠内容";

    // Toggle siblings after toolbar inside the card
    const tb = document.getElementById("v152RecToolbar");
    if (tb && tb.parentElement) {
      let sib = tb.nextElementSibling;
      while (sib) {
        sib.classList.toggle("hidden", !!window._v152RecCollapsed);
        sib = sib.nextElementSibling;
      }
    }
  }

  window.__v152PopulateExamDatesBySubject = function () {
    const sel = document.getElementById("examRecordDate");
    const subSel = document.getElementById("examRecordSubject");
    if (!sel || !subSel) return;
    const sub = subSel.value || "math";
    const prevVal = sel.value;
    const q = window._v152RecSearch || "";
    const onlyPending = !!window._v152RecOnlyPending;
    const opts = [];

    if (sub === "politics") {
      const pDates = Object.keys((typeof appState !== "undefined" && appState.exams) || {}).filter(d => appState.exams[d] && appState.exams[d].politics);
      const todayIso = typeof getRealTodayIso === "function" ? getRealTodayIso() : new Date().toISOString().slice(0, 10);
      if (pDates.indexOf(todayIso) === -1) pDates.unshift(todayIso);
      pDates.sort().forEach(d => {
        const label = d + " · 考研政治套卷模拟（100分）";
        if (q && label.toLowerCase().indexOf(q) === -1) return;
        opts.push({ val: d, label });
      });
    } else if (typeof EXAM_DAYS !== "undefined") {
      let seq = 0;
      EXAM_DAYS.forEach(d => {
        (d.tasks || []).forEach(t => {
          if (!t.is_exam || t.id !== sub) return;
          seq++;
          const origKey = originalPaperKey(d.date, sub);
          const eff = getEffectiveSchedule(origKey);
          const rec = (typeof appState !== "undefined" && appState.exams && appState.exams[d.date] && appState.exams[d.date][sub]) || null;
          const hasScore = rec && rec.score !== "" && rec.score !== null && rec.score !== undefined;
          if (onlyPending && !(isPaperUnsealed(origKey) && !hasScore)) return;
          const code = (SUB_MAP[sub] ? SUB_MAP[sub].short : sub) + "第" + seq + "套";
          const label = eff.date + (eff.moved ? "(改期)" : "") + " · " + code + " · " + String(t.title || "").replace(/【|】/g, "");
          if (q && label.toLowerCase().indexOf(q) === -1) return;
          opts.push({ val: d.date, label });
        });
      });
      if (Array.isArray(window.__V157_EXT_EXAMS__)) {
        window.__V157_EXT_EXAMS__.forEach((ext, i) => {
          const itemSub = ext.sub || (ext.task && ext.task.id) || "math";
          if (itemSub !== sub) return;
          const origKey = ext.date + "__" + itemSub;
          const eff = getEffectiveSchedule(origKey);
          const rec = (typeof appState !== "undefined" && appState.exams && appState.exams[ext.date] && appState.exams[ext.date][itemSub]) || null;
          const hasScore = rec && rec.score !== "" && rec.score !== null && rec.score !== undefined;
          if (onlyPending && !(isPaperUnsealed(origKey) && !hasScore)) return;
          const isReal87 = (itemSub === "math" && /^ext-19|^ext-200/.test(String(ext.date || "")));
          const label = (isReal87 ? "[早年拓展] " + ext.year + "年 · 数二真题（" + ext.task.exam_total_score + "分）" : "[拓展库] " + String((ext.task && ext.task.title) || ext.date).replace(/【|】/g, "")) + (eff.moved ? "(改期:" + eff.date + ")" : "") + (hasScore ? " [已录:" + rec.score + "]" : "");
          if (q && label.toLowerCase().indexOf(q) === -1) return;
          opts.push({ val: ext.date, label });
        });
      }
    }

    if (!opts.length) {
      sel.innerHTML = '<option value="">' + (onlyPending ? '暂无已拆封待录分考卷' : '暂无匹配场次') + '</option>';
    } else {
      sel.innerHTML = opts.map(o => '<option value="' + esc(o.val) + '">' + esc(o.label) + '</option>').join("");
      if (opts.some(o => o.val === prevVal)) sel.value = prevVal;
    }
    renderRecToolbarState();
  };

  /* ==================== 10. Single-Paper Review Card Enhancement (Subject Pills + Search + Fold + Pending) ==================== */
  window.__v152EnhancePaperReviewCard = function () {
    const box = document.getElementById("v77PaperReviewCard");
    if (!box) return;
    // Wrap existing content so we can fold/unfold cleanly and put toolbar at top
    const existingHtml = box.innerHTML;
    const curSub = window._v152RevSub || ((document.getElementById("examRecordSubject") || {}).value) || "math";
    window._v152RevSub = curSub;

    // Build subject paper selector options
    const q = window._v152RevSearch || "";
    const onlyPending = !!window._v152RevOnlyPending;
    const paperOpts = [];
    if (typeof EXAM_DAYS !== "undefined" && curSub !== "politics") {
      let seq = 0;
      EXAM_DAYS.forEach(d => {
        (d.tasks || []).forEach(t => {
          if (!t.is_exam || t.id !== curSub) return;
          seq++;
          const origKey = originalPaperKey(d.date, curSub);
          const rec = (typeof appState !== "undefined" && appState.exams && appState.exams[d.date] && appState.exams[d.date][curSub]) || null;
          const hasScore = rec && rec.score !== "" && rec.score !== null && rec.score !== undefined;
          if (onlyPending && !(isPaperUnsealed(origKey) && !hasScore)) return;
          const lbl = d.date + " · " + (SUB_MAP[curSub].short) + "第" + seq + "套" + (hasScore ? " (" + rec.score + "分)" : " (未录分)");
          if (q && (lbl + " " + t.title).toLowerCase().indexOf(q) === -1) return;
          paperOpts.push({ date: d.date, label: lbl });
        });
      });
    } else if (curSub === "politics" && typeof appState !== "undefined" && appState.exams) {
      Object.keys(appState.exams).sort().forEach(d => {
        if (!appState.exams[d] || !appState.exams[d].politics) return;
        const sc = appState.exams[d].politics.score;
        const lbl = d + " · 考研政治" + (sc != null && sc !== "" ? " (" + sc + "分)" : " (未录分)");
        if (q && lbl.toLowerCase().indexOf(q) === -1) return;
        paperOpts.push({ date: d, label: lbl });
      });
    }

    const curDate = (document.getElementById("examRecordDate") || {}).value || "";
    const barHtml =
      '<div class="space-y-2 pb-2.5 border-b border-cyan-200/70" id="v152RevToolbar">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div class="v152-subbar">' +
            SUB_META.map(s => {
              const on = curSub === s.id;
              return '<button type="button" data-v152-rev-sub="' + s.id + '" class="v152-subbtn' + (on ? ' on' : '') + '" style="' + (on ? 'background:' + s.solid : '') + '">' + s.name + '</button>';
            }).join("") +
          '</div>' +
          '<div class="flex items-center gap-1.5">' +
            '<button type="button" id="v152RevPendingBtn" class="v152-subbtn" style="' + (onlyPending ? 'background:#D97706;color:#fff;border-color:#D97706' : 'color:#B45309;border-color:#FCD34D') + '">⏳ 待录分快筛</button>' +
            '<button type="button" id="v152RevFoldBtn" class="v152-subbtn" style="background:#EEF2FF;border-color:#C7D2FE;color:#3730A3">' + (window._v152RevCollapsed ? '📂 展开内容' : '📁 折叠内容') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="v152-toolbar-row">' +
          '<input id="v152RevSearchIn" type="search" value="' + esc(window._v152RevSearch) + '" placeholder="搜索单卷复盘（日期、套号或试卷名）..." class="flex-1 min-w-[160px] rounded-xl border border-cyan-200 bg-white px-2.5 py-1 text-[11px] focus:outline-none focus:ring-2 focus:ring-cyan-400/20" />' +
          '<select id="v152RevPaperSel" class="rounded-xl border border-cyan-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0369A1] max-w-[240px]">' +
            (paperOpts.length ? paperOpts.map(o => '<option value="' + esc(o.date) + '"' + (o.date === curDate ? ' selected' : '') + '>' + esc(o.label) + '</option>').join("") : '<option value="">暂无匹配考卷</option>') +
          '</select>' +
        '</div>' +
      '</div>';

    box.innerHTML = barHtml + '<div id="v152RevBody" class="' + (window._v152RevCollapsed ? 'hidden ' : '') + 'space-y-3">' + existingHtml + '</div>';

    const sIn = document.getElementById("v152RevSearchIn");
    if (sIn) sIn.addEventListener("input", e => {
      window._v152RevSearch = (e.target.value || "").trim().toLowerCase();
      if (typeof v77RenderPaperReview === "function") v77RenderPaperReview();
      const el2 = document.getElementById("v152RevSearchIn");
      if (el2) { el2.focus(); el2.setSelectionRange(el2.value.length, el2.value.length); }
    });
    const pSel = document.getElementById("v152RevPaperSel");
    if (pSel) pSel.addEventListener("change", () => {
      const nd = pSel.value;
      if (!nd) return;
      const subSel = document.getElementById("examRecordSubject");
      const dateSel = document.getElementById("examRecordDate");
      if (subSel && subSel.value !== curSub) { subSel.value = curSub; window.__v152PopulateExamDatesBySubject(); }
      if (dateSel) { dateSel.value = nd; if (typeof syncExamFormFields === "function") syncExamFormFields(); }
    });
    const pBtn = document.getElementById("v152RevPendingBtn");
    if (pBtn) pBtn.onclick = () => {
      window._v152RevOnlyPending = !window._v152RevOnlyPending;
      if (typeof v77RenderPaperReview === "function") v77RenderPaperReview();
    };
    const fBtn = document.getElementById("v152RevFoldBtn");
    if (fBtn) fBtn.onclick = () => {
      window._v152RevCollapsed = !window._v152RevCollapsed;
      const bd = document.getElementById("v152RevBody");
      if (bd) bd.classList.toggle("hidden", window._v152RevCollapsed);
      fBtn.textContent = window._v152RevCollapsed ? "📂 展开内容" : "📁 折叠内容";
    };
  };

  /* ==================== 11. Global Click Delegation ==================== */
  document.addEventListener("click", e => {
    const pBtn = e.target.closest("[data-v152-paper]");
    if (pBtn) { e.preventDefault(); openPaperGate(pBtn.getAttribute("data-v152-paper")); return; }

    const aBtn = e.target.closest("[data-v152-ans]");
    if (aBtn) { e.preventDefault(); openAnswerGate(aBtn.getAttribute("data-v152-ans")); return; }

    const rBtn = e.target.closest("[data-v152-resched]");
    if (rBtn) { e.preventDefault(); openReschedModal(rBtn.getAttribute("data-v152-resched")); return; }

    const mBtn = e.target.closest("[data-v152-add-mistake]");
    if (mBtn) {
      e.preventDefault();
      try { addQuestionToMistake(JSON.parse(decodeURIComponent(mBtn.getAttribute("data-v152-add-mistake")))); } catch (err) {}
      return;
    }

    const scSub = e.target.closest("[data-v152-scored-sub]");
    if (scSub) {
      window._v152ScoredSub = scSub.getAttribute("data-v152-scored-sub") || "math";
      syncExamFilterBarsUI();
      if (typeof renderExamList === "function") renderExamList();
      return;
    }

    const extSubjBtn = e.target.closest("[data-v165-ext-subject]");
    if (extSubjBtn) {
      window._v165ExtSubject = extSubjBtn.getAttribute("data-v165-ext-subject") || "math";
      window._v165ExtMathKind = "all";
      syncExamFilterBarsUI();
      if (typeof renderExamList === "function") renderExamList();
      return;
    }

    const extKindBtn = e.target.closest("[data-v165-ext-kind]");
    if (extKindBtn) {
      window._v165ExtMathKind = extKindBtn.getAttribute("data-v165-ext-kind") || "all";
      syncExamFilterBarsUI();
      if (typeof renderExamList === "function") renderExamList();
      return;
    }

    const navExtBtn = e.target.closest("#navExtVaultBtn");
    if (navExtBtn) {
      if (typeof appState !== "undefined") appState.examFilter = "ext";
      if (typeof switchTab === "function") switchTab("exam");
      syncExamFilterBarsUI();
      if (typeof renderExamList === "function") renderExamList();
      setTimeout(() => {
        const anchor = document.getElementById("examFilterBtns");
        if (anchor && anchor.scrollIntoView) anchor.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
      return;
    }

    const recSub = e.target.closest("[data-v152-rec-sub]");
    if (recSub) {
      const sub = recSub.getAttribute("data-v152-rec-sub") || "math";
      const sel = document.getElementById("examRecordSubject");
      if (sel) {
        sel.value = sub;
        window.__v152PopulateExamDatesBySubject();
        if (typeof syncExamFormFields === "function") syncExamFormFields();
      }
      return;
    }

    const revSub = e.target.closest("[data-v152-rev-sub]");
    if (revSub) {
      const sub = revSub.getAttribute("data-v152-rev-sub") || "math";
      window._v152RevSub = sub;
      const sel = document.getElementById("examRecordSubject");
      if (sel && sel.value !== sub) {
        sel.value = sub;
        window.__v152PopulateExamDatesBySubject();
        if (typeof syncExamFormFields === "function") syncExamFormFields();
      } else if (typeof v77RenderPaperReview === "function") {
        v77RenderPaperReview();
      }
      return;
    }
  });

  function refreshAllExamViews() {
    try { syncExamFilterBarsUI(); } catch (e) {}
    try { if (typeof renderExamList === "function") renderExamList(); } catch (e) {}
    try { if (typeof renderTodayView === "function") renderTodayView(); } catch (e) {}
    try { if (typeof renderMiniCalendar === "function") renderMiniCalendar(); } catch (e) {}
    try { if (typeof appState !== "undefined" && appState.activeTab === "calendar" && typeof renderFullCalendarAndStats === "function") renderFullCalendarAndStats(); } catch (e) {}
    try { if (typeof window.__v162RefreshDatePickerIfOpen === "function") window.__v162RefreshDatePickerIfOpen(); } catch (e) {}
    try { if (typeof v58RenderList === "function") v58RenderList(); } catch (e) {}
    try { window.__v152PopulateExamDatesBySubject(); } catch (e) {}
    try { if (typeof v77RenderPaperReview === "function") v77RenderPaperReview(); } catch (e) {}
  }
  window.__v152RefreshAllExamViews = refreshAllExamViews;
  window.__v152ScheduleReader = () => {
    const changes = getReschedMap();
    return key => getEffectiveSchedule(key, changes);
  };
  window.__v152GetEffectiveSchedule = getEffectiveSchedule;

  /* ==================== 12. Background Idle Warmup for Plotter & Boot ==================== */
  function bootV152() {
    enhanceScoreRecordCard();
    syncExamFilterBarsUI();

    // Default mistake filter to math (no mixed "all") and add quick subject pills above mistake list
    const mSub = document.getElementById("filterMistakeSubject");
    if (mSub && !document.getElementById("v152MistakeSubPills")) {
      const bar = document.createElement("div");
      bar.id = "v152MistakeSubPills";
      bar.className = "v152-subbar mb-2";
      const mapM = [
        { val: "考研数学", name: "考研数学", solid: "#1D4ED8" },
        { val: "西大844信号", name: "西大844信号", solid: "#0891B2" },
        { val: "英语", name: "考研英语", solid: "#C2410C" },
        { val: "考研政治", name: "考研政治", solid: "#7C3AED" }
      ];
      const paintM = () => {
        bar.innerHTML = mapM.map(x => {
          const on = mSub.value === x.val;
          return '<button type="button" data-v152-msub="' + x.val + '" class="v152-subbtn' + (on ? ' on' : '') + '" style="' + (on ? 'background:' + x.solid : '') + '">' + x.name + '</button>';
        }).join("");
      };
      if (mSub.value === "all") mSub.value = "考研数学";
      mSub.parentNode.parentNode.insertBefore(bar, mSub.parentNode);
      paintM();
      bar.addEventListener("click", ev => {
        const b = ev.target.closest("[data-v152-msub]");
        if (!b) return;
        mSub.value = b.getAttribute("data-v152-msub");
        mSub.dispatchEvent(new Event("change"));
        paintM();
      });
    }

    // Silent background warmup of Plotter iframe after page settles so first click is instant!
    setTimeout(() => {
      try {
        const frame = document.getElementById("plotterFrame");
        if (frame && !frame.srcdoc && typeof PLOTTER_HTML !== "undefined") {
          frame.srcdoc = PLOTTER_HTML;
          if (typeof plotterInitialized !== "undefined") window.__v152PlotterWarmed = true;
        }
      } catch (e) {}
    }, 1800);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(bootV152, 80));
  else setTimeout(bootV152, 80);
})();
