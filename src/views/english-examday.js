/* 28考研打卡 · v208 等价重构模块: src/views/english-examday.js (原 index.html L9884-L13061) */
    // ==================== NEW FEATURES: LOSS ANALYSIS, MASTERY MATRIX, SUBJECT REVIEWS, LOCAL REPO, WEEKLY REPORT, DARK MODE & PWA SW ====================
    const THEME_STORAGE_KEY = "kaoyan28_theme_v1";
    let subReviewSearchQuery = "";
    let subRepoCategoryFilter = "all";
    let subRepoSearchQuery = "";
    let matrixEditMode = false;

    const MATRIX_STATES = [
      { label: "未开始", short: "未开始", cls: "matrix-cell-0", icon: "○" },
      { label: "一刷", short: "一刷", cls: "matrix-cell-1", icon: "◐" },
      { label: "二刷", short: "二刷", cls: "matrix-cell-2", icon: "◑" },
      { label: "已通关", short: "已通关", cls: "matrix-cell-3", icon: "✓" }
    ];

    function buildDefaultMasteryMatrix() {
      const yearsMath = [];
      for (let y = 2010; y <= 2026; y++) yearsMath.push({ id: `m_${y}`, label: `${y}真题`, state: 0 });
      ["660题", "880题", "严选题", "李林6套卷", "李林4套卷", "张宇8套卷"].forEach((t, i) =>
        yearsMath.push({ id: `m_ext_${i}`, label: t, state: 0 })
      );

      const yearsSig = [];
      for (let y = 2012; y <= 2026; y++) yearsSig.push({ id: `s_${y}`, label: `844·${y}`, state: 0 });
      ["连续时域/卷积", "傅里叶变换", "拉普拉斯变换", "离散Z变换", "状态变量分析", "冲刺模拟卷"].forEach((t, i) =>
        yearsSig.push({ id: `s_ext_${i}`, label: t, state: 0 })
      );

      const yearsEng = [];
      for (let y = 2010; y <= 2026; y++) yearsEng.push({ id: `e_${y}`, label: `${y}真题`, state: 0 });
      ["小作文模板", "大作文模板", "新题型专项", "翻译专项"].forEach((t, i) =>
        yearsEng.push({ id: `e_ext_${i}`, label: t, state: 0 })
      );

      const polItems = ["肖1000题·马原", "肖1000题·毛中特", "肖1000题·史纲", "肖1000题·思法", "腿姐背诵手册"];
      for (let i = 1; i <= 8; i++) polItems.push(`肖八·卷${i}`);
      for (let i = 1; i <= 4; i++) polItems.push(`肖四·卷${i}`);
      const yearsPol = polItems.map((t, i) => ({ id: `p_${i}`, label: t, state: 0 }));

      return { math: yearsMath, signal: yearsSig, english: yearsEng, politics: yearsPol };
    }

    function ensureMasteryMatrix() {
      if (!appState.masteryMatrix || typeof appState.masteryMatrix !== "object") {
        appState.masteryMatrix = buildDefaultMasteryMatrix();
      } else {
        const defs = buildDefaultMasteryMatrix();
        SUBJECT_HUB_ORDER.forEach((subId) => {
          if (!Array.isArray(appState.masteryMatrix[subId])) {
            appState.masteryMatrix[subId] = defs[subId];
          }
        });
      }
      return appState.masteryMatrix;
    }

    // 1) Per-Question-Type Loss Analysis
    function computeSubjectLossAnalysis(subId) {
      const bp = getSheetBlueprint(subId);
      const entries = getSubjectExamEntries(subId).filter((e) => e.sheet && Object.keys(e.sheet).length > 0);
      if (entries.length === 0) return null;

      const stats = bp.sections.map((sec) => {
        const secMax = sec.type === "toggle" ? sec.count * sec.pts : sec.items.reduce((s, it) => s + it.max, 0);
        let sumEarned = 0;
        entries.forEach((e) => {
          const draft = e.sheet || {};
          if (sec.type === "toggle") {
            for (let i = 0; i < sec.count; i++) {
              if (draft[`${sec.key}_${sec.startNo + i}`] === true) sumEarned += sec.pts;
            }
          } else {
            sec.items.forEach((it) => {
              const v = Number(draft[`${sec.key}_${it.no}`]);
              if (!isNaN(v) && v > 0) sumEarned += Math.min(it.max, v);
            });
          }
        });
        const avgEarned = sumEarned / entries.length;
        const avgLost = Math.max(0, secMax - avgEarned);
        const rate = secMax > 0 ? (avgEarned / secMax) * 100 : 0;
        return {
          key: sec.key,
          title: sec.title.split("（")[0],
          fullTitle: sec.title,
          secMax,
          avgEarned: Math.round(avgEarned * 10) / 10,
          avgLost: Math.round(avgLost * 10) / 10,
          rate: Math.round(rate * 10) / 10
        };
      });

      const worst = stats.slice().sort((a, b) => b.avgLost - a.avgLost)[0];
      return { count: entries.length, stats, worst };
    }

    function buildSubLossAnalysisHtml(meta, eList) {
      const analysis = computeSubjectLossAnalysis(meta.id);
      if (!analysis) {
        return `
          <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-[#78350F]">📉 逐题丢分结构分析</h4>
              <span class="text-[11px] text-slate-400">待录入答题卡细项</span>
            </div>
            <p class="text-xs text-slate-500 mt-1.5">在任意一场试卷中点击「📋 答题卡 / 试卷原件」填写逐题对错或得分后，系统将自动统计各题型的平均得分率与场均丢分，精准定位提分突破口。</p>
          </div>
        `;
      }
      const rowsHtml = analysis.stats.map((st) => {
        const barColor = st.rate >= 85 ? "bg-amber-500" : st.rate >= 70 ? "bg-amber-500" : "bg-red-500";
        const isWorst = analysis.worst && analysis.worst.key === st.key && st.avgLost > 0;
        return `
          <div class="p-3 rounded-xl border ${isWorst ? "border-red-200 bg-red-50/40" : "border-slate-200 bg-slate-50/40"} space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-1.5 font-semibold text-slate-800">
                <span>${escapeHtml(st.title)}</span>
                ${isWorst ? '<span class="px-1.5 py-0.5 rounded bg-red-100 text-[#B91C1C] text-[10px] font-bold">最大丢分项</span>' : ""}
              </div>
              <div class="flex items-center gap-3 tabular-nums text-[11px]">
                <span class="text-slate-600">均分 <b class="text-slate-800">${st.avgEarned}</b>/${st.secMax}</span>
                <span class="font-bold ${st.rate >= 85 ? "text-amber-700" : st.rate >= 70 ? "text-amber-700" : "text-[#B91C1C]"}">得分率 ${st.rate}%</span>
                <span class="font-bold text-[#B91C1C]">场均丢 ${st.avgLost} 分</span>
              </div>
            </div>
            <div class="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div class="h-full rounded-full ${barColor}" style="width:${Math.min(100, st.rate)}%"></div>
            </div>
          </div>
        `;
      }).join("");

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-sm font-bold text-[#78350F]">📉 逐题丢分结构分析（基于 ${analysis.count} 场已填答题卡）</h4>
              <p class="text-[11px] text-slate-500">自动汇总各题型平均得分率与场均丢分，优先攻克红标最大丢分项</p>
            </div>
            ${analysis.worst && analysis.worst.avgLost > 0 ? `<span class="px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-[#B91C1C] text-[11px] font-bold">优先提分：${escapeHtml(analysis.worst.title)}（场均-${analysis.worst.avgLost}分）</span>` : ""}
          </div>
          <div class="space-y-2">${rowsHtml}</div>
        </div>
      `;
    }

    // 2) Mastery Matrix (4-state cycling + custom add/delete + sync)
    function buildSubMatrixHtml(meta, compact = false) {
      const matrix = ensureMasteryMatrix();
      const items = matrix[meta.id] || [];
      const counts = [0, 0, 0, 0];
      items.forEach((it) => { counts[Math.min(3, Math.max(0, Number(it.state) || 0))]++; });
      const pct = items.length ? Math.round((counts[3] / items.length) * 100) : 0;

      const cellsHtml = items.map((it) => {
        const st = MATRIX_STATES[Math.min(3, Math.max(0, Number(it.state) || 0))];
        return `
          <div class="relative group">
            <button type="button" data-matrix-toggle="${escapeHtml(it.id)}"
              class="w-full text-left px-2.5 py-2 rounded-xl border transition hover:shadow-xs ${st.cls}">
              <div class="flex items-center justify-between gap-1">
                <span class="text-xs font-bold truncate">${escapeHtml(it.label)}</span>
                <span class="text-xs font-bold shrink-0">${st.icon}</span>
              </div>
              <div class="text-[10px] opacity-80 mt-0.5">${st.short}</div>
            </button>
            ${matrixEditMode ? `<button type="button" data-matrix-del="${escapeHtml(it.id)}" class="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow" title="删除格子">×</button>` : ""}
          </div>
        `;
      }).join("");

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-sm font-bold text-[#78350F]">🎯 ${meta.short} · 历年真题 / 资料通关矩阵</h4>
              <p class="text-[11px] text-slate-500">点击格子循环切换：○未开始 → ◐一刷 → ◑二刷 → ✓已通关（自动同步至本地与 Gist）</p>
            </div>
            <div class="flex items-center gap-2 text-[11px] font-semibold tabular-nums">
              <span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">已通关 ${counts[3]}/${items.length}（${pct}%）</span>
              <span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">二刷 ${counts[2]}</span>
              <span class="px-2 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8]">一刷 ${counts[1]}</span>
            </div>
          </div>
          <div class="h-2 w-full rounded-full bg-slate-100 overflow-hidden flex">
            <div class="h-full bg-amber-500 transition-all" style="width:${items.length ? (counts[3] / items.length) * 100 : 0}%"></div>
            <div class="h-full bg-amber-400 transition-all" style="width:${items.length ? (counts[2] / items.length) * 100 : 0}%"></div>
            <div class="h-full bg-blue-400 transition-all" style="width:${items.length ? (counts[1] / items.length) * 100 : 0}%"></div>
          </div>
          <div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">${cellsHtml}</div>
          <div class="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <input id="matrixAddInput" type="text" placeholder="新增自定义真题/资料格子（如：合工大超越卷一）" class="flex-1 min-w-[180px] rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs" />
            <button type="button" id="btnMatrixAdd" class="px-3 py-1.5 rounded-lg bg-[#78350F] hover:bg-[#451A03] text-white text-xs font-semibold">+ 添加格子</button>
            <button type="button" id="btnMatrixEditToggle" class="px-3 py-1.5 rounded-lg border border-slate-200 ${matrixEditMode ? "bg-red-50 text-[#B91C1C] border-red-200" : "bg-white text-slate-600 hover:bg-slate-50"} text-xs font-semibold">${matrixEditMode ? "完成编辑" : "管理/删除格子"}</button>
          </div>
        </div>
      `;
    }

    // 3) Subject Daily 3-Column Reviews Archive & Pitfall Handbook Copy
    function getSubjectReviewArchive(meta) {
      const list = [];
      Object.keys(appState.reviews || {}).sort().reverse().forEach((dateStr) => {
        const dayObj = appState.reviews[dateStr];
        if (!dayObj) return;
        const rev = dayObj[meta.mistakeKey];
        if (!rev) return;
        const k = (rev.knowledge || "").trim();
        const e = (rev.errors || "").trim();
        const m = (rev.methods || "").trim();
        if (k || e || m) {
          list.push({ date: dateStr, knowledge: k, errors: e, methods: m });
        }
      });
      return list;
    }

    function buildSubReviewsHtml(meta, compact = false) {
      const allList = getSubjectReviewArchive(meta);
      const q = (subReviewSearchQuery || "").trim().toLowerCase();
      const filtered = q
        ? allList.filter((r) => (r.date + " " + r.knowledge + " " + r.errors + " " + r.methods).toLowerCase().includes(q))
        : allList;
      const shown = compact ? filtered.slice(0, 5) : filtered;

      const listHtml = shown.length ? shown.map((r) => `
        <div class="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-[#78350F] tabular-nums">${r.date}</span>
            <button type="button" data-sub-jump="${r.date}" class="text-[11px] font-semibold text-[#2563EB] hover:underline">跳转当天编辑 →</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            <div class="rounded-lg bg-white border border-slate-200/80 p-2.5">
              <div class="text-[10px] font-bold text-blue-700 mb-1">📘 核心知识点 / 做了什么</div>
              <div class="text-slate-700 whitespace-pre-wrap">${r.knowledge ? escapeHtml(r.knowledge) : '<span class="text-slate-400">—</span>'}</div>
            </div>
            <div class="rounded-lg bg-white border border-red-100 p-2.5">
              <div class="text-[10px] font-bold text-[#B91C1C] mb-1">⚠️ 卡点 / 错因避坑</div>
              <div class="text-slate-700 whitespace-pre-wrap">${r.errors ? escapeHtml(r.errors) : '<span class="text-slate-400">—</span>'}</div>
            </div>
            <div class="rounded-lg bg-white border border-amber-100 p-2.5">
              <div class="text-[10px] font-bold text-amber-700 mb-1">💡 方法总结 / 改进策略</div>
              <div class="text-slate-700 whitespace-pre-wrap">${r.methods ? escapeHtml(r.methods) : '<span class="text-slate-400">—</span>'}</div>
            </div>
          </div>
        </div>
      `).join("") : '<p class="text-xs text-slate-400 py-6 text-center">本科目暂无三栏复盘记录，在「今日打卡主页」填写每日三栏复盘后会自动归档到这里。</p>';

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-sm font-bold text-[#78350F]">📓 ${meta.short} · 三栏复盘自动归档（共 ${allList.length} 天）</h4>
              <p class="text-[11px] text-slate-500">自动汇总每日复盘的卡点错因与方法总结，支持一键导出本科目「避坑手册」</p>
            </div>
            <button type="button" id="btnCopyPitfallHandbook" class="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition">📋 一键复制避坑手册</button>
          </div>
          ${!compact ? `
            <div class="flex items-center gap-2">
              <input id="subReviewSearchInput" type="text" value="${escapeHtml(subReviewSearchQuery)}" placeholder="搜索本科目复盘关键词（知识点 / 错因 / 日期）..." class="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs" />
            </div>
          ` : ""}
          <div class="space-y-2.5">${listHtml}</div>
          ${compact && filtered.length > 5 ? `<button type="button" data-subsec="reviews" class="text-xs font-semibold text-[#2563EB] hover:underline">查看全部 ${filtered.length} 条复盘归档 →</button>` : ""}
        </div>
      `;
    }

    function copySubjectPitfallHandbook(meta) {
      const list = getSubjectReviewArchive(meta);
      if (list.length === 0) {
        showToast("本科目暂无可复制的复盘避坑记录");
        return;
      }
      const lines = [
        `# ${meta.name} · 备考避坑手册（共 ${list.length} 天归档）`,
        `生成日期：${getRealTodayIso()}`,
        ""
      ];
      list.forEach((r) => {
        lines.push(`## ${r.date}`);
        if (r.errors) lines.push(`- **卡点 / 错因**：${r.errors.replace(/\n/g, "；")}`);
        if (r.methods) lines.push(`- **避坑 / 改进**：${r.methods.replace(/\n/g, "；")}`);
        if (r.knowledge) lines.push(`- **关联知识点**：${r.knowledge.replace(/\n/g, "；")}`);
        lines.push("");
      });
      copyTextSmart(lines.join("\n"), `已复制「${meta.short}避坑手册」（${list.length}条）`);
    }

    // 4) Subject Local Question & Paper Repository (IndexedDB)
    const REPO_CATEGORIES = ["题目合集", "历年真题", "模拟试卷", "解析答案", "错题整理", "讲义笔记"];

    function buildSubRepoShellHtml(meta, compact = false) {
      const catPills = ["all", ...REPO_CATEGORIES].map((cat) => {
        const active = subRepoCategoryFilter === cat;
        return `<button type="button" data-repo-cat="${cat}" class="px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${active ? "bg-[#78350F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}">${cat === "all" ? "全部" : cat}</button>`;
      }).join("");

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 class="text-sm font-bold text-[#78350F]">📂 ${meta.short} · 题目与试卷自由上传库（本机存储）</h4>
              <p class="text-[11px] text-slate-500">支持拖拽或点击自由上传任意题目/试卷（PDF、图片、Word、压缩包等），仅存本机不占云同步配额</p>
            </div>
            <span id="subRepoCountBadge" class="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 tabular-nums">加载中...</span>
          </div>
          <div id="subRepoDropZone" class="rounded-xl border-2 border-dashed border-slate-300 hover:border-[#2563EB] bg-slate-50/70 p-3.5 space-y-2.5 transition">
            <div class="flex flex-wrap items-center gap-2">
              <select id="subRepoUploadCat" class="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700">
                ${REPO_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join("")}
              </select>
              <input id="subRepoUploadNote" type="text" placeholder="选填备注（如：2024真题空白卷 / 第3章强化题）" class="flex-1 min-w-[160px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs" />
              <label class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#78350F] hover:bg-[#451A03] text-white text-xs font-semibold cursor-pointer transition">
                <span>⬆️ 自由上传题目 / 试卷</span>
                <input id="subRepoFileInput" type="file" multiple class="hidden" />
              </label>
            </div>
            <div class="text-[11px] text-slate-500 text-center">💡 也可以直接把电脑里的题目 PDF、试卷图片或压缩包拖进此虚线框内自动归档到「${meta.short}」</div>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-1.5">${catPills}</div>
            <input id="subRepoSearchInput" type="text" value="${escapeHtml(subRepoSearchQuery)}" placeholder="搜索文件名/备注..." class="w-48 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1 text-xs" />
          </div>
          <div id="subRepoFileList" class="grid grid-cols-1 sm:grid-cols-2 gap-2.5"></div>
        </div>
      `;
    }

    async function saveSubRepoUploadedFiles(fileList) {
      const files = Array.from(fileList || []);
      if (!files.length) return;
      const catEl = document.getElementById("subRepoUploadCat");
      const noteEl = document.getElementById("subRepoUploadNote");
      const category = catEl ? catEl.value : "题目合集";
      const note = noteEl ? noteEl.value.trim() : "";
      const key = "subrepo_" + activeSubjectHub;
      showToast(`正在存入 ${files.length} 份文件至「${SUBJECT_HUB_META[activeSubjectHub].short}」...`);
      for (const file of files) {
        try {
          const isImg = file.type && file.type.startsWith("image/");
          const dataUrl = isImg ? await compressImageToDataUrl(file) : await readFileAsDataUrl(file);
          await putExamFile({
            id: "repo_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            examKey: key,
            name: file.name,
            mime: isImg ? "image/jpeg" : (file.type || "application/octet-stream"),
            size: file.size || 0,
            category,
            note,
            createdAt: new Date().toISOString(),
            dataUrl
          });
        } catch (err) {
          showToast(`文件 ${file.name} 保存失败`);
        }
      }
      if (noteEl) noteEl.value = "";
      await renderSubRepoFiles(activeSubjectHub, activeSubjectSection === "all");
      showToast(`已存入 ${files.length} 份文件到本科目题目与试卷库！`);
    }

    async function renderSubRepoFiles(subId, compact = false) {
      const box = document.getElementById("subRepoFileList");
      const badge = document.getElementById("subRepoCountBadge");
      if (!box) return;
      const key = "subrepo_" + subId;
      const files = (await getExamFiles(key)).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      const totalBytes = files.reduce((acc, f) => acc + (Number(f.size) || 0), 0);
      const totalTxt = totalBytes > 1024 * 1024 ? (totalBytes / 1024 / 1024).toFixed(1) + " MB" : Math.round(totalBytes / 1024) + " KB";
      if (badge) badge.textContent = `共 ${files.length} 份 · ${totalTxt}`;

      const q = (subRepoSearchQuery || "").trim().toLowerCase();
      const filtered = files.filter((f) => {
        const catOk = subRepoCategoryFilter === "all" || (f.category || "历年真题") === subRepoCategoryFilter;
        const qOk = !q || ((f.name || "") + " " + (f.note || "") + " " + (f.category || "")).toLowerCase().includes(q);
        return catOk && qOk;
      });

      const shown = compact ? filtered.slice(0, 6) : filtered;
      if (shown.length === 0) {
        box.innerHTML = `<div class="sm:col-span-2 text-xs text-slate-400 py-5 text-center">${files.length ? "当前筛选条件下无匹配文件" : "暂未上传文件，点击上方「⬆️ 上传文件」即可把真题 PDF、错题拍照归档到本科目。"}</div>`;
        return;
      }

      box.innerHTML = shown.map((f) => {
        const isImg = f.mime && f.mime.startsWith("image/");
        const isPdf = f.mime === "application/pdf";
        const sizeTxt = f.size ? (f.size > 1024 * 1024 ? (f.size / 1024 / 1024).toFixed(1) + " MB" : Math.max(1, Math.round(f.size / 1024)) + " KB") : "";
        return `
          <div class="rounded-xl border border-slate-200 bg-white p-2.5 flex items-center justify-between gap-2.5 hover:border-slate-300 transition">
            <div class="flex items-center gap-2.5 min-w-0">
              ${isImg
                ? `<img src="${f.dataUrl}" alt="" class="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 cursor-pointer" data-repo-view-key="${key}" data-repo-view-id="${f.id}" />`
                : `<div class="w-10 h-10 rounded-lg ${isPdf ? "bg-red-50 text-[#B91C1C]" : "bg-blue-50 text-[#1D4ED8]"} flex items-center justify-center text-xs font-bold shrink-0 cursor-pointer" data-repo-view-key="${key}" data-repo-view-id="${f.id}">${isPdf ? "PDF" : "DOC"}</div>`}
              <div class="min-w-0">
                <div class="text-xs font-semibold text-slate-800 truncate">${escapeHtml(f.name)}</div>
                <div class="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                  <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">${escapeHtml(f.category || "历年真题")}</span>
                  ${f.note ? `<span class="truncate max-w-[140px]">${escapeHtml(f.note)}</span>` : ""}
                  ${sizeTxt ? `<span class="tabular-nums">${sizeTxt}</span>` : ""}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-repo-view-key="${key}" data-repo-view-id="${f.id}" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-[#78350F]">预览</button>
              <a href="${f.dataUrl}" download="${escapeHtml(f.name)}" class="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-[#1D4ED8]">下载</a>
              <button type="button" data-repo-del-id="${f.id}" class="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-[11px] font-semibold text-[#B91C1C]">删除</button>
            </div>
          </div>
        `;
      }).join("");
    }

    // 5) Weekly Diagnostic Report Generator & Exporter
    let lastGeneratedWeeklyMd = "";
    let lastWeeklyModel = null;

    function getWeekBuckets() {
      const buckets = [];
      for (let i = 0; i < SCHEDULE_DATA.length; i += 7) {
        const slice = SCHEDULE_DATA.slice(i, i + 7);
        const weekNum = Math.floor(i / 7) + 1;
        buckets.push({
          weekNum,
          start: slice[0].date,
          end: slice[slice.length - 1].date,
          days: slice
        });
      }
      return buckets;
    }

    function openWeeklyReportModal() {
      const modal = document.getElementById("weeklyReportModal");
      const sel = document.getElementById("weeklyReportRange");
      const buckets = getWeekBuckets();
      const targetDate = appState.selectedDate || getRealTodayIso();
      let defaultIdx = 0;
      buckets.forEach((b, idx) => {
        if (targetDate >= b.start && targetDate <= b.end) defaultIdx = idx;
      });
      sel.innerHTML = buckets.map((b, idx) =>
        `<option value="${idx}" ${idx === defaultIdx ? "selected" : ""}>第 ${b.weekNum} 周（${b.start} ~ ${b.end}）</option>`
      ).join("");
      renderWeeklyReport(defaultIdx);
      modal.classList.remove("hidden");
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    function renderWeeklyReport(bucketIdx) {
      const buckets = getWeekBuckets();
      const b = buckets[Number(bucketIdx) || 0] || buckets[0];
      let totalTasks = 0, doneTasks = 0, totalHours = 0, reviewDays = 0;
      const subStats = {
        "考研数学": { done: 0, total: 0, hours: 0 },
        "西大844信号": { done: 0, total: 0, hours: 0 },
        "英语": { done: 0, total: 0, hours: 0 },
        "考研政治": { done: 0, total: 0, hours: 0 }
      };
      const weekExams = [];
      const weekPitfalls = [];
      const overdueTasks = [];
      const realToday = getRealTodayIso();

      b.days.forEach((rec) => {
        const checks = appState.checkins[rec.date] || {};
        const skipped = (appState.skippedTasks && appState.skippedTasks[rec.date]) || [];
        const isRest = (() => { try { return v65IsRestDay(rec.date); } catch (e) { return false; } })();
        (rec.tasks || []).forEach((t) => {
          totalTasks++;
          const st = checks[t.id];
          const isDone = Boolean(st && st.done);
          if (isDone) doneTasks++;
          if (!isDone && !isRest && rec.date < realToday && skipped.indexOf(t.id) === -1) {
            overdueTasks.push({ date: rec.date, subject: t.subject, title: t.title, id: t.id });
          }
          const hrs = st && st.actualHours ? Number(st.actualHours) : (isDone ? parseHoursValue(t.hours || "") : 0);
          if (!isNaN(hrs)) totalHours += hrs;

          const subName = (t.subject || "").includes("数") ? "考研数学"
            : ((t.subject || "").includes("844") || (t.subject || "").includes("信号")) ? "西大844信号"
            : (t.subject || "").includes("英") ? "英语"
            : (t.subject || "").includes("政") ? "考研政治" : null;
          if (subName && subStats[subName]) {
            subStats[subName].total++;
            if (isDone) {
              subStats[subName].done++;
              if (!isNaN(hrs)) subStats[subName].hours += hrs;
            }
          }
        });

        const dayRev = appState.reviews[rec.date];
        if (dayRev && Object.keys(dayRev).length > 0) {
          let hasAny = false;
          Object.entries(dayRev).forEach(([sub, rv]) => {
            if (rv && (rv.knowledge || rv.errors || rv.methods)) {
              hasAny = true;
              if (rv.errors && rv.errors.trim()) {
                weekPitfalls.push(`- **${rec.date} · ${sub}**：${rv.errors.trim().replace(/\n/g, "；")}`);
              }
            }
          });
          if (hasAny) reviewDays++;
        }

        const dayEx = appState.exams[rec.date];
        if (dayEx) {
          Object.entries(dayEx).forEach(([subId, ex]) => {
            if (ex && (ex.title || ex.score !== undefined)) {
              const meta = SUBJECT_HUB_META[subId];
              weekExams.push({
                date: rec.date,
                subName: meta ? meta.short : subId,
                title: ex.title || "模考",
                score: ex.score,
                maxScore: meta ? meta.maxScore : 150
              });
            }
          });
        }
      });

      const weekMistakes = (appState.mistakes || []).filter((m) => m.date >= b.start && m.date <= b.end);
      const knCount = {};
      let unlabeledKn = 0;
      weekMistakes.forEach(m => {
        const ks = String(m.knowledge || "").split(/[、,，;；\/]+/).map(x => x.trim()).filter(Boolean);
        if (!ks.length) { unlabeledKn++; return; }
        ks.forEach(k => { knCount[k] = (knCount[k] || 0) + 1; });
      });
      const knTop = Object.keys(knCount).map(k => ({ name: k, count: knCount[k] })).sort((a, b) => b.count - a.count).slice(0, 6);
      const compRate = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
      const totalHrsRound = Math.round(totalHours * 10) / 10;

      // Diagnostics
      const tips = [];
      if (compRate < 70) tips.push(`本周任务完成率为 **${compRate}%**（偏低），建议优先保证数学与西大844核心主线时段不被挤压。`);
      else tips.push(`本周任务完成率达到 **${compRate}%**，执行节奏稳健，请继续保持。`);
      if (reviewDays < 4) tips.push(`本周仅完成 **${reviewDays}/7 天**晚间三栏复盘，建议睡前固定留 15 分钟写下当天最痛的 1 个错因。`);
      SUBJECT_HUB_ORDER.forEach((sid) => {
        const an = computeSubjectLossAnalysis(sid);
        if (an && an.worst && an.worst.avgLost > 0) {
          tips.push(`**${SUBJECT_HUB_META[sid].short}** 历史考卷最大丢分项为「${an.worst.title}」（场均丢 ${an.worst.avgLost} 分，得分率 ${an.worst.rate}%），下周建议安排专项突破。`);
        }
      });
      if (overdueTasks.length) {
        tips.push(`本周有 **${overdueTasks.length} 项**逾期未完成（${Array.from(new Set(overdueTasks.map(x => x.subject))).slice(0, 3).join(" / ")}），建议用整周重排或移至下周空档补，别继续堆在当天。`);
      }
      if (knTop.length) {
        tips.push(`错题知识点最集中在「**${knTop[0].name}**」（${knTop[0].count} 条），下周优先安排 1 次 30 分钟专项回看 + 3 道同型题。`);
      } else if (weekMistakes.length) {
        tips.push(`本周错题都没打知识点标签，建议补标后再看薄弱分布。`);
      }
      const lowSub = Object.keys(subStats).find(k => subStats[k].done === 0 && subStats[k].total > 0);
      if (lowSub) tips.push(`**${lowSub}** 本周完成 0 项，先保核心时段，不要四科平均用力。`);

      const mdLines = [
        `# 28考研每周备考诊断报告 · 第 ${b.weekNum} 周`,
        `> 统计周期：${b.start} ~ ${b.end} | 生成时间：${getRealTodayIso()}`,
        "",
        "## 一、本周核心执行指标",
        `- 任务完成：${doneTasks} / ${totalTasks} 项（完成率 **${compRate}%**）`,
        `- 累计有效学习时长：**${totalHrsRound} 小时**`,
        `- 晚间三栏复盘：**${reviewDays} / 7 天**`,
        `- 新增错题记录：**${weekMistakes.length} 条** | 本周模考：**${weekExams.length} 场**`,
        `- 逾期未完成：**${overdueTasks.length} 项**${unlabeledKn ? ` | 未标知识点错题 **${unlabeledKn} 条**` : ""}`,
        "",
        "## 二、分科进度与投入",
        ...Object.entries(subStats).map(([k, v]) => `- **${k}**：完成 ${v.done}/${v.total} 项，投入约 ${Math.round(v.hours * 10) / 10} 小时`),
        "",
        "## 三、本周模考成绩",
        ...(weekExams.length ? weekExams.map((e) => `- ${e.date} · ${e.subName}《${e.title}》：${e.score !== undefined && e.score !== null ? `${e.score}/${e.maxScore}` : "未录分"}`) : ["- 本周暂无模考成绩记录"]),
        "",
        "## 四、逾期与错题知识点",
        ...(overdueTasks.length ? overdueTasks.slice(0, 8).map(t => `- ${t.date} · ${t.subject}：${t.title}`) : ["- 无逾期任务"]),
        ...(knTop.length ? ["", ...knTop.map(k => `- 知识点「${k.name}」：${k.count} 条`)] : (unlabeledKn ? ["- 未标知识点：" + unlabeledKn + " 条"] : [])),
        "",
        "## 五、本周高频卡点与错因摘录",
        ...(weekPitfalls.length ? weekPitfalls : ["- 本周暂无填写错因摘录"]),
        "",
        "## 六、下周诊断与调整建议",
        ...tips.map((t) => `- ${t}`)
      ];
      lastGeneratedWeeklyMd = mdLines.join("\n");
      lastWeeklyModel = {
        weekNum: b.weekNum, start: b.start, end: b.end,
        compRate, doneTasks, totalTasks, totalHours: totalHrsRound,
        reviewDays, weekMistakes, weekExams, subStats,
        overdueTasks, knTop, unlabeledKn, tips, pitfalls: weekPitfalls
      };

      const body = document.getElementById("weeklyReportBody");
      body.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div class="text-[11px] text-slate-500">周任务完成率</div>
            <div class="text-lg font-bold text-[#78350F] tabular-nums mt-0.5">${compRate}%</div>
            <div class="text-[10px] text-slate-400 tabular-nums">${doneTasks}/${totalTasks} 项</div>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div class="text-[11px] text-slate-500">累计学习时长</div>
            <div class="text-lg font-bold text-[#2563EB] tabular-nums mt-0.5">${totalHrsRound} h</div>
            <div class="text-[10px] text-slate-400">日均 ${(totalHrsRound / 7).toFixed(1)} h</div>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div class="text-[11px] text-slate-500">晚间复盘天数</div>
            <div class="text-lg font-bold text-amber-700 tabular-nums mt-0.5">${reviewDays} / 7 天</div>
            <div class="text-[10px] text-slate-400">新增错题 ${weekMistakes.length} 条</div>
          </div>
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div class="text-[11px] text-slate-500">本周模考场次</div>
            <div class="text-lg font-bold text-amber-700 tabular-nums mt-0.5">${weekExams.length} 场</div>
            <div class="text-[10px] text-slate-400">${weekExams.length ? "已计入诊断" : "本周无模考"}</div>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div class="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2"><h4 class="font-bold text-amber-900">逾期 / 未完成</h4><span class="text-[11px] font-bold tabular-nums text-[#B45309]">${overdueTasks.length} 项</span></div>
            ${overdueTasks.length ? overdueTasks.slice(0, 5).map(t => `<div class="text-[11px] text-slate-700 leading-relaxed"><b class="tabular-nums text-slate-400">${t.date}</b> · ${escapeHtml(t.subject)}：${escapeHtml(t.title)}</div>`).join("") + (overdueTasks.length > 5 ? `<div class="text-[10px] text-slate-400">另有 ${overdueTasks.length - 5} 项…</div>` : "") : `<div class="text-[11px] text-slate-400">本周没有逾期任务，节奏很稳。</div>`}
          </div>
          <div class="rounded-xl border border-cyan-200 bg-cyan-50/40 p-3.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2"><h4 class="font-bold text-[#0369A1]">错题知识点 Top</h4><span class="text-[11px] font-bold tabular-nums text-[#0369A1]">${weekMistakes.length} 条错题</span></div>
            ${knTop.length ? `<div class="flex flex-wrap gap-1.5">${knTop.map(k => `<span class="px-2 py-1 rounded-lg bg-white border border-cyan-200 text-[10px] font-semibold text-[#0369A1]">${escapeHtml(k.name)} · ${k.count}</span>`).join("")}</div>` : `<div class="text-[11px] text-slate-400">${unlabeledKn ? `有 ${unlabeledKn} 条错题还没标知识点，补标后即可看分布。` : "本周还没新增错题记录。"}</div>`}
          </div>
        </div>
        <div class="rounded-xl border border-slate-200 p-3.5 space-y-2">
          <h4 class="font-bold text-[#78350F]">分科完成与时长分布</h4>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${Object.entries(subStats).map(([k, v]) => `
              <div class="rounded-lg bg-slate-50/70 border border-slate-200/70 p-2.5">
                <div class="font-semibold text-slate-700">${k}</div>
                <div class="text-sm font-bold text-[#78350F] tabular-nums mt-0.5">${v.done}/${v.total} 项</div>
                <div class="text-[10px] text-slate-500 tabular-nums">约 ${Math.round(v.hours * 10) / 10} h</div>
              </div>
            `).join("")}
          </div>
        </div>
        <div class="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-1.5">
          <h4 class="font-bold text-amber-900">🎯 自动诊断与下周建议</h4>
          <ul class="list-disc pl-4 space-y-1 text-slate-700">
            ${tips.map((t) => `<li>${t.replace(/\*\*(.*?)\*\*/g, "<b>$1</b>")}</li>`).join("")}
          </ul>
        </div>
        <div class="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
          <h4 class="font-bold text-[#78350F]">Markdown 周报预览（可直接复制发给 AI 深度点评）</h4>
          <pre class="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] overflow-x-auto whitespace-pre-wrap leading-relaxed">${escapeHtml(lastGeneratedWeeklyMd)}</pre>
        </div>
      `;
    }

    function v77ExportWeeklyPng() {
      if (!lastWeeklyModel) {
        showToast("先生成一周报告，再导出 PNG");
        return;
      }
      const m = lastWeeklyModel;
      const c = document.createElement("canvas");
      c.width = 1080; c.height = 1440;
      const g = c.getContext("2d");
      g.fillStyle = "#F6F8FB"; g.fillRect(0, 0, 1080, 1440);
      g.fillStyle = "#00BFFF"; g.fillRect(0, 0, 1080, 154);
      g.fillStyle = "#083344"; g.font = "bold 38px system-ui, sans-serif"; g.fillText("每周备考复盘 · 第 " + m.weekNum + " 周", 62, 64);
      g.font = "23px system-ui, sans-serif"; g.fillText(m.start + " ~ " + m.end, 62, 108);
      const stats = [
        ["任务完成率", m.compRate + "%", m.doneTasks + "/" + m.totalTasks + " 项", "#0369A1"],
        ["累计学习", m.totalHours + " h", "日均 " + (m.totalHours / 7).toFixed(1) + " h", "#0284C7"],
        ["复盘天数", m.reviewDays + "/7", "新增错题 " + m.weekMistakes.length + " 条", "#B45309"],
        ["逾期任务", String(m.overdueTasks.length), "本周模考 " + m.weekExams.length + " 场", m.overdueTasks.length ? "#B45309" : "#0369A1"]
      ];
      stats.forEach((s, i) => {
        const x = 62 + i * 242;
        g.fillStyle = "#FFFFFF"; g.fillRect(x, 190, 222, 120);
        g.fillStyle = "#64748B"; g.font = "21px system-ui, sans-serif"; g.fillText(s[0], x + 18, 225);
        g.fillStyle = s[3]; g.font = "bold 36px system-ui, sans-serif"; g.fillText(s[1], x + 18, 268);
        g.fillStyle = "#94A3B8"; g.font = "18px system-ui, sans-serif"; g.fillText(s[2], x + 18, 295);
      });
      let y = 372;
      g.fillStyle = "#0F3A4D"; g.font = "bold 28px system-ui, sans-serif"; g.fillText("分科投入", 62, y); y += 40;
      const subjects = Object.keys(m.subStats);
      const maxH = Math.max(1, ...subjects.map(k => Number(m.subStats[k].hours) || 0));
      subjects.forEach((k, i) => {
        const v = m.subStats[k];
        const x = 62 + i * 242;
        g.fillStyle = "#FFFFFF"; g.fillRect(x, y, 222, 106);
        g.fillStyle = "#334155"; g.font = "bold 21px system-ui, sans-serif"; g.fillText(k, x + 14, y + 34);
        g.fillStyle = "#0369A1"; g.font = "20px system-ui, sans-serif"; g.fillText(v.done + "/" + v.total + " 项 · " + (Math.round(v.hours * 10) / 10) + " h", x + 14, y + 64);
        g.fillStyle = "#E2E8F0"; g.fillRect(x + 14, y + 78, 194, 8);
        g.fillStyle = "#0891B2"; g.fillRect(x + 14, y + 78, Math.max(3, Math.round((Number(v.hours) || 0) / maxH * 194)), 8);
      });
      y = 550;
      g.fillStyle = "#0F3A4D"; g.font = "bold 28px system-ui, sans-serif"; g.fillText("逾期 / 错题知识点", 62, y); y += 28;
      const colW = 468;
      g.fillStyle = "#FFFFFF"; g.fillRect(62, y, colW, 226);
      g.fillRect(550, y, colW, 226);
      g.fillStyle = "#B45309"; g.font = "bold 22px system-ui, sans-serif"; g.fillText("逾期未完成 " + m.overdueTasks.length + " 项", 80, y + 32);
      let oy = y + 66;
      (m.overdueTasks.length ? m.overdueTasks.slice(0, 4) : [{ date: "-", subject: "", title: "本周没有逾期任务" }]).forEach(t => {
        g.fillStyle = "#475569"; g.font = "18px system-ui, sans-serif";
        g.fillText(v77Truncate(g, (t.date || "") + " " + (t.subject || "") + " " + String(t.title || ""), 442), 80, oy);
        oy += 34;
      });
      g.fillStyle = "#0369A1"; g.font = "bold 22px system-ui, sans-serif"; g.fillText("错题知识点 Top", 568, y + 32);
      let ky = y + 66;
      if (m.knTop.length) {
        m.knTop.slice(0, 4).forEach((k, i) => {
          g.fillStyle = "#475569"; g.font = "18px system-ui, sans-serif"; g.fillText((i + 1) + ". " + k.name + "  " + k.count + " 条", 568, ky);
          ky += 34;
        });
      } else {
        g.fillStyle = "#94A3B8"; g.font = "18px system-ui, sans-serif";
        g.fillText(m.unlabeledKn ? "未标知识点 " + m.unlabeledKn + " 条" : "本周暂无新增错题", 568, ky);
      }
      y += 258;
      g.fillStyle = "#0F3A4D"; g.font = "bold 28px system-ui, sans-serif"; g.fillText("下周调整建议", 62, y); y += 42;
      m.tips.slice(0, 4).forEach(t => {
        y = v77DrawWrapped(g, "• " + t.replace(/\*\*/g, ""), 62, y, 940, 31, "21px system-ui, sans-serif", "#334155", 2);
        y += 8;
      });
      g.fillStyle = "#94A3B8"; g.font = "18px system-ui, sans-serif"; g.fillText("28考研打卡 · 每周自动复盘 · v77", 62, 1404);
      v77DownloadCanvas(c, "28考研周复盘_第" + m.weekNum + "周.png");
      showToast("已导出周报 PNG");
    }

    // ==================== V79 考研英语（二）：单词 / 阅读 / 作文 / 专项 ====================
    const V79_KEY = "kaoyan28_english_v79";
    const V79_DAILY_ITEMS = [
      { k: "words", n: "单词", d: "当日新词 + 昨日回炉", color: "#B45309", bg: "#FFFBEB" },
      { k: "reading", n: "阅读", d: "1 篇精读，定位句 + 选项比错", color: "#0E7490", bg: "#ECFEFF" },
      { k: "writing", n: "作文", d: "1 段仿写 / 1 篇限时", color: "#1D4ED8", bg: "#EFF6FF" },
      { k: "review", n: "复盘", d: "生词、错题、长难句各过 1 遍", color: "#475569", bg: "#F8FAFC" }
    ];
    const V79_DRILLS = [
      { k: "cloze", n: "完形填空", score: "10 分", color: "#B45309", bg: "#FFFBEB" },
      { k: "newtype", n: "新题型", score: "10 分", color: "#0E7490", bg: "#ECFEFF" },
      { k: "translation", n: "翻译", score: "15 分", color: "#1D4ED8", bg: "#EFF6FF" },
      { k: "past", n: "整套真题", score: "100 分", color: "#475569", bg: "#F8FAFC" }
    ];
    const V79_WRITE_TPL = [
      { t: "小作文 · 书信 / 通知", d: "称呼 → 一句说明目的 → 2 个要点分句 → 客套收尾 → 署名。先保证格式，再换高级词。" },
      { t: "大作文 · 图表 / 图画", d: "描述图 → 点明寓意 → 分析 2 条原因 → 给 1 条建议。每段 3–4 句，不堆长难句。" },
      { t: "通用替换 · 保底 12 组", d: "important→crucial，show→demonstrate，think→hold the view that，many→a host of。" }
    ];

    function v79Data() {
      let o = null;
      try { o = JSON.parse(localStorage.getItem(V79_KEY) || "null"); } catch (e) { o = null; }
      const base = { words: [], readings: [], writings: [], daily: {}, drills: {}, cfg: { target: 75, dailyWords: 30 } };
      if (!o || typeof o !== "object") return base;
      return {
        words: Array.isArray(o.words) ? o.words : [],
        readings: Array.isArray(o.readings) ? o.readings : [],
        writings: Array.isArray(o.writings) ? o.writings : [],
        daily: o.daily && typeof o.daily === "object" ? o.daily : {},
        drills: o.drills && typeof o.drills === "object" ? o.drills : {},
        cfg: Object.assign({}, base.cfg, o.cfg || {})
      };
    }
    function v79Save(d) {
      try { localStorage.setItem(V79_KEY, JSON.stringify(d || v79Data())); } catch (e) { showToast("英语板块保存失败，请检查本机存储空间"); }
    }
    function v79Id(prefix) { return prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6); }
    function v79CustomWords() { return v79Data().words || []; }
    function v79TodayKey() { return getRealTodayIso(); }
    function v79DayAny(date) {
      const d = v79Data();
      const day = d.daily[date] || {};
      return V79_DAILY_ITEMS.some(x => day[x.k]);
    }
    function v79StreakWeek() {
      let n = 0;
      for (let i = 0; i < 7; i++) if (v79DayAny(srAddDays(v79TodayKey(), -i))) n++;
      return n;
    }
    function v79ReadTextFile(file) {
      return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ""));
        r.onerror = () => reject(new Error("读取文本失败"));
        r.readAsText(file, "utf-8");
      });
    }
    function v79ParseWords(text) {
      const raw = String(text || "").replace(/\r/g, "").trim();
      if (!raw) return [];
      const out = [];
      const push = (w, d) => {
        w = String(w || "").replace(/^[\s\d.、)（(]+/, "").replace(/[",，;；]+$/, "").trim();
        if (!w || !/[A-Za-z]/.test(w) || w.length > 40) return;
        out.push({ w: w, d: String(d || "").replace(/^[\s\-—:：,，]+/, "").trim() });
      };
      if (raw[0] === "{" || raw[0] === "[") {
        try {
          const j = JSON.parse(raw);
          if (Array.isArray(j)) j.forEach(x => typeof x === "string" ? push(x.split(/\s+/)[0], x.split(/\s+/).slice(1).join(" ")) : push(x.w || x.word, x.d || x.def || x.meaning));
          else Object.keys(j).forEach(k => push(k, j[k]));
          return out;
        } catch (e) {}
      }
      raw.split("\n").forEach(line => {
        line = line.trim().replace(/^\s*\d+[.、)）]\s*/, "");
        if (!line || line.startsWith("#") || line.startsWith("//")) return;
        let a = line.split("\t");
        if (a.length < 2) a = line.split(/,\s*|，\s*/);
        if (a.length < 2) a = line.split(/\s{2,}/);
        if (a.length < 2) a = line.split(" - ");
        if (a.length < 2) {
          const m = line.match(/^([A-Za-z][A-Za-z'\-]*)\s+(.+)$/);
          if (m) a = [m[1], m[2]]; else a = [line];
        }
        push(a[0], a.slice(1).join(" "));
      });
      return out;
    }
    function v79MergeWords(list) {
      const d = v79Data();
      const seen = new Set((d.words || []).map(x => String(x.w).toLowerCase()));
      (v62Words() || []).forEach(x => seen.add(String(x.w).toLowerCase()));
      let added = 0;
      (list || []).forEach(x => {
        if (!x || !x.w || seen.has(String(x.w).toLowerCase())) return;
        d.words.unshift({ id: v79Id("w"), w: x.w, d: x.d || "", src: "上传", createdAt: new Date().toISOString() });
        seen.add(String(x.w).toLowerCase());
        added++;
      });
      if (added) {
        v79Save(d);
        v62WordMem = null;
        if (v62W) { v62W.queueDate = ""; v62WSave(); }
      }
      return added;
    }
    async function v79Upload(module, fileList) {
      const files = Array.from(fileList || []);
      if (!files.length) return { n: 0, words: 0 };
      const key = "english_" + module;
      let n = 0, wordN = 0;
      for (const file of files) {
        try {
          const isImg = file.type && file.type.startsWith("image/");
          const isText = /text|json|csv|markdown/.test(file.type || "") || /\.(txt|csv|md|json)$/i.test(file.name || "");
          let dataUrl;
          if (isImg) dataUrl = await compressImageToDataUrl(file);
          else dataUrl = await readFileAsDataUrl(file);
          if (module === "words" && isText) {
            const txt = await v79ReadTextFile(file);
            await window.__loadVocabData();
            wordN += v79MergeWords(v79ParseWords(txt));
          }
          await putExamFile({
            id: v79Id("engfile"),
            examKey: key,
            name: file.name || (module + "附件"),
            mime: isImg ? "image/jpeg" : (file.type || (isText ? "text/plain" : "application/octet-stream")),
            size: file.size || 0,
            category: module === "words" ? "单词表" : module === "reading" ? "阅读文章" : "作文素材",
            createdAt: new Date().toISOString(),
            dataUrl
          });
          n++;
        } catch (err) { showToast("文件 " + (file.name || "附件") + " 保存失败"); }
      }
      if (n) showToast("已保存 " + n + " 个附件" + (wordN ? "，并导入 " + wordN + " 个新单词" : ""));
      return { n, words: wordN };
    }
    async function v79FileHtml(module) {
      const key = "english_" + module;
      const files = (await getExamFiles(key)).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      if (!files.length) return '<div class="text-[10px] text-slate-400 py-1">还没有上传附件。支持图片、PDF、Word、TXT、CSV、MD。</div>';
      return files.map(f => {
        const isImg = (f.mime || "").startsWith("image/");
        const isText = /text|json|csv|markdown/.test(f.mime || "");
        const size = Number(f.size) || 0;
        return `<div class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2">
          <button type="button" data-v79-file-view="${key}|${f.id}" class="flex items-center gap-2 min-w-0 text-left">
            ${isImg ? `<img src="${f.dataUrl}" class="w-7 h-7 rounded object-cover border border-slate-200 shrink-0" alt="" />` : `<span class="w-7 h-7 rounded ${isText ? "bg-cyan-50 text-[#0E7490]" : "bg-amber-50 text-[#B45309]"} flex items-center justify-center text-[9px] font-bold shrink-0">${isText ? "TXT" : "FILE"}</span>`}
            <span class="min-w-0"><span class="block text-[11px] font-semibold text-slate-700 truncate">${escapeHtml(f.name || "附件")}</span><span class="block text-[9px] text-slate-400">${size ? Math.max(1, Math.round(size / 1024)) + " KB" : "本机文件"}</span></span>
          </button>
          <div class="flex items-center gap-1 shrink-0">
            <a href="${f.dataUrl}" download="${escapeHtml(f.name || "附件")}" class="px-1.5 py-1 rounded bg-blue-50 text-[10px] text-[#1D4ED8]">下载</a>
            <button type="button" data-v79-file-del="${key}|${f.id}" class="px-1.5 py-1 rounded bg-rose-50 text-[10px] text-[#B91C1C]">删</button>
          </div>
        </div>`;
      }).join("");
    }
    async function v79ViewFile(key, id) {
      const files = await getExamFiles(key);
      const f = files.find(x => x.id === id);
      if (!f) return;
      const titleEl = document.getElementById("viewerFileTitle");
      const bodyEl = document.getElementById("viewerBody");
      if (titleEl) titleEl.textContent = f.name || "附件";
      if (bodyEl) {
        if ((f.mime || "").startsWith("image/")) bodyEl.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name || "")}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
        else if ((f.mime || "") === "application/pdf") bodyEl.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
        else if (/text|json|csv|markdown/.test(f.mime || "")) {
          let txt = "";
          try {
            const payload = (f.dataUrl || "").split(",")[1] || "";
            if (/;base64,/i.test(f.dataUrl || "")) {
              const bin = atob(payload);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              txt = new TextDecoder("utf-8").decode(bytes);
            } else txt = decodeURIComponent(payload);
          } catch (e) { txt = ""; }
          bodyEl.innerHTML = `<div class="bg-white rounded-2xl p-4 max-w-3xl w-full max-h-[85vh] overflow-auto"><div class="text-sm font-bold text-[#0E7490] mb-2">${escapeHtml(f.name || "文本附件")}</div><pre class="text-xs whitespace-pre-wrap leading-relaxed text-slate-700">${escapeHtml(txt.slice(0, 12000))}</pre></div>`;
        } else bodyEl.innerHTML = `<div class="bg-white rounded-2xl p-6 max-w-md w-full text-center space-y-3"><div class="text-sm font-bold text-[#0E7490]">${escapeHtml(f.name || "附件")}</div><p class="text-xs text-slate-500">该格式可直接下载到本机打开。</p><a href="${f.dataUrl}" download="${escapeHtml(f.name || "附件")}" class="inline-flex px-4 py-2 rounded-xl bg-[#0891B2] text-white text-xs font-semibold">下载打开</a></div>`;
      }
      document.getElementById("fileViewerModal").classList.remove("hidden");
    }
    function v79WordStats() {
      const d = v79Data();
      const all = v62Words();
      const st = v62W ? v62W.states : v62WLoad().states;
      const mastered = all.filter(x => ((st[x.w] || {}).st || 0) >= V62_IV.length).length;
      const learning = all.filter(x => { const s = st[x.w]; return s && s.st > 0 && s.st < V62_IV.length; }).length;
      return { total: all.length, custom: all.filter(x => x.c === "自传").length, mastered, learning };
    }
    function v79RenderAll() {
      if (!window.V95_VOCAB_DATA && window.__loadVocabData) {
        window.__loadVocabData().then(v79RenderAll).catch(() => showToast("词库未载入，请联网后重试"));
      }
      if (window.V95_VOCAB_DATA) v62RenderWord();
      if (!v62W) v62W = v62WLoad();
      const elBadge = document.getElementById("v79NavBadge");
      if (elBadge) elBadge.textContent = (v79Data().readings.length + v79Data().writings.length) + " 篇";
      const today = v79TodayKey();
      const d = v79Data();
      const target = Number(appState.scoreTargets.english) || Number(d.cfg.target) || 75;
      const dailyWords = (v62W && v62W.cfg && Number(v62W.cfg.daily)) || 20;
      const days = Math.max(0, Math.round((new Date("2027-12-18T00:00:00") - new Date(today + "T00:00:00")) / 86400000));
      const hero = document.getElementById("v79Hero");
      if (hero) {
        hero.className = "rounded-2xl border p-4 sm:p-5 shadow-sm";
        hero.style.cssText = "background:linear-gradient(135deg,#FFFBEB,#ECFEFF);border-color:#FCD34D";
        hero.innerHTML = `<div class="flex flex-wrap items-start justify-between gap-3">
          <div><div class="text-[11px] font-bold tracking-wide" style="color:#B45309">考研英语（二） · 100 分</div><div class="text-xl sm:text-2xl font-black mt-1" style="color:#7C2D12">英语不是背出来的，是每天碰出来的</div><div class="text-[11px] text-slate-600 mt-1">距初试 ${days} 天 · 目标 ${target} 分 · 每天 ${dailyWords} 词 / 1 篇精读 / 每周 2 篇作文</div></div>
          <div class="rounded-xl bg-white/80 border border-amber-200 px-3 py-2 text-center"><div class="text-[10px] text-slate-500">今日英语</div><div class="text-lg font-black tabular-nums" style="color:#B45309">${V79_DAILY_ITEMS.filter(x => (d.daily[today] || {})[x.k]).length}/4</div></div>
        </div>`;
      }
      // 今日打卡
      const day = d.daily[today] || {};
      const doneN = V79_DAILY_ITEMS.filter(x => day[x.k]).length;
      const todayBox = document.getElementById("v79Today");
      if (todayBox) {
        const scheduleTasks = ((SCHEDULE_MAP[today] || {}).tasks || []).filter(t => String(t.subject || "").indexOf("英语") >= 0 && !/四级|CET/i.test(String(t.title || "")));
        const taskRows = scheduleTasks.length ? scheduleTasks.map(t => {
          const ck = (appState.checkins[today] || {})[t.id] || {};
          return `<div class="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2">
            <div class="min-w-0"><div class="text-[11px] font-semibold ${ck.done ? "line-through text-slate-400" : "text-slate-700"} truncate">${escapeHtml(t.title || "英语任务")}</div><div class="text-[10px] text-slate-400">${escapeHtml(t.time_range || "")}</div></div>
            <button type="button" data-v79-task="${t.id}" class="shrink-0 px-2 py-1 rounded-lg text-[10px] font-semibold" style="background:${ck.done ? "#ECFDF5" : "#ECFEFF"};color:${ck.done ? "#047857" : "#0E7490"};border:1px solid ${ck.done ? "#A7F3D0" : "#A5F3FC"}">${ck.done ? "已完成" : "去打卡"}</button>
          </div>`;
        }).join("") : '<div class="text-[11px] text-slate-400 py-2">今天日程里没有单独英语任务，按下面四项自主打卡即可。</div>';
        todayBox.className = "rounded-2xl border p-4 shadow-sm space-y-3";
        todayBox.style.cssText = "background:#FFFBEB;border-color:#FDE68A";
        todayBox.innerHTML = `<div class="flex items-center justify-between gap-2"><div><h2 class="text-sm font-bold" style="color:#B45309">今日英语打卡</h2><p class="text-[10px] text-slate-500 mt-0.5">勾选即记录，四项全绿算今天英语闭环</p></div><button type="button" data-v79-daily-all class="px-2.5 py-1 rounded-lg text-[10px] font-bold" style="background:#B45309;color:#FFFBEB">${doneN === 4 ? "重置" : "全部完成"}</button></div>
          <div class="h-1.5 rounded-full bg-amber-100 overflow-hidden"><div class="h-full rounded-full" style="width:${doneN / 4 * 100}%;background:#F59E0B"></div></div>
          <div class="space-y-1.5">${V79_DAILY_ITEMS.map(x => `<label class="flex items-center gap-2.5 rounded-xl border px-2.5 py-2 cursor-pointer" style="background:${day[x.k] ? x.bg : "#FFFFFF"};border-color:${day[x.k] ? x.color + "55" : "#E2E8F0"}"><input type="checkbox" data-v79-daily="${x.k}" ${day[x.k] ? "checked" : ""} class="w-4 h-4 shrink-0" /><span class="min-w-0 flex-1"><span class="block text-[11px] font-bold" style="color:${x.color}">${x.n}</span><span class="block text-[10px] text-slate-500">${x.d}</span></span></label>`).join("")}</div>
          <div class="pt-2 border-t border-amber-100 space-y-1.5"><div class="text-[10px] font-bold text-slate-500">今日日程里的英语任务</div>${taskRows}</div>`;
      }
      // 本周节奏
      const weekBox = document.getElementById("v79Week");
      if (weekBox) {
        const days7 = Array.from({ length: 7 }, (_, i) => srAddDays(today, i - 6));
        const weekRead = d.readings.filter(x => x.createdAt && x.createdAt.slice(0, 10) >= days7[0]).length;
        const weekWrite = d.writings.filter(x => x.createdAt && x.createdAt.slice(0, 10) >= days7[0]).length;
        weekBox.className = "rounded-2xl border p-4 shadow-sm space-y-3";
        weekBox.style.cssText = "background:#ECFEFF;border-color:#A5F3FC";
        weekBox.innerHTML = `<div><h2 class="text-sm font-bold" style="color:#0E7490">本周英语节奏</h2><p class="text-[10px] text-slate-500 mt-0.5">近 7 天打卡 ${v79StreakWeek()} 天 · 新增阅读 ${weekRead} 篇 · 作文 ${weekWrite} 篇</p></div>
          <div class="grid grid-cols-7 gap-1">${days7.map(dt => { const any = v79DayAny(dt); const isT = dt === today; return `<div class="text-center rounded-lg py-1.5 border" style="background:${any ? "#CFFAFE" : "#FFFFFF"};border-color:${isT ? "#0891B2" : "#E2E8F0"}"><div class="text-[9px] text-slate-400">${dt.slice(5).replace("-", "/")}</div><div class="text-[11px] font-black mt-0.5" style="color:${any ? "#0E7490" : "#CBD5E1"}">${any ? "✓" : "·"}</div></div>`; }).join("")}</div>
          <div class="rounded-xl bg-white/80 border border-cyan-100 p-2.5 text-[11px] text-slate-600 leading-relaxed"><b style="color:#0E7490">本周只抓三件事：</b>生词回炉 3 次、精读 4 篇、作文 2 篇。完不成先保阅读，别用背单词逃避阅读。</div>`;
      }
      // 四格统计
      const ws = v79WordStats();
      const readDone = d.readings.filter(x => x.done).length;
      const writeDone = d.writings.filter(x => x.done).length;
      const avgRead = d.readings.filter(x => Number(x.accuracy) > 0).length ? Math.round(d.readings.filter(x => Number(x.accuracy) > 0).reduce((a, x) => a + Number(x.accuracy), 0) / d.readings.filter(x => Number(x.accuracy) > 0).length) : 0;
      const stats = document.getElementById("v79Stats");
      if (stats) stats.innerHTML = [
        ["词汇总量", ws.total + " 词", "已掌握 " + ws.mastered],
        ["阅读完成", readDone + " 篇", avgRead ? "平均正确率 " + avgRead + "%" : "待录正确率"],
        ["作文完成", writeDone + " 篇", "小作文 / 大作文"],
        ["本周打卡", v79StreakWeek() + "/7 天", "英语不断线"]
      ].map(x => `<div class="rounded-2xl border border-slate-200 bg-white p-3"><div class="text-[10px] text-slate-400">${x[0]}</div><div class="text-lg font-black tabular-nums mt-0.5" style="color:#B45309">${x[1]}</div><div class="text-[10px] text-slate-500 mt-0.5">${x[2]}</div></div>`).join("");
      v79RenderWords();
      v79RenderReadings();
      v79RenderWritings();
      v79RenderDrills();
      ["words", "reading", "writing"].forEach(m => v79RenderFiles(m));
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }
    function v79RenderWords() {
      const box = document.getElementById("v79Words");
      if (!box) return;
      const d = v79Data();
      const ws = v79WordStats();
      const idx = v62W ? Math.min(v62W.idx, v62W.queue.length) : 0;
      const totalQ = v62W ? v62W.queue.length : 0;
      const nextW = window.V95_VOCAB_DATA && v62W && v62W.queue[v62W.idx] ? v62W.queue[v62W.idx] : "";
      const rows = d.words.slice(0, 20).map(w => `<div class="flex items-center justify-between gap-2 rounded-lg border border-amber-100 bg-white px-2 py-1.5"><div class="min-w-0"><div class="text-[11px] font-bold text-[#7C2D12]">${escapeHtml(w.w)}</div><div class="text-[10px] text-slate-500 truncate">${escapeHtml(w.d || "未填释义")}</div></div><button type="button" data-v79-word-del="${w.id}" class="text-[10px] text-slate-400 hover:text-[#B91C1C] shrink-0">删</button></div>`).join("");
      box.className = "rounded-2xl border p-4 shadow-sm space-y-3";
      box.style.cssText = "background:#FFFBEB;border-color:#FDE68A";
      box.innerHTML = `<div class="flex flex-wrap items-start justify-between gap-2"><div><h2 class="text-base font-bold flex items-center gap-2" style="color:#B45309"><i data-lucide="book-open" class="w-4 h-4"></i>单词</h2><p class="text-[11px] text-slate-500 mt-0.5">内置 ${ws.total - ws.custom} 词 + 自传 ${ws.custom} 词 · 已掌握 ${ws.mastered} · 今日 ${idx}/${totalQ}</p></div><div class="flex gap-1.5"><button type="button" data-v79-toggle="words" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold" style="background:#B45309;color:#FFFBEB">＋ 上传单词</button><button type="button" data-v79-go-words class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-amber-300 bg-white text-[#B45309]">去背单词</button></div></div>
        <div class="rounded-xl border border-amber-200 bg-white p-3 flex items-center justify-between gap-2"><div><div class="text-[10px] text-slate-400">下一个词</div><div class="text-lg font-black" style="color:#7C2D12">${nextW ? escapeHtml(nextW) : window.V95_VOCAB_DATA ? "今日已过完" : "等待词库加载"}</div></div><div class="text-[10px] text-slate-500 text-right">单词卡在今日页<br>自动按 1/2/4/7/15/30/60 天回炉</div></div>
        <div id="v79WordsForm" class="hidden rounded-xl border border-amber-200 bg-white p-3 space-y-2">
          <div class="text-[11px] font-bold text-[#B45309]">上传单词表 / 粘贴单词</div>
          <input id="v79WordFile" type="file" multiple accept=".txt,.csv,.md,.json,image/*,.pdf" class="hidden" />
          <label for="v79WordFile" class="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg border border-dashed border-amber-300 bg-amber-50/60 text-[10px] font-bold text-[#B45309] cursor-pointer">选择文件：TXT / CSV / JSON / 图片 / PDF</label>
          <textarea id="v79WordText" rows="4" placeholder="每行一个，支持：abandon	放弃 / benefit, 好处 / conduct - 行为" class="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-200"></textarea>
          <div class="flex gap-2"><button type="button" data-v79-add-words class="flex-1 py-2 rounded-lg text-[11px] font-bold" style="background:#F59E0B;color:#FFFFFF">导入文字</button><span class="text-[10px] text-slate-400 self-center">TXT / CSV / JSON 会自动解析</span></div>
        </div>
        ${d.words.length ? `<div><div class="text-[10px] font-bold text-slate-500 mb-1">我上传的生词（${d.words.length}）</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">${rows}</div></div>` : '<div class="text-[10px] text-slate-400">还没有自传单词；上传后会直接进入今日背单词队列。</div>'}
        <div><div class="text-[10px] font-bold text-slate-500 mb-1">单词附件</div><div id="v79WordsFiles" class="space-y-1.5"><div class="text-[10px] text-slate-400">加载中...</div></div></div>`;
    }
    function v79RenderReadings() {
      const box = document.getElementById("v79Reading");
      if (!box) return;
      const d = v79Data();
      const items = d.readings.slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      const done = items.filter(x => x.done).length;
      const avg = items.filter(x => Number(x.accuracy) > 0).length ? Math.round(items.filter(x => Number(x.accuracy) > 0).reduce((a, x) => a + Number(x.accuracy), 0) / items.filter(x => Number(x.accuracy) > 0).length) : 0;
      const list = items.length ? items.map(x => `<div class="rounded-xl border border-cyan-200 bg-white p-2.5 space-y-1.5">
        <div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="text-[11px] font-bold text-slate-800 break-words">${escapeHtml(x.title || "未命名阅读")}</div><div class="text-[9px] text-slate-400 mt-0.5">${escapeHtml(x.source || "自建")} · ${x.questions ? x.questions + " 题" : "未填题量"} ${Number(x.accuracy) ? "· 正确率 " + x.accuracy + "%" : ""} · ${(x.content || "").length} 字符</div></div><div class="flex items-center gap-1 shrink-0"><label class="flex items-center gap-1 text-[10px] text-slate-500 cursor-pointer"><input type="checkbox" data-v79-read-done="${x.id}" ${x.done ? "checked" : ""} class="w-3.5 h-3.5" />完成</label><button type="button" data-v79-read-del="${x.id}" class="px-1 text-[10px] text-slate-400 hover:text-[#B91C1C]">删</button></div></div>
        ${x.content ? `<details class="text-[10px] text-slate-600"><summary class="cursor-pointer text-[#0E7490]">展开原文 / 笔记</summary><pre class="mt-1.5 whitespace-pre-wrap leading-relaxed max-h-48 overflow-auto bg-cyan-50/50 rounded-lg p-2">${escapeHtml(x.content)}</pre></details>` : '<div class="text-[10px] text-slate-400">仅附件，无文字正文</div>'}
      </div>`).join("") : '<div class="text-[11px] text-slate-400 py-3">还没有阅读记录。上传一篇真题，或把文章正文直接粘进来。</div>';
      box.className = "rounded-2xl border p-4 shadow-sm space-y-3";
      box.style.cssText = "background:#ECFEFF;border-color:#A5F3FC";
      box.innerHTML = `<div class="flex flex-wrap items-start justify-between gap-2"><div><h2 class="text-base font-bold flex items-center gap-2" style="color:#0E7490"><i data-lucide="newspaper" class="w-4 h-4"></i>阅读</h2><p class="text-[11px] text-slate-500 mt-0.5">${items.length} 篇 · 完成 ${done} · ${avg ? "平均正确率 " + avg + "%" : "正确率待录"} · 每篇按「定位句 → 选项比错 → 主旨」复盘</p></div><button type="button" data-v79-toggle="reading" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold" style="background:#0891B2;color:#FFFFFF">＋ 上传阅读</button></div>
        <div id="v79ReadingForm" class="hidden rounded-xl border border-cyan-200 bg-white p-3 space-y-2">
          <div class="grid grid-cols-2 gap-2"><input id="v79ReadTitle" placeholder="标题，如 2024 Text 2" class="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px]" /><input id="v79ReadSource" placeholder="来源 / 题型，如 英语二真题" class="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px]" /></div>
          <div class="grid grid-cols-2 gap-2"><input id="v79ReadAccuracy" type="number" min="0" max="100" placeholder="正确率 %" class="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px]" /><input id="v79ReadQuestions" type="number" min="1" max="20" placeholder="题量，如 5" class="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px]" /></div>
          <textarea id="v79ReadContent" rows="4" placeholder="粘贴文章正文、生词、定位句和错因；也可以只传文件。" class="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] leading-relaxed"></textarea>
          <input id="v79ReadFile" type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.md,.html" class="hidden" />
          <label for="v79ReadFile" class="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg border border-dashed border-cyan-300 bg-cyan-50/60 text-[10px] font-bold text-[#0E7490] cursor-pointer">选择阅读附件：图片 / PDF / Word / TXT / MD</label>
          <button type="button" data-v79-add-reading class="w-full py-2 rounded-lg text-[11px] font-bold" style="background:#0E7490;color:#FFFFFF">保存阅读记录</button>
        </div>
        <div class="space-y-2">${list}</div>
        <div><div class="text-[10px] font-bold text-slate-500 mb-1">阅读附件</div><div id="v79ReadingFiles" class="space-y-1.5"><div class="text-[10px] text-slate-400">加载中...</div></div></div>`;
    }
    function v79RenderWritings() {
      const box = document.getElementById("v79Writing");
      if (!box) return;
      const d = v79Data();
      const items = d.writings.slice().sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      const done = items.filter(x => x.done).length;
      const scored = items.filter(x => Number(x.score) > 0);
      const avg = scored.length ? (scored.reduce((a, x) => a + Number(x.score), 0) / scored.length).toFixed(1) : "--";
      const list = items.length ? items.map(x => `<div class="rounded-xl border border-blue-200 bg-white p-2.5 space-y-1.5">
        <div class="flex items-start justify-between gap-2"><div class="min-w-0"><div class="flex items-center gap-1.5"><span class="px-1.5 py-0.5 rounded text-[9px] font-bold" style="background:#EFF6FF;color:#1D4ED8">${x.type === "small" ? "小作文" : "大作文"}</span><span class="text-[11px] font-bold text-slate-800 break-words">${escapeHtml(x.title || "未命名作文")}</span></div><div class="text-[9px] text-slate-400 mt-1">${Number(x.score) ? "自评 " + x.score + " 分" : "未自评"} · ${(x.content || "").length} 字符</div></div><div class="flex items-center gap-1 shrink-0"><label class="flex items-center gap-1 text-[10px] text-slate-500 cursor-pointer"><input type="checkbox" data-v79-write-done="${x.id}" ${x.done ? "checked" : ""} class="w-3.5 h-3.5" />完成</label><button type="button" data-v79-write-del="${x.id}" class="px-1 text-[10px] text-slate-400 hover:text-[#B91C1C]">删</button></div></div>
        ${x.content ? `<details class="text-[10px] text-slate-600"><summary class="cursor-pointer text-[#1D4ED8]">展开作文 / 批注</summary><pre class="mt-1.5 whitespace-pre-wrap leading-relaxed max-h-52 overflow-auto bg-blue-50/50 rounded-lg p-2">${escapeHtml(x.content)}</pre></details>` : '<div class="text-[10px] text-slate-400">仅附件，无文字正文</div>'}
      </div>`).join("") : '<div class="text-[11px] text-slate-400 py-3">还没有作文记录。先保存一篇，哪怕只写 3 句。</div>';
      box.className = "rounded-2xl border p-4 shadow-sm space-y-3";
      box.style.cssText = "background:#EFF6FF;border-color:#BFDBFE";
      box.innerHTML = `<div class="flex flex-wrap items-start justify-between gap-2"><div><h2 class="text-base font-bold flex items-center gap-2" style="color:#1D4ED8"><i data-lucide="pen-line" class="w-4 h-4"></i>作文</h2><p class="text-[11px] text-slate-500 mt-0.5">${items.length} 篇 · 完成 ${done} · 平均自评 ${avg} 分 · 小作文 10 分 / 大作文 15 分</p></div><button type="button" data-v79-toggle="writing" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold" style="background:#1D4ED8;color:#FFFFFF">＋ 上传作文</button></div>
        <div id="v79WritingForm" class="hidden rounded-xl border border-blue-200 bg-white p-3 space-y-2">
          <div class="grid grid-cols-3 gap-2"><select id="v79WriteType" class="rounded-lg border border-slate-200 px-2 py-2 text-[11px]"><option value="small">小作文</option><option value="big">大作文</option></select><input id="v79WriteTitle" placeholder="题目 / 主题" class="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px]" /><input id="v79WriteScore" type="number" min="0" max="20" step="0.5" placeholder="自评分数" class="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px]" /></div>
          <textarea id="v79WriteContent" rows="4" placeholder="粘贴作文正文、模板、批注或老师修改意见。" class="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] leading-relaxed"></textarea>
          <input id="v79WriteFile" type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.md,.html" class="hidden" />
          <label for="v79WriteFile" class="flex items-center justify-center gap-1.5 w-full py-2 rounded-lg border border-dashed border-blue-300 bg-blue-50/60 text-[10px] font-bold text-[#1D4ED8] cursor-pointer">选择作文附件：手写图 / PDF / Word / TXT / MD</label>
          <button type="button" data-v79-add-writing class="w-full py-2 rounded-lg text-[11px] font-bold" style="background:#1D4ED8;color:#FFFFFF">保存作文记录</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${V79_WRITE_TPL.map((t, i) => `<button type="button" data-v79-copy-tpl="${i}" class="text-left rounded-xl border border-blue-100 bg-white p-2.5 hover:border-blue-300"><div class="text-[10px] font-bold text-[#1D4ED8]">${t.t}</div><div class="text-[9px] text-slate-500 mt-1 leading-relaxed">${t.d}</div><div class="text-[9px] text-[#0891B2] mt-1">点一下复制模板</div></button>`).join("")}</div>
        <div class="space-y-2">${list}</div>
        <div><div class="text-[10px] font-bold text-slate-500 mb-1">作文附件 / 范文</div><div id="v79WritingFiles" class="space-y-1.5"><div class="text-[10px] text-slate-400">加载中...</div></div></div>`;
    }
    function v79RenderDrills() {
      const box = document.getElementById("v79Drills");
      if (!box) return;
      const d = v79Data();
      const today = v79TodayKey();
      const weekStart = srAddDays(today, -6);
      const weekCount = k => Object.keys(d.drills || {}).filter(dt => dt >= weekStart).reduce((a, dt) => a + Number((d.drills[dt] || {})[k] || 0), 0);
      box.className = "rounded-2xl border p-4 shadow-sm space-y-3";
      box.style.cssText = "background:#F8FAFC;border-color:#E2E8F0";
      box.innerHTML = `<div><h2 class="text-base font-bold flex items-center gap-2" style="color:#475569"><i data-lucide="target" class="w-4 h-4"></i>真题与专项</h2><p class="text-[11px] text-slate-500 mt-0.5">只记完成篇数，不制造假进度；每篇做完都回阅读/作文里保存一次</p></div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">${V79_DRILLS.map(x => { const todayN = Number((d.drills[today] || {})[x.k] || 0); return `<div class="rounded-xl border p-2.5" style="background:${x.bg};border-color:${x.color}33"><div class="text-[10px] font-bold" style="color:${x.color}">${x.n}</div><div class="text-[9px] text-slate-400">${x.score}</div><div class="flex items-end justify-between mt-1.5"><div><div class="text-lg font-black tabular-nums" style="color:${x.color}">${todayN}</div><div class="text-[9px] text-slate-400">今日 · 本周 ${weekCount(x.k)}</div></div><button type="button" data-v79-drill="${x.k}" class="w-7 h-7 rounded-lg text-sm font-black" style="background:${x.color};color:#FFFFFF">+</button></div></div>`; }).join("")}</div>
        <div class="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5"><div class="text-[10px] font-bold text-slate-500">英语二卷面结构（100 分，180 分钟）</div><div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10px]">${[["完形", "10 分 / 20 题"], ["阅读", "40 分 / 20 题"], ["新题型", "10 分 / 5 题"], ["翻译", "15 分 / 1 段"], ["小作文", "10 分"], ["大作文", "15 分"]].map(x => `<div class="rounded-lg bg-slate-50 px-2 py-1.5"><b class="text-slate-700">${x[0]}</b><span class="text-slate-400 ml-1">${x[1]}</span></div>`).join("")}</div></div>
        <div class="flex flex-wrap gap-2"><button type="button" data-v79-go="paperlib" class="px-3 py-1.5 rounded-lg text-[10px] font-bold border border-cyan-200 bg-cyan-50 text-[#0E7490]">英语真题 / 试卷库 →</button><button type="button" data-v79-go="exam" class="px-3 py-1.5 rounded-lg text-[10px] font-bold border border-amber-200 bg-amber-50 text-[#B45309]">3 小时套卷 →</button><button type="button" data-v79-go="review" class="px-3 py-1.5 rounded-lg text-[10px] font-bold border border-slate-200 bg-white text-slate-600">英语错题 →</button></div>`;
    }
    async function v79RenderFiles(module) {
      const box = document.getElementById("v79" + module.charAt(0).toUpperCase() + module.slice(1) + "Files");
      if (!box) return;
      box.innerHTML = await v79FileHtml(module);
    }
    function v79ScrollTo(id) {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function v79GoWords() {
      selectDate(v79TodayKey(), true);
      const card = document.getElementById("v62WordCard");
      card.closest(".v17-card").style.setProperty("display", "block", "important");
      v62RenderWord();
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    function v79JumpTask(tid) {
      selectDate(v79TodayKey(), true);
      setTimeout(() => {
        const card = document.querySelector('#timelineContainer article[data-task-id="' + tid + '"]');
        if (!card) return;
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.style.outline = "3px solid #00BFFF";
        card.style.outlineOffset = "2px";
        setTimeout(() => { card.style.outline = ""; card.style.outlineOffset = "0px"; }, 1600);
      }, 160);
    }
    async function v79AddReading() {
      const d = v79Data();
      const title = (document.getElementById("v79ReadTitle") || {}).value || "";
      const source = (document.getElementById("v79ReadSource") || {}).value || "";
      const content = (document.getElementById("v79ReadContent") || {}).value || "";
      const fileEl = document.getElementById("v79ReadFile");
      const files = fileEl && fileEl.files ? fileEl.files : [];
      if (!title.trim() && !content.trim() && !files.length) { showToast("至少填标题、正文或选一个文件"); return; }
      d.readings.unshift({ id: v79Id("read"), title: title.trim() || ("阅读 " + (d.readings.length + 1)), source: source.trim(), content: content.trim(), accuracy: Number((document.getElementById("v79ReadAccuracy") || {}).value) || 0, questions: Number((document.getElementById("v79ReadQuestions") || {}).value) || 0, done: false, createdAt: new Date().toISOString() });
      v79Save(d);
      if (files.length) await v79Upload("reading", files);
      v79RenderAll();
      showToast("阅读记录已保存");
    }
    async function v79AddWriting() {
      const d = v79Data();
      const type = (document.getElementById("v79WriteType") || {}).value || "small";
      const title = (document.getElementById("v79WriteTitle") || {}).value || "";
      const content = (document.getElementById("v79WriteContent") || {}).value || "";
      const fileEl = document.getElementById("v79WriteFile");
      const files = fileEl && fileEl.files ? fileEl.files : [];
      if (!title.trim() && !content.trim() && !files.length) { showToast("至少填题目、正文或选一个文件"); return; }
      d.writings.unshift({ id: v79Id("write"), type, title: title.trim() || (type === "small" ? "小作文练习" : "大作文练习"), content: content.trim(), score: Number((document.getElementById("v79WriteScore") || {}).value) || 0, done: false, createdAt: new Date().toISOString() });
      v79Save(d);
      if (files.length) await v79Upload("writing", files);
      v79RenderAll();
      showToast("作文记录已保存");
    }

    // ==================== V78 功能总览：全部模块入口 / 每日顺序 / 封版说明 ====================
    const V78_FEATURE_GROUPS = [
      {
        title: "每日主线", icon: "sun", color: "#0891B2", bg: "#ECFEFF",
        items: [
          { n: "今日打卡", d: "391 天任务、一键开始、跳过/顺延、正在进行直达、速记", go: "today" },
          { n: "番茄专注钟", d: "25 / 45 / 60 分钟，静音提醒，结束后自动记入今日专注分钟", go: "pomodoro" },
          { n: "专注视图", d: "收起低频模块，只留今日任务和计时，减少干扰", go: "focus" },
          { n: "每日完工复盘", d: "三科三栏复盘、知识点/错因/方法、附件、完工总复盘", go: "today" }
        ]
      },
      {
        title: "学科与题库", icon: "book-open", color: "#0369A1", bg: "#EFF6FF",
        items: [
          { n: "考研英语（二）", d: "单词/阅读/作文独立打卡，上传词表、文章、范文，文件和文字都能存", go: "english" },
          { n: "科目列表", d: "数二 / 844 信号 / 英语 / 政治：单科进度、试卷、资料、院校信息", go: "subjects" },
          { n: "题库 · 公式 / 背记库", d: "公式速查卡、知识图、内置 PDF 页、每日背记、随手搜", go: "paperlib" },
          { n: "本地资料库", d: "按科目上传题目、试卷、笔记图片和压缩包，离线保存", go: "subjects" },
          { n: "绘图工作台", d: "函数/信号绘图、卷积六步、特征点、参考线、导数积分叠加", go: "plotter" },
          { n: "初试日专属页", d: "倒计时、证件文具清单、考前流程、状态卡", go: "examday" }
        ]
      },
      {
        title: "套卷与批改", icon: "file-check-2", color: "#B45309", bg: "#FFFBEB",
        items: [
          { n: "3 小时考卷", d: "整卷计时、答题卡、录分、订正状态、答题卡拍照", go: "exam" },
          { n: "套卷计时舱", d: "与今日计时器共用时钟，分段检查点、用时回填", go: "exam" },
          { n: "AI 批改", d: "拍答题卡或上传报告，自动回填逐题分数与总结", go: "exam" },
          { n: "单卷复盘", d: "分数/得分率、失分结构、章节 Top、错题一键入库、公式回看、PNG", go: "exam" },
          { n: "844 交卷自检", d: "文字前缀、符号下标、ROC、0- 到 0+ 等 10 条扣分点", go: "exam" }
        ]
      },
      {
        title: "复盘与检索", icon: "search-check", color: "#0E7490", bg: "#ECFEFF",
        items: [
          { n: "错题本", d: "标签、知识点筛选、附件、试卷题号反跳、打印清单", go: "review" },
          { n: "随机抽题 / 盲测", d: "隐藏错因提示，先自测再标 √ 已熟或继续回炉", go: "random" },
          { n: "每周自动复盘", d: "完成率、分科投入、逾期、错题知识点 Top、建议、PNG", go: "weekly" },
          { n: "数据热力图", d: "科目 × 周的计划完成、错题、逐题失分热力分布", go: "calendar" },
          { n: "全局搜索", d: "任务、公式、背记、错题、复盘、考卷、题号一网打尽（Ctrl+K）", go: "search" }
        ]
      },
      {
        title: "规划与统计", icon: "calendar-range", color: "#1D4ED8", bg: "#EFF6FF",
        items: [
          { n: "391 天规划 / 排期", d: "全周期 66 场考卷、科目计划、阶段目标、折叠搜索", go: "subjects" },
          { n: "日历 / 里程碑 / 打卡热力", d: "月历、连续打卡、关键节点、今日速览", go: "calendar" },
          { n: "总分 / 上岸差距", d: "最近三次四科均分 vs 目标分 vs 参考线，每周需追分数", go: "calendar" },
          { n: "计划 vs 实际", d: "计划时长与计时入账对比，找偏差最大的科目", go: "exam" },
          { n: "报名 / 关键节点", d: "预报名、正式报名、确认、准考证、考试日提醒", go: "calendar" }
        ]
      },
      {
        title: "数据与设置", icon: "database", color: "#475569", bg: "#F8FAFC",
        items: [
          { n: "Gist 云同步", d: "多设备推送/拉取，换手机不丢打卡、错题和图纸", go: "sync" },
          { n: "备份 / 导入", d: "完整备份、轻量备份、导入预览与合并", go: "backup" },
          { n: "离线缓存", d: "首次联网后全站离线可用，检测新版会提示刷新", go: "offline" },
          { n: "护眼夜间模式", d: "顶部月亮/太阳一键切换，设置会记住", go: "theme" },
          { n: "导出安排", d: "完整安排给 AI 重排，或导出今日起精简版直接粘贴", go: "backup" }
        ]
      }
    ];

    function v78TodayStats() {
      let total = 0, done = 0;
      const today = getRealTodayIso();
      const rec = (SCHEDULE_MAP[today] || null);
      const checks = appState.checkins[today] || {};
      (rec ? (rec.tasks || []) : []).forEach(t => { total++; if (checks[t.id] && checks[t.id].done) done++; });
      let focusMin = 0, pomos = 0;
      try { const p = v64PomoDay(); focusMin = p.min || 0; pomos = p.n || 0; } catch (e) {}
      const todayMistakes = (appState.mistakes || []).filter(m => m.date === today).length;
      return { total, done, focusMin, pomos, todayMistakes, rate: total ? Math.round(done / total * 100) : 0 };
    }

    function v78RenderFeatureMap() {
      const box = document.getElementById("featureMapBody");
      if (!box) return;
      const s = v78TodayStats();
      const steps = [
        ["① 早上", "打开今日打卡，先点「开始计时」锁定第一项"],
        ["② 白天", "3h 考卷 / 题库 / 错题本，做完随手拍照或入库"],
        ["③ 晚上", "勾完成 → 三栏复盘 → 写 1 个最痛错因"],
        ["④ 每周", "周报 → 单卷复盘 → 下周重排，只补最弱 1–2 项"]
      ];
      const statPills = [
        ["今日任务", s.done + "/" + s.total + " · " + s.rate + "%"],
        ["今日专注", s.focusMin + " 分钟 · " + s.pomos + " 个番茄"],
        ["今日错题", s.todayMistakes + " 条"]
      ].map(x => `<div class="rounded-xl border border-slate-200 bg-white px-2.5 py-2"><div class="text-[10px] text-slate-400">${x[0]}</div><div class="text-[11px] font-bold text-[#0369A1] tabular-nums mt-0.5">${x[1]}</div></div>`).join("");
      box.innerHTML = `
        <div class="rounded-2xl border border-cyan-200 bg-white p-3 space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2"><div class="text-xs font-bold text-[#0369A1]">每天固定顺序（照这个走就不会乱）</div><div class="text-[10px] text-slate-400">共 6 大类 · 30+ 入口</div></div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${steps.map(x => `<div class="rounded-xl bg-cyan-50/60 border border-cyan-100 p-2.5"><div class="text-[11px] font-bold text-[#0369A1]">${x[0]}</div><div class="text-[11px] text-slate-600 mt-1 leading-relaxed">${x[1]}</div></div>`).join("")}</div>
          <div class="grid grid-cols-3 gap-2">${statPills}</div>
        </div>
        ${V78_FEATURE_GROUPS.map(g => `
          <div class="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
            <div class="flex items-center gap-2"><div class="w-7 h-7 rounded-lg flex items-center justify-center" style="background:${g.bg};color:${g.color}"><i data-lucide="${g.icon}" class="w-4 h-4"></i></div><div class="text-xs font-bold" style="color:${g.color}">${g.title}</div></div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              ${g.items.map(it => `<div class="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 flex items-start gap-2">
                <div class="min-w-0 flex-1"><div class="text-[11px] font-bold text-slate-700">${escapeHtml(it.n)}</div><div class="text-[10px] text-slate-500 leading-relaxed mt-0.5">${escapeHtml(it.d)}</div></div>
                <button type="button" data-v78-go="${it.go}" class="shrink-0 px-2 py-1 rounded-lg border text-[10px] font-semibold" style="border-color:${g.color}33;background:${g.bg};color:${g.color}">打开</button>
              </div>`).join("")}
            </div>
          </div>
        `).join("")}
        <div class="rounded-2xl border border-amber-200 bg-amber-50/50 p-3 text-[11px] text-amber-900 leading-relaxed">
          <b>快捷键：</b>Ctrl / Cmd + K 打开全局搜索，Esc 关闭弹层。所有数据默认只存本机，换设备前先做一次「完整备份」或「Gist 云同步」。
        </div>`;
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    function v78OpenFeatureMap() {
      v78RenderFeatureMap();
      const modal = document.getElementById("featureMapModal");
      if (modal) modal.classList.remove("hidden");
    }

    function v78GoFeature(target) {
      const modal = document.getElementById("featureMapModal");
      if (modal) modal.classList.add("hidden");
      const openWeekly = () => { const b = document.getElementById("btnOpenWeeklyReport"); if (b) b.click(); };
      const openSearch = () => { const b = document.getElementById("btnOpenSearch"); if (b && b.offsetParent !== null) b.click(); else { const s = document.getElementById("btnSidebarSearch"); if (s) s.click(); } };
      const direct = ["today", "subjects", "cet4", "english", "exam", "review", "calendar", "plotter", "paperlib", "examday"];
      if (direct.indexOf(target) !== -1) { switchTab(target); return; }
      if (target === "weekly") { setTimeout(openWeekly, 60); return; }
      if (target === "search") { setTimeout(openSearch, 60); return; }
      if (target === "sync") { const b = document.getElementById("btnOpenSync"); if (b) b.click(); return; }
      if (target === "backup") { const b = document.getElementById("btnExportJson"); if (b) b.click(); return; }
      if (target === "theme") { const b = document.getElementById("btnTopTheme"); if (b) b.click(); return; }
      if (target === "offline") { showToast("全站已离线缓存；看到「检测到新版」时点立即刷新即可"); return; }
      if (target === "pomodoro") {
        switchTab("today");
        setTimeout(() => { const el = document.getElementById("v64PomoStat"); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }, 80);
        return;
      }
      if (target === "focus") {
        switchTab("today");
        setTimeout(() => { if (typeof v65SetView === "function") v65SetView("focus"); }, 80);
        return;
      }
      if (target === "random") {
        switchTab("review");
        setTimeout(() => { const el = document.getElementById("quizResultsContainer"); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); }, 80);
      }
    }

    // 6) Dark Mode + Keyboard Shortcuts + Online/Offline + PWA Service Worker Registration
    function applyTheme(dark) {
      document.documentElement.classList.toggle("dark-mode", dark);
      ["themeIcon", "themeIconTop"].forEach((id) => {
        const ic = document.getElementById(id);
        if (ic) ic.setAttribute("data-lucide", dark ? "sun" : "moon");
      });
      const lab = document.getElementById("themeLabelTop");
      if (lab) lab.textContent = dark ? "日间" : "护眼";
      const topBtn = document.getElementById("btnTopTheme");
      if (topBtn) {
        topBtn.setAttribute("aria-pressed", dark ? "true" : "false");
        topBtn.title = dark ? "切换到日间浅色模式" : "切换护眼夜间模式";
      }
      if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
    }

    function initThemeToggle() {
      let isDark = false;
      try { isDark = localStorage.getItem(THEME_STORAGE_KEY) === "dark"; } catch (e) {}
      applyTheme(isDark);
      const toggle = () => {
        isDark = !isDark;
        try { localStorage.setItem(THEME_STORAGE_KEY, isDark ? "dark" : "light"); } catch (e) {}
        applyTheme(isDark);
        showToast(isDark ? "已切换至护眼夜间模式" : "已切换至日间浅色模式");
      };
      ["btnToggleTheme", "btnTopTheme"].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener("click", toggle);
      });
    }

    function initNetworkStatusIndicator() {
      const badge = document.getElementById("pwaOfflineBadge");
      if (!badge) return;
      const syncOnline = () => {
        if (navigator.onLine) {
          badge.classList.add("hidden");
          badge.classList.remove("inline-flex");
        } else {
          badge.classList.remove("hidden");
          badge.classList.add("inline-flex");
        }
      };
      syncOnline();
      window.addEventListener("online", () => { syncOnline(); showToast("网络已恢复，云同步可用"); });
      window.addEventListener("offline", () => { syncOnline(); showToast("当前处于离线状态，打卡数据将安全保存至本机"); });
    }

    function registerPwaServiceWorker() {
      const isHttp = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
      if (!isHttp) {
        // Running inside local file:// or Canvas preview -> fallback to inline manifest
        attachInlineManifest();
        return;
      }
      if (!("serviceWorker" in navigator)) return;
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((reg) => {
        try { reg.update().catch(() => {}); } catch (_) {}
        let refreshing = false;
        let pendingAutoReload = false;
        const isBusyStudying = () => {
          try {
            if (window.__kaoyanSyncInFlight) return true;
            const sm = document.getElementById("syncModal");
            if (sm && !sm.classList.contains("hidden")) return true;
            if (typeof appState !== "undefined" && appState && appState.timer && appState.timer.running) return true;
            const ae = document.activeElement;
            if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
          } catch (_) {}
          return false;
        };
        const safeAutoReload = (worker) => {
          if (refreshing) return;
          try {
            const lastAt = Number(sessionStorage.getItem("kaoyan28_v179_reloaded_at") || 0);
            if (Date.now() - lastAt < 15000) return;
          } catch (_) {}
          if (isBusyStudying()) {
            pendingAutoReload = true;
            if (worker) try { worker.postMessage({ type: "SKIP_WAITING" }); } catch (_) {}
            return;
          }
          refreshing = true;
          try { sessionStorage.setItem("kaoyan28_v179_reloaded_at", String(Date.now())); } catch (_) {}
          if (worker) try { worker.postMessage({ type: "SKIP_WAITING" }); } catch (_) {}
          window.location.reload();
        };
        const flushPendingReload = () => {
          if (pendingAutoReload && !isBusyStudying()) {
            pendingAutoReload = false;
            safeAutoReload(null);
          }
        };
        navigator.serviceWorker.addEventListener("controllerchange", () => {
          if (!hadController) return;
          safeAutoReload(null);
        });
        navigator.serviceWorker.addEventListener("message", (ev) => {
          if (ev.data && ev.data.type === "APP_UPDATED") safeAutoReload(null);
        });
        if (reg.waiting) safeAutoReload(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) {
              safeAutoReload(nw);
            }
          });
        });
        let lastSwCheck = Date.now();
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") {
            flushPendingReload();
            if (Date.now() - lastSwCheck > 1800000) {
              lastSwCheck = Date.now();
              try { reg.update(); } catch (_) {}
            }
          }
        });
        document.addEventListener("focusout", () => { setTimeout(flushPendingReload, 400); });
      }).catch(() => {});
    }

    function bindEnhancedFeatureEvents() {
      // Weekly Report Modal triggers
      const openWeekly = () => openWeeklyReportModal();
      const b1 = document.getElementById("btnOpenWeeklyReport");
      const b2 = document.getElementById("btnCalWeeklyReport");
      if (b1) b1.addEventListener("click", openWeekly);
      if (b2) b2.addEventListener("click", openWeekly);

      const closeW = () => document.getElementById("weeklyReportModal").classList.add("hidden");
      const bClose = document.getElementById("btnCloseWeeklyModal");
      if (bClose) bClose.addEventListener("click", closeW);
      const selW = document.getElementById("weeklyReportRange");
      if (selW) selW.addEventListener("change", (e) => renderWeeklyReport(e.target.value));
      const bCopyW = document.getElementById("btnCopyWeeklyMd");
      if (bCopyW) bCopyW.addEventListener("click", () => copyTextSmart(lastGeneratedWeeklyMd, "已复制 Markdown 每周备考诊断报告！"));
      const bDownW = document.getElementById("btnDownloadWeeklyMd");
      if (bDownW) bDownW.addEventListener("click", () => {
        const blob = new Blob([lastGeneratedWeeklyMd], { type: "text/markdown;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `28考研备考诊断周报_${getRealTodayIso()}.md`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("已导出 Markdown 诊断周报！");
      });
      const bPngW = document.getElementById("btnExportWeeklyPng");
      if (bPngW) bPngW.addEventListener("click", v77ExportWeeklyPng);

      // Subject Hub delegation for Matrix, Reviews Handbook, Local Repo
      const subBody = document.getElementById("subSectionBody");
      if (subBody) {
        subBody.addEventListener("click", async (e) => {
          const meta = SUBJECT_HUB_META[activeSubjectHub];
          // Matrix toggle
          const mToggle = e.target.closest("[data-matrix-toggle]");
          if (mToggle) {
            const id = mToggle.dataset.matrixToggle;
            const mat = ensureMasteryMatrix()[activeSubjectHub];
            const item = mat.find((x) => x.id === id);
            if (item) {
              item.state = ((Number(item.state) || 0) + 1) % 4;
              saveState();
              renderSubjectsView();
              showToast(`${item.label} → ${MATRIX_STATES[item.state].label}`);
            }
            return;
          }
          // Matrix delete
          const mDel = e.target.closest("[data-matrix-del]");
          if (mDel) {
            const id = mDel.dataset.matrixDel;
            const mat = ensureMasteryMatrix();
            mat[activeSubjectHub] = mat[activeSubjectHub].filter((x) => x.id !== id);
            saveState();
            renderSubjectsView();
            showToast("已删除该矩阵格子");
            return;
          }
          // Matrix add
          if (e.target.closest("#btnMatrixAdd")) {
            const inp = document.getElementById("matrixAddInput");
            const label = inp ? inp.value.trim() : "";
            if (!label) { showToast("请输入格子名称"); return; }
            ensureMasteryMatrix()[activeSubjectHub].push({ id: "c_" + Date.now(), label, state: 0 });
            saveState();
            renderSubjectsView();
            showToast(`已添加「${label}」至通关矩阵`);
            return;
          }
          if (e.target.closest("#btnMatrixEditToggle")) {
            matrixEditMode = !matrixEditMode;
            renderSubjectsView();
            return;
          }
          // Copy Pitfall Handbook
          if (e.target.closest("#btnCopyPitfallHandbook")) {
            copySubjectPitfallHandbook(meta);
            return;
          }
          // Repo category filter
          const catBtn = e.target.closest("[data-repo-cat]");
          if (catBtn) {
            subRepoCategoryFilter = catBtn.dataset.repoCat;
            renderSubjectsView();
            return;
          }
          // Repo file preview
          const viewBtn = e.target.closest("[data-repo-view-id]");
          if (viewBtn) {
            const key = viewBtn.dataset.repoViewKey;
            const fid = viewBtn.dataset.repoViewId;
            const files = await getExamFiles(key);
            const f = files.find((x) => x.id === fid);
            if (f) {
              const titleEl = document.getElementById("viewerFileTitle");
              const bodyEl = document.getElementById("viewerBody");
              if (titleEl) titleEl.textContent = f.name;
              if (f.mime && f.mime.startsWith("image/")) {
                bodyEl.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name)}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
              } else if (f.mime === "application/pdf") {
                bodyEl.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
              } else {
                bodyEl.innerHTML = `<div class="bg-white rounded-2xl p-6 max-w-md w-full text-center space-y-3"><div class="text-sm font-bold text-[#78350F]">${escapeHtml(f.name)}</div><p class="text-xs text-slate-500">该格式可直接下载到本机打开查看。</p><a href="${f.dataUrl}" download="${escapeHtml(f.name)}" class="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#78350F] text-white text-xs font-semibold">下载打开文件</a></div>`;
              }
              document.getElementById("fileViewerModal").classList.remove("hidden");
            }
            return;
          }
          // Repo file delete
          const delBtn = e.target.closest("[data-repo-del-id]");
          if (delBtn) {
            await deleteExamFile(delBtn.dataset.repoDelId);
            await renderSubRepoFiles(activeSubjectHub, activeSubjectSection === "all");
            showToast("已从本机试卷库删除该文件");
            return;
          }
        });

        subBody.addEventListener("input", (e) => {
          if (e.target && e.target.id === "subReviewSearchInput") {
            subReviewSearchQuery = e.target.value;
            renderSubjectsView();
            const el = document.getElementById("subReviewSearchInput");
            if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
          } else if (e.target && e.target.id === "subRepoSearchInput") {
            subRepoSearchQuery = e.target.value;
            renderSubRepoFiles(activeSubjectHub, activeSubjectSection === "all");
          }
        });

        subBody.addEventListener("change", async (e) => {
          if (e.target && e.target.id === "subRepoFileInput") {
            await saveSubRepoUploadedFiles(e.target.files);
            e.target.value = "";
          }
        });

        subBody.addEventListener("dragover", (e) => {
          const dz = e.target.closest("#subRepoDropZone");
          if (!dz) return;
          e.preventDefault();
          dz.classList.add("border-[#2563EB]", "bg-blue-50/50");
        });
        subBody.addEventListener("dragleave", (e) => {
          const dz = e.target.closest("#subRepoDropZone");
          if (!dz) return;
          dz.classList.remove("border-[#2563EB]", "bg-blue-50/50");
        });
        subBody.addEventListener("drop", async (e) => {
          const dz = e.target.closest("#subRepoDropZone");
          if (!dz) return;
          e.preventDefault();
          dz.classList.remove("border-[#2563EB]", "bg-blue-50/50");
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
            await saveSubRepoUploadedFiles(e.dataTransfer.files);
          }
        });
      }

      // AI Summary Paste Box: auto-save, clipboard paste & smart 3-column split
      function parseAiSummaryIntoColumns(rawText) {
        const text = (rawText || "").replace(/\r\n/g, "\n").trim();
        if (!text) return null;
        const lines = text.split("\n");
        let bucket = null;
        const out = { knowledge: [], errors: [], methods: [] };
        const re1 = /^(?:[#>*\s\-•]*(?:【)?(?:①|1[\.、\)]|一[\.、])?\s*(?:学习知识点|核心知识点|知识点|做了什么|今日知识点).*?)$/;
        const re2 = /^(?:[#>*\s\-•]*(?:【)?(?:②|2[\.、\)]|二[\.、])?\s*(?:题目错误与错因归类|题目错误|错因归类|卡点|错题|错因|避坑).*?)$/;
        const re3 = /^(?:[#>*\s\-•]*(?:【)?(?:③|3[\.、\)]|三[\.、])?\s*(?:核心做题方法|做题方法|方法总结|改进策略|明天改进|解题套路).*?)$/;

        lines.forEach((line) => {
          const t = line.trim();
          const cleanHead = t.replace(/\*\*/g, "").replace(/【|】/g, "");
          if (/^[#>*\s\-•]*①/.test(cleanHead) || (cleanHead.length < 40 && re1.test(cleanHead))) {
            bucket = "knowledge";
            const afterColon = cleanHead.replace(/^[#>*\s\-•]*(?:①|1[\.、\)]|一[\.、])?\s*(?:学习知识点|核心知识点|知识点|做了什么|今日知识点)[\s：:\-—]*/, "").trim();
            if (afterColon) out.knowledge.push(afterColon);
            return;
          }
          if (/^[#>*\s\-•]*②/.test(cleanHead) || (cleanHead.length < 40 && re2.test(cleanHead))) {
            bucket = "errors";
            const afterColon = cleanHead.replace(/^[#>*\s\-•]*(?:②|2[\.、\)]|二[\.、])?\s*(?:题目错误与错因归类|题目错误|错因归类|卡点|错题|错因|避坑)[\s：:\-—]*/, "").trim();
            if (afterColon) out.errors.push(afterColon);
            return;
          }
          if (/^[#>*\s\-•]*③/.test(cleanHead) || (cleanHead.length < 40 && re3.test(cleanHead))) {
            bucket = "methods";
            const afterColon = cleanHead.replace(/^[#>*\s\-•]*(?:③|3[\.、\)]|三[\.、])?\s*(?:核心做题方法|做题方法|方法总结|改进策略|明天改进|解题套路)[\s：:\-—]*/, "").trim();
            if (afterColon) out.methods.push(afterColon);
            return;
          }
          if (bucket) out[bucket].push(line);
        });

        const k = out.knowledge.join("\n").trim();
        const e = out.errors.join("\n").trim();
        const m = out.methods.join("\n").trim();
        if (!k && !e && !m) return null;
        return { knowledge: k, errors: e, methods: m };
      }

      const aiRawEl = document.getElementById("revAiRawSummary");
      if (aiRawEl) {
        aiRawEl.addEventListener("input", saveInlineReviewField);
      }
      const btnParseAi = document.getElementById("btnParseAiSummary");
      if (btnParseAi) {
        btnParseAi.addEventListener("click", () => {
          const el = document.getElementById("revAiRawSummary");
          const raw = el ? el.value.trim() : "";
          if (!raw) { showToast("请先把 AI 总结粘贴到上方输入框"); return; }
          const parsed = parseAiSummaryIntoColumns(raw);
          if (!parsed) {
            showToast("未识别到 ①②③ 分栏标题，全文已保存在粘贴区中");
            saveInlineReviewField();
            return;
          }
          if (parsed.knowledge) document.getElementById("revKnowledge").value = parsed.knowledge;
          if (parsed.errors) document.getElementById("revErrors").value = parsed.errors;
          if (parsed.methods) document.getElementById("revMethods").value = parsed.methods;
          saveInlineReviewField();
          showToast("已自动拆分填入 ①②③ 三栏并保存！");
        });
      }
      const btnPasteClip = document.getElementById("btnPasteClipAiSummary");
      if (btnPasteClip) {
        btnPasteClip.addEventListener("click", async () => {
          const el = document.getElementById("revAiRawSummary");
          if (!el) return;
          try {
            if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error("no clipboard");
            const txt = await navigator.clipboard.readText();
            if (!txt || !txt.trim()) { showToast("剪贴板为空，请先复制 AI 总结"); return; }
            el.value = txt;
            saveInlineReviewField();
            const parsed = parseAiSummaryIntoColumns(txt);
            if (parsed) {
              if (parsed.knowledge) document.getElementById("revKnowledge").value = parsed.knowledge;
              if (parsed.errors) document.getElementById("revErrors").value = parsed.errors;
              if (parsed.methods) document.getElementById("revMethods").value = parsed.methods;
              saveInlineReviewField();
              showToast("已从剪贴板粘贴并自动拆分填入三栏！");
            } else {
              showToast("已粘贴 AI 总结全文并自动保存！");
            }
          } catch (err) {
            showToast("浏览器限制自动读取剪贴板，请直接点击下方输入框长按粘贴");
          }
        });
      }

      // Keyboard shortcuts: Ctrl/Cmd+K -> Global Search, Esc -> close modals
      document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          const btn = document.getElementById("btnOpenSearch");
          if (btn) btn.click();
        } else if (e.key === "Escape") {
          ["weeklyReportModal", "globalSearchModal", "importModal", "syncModal", "fileViewerModal", "featureMapModal"].forEach((id) => {
            const el = document.getElementById(id);
            if (el && !el.classList.contains("hidden")) el.classList.add("hidden");
          });
        }
      });
    }

    // ==================== v8 FEATURES: MISSED TASKS / EXAM DAY / TIME COMPARE ====================
    let subjectTimeChartInstance = null;

    function getWeekStartIso(isoDate) {
      const parts = isoDate.split("-").map(Number);
      const dt = new Date(parts[0], parts[1] - 1, parts[2]);
      const day = dt.getDay(); // 0=Sun..6=Sat
      const diffToMon = (day + 6) % 7;
      dt.setDate(dt.getDate() - diffToMon);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    }

    function shiftIsoDate(isoDate, deltaDays) {
      const parts = isoDate.split("-").map(Number);
      const dt = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    }

    function diffIsoDays(fromIso, toIso) {
      const a = fromIso.split("-").map(Number);
      const b = toIso.split("-").map(Number);
      const t1 = Date.UTC(a[0], a[1] - 1, a[2]);
      const t2 = Date.UTC(b[0], b[1] - 1, b[2]);
      return Math.round((t2 - t1) / 86400000);
    }

    function collectMissedTasks() {
      const todayIso = getRealTodayIso();
      const weekStart = getWeekStartIso(todayIso);
      const pending = [];
      const skipped = [];
      let weekMissedCount = 0;

      SCHEDULE_DATA.forEach(d => {
        if (d.date >= todayIso) return;
        if (v65IsRestDay(d.date)) return;
        const dc = appState.checkins[d.date] || {};
        d.tasks.forEach(t => {
          if (v65SkippedList(d.date).indexOf(t.id) !== -1) return;
          const ck = dc[t.id] || {};
          if (ck.done) return;
          const item = {
            date: d.date,
            weekday: d.weekday,
            dayNum: d.day,
            taskId: t.id,
            subject: t.subject,
            title: t.title,
            duration: t.duration || "",
            inThisWeek: d.date >= weekStart
          };
          if (ck.skipped) {
            skipped.push(item);
          } else {
            pending.push(item);
            if (item.inThisWeek) weekMissedCount += 1;
          }
        });
      });

      pending.reverse(); // most recent missed first
      skipped.reverse();
      return { pending, skipped, weekMissedCount };
    }

    function renderMissedTasksPanel() {
      const sec = document.getElementById("missedTasksSection");
      const body = document.getElementById("missedTasksBody");
      if (!sec || !body) return;

      const { pending, skipped, weekMissedCount } = collectMissedTasks();
      const wkBadge = document.getElementById("missedWeekBadge");
      const totBadge = document.getElementById("missedTotalBadge");
      const skipCountEl = document.getElementById("missedSkippedCount");
      if (wkBadge) wkBadge.textContent = `本周落下 ${weekMissedCount} 项`;
      if (totBadge) totBadge.textContent = `累计待补 ${pending.length} 项`;
      if (skipCountEl) skipCountEl.textContent = String(skipped.length);

      const filter = appState.missedFilter || "pending";
      document.querySelectorAll(".missed-filter-btn").forEach(btn => {
        const active = btn.dataset.missedFilter === filter;
        btn.className = active
          ? "missed-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#78350F] text-white"
          : "missed-filter-btn px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-600 hover:bg-slate-200";
      });

      if (!appState.missedPanelOpen) {
        body.innerHTML = "";
        return;
      }

      let list = filter === "skipped" ? skipped : (filter === "week" ? pending.filter(x => x.inThisWeek) : pending);
      if (list.length === 0) {
        const emptyMsg = filter === "skipped"
          ? "暂无已跳过的往日任务。"
          : (filter === "week" ? "本周截至昨天没有落下的任务，节奏保持得很稳！" : "太棒了！截至昨天没有落下的往日任务。");
        body.innerHTML = `<div class="rounded-xl bg-amber-50/70 border border-amber-200/70 px-3.5 py-2.5 text-xs text-amber-800 font-medium">${emptyMsg}</div>`;
        return;
      }

      const limit = appState.missedExpanded ? list.length : 6;
      const shown = list.slice(0, limit);
      const subBadgeColor = id => {
        if (id === "math") return "bg-blue-50 text-[#1D4ED8]";
        if (id === "signal") return "bg-cyan-50 text-[#0891B2]";
        if (id === "english") return "bg-amber-50 text-[#B45309]";
        if (id === "politics") return "bg-sky-50 text-[#0891B2]";
        return "bg-slate-100 text-slate-600";
      };

      let rowsHtml = shown.map(item => `
        <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F6F8FB] px-3 py-2 text-xs">
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" data-missed-jump="${item.date}" class="font-bold text-[#78350F] hover:underline tabular-nums">${item.date.slice(5)} (${item.weekday})</button>
              <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold ${subBadgeColor(item.taskId)}">${escapeHtml(item.subject)}</span>
              ${item.duration ? `<span class="text-[10px] text-slate-400 tabular-nums">${escapeHtml(item.duration)}</span>` : ""}
              ${item.inThisWeek ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">本周</span>` : ""}
            </div>
            <div class="text-slate-700 font-medium truncate mt-0.5">${escapeHtml(item.title)}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${filter === "skipped"
              ? `<button type="button" data-missed-action="restore" data-date="${item.date}" data-task="${item.taskId}" class="px-2.5 py-1 rounded-lg bg-[#78350F] text-white text-[11px] font-semibold hover:bg-[#92400E]">恢复待补</button>`
              : `<button type="button" data-missed-action="makeup" data-date="${item.date}" data-task="${item.taskId}" class="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700">✓ 已补做</button>
                 <button type="button" data-missed-action="skip" data-date="${item.date}" data-task="${item.taskId}" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-600 text-[11px] font-medium hover:bg-slate-100">跳过</button>`
            }
          </div>
        </div>
      `).join("");

      if (list.length > 6) {
        rowsHtml += `<div class="text-center pt-1">
          <button type="button" id="btnToggleMissedExpand" class="text-xs font-semibold text-[#78350F] hover:underline">
            ${appState.missedExpanded ? "收起列表" : `展开全部 ${list.length} 项往日任务`}
          </button>
        </div>`;
      }
      body.innerHTML = rowsHtml;
    }

    function renderSubjectTimeComparison() {
      const canvas = document.getElementById("subjectTimeCompareChart");
      const tableEl = document.getElementById("subjectTimeCompareTable");
      const rangeLabelEl = document.getElementById("subjectTimeRangeLabel");
      if (!canvas || !tableEl) return;

      const range = appState.subjectTimeRange || "this_week";
      document.querySelectorAll(".time-range-btn").forEach(btn => {
        const active = btn.dataset.timeRange === range;
        btn.className = active
          ? "time-range-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#78350F] text-white"
          : "time-range-btn px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-600 hover:bg-slate-200";
      });

      const todayIso = getRealTodayIso();
      const thisMon = getWeekStartIso(todayIso);
      let startIso = thisMon;
      let endIso = shiftIsoDate(thisMon, 6);
      if (range === "last_week") {
        startIso = shiftIsoDate(thisMon, -7);
        endIso = shiftIsoDate(thisMon, -1);
      } else if (range === "last_4w") {
        startIso = shiftIsoDate(thisMon, -21);
        endIso = shiftIsoDate(thisMon, 6);
      } else if (range === "all_elapsed") {
        startIso = FIRST_DATE;
        endIso = todayIso > LAST_DATE ? LAST_DATE : todayIso;
      }

      if (rangeLabelEl) {
        rangeLabelEl.textContent = `统计区间：${startIso} 至 ${endIso}（计划时长来自 391 天排程，实际时长优先取手填耗时，否则按已打卡计划折算）`;
      }

      const subList = [
        { id: "math", name: "考研数学", color: "#1D4ED8" },
        { id: "signal", name: "西大844信号", color: "#0891B2" },
        { id: "english", name: "考研英语", color: "#B45309" },
        { id: "politics", name: "考研政治", color: "#0891B2" },
        { id: "review", name: "晚间复盘", color: "#475569" }
      ];
      const agg = {};
      subList.forEach(s => { agg[s.id] = { planned: 0, actual: 0 }; });

      SCHEDULE_DATA.forEach(d => {
        if (d.date < startIso || d.date > endIso) return;
        const dc = appState.checkins[d.date] || {};
        d.tasks.forEach(t => {
          if (!agg[t.id]) return;
          const planH = parseHoursValue(t.duration) || 0;
          agg[t.id].planned += planH;
          const ck = dc[t.id];
          if (ck) {
            const customH = parseHoursValue(ck.actualHours);
            if (customH > 0) agg[t.id].actual += customH;
            else if (ck.done) agg[t.id].actual += planH;
          }
        });
      });

      const activeSubs = subList.filter(s => agg[s.id].planned > 0 || agg[s.id].actual > 0);
      const displaySubs = activeSubs.length ? activeSubs : subList.slice(0, 4);

      const ctx = canvas.getContext("2d");
      if (subjectTimeChartInstance) subjectTimeChartInstance.destroy();
      subjectTimeChartInstance = new Chart(ctx, {
        type: "bar",
        data: {
          labels: displaySubs.map(s => s.name),
          datasets: [
            {
              label: "计划时长 (h)",
              data: displaySubs.map(s => Number(agg[s.id].planned.toFixed(1))),
              backgroundColor: "rgba(148, 163, 184, 0.45)",
              borderColor: "#94A3B8",
              borderWidth: 1,
              borderRadius: 6
            },
            {
              label: "实际时长 (h)",
              data: displaySubs.map(s => Number(agg[s.id].actual.toFixed(1))),
              backgroundColor: displaySubs.map(s => s.color),
              borderRadius: 6
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, title: { display: true, text: "小时 (h)", font: { size: 11 } } }
          },
          plugins: {
            legend: { position: "top", labels: { boxWidth: 12, font: { size: 11 } } }
          }
        }
      });

      let totPlan = 0, totAct = 0;
      const rows = displaySubs.map(s => {
        const p = agg[s.id].planned;
        const a = agg[s.id].actual;
        totPlan += p;
        totAct += a;
        const diff = a - p;
        const pct = p > 0 ? Math.round((a / p) * 100) : (a > 0 ? 100 : 0);
        let statusTag = `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-semibold">节奏吻合</span>`;
        if (diff > 0.25) statusTag = `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-[#B45309] font-semibold">超时 +${diff.toFixed(1)}h</span>`;
        else if (diff < -0.25) statusTag = `<span class="px-2 py-0.5 rounded-full bg-red-50 text-[#B91C1C] font-semibold">欠账 ${diff.toFixed(1)}h</span>`;
        return `<tr class="border-t border-slate-100">
          <td class="py-2 pr-3 font-semibold" style="color:${s.color}">${s.name}</td>
          <td class="py-2 px-3 text-right tabular-nums text-slate-600">${p.toFixed(1)} h</td>
          <td class="py-2 px-3 text-right tabular-nums font-bold text-slate-800">${a.toFixed(1)} h</td>
          <td class="py-2 px-3 text-right tabular-nums text-slate-600">${pct}%</td>
          <td class="py-2 pl-3 text-right text-[11px] tabular-nums">${statusTag}</td>
        </tr>`;
      }).join("");

      const totDiff = totAct - totPlan;
      const totDiffStr = totDiff >= 0 ? `+${totDiff.toFixed(1)}h` : `${totDiff.toFixed(1)}h`;
      tableEl.innerHTML = `<table class="w-full text-xs">
        <thead>
          <tr class="text-[11px] text-slate-400 border-b border-slate-200">
            <th class="py-1.5 pr-3 text-left font-semibold">科目</th>
            <th class="py-1.5 px-3 text-right font-semibold">计划时长</th>
            <th class="py-1.5 px-3 text-right font-semibold">实际时长</th>
            <th class="py-1.5 px-3 text-right font-semibold">达成率</th>
            <th class="py-1.5 pl-3 text-right font-semibold">偏差状态</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
          <tr class="border-t-2 border-slate-200 font-bold bg-slate-50/70">
            <td class="py-2 pr-3 text-[#78350F]">合计</td>
            <td class="py-2 px-3 text-right tabular-nums text-slate-700">${totPlan.toFixed(1)} h</td>
            <td class="py-2 px-3 text-right tabular-nums text-[#78350F]">${totAct.toFixed(1)} h</td>
            <td class="py-2 px-3 text-right tabular-nums text-slate-700">${totPlan > 0 ? Math.round((totAct / totPlan) * 100) : 0}%</td>
            <td class="py-2 pl-3 text-right tabular-nums ${totDiff < -0.5 ? "text-[#B91C1C]" : "text-amber-700"}">${totDiffStr}</td>
          </tr>
        </tbody>
      </table>`;
    }

    // ==================== EXAM-DAY DEDICATED VIEW ====================
    const EXAM_DAY_SESSIONS = [
      { no: "预计第一天 · 科目一", date: "2027-12-18", weekday: "预计", time: "具体时间待官方通知", subject: "思想政治理论", max: "100分", color: "#0891B2", bg: "bg-sky-50/60 border-sky-200", tip: "2027年12月18日：预计初试第一天，具体考试日期及科目安排以教育部和西南大学最终公布的官方通知为准。" },
      { no: "预计第一天 · 科目二", date: "2027-12-18", weekday: "预计", time: "具体时间待官方通知", subject: "考研英语（二）", max: "100分", color: "#B45309", bg: "bg-amber-50/60 border-amber-200", tip: "2027年12月18日：预计初试第一天，具体考试日期及科目安排以教育部和西南大学最终公布的官方通知为准。" }
    ];

    const EXAM_DAY_DEFAULT_CHECKLIST = [
      { group: "🪪 证件与准考证", items: [
        { id: "id_card", text: "居民身份证原件（提前确认未过期、无消磁）" },
        { id: "admit_print", text: "纸质版《准考证》打印 3 份分开放（正反面不得涂改）" },
        { id: "admit_pdf", text: "手机与云盘保存准考证 PDF 电子版以备应急打印" }
      ]},
      { group: "✏️ 考试文具（装入透明文具袋）", items: [
        { id: "pen_black", text: "0.5mm 黑色字迹签字笔 3–4 支 + 备用笔芯" },
        { id: "pencil_2b", text: "2B 涂卡铅笔 2 支 + 削笔刀/备用笔芯 + 绘图橡皮" },
        { id: "ruler_tools", text: "直尺、三角板、圆规（按考点通知确认是否允许自带）" },
        { id: "envelope_tools", text: "小刀 + 固体胶（西大844自命题拆信封、密封袋用）" }
      ]},
      { group: "🗺️ 路线、踩点与后勤", items: [
        { id: "visit_venue", text: "考前一天实地踩点，确认教学楼、考场楼层与洗手间位置" },
        { id: "route_plan", text: "规划赴考交通路线与备用打车方案（预留至少 30 分钟余量）" },
        { id: "hotel_rest", text: "确认考场附近午休/住宿安排与中午餐饮" },
        { id: "warm_snack", text: "准备保暖衣物、保温杯温水、巧克力/能量棒" },
        { id: "phone_off", text: "检查手机闹钟与静音状态，入场前按考点规定寄存电子设备" }
      ]}
    ];

    function isExamWeekWindow() {
      const diff = diffIsoDays(getRealTodayIso(), EXAM_DAY_DATE);
      return diff >= -1 && diff <= 7;
    }

    function renderExamDayView() {
      const prep = normalizeExamDayPrep(appState.examDayPrep);
      appState.examDayPrep = prep;
      const daysLeft = diffIsoDays(getRealTodayIso(), EXAM_DAY_DATE);

      const heroCd = document.getElementById("examDayHeroCountdown");
      if (heroCd) {
        if (daysLeft > 0) heroCd.textContent = `${daysLeft} 天`;
        else if (daysLeft === 0 || daysLeft === -1) heroCd.textContent = "初试进行中";
        else heroCd.textContent = "初试已结束";
      }

      const autoBanner = document.getElementById("examDayAutoBanner");
      if (autoBanner) autoBanner.classList.toggle("hidden", !isExamWeekWindow());

      const navBadge = document.getElementById("navExamDayBadge");
      if (navBadge) navBadge.textContent = daysLeft >= 0 && daysLeft <= 7 ? `剩${daysLeft}天` : "12/18";

      // Sessions
      const sGrid = document.getElementById("examDaySessionsGrid");
      const todayIso = getRealTodayIso();
      if (sGrid) {
        sGrid.innerHTML = EXAM_DAY_SESSIONS.map(s => {
          let stBadge = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-white/80 text-slate-600 font-semibold">待开考</span>`;
          if (todayIso > s.date) stBadge = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">已完成</span>`;
          else if (todayIso === s.date) stBadge = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-red-600 text-white font-semibold">今日开考</span>`;
          return `<div class="rounded-xl border p-3.5 ${s.bg} space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold" style="color:${s.color}">${s.no} · ${s.date.slice(5)} (${s.weekday})</span>
              ${stBadge}
            </div>
            <div class="flex items-baseline justify-between gap-2">
              <div class="text-sm font-bold text-slate-900">${s.subject}</div>
              <span class="text-xs font-semibold text-slate-600 tabular-nums">${s.time}</span>
            </div>
            <div class="text-[11px] text-slate-600 leading-relaxed">${s.tip}（满分${s.max}）</div>
          </div>`;
        }).join("");
      }

      // Notes inputs
      const vIn = document.getElementById("examVenueInput");
      const sIn = document.getElementById("examSeatInput");
      const hIn = document.getElementById("examHotelInput");
      const rIn = document.getElementById("examRouteInput");
      if (vIn && document.activeElement !== vIn) vIn.value = prep.venue;
      if (sIn && document.activeElement !== sIn) sIn.value = prep.seat;
      if (hIn && document.activeElement !== hIn) hIn.value = prep.hotel;
      if (rIn && document.activeElement !== rIn) rIn.value = prep.route;

      // Checklist
      const container = document.getElementById("examDayChecklistContainer");
      const allItems = [];
      EXAM_DAY_DEFAULT_CHECKLIST.forEach(g => g.items.forEach(it => allItems.push(it.id)));
      prep.customItems.forEach(it => allItems.push(it.id));
      const doneCount = allItems.filter(id => Boolean(prep.checked[id])).length;
      const pct = allItems.length ? Math.round((doneCount / allItems.length) * 100) : 0;

      const badge = document.getElementById("examDayCheckBadge");
      const bar = document.getElementById("examDayCheckBar");
      if (badge) {
        badge.textContent = doneCount === allItems.length && allItems.length > 0 ? `✓ ${doneCount} / ${allItems.length} 全部备齐` : `${doneCount} / ${allItems.length}`;
        badge.className = doneCount === allItems.length && allItems.length > 0
          ? "text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 tabular-nums"
          : "text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 text-[#B45309] tabular-nums";
      }
      if (bar) bar.style.width = `${pct}%`;

      if (container) {
        const groups = [...EXAM_DAY_DEFAULT_CHECKLIST];
        if (prep.customItems.length > 0) {
          groups.push({ group: "✨ 我的自定义清单", items: prep.customItems, isCustom: true });
        }
        container.innerHTML = groups.map(g => `
          <div class="space-y-1.5">
            <div class="text-xs font-bold text-[#78350F]">${escapeHtml(g.group)}</div>
            <div class="space-y-1.5">
              ${g.items.map(it => {
                const isChecked = Boolean(prep.checked[it.id]);
                return `<div class="flex items-center justify-between gap-2 rounded-xl border ${isChecked ? "bg-amber-50/70 border-amber-200" : "bg-[#F6F8FB] border-slate-200/80"} px-3 py-2 text-xs">
                  <label class="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input type="checkbox" data-examday-check="${escapeHtml(it.id)}" ${isChecked ? "checked" : ""} class="w-4 h-4 rounded accent-amber-600 shrink-0" />
                    <span class="${isChecked ? "line-through text-slate-400" : "text-slate-700 font-medium"}">${escapeHtml(it.text)}</span>
                  </label>
                  ${g.isCustom ? `<button type="button" data-examday-del="${escapeHtml(it.id)}" class="text-[11px] text-slate-400 hover:text-red-600 px-1.5">删除</button>` : ""}
                </div>`;
              }).join("")}
            </div>
          </div>
        `).join("");
      }
    }

    function bindV8Events() {
      // Storage error banner buttons
      const btnErrBk = document.getElementById("btnStorageErrBackup");
      const btnErrDis = document.getElementById("btnStorageErrDismiss");
      if (btnErrBk) btnErrBk.addEventListener("click", openExportModal);
      if (btnErrDis) btnErrDis.addEventListener("click", clearStorageErrorBanner);

      // Export modal buttons
      const expModal = document.getElementById("exportModal");
      const btnCloseExp = document.getElementById("btnCloseExportModal");
      const btnFullExp = document.getElementById("btnDoFullExport");
      const btnLightExp = document.getElementById("btnDoLightExport");
      if (btnCloseExp && expModal) btnCloseExp.addEventListener("click", () => expModal.classList.add("hidden"));
      if (btnFullExp) btnFullExp.addEventListener("click", () => executeBackupExport(true));
      if (btnLightExp) btnLightExp.addEventListener("click", () => executeBackupExport(false));

      // Header Exam-Day button & Back button
      const btnTopEd = document.getElementById("btnTopExamDay");
      if (btnTopEd) btnTopEd.addEventListener("click", () => switchTab("examday"));
      const btnBackToday = document.getElementById("btnExamDayBackToday");
      if (btnBackToday) btnBackToday.addEventListener("click", () => switchTab("today"));

      // Missed Tasks Panel toggle, filters, actions
      const btnToggleMissed = document.getElementById("btnToggleMissedPanel");
      if (btnToggleMissed) {
        btnToggleMissed.addEventListener("click", () => {
          appState.missedPanelOpen = !appState.missedPanelOpen;
          renderMissedTasksPanel();
        });
      }
      document.querySelectorAll(".missed-filter-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          appState.missedFilter = btn.dataset.missedFilter || "pending";
          appState.missedPanelOpen = true;
          appState.missedExpanded = false;
          renderMissedTasksPanel();
        });
      });
      const missedBody = document.getElementById("missedTasksBody");
      if (missedBody) {
        missedBody.addEventListener("click", ev => {
          const expandBtn = ev.target.closest("#btnToggleMissedExpand");
          if (expandBtn) {
            appState.missedExpanded = !appState.missedExpanded;
            renderMissedTasksPanel();
            return;
          }
          const jumpBtn = ev.target.closest("[data-missed-jump]");
          if (jumpBtn) {
            selectDate(jumpBtn.dataset.missedJump, true);
            return;
          }
          const actBtn = ev.target.closest("[data-missed-action]");
          if (!actBtn) return;
          const act = actBtn.dataset.missedAction;
          const d = actBtn.dataset.date;
          const tId = actBtn.dataset.task;
          if (!appState.checkins[d]) appState.checkins[d] = {};
          if (!appState.checkins[d][tId]) appState.checkins[d][tId] = { done: false };
          if (act === "makeup") {
            appState.checkins[d][tId].done = true;
            appState.checkins[d][tId].skipped = false;
            appState.checkins[d][tId].madeUp = true;
            appState.checkins[d][tId].doneAt = new Date().toISOString();
            saveState();
            renderMiniCalendar();
            renderTodayView();
            showToast("已标记为补做完成！");
          } else if (act === "skip") {
            appState.checkins[d][tId].skipped = true;
            saveState();
            renderMissedTasksPanel();
            showToast("已跳过该往日任务（可在「已跳过」中恢复）");
          } else if (act === "restore") {
            appState.checkins[d][tId].skipped = false;
            saveState();
            renderMissedTasksPanel();
            showToast("已恢复至待补做清单");
          }
        });
      }

      // Score Target Inputs & Filter
      const targetInputs = [
        ["targetMathInput", "math", 150],
        ["targetSignalInput", "signal", 150],
        ["targetEnglishInput", "english", 100],
        ["targetPoliticsInput", "politics", 100]
      ];
      targetInputs.forEach(([elId, key, maxV]) => {
        const el = document.getElementById(elId);
        if (!el) return;
        el.addEventListener("change", () => {
          let v = Number(el.value);
          if (isNaN(v) || v < 0) v = 0;
          if (v > maxV) v = maxV;
          el.value = v;
          appState.scoreTargets[key] = v;
          saveState();
          renderExamScoreChart();
          showToast("目标分已更新并同步至折线图");
        });
      });
      document.querySelectorAll(".score-filter-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          appState.scoreChartFilter = btn.dataset.scoreFilter || "all";
          renderExamScoreChart();
        });
      });

      // Subject Time Comparison Range Switcher
      document.querySelectorAll(".time-range-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          appState.subjectTimeRange = btn.dataset.timeRange || "this_week";
          renderSubjectTimeComparison();
        });
      });

      // Exam-Day Notes & Checklist events
      [["examVenueInput", "venue"], ["examSeatInput", "seat"], ["examHotelInput", "hotel"], ["examRouteInput", "route"]].forEach(([elId, field]) => {
        const el = document.getElementById(elId);
        if (!el) return;
        el.addEventListener("input", () => {
          appState.examDayPrep[field] = el.value;
          saveState();
        });
      });
      const edCheckBox = document.getElementById("examDayChecklistContainer");
      if (edCheckBox) {
        edCheckBox.addEventListener("change", ev => {
          const cb = ev.target.closest("[data-examday-check]");
          if (!cb) return;
          appState.examDayPrep.checked[cb.dataset.examdayCheck] = cb.checked;
          saveState();
          renderExamDayView();
        });
        edCheckBox.addEventListener("click", ev => {
          const del = ev.target.closest("[data-examday-del]");
          if (!del) return;
          const id = del.dataset.examdayDel;
          appState.examDayPrep.customItems = appState.examDayPrep.customItems.filter(x => x.id !== id);
          delete appState.examDayPrep.checked[id];
          saveState();
          renderExamDayView();
          showToast("已删除自定义项");
        });
      }
      const btnAddCustom = document.getElementById("btnAddExamDayCustomItem");
      const customInput = document.getElementById("examDayCustomItemInput");
      if (btnAddCustom && customInput) {
        const addFn = () => {
          const txt = customInput.value.trim();
          if (!txt) return;
          appState.examDayPrep.customItems.push({ id: "custom_" + Date.now(), text: txt });
          customInput.value = "";
          saveState();
          renderExamDayView();
          showToast("已添加到考前清单");
        };
        btnAddCustom.addEventListener("click", addFn);
        customInput.addEventListener("keydown", ev => { if (ev.key === "Enter") addFn(); });
      }
      const btnResetEd = document.getElementById("btnResetExamDayCheck");
      if (btnResetEd) {
        btnResetEd.addEventListener("click", () => {
          appState.examDayPrep.checked = {};
          saveState();
          renderExamDayView();
          showToast("已重置考前清单勾选状态");
        });
      }
    }

    // ==================== v9: CUSTOM DAILY TASKS & TOP MENU ====================
    function renderCustomTasksList() {
      const box = document.getElementById("customTasksList");
      if (!box) return;
      const d = appState.selectedDate;
      const list = (appState.customTasks && Array.isArray(appState.customTasks[d])) ? appState.customTasks[d] : [];
      if (!list.length) {
        box.innerHTML = "";
        return;
      }
      box.innerHTML = list.map(ct => `
        <div class="rounded-2xl border ${ct.done ? "bg-amber-50/60 border-amber-200" : v29CustomConflicts(d, ct).length ? "v117-conflict-card" : "bg-white border-blue-200/80"} p-3.5 shadow-2xs flex items-start justify-between gap-3">
          <label class="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
            <input type="checkbox" data-custom-toggle="${escapeHtml(ct.id)}" ${ct.done ? "checked" : ""} class="mt-0.5 w-4 h-4 rounded accent-amber-600 shrink-0" />
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span class="px-2 py-0.5 rounded-md bg-blue-50 text-[#78350F] font-semibold">临时任务 · ${escapeHtml(ct.subject || "临时事务")}</span>
                ${ct.timeRange ? `<span class="text-slate-500 tabular-nums">${escapeHtml(ct.timeRange)}</span>` : ""}
                ${(() => { const hits = v29CustomConflicts(d, ct); return hits.length ? `<span class="v117-conflict-badge">🚨 与${escapeHtml(hits.join("、"))}重叠</span>` : ""; })()}
                ${ct.duration ? `<span class="text-slate-400 tabular-nums">${escapeHtml(ct.duration)}</span>` : ""}
              </div>
              <div class="mt-1 text-sm font-semibold ${ct.done ? "line-through text-slate-400" : "text-slate-800"}">${escapeHtml(ct.title)}</div>
            </div>
          </label>
          <button type="button" data-custom-del="${escapeHtml(ct.id)}" class="text-xs text-slate-400 hover:text-[#B91C1C] px-2 py-1 rounded-lg hover:bg-red-50 shrink-0">删除</button>
        </div>
      `).join("");
    }

    function bindV9Events() {
      // v77 单卷复盘：逐题入库 / 导出 / 复制
      document.addEventListener("click", ev => {
        const qBtn = ev.target.closest("[data-v77-q-to-mistake]");
        if (qBtn) { ev.preventDefault(); v77AddQToMistake(qBtn.dataset.v77QToMistake); return; }
        const pngBtn = ev.target.closest("[data-v77-paper-png]");
        if (pngBtn) { ev.preventDefault(); v77ExportPaperPng(); return; }
        const copyBtn = ev.target.closest("[data-v77-paper-copy]");
        if (copyBtn) { ev.preventDefault(); copyTextSmart(v77PaperPlain(), "已复制单卷复盘"); return; }
      });
      // v79 考研英语：页面交互、附件、打卡和模块跳转
      document.addEventListener("click", async ev => {
        const toggle = ev.target.closest("[data-v79-toggle]");
        if (toggle) {
          const form = document.getElementById("v79" + toggle.dataset.v79Toggle.charAt(0).toUpperCase() + toggle.dataset.v79Toggle.slice(1) + "Form");
          if (form) form.classList.toggle("hidden");
          return;
        }
        const jump = ev.target.closest("[data-v79-jump]");
        if (jump) { v79ScrollTo(jump.dataset.v79Jump); return; }
        const goWords = ev.target.closest("[data-v79-go-words]");
        if (goWords) { v79GoWords(); return; }
        const task = ev.target.closest("[data-v79-task]");
        if (task) { v79JumpTask(task.dataset.v79Task); return; }
        const dailyAll = ev.target.closest("[data-v79-daily-all]");
        if (dailyAll) {
          const d = v79Data();
          const day = d.daily[v79TodayKey()] || (d.daily[v79TodayKey()] = {});
          const allDone = V79_DAILY_ITEMS.every(x => day[x.k]);
          V79_DAILY_ITEMS.forEach(x => { day[x.k] = !allDone; });
          v79Save(d); v79RenderAll(); return;
        }
        const addWords = ev.target.closest("[data-v79-add-words]");
        if (addWords) {
          const txt = (document.getElementById("v79WordText") || {}).value || "";
          const list = v79ParseWords(txt);
          if (!list.length) { showToast("没识别到英文单词，每行一个，词和释义用空格/逗号/Tab 分开"); return; }
          try { await window.__loadVocabData(); } catch (_) { showToast("请联网载入词库后再导入"); return; }
          const n = v79MergeWords(list);
          if (document.getElementById("v79WordText")) document.getElementById("v79WordText").value = "";
          v79RenderAll();
          showToast(n ? "已导入 " + n + " 个新单词" : "这些单词已经在词库里了");
          return;
        }
        const addRead = ev.target.closest("[data-v79-add-reading]");
        if (addRead) { await v79AddReading(); return; }
        const addWrite = ev.target.closest("[data-v79-add-writing]");
        if (addWrite) { await v79AddWriting(); return; }
        const readDel = ev.target.closest("[data-v79-read-del]");
        if (readDel) {
          if (!confirm("删除这条阅读记录？附件不会自动删除。")) return;
          const d = v79Data(); d.readings = d.readings.filter(x => x.id !== readDel.dataset.v79ReadDel); v79Save(d); v79RenderAll(); return;
        }
        const writeDel = ev.target.closest("[data-v79-write-del]");
        if (writeDel) {
          if (!confirm("删除这条作文记录？附件不会自动删除。")) return;
          const d = v79Data(); d.writings = d.writings.filter(x => x.id !== writeDel.dataset.v79WriteDel); v79Save(d); v79RenderAll(); return;
        }
        const wordDel = ev.target.closest("[data-v79-word-del]");
        if (wordDel) {
          const d = v79Data(); d.words = d.words.filter(x => x.id !== wordDel.dataset.v79WordDel); v79Save(d); v62WordMem = null; if (v62W) { v62W.queueDate = ""; v62WSave(); } v79RenderAll(); showToast("已从自传词库删除"); return;
        }
        const fileView = ev.target.closest("[data-v79-file-view]");
        if (fileView) { const a = fileView.dataset.v79FileView.split("|"); await v79ViewFile(a[0], a[1]); return; }
        const fileDel = ev.target.closest("[data-v79-file-del]");
        if (fileDel) {
          if (!confirm("从本机附件库删除这个文件？")) return;
          const a = fileDel.dataset.v79FileDel.split("|");
          await deleteExamFile(a[1]); v79RenderAll(); showToast("附件已删除"); return;
        }
        const drill = ev.target.closest("[data-v79-drill]");
        if (drill) {
          const d = v79Data(), day = v79TodayKey();
          if (!d.drills[day]) d.drills[day] = {};
          d.drills[day][drill.dataset.v79Drill] = Number(d.drills[day][drill.dataset.v79Drill] || 0) + 1;
          v79Save(d); v79RenderDrills(); return;
        }
        const go = ev.target.closest("[data-v79-go]");
        if (go) { switchTab(go.dataset.v79Go); return; }
        const tpl = ev.target.closest("[data-v79-copy-tpl]");
        if (tpl) {
          const i = Number(tpl.dataset.v79CopyTpl) || 0;
          const t = V79_WRITE_TPL[i];
          if (t) copyTextSmart(t.t + "\n" + t.d, "已复制作文模板");
          return;
        }
      });
      document.addEventListener("change", async ev => {
        const el = ev.target;
        if (el.dataset.v79Daily) {
          const d = v79Data(), day = v79TodayKey();
          if (!d.daily[day]) d.daily[day] = {};
          if (el.checked) d.daily[day][el.dataset.v79Daily] = true; else delete d.daily[day][el.dataset.v79Daily];
          v79Save(d); v79RenderAll(); return;
        }
        if (el.dataset.v79ReadDone) {
          const d = v79Data(); const rec = d.readings.find(x => x.id === el.dataset.v79ReadDone); if (rec) rec.done = el.checked; v79Save(d); v79RenderAll(); return;
        }
        if (el.dataset.v79WriteDone) {
          const d = v79Data(); const rec = d.writings.find(x => x.id === el.dataset.v79WriteDone); if (rec) rec.done = el.checked; v79Save(d); v79RenderAll(); return;
        }
        if (el.id === "v79WordFile" && el.files && el.files.length) {
          await v79Upload("words", el.files); el.value = ""; v79RenderAll(); return;
        }
        if (el.id === "v79ReadFile" && el.files && el.files.length) {
          await v79Upload("reading", el.files); el.value = ""; v79RenderFiles("reading"); return;
        }
        if (el.id === "v79WriteFile" && el.files && el.files.length) {
          await v79Upload("writing", el.files); el.value = ""; v79RenderFiles("writing"); return;
        }
      });

      // 今日页「正在进行 / 下一项」直达对应任务卡
      document.addEventListener("click", ev => {
        const jump = ev.target.closest("[data-v76-jump]");
        if (!jump) return;
        ev.preventDefault();
        const id = jump.dataset.v76Jump;
        const card = document.querySelector('#timelineContainer article[data-task-id="' + id + '"]');
        if (!card) return;
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        const oldOutline = card.style.outline;
        card.style.outline = "3px solid #00BFFF";
        card.style.outlineOffset = "2px";
        setTimeout(() => { card.style.outline = oldOutline || ""; card.style.outlineOffset = "0px"; }, 1600);
      });
      // Top "数据与设置" dropdown menu
      const btnMore = document.getElementById("btnTopMoreMenu");
      const menu = document.getElementById("topMoreDropdown");
      if (btnMore && menu) {
        btnMore.addEventListener("click", ev => {
          ev.stopPropagation();
          menu.classList.toggle("hidden");
        });
        menu.addEventListener("click", () => menu.classList.add("hidden"));
        const btnTopPaperlib = document.getElementById("btnTopPaperlib");
        if (btnTopPaperlib) btnTopPaperlib.addEventListener("click", () => switchTab("paperlib"));
        const btnFeatureMap = document.getElementById("btnOpenFeatureMap");
        if (btnFeatureMap) btnFeatureMap.addEventListener("click", () => setTimeout(v78OpenFeatureMap, 30));
        const btnCloseFeatureMap = document.getElementById("btnCloseFeatureMap");
        if (btnCloseFeatureMap) btnCloseFeatureMap.addEventListener("click", () => document.getElementById("featureMapModal").classList.add("hidden"));
        const featureMapBody = document.getElementById("featureMapBody");
        if (featureMapBody) featureMapBody.addEventListener("click", ev => {
          const b = ev.target.closest("[data-v78-go]");
          if (b) v78GoFeature(b.dataset.v78Go);
        });
        document.addEventListener("click", ev => {
          if (!menu.classList.contains("hidden") && !menu.contains(ev.target) && !btnMore.contains(ev.target)) {
            menu.classList.add("hidden");
          }
        });
      }

      // Lazy-load 844 signal handout pages when opening Global Search
      const btnSideSearch = document.getElementById("btnSidebarSearch");
      if (btnSideSearch) {
        btnSideSearch.addEventListener("click", () => {
          const topS = document.getElementById("btnOpenSearch");
          if (topS) topS.click();
        });
      }
      const btnSearch = document.getElementById("btnOpenSearch");
      if (btnSearch) {
        btnSearch.addEventListener("click", () => {
          if (!Object.keys(SIGNAL_PDF_PAGES).length) {
            ensureSignalPagesLoaded(() => {
              const sModal = document.getElementById("globalSearchModal");
              if (sModal && !sModal.classList.contains("hidden") && typeof renderGlobalSearchResults === "function") {
                renderGlobalSearchResults();
              }
            });
          }
        });
      }

      // Custom Daily Task form & actions
      const btnToggleForm = document.getElementById("btnToggleCustomTaskForm");
      const formEl = document.getElementById("customTaskForm");
      const btnCancel = document.getElementById("btnCancelCustomTask");
      const btnSave = document.getElementById("btnSaveCustomTask");
      if (btnToggleForm && formEl) {
        btnToggleForm.addEventListener("click", () => {
          formEl.classList.toggle("hidden");
          if (!formEl.classList.contains("hidden")) {
            const titleIn = document.getElementById("customTaskTitle");
            // Disabled auto-focus for tablet keyboard ergonomics
          }
        });
      }
      if (btnCancel && formEl) {
        btnCancel.addEventListener("click", () => formEl.classList.add("hidden"));
      }
      if (btnSave) {
        btnSave.addEventListener("click", () => {
          const titleEl = document.getElementById("customTaskTitle");
          const title = (titleEl ? titleEl.value : "").trim();
          if (!title) {
            showToast("请先输入临时任务内容");
            return;
          }
          const sub = (document.getElementById("customTaskSubject") || {}).value || "临时事务";
          const timeRange = ((document.getElementById("customTaskTime") || {}).value || "").trim();
          const duration = ((document.getElementById("customTaskDur") || {}).value || "").trim();
          const d = appState.selectedDate;
          if (!appState.customTasks) appState.customTasks = {};
          if (!Array.isArray(appState.customTasks[d])) appState.customTasks[d] = [];
          appState.customTasks[d].push({
            id: "ct_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
            subject: sub,
            timeRange,
            duration,
            title,
            done: false
          });
          if (titleEl) titleEl.value = "";
          if (document.getElementById("customTaskTime")) document.getElementById("customTaskTime").value = "";
          if (document.getElementById("customTaskDur")) document.getElementById("customTaskDur").value = "";
          if (formEl) formEl.classList.add("hidden");
          saveState();
          renderMiniCalendar();
          renderTodayView();
          { let n0 = 0; try { n0 = v29ConflictsForDay(d).filter(c => c.ct.title === title).length; } catch (e) {} try { liveTick(); } catch (e) {}
            showToast(n0 ? "已添加，⚠ 与计划任务时段冲突，请查看提示" : "已添加到今日时间轴！"); }
        });
      }
      const listBox = document.getElementById("customTasksList");
      if (listBox) {
        listBox.addEventListener("change", ev => {
          const cb = ev.target.closest("[data-custom-toggle]");
          if (!cb) return;
          const d = appState.selectedDate;
          const arr = (appState.customTasks && appState.customTasks[d]) || [];
          const item = arr.find(x => x.id === cb.dataset.customToggle);
          if (item) {
            item.done = cb.checked;
            saveState();
            renderMiniCalendar();
            renderTodayView();
          }
        });
        listBox.addEventListener("click", ev => {
          const del = ev.target.closest("[data-custom-del]");
          if (!del) return;
          const d = appState.selectedDate;
          if (appState.customTasks && Array.isArray(appState.customTasks[d])) {
            appState.customTasks[d] = appState.customTasks[d].filter(x => x.id !== del.dataset.customDel);
            if (!appState.customTasks[d].length) delete appState.customTasks[d];
            saveState();
            renderMiniCalendar();
            renderTodayView();
            showToast("已删除临时任务");
          }
        });
      }
    }

    // ==================== v10: REVIEW EXPAND/COLLAPSE + STANDALONE PAPER LIB ====================
    const reviewExpandState = {
      revAiRawSummary: false,
      revKnowledge: false,
      revErrors: false,
      revMethods: false
    };

    function applyReviewTextareaHeight(id) {
      const el = document.getElementById(id);
      if (!el) return;
      const expanded = Boolean(reviewExpandState[id]);
      if (expanded) {
        el.style.height = "auto";
        el.style.overflowY = "hidden";
        el.style.height = Math.max(180, el.scrollHeight + 12) + "px";
      } else {
        el.style.height = "";
        el.style.overflowY = "";
      }
      const btn = document.querySelector(`[data-rev-expand="${id}"]`);
      if (btn) btn.textContent = expanded ? "⤡ 收起" : "⤢ 展开";
    }

    function syncAllReviewExpandHeights() {
      const ids = Object.keys(reviewExpandState);
      ids.forEach(applyReviewTextareaHeight);
      const allExpanded = ids.every(k => reviewExpandState[k]);
      const allBtn = document.getElementById("btnToggleReviewExpandAll");
      if (allBtn) {
        allBtn.innerHTML = allExpanded ? "<span>⤡ 收起全部</span>" : "<span>⤢ 展开全部</span>";
      }
    }

    let paperLibSubject = "math"; // "all" | "math" | "signal" | "english" | "politics"
    let paperLibCategory = "all";
    let paperLibSearch = "";

    const PAPER_LIB_SUBS = [
      { id: "math", name: "考研数学（数二）", short: "考研数学", icon: "📐", color: "#1D4ED8", soft: "#DBEAFE", ring: "border-[#93C5FD] bg-[#DBEAFE] ring-2 ring-[#93C5FD]/40" },
      { id: "signal", name: "西大844信号与系统", short: "西大844信号", icon: "📡", color: "#155E75", soft: "#CFFAFE", ring: "border-[#67E8F9] bg-[#CFFAFE] ring-2 ring-[#67E8F9]/40" },
      { id: "english", name: "考研英语", short: "考研英语", icon: "📖", color: "#C2410C", soft: "#FFEDD5", ring: "border-[#FDBA74] bg-[#FFEDD5] ring-2 ring-[#FDBA74]/40" },
      { id: "politics", name: "考研政治", short: "考研政治", icon: "🏛️", color: "#0E7490", soft: "#CFFAFE", ring: "border-[#06B6D4] bg-[#CFFAFE] ring-2 ring-[#06B6D4]/40" }
    ];

    async function updateNavPaperLibBadge() {
      try {
        let total = 0;
        for (const s of PAPER_LIB_SUBS) {
          const arr = await getExamFiles("subrepo_" + s.id);
          total += arr.length;
        }
        const b = document.getElementById("navPaperLibBadge");
        if (b) b.textContent = `${total}份`;
      } catch (e) {}
    }

    async function renderPaperLibView() {
      if (appState.activeTab === "paperlib") applySubjectPageTheme(paperLibSubject === "all" ? null : paperLibSubject, "paperlib");
      const cardsEl = document.getElementById("paperLibSubjectCards");
      const listEl = document.getElementById("paperLibFileList");
      const totalEl = document.getElementById("paperLibTotalSummary");
      const activeLbl = document.getElementById("paperLibActiveSubjectLabel");
      const uploadSel = document.getElementById("paperLibUploadSubject");
      if (!cardsEl || !listEl) return;

      const bySub = {};
      let grandCount = 0;
      let grandBytes = 0;
      for (const s of PAPER_LIB_SUBS) {
        const files = (await getExamFiles("subrepo_" + s.id)).sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
        const bytes = files.reduce((acc, f) => acc + (Number(f.size) || 0), 0);
        bySub[s.id] = { files, bytes };
        grandCount += files.length;
        grandBytes += bytes;
      }

      const fmtSize = b => b > 1024 * 1024 ? (b / 1024 / 1024).toFixed(1) + " MB" : Math.round(b / 1024) + " KB";
      if (totalEl) totalEl.textContent = `共 ${grandCount} 份 · ${fmtSize(grandBytes)}`;
      const navB = document.getElementById("navPaperLibBadge");
      if (navB) navB.textContent = `${grandCount}份`;

      // Render top 5 cards (全部 + 4 subjects)
      const allActive = paperLibSubject === "all";
      let cardsHtml = `
        <button type="button" data-pl-sub="all" class="rounded-xl border p-3 text-left transition ${allActive ? "border-[#78350F] bg-slate-100/80 ring-2 ring-[#78350F]/20" : "border-slate-200 bg-white hover:bg-slate-50"}">
          <div class="text-xs font-bold text-[#78350F]">📚 全部四科</div>
          <div class="mt-1 text-[11px] text-slate-500 tabular-nums">${grandCount} 份 · ${fmtSize(grandBytes)}</div>
        </button>`;
      PAPER_LIB_SUBS.forEach(s => {
        const active = paperLibSubject === s.id;
        const info = bySub[s.id];
        cardsHtml += `
          <button type="button" data-pl-sub="${s.id}" class="rounded-xl border p-3 text-left transition ${active ? s.ring : "border-slate-200 bg-white hover:bg-slate-50"}">
            <div class="text-xs font-bold" style="color:${s.color}">${s.icon} ${s.short}</div>
            <div class="mt-1 text-[11px] text-slate-500 tabular-nums">${info.files.length} 份 · ${fmtSize(info.bytes)}</div>
          </button>`;
      });
      cardsEl.innerHTML = cardsHtml;

      // Sync upload subject selector & label
      if (paperLibSubject !== "all" && uploadSel) {
        uploadSel.value = paperLibSubject;
      }
      const targetSubObj = PAPER_LIB_SUBS.find(s => s.id === (uploadSel ? uploadSel.value : "math")) || PAPER_LIB_SUBS[0];
      if (activeLbl) activeLbl.textContent = targetSubObj.name;

      // Sync category pills
      document.querySelectorAll(".pl-cat-btn").forEach(btn => {
        const active = btn.dataset.plCat === paperLibCategory;
        btn.className = active
          ? "pl-cat-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#78350F] text-white"
          : "pl-cat-btn px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-600 hover:bg-slate-200";
      });

      // Collect files for active view
      let pool = [];
      if (paperLibSubject === "all") {
        PAPER_LIB_SUBS.forEach(s => {
          bySub[s.id].files.forEach(f => pool.push({ file: f, sub: s, key: "subrepo_" + s.id }));
        });
        pool.sort((a, b) => (b.file.createdAt || "").localeCompare(a.file.createdAt || ""));
      } else {
        const sObj = PAPER_LIB_SUBS.find(s => s.id === paperLibSubject) || PAPER_LIB_SUBS[0];
        pool = bySub[sObj.id].files.map(f => ({ file: f, sub: sObj, key: "subrepo_" + sObj.id }));
      }

      const q = (paperLibSearch || "").trim().toLowerCase();
      const filtered = pool.filter(entry => {
        const f = entry.file;
        const catOk = paperLibCategory === "all" || (f.category || "历年真题") === paperLibCategory;
        const qOk = !q || `${f.name || ""} ${f.note || ""} ${f.category || ""} ${entry.sub.short}`.toLowerCase().includes(q);
        return catOk && qOk;
      });

      if (!filtered.length) {
        listEl.innerHTML = `<div class="md:col-span-2 text-xs text-slate-400 py-8 text-center">${pool.length ? "当前筛选条件下没有匹配文件" : "当前科目暂未上传文件，点击上方「⬆️ 自由上传题目 / 试卷」即可归档。"}</div>`;
        return;
      }

      listEl.innerHTML = filtered.map(({ file: f, sub, key }) => {
        const isImg = f.mime && f.mime.startsWith("image/");
        const isPdf = f.mime === "application/pdf";
        const sizeTxt = f.size ? fmtSize(Number(f.size)) : "";
        return `
          <div class="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-2.5 hover:border-slate-300 transition">
            <div class="flex items-center gap-2.5 min-w-0">
              ${isImg
                ? `<img src="${f.dataUrl}" alt="" class="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0 cursor-pointer" data-pl-view-key="${key}" data-pl-view-id="${f.id}" />`
                : `<div class="w-11 h-11 rounded-lg ${isPdf ? "bg-red-50 text-[#B91C1C]" : "bg-blue-50 text-[#1D4ED8]"} flex items-center justify-center text-xs font-bold shrink-0 cursor-pointer" data-pl-view-key="${key}" data-pl-view-id="${f.id}">${isPdf ? "PDF" : "DOC"}</div>`}
              <div class="min-w-0">
                <div class="text-xs font-semibold text-slate-800 truncate">${escapeHtml(f.name)}</div>
                <div class="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                  <span class="px-1.5 py-0.5 rounded font-semibold" style="background:${sub.soft};color:${sub.color}">${sub.short}</span>
                  <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">${escapeHtml(f.category || "题目合集")}</span>
                  ${f.note ? `<span class="truncate max-w-[150px]">${escapeHtml(f.note)}</span>` : ""}
                  ${sizeTxt ? `<span class="tabular-nums">${sizeTxt}</span>` : ""}
                </div>
              </div>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-pl-view-key="${key}" data-pl-view-id="${f.id}" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-[#78350F]">预览</button>
              <a href="${f.dataUrl}" download="${escapeHtml(f.name)}" class="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-[#1D4ED8]">下载</a>
              <button type="button" data-pl-del-id="${f.id}" class="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-[11px] font-semibold text-[#B91C1C]">删除</button>
            </div>
          </div>`;
      }).join("");
    }

    async function uploadPaperLibFiles(fileList) {
      const files = Array.from(fileList || []);
      if (!files.length) return;
      const subSel = document.getElementById("paperLibUploadSubject");
      const catSel = document.getElementById("paperLibUploadCat");
      const noteEl = document.getElementById("paperLibUploadNote");
      const subId = (subSel && subSel.value) || "math";
      const category = (catSel && catSel.value) || "题目合集";
      const note = noteEl ? noteEl.value.trim() : "";
      const key = "subrepo_" + subId;
      const subObj = PAPER_LIB_SUBS.find(s => s.id === subId) || PAPER_LIB_SUBS[0];
      showToast(`正在存入 ${files.length} 份文件至「${subObj.short}」...`);
      let okCount = 0;
      for (const file of files) {
        try {
          const isImg = file.type && file.type.startsWith("image/");
          const dataUrl = isImg ? await compressImageToDataUrl(file) : await readFileAsDataUrl(file);
          await putExamFile({
            id: "repo_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            examKey: key,
            name: file.name,
            mime: isImg ? "image/jpeg" : (file.type || "application/octet-stream"),
            size: file.size || 0,
            category,
            note,
            createdAt: new Date().toISOString(),
            dataUrl
          });
          okCount += 1;
        } catch (err) {
          showToast(`文件 ${file.name} 保存失败`);
        }
      }
      if (noteEl) noteEl.value = "";
      await renderPaperLibView();
      if (okCount > 0) showToast(`已存入 ${okCount} 份文件到「${subObj.short}」试卷库！`);
    }

    function bindV10Events() {
      // 1) Review Expand/Collapse All + Individual
      const btnAll = document.getElementById("btnToggleReviewExpandAll");
      if (btnAll) {
        btnAll.addEventListener("click", () => {
          const ids = Object.keys(reviewExpandState);
          const allExpanded = ids.every(k => reviewExpandState[k]);
          ids.forEach(k => { reviewExpandState[k] = !allExpanded; });
          syncAllReviewExpandHeights();
        });
      }
      document.querySelectorAll("[data-rev-expand]").forEach(btn => {
        btn.addEventListener("click", () => {
          const targetId = btn.dataset.revExpand;
          reviewExpandState[targetId] = !reviewExpandState[targetId];
          syncAllReviewExpandHeights();
        });
      });
      Object.keys(reviewExpandState).forEach(id => {
        const ta = document.getElementById(id);
        if (ta) {
          ta.addEventListener("input", () => {
            if (reviewExpandState[id]) applyReviewTextareaHeight(id);
          });
        }
      });

      // 2) Standalone Paper Library events
      const plCards = document.getElementById("paperLibSubjectCards");
      if (plCards) {
        plCards.addEventListener("click", ev => {
          const btn = ev.target.closest("[data-pl-sub]");
          if (!btn) return;
          paperLibSubject = btn.dataset.plSub || "math";
          renderPaperLibView();
        });
      }
      const plUploadSel = document.getElementById("paperLibUploadSubject");
      if (plUploadSel) {
        plUploadSel.addEventListener("change", () => {
          const subObj = PAPER_LIB_SUBS.find(s => s.id === plUploadSel.value) || PAPER_LIB_SUBS[0];
          const lbl = document.getElementById("paperLibActiveSubjectLabel");
          if (lbl) lbl.textContent = subObj.name;
        });
      }
      const plCatPills = document.getElementById("paperLibCatPills");
      if (plCatPills) {
        plCatPills.addEventListener("click", ev => {
          const btn = ev.target.closest("[data-pl-cat]");
          if (!btn) return;
          paperLibCategory = btn.dataset.plCat || "all";
          renderPaperLibView();
        });
      }
      const plSearch = document.getElementById("paperLibSearchInput");
      if (plSearch) {
        plSearch.addEventListener("input", () => {
          paperLibSearch = plSearch.value;
          renderPaperLibView();
        });
      }
      const v58Toggle = document.getElementById("btnV58Toggle");
      if (v58Toggle) v58Toggle.addEventListener("click", () => {
        v58ListOpen = !v58ListOpen;
        v58RenderList();
      });
      const v58PillBox = document.getElementById("v58SubPills");
      if (v58PillBox) v58PillBox.addEventListener("click", e => {
        const b = e.target.closest("[data-v58-sub]");
        if (!b) return;
        v58Filter = b.dataset.v58Sub || "all";
        v58RenderList();
      });
      const v58Box = document.getElementById("v58List");
      if (v58Box && !v58Box.dataset.bound) {
        v58Box.dataset.bound = "1";
        v58Box.addEventListener("change", e => {
          const up = e.target.closest("[data-v58up]");
          if (!up) return;
          v58Upload(up.dataset.v58up, up.files).catch(err => showToast("上传失败：" + (err.message || err)));
          up.value = "";
        });
      }
      try { v58RenderList(); } catch (e) {}
      const plFileIn = document.getElementById("paperLibFileInput");
      if (plFileIn) {
        plFileIn.addEventListener("change", async ev => {
          const autoEl = document.getElementById("v60Auto");
          if (autoEl && autoEl.checked && ev.target.files && ev.target.files.length) {
            await v60PrepareBatch(ev.target.files);
          } else {
            await uploadPaperLibFiles(ev.target.files);
          }
          ev.target.value = "";
        });
      }
      const plDrop = document.getElementById("paperLibDropZone");
      if (plDrop) {
        plDrop.addEventListener("dragover", ev => {
          ev.preventDefault();
          plDrop.classList.add("bg-blue-50/40", "border-[#78350F]");
        });
        plDrop.addEventListener("dragleave", () => {
          plDrop.classList.remove("bg-blue-50/40", "border-[#78350F]");
        });
        plDrop.addEventListener("drop", async ev => {
          ev.preventDefault();
          plDrop.classList.remove("bg-blue-50/40", "border-[#78350F]");
          if (ev.dataTransfer && ev.dataTransfer.files) {
            await uploadPaperLibFiles(ev.dataTransfer.files);
          }
        });
      }
      const plList = document.getElementById("paperLibFileList");
      if (plList) {
        plList.addEventListener("click", async ev => {
          const viewBtn = ev.target.closest("[data-pl-view-id]");
          if (viewBtn) {
            const files = await getExamFiles(viewBtn.dataset.plViewKey);
            const f = files.find(x => x.id === viewBtn.dataset.plViewId);
            if (f) {
              const titleEl = document.getElementById("fileViewerTitle");
              const bodyEl = document.getElementById("fileViewerBody");
              if (titleEl) titleEl.textContent = f.name;
              if (bodyEl) {
                if (f.mime && f.mime.startsWith("image/")) {
                  bodyEl.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name)}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
                } else if (f.mime === "application/pdf") {
                  bodyEl.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
                } else {
                  bodyEl.innerHTML = `<div class="bg-white rounded-2xl p-6 max-w-md w-full text-center space-y-3"><div class="text-sm font-bold text-[#78350F]">${escapeHtml(f.name)}</div><p class="text-xs text-slate-500">该格式可直接下载到本机打开查看。</p><a href="${f.dataUrl}" download="${escapeHtml(f.name)}" class="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#78350F] text-white text-xs font-semibold">下载打开文件</a></div>`;
                }
              }
              const vm = document.getElementById("fileViewerModal");
              if (vm) vm.classList.remove("hidden");
            }
            return;
          }
          const delBtn = ev.target.closest("[data-pl-del-id]");
          if (delBtn) {
            await deleteExamFile(delBtn.dataset.plDelId);
            await renderPaperLibView();
            showToast("已从本机题目与试卷库删除该文件");
          }
        });
      }
    }

    // ==================== v12: REVIEW KNOWLEDGE FLASHCARDS ====================
    let fcSubjectFilter = "all";
    let fcIndex = 0;
    let fcMasked = false;

    function collectReviewFlashcards() {
      const cards = [];
      Object.keys(appState.reviews || {}).sort().reverse().forEach(dateStr => {
        const dayObj = appState.reviews[dateStr] || {};
        Object.keys(dayObj).forEach(sub => {
          if (fcSubjectFilter !== "all" && sub !== fcSubjectFilter) return;
          const r = dayObj[sub] || {};
          const k = (r.knowledge || "").trim();
          const m = (r.methods || "").trim();
          if (k) cards.push({ date: dateStr, subject: sub, kind: "① 学习知识点", text: k });
          if (m) cards.push({ date: dateStr, subject: sub, kind: "③ 核心做题方法", text: m });
        });
      });
      return cards;
    }

    function renderReviewFlashcards() {
      const box = document.getElementById("fcCardBox");
      const cntEl = document.getElementById("fcCounterText");
      const maskBtn = document.getElementById("btnFcToggleMask");
      if (!box) return;

      document.querySelectorAll(".fc-sub-btn").forEach(btn => {
        const active = btn.dataset.fcSub === fcSubjectFilter;
        btn.className = active
          ? "fc-sub-btn px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#78350F] text-white"
          : "fc-sub-btn px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-600 hover:bg-slate-200";
      });

      const cards = collectReviewFlashcards();
      if (!cards.length) {
        if (cntEl) cntEl.textContent = "0 / 0 张";
        box.innerHTML = `<div class="py-6 text-center text-xs text-slate-400">暂无可速览的复盘知识点。在「今日打卡主页 → 每日完工总复盘档案」填入知识点或核心方法后会自动汇总到这里。</div>`;
        return;
      }

      if (fcIndex >= cards.length) fcIndex = 0;
      if (fcIndex < 0) fcIndex = cards.length - 1;
      const cur = cards[fcIndex];
      if (cntEl) cntEl.textContent = `第 ${fcIndex + 1} / ${cards.length} 张`;
      if (maskBtn) maskBtn.textContent = fcMasked ? "👁 显示全文" : "🙈 遮盖自测";

      const kindCls = cur.kind.includes("知识点") ? "bg-blue-50 text-[#1D4ED8]" : "bg-cyan-50 text-[#0891B2]";
      const contentHtml = fcMasked
        ? `<div id="fcRevealArea" class="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-4 py-6 text-center text-xs text-amber-900 font-semibold cursor-pointer">先在脑海回忆一下「${escapeHtml(cur.date)} · ${escapeHtml(cur.subject)} · ${escapeHtml(cur.kind)}」，点此区域或点下方按钮显示全文</div>`
        : `<div class="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">${escapeHtml(cur.text)}</div>`;

      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <span class="px-2 py-0.5 rounded-md bg-[#78350F] text-white font-semibold tabular-nums">${escapeHtml(cur.date)}</span>
            <span class="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold">${escapeHtml(cur.subject)}</span>
            <span class="px-2 py-0.5 rounded-md ${kindCls} font-semibold">${escapeHtml(cur.kind)}</span>
          </div>
        </div>
        ${contentHtml}
      `;
    }

    function bindV12Events() {
      const pills = document.getElementById("fcSubjectPills");
      if (pills) {
        pills.addEventListener("click", ev => {
          const btn = ev.target.closest("[data-fc-sub]");
          if (!btn) return;
          fcSubjectFilter = btn.dataset.fcSub || "all";
          fcIndex = 0;
          renderReviewFlashcards();
        });
      }
      const btnPrev = document.getElementById("btnFcPrev");
      const btnNext = document.getElementById("btnFcNext");
      const btnRand = document.getElementById("btnFcRandom");
      const btnMask = document.getElementById("btnFcToggleMask");
      const box = document.getElementById("fcCardBox");
      if (btnPrev) btnPrev.addEventListener("click", () => { fcIndex -= 1; renderReviewFlashcards(); });
      if (btnNext) btnNext.addEventListener("click", () => { fcIndex += 1; renderReviewFlashcards(); });
      if (btnRand) btnRand.addEventListener("click", () => {
        const cards = collectReviewFlashcards();
        if (cards.length > 1) {
          let next = fcIndex;
          while (next === fcIndex) next = Math.floor(Math.random() * cards.length);
          fcIndex = next;
        }
        renderReviewFlashcards();
      });
      if (btnMask) btnMask.addEventListener("click", () => { fcMasked = !fcMasked; renderReviewFlashcards(); });
      if (box) {
        box.addEventListener("click", ev => {
          if (ev.target.closest("#fcRevealArea")) {
            fcMasked = false;
            renderReviewFlashcards();
          }
        });
      }
    }

    // ==================== v15: EXPAND & SEARCH FOR PLANS & EXAM LISTS ====================
    function bindV15Events() {
      const exSearch = document.getElementById("examListSearchInput");
      if (exSearch) exSearch.addEventListener("input", () => renderExamList());

      const btnExExp = document.getElementById("btnToggleExamListExpand");
      const exBox = document.getElementById("examListContainer");
      if (btnExExp && exBox) {
        let exExpanded = false;
        btnExExp.addEventListener("click", () => {
          exExpanded = !exExpanded;
          if (exExpanded) {
            exBox.classList.remove("max-h-[30rem]", "overflow-y-auto");
            btnExExp.textContent = "⤡ 收起全表";
          } else {
            exBox.classList.add("max-h-[30rem]", "overflow-y-auto");
            btnExExp.textContent = "⤢ 展开全表";
          }
        });
      }

      const btnExCol = document.getElementById("btnToggleExamListCollapse");
      if (btnExCol) {
        btnExCol.addEventListener("click", () => {
          examListCollapsed = !examListCollapsed;
          btnExCol.textContent = examListCollapsed ? "📂 展开内容" : "📁 折叠内容";
          renderExamList();
        });
      }

      const subBody = document.getElementById("subSectionBody");
      if (subBody) {
        subBody.addEventListener("click", ev => {
          if (ev.target.closest("#btnToggleSubPlanExpand")) {
            subPlanExpanded = !subPlanExpanded;
            renderSubjectsView();
            return;
          }
          if (ev.target.closest("#btnToggleSubPapersExpand")) {
            subPapersExpanded = !subPapersExpanded;
            renderSubjectsView();
            return;
          }
          if (ev.target.closest("#btnToggleSubPlanCollapse")) {
            subPlanCollapsed = !subPlanCollapsed;
            renderSubjectsView();
            return;
          }
          if (ev.target.closest("#btnToggleSubPapersCollapse")) {
            subPapersCollapsed = !subPapersCollapsed;
            renderSubjectsView();
            return;
          }
        });
        subBody.addEventListener("input", ev => {
          if (ev.target && ev.target.id === "subPapersSearchInput") {
            subPapersSearchQuery = ev.target.value;
            if (window.flFilter) window.flFilter("papers");
          }
        });
      }
    }

    // ==================== v20: 科目时段开始提醒 ====================
    const NOTIF_PREF_KEY = "kaoyan28_notif_pref_v20";
    const NOTIF_LOG_KEY = "kaoyan28_notif_log_v20";
    function notifGetPref() {
      try { return Object.assign({ enabled: false, lead: 5 }, JSON.parse(localStorage.getItem(NOTIF_PREF_KEY) || "{}")); } catch (e) { return { enabled: false, lead: 5 }; }
    }
    function notifSetPref(p) { safeLocalStorageSet(NOTIF_PREF_KEY, JSON.stringify(p), "提醒设置"); }
    function notifGetLog(today) {
      try { const l = JSON.parse(localStorage.getItem(NOTIF_LOG_KEY) || "{}"); return l.date === today ? l : { date: today, fired: [] }; } catch (e) { return { date: today, fired: [] }; }
    }
    function notifShow(title, body) {
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          if (navigator.serviceWorker && navigator.serviceWorker.ready) {
            navigator.serviceWorker.ready.then(reg => reg.showNotification(title, { body, tag: "kaoyan28-slot", icon: "./icon-192.png", badge: "./icon-192.png", silent: true, vibrate: [] }))
              .catch(() => { try { new Notification(title, { body, silent: true }); } catch (e) {} });
            return;
          }
          new Notification(title, { body, silent: true });
          return;
        }
      } catch (e) {}
      showToast(title + "｜" + body);
    }
    function notifTick() {
      const pref = notifGetPref();
      if (!pref.enabled) return;
      const today = getRealTodayIso();
      const rec = SCHEDULE_MAP[today];
      if (!rec || !rec.tasks) return;
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
      const log = notifGetLog(today);
      let changed = false;
      rec.tasks.forEach(t => {
        if (typeof t.start_minutes !== "number") return;
        const key = t.id + "@" + t.time_range;
        if (nowMin >= t.start_minutes - pref.lead && nowMin < t.start_minutes && !log.fired.includes(key)) {
          log.fired.push(key); changed = true;
          notifShow(`${t.subject} 还有${pref.lead}分钟开始`, `${t.time_range} · ${t.title || ""}`);
        }
      });
      if (changed) safeLocalStorageSet(NOTIF_LOG_KEY, JSON.stringify(log), "提醒日志");
    }
    function notifUpdateUI() {
      const st = document.getElementById("notifStatus");
      const btn = document.getElementById("btnNotifToggle");
      const sel = document.getElementById("notifLead");
      if (!st || !btn) return;
      const pref = notifGetPref();
      if (sel) sel.value = String(pref.lead);
      btn.textContent = pref.enabled ? "关闭提醒" : "开启提醒";
      if (!("Notification" in window)) st.textContent = pref.enabled ? "已开启·仅应用内提醒" : "未开启·浏览器不支持系统通知";
      else if (Notification.permission === "granted") st.textContent = pref.enabled ? "已开启·系统通知" : "未开启";
      else if (Notification.permission === "denied") st.textContent = pref.enabled ? "已开启·仅应用内(系统权限被拒)" : "未开启·系统权限被拒";
      else st.textContent = pref.enabled ? "已开启·待授权" : "未开启";
    }
    function notifIcsEscape(x) { return String(x || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
    function exportNotifIcs() {
      const pref = notifGetPref();
      const start = new Date(getRealTodayIso() + "T00:00:00");
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//kaoyan28//slot-reminder//CN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
        "BEGIN:VTIMEZONE", "TZID:Asia/Shanghai", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0800", "TZOFFSETTO:+0800", "TZNAME:CST", "END:STANDARD", "END:VTIMEZONE"];
      let n = 0;
      for (let i = 0; i < 90; i++) {
        const d = new Date(start); d.setDate(d.getDate() + i);
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const rec = SCHEDULE_MAP[iso];
        if (!rec || !rec.tasks) continue;
        rec.tasks.forEach(t => {
          (t.time_range || "").split(/\s*\/\s*/).forEach((seg, k) => {
            const m = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/.exec(seg.trim());
            if (!m) return;
            const ds = iso.replace(/-/g, "");
            lines.push("BEGIN:VEVENT",
              `UID:${iso}-${t.id}-${k}@kaoyan28`,
              `DTSTAMP:${ds}T000000Z`,
              `DTSTART;TZID=Asia/Shanghai:${ds}T${m[1]}${m[2]}00`,
              `DTEND;TZID=Asia/Shanghai:${ds}T${m[3]}${m[4]}00`,
              `SUMMARY:${notifIcsEscape(t.subject + " " + (t.title || ""))}`,
              `DESCRIPTION:${notifIcsEscape(t.time_range + " · " + (t.detail || ""))}`,
              "BEGIN:VALARM", "ACTION:DISPLAY", `TRIGGER:-PT${pref.lead}M`, `DESCRIPTION:${notifIcsEscape(t.subject + " 还有" + pref.lead + "分钟开始")}`, "END:VALARM",
              "END:VEVENT");
            n++;
          });
        });
      }
      lines.push("END:VCALENDAR");
      const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "考研科目提醒_未来90天.ics";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      showToast(`已导出 ${n} 个科目时段提醒（提前${pref.lead}分钟闹钟），导入手机日历即生效`);
    }
    function bindV20Events() {
      const btn = document.getElementById("btnNotifToggle");
      if (btn) btn.addEventListener("click", async () => {
        const pref = notifGetPref();
        if (!pref.enabled && "Notification" in window && Notification.permission === "default") {
          try { await Notification.requestPermission(); } catch (e) {}
        }
        pref.enabled = !pref.enabled;
        notifSetPref(pref);
        notifUpdateUI();
        notifTick();
        showToast(pref.enabled ? "提醒已开启：每个科目时段开始前按提前量推送（需页面开着）" : "提醒已关闭");
      });
      const sel = document.getElementById("notifLead");
      if (sel) sel.addEventListener("change", () => { const p = notifGetPref(); p.lead = Number(sel.value) || 5; notifSetPref(p); notifUpdateUI(); showToast(`提前量已改为 ${p.lead} 分钟`); });
      const test = document.getElementById("btnNotifTest");
      if (test) test.addEventListener("click", () => notifShow("测试提醒 · 考研数学", "08:00-11:00 · 时段开始前通知长这样"));
      const ics = document.getElementById("btnNotifIcs");
      if (ics) ics.addEventListener("click", exportNotifIcs);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) { notifTick(); notifUpdateUI(); } });
      window.addEventListener("focus", () => { notifTick(); notifUpdateUI(); });
      notifUpdateUI();
    }

