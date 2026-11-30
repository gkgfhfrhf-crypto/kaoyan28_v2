    // ==================== RENDER: 3-HOUR EXAM VIEW ====================
    const EXAM_DAYS = SCHEDULE_DATA.filter(d => d.is_exam_day);

    function formatClock(sec) {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    var wakeLockSentinel = null;
    async function acquireWake() {
      try {
        if ("wakeLock" in navigator && !wakeLockSentinel) {
          wakeLockSentinel = await navigator.wakeLock.request("screen");
          wakeLockSentinel.addEventListener("release", () => { wakeLockSentinel = null; });
        }
      } catch (e) {}
    }
    function releaseWake() {
      try { if (wakeLockSentinel) { wakeLockSentinel.release(); wakeLockSentinel = null; } } catch (e) {}
    }
    // 按“结束时刻”计算剩余时间：锁屏、切应用、页面被系统冻结后回来，时间依然准确
    function timerTick() {
      const t = appState.timer;
      if (!t.running || !t.endAt) return;
      t.remainingSec = Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000));
      if (t.remainingSec === 0) {
        if (t.intervalId) clearInterval(t.intervalId);
        t.intervalId = null; t.running = false; t.endAt = null;
        releaseWake();
        v32LogFocus(Math.max(1, Math.round((t.startedRemainingSec || t.totalSec) / 60)), true);
        playFinishChime();
        if (typeof v167SaveMainTimer === "function") v167SaveMainTimer();
        showToast(`${t.modeLabel}时间到！请停笔复盘`);
        try { v53AfterTimer(t); } catch (e) {}
        if (window.v71OnTimerFinish) { try { v71OnTimerFinish(t); } catch (e) {} }
      }
      updateTimerUI();
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        timerTick();
        if (appState.timer.running) acquireWake();
      }
    });

    function updateTimerUI() {
      if (!appState.timer.running) releaseWake();
      document.getElementById("timerClockDisplay").textContent = formatClock(appState.timer.remainingSec);
      const pct = Math.max(0, Math.min(100, (appState.timer.remainingSec / appState.timer.totalSec) * 100));
      document.getElementById("timerProgressBar").style.width = `${pct}%`;
      const mins = Math.round(appState.timer.totalSec / 60);
      document.getElementById("timerPresetDisplay").textContent = mins === 180
        ? `当前模式：${appState.timer.modeLabel} · 对齐时段：${appState.timer.presetSlot}`
        : `当前模式：${appState.timer.modeLabel}（${mins} 分钟）`;
      const resetLbl = document.getElementById("timerResetLabel");
      if (resetLbl) resetLbl.textContent = `重置${mins}分`;
      document.querySelectorAll(".dur-preset-btn").forEach(btn => {
        const isAct = Number(btn.dataset.minutes) === mins;
        const isEssay = [15, 35, 50].includes(Number(btn.dataset.minutes));
        if (isAct) {
          btn.className = "dur-preset-btn px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition bg-[#78350F] text-white border-[#78350F]";
        } else if (isEssay) {
          btn.className = "dur-preset-btn px-2.5 py-1.5 rounded-lg border text-xs font-medium transition border-amber-200 bg-amber-50/60 text-[#B45309] hover:border-[#B45309]";
        } else {
          btn.className = "dur-preset-btn px-2.5 py-1.5 rounded-lg border text-xs font-medium transition border-slate-200 text-slate-700 hover:border-[#78350F]";
        }
      });

      const toggleBtn = document.getElementById("btnTimerToggle");
      const statusBadge = document.getElementById("timerStatusBadge");
      if (appState.timer.running) {
        toggleBtn.innerHTML = `<i data-lucide="pause" class="w-4 h-4"></i> 暂停计时`;
        statusBadge.textContent = "考试计时中";
        statusBadge.className = "text-xs px-2.5 py-1 rounded-lg bg-sky-100 text-[#075985] font-semibold";
      } else if (appState.timer.remainingSec === 0) {
        toggleBtn.innerHTML = `<i data-lucide="play" class="w-4 h-4"></i> 重新开始`;
        statusBadge.textContent = "时间到！请停笔";
        statusBadge.className = "text-xs px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-semibold";
      } else {
        toggleBtn.innerHTML = `<i data-lucide="play" class="w-4 h-4"></i> ${appState.timer.remainingSec < appState.timer.totalSec ? "继续计时" : "开始计时"}`;
        statusBadge.textContent = appState.timer.remainingSec < appState.timer.totalSec ? "已暂停" : "待开始";
        statusBadge.className = "text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 font-medium";
      }
      if (typeof v167RenderFocusView === "function") { try { v167RenderFocusView(); } catch (e) {} }
      if (window.v71UpdateExamTimerUI) { try { v71UpdateExamTimerUI(); } catch (e) {} }
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    function playFinishChime() {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.2);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.2 + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + i * 0.2);
          osc.stop(ctx.currentTime + i * 0.2 + 0.45);
        });
      } catch (e) {}
    }

    function populateExamDateSelect() {
      if (typeof window.__v152PopulateExamDatesBySubject === "function") { window.__v152PopulateExamDatesBySubject(); return; }
      const sel = document.getElementById("examRecordDate");
      if (sel.options.length > 0) return;
      sel.innerHTML = EXAM_DAYS.map(d => {
        const tags = d.exam_subjects.map(s => s === "math" ? "数" : s === "signal" ? "信" : "英").join("/");
        return `<option value="${d.date}">${d.date} (${d.weekday}) · [${tags}] ${d.phase}</option>`;
      }).join("");
    }

    function getExamMaxScore(sub, dateStr) {
      if (sub === "politics" || sub === "english") return 100;
      const d = dateStr || (typeof activeSheetCtx !== "undefined" && activeSheetCtx && activeSheetCtx.date) || "";
      if (d && window.__V152_VAULT_META__ && window.__V152_VAULT_META__[d + "__" + sub]) {
        return Number(window.__V152_VAULT_META__[d + "__" + sub].totalScore) || 150;
      }
      if (d && typeof SCHEDULE_MAP !== "undefined" && SCHEDULE_MAP[d] && Array.isArray(SCHEDULE_MAP[d].tasks)) {
        const tk = SCHEDULE_MAP[d].tasks.find(t => t.id === sub && t.is_exam);
        if (tk && tk.exam_total_score) return Number(tk.exam_total_score);
      }
      return 150;
    }

    function syncExamFormFields() {
      populateExamDateSelect();
      const d = document.getElementById("examRecordDate").value;
      const sub = document.getElementById("examRecordSubject").value;
      const maxScore = getExamMaxScore(sub, d);
      const scoreInput = document.getElementById("examScoreInput");
      scoreInput.max = String(maxScore);
      scoreInput.placeholder = maxScore === 100 ? "例如 85.0" : "例如 132.5";
      const lbl = document.getElementById("examScoreLabel");
      if (lbl) lbl.textContent = `卷面得分（0 – ${maxScore}）`;

      const rec = SCHEDULE_MAP[d];
      let task = rec ? rec.tasks.find(t => t.id === sub) : null;
      if (!task && window.__V152_VAULT_META__ && window.__V152_VAULT_META__[d + "__" + sub]) {
        const _vm = window.__V152_VAULT_META__[d + "__" + sub];
        task = { id: sub, title: _vm.title, detail: _vm.blueprint };
      }
      document.getElementById("examSelectedTitleBox").textContent = sub === "politics"
        ? (task ? `考研政治试卷：${task.title}${task.detail ? " — " + task.detail : ""}` : "考研政治套卷模拟（满分 100 分，如肖八/肖四/历年真题），可随时记录成绩与复盘。")
        : (task ? `${task.title}${task.detail ? " — " + task.detail : ""}` : "当日该科目无标红 3 小时考卷，你仍可手动记录加练模拟卷成绩。");

      const savedExam = (appState.exams[d] && appState.exams[d][sub]) || { score: "", corrected: false, note: "" };
      scoreInput.value = savedExam.score !== undefined && savedExam.score !== null ? savedExam.score : "";
      document.getElementById("examCorrectedCheck").checked = Boolean(savedExam.corrected);
      document.getElementById("examNoteInput").value = savedExam.note || "";
      const objScEl = document.getElementById("v63ObjScore");
      const bigScEl = document.getElementById("v63BigScore");
      if (objScEl) objScEl.value = savedExam.objScore !== undefined && savedExam.objScore !== null ? savedExam.objScore : "";
      if (bigScEl) bigScEl.value = savedExam.bigScore !== undefined && savedExam.bigScore !== null ? savedExam.bigScore : "";
      const objEl = document.getElementById("examObjMinInput");
      const bigEl = document.getElementById("examBigMinInput");
      if (objEl) objEl.value = savedExam.objMin !== undefined && savedExam.objMin !== null ? savedExam.objMin : "";
      if (bigEl) bigEl.value = savedExam.bigMin !== undefined && savedExam.bigMin !== null ? savedExam.bigMin : "";
      updateExamAccuracyPreview();
      try { v70RenderExamDetail(); v71RenderExamTimer(); v71RenderExamCheck(); v77RenderPaperReview(); } catch (e) {}
    }

    function updateExamAccuracyPreview() {
      const d = (document.getElementById("examRecordDate") || {}).value || "";
      const sub = document.getElementById("examRecordSubject").value;
      const maxScore = getExamMaxScore(sub, d);
      const passLine = Math.round(maxScore * ((sub === "politics" || sub === "english") ? 0.75 : 0.85) * 10) / 10;
      const passLabel = sub === "politics" ? "≥75% · 达标 ✓" : "达标 ✓";
      const failLabel = sub === "politics" ? "(<75%)" : "(<85%)";
      const val = document.getElementById("examScoreInput").value;
      const box = document.getElementById("examAccuracyBadge");
      const txt = document.getElementById("examAccuracyText");
      if (val === "" || isNaN(Number(val))) {
        box.className = "rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-center";
        txt.className = "text-base font-bold text-slate-500 tabular-nums";
        txt.textContent = "--%";
        return;
      }
      const sc = Math.max(0, Math.min(maxScore, Number(val)));
      const pct = ((sc / maxScore) * 100).toFixed(1);
      if (sc >= passLine) {
        box.className = "rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-center";
        txt.className = "text-base font-bold text-amber-700 tabular-nums";
        txt.textContent = `${pct}% · ${passLabel}`;
      } else {
        box.className = "rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-center";
        txt.className = "text-base font-bold text-[#B91C1C] tabular-nums";
        txt.textContent = `${pct}% ${failLabel}`;
      }
    }

    // ==================== V60 复盘按科目汇总 + 试卷库批量编号 ====================
    const V60_REV_KEYS = ["考研数学", "西大844信号", "英语", "考研政治"];
    const V60_REV_SUB = { "考研数学": "math", "西大844信号": "signal", "英语": "english", "考研政治": "politics" };
    async function v60RenderRevSummary() {
      const box = document.getElementById("v60RevSummary");
      if (!box) return;
      const d = appState.selectedDate;
      const rows = [];
      let grand = 0;
      for (const rk of V60_REV_KEYS) {
        const counts = [];
        for (const col of ["knowledge", "errors", "methods"]) {
          let n = 0;
          try { n = (await getExamFiles(`review__${d}__${rk}__${col}`)).length; } catch (e) { n = 0; }
          counts.push(n);
          grand += n;
        }
        rows.push({ rk, counts, sub: V60_REV_SUB[rk] || "math" });
      }
      if (!grand) {
        box.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2"><span class="text-xs font-bold text-[#78350F]">📎 本日复盘附件（按科目）</span><span class="text-[11px] text-slate-400">今天还没有复盘附件；在下方三栏点「+ AI附件」上传，会自动归到当前科目</span></div>`;
        return;
      }
      box.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-bold text-[#78350F]">📎 本日复盘附件（按科目，共 ${grand} 个）</span>
          <span class="text-[10px] text-slate-400">点数字跳到该科该栏 · 切换科目后上传自动归到当前科目</span>
        </div>
        <div class="space-y-1.5">` + rows.map(r => {
          const st = v59Style(r.sub);
          const total = r.counts.reduce((a, b) => a + b, 0);
          const cols = ["知识点", "错因", "方法"];
          return `<div class="flex flex-wrap items-center gap-1.5">
            <span class="px-2 py-[2px] rounded-md text-[11px] font-extrabold text-white tabular-nums shrink-0" style="background:${st.solid}">${r.rk}</span>
            ${r.counts.map((n, k) => n ? `<button type="button" data-v60-jump="${r.rk}|${["knowledge", "errors", "methods"][k]}" class="px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums" style="background:${st.light};color:${st.ink}">${cols[k]} ${n}</button>` : `<span class="px-1.5 py-0.5 rounded-md text-[10px] text-slate-400 bg-slate-50">${cols[k]} 0</span>`).join("")}
            <span class="text-[10px] text-slate-400 tabular-nums">合计 ${total}</span>
          </div>`;
        }).join("") + `</div>`;
      if (!box.dataset.bound) {
        box.dataset.bound = "1";
        box.addEventListener("click", e => {
          const b = e.target.closest("[data-v60-jump]");
          if (!b) return;
          const parts = String(b.dataset.v60Jump || "").split("|");
          const rk = parts[0], col = parts[1];
          appState.activeReviewSubject = rk;
          try { renderInlineReviewPanel(); } catch (err) {}
          setTimeout(() => {
            const el = document.getElementById("revFiles-" + col);
            if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); showToast("已切到「" + rk + "」第 " + (col === "knowledge" ? "①" : col === "errors" ? "②" : "③") + " 栏附件"); }
          }, 300);
        });
      }
    }
    let v60Batch = [];
    function v60RenderBatch() {
      const box = document.getElementById("v60BatchBox");
      if (!box) return;
      if (!v60Batch.length) { box.classList.add("hidden"); box.innerHTML = ""; return; }
      box.classList.remove("hidden");
      const sub = v60Batch[0].sub;
      const sets = v58Catalog().all.filter(i => i.sub === sub);
      const opts = sets.map(i => `<option value="${i.date}__${i.sub}">${V58_SUB_CN[i.sub] || i.sub}第${i.subSeq}套${i.ch ? " Ch." + i.ch : ""} · ${i.date}</option>`).join("");
      box.innerHTML = `<div class="flex items-center justify-between gap-2">
          <span class="text-[11px] font-bold text-[#1E40AF]">批量分配预览（${v60Batch.length} 份 → ${V58_SUB_CN[sub] || sub}）</span>
          <span class="text-[10px] text-slate-500">可逐份改套号</span>
        </div>
        <div class="space-y-1.5 max-h-56 overflow-y-auto pr-1">` + v60Batch.map((it, k) => `
          <div class="flex items-center gap-1.5 rounded-lg bg-white border border-[#BFDBFE] px-2 py-1">
            <span class="text-[11px] text-slate-600 truncate flex-1 min-w-0">${escapeHtml(String(it.file.name || "文件"))}</span>
            <select data-v60-set="${k}" class="rounded-lg border border-slate-200 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 max-w-[10.5rem]">
              ${opts.replace('value="' + it.key + '"', 'value="' + it.key + '" selected')}
            </select>
            <button type="button" data-v60-del="${k}" class="text-slate-400 hover:text-[#B91C1C] text-xs font-bold px-1" aria-label="移除">×</button>
          </div>`).join("") + `</div>
        <div class="flex items-center justify-end gap-1.5">
          <button type="button" data-v60-cancel="1" class="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-600">取消</button>
          <button type="button" data-v60-confirm="1" class="px-3 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold">确认上传 ${v60Batch.length} 份</button>
        </div>`;
      if (!box.dataset.bound) {
        box.dataset.bound = "1";
        box.addEventListener("change", e => {
          const sel = e.target.closest("[data-v60-set]");
          if (!sel) return;
          const k = Number(sel.dataset.v60Set);
          if (v60Batch[k]) v60Batch[k].key = sel.value;
        });
        box.addEventListener("click", e => {
          if (e.target.closest("[data-v60-cancel]")) { v60Batch = []; v60RenderBatch(); return; }
          if (e.target.closest("[data-v60-confirm]")) { v60ConfirmBatch(); return; }
          const del = e.target.closest("[data-v60-del]");
          if (del) { v60Batch.splice(Number(del.dataset.v60Del), 1); v60RenderBatch(); }
        });
      }
    }
    async function v60PrepareBatch(fileList) {
      const files = Array.prototype.slice.call(fileList || []);
      if (!files.length) return;
      const sub = (document.getElementById("paperLibUploadSubject") || {}).value || "math";
      const sets = v58Catalog().all.filter(i => i.sub === sub);
      if (!sets.length) { showToast("该科目暂无标准复习卷安排，先取消勾选再上传"); return; }
      const used = {};
      try {
        (await getExamFiles("subrepo_" + sub)).forEach(f => { if (f && f.v58key) used[f.v58key] = 1; });
      } catch (e) {}
      let start = sets.findIndex(i => !used[i.date + "__" + i.sub]);
      if (start < 0) start = 0;
      const sorted = files.slice().sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "zh"));
      v60Batch = sorted.map((f, k) => {
        const s = sets[(start + k) % sets.length];
        return { file: f, key: s.date + "__" + s.sub, sub };
      });
      v60RenderBatch();
      showToast("已按顺序分配 " + v60Batch.length + " 份，核对后点确认上传");
    }
    async function v60ConfirmBatch() {
      const box = document.getElementById("v60BatchBox");
      let ok = 0;
      const subs = [];
      for (const it of v60Batch) {
        const parts = String(it.key || "").split("__");
        const date = parts[0], sub = parts[1] || it.sub;
        const info = v58Info(date, sub);
        if (!info) continue;
        const label = (V58_SUB_CN[sub] || sub) + "第" + info.subSeq + "套" + (info.ch ? " Ch." + info.ch : "");
        try {
          if (it.file.size > 20 * 1024 * 1024) { showToast("超过 20MB，已跳过：" + it.file.name); continue; }
          const isImg = (it.file.type || "").startsWith("image/");
          const du = isImg ? await compressImageToDataUrl(it.file) : await readFileAsDataUrl(it.file);
          await putExamFile({
            id: "repo_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            examKey: "subrepo_" + sub,
            name: it.file.name,
            mime: isImg ? "image/jpeg" : (it.file.type || "application/octet-stream"),
            size: it.file.size || 0,
            category: "标准复习卷",
            note: label + " · " + date,
            v58key: it.key,
            createdAt: new Date().toISOString(),
            dataUrl: du
          });
          ok++;
          if (subs.indexOf(label) < 0) subs.push(label);
        } catch (e) {}
      }
      v60Batch = [];
      v60RenderBatch();
      if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
      showToast(ok ? ("已上传 " + ok + " 份：" + subs.slice(0, 3).join("、") + (subs.length > 3 ? " 等" : "")) : "没有文件上传成功");
      try { await v58RenderList(); } catch (e) {}
      try { await renderPaperLibView(); } catch (e) {}
      try { updateNavPaperLibBadge(); } catch (e) {}
    }

    // ==================== V58 标准复习卷序号（全科目套号 + 清单上传） ====================
    const V58_SUB_CN = { math: "数学", signal: "844", english: "英语", politics: "政治" };
    let v58Filter = "math";
    let v58ListOpen = false;
    function v58Catalog() {
      const map = {}, all = [], bySub = {};
      let seq = 0;
      EXAM_DAYS.forEach(d => {
        (d.tasks || []).forEach(t => {
          if (!t.is_exam) return;
          seq++;
          bySub[t.id] = (bySub[t.id] || 0) + 1;
          const cm = /Ch\.(\d+)/.exec(String(t.title || ""));
          const info = { seq, subSeq: bySub[t.id], sub: t.id, ch: cm ? cm[1] : "", date: d.date, weekday: d.weekday || "", phase: d.phase || "", title: t.title || "" };
          map[d.date + "__" + t.id] = info;
          all.push(info);
        });
      });
      let pSeq = 0;
      Object.keys(appState.exams || {}).sort().forEach(ds => {
        const p = appState.exams[ds] && appState.exams[ds].politics;
        if (!p) return;
        const key = ds + "__politics";
        if (map[key]) return;
        pSeq++;
        const info = { seq: seq + pSeq, subSeq: pSeq, sub: "politics", ch: "", date: ds, weekday: (SCHEDULE_MAP[ds] || {}).weekday || "", phase: "政治模拟", title: p.note || "考研政治全真试卷（100分）" };
        map[key] = info;
        all.push(info);
      });
      return { map, all, total: seq + pSeq };
    }
    function v58Info(date, sub) {
      return v58Catalog().map[String(date) + "__" + String(sub)] || null;
    }
    function v58Short(info) {
      if (!info) return "";
      return (V58_SUB_CN[info.sub] || info.sub || "") + "第" + info.subSeq + "套";
    }
    const V59_SUB_STYLE = {
      math:    { solid: "#1D4ED8", light: "#DBEAFE", ink: "#1E3A8A" },
      signal:  { solid: "#0891B2", light: "#CFFAFE", ink: "#155E75" },
      english: { solid: "#C2410C", light: "#FFEDD5", ink: "#7C2D12" },
      politics:{ solid: "#CA8A04", light: "#FEF9C3", ink: "#713F12" }
    };
    function v59Style(sub) { return V59_SUB_STYLE[sub] || V59_SUB_STYLE.math; }
    function v58Chip(date, sub) {
      const i = v58Info(date, sub);
      if (!i) return "";
      const s = v59Style(i.sub);
      const chHtml = i.ch ? `<span class="px-1.5 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums" style="background:${s.light};color:${s.ink}">Ch.${i.ch}</span>` : "";
      return `<span class="inline-flex items-center gap-1 align-middle">${chHtml}<span class="px-2 py-[3px] rounded-lg text-[11px] font-extrabold tracking-wide text-white tabular-nums shadow-sm" style="background:${s.solid}">${escapeHtml(v58Short(i))}</span></span>`;
    }
    function v58Pills() {
      const box = document.getElementById("v58SubPills");
      if (!box) return;
      const subs = [["math", "数学"], ["signal", "844"], ["english", "英语"], ["politics", "政治"]];
      box.innerHTML = subs.map(s => {
        const on = v58Filter === s[0];
        return `<button type="button" data-v58-sub="${s[0]}" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold ${on ? "bg-[#2563EB] text-white" : "bg-white text-[#1E40AF] border border-[#BFDBFE]"}">${s[1]}</button>`;
      }).join("");
    }
    async function v58RenderList() {
      const box = document.getElementById("v58List");
      if (!box) return;
      v58Pills();
      const btn = document.getElementById("btnV58Toggle");
      if (btn) btn.textContent = v58ListOpen ? "收起 ▴" : "展开 ▾";
      if (!v58ListOpen) { box.classList.add("hidden"); return; }
      box.classList.remove("hidden");
      const cat = v58Catalog();
      const items = cat.all.filter(i => v58Filter === "all" || i.sub === v58Filter);
      const counts = {};
      for (const s of ["math", "signal", "english", "politics"]) {
        try {
          const files = await getExamFiles("subrepo_" + s);
          (files || []).forEach(f => { if (f && f.v58key) counts[f.v58key] = (counts[f.v58key] || 0) + 1; });
        } catch (e) {}
      }
      if (!items.length) {
        box.innerHTML = `<div class="py-6 text-center text-xs text-slate-400">该科目暂无 3 小时整卷安排</div>`;
        return;
      }
      box.innerHTML = items.map(i => {
        const k = i.date + "__" + i.sub;
        const n = counts[k] || 0;
        return `<div class="rounded-xl border border-[#BFDBFE] bg-white px-2.5 py-2 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2 py-[3px] rounded-lg text-[11px] font-extrabold text-white tabular-nums shadow-sm" style="background:${v59Style(i.sub).solid}">${V58_SUB_CN[i.sub] || i.sub}第${i.subSeq}套</span>
              ${i.ch ? `<span class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold" style="background:${v59Style(i.sub).light};color:${v59Style(i.sub).ink}">Ch.${i.ch}</span>` : ""}
              <span class="text-[10px] text-slate-400 tabular-nums">${i.date} ${i.weekday || ""}</span>
            </div>
            <div class="text-[11px] text-slate-600 truncate mt-0.5">${escapeHtml(String(i.title || "").replace(/【|】/g, ""))}</div>
          </div>
          <div class="flex flex-wrap items-center gap-1 shrink-0">
            ${typeof window.__v152DualLockBtnsHtml === "function" ? window.__v152DualLockBtnsHtml(i.date, i.sub) : ""}
            <span class="text-[10px] font-semibold ${n ? "text-[#1E40AF]" : "text-slate-400"}">📎 ${n}</span>
            <label class="px-2 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold cursor-pointer transition" title="上传这 1 套的原题 / 答案">
              上传
              <input type="file" data-v58up="${k}" accept="image/*,application/pdf" multiple class="hidden" />
            </label>
          </div>
        </div>`;
      }).join("");
    }
    async function v58Upload(key, fileList) {
      const parts = String(key || "").split("__");
      const date = parts[0], sub = parts[1] || "math";
      const info = v58Info(date, sub);
      if (!info) { showToast("没找到这一套的序号"); return; }
      const label = (V58_SUB_CN[sub] || sub) + "第" + info.subSeq + "套" + (info.ch ? " Ch." + info.ch : "");
      const files = Array.prototype.slice.call(fileList || []);
      let ok = 0;
      for (const f of files) {
        try {
          if (!f) continue;
          if (f.size > 20 * 1024 * 1024) { showToast("超过 20MB，已跳过：" + f.name); continue; }
          const isImg = (f.type || "").startsWith("image/");
          const du = isImg ? await compressImageToDataUrl(f) : await readFileAsDataUrl(f);
          await putExamFile({
            id: "repo_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            examKey: "subrepo_" + sub,
            name: f.name,
            mime: isImg ? "image/jpeg" : (f.type || "application/octet-stream"),
            size: f.size || 0,
            category: "标准复习卷",
            note: label + " · " + date,
            v58key: key,
            createdAt: new Date().toISOString(),
            dataUrl: du
          });
          ok++;
        } catch (e) {}
      }
      if (ok) showToast("已上传 " + ok + " 份到「" + label + "」");
      try { await v58RenderList(); } catch (e) {}
      try { await renderPaperLibView(); } catch (e) {}
      try { updateNavPaperLibBadge(); } catch (e) {}
    }

    function renderExamList() {
      const container = document.getElementById("examListContainer");
      if (examListCollapsed) {
        container.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">📁 日程总表内容已折叠 · 点「展开内容」查看，展开后搜索与筛选可用</div>`;
        return;
      }
      if (!appState.examFilter || appState.examFilter === "all") appState.examFilter = "math";
      const filter = appState.examFilter;
      const scoredSub = window._v152ScoredSub || "math";
      try { if (typeof window.__v152SyncExamFilterBarsUI === "function") window.__v152SyncExamFilterBarsUI(); } catch (e) {}
      const items = [];

      if (filter !== "ext") {
        EXAM_DAYS.forEach(d => {
          d.tasks.forEach(t => {
            if (!t.is_exam) return;
            if (filter === "math" && t.id !== "math") return;
            if (filter === "signal" && t.id !== "signal") return;
            if (filter === "english" && t.id !== "english") return;
            if (filter === "politics") return;
            if (filter === "scored" && t.id !== scoredSub) return;
            const rec = appState.exams[d.date] && appState.exams[d.date][t.id];
            const hasScore = rec && rec.score !== "" && rec.score !== null && rec.score !== undefined;
            if (filter === "scored" && !hasScore) return;
            items.push({ day: d, task: t, rec, hasScore });
          });
        });
      }
      // v166: Standalone 4-Subject Extension Vault (Math / Signal / English / Politics)
      if ((filter === "ext" || filter === "scored") && Array.isArray(window.__V157_EXT_EXAMS__)) {
        const extSubject = window._v165ExtSubject || "math";
        const extMathKind = window._v165ExtMathKind || "all";
        window.__V157_EXT_EXAMS__.forEach(ext => {
          const itemSub = ext.sub || (ext.task && ext.task.id) || "math";
          if (filter === "ext") {
            if (itemSub !== extSubject) return;
            if (extSubject === "math") {
              const isSim = String(ext.date || "").startsWith("ext-sim-");
              if (extMathKind === "real" && isSim) return;
              if (extMathKind === "sim" && !isSim) return;
            }
          } else if (filter === "scored") {
            if (itemSub !== scoredSub) return;
          }
          const rec = appState.exams[ext.date] && appState.exams[ext.date][itemSub];
          const hasScore = rec && rec.score !== "" && rec.score !== null && rec.score !== undefined;
          if (filter === "scored" && !hasScore) return;
          items.push({ day: { date: ext.date, weekday: ext.weekday, phase: ext.phase }, task: ext.task, rec, hasScore });
        });
      }

      // Also include any logged Politics exam records
      if (filter === "politics" || (filter === "scored" && scoredSub === "politics")) {
        Object.keys(appState.exams).sort().forEach(dateStr => {
          const pRec = appState.exams[dateStr] && appState.exams[dateStr].politics;
          if (!pRec) return;
          const hasScore = pRec.score !== "" && pRec.score !== null && pRec.score !== undefined;
          if (filter === "scored" && !hasScore) return;
          const dayObj = SCHEDULE_MAP[dateStr] || { date: dateStr, weekday: "", phase: "政治模拟" };
          items.push({
            day: dayObj,
            task: { id: "politics", subject: "考研政治", title: pRec.note || "考研政治全真试卷（100分）", exam_slot_hint: "08:30-11:30" },
            rec: pRec,
            hasScore
          });
        });
      }

      const usePhase = (filter === "math" || filter === "signal");
      if (usePhase && (!window._v107ExamPhase || window._v107ExamPhase === "all")) window._v107ExamPhase = "r1";
      const phaseFlt = usePhase ? (window._v107ExamPhase || "r1") : "all";
      const phaseFiltered = phaseFlt === "all" ? items : items.filter(({ day }) => {
        const ph = String((day && day.phase) || "");
        if (phaseFlt === "ext") return ph.includes("早年");
        if (ph.includes("早年")) return false;
        if (phaseFlt === "r1") return ph.includes("一轮基础");
        if (phaseFlt === "r1b") return ph.includes("二轮基础");
        if (phaseFlt === "r2") return ph.includes("强化");
        if (phaseFlt === "r3a") return ph.includes("真题");
        if (phaseFlt === "r3") return ph.includes("冲刺") || ph.includes("模拟") || ph.includes("押题");
        return true;
      });
      const exQ = ((document.getElementById("examListSearchInput") || {}).value || "").trim().toLowerCase();
      const visibleItems = exQ ? phaseFiltered.filter(({ day, task, rec }) => {
        const txt = `${day.date} ${day.phase || ""} ${task.title || ""} ${task.subject || ""} ${(rec && rec.note) || ""}`.toLowerCase();
        return txt.includes(exQ);
      }) : phaseFiltered;
      if (visibleItems.length === 0) {
        const subNames = { math: "考研数学", signal: "西大844信号", english: "考研英语", politics: "考研政治" };
        const emptyMsg = filter === "ext"
          ? `当前拓展库「${subNames[window._v165ExtSubject || "math"] || "本科目"}」暂无试卷，后续新增后将自动归入此分区`
          : "当前筛选条件下暂无考卷记录";
        container.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">${emptyMsg}</div>`;
        return;
      }

      container.innerHTML = visibleItems.map(({ day, task, rec, hasScore }) => {
        const subColor = task.id === "math" ? "text-[#1D4ED8] bg-blue-50" : task.id === "signal" ? "text-[#0891B2] bg-cyan-50" : task.id === "politics" ? "text-[#0891B2] bg-sky-50" : "text-[#B45309] bg-amber-50";
        let statusHtml = `<span class="text-[11px] text-slate-400">未录分</span>`;
        if (hasScore) {
          const sc = Number(rec.score);
          const maxSc = getExamMaxScore(task.id, day.date);
          const pct = ((sc / maxSc) * 100).toFixed(1);
          const pass = task.id === "politics" ? sc >= 75 : sc >= 127.5;
          statusHtml = `
            <span class="px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${pass ? "bg-amber-100 text-amber-800" : "bg-red-100 text-[#B91C1C]"}">
              ${sc}分 (${pct}%)
            </span>
            ${rec.corrected ? `<span class="px-1.5 py-0.5 rounded-md bg-cyan-50 text-[#0891B2] text-[10px] font-semibold">已复写</span>` : ""}
            ${(() => {
              const om = rec.objMin !== undefined && rec.objMin !== null && rec.objMin !== "" ? Number(rec.objMin) : null;
              const bm = rec.bigMin !== undefined && rec.bigMin !== null && rec.bigMin !== "" ? Number(rec.bigMin) : null;
              if (om === null && bm === null) return "";
              const limit = task.id === "politics" ? 45 : 60;
              const over = om !== null && om > limit;
              const cls = over ? "bg-red-100 text-[#B91C1C]" : "bg-slate-100 text-slate-600";
              const parts = [];
              if (om !== null) parts.push(`选填${om}m${over ? `(超时+${om - limit}m)` : ""}`);
              if (bm !== null) parts.push(`大题${bm}m`);
              return `<span class="px-1.5 py-0.5 rounded-md ${cls} text-[10px] font-semibold tabular-nums">⏱ ${parts.join(" · ")}</span>`;
            })()}
          `;
        }
        return `
          <div class="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 px-2 rounded-lg transition">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                ${(() => {
                  const x = v58Info(day.date, task.id);
                  const s = v59Style(task.id);
                  return `<span class="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black text-white tabular-nums shrink-0 shadow-sm" style="background:${s.solid}" title="全周期第 ${x ? x.seq : "-"} 场 3 小时整卷">${x ? x.seq : "-"}</span>`;
                })()}
                ${(() => {
                  const eff = typeof window.__v152GetEffectiveSchedule === "function" ? window.__v152GetEffectiveSchedule(day.date + "__" + task.id) : null;
                  if (eff && eff.moved) {
                    return `<span class="text-xs font-bold text-[#6D28D9] tabular-nums" title="原排期：${day.date}">${eff.date} (改期)</span>`;
                  }
                  return `<span class="text-xs font-bold text-[#78350F] tabular-nums">${day.date} ${day.weekday}</span>`;
                })()}
                <span class="px-2 py-0.5 rounded-md text-[11px] font-semibold ${subColor}">${task.subject}</span>
                ${v58Chip(day.date, task.id)}
                <span class="text-[11px] text-slate-400">${day.phase}</span>
              </div>
              <div class="text-xs sm:text-sm font-medium text-slate-700 mt-0.5 truncate">${escapeHtml(task.title)}</div>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 shrink-0">
              ${statusHtml}
              ${typeof window.__v152DualLockBtnsHtml === "function" ? window.__v152DualLockBtnsHtml(day.date, task.id) : ""}
              ${v43UpBtn(day.date, task.id)}
              ${v42PillsHtml(day.date, task.id)}
              ${v42BtnsHtml(day.date, task.id, true)}
              <button type="button" data-action="pick-exam" data-date="${day.date}" data-subject="${task.id}" data-slot="${escapeHtml(task.exam_slot_hint)}"
                class="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-white text-xs font-medium text-[#78350F]">
                录分/计时
              </button>
            </div>
          </div>
        `;
      }).join("");
    }

    // ==================== V65 体验优化：移走任务 / 休整保底 / 专注视图 ====================
    const V65_LOW_ANCHORS = ["v61NodeCard", "v62WordCard", "btnV62TtsPlay", "v63SleepScore", "v63PageList", "v63DiagBody", "v64PomoClock", "v64SchQuota", "srTodayCard"];
    function v65SkippedList(date) { return (((appState.skippedTasks || {})[date]) || []).slice(); }
    function v65Pad2(n) { return String(n).padStart(2, "0"); }
    function v65WeekRestDate(date) {
      const d = new Date(date + "T00:00:00");
      const diff = (7 - d.getDay()) % 7;
      const s = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diff);
      return s.getFullYear() + "-" + v65Pad2(s.getMonth() + 1) + "-" + v65Pad2(s.getDate());
    }
    function v65IsWeeklyRest(date) { return new Date(date + "T00:00:00").getDay() === 0; }
    function v65IsRestDay(date) {
      const flag = (appState.restDays || {})[date];
      if (typeof flag === "boolean") return flag;
      return v65IsWeeklyRest(date);
    }
    function v65DurH(s) {
      s = String(s || "");
      const h = (s.match(/([0-9.]+)h/g) || []).reduce((a, x) => a + parseFloat(x), 0);
      const m = (s.match(/([0-9.]+)m/g) || []).reduce((a, x) => a + parseFloat(x), 0);
      return h + m / 60;
    }
    function v65Tier(task) {
      const id = task.id || "";
      if (id === "english" || id === "politics" || id === "review" || id === "leisure") return "extra";
      return "core";
    }
    function v86EndMin(timeRange) {
      let last = null;
      const re = /(\d{1,2}):(\d{2})\s*[-–—~]\s*(\d{1,2}):(\d{2})/g;
      let m;
      while ((m = re.exec(String(timeRange || ""))) !== null) {
        last = Number(m[3]) * 60 + Number(m[4]);
      }
      return last;
    }
    function v86HM(mins) {
      if (mins === null || mins === undefined || !Number.isFinite(mins)) return "--:--";
      return String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0");
    }
    function v86Pips(total, done) {
      let html = "";
      for (let i = 0; i < total; i++) html += '<i class="v86-pip' + (i < done ? " is-on" : "") + '"></i>';
      return html;
    }
    function v65ShortSubject(task) {
      const s = String((task && task.subject) || "").trim();
      if (!s) return "";
      if (s === "考研数学") return "数学";
      if (s === "西大844信号与系统") return "信号";
      if (s === "考研政治") return "政治";
      if (s === "晚间日清复盘") return "日清复盘";
      return s;
    }
    function v65SubjectSummary(tasks, fallback) {
      const seen = [];
      (tasks || []).forEach(t => {
        const lbl = v65ShortSubject(t);
        if (lbl && seen.indexOf(lbl) === -1) seen.push(lbl);
      });
      return seen.length ? seen.join(" + ") : (fallback || "");
    }
    function v86RenderGate(coreStat, extraStat, tasks, coreTasks, extraTasks) {
      const card = document.getElementById("v86GateCard");
      if (!card) return;
      const coreList = coreTasks || (tasks || []).filter(t => v65Tier(t) === "core");
      const extraList = extraTasks || (tasks || []).filter(t => v65Tier(t) !== "core");
      const coreNames = v65SubjectSummary(coreList, "");
      const extraNames = v65SubjectSummary(extraList, "");
      const coreDescEl = document.getElementById("v86CoreDesc");
      const extraDescEl = document.getElementById("v86ExtraDesc");
      if (coreDescEl) coreDescEl.textContent = coreNames ? (coreNames + " · 清完即过关") : "今日无保底任务";
      if (extraDescEl) extraDescEl.textContent = extraNames ? (extraNames + " · 不压保底节奏") : "今日无加分项";
      const coreDone = coreStat.done, coreTotal = coreStat.total;
      const extraDone = extraStat.done, extraTotal = extraStat.total;
      let maxAll = null, maxCore = null, customExtended = false;
      (tasks || []).forEach(t => {
        const end = v86EndMin(t.time_range);
        if (end !== null) {
          maxAll = maxAll === null ? end : Math.max(maxAll, end);
          if (v65Tier(t) === "core") maxCore = maxCore === null ? end : Math.max(maxCore, end);
        }
      });
      const dayCustoms = (typeof appState !== "undefined" && appState && appState.customTasks && appState.customTasks[appState.selectedDate]) || [];
      dayCustoms.forEach(ct => {
        const end = v86EndMin(ct && (ct.timeRange || ct.time_range));
        if (end !== null) {
          if (maxAll === null || end > maxAll) { maxAll = end; customExtended = true; }
        }
      });
      const coreEl = document.getElementById("v86CoreCount");
      const extraEl = document.getElementById("v86ExtraCount");
      const corePips = document.getElementById("v86CorePips");
      const extraPips = document.getElementById("v86ExtraPips");
      const badge = document.getElementById("v86GateBadge");
      const hint = document.getElementById("v86GateHint");
      const finishTime = document.getElementById("v86FinishTime");
      const finishHint = document.getElementById("v86FinishHint");
      if (coreEl) coreEl.textContent = coreDone + "/" + coreTotal;
      if (extraEl) extraEl.textContent = extraDone + "/" + extraTotal;
      if (corePips) corePips.innerHTML = v86Pips(coreTotal, coreDone);
      if (extraPips) extraPips.innerHTML = v86Pips(extraTotal, extraDone);
      if (finishTime) finishTime.textContent = v86HM(maxAll);
      if (finishHint) {
        const extraTag = customExtended ? "（含临时/导入）" : "";
        finishHint.textContent = maxAll === null
          ? "今天没有可执行任务"
          : (maxCore !== null && maxAll > maxCore
              ? "全部结束" + extraTag + " · 保底 " + v86HM(maxCore)
              : "全部结束" + extraTag + " · 可以收工");
      }
      const passed = coreTotal > 0 && coreDone >= coreTotal;
      card.classList.toggle("is-pass", passed);
      if (badge) {
        badge.classList.toggle("is-pass", passed);
        if (coreTotal === 0) badge.textContent = "今日无保底";
        else if (passed) badge.textContent = "今日过关";
        else badge.textContent = "保底未完成 · 还差 " + (coreTotal - coreDone) + " 项";
      }
      if (hint) hint.textContent = coreTotal === 0
        ? "今天没有保底任务，按计划推进即可"
        : passed
          ? "保底已清，可以收工；加分随缘"
          : "先清保底，再决定加不加餐";
    }
    function v65GroupHeader(kind, done, total, hours, skipped, subjectLabel) {
      if (!total && !skipped) return "";
      const isCore = kind === "core";
      const pct = total ? Math.max(0, Math.min(100, Math.round(done / total * 100))) : 0;
      const allDone = total > 0 && done >= total;
      const accent = isCore ? "#00BFFF" : "#F59E0B";
      const hoursText = hours ? "约 " + (Math.round(hours * 10) / 10) + "h" : "轻量";
      const skippedText = skipped ? " · 已移走 " + skipped + " 项" : "";
      const ringBg = "conic-gradient(" + accent + " " + pct + "%, rgba(255,255,255,.58) " + pct + "%)";
      return '<section class="v83-tier v85-tier ' + (isCore ? "v83-tier-core v85-tier-core" : "v83-tier-extra v85-tier-extra") + (allDone ? " is-done" : "") + '" aria-label="' + (isCore ? "今日保底任务" : "加分项任务") + '">'
        + '<i class="v85-tier-rail" aria-hidden="true"></i>'
        + '<div class="v83-tier-head v85-tier-head">'
        + '<div class="v83-tier-icon v85-tier-icon">' + (isCore ? "🎯" : "✨") + '</div>'
        + '<div class="v83-tier-copy">'
        + '<div class="v83-tier-kicker v85-tier-kicker"><b>' + (isCore ? "MUST" : "BONUS") + '</b><span>' + (isCore ? "保底优先 · 先做主线" : "弹性加分 · 有余力再做") + '</span></div>'
        + '<div class="v83-tier-title v85-tier-title">' + (isCore ? ("今日保底 · " + (subjectLabel || "主线任务")) : ("加分项 · " + (subjectLabel || "有余力再做"))) + '</div>'
        + '<div class="v83-tier-desc v85-tier-desc">' + (allDone ? (isCore ? "保底已达成，今天算过关" : "加分项已清空，今天很稳") : (isCore ? "决定今天是否过关 · 做完就能收工" : "只加分不添压 · 做不完可随时移走")) + '</div>'
        + '</div>'
        + '<div class="v83-tier-ring v85-tier-ring" style="background:' + ringBg + '"><div><strong>' + done + '</strong><em>/' + total + '</em></div></div>'
        + '</div>'
        + '<div class="v83-tier-foot v85-tier-foot"><div class="v83-tier-track v85-tier-track"><i style="width:' + pct + '%"></i></div>'
        + '<span class="v83-tier-meta v85-tier-meta">' + hoursText + ' · ' + pct + '%' + skippedText + '</span></div>'
        + '<span class="v85-tier-corner" aria-hidden="true"></span>'
        + '</section>';
    }
    function v65RenderWeeklyRest() {
      const tag = document.getElementById("v65WeeklyRestTag");
      if (!tag) return;
      const d = appState.selectedDate;
      const rd = v65WeekRestDate(d);
      const isToday = rd === d;
      tag.textContent = isToday ? "🛋 今天是本周休整日" : "🛋 本周休整：周日 " + rd.slice(5).replace("-", "/");
      tag.style.background = isToday ? "#FEF3C7" : "#FFFFFF";
      tag.style.color = isToday ? "#78350F" : "#0369A1";
    }
    function v65SkippedRestoreHtml(date) {
      const n = v65SkippedList(date).length;
      if (!n) return "";
      return '<button type="button" data-action="restore-skipped" class="w-full py-2 rounded-xl border border-dashed text-[11px] font-semibold" style="border-color:#CBD5E1;color:#64748B;background:#F8FAFC">已移走 ' + n + ' 项任务 · 点此恢复</button>';
    }
    function v65ApplyLowPri() {
      V65_LOW_ANCHORS.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const card = el.closest(".v17-card") || el.closest(".rounded-2xl") || el;
        if (card && !card.classList.contains("v65-lowpri")) card.classList.add("v65-lowpri");
      });
    }
    function v65ViewMode() {
      try { return localStorage.getItem("kaoyan28_view_v65") === "full" ? "full" : "focus"; } catch (e) { return "focus"; }
    }
    function v65RenderViewMode() {
      const mode = v65ViewMode();
      if (document.body && document.body.classList) document.body.classList.toggle("v65-focus", mode === "focus");
      const f = document.getElementById("btnV65Focus");
      const u = document.getElementById("btnV65Full");
      if (f) {
        f.style.setProperty("background", mode === "focus" ? "#0891B2" : "#FFFFFF", "important");
        f.style.setProperty("color", mode === "focus" ? "#FFFFFF" : "#0E7490", "important");
        f.style.setProperty("border-color", mode === "focus" ? "#0891B2" : "#A5F3FC", "important");
      }
      if (u) {
        u.style.setProperty("background", mode === "full" ? "#0891B2" : "#FFFFFF", "important");
        u.style.setProperty("color", mode === "full" ? "#FFFFFF" : "#0E7490", "important");
        u.style.setProperty("border-color", mode === "full" ? "#0891B2" : "#A5F3FC", "important");
      }
      v65ApplyLowPri();
      const st = document.getElementById("v119ViewModeStatus");
      if (st) {
        if (mode === "full") {
          st.innerHTML = '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">✅ 当前：完整视图（今日打卡页已展开全部辅助卡片）</span>' +
            '<button type="button" data-v119-go-today="1" class="px-2.5 py-0.5 rounded-full border border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100">前往今日打卡主页查看 →</button>';
        } else {
          st.innerHTML = '<span class="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800">🎯 当前：专注视图（今日打卡页已收起低频辅助卡片）</span>' +
            '<button type="button" data-v119-go-today="1" class="px-2.5 py-0.5 rounded-full border border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100">前往今日打卡主页查看 →</button>';
        }
      }
    }
    function v65SetView(mode) {
      const target = mode === "full" ? "full" : "focus";
      try { localStorage.setItem("kaoyan28_view_v65", target); } catch (e) {}
      v65RenderViewMode();
      // Sync auxiliary <details> panels on Today view so switching Focus/Full has immediate visible impact
      try {
        const todaySec = document.getElementById("view-today");
        if (todaySec) {
          todaySec.querySelectorAll("details").forEach(dt => {
            if (dt.id === "v100EndDayReviewFold") return; // keep bottom end-of-day archive collapsed
            dt.open = (target === "full");
          });
        }
      } catch (e) {}
      showToast(target === "full" ? "已切到完整视图（今日页已展开全部辅助卡片）" : "已切到专注视图（今日页已收起辅助卡片）");
    }
    window.v65SetView = v65SetView;
    window.v65RenderViewMode = v65RenderViewMode;
    function v65RenderRest() {
      const btn = document.getElementById("btnV65Rest");
      const note = document.getElementById("v65RestNote");
      const d = appState.selectedDate;
      const on = v65IsRestDay(d);
      const autoSun = v65IsWeeklyRest(d) && typeof ((appState.restDays || {})[d]) !== "boolean";
      if (btn) {
        btn.textContent = on ? "✅ 保底已开启 · 点此取消" : "🔋 今日休整/保底";
        btn.style.background = on ? "#FEF3C7" : "#FFFFFF";
        btn.style.color = "#78350F";
      }
      if (note) {
        note.classList.toggle("hidden", !on);
        note.textContent = on ? (autoSun ? "今天是每周固定休整日（自动生效）：只做保底即算过关，不断连续打卡。" : "今日按战略休整保底计，不断连续打卡；任务仍可照常打卡。") : "";
      }
    }
    function v65ToggleRest() {
      const d = appState.selectedDate;
      if (!appState.restDays) appState.restDays = {};
      appState.restDays[d] = !v65IsRestDay(d);
      saveState();
      renderTodayView();
      v65RenderRest();
      showToast(appState.restDays[d] ? "已设为休整保底日" : "已取消休整保底");
    }
    function v65SkipTask(tid) {
      const d = appState.selectedDate;
      if (!appState.skippedTasks) appState.skippedTasks = {};
      if (!appState.skippedTasks[d]) appState.skippedTasks[d] = [];
      if (appState.skippedTasks[d].indexOf(tid) === -1) appState.skippedTasks[d].push(tid);
      try { v66AddToPool(d, tid); } catch (e) {}
      saveState();
      renderTodayView();
      showToast("已移走该任务，可在列表底部恢复");
    }
    function v65RestoreSkipped() {
      const d = appState.selectedDate;
      // 1) First undo any structured v99 shiftLogs originating on this date
      if (Array.isArray(appState.shiftLogs)) {
        const dayLogs = appState.shiftLogs.filter(x => x && x.originDate === d);
        dayLogs.forEach(log => v99UndoShiftLog(log.id, true));
      }
      // 2) Legacy fallback: clean up old v67ShiftTask chain items starting from d
      const skippedToday = (appState.skippedTasks && Array.isArray(appState.skippedTasks[d])) ? appState.skippedTasks[d].slice() : [];
      if (appState.customTasks && skippedToday.length) {
        let frontier = new Set([d]);
        const allDates = Object.keys(appState.customTasks).sort();
        for (let pass = 0; pass < 8; pass++) {
          let added = false;
          allDates.forEach(nd => {
            const arr = appState.customTasks[nd];
            if (!Array.isArray(arr)) return;
            const kept = [];
            arr.forEach(ct => {
              if (ct && String(ct.id || "").startsWith("ctshift_") && ct.shiftFrom && frontier.has(ct.shiftFrom)) {
                frontier.add(nd);
                added = true;
                if (appState.skippedTasks && Array.isArray(appState.skippedTasks[nd])) {
                  appState.skippedTasks[nd] = appState.skippedTasks[nd].filter(tid => !skippedToday.includes(tid));
                  if (!appState.skippedTasks[nd].length) delete appState.skippedTasks[nd];
                }
              } else {
                kept.push(ct);
              }
            });
            appState.customTasks[nd] = kept;
          });
          if (!added) break;
        }
        if (Array.isArray(appState.makeupPool)) {
          appState.makeupPool = appState.makeupPool.filter(m => !(m && String(m.id || "").startsWith("mkshift_") && skippedToday.includes(m.tid) && frontier.has(m.date)));
        }
      }
      if (appState.skippedTasks) delete appState.skippedTasks[d];
      try { v66DropPoolDay(d); } catch (e) {}
      saveState();
      renderTodayView();
      showToast("已恢复本日全部任务及关联顺延");
    }
    // ==================== V71 套卷计时舱 / 844 交卷自检 / 计划实际偏差 ====================
    const V71_SPLIT_LABELS = {
      math: [["选填", 60], ["大题", 90], ["检查", 30]],
      signal: [["公式与基础", 60], ["大题", 90], ["检查", 30]],
      politics: [["选择", 50], ["材料", 100], ["检查", 30]],
      english: [["阅读", 80], ["写译", 70], ["检查", 30]]
    };
    const V71_CHECK_ITEMS = [
      "每个响应先写文字前缀：\"系统响应为……\" / \"输出为……\"",
      "符号下标前后一致：x(t)、y(t)、h(t)、X(jω) 不混用",
      "阶跃、冲激写全 u(t)、δ(t)，不丢系数和延时",
      "门函数写清宽度与位置，画图先定左右边界",
      "变换式与收敛域同时写；双边信号分左右两条",
      "部分分式系数算完回代验算，别只写形式",
      "积分上下限、变量替换、微分符号不丢",
      "初值/终值定理先确认存在条件再套",
      "画图有坐标轴、单位、关键点标注",
      "最终结果量纲、单位、问法对应（求什么答什么）"
    ];
    const V71_SUB_LABELS = { "考研数学": "数学", "西大844信号与系统": "信号", "考研政治": "政治", "考研英语": "英语", "复盘/休息": "复盘" };
    function v71ExamKey() {
      const d = ((document.getElementById("examRecordDate") || {}).value || getRealTodayIso());
      const sub = ((document.getElementById("examRecordSubject") || {}).value || "math");
      return d + "|" + sub;
    }
    function v71SubName(sub) { return { math: "数学", signal: "844 信号", politics: "政治", english: "英语" }[sub] || sub; }
    function v71RenderExamTimer() {
      const box = document.getElementById("v71ExamTimerCard");
      if (!box) return;
      const info = v70ExamCtx(false);
      const rec = info.rec || {};
      const splits = Array.isArray(rec.timerSplits) ? rec.timerSplits : [];
      const labels = V71_SPLIT_LABELS[info.sub] || V71_SPLIT_LABELS.math;
      const splitGuide = labels.map((x, i) => '<span class="px-2 py-1 rounded-lg text-[10px] font-semibold" style="background:#E0F2FE;color:#0369A1">' + (i + 1) + ". " + x[0] + " " + x[1] + "m</span>").join("");
      const splitRows = splits.length ? splits.map((x, i) => '<div class="flex items-center justify-between text-[10px] py-0.5 border-b border-sky-100 last:border-0"><span class="text-slate-600">' + (i + 1) + ". " + escapeHtml(x.label || "分段") + '</span><span class="tabular-nums text-slate-500">累计 ' + x.mins + 'm · 剩 ' + x.remain + 'm</span></div>').join("") : '<div class="text-[10px] text-slate-400">还没有分段记录</div>';
      const used = rec.usedMin ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#FEF3C7;color:#B45309">已存用时 ' + rec.usedMin + ' 分钟</span>' : '<span class="text-[10px] text-slate-400">未存用时</span>';
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold" style="color:#0369A1">⏱ 套卷计时舱</h2>'
        + '<p class="text-[11px] text-slate-500 mt-0.5">与今日 3 小时计时器共用同一时钟；这里只记分段检查点，不另起一套计时</p></div>'
        + '<div class="flex items-center gap-1.5"><span id="v71TimerStatus" class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#E0F2FE;color:#0369A1">待开始</span>' + used + '</div></div>'
        + '<div class="text-[11px] font-semibold text-slate-700">当前套卷：' + info.d + ' · ' + v71SubName(info.sub) + '</div>'
        + '<div class="rounded-xl text-white p-3 text-center space-y-1.5" style="background:linear-gradient(135deg,#2B1A08 0%,#451A03 55%,#78350F 100%);border:1px solid rgba(251,191,36,0.28)"><div id="v71ExamClock" class="text-3xl font-bold tracking-wider tabular-nums">' + formatClock(appState.timer.remainingSec) + '</div>'
        + '<div class="h-1.5 w-full bg-white/15 rounded-full overflow-hidden"><div id="v71ExamProg" class="h-full transition-all duration-300" style="width:' + Math.max(0, Math.min(100, appState.timer.remainingSec / appState.timer.totalSec * 100)) + '%;background:linear-gradient(90deg,#F59E0B,#FCD34D)"></div></div></div>'
        + '<div class="flex flex-wrap gap-1.5">' + splitGuide + '</div>'
        + '<div class="flex flex-wrap gap-2"><button type="button" onclick="if(window.__v173OpenTimerFullscreen)window.__v173OpenTimerFullscreen({mode:\'exam\'})" class="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900">⛶ 全屏计时</button><button type="button" data-v71-timer="toggle" id="v71TimerToggle" class="flex-1 min-w-[120px] py-2 rounded-xl text-[11px] font-bold text-white" style="background:#0891B2">开始计时</button>'
        + '<button type="button" data-v71-timer="split" class="flex-1 min-w-[90px] py-2 rounded-xl text-[11px] font-semibold" style="background:#E0F2FE;color:#0E7490">记一个分段</button>'
        + '<button type="button" data-v71-timer="save" class="py-2 px-3 rounded-xl text-[11px] font-semibold" style="background:#FEF3C7;color:#B45309">保存用时</button></div>'
        + '<div class="rounded-xl bg-white/80 border border-sky-100 p-2.5"><div class="text-[10px] font-bold mb-1" style="color:#0369A1">分段记录</div>' + splitRows + '</div>';
      v71UpdateExamTimerUI();
    }
    function v71UpdateExamTimerUI() {
      const card = document.getElementById("v71ExamTimerCard");
      if (!card) return;
      const t = appState.timer;
      const clock = document.getElementById("v71ExamClock");
      if (clock) clock.textContent = formatClock(t.remainingSec);
      const prog = document.getElementById("v71ExamProg");
      if (prog) prog.style.width = Math.max(0, Math.min(100, t.remainingSec / t.totalSec * 100)) + "%";
      const status = document.getElementById("v71TimerStatus");
      const btn = document.getElementById("v71TimerToggle");
      let label = "待开始", btnLabel = "开始计时";
      if (t.running) { label = "计时中"; btnLabel = "暂停计时"; }
      else if (t.remainingSec === 0) { label = "时间到"; btnLabel = "重新开始"; }
      else if (t.remainingSec < t.totalSec) { label = "已暂停"; btnLabel = "继续计时"; }
      if (status) status.textContent = label;
      if (btn) btn.textContent = btnLabel;
    }
    function v71ToggleTimer() {
      const t = appState.timer;
      if (!t.running) { t.v71ExamKey = v71ExamKey(); t.v71FromExam = true; }
      const btn = document.getElementById("btnTimerToggle");
      if (btn) btn.click(); else { showToast("计时器未就绪"); return; }
      v71RenderExamTimer();
    }
    function v71SplitTimer() {
      const t = appState.timer;
      if (t.remainingSec >= t.totalSec) { showToast("先开始计时，再记分段"); return; }
      const info = v70ExamCtx(true);
      if (!Array.isArray(info.rec.timerSplits)) info.rec.timerSplits = [];
      info.rec.timerSplits.push({ label: (V71_SPLIT_LABELS[info.sub] && V71_SPLIT_LABELS[info.sub][info.rec.timerSplits.length]) ? V71_SPLIT_LABELS[info.sub][info.rec.timerSplits.length][0] : "加段" + (info.rec.timerSplits.length + 1), mins: Math.max(1, Math.round((t.totalSec - t.remainingSec) / 60)), remain: Math.round(t.remainingSec / 60), at: new Date().toTimeString().slice(0, 5) });
      t.v71ExamKey = info.d + "|" + info.sub;
      saveState();
      v71RenderExamTimer();
      showToast("已记下当前分段");
    }
    function v71SaveTimer() {
      const t = appState.timer;
      const used = Math.round((t.totalSec - t.remainingSec) / 60);
      if (used <= 0) { showToast("还没有计时，存不了用时"); return; }
      const info = v70ExamCtx(true);
      info.rec.usedMin = used;
      t.v71ExamKey = info.d + "|" + info.sub;
      saveState();
      v71RenderExamTimer();
      showToast("已把 " + used + " 分钟存进这套卷");
    }
    function v71OnTimerFinish(t) {
      if (!t || !t.v71ExamKey) return;
      const parts = t.v71ExamKey.split("|");
      const d = parts[0], sub = parts[1];
      if (!d || !sub || !appState.exams) return;
      if (!appState.exams[d]) appState.exams[d] = {};
      let rec = appState.exams[d][sub];
      if (!rec) rec = appState.exams[d][sub] = { score: null, corrected: false, note: "", qItems: [] };
      rec.usedMin = Math.round(t.totalSec / 60);
      saveState();
      if (appState.activeTab === "exam") { try { v71RenderExamTimer(); } catch (e) {} }
      showToast("套卷用时已自动记入");
    }
    function v71RenderExamCheck() {
      const box = document.getElementById("v71ExamCheckCard");
      if (!box) return;
      const info = v70ExamCtx(false);
      if (info.sub !== "signal") {
        box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold" style="color:#B45309">🧷 844 交卷前自检</h2>'
          + '<p class="text-[11px] text-slate-500 mt-0.5">当前套卷是' + v71SubName(info.sub) + '，切到“844 信号”后显示 10 条自检</p></div>'
          + '<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#FEF3C7;color:#B45309">844 专用</span></div>';
        return;
      }
      const rec = info.rec || {};
      const checks = rec.checks && typeof rec.checks === "object" ? rec.checks : {};
      const done = V71_CHECK_ITEMS.filter((x, i) => checks["c" + i]).length;
      const items = V71_CHECK_ITEMS.map((x, i) => '<label class="flex items-start gap-2 py-1 border-b border-amber-100 last:border-0 cursor-pointer"><input type="checkbox" data-v71-check="' + i + '" ' + (checks["c" + i] ? "checked" : "") + ' class="mt-0.5 rounded shrink-0" /><span class="text-[11px] ' + (checks["c" + i] ? "line-through text-slate-400" : "text-slate-700") + '">' + (i + 1) + '. ' + x + '</span></label>').join("");
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold" style="color:#B45309">🧷 844 交卷前自检</h2>'
        + '<p class="text-[11px] text-amber-700/80 mt-0.5">会做但丢分，多半在这 10 条；当前套卷：' + info.d + ' · ' + v71SubName(info.sub) + '</p></div>'
        + '<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#FEF3C7;color:#B45309">' + done + '/10</span></div>'
        + '<div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">' + items + '</div>'
        + '<div class="text-[10px] text-slate-400">按套卷单独保存，换日期/科目会自动切换。信号专用，其他科目也可当通用书写自查。</div>';
    }
    function v71ToggleCheck(idx, val) {
      const info = v70ExamCtx(true);
      if (!info.rec.checks) info.rec.checks = {};
      if (val) info.rec.checks["c" + idx] = true; else delete info.rec.checks["c" + idx];
      saveState();
      v71RenderExamCheck();
    }
    function v71PlanActualData() {
      const dates = v70WeekDates(getRealTodayIso());
      const rows = {};
      const ensure = k => { const label = V71_SUB_LABELS[k] || k || "其他"; if (!rows[label]) rows[label] = { key: label, plan: 0, actual: 0, done: 0, total: 0 }; return rows[label]; };
      dates.forEach(d => {
        const rec = SCHEDULE_MAP[d]; if (!rec) return;
        const skipped = (appState.skippedTasks && appState.skippedTasks[d]) || [];
        (rec.tasks || []).forEach(t => {
          if (skipped.indexOf(t.id) !== -1) return;
          const row = ensure(t.subject);
          const ck = (appState.checkins[d] || {})[t.id];
          row.plan += v70Hours(t.duration);
          row.actual += parseHoursValue(ck && ck.actualHours);
          row.total += 1;
          if (ck && ck.done) row.done += 1;
        });
        (((appState.customTasks || {})[d]) || []).forEach(t => {
          if (!t) return;
          const row = ensure(t.subject || "临时事务");
          const ck = (appState.checkins[d] || {})[t.id];
          row.plan += v70Hours(t.duration);
          if (ck) row.actual += parseHoursValue(ck.actualHours);
          else if (String(t.id).indexOf("ct_focus_") === 0) row.actual += v70Hours(t.duration);
          row.total += 1;
          if (t.done || (ck && ck.done)) row.done += 1;
        });
      });
      return { dates: dates, rows: Object.values(rows) };
    }
    function v71RenderPlanActual() {
      const box = document.getElementById("v71PlanActualCard");
      if (!box) return;
      const data = v71PlanActualData();
      const total = { plan: 0, actual: 0, done: 0, total: 0 };
      data.rows.forEach(r => { total.plan += r.plan; total.actual += r.actual; total.done += r.done; total.total += r.total; });
      const rows = data.rows.map(r => {
        const delta = r.actual - r.plan;
        const diffText = Math.abs(delta) < 0.05 ? "持平" : (delta > 0 ? "超 " + delta.toFixed(1) : "欠 " + Math.abs(delta).toFixed(1));
        const diffColor = delta < -0.05 ? "#B45309" : (delta > 0.05 ? "#0369A1" : "#64748B");
        const pct = r.total ? Math.round(r.done / r.total * 100) : 0;
        return '<div class="grid grid-cols-12 gap-1 items-center py-1.5 border-b border-slate-100 last:border-0 text-[11px]"><span class="col-span-4 font-semibold text-slate-700">' + r.key + '</span><span class="col-span-2 text-right tabular-nums text-slate-500">' + r.plan.toFixed(1) + 'h</span><span class="col-span-2 text-right tabular-nums text-slate-700">' + r.actual.toFixed(1) + 'h</span><span class="col-span-2 text-right tabular-nums font-semibold" style="color:' + diffColor + '">' + diffText + '</span><span class="col-span-2 text-right tabular-nums text-slate-500">' + pct + '%</span></div>';
      }).join("") || '<div class="text-[11px] text-slate-400 py-2">本周还没有任务</div>';
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold" style="color:#0369A1">📊 计划 vs 实际 · 本周</h2>'
        + '<p class="text-[11px] text-slate-500 mt-0.5">计划取日程时长，实际取计时器入账；手动勾选不算实际时长</p></div>'
        + '<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#E0F2FE;color:#0369A1">' + data.dates[0].slice(5) + ' → ' + data.dates[6].slice(5) + '</span></div>'
        + '<div class="rounded-xl bg-white/80 border border-slate-200 p-2.5"><div class="grid grid-cols-12 gap-1 text-[10px] font-bold text-slate-400 pb-1"><span class="col-span-4">科目</span><span class="col-span-2 text-right">计划</span><span class="col-span-2 text-right">实际</span><span class="col-span-2 text-right">差额</span><span class="col-span-2 text-right">完成</span></div>'
        + rows + '</div>'
        + '<div class="flex flex-wrap items-center justify-between gap-2 text-[11px]"><span class="text-slate-500">本周合计：计划 <b class="tabular-nums text-slate-700">' + total.plan.toFixed(1) + 'h</b> · 实际 <b class="tabular-nums" style="color:#0369A1">' + total.actual.toFixed(1) + 'h</b></span>'
        + '<span class="text-[10px] text-slate-400">完成 ' + total.done + '/' + total.total + ' 项</span></div>';
    }

    function bindV65Events() {
      const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
      on("btnV65Focus", "click", () => v65SetView("focus"));
      on("btnV65Full", "click", () => v65SetView("full"));
      on("btnV65Rest", "click", v65ToggleRest);
      on("btnV67Unload", "click", v67UnloadDay);
      on("btnV68DriveData", "click", () => v68BackupDataDrive(false));
      on("v67AutoDone", "change", e => { try { localStorage.setItem("kaoyan28_autdone_v67", e.target.checked ? "1" : "0"); showToast(e.target.checked ? "计时结束将自动勾完成" : "已关闭自动勾完成"); } catch (err) {} });
      document.addEventListener("input", ev => {
        if (ev.target && ev.target.id === "v70FormulaSearch") {
          v70CUi.formulaQuery = String(ev.target.value || "");
          v70FormulaApply();
        }
      });
      document.addEventListener("change", ev => {
        const ck = ev.target.closest("[data-v71-check]");
        if (ck) { v71ToggleCheck(Number(ck.dataset.v71Check), ck.checked); return; }
        if (ev.target && ev.target.id === "v70MockLen") { v70MockSet(Number(ev.target.value)); return; }
      });
      document.addEventListener("click", ev => {
        const j70 = ev.target.closest("[data-v70-jump]");
        if (j70) {
          ev.preventDefault();
          const target = document.getElementById(j70.dataset.v70Jump);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
          document.querySelectorAll(".v70-c-nav button").forEach(b => b.classList.toggle("is-on", b === j70));
          return;
        }
        const tm = ev.target.closest("[data-v71-timer]");
        if (tm) {
          ev.preventDefault();
          const act = tm.dataset.v71Timer;
          if (act === "toggle") v71ToggleTimer();
          else if (act === "split") v71SplitTimer();
          else if (act === "save") v71SaveTimer();
          return;
        }
        const rest = ev.target.closest("[data-v66-rest]");
        if (rest) { ev.preventDefault(); v65ToggleRest(); return; }
        const del = ev.target.closest("[data-v66-delpool]");
        if (del) { ev.preventDefault(); v66DelPool(del.dataset.v66Delpool); return; }
        const asg = ev.target.closest("[data-v66-pool]");
        if (asg) { ev.preventDefault(); v66AssignPool(asg.dataset.v66Pool, asg.dataset.v66Target || ""); return; }
        const drv = ev.target.closest("[data-v68-drive]");
        if (drv) { ev.preventDefault(); v68BackupDataDrive(false); return; }
        const ob = ev.target.closest("[data-v68-onboard]");
        if (ob) { ev.preventDefault(); try { localStorage.setItem("kaoyan28_onboard_v68", "done"); } catch (e) {} v68RenderOnboard(); return; }
        const go = ev.target.closest("[data-v68-go]");
        if (go) { ev.preventDefault(); switchTab(go.dataset.v68Go); return; }
        const go69 = ev.target.closest("[data-v69-go]");
        if (go69) { ev.preventDefault(); if (go69.dataset.v69Go === "v95vocab") { if (typeof window.openV95Vocab === "function") window.openV95Vocab(); else { const b = document.getElementById("v95NavBtn"); if (b) b.click(); } return; } switchTab(go69.dataset.v69Go); return; }
        const lk70 = ev.target.closest("[data-v70-lock]");
        if (lk70) { ev.preventDefault(); v70ToggleLock(lk70.dataset.v70Lock); return; }
        const fmark = ev.target.closest("[data-v70-fmark]");
        if (fmark) {
          ev.preventDefault(); ev.stopPropagation();
          const idx = fmark.dataset.v70Fmark;
          const st = v70CircuitState();
          if (st.formulaMarks[idx] === "weak") delete st.formulaMarks[idx]; else st.formulaMarks[idx] = "weak";
          v68LSSet("kaoyan28_retest_v68", st);
          const d = document.querySelector('#v70FormulaList details[data-v70-formula="' + idx + '"]');
          if (d) d.dataset.mark = st.formulaMarks[idx] === "weak" ? "weak" : "";
          const marked = st.formulaMarks[idx] === "weak";
          fmark.classList.toggle("is-on", marked);
          fmark.textContent = marked ? "★ 不熟" : "☆";
          fmark.title = marked ? "取消不熟标记" : "标记为不熟";
          v70FormulaApply();
          return;
        }
        const freveal = ev.target.closest("[data-v70-freveal]");
        if (freveal) {
          ev.preventDefault();
          const d = freveal.closest("details");
          if (d) d.classList.add("is-revealed");
          freveal.textContent = "已显示";
          freveal.disabled = true;
          return;
        }
        const fmask = ev.target.closest("[data-v70-fmask]");
        if (fmask) {
          ev.preventDefault();
          v70CUi.formulaMasked = !v70CUi.formulaMasked;
          fmask.classList.toggle("is-on", v70CUi.formulaMasked);
          v70FormulaApply();
          return;
        }
        const fweak = ev.target.closest("[data-v70-fweak]");
        if (fweak) {
          ev.preventDefault();
          v70CUi.formulaOnlyWeak = !v70CUi.formulaOnlyWeak;
          fweak.classList.toggle("is-on", v70CUi.formulaOnlyWeak);
          v70FormulaApply();
          return;
        }
        const frand = ev.target.closest("[data-v70-frand]");
        if (frand) {
          ev.preventDefault();
          const pool = Array.from(document.querySelectorAll("#v70FormulaList details")).filter(d => d.style.display !== "none");
          if (!pool.length) { showToast("当前没有可抽的公式卡"); return; }
          const d = pool[Math.floor(Math.random() * pool.length)];
          d.open = true;
          d.scrollIntoView({ behavior: "smooth", block: "center" });
          showToast("抽到：" + (d.querySelector("summary span") ? d.querySelector("summary span").textContent : "这张公式卡"));
          return;
        }
        const mfilter = ev.target.closest("[data-v70-mfilter]");
        if (mfilter) {
          ev.preventDefault(); ev.stopPropagation();
          v70CUi.mistFilter = mfilter.dataset.v70Mfilter;
          v70RerenderRetestKeepScroll();
          return;
        }
        const mock = ev.target.closest("[data-v70-mock]");
        if (mock) {
          ev.preventDefault();
          if (mock.dataset.v70Mock === "toggle") v70MockToggle();
          else if (mock.dataset.v70Mock === "reset") v70MockReset();
          return;
        }
        const act70 = ev.target.closest("[data-v70-act]");
        if (act70) {
          ev.preventDefault();
          const a = act70.dataset.v70Act, id = act70.dataset.v70Id || "";
          if (a === "rebalance") v70RebalanceWeek();
          else if (a === "add-q") v70AddQ();
          else if (a === "del-q") v70DelQ(id);
          else if (a === "snap") { v53TakeSnap(false); v70RenderDataCard(); v53RenderSnaps(); showToast("已保存本地快照"); }
          else if (a === "rollback") v53RestoreSnap(Number(id));
          else if (a === "retquiz-add") v70AddRetQuiz();
          else if (a === "retquiz-del") v70DelRetQuiz(id);
          else if (a === "retmist-add") v70AddRetMistake();
          else if (a === "retmist-del") v70DelRetMistake(id);
          else if (a === "retmist-status") v70SetMistStatus(id, act70.dataset.v70Status || "redo");
          return;
        }
        const ck68 = ev.target.closest("[data-v68-cet]");
        if (ck68) { v68SaveCet(ck68.dataset.v68Cet, ck68.checked); return; }
        const rt = ev.target.closest("[data-v68-retest]");
        if (rt) { v68ToggleRetestChapter(rt.dataset.v68Retest, rt.checked); return; }
        const rtx = ev.target.closest("[data-v68-retest-exam]");
        if (rtx) { ev.preventDefault(); v68SaveRetestExam(); return; }
        const rtd = ev.target.closest("[data-v68-retest-del]");
        if (rtd) { ev.preventDefault(); v68DelRetestExam(rtd.dataset.v68RetestDel); return; }
        const mat = ev.target.closest("[data-v67-mat]");
        if (mat) { try { if (!appState.signupChecks) appState.signupChecks = {}; appState.signupChecks[mat.dataset.v67Mat] = mat.checked; saveState(); v67RenderSignup(); } catch (e) {} return; }
      });
    }



    // ==================== V77 单卷复盘：分数 / 失分结构 / 章节 / 错题 / 公式 ====================
    let lastPaperModel = null;
    const V77_SUB_NAMES = { math: "数学", signal: "844 信号", politics: "政治", english: "英语" };
    const V77_SUB_SUBJECT = { math: "考研数学", signal: "西大844信号", politics: "考研政治", english: "英语" };
    const V77_REASON_LABELS = { "概念": "概念不清", "计算": "计算失误", "审题": "审题偏差", "时间": "时间不够", "规范": "书写规范", "其他": "其他" };
    const V77_REASON_COLORS = { "概念": "#0891B2", "计算": "#D97706", "审题": "#0284C7", "时间": "#B45309", "规范": "#0E7490", "其他": "#64748B" };

    function v77ExamMeta(d, sub) {
      const task = (SCHEDULE_MAP[d] && (SCHEDULE_MAP[d].tasks || []).find(t => t.id === sub)) || null;
      const fallback = sub === "politics" ? "考研政治套卷" : (V77_SUB_NAMES[sub] || sub) + "模拟卷";
      return {
        d: d,
        sub: sub,
        short: V77_SUB_NAMES[sub] || sub,
        subject: V77_SUB_SUBJECT[sub] || V77_SUB_NAMES[sub] || sub,
        title: (task && task.title) || fallback,
        phase: (SCHEDULE_MAP[d] && SCHEDULE_MAP[d].phase) || ""
      };
    }

    function v77FormulaHints(sub, chapters) {
      const sbj = V77_SUB_SUBJECT[sub] || "";
      if (!sbj || typeof FORMULA_KB === "undefined") return [];
      const terms = new Set();
      const chapterMap = sub === "math" ? V70_MATH_CH : (sub === "signal" ? V70_SIGNAL_CH : []);
      (chapters || []).forEach(ch => {
        String(ch || "").replace(/第\d+章/g, "").split(/[、，,／/\s]+/).forEach(t => {
          if (t && t.length >= 2) terms.add(t);
        });
        const row = chapterMap.find(x => x[0] === ch);
        if (row) (row[1] || []).forEach(t => terms.add(t));
      });
      if (!terms.size) return [];
      const pool = FORMULA_KB.filter(f => f.subject === sbj);
      const ranked = pool.map(f => {
        const hay = [f.title, f.category, (f.items || []).join(" "), f.tip || ""].join(" ").replace(/<[^>]+>/g, "");
        let score = 0;
        terms.forEach(t => { if (hay.indexOf(t) !== -1) score += t.length >= 4 ? 3 : 2; });
        if (String(f.category || "").indexOf("公式") !== -1) score += 1;
        return { f: f, score: score };
      }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
      const out = [];
      for (const x of ranked) {
        if (out.some(o => o.id === x.f.id)) continue;
        out.push(x.f);
        if (out.length >= 4) break;
      }
      return out;
    }

    function v77PaperModel() {
      const d = ((document.getElementById("examRecordDate") || {}).value || getRealTodayIso());
      const sub = ((document.getElementById("examRecordSubject") || {}).value || "math");
      const meta = v77ExamMeta(d, sub);
      const rec = (appState.exams[d] && appState.exams[d][sub]) || {};
      const maxScore = getExamMaxScore(sub, d);
      const qItems = Array.isArray(rec.qItems) ? rec.qItems.filter(q => q && Number.isFinite(Number(q.max)) && Number.isFinite(Number(q.got))) : [];
      const score = (rec.score !== null && rec.score !== undefined && rec.score !== "") ? Number(rec.score) : null;
      const rate = score === null ? null : Math.max(0, Math.min(100, score / maxScore * 100));
      const passLine = maxScore * 0.85;
      const delta = score === null ? null : score - passLine;
      const lostTotal = qItems.reduce((a, q) => a + Math.max(0, Number(q.max) - Number(q.got)), 0);
      const qMax = qItems.reduce((a, q) => a + Math.max(0, Number(q.max)), 0);
      const qGot = qItems.reduce((a, q) => a + Math.max(0, Number(q.got)), 0);
      const byWhy = {};
      const byCh = {};
      qItems.forEach(q => {
        const lost = Math.max(0, Number(q.max) - Number(q.got));
        const why = q.why || "其他";
        byWhy[why] = (byWhy[why] || 0) + lost;
        const ch = q.ch || "未归类";
        byCh[ch] = (byCh[ch] || 0) + lost;
      });
      const reasons = Object.keys(byWhy).map(k => ({ key: k, label: V77_REASON_LABELS[k] || k, loss: byWhy[k] })).sort((a, b) => b.loss - a.loss);
      const chapters = Object.keys(byCh).map(k => ({ ch: k, loss: byCh[k] })).sort((a, b) => b.loss - a.loss);
      const wrong = (appState.mistakes || []).filter(m => {
        if (m.paperDate === d && m.paperSub === sub) return true;
        return !m.paperDate && m.date === d && m.subject === meta.subject;
      });
      const formulas = v77FormulaHints(sub, chapters.map(x => x.ch));
      const tips = [];
      if (qItems.length === 0) tips.push("还没有逐题失分记录：先对着卷子录 3–5 道最痛的题，复盘才有定位。");
      if (score === null) tips.push("先补录卷面得分，才能判断是否过 85% 参考线。");
      if (!rec.corrected) tips.push("订正还没标“已完成”：先按西大规范复写/回炉，再开下一套。");
      if (reasons.length) {
        const r = reasons[0];
        if (r.key === "概念") tips.push("最大失分是概念：回看「" + (chapters[0] ? chapters[0].ch : "对应章节") + "」公式卡，先复述定义和条件，再做 2 道同型。");
        else if (r.key === "计算") tips.push("最大失分是计算：挑 2 道失分题闭卷重算，重点核对符号、下标、积分上下限。");
        else if (r.key === "审题") tips.push("最大失分是审题：下套先圈问法/已知/单位，停 10 秒再动笔。");
        else if (r.key === "时间") tips.push("最大失分是时间：按选填止损线训练，超时就跳过并标记，别在一题上拖垮全卷。");
        else if (r.key === "规范") tips.push("最大失分是规范：用 844 交卷自检 10 条逐项打勾，文字前缀和下标先写全。");
      }
      if (chapters.length > 1) tips.push("第二优先补「" + chapters[1].ch + "」（-" + Number(chapters[1].loss.toFixed(1)) + " 分），只做 1 组专项即可。");
      if (score !== null && score >= passLine) tips.push("已过 85% 参考线：这周守计算和规范，不必盲目加卷量。");
      const m = {
        d: d, sub: sub, meta: meta, rec: rec, maxScore: maxScore, score: score, rate: rate,
        passLine: passLine, delta: delta, qItems: qItems, qMax: qMax, qGot: qGot,
        lostTotal: lostTotal, reasons: reasons, chapters: chapters, wrong: wrong,
        formulas: formulas, tips: [...new Set(tips)].slice(0, 4)
      };
      lastPaperModel = m;
      return m;
    }

    function v77PaperMd(m) {
      const lines = [
        "# 单卷复盘 · " + m.d + " " + m.meta.short,
        "> " + m.meta.title,
        "",
        "- 卷面得分：" + (m.score === null ? "未录分" : m.score + " / " + m.maxScore + "（" + m.rate.toFixed(1) + "%）"),
        "- 参考线：" + m.passLine.toFixed(1) + " 分" + (m.delta === null ? "" : "（" + (m.delta >= 0 ? "高于 " : "低于 ") + Math.abs(m.delta).toFixed(1) + " 分）"),
        "- 逐题记录：" + m.qItems.length + " 题，已录逐题失分 " + Number(m.lostTotal.toFixed(1)) + " 分",
        "",
        "## 失分结构",
        ...(m.reasons.length ? m.reasons.map(r => "- " + r.label + "：-" + Number(r.loss.toFixed(1)) + " 分") : ["- 暂无逐题失分"]),
        "",
        "## 章节失分",
        ...(m.chapters.length ? m.chapters.slice(0, 6).map(x => "- " + x.ch + "：-" + Number(x.loss.toFixed(1)) + " 分") : ["- 暂无章节记录"]),
        "",
        "## 已关联错题",
        ...(m.wrong.length ? m.wrong.slice(0, 6).map(x => "- " + x.title) : ["- 暂无关联错题"]),
        "",
        "## 该回看的公式",
        ...(m.formulas.length ? m.formulas.map(f => "- " + f.category + " · " + f.title) : ["- 暂无匹配公式卡"]),
        "",
        "## 下一步",
        ...m.tips.map(t => "- " + t)
      ];
      return lines.join("\n");
    }

    function v77RenderPaperReview() {
      const box = document.getElementById("v77PaperReviewCard");
      if (!box) return;
      const m = v77PaperModel();
      const scoreCls = m.score === null ? "color:#64748B" : (m.delta >= 0 ? "color:#0369A1" : "color:#B45309");
      const scoreText = m.score === null ? "未录分" : (m.score + " / " + m.maxScore);
      const rateText = m.rate === null ? "--" : m.rate.toFixed(1) + "%";
      const deltaText = m.delta === null ? "待录分" : (m.delta >= 0 ? "高于参考线 " + m.delta.toFixed(1) : "距参考线 " + Math.abs(m.delta).toFixed(1));
      const reasonBars = m.reasons.length ? m.reasons.map(r => {
        const pct = m.reasons[0].loss > 0 ? Math.round(r.loss / m.reasons[0].loss * 100) : 0;
        return '<div class="flex items-center gap-2 text-[11px]"><span class="w-16 shrink-0 text-slate-600">' + escapeHtml(r.label) + '</span><div class="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div class="h-full rounded-full" style="width:' + Math.max(4, pct) + '%;background:' + (V77_REASON_COLORS[r.key] || "#64748B") + '"></div></div><span class="w-12 text-right tabular-nums font-semibold" style="color:#B45309">-' + Number(r.loss.toFixed(1)) + '</span></div>';
      }).join("") : '<div class="text-[11px] text-slate-400">先录逐题失分，这里自动生成结构。</div>';
      const chapterRows = m.chapters.length ? m.chapters.slice(0, 5).map((x, i) => '<div class="flex items-center justify-between gap-2 py-1 border-b border-cyan-100 last:border-0 text-[11px]"><span class="min-w-0 truncate"><b class="text-slate-400 tabular-nums mr-1">' + (i + 1) + '</b>' + escapeHtml(x.ch) + '</span><span class="shrink-0 font-bold tabular-nums" style="color:#B45309">-' + Number(x.loss.toFixed(1)) + '</span></div>').join("") : '<div class="text-[11px] text-slate-400">暂无章节失分。</div>';
      const wrongRows = m.wrong.length ? m.wrong.slice(0, 5).map(x => '<button type="button" data-v62-goto="review" class="w-full text-left py-1 border-b border-cyan-100 last:border-0"><div class="text-[11px] font-semibold text-[#0369A1] truncate">' + escapeHtml(x.title) + '</div><div class="text-[10px] text-slate-400">' + escapeHtml(x.knowledge || "未标知识点") + (x.questionNo ? " · 第" + escapeHtml(String(x.questionNo)) + "题" : "") + '</div></button>').join("") : '<div class="text-[11px] text-slate-400">还没有关联错题；点下方失分表每条右侧「入库」即可自动挂到本卷。</div>';
      const formulaChips = m.formulas.length ? m.formulas.map(f => '<button type="button" data-v62-goto="paperlib" class="px-2 py-1 rounded-lg border border-cyan-200 bg-white text-[10px] font-semibold text-[#0369A1] hover:bg-cyan-50" title="' + escapeHtml(f.title) + '">' + escapeHtml(f.category) + ' · ' + escapeHtml(f.title.length > 12 ? f.title.slice(0, 12) + "…" : f.title) + '</button>').join("") : '<span class="text-[11px] text-slate-400">未匹配到公式卡</span>';
      const tipHtml = m.tips.map(t => '<div class="flex items-start gap-1.5 text-[11px] text-slate-700"><span class="text-[#0891B2] font-bold shrink-0">›</span><span>' + escapeHtml(t) + '</span></div>').join("");
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold flex items-center gap-2" style="color:#0369A1"><span>🧾 单卷复盘</span><span class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#E0F7FF;color:#0369A1">' + escapeHtml(m.d) + ' · ' + escapeHtml(m.meta.short) + '</span></h2>'
        + '<p class="text-[11px] text-slate-500 mt-0.5">' + escapeHtml(m.meta.title) + (m.meta.phase ? " · " + escapeHtml(m.meta.phase) : "") + '</p></div>'
        + '<div class="flex items-center gap-1.5"><button type="button" data-v77-paper-copy class="px-2.5 py-1 rounded-lg border border-cyan-200 bg-white text-[11px] font-semibold text-[#0369A1]">复制复盘</button><button type="button" data-v77-paper-png class="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white" style="background:#0891B2">导出 PNG</button></div></div>'
        + '<div class="grid grid-cols-2 sm:grid-cols-4 gap-2">'
        + '<div class="rounded-xl border border-cyan-200 bg-white/80 p-2.5"><div class="text-[10px] text-slate-500">卷面得分</div><div class="text-lg font-bold tabular-nums" style="' + scoreCls + '">' + scoreText + '</div><div class="text-[10px] text-slate-400">' + deltaText + '</div></div>'
        + '<div class="rounded-xl border border-cyan-200 bg-white/80 p-2.5"><div class="text-[10px] text-slate-500">得分率</div><div class="text-lg font-bold tabular-nums" style="' + scoreCls + '">' + rateText + '</div><div class="text-[10px] text-slate-400">参考线 85%</div></div>'
        + '<div class="rounded-xl border border-cyan-200 bg-white/80 p-2.5"><div class="text-[10px] text-slate-500">已录逐题失分</div><div class="text-lg font-bold tabular-nums" style="color:#B45309">' + Number(m.lostTotal.toFixed(1)) + '</div><div class="text-[10px] text-slate-400">' + m.qItems.length + ' 题 · 已得 ' + Number(m.qGot.toFixed(1)) + ' / ' + Number(m.qMax.toFixed(1)) + '</div></div>'
        + '<div class="rounded-xl border border-cyan-200 bg-white/80 p-2.5"><div class="text-[10px] text-slate-500">订正 / 用时</div><div class="text-sm font-bold" style="color:' + (m.rec.corrected ? "#0369A1" : "#B45309") + '">' + (m.rec.corrected ? "已订正" : "未完成") + '</div><div class="text-[10px] text-slate-400 tabular-nums">' + (m.rec.usedMin ? m.rec.usedMin + " 分钟" : "未记用时") + '</div></div>'
        + '</div>'
        + '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">'
        + '<div class="rounded-xl border border-slate-200 bg-white/80 p-2.5 space-y-1.5"><div class="text-[11px] font-bold text-slate-700">失分结构</div>' + reasonBars + '</div>'
        + '<div class="rounded-xl border border-slate-200 bg-white/80 p-2.5"><div class="text-[11px] font-bold text-slate-700 mb-1">章节失分 Top</div>' + chapterRows + '</div>'
        + '</div>'
        + '<div class="rounded-xl border border-slate-200 bg-white/80 p-2.5"><div class="flex items-center justify-between gap-2"><div class="text-[11px] font-bold text-slate-700">已关联错题 <span class="font-normal text-slate-400">' + m.wrong.length + ' 条</span></div><button type="button" data-v62-goto="review" class="text-[10px] font-semibold text-[#0369A1]">去错题本 →</button></div><div class="mt-1">' + wrongRows + '</div></div>'
        + '<div class="rounded-xl border border-cyan-200 bg-cyan-50/50 p-2.5"><div class="text-[11px] font-bold text-[#0369A1] mb-1.5">该回看的公式卡</div><div class="flex flex-wrap gap-1.5">' + formulaChips + '</div></div>'
        + '<div class="rounded-xl border border-amber-200 bg-amber-50/50 p-2.5 space-y-1"><div class="text-[11px] font-bold text-amber-900">下一步</div>' + tipHtml + '</div>';
      try { if (typeof window.__v152EnhancePaperReviewCard === "function") window.__v152EnhancePaperReviewCard(); } catch (e) {}
      if (window.__v152RefreshIcons) window.__v152RefreshIcons();
    }

    function v77AddQToMistake(qid) {
      const { d, sub, rec } = v70ExamCtx(true);
      const q = (rec.qItems || []).find(x => x.id === qid);
      if (!q) return;
      if ((appState.mistakes || []).some(m => m.srcQId === qid)) { showToast("这道题已在错题本"); return; }
      const meta = v77ExamMeta(d, sub);
      const loss = Math.max(0, Number(q.max) - Number(q.got));
      appState.mistakes.unshift({
        id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        date: d,
        subject: meta.subject,
        tag: "×",
        title: meta.short + " 第" + String(q.no || "?") + "题" + (q.ch ? " · " + q.ch : ""),
        knowledge: String(q.ch || "").trim(),
        note: "本卷失分 " + Number(loss.toFixed(1)) + " 分（满分 " + q.max + "，得 " + q.got + "）；错因：" + (q.why || "其他") + "。",
        paperDate: d,
        paperSub: sub,
        paperTitle: meta.title,
        questionNo: String(q.no || ""),
        srcQId: qid
      });
      try { srEnsure(appState.mistakes[0]); } catch (e) {}
      saveState();
      try { renderMistakeBank(); } catch (e) {}
      v70RenderExamDetail();
      v77RenderPaperReview();
      showToast("已把第 " + (q.no || "?") + " 题挂进错题本");
    }

    function v77PaperPlain() {
      const m = lastPaperModel || v77PaperModel();
      return v77PaperMd(m);
    }

    function v77CanvasWrap(g, text, maxWidth) {
      const out = [];
      let line = "";
      String(text || "").split("\n").forEach((para) => {
        if (!para) { out.push(""); return; }
        for (const ch of para) {
          const test = line + ch;
          if (g.measureText(test).width > maxWidth && line) { out.push(line); line = ch; }
          else line = test;
        }
        out.push(line); line = "";
      });
      if (line) out.push(line);
      return out;
    }

    function v77Truncate(g, text, maxWidth) {
      let s = String(text || "");
      if (g.measureText(s).width <= maxWidth) return s;
      while (s.length > 1 && g.measureText(s + "…").width > maxWidth) s = s.slice(0, -1);
      return s + "…";
    }

    function v77DrawWrapped(g, text, x, y, maxWidth, lineH, font, color, maxLines) {      g.font = font;
      g.fillStyle = color;
      const lines = v77CanvasWrap(g, text, maxWidth);
      const use = lines.slice(0, maxLines || lines.length);
      use.forEach((ln, i) => g.fillText(ln, x, y + i * lineH));
      return y + use.length * lineH;
    }

    function v77DownloadCanvas(canvas, filename) {
      const a = document.createElement("a");
      a.download = filename;
      a.href = canvas.toDataURL("image/png");
      a.click();
    }

    function v77ExportPaperPng() {
      const m = lastPaperModel || v77PaperModel();
      const c = document.createElement("canvas");
      c.width = 1080; c.height = 1440;
      const g = c.getContext("2d");
      g.fillStyle = "#F6F8FB"; g.fillRect(0, 0, 1080, 1440);
      g.fillStyle = "#00BFFF"; g.fillRect(0, 0, 1080, 150);
      g.fillStyle = "#083344"; g.font = "bold 38px system-ui, sans-serif"; g.fillText("单卷复盘 · " + m.meta.short, 64, 66);
      g.font = "24px system-ui, sans-serif"; g.fillText(m.d + " · " + m.meta.title.slice(0, 30), 64, 108);
      g.fillStyle = "#FFFFFF"; g.fillRect(64, 190, 952, 190);
      g.fillStyle = "#0369A1"; g.font = "bold 82px system-ui, sans-serif"; g.fillText(m.score === null ? "未录分" : String(m.score), 96, 300);
      g.fillStyle = "#64748B"; g.font = "24px system-ui, sans-serif"; g.fillText("/ " + m.maxScore + " 分 · 得分率 " + (m.rate === null ? "--" : m.rate.toFixed(1) + "%"), 340, 286);
      g.fillText("已录逐题失分 " + Number(m.lostTotal.toFixed(1)) + " 分 · 参考线 " + m.passLine.toFixed(1), 340, 326);
      const cards = [
        ["已录失分", Number(m.lostTotal.toFixed(1)), "#B45309"],
        ["已关联错题", String(m.wrong.length), "#0369A1"],
        ["订正状态", m.rec.corrected ? "已完成" : "未完成", m.rec.corrected ? "#0369A1" : "#B45309"],
        ["套卷用时", m.rec.usedMin ? m.rec.usedMin + " 分钟" : "未记", "#0369A1"]
      ];
      cards.forEach((it, i) => {
        const x = 64 + i * 238;
        g.fillStyle = "#FFFFFF"; g.fillRect(x, 410, 220, 112);
        g.fillStyle = "#64748B"; g.font = "22px system-ui, sans-serif"; g.fillText(it[0], x + 18, 445);
        g.fillStyle = it[2]; g.font = "bold 34px system-ui, sans-serif"; g.fillText(it[1], x + 18, 492);
      });
      let y = 585;
      g.fillStyle = "#0F3A4D"; g.font = "bold 28px system-ui, sans-serif"; g.fillText("失分结构", 64, y); y += 38;
      if (m.reasons.length) {
        m.reasons.forEach(r => {
          g.fillStyle = V77_REASON_COLORS[r.key] || "#64748B"; g.fillRect(64, y - 16, Math.max(12, Math.round(r.loss / Math.max(1, m.reasons[0].loss) * 620)), 16);
          g.fillStyle = "#334155"; g.font = "22px system-ui, sans-serif"; g.fillText(r.label, 700, y - 2);
          g.fillStyle = "#B45309"; g.font = "bold 22px system-ui, sans-serif"; g.fillText("-" + Number(r.loss.toFixed(1)), 900, y - 2);
          y += 36;
        });
      } else {
        g.fillStyle = "#94A3B8"; g.font = "22px system-ui, sans-serif"; g.fillText("暂无逐题失分记录", 64, y); y += 38;
      }
      y += 8;
      g.fillStyle = "#0F3A4D"; g.font = "bold 28px system-ui, sans-serif"; g.fillText("章节失分 Top", 64, y); y += 38;
      (m.chapters.length ? m.chapters.slice(0, 4) : [{ ch: "暂无章节记录", loss: null }]).forEach((x, i) => {
        g.fillStyle = "#334155"; g.font = "22px system-ui, sans-serif"; g.fillText((i + 1) + ". " + String(x.ch).slice(0, 26), 64, y);
        if (x.loss !== null) { g.fillStyle = "#B45309"; g.font = "bold 22px system-ui, sans-serif"; g.fillText("-" + Number(x.loss.toFixed(1)), 920, y); }
        y += 36;
      });
      y += 8;
      g.fillStyle = "#0F3A4D"; g.font = "bold 28px system-ui, sans-serif"; g.fillText("下一步建议", 64, y); y += 40;
      m.tips.slice(0, 4).forEach(t => { y = v77DrawWrapped(g, "• " + t, 64, y, 940, 32, "22px system-ui, sans-serif", "#334155", 2); y += 8; });
      g.fillStyle = "#94A3B8"; g.font = "18px system-ui, sans-serif"; g.fillText("28考研打卡 · 单卷复盘 · v77", 64, 1400);
      v77DownloadCanvas(c, "单卷复盘_" + m.d + "_" + m.meta.short + ".png");
      showToast("已导出单卷复盘 PNG");
    }

    function v70RenderDataCard() {
      const box = document.getElementById("v70DataCard");
      if (!box) return;
      const snaps = v53Snaps();
      const last = snaps.length ? snaps[snaps.length - 1].at.slice(0, 16).replace("T", " ") : "还没有快照";
      const rows = snaps.slice().reverse().slice(0, 4).map(s => {
        const idx = snaps.indexOf(s);
        return '<div class="flex items-center justify-between gap-2 text-[10px] py-0.5"><span class="tabular-nums">' + s.at.slice(0, 16).replace("T", " ") + (s.auto ? " · 自动" : " · 手动") + '</span>'
          + '<button type="button" data-v70-act="rollback" data-v70-id="' + idx + '" class="px-2 py-0.5 rounded-md font-semibold" style="background:#E0F2FE;color:#0369A1">回滚</button></div>';
      }).join("");
      box.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2"><div><h2 class="text-sm font-bold text-slate-700">🛟 数据安全 · 本地快照</h2>'
        + '<p class="text-[11px] text-slate-500 mt-0.5">每 7 天自动快照一次，保留最近 6 份；重排计划前也会自动留一份</p></div>'
        + '<button type="button" data-v70-act="snap" class="px-3 py-1.5 rounded-xl text-[11px] font-bold" style="background:#0369A1;color:#F0F9FF">立即快照</button></div>'
        + '<div class="text-[11px] text-slate-600">最近快照：<b class="tabular-nums">' + last + '</b> · 共 ' + snaps.length + ' 份</div>'
        + '<div class="rounded-xl bg-white/80 border border-slate-200 p-2.5">' + (rows || '<div class="text-[10px] text-slate-400">还没有快照，点「立即快照」留一份</div>') + '</div>';
    }


    // ==================== EXAM ANSWER SHEET & INDEXEDDB FILES ====================
    const IDB_NAME = "kaoyan28_exam_files_db";
    const IDB_STORE = "files";
    let activeSheetCtx = { date: "", subject: "math", tab: "grid", draft: null };

    function openFilesDB() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) { reject(new Error("当前浏览器不支持本地文件库")); return; }
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = ev => {
          const db = ev.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            const store = db.createObjectStore(IDB_STORE, { keyPath: "id" });
            store.createIndex("examKey", "examKey", { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error("IndexedDB 打开失败"));
      });
    }

    async function getExamFiles(examKey) {
      try {
        const db = await openFilesDB();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(IDB_STORE, "readonly");
          const idx = tx.objectStore(IDB_STORE).index("examKey");
          const req = idx.getAll(examKey);
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => reject(req.error);
        });
      } catch (e) {
        return [];
      }
    }

    async function getAllIndexedDBFiles() {
      try {
        const db = await openFilesDB();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(IDB_STORE, "readonly");
          const req = tx.objectStore(IDB_STORE).getAll();
          req.onsuccess = () => resolve(req.result || []);
          req.onerror = () => reject(req.error);
        });
      } catch (e) {
        return [];
      }
    }

    async function putManyIndexedDBFiles(records) {
      if (!Array.isArray(records) || !records.length) return 0;
      const db = await openFilesDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        const store = tx.objectStore(IDB_STORE);
        records.forEach(rec => {
          if (rec && rec.id) store.put(rec);
        });
        tx.oncomplete = () => resolve(records.length);
        tx.onerror = () => reject(tx.error || new Error("IndexedDB 批量写入失败"));
        tx.onabort = () => reject(tx.error || new Error("IndexedDB 事务中止（可能空间不足）"));
      });
    }

    async function putExamFile(record) {
      try {
        const db = await openFilesDB();
        return await new Promise((resolve, reject) => {
          const tx = db.transaction(IDB_STORE, "readwrite");
          tx.objectStore(IDB_STORE).put(record);
          tx.oncomplete = () => { resolve(); v42RefreshAssetIndex(); };
          tx.onerror = () => reject(tx.error || new Error("文件写入失败"));
          tx.onabort = () => reject(tx.error || new Error("文件写入中止（可能磁盘空间不足）"));
        });
      } catch (err) {
        reportStorageError(err, "答题卡/PDF文件库");
        throw err;
      }
    }

    async function deleteExamFile(id) {
      const db = await openFilesDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => { resolve(); v42RefreshAssetIndex(); };
        tx.onerror = () => reject(tx.error);
      });
    }

    function compressImageToDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("读取图片失败"));
        reader.onload = ev => {
          const img = new Image();
          img.onerror = () => reject(new Error("解析图片失败"));
          img.onload = () => {
            const maxW = 1600;
            let w = img.width, h = img.height;
            if (w > maxW) {
              h = Math.round((h * maxW) / w);
              w = maxW;
            }
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL("image/jpeg", 0.8));
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    function readFileAsDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = ev => resolve(ev.target.result);
        reader.onerror = () => reject(new Error("读取文件失败"));
        reader.readAsDataURL(file);
      });
    }

    function getSheetBlueprint(sub, dateStr) {
      const _bpDate = dateStr || (typeof activeSheetCtx !== "undefined" && activeSheetCtx && activeSheetCtx.date) || (document.getElementById("examRecordDate") && document.getElementById("examRecordDate").value) || "";
      const _bpMeta = (_bpDate && window.__V152_VAULT_META__) ? window.__V152_VAULT_META__[_bpDate + "__" + sub] : null;
      if (sub === "math" && _bpMeta && _bpMeta.examYear) {
        const ey = Number(_bpMeta.examYear);
        if (ey <= 2002) {
          return {
            maxScore: 100,
            sections: [
              { key: "fill", title: "一、填空题（1–5题，每题3分，共15分）", type: "toggle", count: 5, startNo: 1, pts: 3 },
              { key: "choice", title: "二、选择题（6–10题，每题3分，共15分）", type: "toggle", count: 5, startNo: 6, pts: 3 },
              { key: "essay", title: "三、计算与证明解答题（按原卷分块录分，共70分）", type: "score", items: [
                { no: "计算题组", max: 25 }, { no: "综合大题①", max: 15 }, { no: "综合大题②", max: 15 }, { no: "证明/线代大题", max: 15 }
              ]}
            ]
          };
        }
        if (ey <= 2006) {
          return {
            maxScore: 150,
            sections: [
              { key: "fill", title: "一、填空题（1–6题，每题4分，共24分）", type: "toggle", count: 6, startNo: 1, pts: 4 },
              { key: "choice", title: "二、选择题（7–14题，每题4分，共32分）", type: "toggle", count: 8, startNo: 7, pts: 4 },
              { key: "essay", title: "三、解答题（15–23题，共94分）", type: "score", items: [
                { no: "15", max: 10 }, { no: "16", max: 10 }, { no: "17", max: 10 },
                { no: "18", max: 11 }, { no: "19", max: 11 }, { no: "20", max: 11 },
                { no: "21", max: 11 }, { no: "22", max: 10 }, { no: "23", max: 10 }
              ]}
            ]
          };
        }
        if (ey === 2007) {
          return {
            maxScore: 150,
            sections: [
              { key: "choice", title: "一、选择题（1–10题，每题4分，共40分）", type: "toggle", count: 10, startNo: 1, pts: 4 },
              { key: "fill", title: "二、填空题（11–16题，每题4分，共24分）", type: "toggle", count: 6, startNo: 11, pts: 4 },
              { key: "essay", title: "三、解答题（17–24题，共86分）", type: "score", items: [
                { no: "17", max: 10 }, { no: "18", max: 11 }, { no: "19", max: 10 }, { no: "20", max: 11 },
                { no: "21", max: 11 }, { no: "22", max: 11 }, { no: "23", max: 11 }, { no: "24", max: 11 }
              ]}
            ]
          };
        }
        if (ey <= 2020) {
          return {
            maxScore: 150,
            sections: [
              { key: "choice", title: "一、选择题（1–8题，每题4分，共32分）", type: "toggle", count: 8, startNo: 1, pts: 4 },
              { key: "fill", title: "二、填空题（9–14题，每题4分，共24分）", type: "toggle", count: 6, startNo: 9, pts: 4 },
              { key: "essay", title: "三、解答题（15–23题，共94分）", type: "score", items: [
                { no: "15", max: 10 }, { no: "16", max: 10 }, { no: "17", max: 10 },
                { no: "18", max: 10 }, { no: "19", max: 10 }, { no: "20", max: 11 },
                { no: "21", max: 11 }, { no: "22", max: 11 }, { no: "23", max: 11 }
              ]}
            ]
          };
        }
      }
      if (_bpMeta && _bpMeta.paperType === "chapter") {
        if (sub === "math") {
          return {
            maxScore: 100,
            sections: [
              { key: "choice", title: "一、选择题（1–6题，每题5分，共30分）", type: "toggle", count: 6, startNo: 1, pts: 5 },
              { key: "fill", title: "二、填空题（7–10题，每题5分，共20分）", type: "toggle", count: 4, startNo: 7, pts: 5 },
              { key: "essay", title: "三、本章核心母题解答（11–13题，16/17/17分，共50分）", type: "score", items: [
                { no: "11", max: 16 }, { no: "12", max: 17 }, { no: "13", max: 17 }
              ]}
            ]
          };
        }
        if (sub === "signal") {
          return {
            maxScore: 100,
            sections: [
              { key: "obj", title: "一、单选与填空（1–8题，每题5分，共40分）", type: "toggle", count: 8, startNo: 1, pts: 5 },
              { key: "big", title: "二、本章核心解答大题（9–11题，每题20分，共60分）", type: "score", items: [
                { no: "9", max: 20 }, { no: "10", max: 20 }, { no: "11", max: 20 }
              ]}
            ]
          };
        }
      }
      if (sub === "english") {
        return {
          maxScore: 100,
          sections: [
            { key: "cloze", title: "一、完形填空（20题，每题0.5分，共10分）", type: "score", items: [{ no: "完形", max: 10 }] },
            { key: "reading", title: "二、阅读理解 Part A（4篇×5题，每题2分，共40分）", type: "score", items: [
              { no: "Text1", max: 10 }, { no: "Text2", max: 10 }, { no: "Text3", max: 10 }, { no: "Text4", max: 10 }
            ]},
            { key: "partb", title: "三、新题型 Part B（5题，每题2分，共10分）", type: "score", items: [{ no: "新题型", max: 10 }] },
            { key: "trans", title: "四、英译汉（共15分）", type: "score", items: [{ no: "翻译", max: 15 }] },
            { key: "writing", title: "五、写作（小作文10分 + 大作文15分，共25分）", type: "score", items: [
              { no: "小作文", max: 10 }, { no: "大作文", max: 15 }
            ]}
          ]
        };
      }
      if (sub === "politics") {
        return {
          maxScore: 100,
          sections: [
            { key: "single", title: "一、单项选择题（1–16题，每题1分，共16分）", type: "toggle", count: 16, startNo: 1, pts: 1 },
            { key: "multi", title: "二、多项选择题（17–33题，每题2分，共34分）", type: "toggle", count: 17, startNo: 17, pts: 2 },
            { key: "essay", title: "三、材料分析题（34–38题，每题10分，共50分）", type: "score", items: [
              { no: 34, max: 10 }, { no: 35, max: 10 }, { no: 36, max: 10 }, { no: 37, max: 10 }, { no: 38, max: 10 }
            ]}
          ]
        };
      }
      if (sub === "signal") {
        return {
          maxScore: 150,
          sections: [
            { key: "obj", title: "一、选择 / 填空客观题（1–10题，每题5分，共50分）", type: "toggle", count: 10, startNo: 1, pts: 5 },
            { key: "big", title: "二、西大844综合解答大题（共100分，按步骤给分）", type: "score", items: [
              { no: 11, max: 15 }, { no: 12, max: 15 }, { no: 13, max: 20 }, { no: 14, max: 20 }, { no: 15, max: 15 }, { no: 16, max: 15 }
            ]}
          ]
        };
      }
      // Default: Math 2 (150 pts)
      return {
        maxScore: 150,
        sections: [
          { key: "choice", title: "一、选择题（1–10题，每题5分，共50分）", type: "toggle", count: 10, startNo: 1, pts: 5 },
          { key: "fill", title: "二、填空题（11–16题，每题5分，共30分）", type: "toggle", count: 6, startNo: 11, pts: 5 },
          { key: "solve", title: "三、解答题（17题10分，18–22题各12分，共70分）", type: "score", items: [
            { no: 17, max: 10 }, { no: 18, max: 12 }, { no: 19, max: 12 }, { no: 20, max: 12 }, { no: 21, max: 12 }, { no: 22, max: 12 }
          ]}
        ]
      };
    }

    function computeSheetTotal(sub, draft) {
      const bp = getSheetBlueprint(sub);
      let total = 0;
      bp.sections.forEach(sec => {
        if (sec.type === "toggle") {
          for (let i = 0; i < sec.count; i++) {
            const k = `${sec.key}_${sec.startNo + i}`;
            if (draft[k] === true) total += sec.pts;
          }
        } else {
          sec.items.forEach(it => {
            const k = `${sec.key}_${it.no}`;
            const v = Number(draft[k]);
            if (!isNaN(v) && v > 0) total += Math.min(it.max, v);
          });
        }
      });
      return Math.round(total * 10) / 10;
    }

    const AI_CFG_KEY = "kaoyan28_ai_api_cfg_v37";
    let v37LastReport = "";
    function aiGetCfg() { try { return JSON.parse(localStorage.getItem(AI_CFG_KEY)) || {}; } catch (e) { return {}; } }
    const AI_PROVIDERS = {
      ark:    { endpoint: "https://ark.cn-beijing.volces.com/api/v3/chat/completions", model: "", modelPh: "接入点ID ep-xxxx 或 doubao-seed视觉模型名", hint: "方舟控制台先建「视觉」接入点" },
      qwen:   { endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", model: "qwen-vl-max", modelPh: "qwen-vl-max / qwen2.5-vl-72b-instruct", hint: "DashScope 兼容模式，Key 以 sk- 开头" },
      openai: { endpoint: "https://api.openai.com/v1/chat/completions", model: "gpt-4o", modelPh: "gpt-4o / gpt-4.1", hint: "需能直连 api.openai.com" },
      gemini: { endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", model: "gemini-3.8-flash", modelPh: "gemini-3.8-flash（可点「拉取模型列表」选）", hint: "AI Studio 的 Key，手机需开梯子" },
      custom: { endpoint: "", model: "", modelPh: "模型/接入点ID（需视觉）", hint: "自行填写，须 OpenAI 兼容且支持图片" }
    };
    function v39ApplyProvider(id, force) {
      const p = AI_PROVIDERS[id] || AI_PROVIDERS.ark;
      const provSel = document.getElementById("aiApiProvider");
      const epEl = document.getElementById("aiApiEndpoint");
      const mdEl = document.getElementById("aiApiModel");
      const hintEl = document.getElementById("aiProviderHint");
      if (!epEl || !mdEl) return;
      if (provSel && provSel.value !== id) provSel.value = id;
      if (id !== "custom" && (force || !epEl.value.trim())) epEl.value = p.endpoint;
      if (force && p.model) mdEl.value = p.model;
      mdEl.placeholder = p.modelPh;
      if (hintEl) hintEl.textContent = p.hint;
    }
    function v40BaseUrl(ep) {
      let s = (ep || "").trim().replace(/\/+$/, "");
      if (s.slice(-17) === "/chat/completions") s = s.slice(0, -17);
      return s;
    }
    function v45SuggestModel(txt) {
      const t = txt || "";
      const m1 = /use models\/([A-Za-z0-9._-]+)/i.exec(t);
      if (m1) return m1[1];
      const all = t.match(/models\/([A-Za-z0-9._-]+)/g) || [];
      if (!all.length) return "";
      return all[all.length - 1].replace("models/", "");
    }
    async function v40Models() {
      const st = document.getElementById("aiTestStatus");
      const ep = document.getElementById("aiApiEndpoint").value.trim();
      const key = document.getElementById("aiApiKey").value.trim();
      if (!ep || !key) { st.textContent = "先填接口地址和 API Key"; return; }
      st.textContent = "拉取模型列表中…";
      try {
        const res = await fetch(v40BaseUrl(ep) + "/models", { headers: { "Authorization": "Bearer " + key } });
        const txt = await res.text();
        if (!res.ok) throw new Error("HTTP " + res.status + " · " + txt.slice(0, 140));
        let ids = [];
        try {
          const j = JSON.parse(txt);
          ids = ((j.data || j.models) || []).map(m => (m.id || m.name || "")).filter(Boolean).map(x => String(x).replace(/^models\//, ""));
        } catch (e) {}
        if (!ids.length) throw new Error("返回里找不到模型列表");
        const dl = document.getElementById("aiModelOptions");
        dl.innerHTML = ids.map(x => '<option value="' + x + '"></option>').join("");
        V44_MODELS = ids;
        try { localStorage.setItem(V44_MODELS_KEY, JSON.stringify(ids)); } catch (e) {}
        v44RenderChips();
        st.textContent = "成功：共 " + ids.length + " 个模型，点下方蓝色标签选一个（推荐 flash）：" + ids.slice(0, 2).join(" / ");
      } catch (err) {
        st.textContent = "失败：" + (err.message || err) + "（Failed to fetch 多是没开梯子或接口不放行浏览器）";
      }
    }
    async function v40Test(v45Retry) {
      const st = document.getElementById("aiTestStatus");
      const ep = document.getElementById("aiApiEndpoint").value.trim();
      const model = document.getElementById("aiApiModel").value.trim();
      const key = document.getElementById("aiApiKey").value.trim();
      if (!ep || !model || !key) { st.textContent = "地址 / 模型 / Key 三项都要填"; return; }
      st.textContent = "测试中…";
      const t0 = Date.now();
      try {
        const res = await fetch(ep, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + key },
          body: JSON.stringify({ model: model, messages: [{ role: "user", content: "连通测试，只回复 OK" }], max_tokens: 10 })
        });
        const txt = await res.text();
        if (!res.ok) {
          const sg = v45SuggestModel(txt);
          if (res.status === 503 && !v45Retry) {
            st.textContent = "503 该模型繁忙，5 秒后自动重试…（也可换 gemini-3-flash-preview）";
            await new Promise(r => setTimeout(r, 5000));
            return v40Test(true);
          }
          if (res.status === 404 && sg && !v45Retry) {
            document.getElementById("aiApiModel").value = sg;
            v44RenderChips();
            aiSetCfg({ provider: document.getElementById("aiApiProvider").value, endpoint: ep, model: sg, key: key });
            st.textContent = "该模型已下线，已自动换成 " + sg + "，重测中…";
            return v40Test(true);
          }
          throw new Error("HTTP " + res.status + " · " + txt.slice(0, 160));
        }
        const j = JSON.parse(txt);
        const out = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "(空)";
        st.textContent = "成功：" + model + " · " + ((Date.now() - t0) / 1000).toFixed(1) + "s · 回：" + String(out).slice(0, 24);
      } catch (err) {
        const msg45 = err.message || String(err);
        const tip45 = msg45.indexOf("503") > -1
          ? "（503 = Google 端该模型过载，换 gemini-3-flash-preview 或等 1-2 分钟）"
          : "（Failed to fetch = 梯子/网络或 CORS 拦截）";
        st.textContent = "失败：" + msg45 + tip45;
      }
    }

    // ==================== v42: 考试附件索引 + 状态徽标 + 分卷入口 ====================
    let V42_ASSET_IDX = {};
    let v42FilesFilter = "";
    const V42_CATS = ["试卷原题", "标准答案", "批改订正稿", "草稿纸", "我的手写答题卡", "AI标准答题卡"];
    async function v42RefreshAssetIndex() {
      try {
        const all = await getAllIndexedDBFiles();
        const idx = {};
        all.forEach(f => {
          if (!f || !f.examKey) return;
          if (!idx[f.examKey]) idx[f.examKey] = { total: 0, cats: {} };
          idx[f.examKey].total += 1;
          const c = f.category || "其他";
          idx[f.examKey].cats[c] = (idx[f.examKey].cats[c] || 0) + 1;
        });
        V42_ASSET_IDX = idx;
        try { if (typeof renderExamList === "function") renderExamList(); } catch (e) {}
        try { if (typeof renderSubjectsView === "function") renderSubjectsView(); } catch (e) {}
        try { if (typeof renderTodayView === "function" && appState.selectedDate) renderTodayView(); } catch (e) {}
      } catch (e) {}
    }
    function v42Assets(dateStr, sub) {
      const key = dateStr + "__" + sub;
      const idx = V42_ASSET_IDX[key] || { total: 0, cats: {} };
      const rec = (appState.exams[dateStr] || {})[sub] || null;
      const hasSheet = !!(rec && rec.sheet && Object.keys(rec.sheet).length > 0);
      return { idx: idx, rec: rec, hasSheet: hasSheet };
    }
    function v42PillsHtml(dateStr, sub) {
      const a = v42Assets(dateStr, sub);
      const pill = (txt, bg, fg) => '<span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold" style="background:' + bg + ';color:' + fg + '">' + txt + '</span>';
      let html = "";
      const rec = a.rec;
      const hasScore = rec && rec.score !== "" && rec.score !== null && rec.score !== undefined;
      if (hasScore && rec.corrected) html += pill("已批改 " + rec.score + "分", "#CFFAFE", "#0E7490");
      else if (hasScore) html += pill("已录分 " + rec.score + "分", "#FEF3C7", "#92400E");
      if (a.idx.total) html += pill("附件 " + a.idx.total, "#E0F2FE", "#0369A1");
      if (rec && rec.aiReport) html += pill("有AI批改报告", "#DBEAFE", "#1D4ED8");
      if (!html) html = '<span class="text-[10px] text-slate-400">未上传附件</span>';
      return html;
    }
    function v42BtnsHtml(dateStr, sub, compact) {
      const a = v42Assets(dateStr, sub);
      const c = a.idx.cats || {};
      const base = compact ? "px-2 py-0.5 rounded-md text-[10px]" : "px-2.5 py-1 rounded-lg text-[11px]";
      const d = 'data-v42-open="' + dateStr + '" data-v42-sub="' + sub + '"';
      return '<button type="button" ' + d + ' data-v42-tab="grid" class="' + base + ' font-semibold text-white" style="background:#0284C7">答题卡' + (a.idx.total ? " " + a.idx.total : "") + '</button>'
        + '<button type="button" ' + d + ' data-v42-tab="files" data-v42-cat="标准答案" class="' + base + ' font-semibold" style="background:#E0F2FE;color:#0369A1">答案附件' + (c["标准答案"] ? " " + c["标准答案"] : "") + '</button>'
        + '<button type="button" ' + d + ' data-v42-tab="grid" class="' + base + ' font-semibold" style="background:#FEF3C7;color:#92400E">AI批改' + (a.rec && a.rec.aiReport ? " · 有报告" : "") + '</button>';
    }
    let V44_MODELS = [];
    const V44_MODELS_KEY = "kaoyan28_ai_models_v44";
    function v44LoadModels() {
      try { const a = JSON.parse(localStorage.getItem(V44_MODELS_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
    }
    function v44RenderChips() {
      const box = document.getElementById("aiModelChips");
      if (!box) return;
      const cur = ((document.getElementById("aiApiModel") || {}).value || "").trim();
      const good = V44_MODELS.filter(id => !/embedding|tts|image|audio|veo|imagen|live/i.test(id)).slice(0, 14);
      if (!good.length) { box.innerHTML = ""; return; }
      let warn = "";
      if (cur && V44_MODELS.indexOf(cur) === -1) warn = '<span class="text-[10px] font-semibold mr-1" style="color:#B45309">当前模型不在该 Key 可用列表，点下面任意一个</span>';
      box.innerHTML = warn + good.map(id => {
        const on = id === cur;
        return '<button type="button" data-v44-model="' + id + '" class="px-2 py-0.5 rounded-md text-[10px] font-semibold border" style="'
          + (on ? "background:#0284C7;color:#fff;border-color:#0284C7" : "background:#fff;color:#0369A1;border-color:#7DD3FC") + '">' + id + '</button>';
      }).join("");
    }
    const V49_SUB_NAME = { math: "考研数学", signal: "西大844信号", english: "考研英语", politics: "考研政治" };
    function v49ParseReport(text) {
      const t = String(text || "");
      const grabAll = tag => {
        const re = new RegExp("【" + tag + "】([\\s\\S]*?)(?=【|$)", "g");
        const out = [];
        let m;
        while ((m = re.exec(t))) out.push(m[1]);
        return out;
      };
      const obj = {}, big = {}, notes = {}, wrong = [];
      grabAll("逐题").forEach(block => {
        block.split(/[\n；;]+/).forEach(line => {
          const m = /^\s*(\d{1,2})\s*[：:]\s*(对|错|√|×|正确|错误|\d+(?:\.\d+)?)/.exec(line);
          if (!m) return;
          const no = Number(m[1]), v = m[2];
          if (v === "对" || v === "√" || v === "正确") obj[no] = true;
          else if (v === "错" || v === "×" || v === "错误") obj[no] = false;
          else big[no] = Number(v);
        });
      });
      grabAll("扣分点").forEach(block => {
        block.split(/[\n；;]+/).forEach(line => {
          const m = /^\s*(\d{1,2})\s*[：:]\s*(.+)$/.exec(line);
          if (m) notes[Number(m[1])] = m[2].trim();
        });
      });
      grabAll("错题").forEach(block => {
        block.split(/\n+/).forEach(line => {
          const s = line.trim();
          if (!s || s === "无") return;
          const m = /^([\d,\s、]+)[：:.\s]+(.+)$/.exec(s);
          if (m && !wrong.some(w => w.nos === m[1].replace(/\s/g, ""))) wrong.push({ nos: m[1].replace(/\s/g, ""), text: m[2].trim() });
        });
      });
      return { obj, big, notes, wrong };
    }
    function v49ApplyScores(silent, srcText) {
      const sub = activeSheetCtx.subject;
      if (!sub) return 0;
      const src = srcText || v37LastReport;
      if (!src) return 0;
      const bp = getSheetBlueprint(sub);
      const draft = activeSheetCtx.draft || {};
      const p = v49ParseReport(src);
      const snap = activeSheetCtx.aiSnap || {};
      let n = 0;
      bp.sections.forEach(sec => {
        if (sec.type === "toggle") {
          for (let i = 0; i < sec.count; i++) {
            const no = sec.startNo + i;
            if (p.obj[no] !== undefined) { draft[sec.key + "_" + no] = p.obj[no]; snap[sec.key + "_" + no] = p.obj[no] ? sec.pts : 0; n++; }
          }
        } else {
          sec.items.forEach(it => {
            if (p.big[it.no] !== undefined) { draft[sec.key + "_" + it.no] = Math.min(it.max, p.big[it.no]); snap[sec.key + "_" + it.no] = p.big[it.no]; n++; }
            if (p.notes[it.no]) draft[sec.key + "_" + it.no + "_note"] = p.notes[it.no];
          });
        }
      });
      activeSheetCtx.aiSnap = snap;
      activeSheetCtx.draft = draft;
      renderSheetGrid();
      try { v51SaveDraftSoon(); } catch (e) {}
      const total = computeSheetTotal(sub, draft);
      try { v50RenderLoss(); } catch (e) {}
      if (!silent) showToast(n ? "已回填 " + n + " 题，逐题总分 " + total : "报告里没解析到逐题格式，请手动填分");
      return n;
    }
    function v49MistakesFromReport(srcText) {
      const d = activeSheetCtx.date, sub = activeSheetCtx.subject;
      const src = srcText || v37LastReport;
      if (!src) { showToast("先点「一键AI批改」拿到报告"); return; }
      const p = v49ParseReport(src);
      if (!p.wrong.length) { showToast("报告里没有【错题】段，无法入本"); return; }
      const subName = V49_SUB_NAME[sub] || "考研数学";
      let added = 0, merged = 0;
      p.wrong.forEach(w => {
        const qkey = "第" + w.nos + "题";
        const hit = appState.mistakes.find(m => m.subject === subName && String(m.title || "").indexOf(qkey) === 0);
        if (hit) {
          if ((hit.lastDate || hit.date) === d) return;
          hit.repeat = (Number(hit.repeat) || 1) + 1;
          hit.lastDate = d;
          hit.note = (hit.note ? hit.note + "\n" : "") + "【" + d + " 又错】" + w.text;
          hit.tag = "×";
          hit.srStage = 0;
          hit.srDue = srAddDays(d, 1);
          merged++;
          return;
        }
        const item = { id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), date: d, subject: subName, tag: "×", title: qkey + " · " + d, note: w.text, repeat: 1 };
        appState.mistakes.unshift(item);
        try { srEnsure(item); } catch (e) {}
        added++;
      });
      if (added || merged) { saveState(); renderMistakeBank(); showToast("新增 " + added + " 道" + (merged ? "，合并重复 " + merged + " 道并重置复习" : "") + "，遗忘曲线已排期"); }
      else showToast("这些错题已在错题本里了");
      const revKey50 = { math: "考研数学", signal: "西大844信号", english: "英语", politics: "考研政治" }[sub] || "考研数学";
      const block50 = p.wrong.map(w => "第" + w.nos + "题：" + w.text).join("\n");
      if (block50) {
        if (!appState.reviews[d]) appState.reviews[d] = {};
        const cur50 = appState.reviews[d][revKey50] || { knowledge: "", errors: "", methods: "", aiSummary: "" };
        if (String(cur50.errors || "").indexOf(block50) === -1) {
          cur50.errors = (cur50.errors ? cur50.errors + "\n" : "") + "【试卷批改·自动】\n" + block50;
          appState.reviews[d][revKey50] = cur50;
          saveState();
          if (appState.selectedDate === d && appState.activeReviewSubject === revKey50) {
            const er50 = document.getElementById("revErrors");
            if (er50) er50.value = cur50.errors;
          }
        }
      }
      const mtech50 = Object.keys(p.notes || {}).map(k => "第" + k + "题：" + p.notes[k]).filter(Boolean).join("\n");
      if (mtech50) {
        if (!appState.reviews[d]) appState.reviews[d] = {};
        const curM50 = appState.reviews[d][revKey50] || { knowledge: "", errors: "", methods: "", aiSummary: "" };
        if (String(curM50.methods || "").indexOf(mtech50) === -1) {
          curM50.methods = (curM50.methods ? curM50.methods + "\n" : "") + "【试卷批改·方法】\n" + mtech50;
          appState.reviews[d][revKey50] = curM50;
          saveState();
          if (appState.selectedDate === d && appState.activeReviewSubject === revKey50) {
            const mr50 = document.getElementById("revMethods");
            if (mr50) mr50.value = curM50.methods;
          }
        }
      }
    }
    function v50RenderLoss() {
      const box = document.getElementById("v50LossBox");
      if (!box) return;
      const sub = activeSheetCtx.subject;
      if (!sub) return;
      const bp = getSheetBlueprint(sub);
      const draft = activeSheetCtx.draft || {};
      const rows = [];
      let any = false;
      bp.sections.forEach(sec => {
        let max = 0, got = 0;
        if (sec.type === "toggle") {
          max = sec.count * sec.pts;
          for (let i = 0; i < sec.count; i++) {
            const v = draft[sec.key + "_" + (sec.startNo + i)];
            if (v !== undefined && v !== null) { any = true; if (v === true) got += sec.pts; }
          }
        } else {
          sec.items.forEach(it => {
            max += it.max;
            const v = draft[sec.key + "_" + it.no];
            if (v !== undefined && v !== null && v !== "") { any = true; got += Math.min(it.max, Number(v) || 0); }
          });
        }
        rows.push({ name: String(sec.title).split("（")[0], max, got });
      });
      if (!any) { box.classList.add("hidden"); box.innerHTML = ""; return; }
      const causes = { "概念": 0, "计算": 0, "审题": 0, "方法": 0, "规范": 0 };
      let extra = 0;
      const p = v49ParseReport(v37LastReport || "");
      const classify = t => {
        if (/概念|定义|定理|条件/.test(t)) return "概念";
        if (/算错|计算|化简|数值/.test(t)) return "计算";
        if (/审题|看错|漏看|题目要求/.test(t)) return "审题";
        if (/方法|思路|步骤|不会/.test(t)) return "方法";
        if (/规范|结论|格式|单位|前缀|符号|漏写/.test(t)) return "规范";
        return "";
      };
      Object.keys(p.notes).forEach(k => { const c = classify(p.notes[k] || ""); if (c) causes[c]++; else extra++; });
      p.wrong.forEach(w => { const c = classify(w.text || ""); if (c) causes[c]++; else extra++; });
      const bar = r => {
        const lost = Math.max(0, r.max - r.got);
        const pct = r.max ? Math.round((r.got / r.max) * 100) : 0;
        const col = lost === 0 ? "#0E7490" : (lost > r.max * 0.3 ? "#B45309" : "#0EA5E9");
        return '<div><div class="flex items-center justify-between text-[11px] font-semibold"><span>' + escapeHtml(r.name) + '</span>'
          + '<span class="tabular-nums">' + r.got + '/' + r.max + ' · 失 ' + lost + '</span></div>'
          + '<div class="h-1.5 rounded-full bg-slate-100 overflow-hidden mt-1"><div class="h-full rounded-full" style="width:' + pct + '%;background:' + col + '"></div></div></div>';
      };
      box.classList.remove("hidden");
      box.innerHTML = '<div class="font-bold" style="color:#0369A1">本场失分结构（按题型自动统计）</div>'
        + rows.map(bar).join("")
        + '<div class="flex flex-wrap items-center gap-1.5 pt-0.5">'
        + Object.keys(causes).map(k => causes[k] ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#E0F2FE;color:#0369A1">' + k + '类 ' + causes[k] + '</span>' : "").join("")
        + (extra ? '<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#FEF3C7;color:#92400E">其他 ' + extra + '</span>' : "")
        + '</div>';
      let pv51 = null;
      try { pv51 = v51PrevScore(sub, activeSheetCtx.date); } catch (e) {}
      if (pv51) {
        const cur51 = computeSheetTotal(sub, draft);
        const dl51 = Math.round((cur51 - pv51.score) * 10) / 10;
        const c51 = dl51 >= 0 ? "#0E7490" : "#B45309";
        box.innerHTML += '<div class="text-[11px] font-semibold pt-0.5" style="color:#475569">较上次（' + pv51.date.slice(5) + '）' + pv51.score + ' 分 → 本次 ' + cur51 + ' 分 <span style="color:' + c51 + '">' + (dl51 > 0 ? "+" : "") + dl51 + '</span></div>';
      }
    }
    function v50CheckSharpness(file) {
      return new Promise(resolve => {
        let url;
        try { url = URL.createObjectURL(file); } catch (e) { resolve(null); return; }
        const img = new Image();
        img.onerror = () => { try { URL.revokeObjectURL(url); } catch (e) {} resolve(null); };
        img.onload = () => {
          try {
            const W = 700;
            const sc = Math.min(1, W / Math.max(img.naturalWidth, img.naturalHeight));
            const w = Math.max(8, Math.round(img.naturalWidth * sc));
            const h = Math.max(8, Math.round(img.naturalHeight * sc));
            const cv = document.createElement("canvas");
            cv.width = w; cv.height = h;
            const ctx = cv.getContext("2d");
            ctx.drawImage(img, 0, 0, w, h);
            const d = ctx.getImageData(0, 0, w, h).data;
            const gray = new Float32Array(w * h);
            for (let i = 0, j = 0; i < d.length; i += 4, j++) gray[j] = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
            let varSum = 0, cnt = 0;
            for (let y = 1; y < h - 1; y++) {
              for (let x = 1; x < w - 1; x++) {
                const i = y * w + x;
                const lap = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
                varSum += lap * lap; cnt++;
              }
            }
            const lapVar = cnt ? varSum / cnt : 0;
            const res = { w: img.naturalWidth, h: img.naturalHeight, lapVar: Math.round(lapVar), blurry: lapVar < 60, small: Math.min(img.naturalWidth, img.naturalHeight) < 1000 };
            try { URL.revokeObjectURL(url); } catch (e) {}
            resolve(res);
          } catch (e) { try { URL.revokeObjectURL(url); } catch (e2) {} resolve(null); }
        };
        img.src = url;
      });
    }
    async function v49RenderExamSummary() {
      const box = document.getElementById("revExamSummaryFiles");
      if (!box) return;
      const key = "review__" + appState.selectedDate + "__" + appState.activeReviewSubject + "__exam";
      const files = await getExamFiles(key);
      if (!files.length) { box.innerHTML = '<div class="text-[11px] text-slate-400">今天该学科还没有试卷总结附件</div>'; return; }
      box.innerHTML = files.map(f => {
        const isImg = (f.mime || "").startsWith("image/");
        return '<div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-[11px]">'
          + '<button type="button" data-rev-view-key="' + escapeHtml(key) + '" data-rev-view-id="' + f.id + '" class="flex items-center gap-1.5 min-w-0 text-left text-[#78350F] hover:underline font-medium">'
          + (isImg ? '<img src="' + f.dataUrl + '" class="w-6 h-6 rounded object-cover border border-slate-200 shrink-0" />' : '<i data-lucide="file-text" class="w-3.5 h-3.5 shrink-0"></i>')
          + '<span class="truncate">' + escapeHtml(f.name) + '</span></button>'
          + '<button type="button" data-rev-del-id="' + f.id + '" class="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-[#B91C1C] shrink-0"><i data-lucide="x" class="w-3 h-3"></i></button></div>';
      }).join("");
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }
    function v49EnhanceImage(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("读取图片失败"));
        reader.onload = ev => {
          const img = new Image();
          img.onerror = () => reject(new Error("解析图片失败"));
          img.onload = () => {
            try {
              const MAX = 2000;
              const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
              const cw = Math.max(1, Math.round(img.naturalWidth * scale));
              const ch = Math.max(1, Math.round(img.naturalHeight * scale));
              const cv = document.createElement("canvas");
              cv.width = cw; cv.height = ch;
              const ctx = cv.getContext("2d");
              ctx.drawImage(img, 0, 0, cw, ch);
              const d1 = ctx.getImageData(0, 0, cw, ch), p1 = d1.data;
              let minX = cw, minY = ch, maxX = 0, maxY = 0;
              for (let y = 0; y < ch; y += 4) {
                for (let x = 0; x < cw; x += 4) {
                  const i = (y * cw + x) * 4;
                  const lum = (p1[i] * 299 + p1[i + 1] * 587 + p1[i + 2] * 114) / 1000;
                  if (lum < 200) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                  }
                }
              }
              let sx = 0, sy = 0, sw = cw, sh = ch;
              if (maxX > minX && maxY > minY) {
                const pad = Math.round(Math.min(cw, ch) * 0.02);
                sx = Math.max(0, minX - pad);
                sy = Math.max(0, minY - pad);
                sw = Math.max(1, Math.min(cw, maxX + pad) - sx);
                sh = Math.max(1, Math.min(ch, maxY + pad) - sy);
              }
              const cv2 = document.createElement("canvas");
              cv2.width = sw; cv2.height = sh;
              const c2 = cv2.getContext("2d");
              c2.drawImage(cv, sx, sy, sw, sh, 0, 0, sw, sh);
              const d2 = c2.getImageData(0, 0, sw, sh), p2 = d2.data;
              const hist = new Array(256).fill(0);
              for (let i = 0; i < p2.length; i += 4) {
                const lum = Math.round((p2[i] * 299 + p2[i + 1] * 587 + p2[i + 2] * 114) / 1000);
                p2[i] = p2[i + 1] = p2[i + 2] = lum;
                hist[lum]++;
              }
              const total = sw * sh;
              let acc = 0, lo = 0, hi = 255;
              for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * 0.02) { lo = v; break; } }
              acc = 0;
              for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= total * 0.02) { hi = v; break; } }
              const span = Math.max(1, hi - lo);
              for (let i = 0; i < p2.length; i += 4) {
                let v = (p2[i] - lo) * 255 / span;
                v = v < 0 ? 0 : v > 255 ? 255 : v;
                p2[i] = p2[i + 1] = p2[i + 2] = v;
              }
              c2.putImageData(d2, 0, 0);
              resolve(cv2.toDataURL("image/jpeg", 0.85));
            } catch (e) { reject(e); }
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    }
    function v48PackCfg(obj) {
      const bytes = new TextEncoder().encode(JSON.stringify(obj));
      let bin = "";
      bytes.forEach(b => { bin += String.fromCharCode(b); });
      return "K28CFG:" + btoa(bin);
    }
    function v48UnpackCfg(tok) {
      const t = String(tok || "").trim().replace(/\s+/g, "");
      if (t.indexOf("K28CFG:") !== 0) return null;
      try {
        const bin = atob(t.slice(7));
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const obj = JSON.parse(new TextDecoder().decode(arr));
        return obj && typeof obj === "object" ? obj : null;
      } catch (e) { return null; }
    }
    function v43UpBtn(dateStr, sub) {
      return '<button type="button" data-v43-up="' + dateStr + '__' + sub + '" class="px-2 py-0.5 rounded-md text-[10px] font-semibold text-white" style="background:#0891B2">上传答题卡</button>';
    }
    function v42RenderFilesFilterBar() {
      const bar = document.getElementById("sheetFilesFilterBar");
      if (!bar) return;
      const opts = ["全部", "试卷原题", "标准答案", "批改订正稿", "草稿纸"];
      bar.innerHTML = '<span class="text-[11px] text-slate-500 font-semibold">只看：</span>' + opts.map(c => {
        const val = c === "全部" ? "" : c;
        const active = c === "全部" ? !v42FilesFilter : c === v42FilesFilter;
        return '<button type="button" data-v42-filter="' + val + '" class="px-2 py-0.5 rounded-md text-[11px] font-semibold border" style="' + (active ? "background:#0284C7;color:#fff;border-color:#0284C7" : "background:#fff;color:#0369A1;border-color:#7DD3FC") + '">' + c + '</button>';
      }).join("");
    }
    function aiSetCfg(c) { try { localStorage.setItem(AI_CFG_KEY, JSON.stringify(c)); } catch (e) {} }
    function v37BuildGradePrompt(sub, taskTitle) {
      const bp = getSheetBlueprint(sub);
      const objNos = bp.sections.filter(s => s.type === "toggle").reduce((a, s) => a.concat(Array.from({ length: s.count }, (_, i) => s.startNo + i)), []);
      const bigNos = bp.sections.filter(s => s.type === "score").reduce((a, s) => a.concat(s.items.map(it => String(it.no))), []);
      const subName = sub === "math" ? "考研数学（数二）" : sub === "signal" ? "西大844信号与系统" : sub === "english" ? "考研英语（二）" : "考研政治";
      return [
        `你是考研阅卷老师。请批改我上传的手写答题卡照片，科目：${subName}，满分${bp.maxScore}分。`,
        `本场试卷：${taskTitle || "计划考卷"}`,
        "题型结构：" + bp.sections.map(x => x.title).join("；"),
        "要求：1) 逐题核对我的作答，大题按步骤给分，列出每题得分与扣分原因；2) 错因归类（概念/计算/审题/方法）；3) 给出总结与下一步复习建议；4) 最后单独一行输出『总分：XX』。",
        "若照片模糊无法辨认，请明确说明哪题无法批改，不要臆造答案。先附试卷原题图片（如有），后附我的答题卡图片。",
        "批改说明之后，必须再单独输出下面三段机器可读结果（不要表格、不要加粗、不要多余符号，题号一行一条）：",
        "【逐题】\n" + objNos.map(n => n + ":对").join("\n") + (objNos.length && bigNos.length ? "\n" : "") + bigNos.map(n => n + ":0").join("\n") + "\n（客观题把 对 改成 错（错的题）或保留 对；主观题把 0 改成我的实际得分，可带小数）",
        "【扣分点】\n" + bigNos.map(n => n + ": 一句话说明扣在哪").join("\n"),
        "【错题】\n题号: 出错原因与正解要点（只列做错的题，没有就写 无）"
      ].join("\n");
    }
    function v38BuildGradeContent(sub, taskTitle, files, aiStdText) {
      const img = cat => files.filter(f => f.category === cat && (f.mime || "").startsWith("image")).slice(0, 4);
      const q = img("试卷原题"), sa = img("标准答案"), mine = img("我的手写答题卡");
      let text = v37BuildGradePrompt(sub, taskTitle);
      text += "\n图片顺序：原题（如有）→ 标准答案（如有）→ 我的答题卡。请优先按标准答案给分，标准答案未覆盖处按考研常规评分细则。";
      if (aiStdText) text += "\n参考标准解答文字版（可与图片互证）：\n" + String(aiStdText).slice(0, 3000);
      const content = [{ type: "text", text }];
      [...q, ...sa, ...mine].forEach(f => content.push({ type: "image_url", image_url: { url: f.dataUrl } }));
      return { content, qCount: q.length, saCount: sa.length, mineCount: mine.length };
    }
    async function v38UpdateAssetCounts() {
      const examKey = `${activeSheetCtx.date}__${activeSheetCtx.subject}`;
      const files = await getExamFiles(examKey);
      const n = cat => files.filter(f => f.category === cat).length;
      const qEl = document.getElementById("qPaperCount"), sEl = document.getElementById("stdAnsCount");
      if (qEl) qEl.textContent = n("试卷原题") ? `已存原题 ${n("试卷原题")} 份` : "未上传原题";
      if (sEl) sEl.textContent = n("标准答案") ? `已存标准答案 ${n("标准答案")} 份` : "未上传标准答案";
    }
    let v51DraftTimer = null;
    function v51SaveDraftSoon() {
      clearTimeout(v51DraftTimer);
      v51DraftTimer = setTimeout(() => {
        const d = activeSheetCtx.date, sub = activeSheetCtx.subject;
        if (!d || !sub) return;
        if (!appState.exams[d]) appState.exams[d] = {};
        const prev = appState.exams[d][sub] || { corrected: false, slot: appState.timer.presetSlot, note: "" };
        appState.exams[d][sub] = { ...prev, sheet: JSON.parse(JSON.stringify(activeSheetCtx.draft || {})) };
        saveState();
        const s = document.getElementById("v51AutoState");
        if (s) {
          const t = new Date();
          s.textContent = "已自动保存逐题 " + String(t.getHours()).padStart(2, "0") + ":" + String(t.getMinutes()).padStart(2, "0");
        }
      }, 500);
    }
    function v51StoreReport(text) {
      const d = activeSheetCtx.date, sub = activeSheetCtx.subject;
      if (!d || !sub || !text) return;
      if (!appState.exams[d]) appState.exams[d] = {};
      const prev = appState.exams[d][sub] || { corrected: false, slot: appState.timer.presetSlot, note: "" };
      appState.exams[d][sub] = { ...prev, aiReport: text, aiReportAt: Date.now(), sheet: JSON.parse(JSON.stringify(activeSheetCtx.draft || {})), aiSheet: JSON.parse(JSON.stringify(activeSheetCtx.aiSnap || {})) };
      saveState();
      const s = document.getElementById("v51AutoState");
      if (s) s.textContent = "报告已自动存档";
    }
    function v51PrevScore(sub, d) {
      const all = Object.keys(appState.exams || {}).filter(k => k < d).sort();
      for (let i = all.length - 1; i >= 0; i--) {
        const r = appState.exams[all[i]] ? appState.exams[all[i]][sub] : null;
        if (r && Number(r.score) > 0) return { date: all[i], score: Number(r.score) };
      }
      return null;
    }
    function v51UpdateButtons() {
      const has = !!v37LastReport;
      ["btnV51Copy", "btnV51Txt", "btnV51Clear"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle("hidden", !has);
      });
    }
    async function v51FetchRetry(url, opts, st) {
      for (let i = 0; i < 2; i++) {
        const r = await fetch(url, opts);
        if (r.ok) return r;
        if (i === 0 && [429, 500, 502, 503, 504].includes(r.status)) {
          if (st) st.textContent = "接口繁忙（" + r.status + "），8 秒后自动重试…";
          await new Promise(res => setTimeout(res, 8000));
          if (st) st.textContent = "批改中…（重试第 2 次，约30-60秒）";
          continue;
        }
        return r;
      }
    }
    function v51ClearGrade() {
      const sub = activeSheetCtx.subject, d = activeSheetCtx.date;
      if (!sub) return;
      if (!confirm("清空本场逐题分数与批改报告？（答题卡/试卷附件会保留）")) return;
      const draft = activeSheetCtx.draft || {};
      const bp = getSheetBlueprint(sub);
      bp.sections.forEach(sec => {
        if (sec.type === "toggle") {
          for (let i = 0; i < sec.count; i++) delete draft[sec.key + "_" + (sec.startNo + i)];
        } else {
          sec.items.forEach(it => { delete draft[sec.key + "_" + it.no]; delete draft[sec.key + "_" + it.no + "_note"]; });
        }
      });
      activeSheetCtx.draft = draft;
      v37LastReport = "";
      if (appState.exams[d] && appState.exams[d][sub]) { delete appState.exams[d][sub].aiReport; delete appState.exams[d][sub].aiReportAt; delete appState.exams[d][sub].sheet; }
      saveState();
      const repEl = document.getElementById("aiGradeReport");
      repEl.textContent = ""; repEl.classList.add("hidden");
      ["btnAiApply", "btnV49Grid", "btnV49Wrong"].forEach(id => document.getElementById(id).classList.add("hidden"));
      v51UpdateButtons();
      renderSheetGrid();
      try { v50RenderLoss(); } catch (e) {}
      const s = document.getElementById("v51AutoState"); if (s) s.textContent = "已清空本场批改";
      document.getElementById("aiGradeStatus").textContent = "";
      showToast("已清空本场逐题分数与批改报告");
    }
    const V55_CFG_KEY = "kaoyan28_onedrive_v55";
    const V55_PKCE_KEY = "kaoyan28_od_pkce_v55";
    const V55_AUTH = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
    const V55_TOKEN = "https://login.microsoftonline.com/common/oauth2/v2.0/token";
    const V55_SCOPE = "Files.ReadWrite.AppFolder offline_access";
    let v55Busy = false;
    function v55Cfg() {
      try { const o = JSON.parse(localStorage.getItem(V55_CFG_KEY) || "{}"); return (o && typeof o === "object") ? o : {}; } catch (e) { return {}; }
    }
    function v55SaveCfg(c) { try { localStorage.setItem(V55_CFG_KEY, JSON.stringify(c)); } catch (e) {} }
    function v55SetStatus(t) { const el = document.getElementById("v55Status"); if (el) el.textContent = t; }
    function v55RenderState() {
      const el = document.getElementById("v55State");
      if (!el) return;
      const c = v55Cfg();
      if (c.clientId && c.refresh) { el.textContent = c.lastBackupDate ? "已连接·上次 " + c.lastBackupDate.slice(5) : "已连接"; el.style.background = "#DCFCE7"; el.style.color = "#166534"; }
      else if (c.clientId) { el.textContent = "待授权"; el.style.background = "#FEF3C7"; el.style.color = "#92400E"; }
      else { el.textContent = "未配置"; el.style.background = "#E0F2FE"; el.style.color = "#0369A1"; }
      const inp = document.getElementById("v55ClientId");
      if (inp && !inp.value) inp.value = c.clientId || "";
    }
    function v55RedirectUri() {
      const p = location.origin + location.pathname;
      return p.replace(/index\.html$/, "");
    }
    function v55B64url(input) {
      const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
      let s = "";
      for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
      return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }
    async function v55BeginAuth() {
      const c = v55Cfg();
      const inp = document.getElementById("v55ClientId");
      const cid = ((inp && inp.value) || c.clientId || "").trim();
      if (!cid) { showToast("先粘贴微软应用 Client ID"); return; }
      c.clientId = cid; v55SaveCfg(c);
      try {
        const rnd = crypto.getRandomValues(new Uint8Array(48));
        const verifier = v55B64url(rnd);
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
        const challenge = v55B64url(new Uint8Array(digest));
        const st = Math.random().toString(36).slice(2);
        try { localStorage.setItem(V55_PKCE_KEY, JSON.stringify({ verifier: verifier, state: st, at: Date.now() })); } catch (e) {}
        location.href = V55_AUTH + "?client_id=" + encodeURIComponent(cid)
          + "&response_type=code&redirect_uri=" + encodeURIComponent(v55RedirectUri())
          + "&response_mode=query&scope=" + encodeURIComponent(V55_SCOPE)
          + "&state=" + encodeURIComponent(st)
          + "&code_challenge=" + challenge + "&code_challenge_method=S256";
      } catch (e) { showToast("无法开始授权：" + e.message); }
    }
    async function v55TokenRequest(params) {
      const body = new URLSearchParams(params).toString();
      const r = await fetch(V55_TOKEN, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.access_token) throw new Error(String(j.error_description || j.error || ("HTTP " + r.status)).slice(0, 140));
      const c = v55Cfg();
      c.access = j.access_token;
      c.refresh = j.refresh_token || c.refresh || "";
      c.accessExp = Date.now() + (Number(j.expires_in || 3600) - 120) * 1000;
      v55SaveCfg(c);
      return c.access;
    }
    async function v55HandleRedirect() {
      const qs = location.search || "";
      if (qs.indexOf("code=") < 0) return false;
      try {
        const q = new URLSearchParams(qs);
        const code = q.get("code");
        const state = q.get("state");
        if (q.get("error")) { showToast("OneDrive 授权被拒绝：" + q.get("error")); try { history.replaceState(null, "", location.pathname); } catch (e) {} return false; }
        const c = v55Cfg();
        let pk = null;
        try { pk = JSON.parse(localStorage.getItem(V55_PKCE_KEY) || "null"); } catch (e) {}
        if (!code || !c.clientId || !pk || pk.state !== state) return false;
        await v55TokenRequest({ client_id: c.clientId, grant_type: "authorization_code", code: code, redirect_uri: v55RedirectUri(), code_verifier: pk.verifier, scope: V55_SCOPE });
        try { history.replaceState(null, "", location.pathname); } catch (e) {}
        showToast("已连接 OneDrive");
        v55RenderState();
        await v55Backup(true);
        return true;
      } catch (e) { showToast("OneDrive 授权失败：" + e.message); return false; }
    }
    async function v55GetToken() {
      const c = v55Cfg();
      if (c.access && Date.now() < (c.accessExp || 0)) return c.access;
      if (!c.clientId || !c.refresh) throw new Error("需要重新连接 OneDrive");
      await v55TokenRequest({ client_id: c.clientId, grant_type: "refresh_token", refresh_token: c.refresh, scope: V55_SCOPE, redirect_uri: v55RedirectUri() });
      return v55Cfg().access;
    }
    async function v55Api(url, opts, retried) {
      const tok = await v55GetToken();
      const o = opts || {};
      o.headers = Object.assign({}, o.headers || {}, { Authorization: "Bearer " + tok });
      const r = await fetch(url, o);
      if (r.status === 401 && !retried) {
        const c = v55Cfg(); c.accessExp = 0; v55SaveCfg(c);
        await v55TokenRequest({ client_id: c.clientId, grant_type: "refresh_token", refresh_token: c.refresh, scope: V55_SCOPE, redirect_uri: v55RedirectUri() });
        return v55Api(url, opts, true);
      }
      return r;
    }
    function v55EncPath(p) { return String(p).split("/").map(encodeURIComponent).join("/"); }
    async function v55Put(path, blob) {
      const base = "https://graph.microsoft.com/v1.0/me/drive/special/approot:/" + v55EncPath(path);
      if (blob.size <= 60 * 1024 * 1024) {
        const r = await v55Api(base + ":/content", { method: "PUT", headers: { "Content-Type": blob.type || "application/octet-stream" }, body: blob });
        if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error("上传失败 HTTP " + r.status + " " + String(t).slice(0, 90)); }
        return await r.json().catch(() => ({}));
      }
      const s = await v55Api(base + ":/createUploadSession", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "replace" } }) });
      if (!s.ok) throw new Error("创建上传会话失败 HTTP " + s.status);
      const sj = await s.json();
      const r2 = await fetch(sj.uploadUrl, { method: "PUT", headers: { "Content-Range": "bytes 0-" + (blob.size - 1) + "/" + blob.size, "Content-Length": String(blob.size) }, body: blob });
      if (!r2.ok) throw new Error("大文件上传失败 HTTP " + r2.status);
      return await r2.json().catch(() => ({}));
    }
    async function v55GetBlob(path) {
      const r = await v55Api("https://graph.microsoft.com/v1.0/me/drive/special/approot:/" + v55EncPath(path) + ":/content", { method: "GET" });
      if (!r.ok) throw new Error("下载失败 HTTP " + r.status);
      return await r.blob();
    }
    async function v55Backup(force) {
      const c = v55Cfg();
      if (!c.clientId || !c.refresh) { v55SetStatus("先点「连接 OneDrive」完成授权"); return; }
      if (v55Busy) { if (force) showToast("备份进行中，请稍候"); return; }
      v55Busy = true;
      try {
        await v55GetToken();
        v55SetStatus("读取本地附件…");
        const files = await getAllIndexedDBFiles();
        c.map = c.map || {};
        const manifest = { version: 1, at: new Date().toISOString(), provider: "onedrive", files: [] };
        let up = 0;
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          if (!f || !f.dataUrl) continue;
          const ext = v54Ext(f.mime, f.name);
          const safeCat = String(f.category || "未分类").replace(/[^0-9A-Za-z\u4e00-\u9fa5_-]/g, "-");
          const name = "K28_" + String(f.examKey || "misc").replace(/[^0-9A-Za-z_-]/g, "-") + "_" + safeCat + "_" + (f.id || i) + ext;
          const path = "K28/" + name;
          if (!c.map[f.id]) {
            const blob = v54DataUrlToBlob(f.dataUrl);
            if (!blob) continue;
            v55SetStatus("上传 " + (i + 1) + "/" + files.length + "：" + safeCat);
            try { await v55Put(path, blob); c.map[f.id] = path; up++; } catch (e) { v55SetStatus("有文件失败：" + e.message); }
          }
          manifest.files.push({ id: f.id, path: path, examKey: f.examKey, category: f.category, mime: f.mime, createdAt: f.createdAt });
        }
        await v55Put("K28/manifest.json", new Blob([JSON.stringify(manifest)], { type: "application/json" }));
        const cc55 = v55Cfg();
        cc55.map = c.map;
        cc55.lastBackupDate = getRealTodayIso();
        v55SaveCfg(cc55);
        v55SetStatus("OneDrive 备份完成：新传 " + up + " 个，云端共 " + manifest.files.length + " 个（" + cc55.lastBackupDate + "）");
        if (force) showToast("附件已备份到 OneDrive");
      } catch (e) { v55SetStatus("OneDrive 备份失败：" + e.message); }
      finally { v55Busy = false; v55RenderState(); }
    }
    async function v55Restore() {
      const c = v55Cfg();
      if (!c.clientId || !c.refresh) { showToast("先连接 OneDrive"); return; }
      if (!confirm("从 OneDrive 恢复附件到本机？已存在的会跳过，不删本地文件")) return;
      v55SetStatus("读取云端清单…");
      try {
        const mb = await v55GetBlob("K28/manifest.json");
        const manifest = JSON.parse(await mb.text());
        const local = await getAllIndexedDBFiles();
        const have = {};
        local.forEach(f => { if (f && f.id) have[f.id] = 1; });
        const recs = [];
        for (const mf of (manifest.files || [])) {
          if (!mf || !mf.path || have[mf.id]) continue;
          v55SetStatus("恢复 " + (recs.length + 1) + "/" + manifest.files.length + "：" + (mf.category || ""));
          try {
            const b = await v55GetBlob(mf.path);
            const dataUrl = await v54BlobToDataUrl(b);
            if (!dataUrl) continue;
            recs.push({ id: mf.id, examKey: mf.examKey || "", category: mf.category || "试卷原题", mime: mf.mime || b.type, name: String(mf.path).split("/").pop(), dataUrl, createdAt: mf.createdAt || Date.now() });
          } catch (e) {}
        }
        if (recs.length) {
          await putManyIndexedDBFiles(recs);
          try { v42RefreshAssetIndex(); } catch (e) {}
          showToast("已从 OneDrive 恢复 " + recs.length + " 个附件");
        } else showToast("没有需要恢复的新附件");
        v55SetStatus("恢复完成：新增 " + recs.length + " 个");
      } catch (e) { v55SetStatus("OneDrive 恢复失败：" + e.message); }
    }
    async function v55AutoDaily() {
      const c = v55Cfg();
      if (!c.clientId || !c.refresh) return;
      if (c.lastBackupDate === getRealTodayIso()) return;
      try {
        await v55Backup(false);
        const after = v55Cfg();
        if (after.lastBackupDate === getRealTodayIso()) {
          showToast("OneDrive 已自动备份今日附件");
          try { if (appState.activeTab === "today") renderTodayView(); } catch (e) {}
        }
      } catch (e) {}
    }
    const V54_CFG_KEY = "kaoyan28_gdrive_v54";
    let v54Token = null, v54TokenExp = 0, v54Busy = false;
    function v54Cfg() {
      try { const o = JSON.parse(localStorage.getItem(V54_CFG_KEY) || "{}"); return (o && typeof o === "object") ? o : {}; } catch (e) { return {}; }
    }
    function v54SaveCfg(c) { try { localStorage.setItem(V54_CFG_KEY, JSON.stringify(c)); } catch (e) {} }
    function v54SetStatus(t) { const el = document.getElementById("v54Status"); if (el) el.textContent = t; }
    function v54RenderState() {
      const el = document.getElementById("v54DriveState");
      if (!el) return;
      const c = v54Cfg();
      if (v54Token && Date.now() < v54TokenExp) { el.textContent = "已连接"; el.style.background = "#DCFCE7"; el.style.color = "#166534"; }
      else if (c.clientId) { el.textContent = c.lastBackupDate ? "已授权·上次 " + c.lastBackupDate.slice(5) : "待授权"; el.style.background = "#FEF3C7"; el.style.color = "#92400E"; }
      else { el.textContent = "未配置"; el.style.background = "#E0F2FE"; el.style.color = "#0369A1"; }
      const inp = document.getElementById("v54ClientId");
      if (inp && !inp.value) inp.value = c.clientId || "";
    }
    function v54LoadGis() {
      return new Promise((resolve, reject) => {
        if (window.google && google.accounts && google.accounts.oauth2) { resolve(); return; }
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        s.async = true;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error("加载 Google 授权脚本失败（需联网，国内需梯子）"));
        document.head.appendChild(s);
      });
    }
    async function v54Connect() {
      const inp = document.getElementById("v54ClientId");
      const cid = ((inp && inp.value) || v54Cfg().clientId || "").trim();
      if (!cid) { showToast("先粘贴 OAuth Client ID"); return; }
      const c = v54Cfg(); c.clientId = cid; v54SaveCfg(c);
      try { await v54LoadGis(); } catch (e) { showToast(e.message); return; }
      v54SetStatus("等待 Google 授权…");
      try {
        await new Promise((resolve, reject) => {
          const client = google.accounts.oauth2.initTokenClient({
            client_id: cid,
            scope: "https://www.googleapis.com/auth/drive.file",
            callback: resp => {
              if (resp && resp.access_token) { v54Token = resp.access_token; v54TokenExp = Date.now() + (Number(resp.expires_in || 3600) - 60) * 1000; resolve(); }
              else reject(new Error("授权被取消或失败"));
            }
          });
          client.requestAccessToken({ prompt: "" });
        });
      } catch (e) { showToast(e.message); v54SetStatus("授权失败，可再点一次"); return; }
      showToast("已连接 Google Drive");
      v54RenderState();
      await v54RunBackup(true);
    }
    async function v54Api(url, opts) {
      const o = opts || {};
      o.headers = Object.assign({}, o.headers || {}, { Authorization: "Bearer " + v54Token });
      const r = await fetch(url, o);
      if (r.status === 401 || r.status === 403) { v54Token = null; v54RenderState(); throw new Error("授权已过期，请重新点「连接 Google Drive」"); }
      return r;
    }
    async function v54EnsureFolder() {
      const c = v54Cfg();
      if (c.folderId) {
        const chk = await v54Api("https://www.googleapis.com/drive/v3/files/" + c.folderId + "?fields=id", { method: "GET" });
        if (chk.ok) return c.folderId;
        delete c.folderId; v54SaveCfg(c);
      }
      const q = encodeURIComponent("name = 'kaoyan28-backup' and mimeType = 'application/vnd.google-apps.folder' and trashed = false");
      const r1 = await v54Api("https://www.googleapis.com/drive/v3/files?q=" + q + "&fields=files(id,name)", { method: "GET" });
      const j1 = await r1.json().catch(() => ({}));
      if (j1.files && j1.files[0]) { c.folderId = j1.files[0].id; v54SaveCfg(c); return c.folderId; }
      const r2 = await v54Api("https://www.googleapis.com/drive/v3/files?fields=id", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "kaoyan28-backup", mimeType: "application/vnd.google-apps.folder" })
      });
      const j2 = await r2.json();
      c.folderId = j2.id; v54SaveCfg(c);
      return c.folderId;
    }
    function v54DataUrlToBlob(dataUrl) {
      const s = String(dataUrl || "");
      const p = s.indexOf(",");
      if (p < 0) return null;
      const head = s.slice(0, p);
      const mime = (head.match(/data:([^;]+)/) || [])[1] || "application/octet-stream";
      const b64 = s.slice(p + 1);
      try {
        const bin = atob(b64);
        const u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        return new Blob([u8], { type: mime });
      } catch (e) { return null; }
    }
    function v54Ext(mime, name) {
      const m = String(mime || "");
      if (/pdf/.test(m)) return ".pdf";
      if (/png/.test(m)) return ".png";
      if (/jpeg|jpg/.test(m)) return ".jpg";
      if (/webp/.test(m)) return ".webp";
      if (/html/.test(m)) return ".html";
      if (/markdown/.test(m)) return ".md";
      if (/text/.test(m)) return ".txt";
      const n = String(name || "");
      const i = n.lastIndexOf(".");
      return i > 0 ? n.slice(i) : "";
    }
    async function v54UploadMultipart(folderId, name, blob) {
      const boundary = "k28b" + Math.random().toString(36).slice(2);
      const meta = { name: name, parents: [folderId] };
      const body = new Blob([
        "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify(meta) + "\r\n",
        "--" + boundary + "\r\nContent-Type: " + (blob.type || "application/octet-stream") + "\r\n\r\n",
        blob,
        "\r\n--" + boundary + "--"
      ], { type: "multipart/related; boundary=" + boundary });
      const r = await v54Api("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name", { method: "POST", body: body });
      if (!r.ok) throw new Error("上传失败 HTTP " + r.status);
      return await r.json();
    }
    async function v54UploadManifest(folderId, manifest) {
      const blob = new Blob([JSON.stringify(manifest)], { type: "application/json" });
      const c = v54Cfg();
      if (c.manifestId) {
        const r = await v54Api("https://www.googleapis.com/upload/drive/v3/files/" + c.manifestId + "?uploadType=media", { method: "PATCH", body: blob });
        if (r.ok) return c.manifestId;
        delete c.manifestId; v54SaveCfg(c);
      }
      const j = await v54UploadMultipart(folderId, "kaoyan28-manifest.json", blob);
      c.manifestId = j.id; v54SaveCfg(c);
      return j.id;
    }
    async function v54RunBackup(force) {
      if (v54Busy) { showToast("备份进行中，请稍候"); return; }
      if (!v54Token || Date.now() > v54TokenExp) { v54SetStatus("需要先点「连接 Google Drive」授权"); v54RenderState(); return; }
      const c = v54Cfg();
      v54Busy = true;
      v54SetStatus("正在读取本地附件…");
      try {
        const folderId = await v54EnsureFolder();
        const files = await getAllIndexedDBFiles();
        c.map = c.map || {};
        const manifest = { version: 1, at: new Date().toISOString(), folder: "kaoyan28-backup", files: [] };
        let up = 0;
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          if (!f || !f.dataUrl) continue;
          const key = f.id || (f.examKey + "_" + (f.category || "") + "_" + i);
          const ext = v54Ext(f.mime, f.name);
          const safeCat = String(f.category || "未分类").replace(/[^0-9A-Za-z\u4e00-\u9fa5_-]/g, "-");
          const driveName = "K28_" + String(f.examKey || "misc").replace(/[^0-9A-Za-z_-]/g, "-") + "_" + safeCat + "_" + key + ext;
          let driveId = c.map[f.id];
          if (!driveId) {
            const blob = v54DataUrlToBlob(f.dataUrl);
            if (!blob) continue;
            v54SetStatus("上传 " + (i + 1) + "/" + files.length + "：" + safeCat);
            try {
              const meta = await v54UploadMultipart(folderId, driveName, blob);
              driveId = meta.id; c.map[f.id] = driveId; up++;
              if (up % 5 === 0) { const cm54 = v54Cfg(); cm54.map = c.map; v54SaveCfg(cm54); }
            } catch (e) { v54SetStatus("有文件上传失败：" + e.message); }
          }
          manifest.files.push({ id: f.id, driveId, name: driveName, examKey: f.examKey, category: f.category, mime: f.mime, createdAt: f.createdAt });
        }
        await v54UploadManifest(folderId, manifest);
        const cc54 = v54Cfg();
        cc54.map = c.map;
        cc54.lastBackupDate = getRealTodayIso();
        cc54.lastCount = files.length;
        v54SaveCfg(cc54);
        v54SetStatus("备份完成：本次新传 " + up + " 个，云端共记录 " + manifest.files.length + " 个（" + cc54.lastBackupDate + "）");
        if (force) showToast("附件已备份到 Google Drive");
      } catch (e) {
        v54SetStatus("备份失败：" + e.message);
      } finally { v54Busy = false; v54RenderState(); }
    }
    function v54BlobToDataUrl(blob) {
      return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || ""));
        fr.onerror = () => reject(new Error("读取云端文件失败"));
        fr.readAsDataURL(blob);
      });
    }
    async function v54Restore() {
      if (!v54Token || Date.now() > v54TokenExp) { showToast("先连接 Google Drive"); return; }
      const c = v54Cfg();
      if (!c.manifestId) { showToast("云端还没有清单，请先备份一次"); return; }
      if (!confirm("从 Google Drive 恢复附件到本机？已存在的同名附件会跳过（不会删除本机文件）")) return;
      v54SetStatus("读取云端清单…");
      try {
        const r = await v54Api("https://www.googleapis.com/drive/v3/files/" + c.manifestId + "?alt=media", { method: "GET" });
        const manifest = await r.json();
        const local = await getAllIndexedDBFiles();
        const have = {};
        local.forEach(f => { if (f && f.id) have[f.id] = 1; });
        const recs = [];
        let done = 0;
        for (const mf of (manifest.files || [])) {
          if (!mf || !mf.driveId || have[mf.id]) continue;
          v54SetStatus("恢复 " + (done + 1) + "/" + manifest.files.length + "：" + (mf.category || ""));
          try {
            const rr = await v54Api("https://www.googleapis.com/drive/v3/files/" + mf.driveId + "?alt=media", { method: "GET" });
            if (!rr.ok) continue;
            const blob = await rr.blob();
            const dataUrl = await v54BlobToDataUrl(blob);
            if (!dataUrl) continue;
            recs.push({ id: mf.id, examKey: mf.examKey || "", category: mf.category || "试卷原题", mime: mf.mime || blob.type, name: mf.name || "", dataUrl, createdAt: mf.createdAt || Date.now() });
            done++;
          } catch (e) {}
        }
        if (recs.length) {
          await putManyIndexedDBFiles(recs);
          try { v42RefreshAssetIndex(); } catch (e) {}
          showToast("已从云端恢复 " + recs.length + " 个附件");
        } else showToast("没有需要恢复的新附件");
        v54SetStatus("恢复完成：新增 " + recs.length + " 个");
      } catch (e) { v54SetStatus("恢复失败：" + e.message); }
    }
    function v54Size(b) {
      const n = Number(b) || 0;
      if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(2) + " MB";
      if (n >= 1024) return (n / 1024).toFixed(1) + " KB";
      return n + " B";
    }
    async function v53StoreStats() {
      const el = document.getElementById("v53StoreList");
      if (!el) return;
      const files = await getAllIndexedDBFiles();
      const by = {};
      let total = 0;
      files.forEach(f => {
        const c = f.category || "未分类";
        const b = (f.dataUrl || "").length || Number(f.size) || 0;
        by[c] = by[c] || { n: 0, b: 0 };
        by[c].n++; by[c].b += b; total += b;
      });
      const cats = Object.keys(by).sort((a, b) => by[b].b - by[a].b);
      el.innerHTML = '<div class="text-[11px] text-slate-500">共 ' + files.length + ' 个文件，约 ' + v53Size(total) + '</div>'
        + (cats.length ? cats.map(c => '<div class="flex items-center justify-between gap-2 py-0.5"><span class="truncate">' + escapeHtml(c) + ' <span class="text-slate-400">' + by[c].n + '个 · ' + v53Size(by[c].b) + '</span></span>'
          + '<button type="button" data-v53-cat="' + escapeHtml(c) + '" class="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA">清理</button></div>').join("")
          : '<div class="text-[11px] text-slate-400">暂无附件</div>');
    }
    async function v53ClearCategory(cat) {
      if (!confirm("确定清理「" + cat + "」下的全部附件？删除后不可恢复（分数与文字记录不受影响）")) return;
      const files = await getAllIndexedDBFiles();
      const targets = files.filter(f => (f.category || "未分类") === cat);
      let done = 0;
      for (const f of targets) { try { await deleteExamFile(f.id); done++; } catch (e) {} }
      if (cat === "错题附件") {
        (appState.mistakes || []).forEach(m => { if (m.files && m.files.length) m.files = []; });
        try { saveState(); renderMistakeBank(); } catch (e) {}
      }
      if (cat === "速记附件") { try { v57RenderQuickFiles(); } catch (e) {} }
      showToast("已清理 " + done + " 个附件");
      try { await v53StoreStats(); } catch (e) {}
      try { if (typeof v42RefreshAssetIndex === "function") v42RefreshAssetIndex(); } catch (e) {}
      try { if (typeof renderSheetFilesGallery === "function") await renderSheetFilesGallery(); } catch (e) {}
      try { if (typeof v38UpdateAssetCounts === "function") await v38UpdateAssetCounts(); } catch (e) {}
    }
    const V53_SNAP_KEY = "kaoyan28_snapshots_v53";
    const V53_SNAP_FIELDS = ["checkins", "exams", "reviews", "mistakes", "masteryMatrix", "scoreTargets", "examDayPrep", "customTasks", "planMoves", "dismissedConflicts", "quickNotes", "skippedTasks", "restDays", "makeupPool", "signupChecks"];
    function v53Snaps() {
      try { const a = JSON.parse(localStorage.getItem(V53_SNAP_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
    }
    function v53TakeSnap(auto) {
      const payload = {};
      V53_SNAP_FIELDS.forEach(k => { if (appState[k] !== undefined) payload[k] = appState[k]; });
      try { payload._ls = v69LSBundle(); } catch (e) {}
      const arr = v53Snaps();
      arr.push({ at: new Date().toISOString(), auto: !!auto, payload });
      const keep = arr.slice(-6);
      try { localStorage.setItem(V53_SNAP_KEY, JSON.stringify(keep)); }
      catch (e) {
        const tiny = keep.slice(-1);
        try { localStorage.setItem(V53_SNAP_KEY, JSON.stringify(tiny)); } catch (e2) {}
        return tiny;
      }
      return keep;
    }
    function v53AutoSnapshot() {
      const arr = v53Snaps();
      const last = arr.length ? new Date(arr[arr.length - 1].at).getTime() : 0;
      if (!last || (Date.now() - last) > 7 * 86400000) v53TakeSnap(true);
    }
    function v53RenderSnaps() {
      const el = document.getElementById("v53SnapList");
      if (!el) return;
      const arr = v53Snaps();
      el.innerHTML = arr.length
        ? arr.slice().reverse().map(s => {
            const idx = arr.indexOf(s);
            return '<div class="flex items-center justify-between gap-2 py-0.5"><span class="tabular-nums">' + s.at.slice(0, 16).replace("T", " ") + (s.auto ? " · 自动" : "") + '</span>'
              + '<button type="button" data-v53-snap="' + idx + '" class="shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold" style="background:#E0F2FE;color:#0369A1">回滚</button></div>';
          }).join("")
        : '<div class="text-[11px] text-slate-400">还没有快照，点「立即快照」留一份</div>';
    }
    function v53RestoreSnap(idx) {
      const arr = v53Snaps();
      const s = arr[Number(idx)];
      if (!s || !s.payload) { showToast("快照不存在"); return; }
      if (!confirm("回滚到 " + s.at.slice(0, 16).replace("T", " ") + " 的快照？当前数据会被覆盖（会先给当前状态留一份）")) return;
      v53TakeSnap(false);
      V53_SNAP_FIELDS.forEach(k => { if (s.payload[k] !== undefined) appState[k] = s.payload[k]; });
      try { v69LSRestore(s.payload._ls, false); } catch (e) {}
      saveState();
      showToast("已回滚，页面即将刷新");
      setTimeout(() => location.reload(), 900);
    }
    async function v53ShowVersion() {
      const el = document.getElementById("v53VerText");
      if (!el) return;
      let v = "未知";
      try {
        const keys = await caches.keys();
        const hit = keys.filter(k => k.indexOf("kaoyan28-app-") === 0 || k.indexOf("kaoyan28-offline") === 0).pop();
        if (hit) v = hit.replace(/^kaoyan28-(?:app|offline)-/, "");
      } catch (e) {}
      el.textContent = "当前缓存版本：" + v + "（页面显示的是已加载版本，覆盖文件后需刷新）";
    }
    async function v53CheckUpdate() {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) { showToast("非 http 环境或未启用缓存，无法检查更新"); return; }
        await reg.update();
        showToast("已检查更新；有新版本会出现顶部刷新提示");
        setTimeout(() => v53ShowVersion(), 800);
      } catch (e) { showToast("检查更新失败：" + e.message); }
    }
    function v53AfterTimer(t) {
      try {
        if (!(t && t.totalSec >= 170 * 60)) return;
        const sub = appState.timer.creditTaskId;
        if (!sub || ["math", "signal", "english", "politics"].indexOf(sub) < 0) return;
        const d = appState.selectedDate;
        setTimeout(() => {
          const modal = document.getElementById("examSheetModal");
          if (modal && modal.classList.contains("hidden")) openExamSheetModal(d, sub, "files");
          showToast("计时结束：已打开本场答题卡，可拍草稿纸或直接上传批改");
        }, 700);
      } catch (e) {}
    }
    function v53Search(kw) {
      const q = String(kw || "").trim();
      if (!q) return [];
      const out = [];
      (appState.mistakes || []).forEach(m => {
        if ((String(m.subject || "") + " " + String(m.title || "") + " " + String(m.note || "")).indexOf(q) >= 0) {
          out.push({ t: "错题", d: m.date || "", s: (m.subject || "") + " · " + (m.title || ""), body: String(m.note || "").slice(0, 90), tab: "review" });
        }
      });
      Object.keys(appState.reviews || {}).forEach(d => {
        Object.keys(appState.reviews[d] || {}).forEach(s => {
          const r = appState.reviews[d][s] || {};
          [["knowledge", "①知识"], ["errors", "②错因"], ["methods", "③方法"]].forEach(x => {
            const v = String(r[x[0]] || "");
            const p = v.indexOf(q);
            if (p >= 0) out.push({ t: "复盘", d, s: s + " · " + x[1], body: v.slice(Math.max(0, p - 24), p + 70).replace(/\n/g, " "), tab: "review" });
          });
        });
      });
      Object.keys(appState.exams || {}).forEach(d => {
        Object.keys(appState.exams[d] || {}).forEach(s => {
          const r = appState.exams[d][s] || {};
          if (String(r.note || "").indexOf(q) >= 0) out.push({ t: "考卷", d, s: s + " · 备注", body: String(r.note).slice(0, 90), tab: "exam" });
        });
      });
      return out.slice(0, 12);
    }
    function v53RenderSearch(kw) {
      const el = document.getElementById("v53SearchResults");
      if (!el) return;
      const q = String(kw || "").trim();
      if (!q) { el.innerHTML = ""; return; }
      const rows = v53Search(q);
      el.innerHTML = rows.length ? rows.map(r => '<div data-v53-go="' + r.tab + '" class="cursor-pointer rounded-lg bg-white border border-slate-200 px-2 py-1.5"><div class="flex items-center gap-1.5 text-[10px]"><span class="px-1.5 py-0.5 rounded font-bold" style="background:#E0F2FE;color:#0369A1">' + r.t + '</span><span class="text-slate-500 tabular-nums">' + r.d + '</span><span class="text-slate-700 font-semibold truncate">' + escapeHtml(r.s) + '</span></div><div class="text-[11px] text-slate-500 mt-0.5">' + escapeHtml(r.body || "") + '</div></div>').join("")
        : '<div class="text-[11px] text-slate-400">没有匹配结果</div>';
    }
    function v53ReviewDraft() {
      const d = appState.selectedDate, rk = appState.activeReviewSubject;
      if (!rk) return;
      const subMap = { "考研数学": "math", "西大844信号": "signal", "英语": "english", "考研政治": "politics" };
      const sk = subMap[rk];
      const eK = document.getElementById("revKnowledge"), eE = document.getElementById("revErrors"), eM = document.getElementById("revMethods");
      if (!eK) return;
      const exam = sk && appState.exams[d] ? appState.exams[d][sk] : null;
      const mk = (appState.mistakes || []).filter(m => m.date === d);
      let n = 0;
      if (!String(eK.value || "").trim()) {
        let txt = "· " + d + " " + rk + "：" + (exam && Number(exam.score) > 0 ? "本场 " + exam.score + " 分。" : "今日学习记录。");
        if (mk.length) txt += "\n· 今日错题 " + mk.length + " 道，重点回顾 " + mk.slice(0, 5).map(m => String(m.title || "").split(" · ")[0]).join("、") + " 对应考点。";
        eK.value = txt; n++;
      }
      if (!String(eE.value || "").trim() && mk.length) {
        eE.value = mk.slice(0, 8).map(m => String(m.title || "").split(" · ")[0] + "：" + String(m.note || "").split("\n").slice(-1)[0]).join("\n");
        n++;
      }
      if (!String(eM.value || "").trim() && mk.length) {
        eM.value = "· 先写条件与依据定理，再代入计算；错题优先补：概念表述 / 符号与下标 / 结论单位。";
        n++;
      }
      if (!n) { showToast("三栏已有内容，未覆盖；可先清空某栏再生成"); return; }
      try { saveInlineReviewField(); } catch (e) {}
      showToast("已生成复盘草稿（" + n + " 栏），可直接修改");
    }
    const V52_BIAS_KEY = "kaoyan28_ai_bias_v52";
    function v52BiasLoad() {
      try { const o = JSON.parse(localStorage.getItem(V52_BIAS_KEY) || ""); if (o && typeof o.n === "number") return o; } catch (e) {}
      return { n: 0, sum: 0 };
    }
    function v52BiasSave(b) { try { localStorage.setItem(V52_BIAS_KEY, JSON.stringify(b)); } catch (e) {} }
    function v52RecordBias() {
      const snap = activeSheetCtx.aiSnap || {};
      const draft = activeSheetCtx.draft || {};
      let n = 0, sum = 0;
      Object.keys(snap).forEach(k => {
        const ai = Number(snap[k]);
        const hv = draft[k];
        if (!isFinite(ai) || hv === undefined || hv === null || hv === "") return;
        const h = Number(hv);
        if (!isFinite(h)) return;
        if (Math.abs(h - ai) < 0.001) return;
        n++; sum += (h - ai);
      });
      if (n) { const b = v52BiasLoad(); b.n += n; b.sum += sum; v52BiasSave(b); }
      try { v52RenderBias(); } catch (e) {}
      return n;
    }
    function v52RenderBias() {
      const el = document.getElementById("v52Bias");
      if (!el) return;
      const b = v52BiasLoad();
      if (!b.n) { el.classList.add("hidden"); el.textContent = ""; return; }
      const avg = Math.round((b.sum / b.n) * 10) / 10;
      el.textContent = "人工复核 vs AI：累计 " + b.n + " 题，平均 " + (avg > 0 ? "+" : "") + avg + " 分/题" + (Math.abs(avg) >= 3 ? "（偏差偏大，建议换 gemini-3.1-pro-preview 复核）" : "");
      el.classList.remove("hidden");
    }
    function v52SectionTrend(sub) {
      const bp = getSheetBlueprint(sub);
      const rows = bp.sections.map(sec => ({ title: String(sec.title).split("（")[0], vals: [] }));
      Object.keys(appState.exams || {}).sort().forEach(dt => {
        const rec = appState.exams[dt] ? appState.exams[dt][sub] : null;
        const sheet = rec && rec.sheet;
        if (!sheet) return;
        bp.sections.forEach((sec, idx) => {
          let max = 0, got = 0, any = false;
          if (sec.type === "toggle") {
            max = sec.count * sec.pts;
            for (let i = 0; i < sec.count; i++) {
              const v = sheet[sec.key + "_" + (sec.startNo + i)];
              if (v !== undefined && v !== null) { any = true; if (v === true) got += sec.pts; }
            }
          } else {
            sec.items.forEach(it => {
              max += it.max;
              const v = sheet[sec.key + "_" + it.no];
              if (v !== undefined && v !== null && v !== "") { any = true; got += Math.min(it.max, Number(v) || 0); }
            });
          }
          if (any && max) rows[idx].vals.push(Math.round((got / max) * 100));
        });
      });
      return rows.filter(r => r.vals.length >= 2);
    }
    function v52RenderTrend() {
      const box = document.getElementById("v52TrendBox");
      if (!box) return;
      if (!activeSheetCtx.subject) { box.classList.add("hidden"); return; }
      let rows = [];
      try { rows = v52SectionTrend(activeSheetCtx.subject); } catch (e) {}
      if (!rows.length) { box.classList.add("hidden"); box.innerHTML = ""; return; }
      box.classList.remove("hidden");
      box.innerHTML = '<div class="font-bold" style="color:#0369A1">题型得分率趋势（历次类似卷）</div>'
        + rows.map(r => {
          const last = r.vals[r.vals.length - 1], prev = r.vals[r.vals.length - 2];
          const dt = last - prev;
          const col = dt > 0 ? "#0E7490" : (dt < 0 ? "#B45309" : "#64748B");
          return '<div class="flex items-center justify-between gap-2 text-[11px]"><span class="font-semibold">' + escapeHtml(r.title) + '</span><span class="tabular-nums" style="color:' + col + '">' + r.vals.slice(-4).map(v => v + "%").join(" → ") + '</span></div>';
        }).join("");
    }
    function v52WeekRange(base) {
      const d = new Date(base + "T00:00:00");
      const day = d.getDay() === 0 ? 7 : d.getDay();
      const mon = new Date(d); mon.setDate(d.getDate() - day + 1);
      const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
      const fmt = x => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
      return { start: fmt(mon), end: fmt(sun) };
    }
    function v52BuildWeekly(baseDate) {
      const r = v52WeekRange(baseDate || appState.selectedDate);
      const SUB52 = { math: "数学", signal: "信号", english: "英语", politics: "政治" };
      const lines = ["本周战报（" + r.start + " ~ " + r.end + "）"];
      const ds = Object.keys(appState.exams || {}).filter(d => d >= r.start && d <= r.end).sort();
      const scored = ds.filter(d => Object.keys(appState.exams[d] || {}).some(s => Number(appState.exams[d][s].score) > 0));
      lines.push("① 考卷（" + scored.length + " 天有分）");
      if (!scored.length) lines.push("· 本周还没登记分数");
      scored.forEach(d => {
        const parts = Object.keys(appState.exams[d]).filter(s => Number(appState.exams[d][s].score) > 0).map(s => (SUB52[s] || s) + " " + appState.exams[d][s].score + "分");
        if (parts.length) lines.push("· " + d.slice(5) + "：" + parts.join("，"));
      });
      const mk = (appState.mistakes || []).filter(m => m.date >= r.start && m.date <= r.end);
      const bySub = {};
      mk.forEach(m => { bySub[m.subject] = (bySub[m.subject] || 0) + 1; });
      lines.push("② 新增错题 " + mk.length + " 道" + (mk.length ? "（" + Object.keys(bySub).map(k => k + " " + bySub[k]).join("，") + "）" : ""));
      const rep = (appState.mistakes || []).filter(m => (m.lastDate || m.date) >= r.start && (m.lastDate || m.date) <= r.end && Number(m.repeat) > 1);
      if (rep.length) lines.push("· 重复错 " + rep.length + " 道：" + rep.slice(0, 6).map(m => m.title + "×" + m.repeat).join("；"));
      const rvDays = {};
      let rv = 0;
      Object.keys(appState.reviews || {}).filter(d => d >= r.start && d <= r.end).forEach(d => {
        Object.keys(appState.reviews[d] || {}).forEach(s => {
          const x = appState.reviews[d][s] || {};
          if ((x.knowledge || "").trim() || (x.errors || "").trim() || (x.methods || "").trim()) { rv++; rvDays[d] = 1; }
        });
      });
      lines.push("③ 复盘 " + Object.keys(rvDays).length + " 天 / " + rv + " 科次");
      const ck = Object.keys(appState.checkins || {}).filter(d => d >= r.start && d <= r.end && Object.keys(appState.checkins[d] || {}).some(id => appState.checkins[d][id] && appState.checkins[d][id].done)).length;
      lines.push("④ 打卡 " + ck + " / 7 天");
      return { text: lines.join("\n"), start: r.start, end: r.end };
    }
    function v52Copy(text) {
      const t = String(text || "");
      if (!t) return;
      const fallback = () => {
        const ta = document.createElement("textarea");
        ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        let ok = false;
        try { ok = document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta);
        showToast(ok ? "已复制到剪贴板" : "复制失败，可长按文字手动复制");
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => showToast("已复制到剪贴板")).catch(fallback);
      else fallback();
    }
    function v52RenderTodayPanel() {
      const box = document.getElementById("v52TodayPanel");
      if (!box) return;
      const today = appState.selectedDate;
      let due = [];
      try { srInitAll(); due = srDueList(today); } catch (e) {}
      const wk = v52BuildWeekly(today);
      let b54 = "";
      try {
        const c54 = v54Cfg();
        const od55 = v55Cfg();
        if (c54.clientId && c54.lastBackupDate !== getRealTodayIso()) {
          b54 = '<div class="sm:col-span-2 rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs" style="background:#F0F9FF;border-color:#BAE6FD"><span style="color:#0369A1">今日附件还没备份到 Google Drive</span><button type="button" data-v54-act="connect" class="shrink-0 px-2.5 py-1 rounded-lg text-white font-semibold" style="background:#0284C7">连接并备份</button></div>';
        } else if (od55.clientId && od55.refresh && od55.lastBackupDate !== getRealTodayIso()) {
          b54 = '<div class="sm:col-span-2 rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs" style="background:#F0F9FF;border-color:#BAE6FD"><span style="color:#0369A1">OneDrive 今日还没备份</span><button type="button" data-v55-act="backup" class="shrink-0 px-2.5 py-1 rounded-lg text-white font-semibold" style="background:#0284C7">立即备份</button></div>';
        } else if (od55.clientId && !od55.refresh) {
          b54 = '<div class="sm:col-span-2 rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs" style="background:#FFFBEB;border-color:#FDE68A"><span style="color:#92400E">OneDrive 授权已失效，需重新连接</span><button type="button" data-v55-act="connect" class="shrink-0 px-2.5 py-1 rounded-lg text-white font-semibold" style="background:#F59E0B">重新连接</button></div>';
        }
      } catch (e) {}
      const dueHtml = due.length
        ? due.slice(0, 3).map(m => '<div class="text-[11px] truncate font-medium" style="color:#334155">' + escapeHtml(m.subject) + ' · ' + escapeHtml(m.title || m.source || "") + (Number(m.repeat) > 1 ? '（错' + m.repeat + '次）' : '') + '</div>').join("")
        : '<div class="text-[11px]" style="color:#64748B">今日没有到期错题，新错题次日自动入队。</div>';
      box.classList.remove("hidden");
      box.className = "grid grid-cols-1 gap-3";
      box.innerHTML = b54 + '<div class="rounded-2xl border p-3.5 space-y-2" style="background:#F0F9FF;border-color:#BAE6FD">'
        + '<div class="flex items-center justify-between gap-2"><div class="text-xs font-bold" style="color:#0369A1">今日待复习错题' + (due.length ? ' <span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold" style="background:#0EA5E9;color:#fff">' + due.length + '</span>' : '') + '</div>'
        + '<button type="button" data-v52-act="review" class="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-lg" style="background:#0EA5E9;color:#fff">去复习</button></div>'
        + dueHtml + '</div>';
      const wkHost = document.getElementById("v100WeeklyCard");
      if (wkHost) {
        wkHost.innerHTML = '<div class="rounded-2xl border p-4 space-y-2.5 shadow-sm" style="background:#FFFBEB;border-color:#FDE68A">'
          + '<div class="flex flex-wrap items-center justify-between gap-2"><div class="text-sm font-bold" style="color:#92400E">📊 本周战报（文字复盘版 · ' + wk.start.slice(5) + ' ~ ' + wk.end.slice(5) + '）</div>'
          + '<div class="flex items-center gap-1.5"><button type="button" data-v52-act="weekly" class="text-xs font-semibold px-3 py-1.5 rounded-lg" style="background:#F59E0B;color:#fff">生成本周战报</button>'
          + '<button type="button" data-v52-act="weekly-copy" class="text-xs font-semibold px-3 py-1.5 rounded-lg" style="background:#fff;color:#92400E;border:1px solid #FDE68A">复制战报</button></div></div>'
          + '<pre id="v52ReportBox" class="hidden whitespace-pre-wrap text-xs leading-relaxed max-h-72 overflow-y-auto rounded-lg bg-white/90 border p-3" style="color:#475569;border-color:#FDE68A"></pre>'
          + '</div>';
      }
      try { v52RenderBias(); } catch (e) {}
    }
    async function v37AiGrade() {
      const cfg = aiGetCfg();
      const st = document.getElementById("aiGradeStatus");
      if (!cfg.endpoint || !cfg.key || !cfg.model) { st.textContent = "请先展开下方「接口配置」填写并保存"; return; }
      const examKey = `${activeSheetCtx.date}__${activeSheetCtx.subject}`;
      const files = await getExamFiles(examKey);
      const mine = files.filter(f => f.category === "我的手写答题卡" && (f.mime || "").startsWith("image"));
      if (!mine.length) { st.textContent = "请先在「我的答题卡」栏上传手写拍照图片"; return; }
      const paper = files.filter(f => f.category === "试卷原题" && (f.mime || "").startsWith("image"));
      const rec = SCHEDULE_MAP[activeSheetCtx.date];
      const task = rec ? rec.tasks.find(t => t.id === activeSheetCtx.subject) : null;
      const aiStdText = (appState.exams[activeSheetCtx.date] && appState.exams[activeSheetCtx.date][activeSheetCtx.subject] && appState.exams[activeSheetCtx.date][activeSheetCtx.subject].aiAnswerText) || "";
      const built = v38BuildGradeContent(activeSheetCtx.subject, task && task.title, files, aiStdText);
      const content = built.content;
      st.textContent = "批改中…（约30-60秒，勿关弹窗）";
      try {
        const bsize52 = 2;
        const batchEl52 = document.getElementById("v52Batch");
        const batch52 = mine.length > bsize52 && (!batchEl52 || batchEl52.checked);
        let text = "";
        if (batch52) {
          const chunks52 = [];
          for (let i = 0; i < mine.length; i += bsize52) chunks52.push(mine.slice(i, i + bsize52));
          for (let b = 0; b < chunks52.length; b++) {
            st.textContent = "分批批改中…第 " + (b + 1) + "/" + chunks52.length + " 批（共 " + mine.length + " 页）";
            const filesB52 = files.filter(f => f.category !== "我的手写答题卡").concat(chunks52[b]);
            const builtB52 = v38BuildGradeContent(activeSheetCtx.subject, task && task.title, filesB52, aiStdText);
            const contentB52 = builtB52.content.concat([{ type: "text", text: "本次只批我的答题卡第 " + (b * bsize52 + 1) + "-" + Math.min(mine.length, (b + 1) * bsize52) + " 页（共 " + mine.length + " 页）。只输出这些页上出现的题号，其他题号不要写。" }]);
            const respB52 = await v51FetchRetry(cfg.endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.key },
              body: JSON.stringify({ model: cfg.model, messages: [{ role: "user", content: contentB52 }], max_tokens: 4096 })
            }, st);
            if (!respB52.ok) {
              const bodyB52 = await respB52.text();
              const sgB52 = v45SuggestModel(bodyB52);
              if (respB52.status === 404 && sgB52) {
                aiSetCfg({ provider: cfg.provider, endpoint: cfg.endpoint, model: sgB52, key: cfg.key });
                throw new Error("模型 " + cfg.model + " 已下线，已自动切到 " + sgB52 + "，请再点一次「一键AI批改」");
              }
              throw new Error("HTTP " + respB52.status + "（第 " + (b + 1) + " 批）" + bodyB52.slice(0, 140));
            }
            const jB52 = await respB52.json();
            const tB52 = (jB52.choices && jB52.choices[0] && jB52.choices[0].message && jB52.choices[0].message.content) || "";
            if (!tB52) throw new Error("第 " + (b + 1) + " 批返回空内容，换模型再试");
            text += (text ? "\n\n" : "") + "【第" + (b + 1) + "/" + chunks52.length + "批】\n" + tB52;
            try { v49ApplyScores(true, tB52); } catch (e) {}
          }
        } else {
          const resp = await v51FetchRetry(cfg.endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.key },
            body: JSON.stringify({ model: cfg.model, messages: [{ role: "user", content }], max_tokens: 8192 })
          }, st);
          if (!resp.ok) {
            const body = await resp.text();
            const sg = v45SuggestModel(body);
            if (resp.status === 404 && sg) {
              aiSetCfg({ provider: cfg.provider, endpoint: cfg.endpoint, model: sg, key: cfg.key });
              throw new Error("模型 " + cfg.model + " 已下线，已自动切到 " + sg + "，请再点一次「一键AI批改」");
            }
            throw new Error("HTTP " + resp.status + " " + body.slice(0, 160));
          }
          const j = await resp.json();
          text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "";
        }
        if (!text) throw new Error("接口返回空内容（可能被思考占满 token 或被安全过滤），换 gemini-2.5-pro 或 gemini-3.1-pro-preview 再试");
        v37LastReport = text;
        const repEl = document.getElementById("aiGradeReport");
        repEl.textContent = text;
        repEl.classList.remove("hidden");
        document.getElementById("btnAiApply").classList.remove("hidden");
        document.getElementById("btnV49Grid").classList.remove("hidden");
        document.getElementById("btnV49Wrong").classList.remove("hidden");
        let n49 = 0;
        try { n49 = v49ApplyScores(true, text); } catch (e) {}
        if (!n49) {
          st.textContent = "格式未解析，正在让 AI 按标准格式重出一次…";
          try {
            const bp50 = getSheetBlueprint(activeSheetCtx.subject);
            const obj50 = bp50.sections.filter(s => s.type === "toggle").reduce((a, s) => a.concat(Array.from({ length: s.count }, (_, i) => s.startNo + i)), []);
            const big50 = bp50.sections.filter(s => s.type === "score").reduce((a, s) => a.concat(s.items.map(it => String(it.no))), []);
            const strict50 = "这是我给你的批改说明。请只按下面三段重新输出，不要任何其他文字、不要表格、不要加粗：\n【逐题】\n"
              + obj50.map(n => n + ":对").join("\n") + (obj50.length && big50.length ? "\n" : "") + big50.map(n => n + ":0").join("\n")
              + "\n（客观题把 对 改成 错 表示我做错；主观题把 0 换成实得分）\n【扣分点】\n"
              + big50.map(n => n + ": 一句扣分说明").join("\n") + "\n【错题】\n题号: 错因与正解；没有就写 无\n\n原批改内容：\n"
              + String(text).slice(0, 6000);
            const r250 = await fetch(cfg.endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.key },
              body: JSON.stringify({ model: cfg.model, messages: [{ role: "user", content: strict50 }], max_tokens: 2000 })
            });
            if (r250.ok) {
              const j250 = await r250.json();
              const t250 = (j250.choices && j250.choices[0] && j250.choices[0].message && j250.choices[0].message.content) || "";
              if (t250) {
                const n250 = v49ApplyScores(true, t250);
                if (n250) {
                  v37LastReport = text + "\n\n【AI 逐题速览】\n" + t250;
                  repEl.textContent = v37LastReport;
                  n49 = n250;
                }
              }
            }
          } catch (e) {}
        }
        try { v50RenderLoss(); } catch (e) {}
        try { v51StoreReport(v37LastReport); } catch (e) {}
        try { v51UpdateButtons(); } catch (e) {}
        st.textContent = n49 ? `批改完成，已回填 ${n49} 题（核对后可点「填入总分与总结」）` : "批改完成，但报告没解析到逐题分数：请手填，或换 gemini-3.1-pro-preview 再批一次";
      } catch (err) {
        const msg51 = String(err.message || "");
        const quota51 = /429|quota|exhaust|RESOURCE|rate limit/i.test(msg51);
        st.textContent = quota51
          ? "今日免费额度可能用完或被限流：" + msg51.slice(0, 120) + "（明天再批，或换一个 Key / 换 gemini-3-flash-preview）"
          : "批改失败：" + msg51 + "（网络/CORS受限时可改用「复制AI答题卡提示词」）";
      }
    }
    function v37ApplyReport() {
      const m = /总分[：:]\s*(\d+(?:\.\d+)?)/.exec(v37LastReport || "");
      const d = activeSheetCtx.date, sub = activeSheetCtx.subject;
      if (!d) return;
      if (!appState.exams[d]) appState.exams[d] = {};
      const prev = appState.exams[d][sub] || { corrected: false, slot: appState.timer.presetSlot, note: "" };
      const bp = getSheetBlueprint(sub);
      const score = m ? Math.min(bp.maxScore, Number(m[1])) : prev.score;
      appState.exams[d][sub] = { ...prev, score, corrected: true, aiReport: v37LastReport };
      saveState();
      document.getElementById("examRecordDate").value = d;
      document.getElementById("examRecordSubject").value = sub;
      syncExamFormFields();
      renderExamList();
      showToast(m ? `AI批改总分 ${score} 已填入，总结已存档` : "总结已存档（未识别到总分行，请手动填分）");
    }
    function renderSheetGrid() {
      const sub = activeSheetCtx.subject;
      const bp = getSheetBlueprint(sub);
      const draft = activeSheetCtx.draft || {};
      const total = computeSheetTotal(sub, draft);
      const pct = ((total / bp.maxScore) * 100).toFixed(1);
      document.getElementById("sheetAutoScorePill").textContent = `${total} / ${bp.maxScore} (${pct}%)`;

      const panel = document.getElementById("panelSheetGrid");
      panel.innerHTML = bp.sections.map(sec => {
        if (sec.type === "toggle") {
          const btns = [];
          for (let i = 0; i < sec.count; i++) {
            const no = sec.startNo + i;
            const k = `${sec.key}_${no}`;
            const val = draft[k]; // true = right, false = wrong, undefined = unset
            const cls = val === true
              ? "bg-amber-50 border-amber-400 text-amber-800"
              : val === false
                ? "bg-red-50 border-red-300 text-[#B91C1C]"
                : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50";
            const mark = val === true ? `✓ +${sec.pts}` : val === false ? "× 0分" : "未判";
            btns.push(`
              <button type="button" data-sheet-toggle="${k}" class="p-2 rounded-xl border ${cls} text-center transition">
                <div class="text-xs font-bold tabular-nums">第${no}题</div>
                <div class="text-[11px] font-semibold mt-0.5">${mark}</div>
              </button>
            `);
          }
          return `
            <div class="rounded-2xl border border-slate-200/80 p-3.5 bg-[#F6F8FB]/60 space-y-2.5">
              <div class="text-xs font-bold text-[#78350F]">${sec.title} <span class="font-normal text-slate-400">（点击题号循环切换：未判 → ✓满分 → ×0分）</span></div>
              <div class="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-8 gap-2">${btns.join("")}</div>
            </div>
          `;
        } else {
          const rows = sec.items.map(it => {
            const k = `${sec.key}_${it.no}`;
            const nk = `${k}_note`;
            const val = draft[k] !== undefined && draft[k] !== null ? draft[k] : "";
            const noteVal = draft[nk] || "";
            const aiVal52 = activeSheetCtx.aiSnap ? activeSheetCtx.aiSnap[k] : undefined;
            const aiHint52 = (aiVal52 === undefined || aiVal52 === null || String(aiVal52) === "") ? "" : `<div class="text-[10px] mt-0.5 font-semibold" style="color:#0E7490">AI ${escapeHtml(String(aiVal52))}</div>`;
            return `
              <div class="grid grid-cols-12 gap-2 items-center bg-white rounded-xl border border-slate-200/80 p-2.5">
                <div class="col-span-3 sm:col-span-2 text-xs font-bold text-[#78350F] tabular-nums">第 ${it.no} 题 <span class="text-[10px] font-normal text-slate-400">/${it.max}分</span></div>
                <div class="col-span-4 sm:col-span-3">
                  <input type="number" min="0" max="${it.max}" step="0.5" data-sheet-score="${k}" value="${escapeHtml(val)}" placeholder="实得分"
                    class="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-[#78350F] tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#78350F]" />
                  ${aiHint52}
                </div>
                <div class="col-span-5 sm:col-span-7">
                  <input type="text" data-sheet-note="${nk}" value="${escapeHtml(noteVal)}" placeholder="扣分点/规范备注（如漏写+C、ROC、前缀）"
                    class="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#78350F]" />
                </div>
              </div>
            `;
          }).join("");
          return `
            <div class="rounded-2xl border border-slate-200/80 p-3.5 bg-[#F6F8FB]/60 space-y-2">
              <div class="text-xs font-bold text-[#78350F]">${sec.title}</div>
              <div class="space-y-2">${rows}</div>
            </div>
          `;
        }
      }).join("");
      try { v52RenderTrend(); } catch (e) {}
    }

    function buildFileCardHtml(f, compact = false) {
      const isPdf = f.mime === "application/pdf";
      const hCls = compact ? "h-44" : "h-36";
      const previewHtml = isPdf
        ? `<div class="${hCls} rounded-xl bg-red-50 border border-red-100 flex flex-col items-center justify-center text-[#B91C1C] gap-1.5 cursor-pointer" data-viewer-id="${f.id}"><i data-lucide="file-text" class="w-8 h-8"></i><span class="text-xs font-semibold">PDF 文档（点击预览）</span></div>`
        : `<img src="${f.dataUrl}" alt="${escapeHtml(f.name)}" class="${hCls} w-full object-contain rounded-xl border border-slate-200 bg-white cursor-pointer" data-viewer-id="${f.id}" />`;
      return `
        <div class="rounded-xl border border-slate-200/80 bg-white p-2 flex flex-col justify-between gap-1.5 shadow-xs">
          <div>
            ${previewHtml}
            <div class="mt-1.5 flex items-center justify-between gap-1.5">
              <span class="px-2 py-0.5 rounded-md bg-slate-100 text-[#78350F] text-[10px] font-semibold shrink-0">${escapeHtml(f.category || "试卷")}</span>
              <span class="text-[11px] text-slate-500 truncate">${escapeHtml(f.name)}</span>
            </div>
          </div>
          <div class="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <button type="button" data-viewer-id="${f.id}" class="flex-1 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#78350F]">大图查看</button>
            <button type="button" data-del-file="${f.id}" class="px-2.5 py-1 rounded-lg hover:bg-red-50 text-xs text-slate-400 hover:text-[#B91C1C]">删除</button>
          </div>
        </div>
      `;
    }

    async function renderSheetFilesGallery() {
      const key = `${activeSheetCtx.date}__${activeSheetCtx.subject}`;
      const files = await getExamFiles(key);
      document.getElementById("sheetFileCount").textContent = files.length;

      const myFiles = files.filter(f => f.category === "我的手写答题卡" || f.category === "手写答题卡");
      const aiFiles = files.filter(f => f.category === "AI标准答题卡");
      const otherFiles = files.filter(f => !myFiles.includes(f) && !aiFiles.includes(f));

      const myBox = document.getElementById("mySheetGallery");
      myBox.innerHTML = myFiles.length
        ? myFiles.map(f => buildFileCardHtml(f, true)).join("")
        : `<div class="py-8 text-center text-xs text-slate-400 rounded-xl border border-dashed border-blue-200 bg-white/70">尚未上传你写的答题卡，点右上角「+ 上传我的答题卡」添加照片或 PDF</div>`;

      const aiBox = document.getElementById("aiSheetGallery");
      aiBox.innerHTML = aiFiles.length
        ? aiFiles.map(f => buildFileCardHtml(f, true)).join("")
        : `<div class="py-6 text-center text-xs text-slate-400 rounded-xl border border-dashed border-cyan-200 bg-white/70">尚未上传 AI 答题卡图片/PDF，点右上角上传，或在下方粘贴文字版解答</div>`;

      const shownOther = v42FilesFilter ? otherFiles.filter(f => f.category === v42FilesFilter) : otherFiles;
      const gallery = document.getElementById("sheetFilesGallery");
      gallery.innerHTML = shownOther.length
        ? shownOther.map(f => buildFileCardHtml(f, false)).join("")
        : `<div class="col-span-full py-5 text-center text-xs text-slate-400">${v42FilesFilter ? "本场暂无「" + v42FilesFilter + "」附件" : "暂无试卷原题或批改订正稿附件"}</div>`;
      v42RenderFilesFilterBar();

      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    async function handleUploadExamFiles(fileList, category) {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;
      const examKey = `${activeSheetCtx.date}__${activeSheetCtx.subject}`;
      showToast(`正在处理 ${files.length} 个${category}文件...`);
      const enhEl49 = document.getElementById("v49Enhance");
      let lowQ49 = 0;
      for (const file of files) {
        try {
          const isImg = file.type && file.type.startsWith("image/");
          const useEnh49 = isImg && category === "我的手写答题卡" && (!enhEl49 || enhEl49.checked);
          if (isImg && category === "我的手写答题卡") {
            try { const q49 = await v50CheckSharpness(file); if (q49 && (q49.blurry || q49.small)) lowQ49++; } catch (e) {}
          }
          const dataUrl = isImg ? (useEnh49 ? await v49EnhanceImage(file) : await compressImageToDataUrl(file)) : await readFileAsDataUrl(file);
          await putExamFile({
            id: "f_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            examKey,
            name: file.name,
            mime: isImg ? "image/jpeg" : (file.type || "application/pdf"),
            category,
            createdAt: new Date().toISOString(),
            dataUrl
          });
        } catch (err) {
          showToast(`文件 ${file.name} 保存失败`);
        }
      }
      await renderSheetFilesGallery();
      showToast(`${category}已保存，可左右并排对照查看！`);
      if (lowQ49) setTimeout(() => showToast(`提示：有 ${lowQ49} 张偏模糊或分辨率偏低，重拍会比增强更准（已保存）`), 1500);
    }

    function switchSheetTab(tab) {
      activeSheetCtx.tab = tab;
      const isGrid = tab === "grid";
      document.getElementById("panelSheetGrid").classList.toggle("hidden", !isGrid);
      document.getElementById("panelSheetFiles").classList.toggle("hidden", isGrid);
      document.getElementById("tabSheetGrid").className = isGrid
        ? "px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#78350F] text-white transition"
        : "px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition";
      document.getElementById("tabSheetFiles").className = !isGrid
        ? "px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#78350F] text-white transition"
        : "px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition";
    }

    async function openExamSheetModal(dateStr, sub, v42Tab, v42Cat) {
      const safeSub = ["math", "signal", "english", "politics"].includes(sub) ? sub : "math";
      activeSheetCtx.date = dateStr;
      activeSheetCtx.subject = safeSub;
      v42FilesFilter = v42Cat || "";
      const existing = (appState.exams[dateStr] && appState.exams[dateStr][safeSub] && appState.exams[dateStr][safeSub].sheet) || {};
      activeSheetCtx.draft = JSON.parse(JSON.stringify(existing));
      activeSheetCtx.aiSnap = JSON.parse(JSON.stringify(existing.aiSheet || {}));

      const _dynMax = getExamMaxScore(safeSub, dateStr); const subName = safeSub === "math" ? `考研数学（数二 ${_dynMax}分）` : safeSub === "signal" ? `西大844信号与系统（${_dynMax}分）` : safeSub === "english" ? "考研英语（100分）" : "考研政治（100分）";
      const rec = SCHEDULE_MAP[dateStr];
      const task = rec ? rec.tasks.find(t => t.id === safeSub) : null;
      const v58i = v58Info(dateStr, safeSub);
      document.getElementById("sheetModalTitle").textContent = `${dateStr} · ${subName} 完整答题卡` + (v58i ? ` · ${v58Short(v58i)}` : "");
      document.getElementById("sheetModalSub").textContent = task ? task.title : "可记录逐题得分并上传试卷/手写答题卡原件";

      const aiText = (appState.exams[dateStr] && appState.exams[dateStr][safeSub] && appState.exams[dateStr][safeSub].aiAnswerText) || "";
      document.getElementById("aiSheetTextBox").value = aiText;
      const cfg37 = aiGetCfg();
      const prov39 = AI_PROVIDERS[cfg37.provider] ? cfg37.provider : "ark";
      document.getElementById("aiApiProvider").value = prov39;
      document.getElementById("aiApiEndpoint").value = cfg37.endpoint || AI_PROVIDERS.ark.endpoint;
      document.getElementById("aiApiModel").value = cfg37.model || "";
      document.getElementById("aiApiKey").value = cfg37.key || "";
      v39ApplyProvider(prov39, false);
      V44_MODELS = v44LoadModels();
      v44RenderChips();
      const rep37 = (appState.exams[dateStr] && appState.exams[dateStr][safeSub] && appState.exams[dateStr][safeSub].aiReport) || "";
      const repEl37 = document.getElementById("aiGradeReport");
      repEl37.textContent = rep37;
      repEl37.classList.toggle("hidden", !rep37);
      document.getElementById("btnAiApply").classList.toggle("hidden", !rep37);
      document.getElementById("btnV49Grid").classList.toggle("hidden", !rep37);
      document.getElementById("btnV49Wrong").classList.toggle("hidden", !rep37);
      if (rep37) v37LastReport = rep37;
      try { v51UpdateButtons(); } catch (e) {}
      try { v52RenderBias(); } catch (e) {}
      document.getElementById("aiGradeStatus").textContent = "";
      if (typeof v38UpdateAssetCounts === "function") v38UpdateAssetCounts();
      v42FilesFilter = v42Cat || "";
      switchSheetTab(v42Tab === "files" ? "files" : "grid");
      renderSheetGrid();
      try { v50RenderLoss(); } catch (e) {}
      document.getElementById("examSheetModal").classList.remove("hidden");
      await renderSheetFilesGallery();
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    // ==================== EXAM ANTI-LOSS CHECKLIST ====================
    const CHECKLIST_KEY = "kaoyan28_exam_checklist_v1";
    function loadChecklistState() {
      try {
        const raw = localStorage.getItem(CHECKLIST_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch (e) { return {}; }
    }
    let examChecklistState = loadChecklistState();
    function saveChecklistState() {
      safeLocalStorageSet(CHECKLIST_KEY, JSON.stringify(examChecklistState), "考场自查清单");
    }

    function renderExamChecklist() {
      const grid = document.getElementById("examChecklistGrid");
      if (!grid) return;
      let checkedCount = 0;
      grid.innerHTML = EXAM_CHECKLIST_ITEMS.map((txt, idx) => {
        const isOn = Boolean(examChecklistState[idx]);
        if (isOn) checkedCount += 1;
        return `
          <label class="flex items-start gap-2 p-2.5 rounded-xl border ${isOn ? "bg-amber-50/70 border-amber-300 text-amber-900" : "bg-[#F6F8FB] border-slate-200/70 text-slate-700"} cursor-pointer transition">
            <input type="checkbox" data-exam-check="${idx}" ${isOn ? "checked" : ""} class="mt-0.5 w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 shrink-0" />
            <span class="leading-relaxed ${isOn ? "line-through opacity-75" : ""}">${escapeHtml(txt)}</span>
          </label>
        `;
      }).join("");
      const badge = document.getElementById("examCheckProgress");
      if (badge) {
        badge.textContent = checkedCount === EXAM_CHECKLIST_ITEMS.length ? "✓ 6 / 6 核查完毕" : `${checkedCount} / ${EXAM_CHECKLIST_ITEMS.length}`;
        badge.className = checkedCount === EXAM_CHECKLIST_ITEMS.length
          ? "px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold tabular-nums"
          : "px-2.5 py-0.5 rounded-full bg-amber-50 text-[#B45309] text-xs font-semibold tabular-nums";
      }
    }

