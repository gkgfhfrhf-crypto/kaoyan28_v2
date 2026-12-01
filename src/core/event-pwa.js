/* 28考研打卡 · v208 等价重构模块: src/core/event-pwa.js (原 index.html L8521-L9883) */
    // ==================== EVENT WIRING ====================
    function bindEvents() {
      // Subject Hub (科目分区) delegated events
      const viewSubjects = document.getElementById("view-subjects");
      if (viewSubjects) {
        viewSubjects.addEventListener("click", e => {
          const selSub = e.target.closest("[data-select-sub]");
          if (selSub) {
            activeSubjectHub = selSub.dataset.selectSub;
            subPlanPhaseFilter = "all";
            subPlanSearchQuery = "";
            subKbSearchQuery = "";
            activeSubjectSection = "all";
            switchTab("subjects");
            return;
          }
          const selSec = e.target.closest("[data-subsec]");
          if (selSec) {
            activeSubjectSection = selSec.dataset.subsec;
            renderSubjectsView();
            return;
          }
          const jumpBtn = e.target.closest("[data-sub-jump]");
          if (jumpBtn) {
            selectDate(jumpBtn.dataset.subJump, true);
            return;
          }
          const mTagBtn = e.target.closest("[data-sub-mtag]");
          if (mTagBtn) {
            subMistakeTagFilter = mTagBtn.dataset.subMtag;
            renderSubjectsView();
            return;
          }
          if (e.target.closest("#subRandomQuizBtn")) {
            const meta = SUBJECT_HUB_META[activeSubjectHub];
            const pool = (appState.mistakes || []).filter(m => m.subject === meta.mistakeKey && m.tag !== "√");
            const box = document.getElementById("subQuizResultBox");
            if (!box) return;
            box.classList.remove("hidden");
            if (!pool.length) {
              box.innerHTML = `🎉 ${meta.short}暂无未掌握错题（× / △ / ⭐），继续保持！`;
            } else {
              const pick = pool[Math.floor(Math.random() * pool.length)];
              box.innerHTML = `<div class="font-bold">🎯 随机抽题（${escapeHtml(pick.tag)}）：${escapeHtml(pick.title || pick.source || "未标注题源")}（${escapeHtml(pick.date || "")}）</div><div class="mt-1 text-slate-700">提示/错因：${escapeHtml(pick.note || pick.reason || "先独立回忆解题切入点再核对！")}</div>`;
            }
            return;
          }
          if (e.target.closest("#subAddMistakeBtn")) {
            const meta = SUBJECT_HUB_META[activeSubjectHub];
            const titleVal = (document.getElementById("subMSource")?.value || "").trim();
            const noteVal = (document.getElementById("subMReason")?.value || "").trim();
            if (!titleVal && !noteVal) { showToast("请先填写题源或错因"); return; }
            appState.mistakes.unshift({
              id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              date: document.getElementById("subMDate")?.value || appState.selectedDate,
              subject: meta.mistakeKey,
              tag: document.getElementById("subMTag")?.value || "×",
              title: titleVal || `${meta.short}错题`,
              note: noteVal
            });
            srEnsure(appState.mistakes[0]);
            saveState();
            renderMistakeBank();
            renderSubjectsView();
            showToast(`已录入${meta.short}错题`);
            return;
          }
          const cycM = e.target.closest("[data-sub-cycle-m]");
          if (cycM) {
            const item = appState.mistakes.find(m => m.id === cycM.dataset.subCycleM);
            if (item) {
              const idx = TAG_CYCLE.indexOf(item.tag);
              item.tag = TAG_CYCLE[(idx + 1) % TAG_CYCLE.length];
              srEnsure(item);
              saveState();
              renderMistakeBank();
              renderSubjectsView();
            }
            return;
          }
          const delM = e.target.closest("[data-sub-del-m]");
          if (delM) {
            appState.mistakes = appState.mistakes.filter(m => m.id !== delM.dataset.subDelM);
            saveState();
            renderMistakeBank();
            renderSubjectsView();
            showToast("已删除错题");
            return;
          }
          if (e.target.closest("#subSaveExamBtn")) {
            const meta = SUBJECT_HUB_META[activeSubjectHub];
            const d = document.getElementById("subExamDate")?.value || appState.selectedDate;
            const rawScore = document.getElementById("subExamScore")?.value;
            const score = rawScore !== "" && rawScore !== undefined ? Number(rawScore) : null;
            if (score !== null && (isNaN(score) || score < 0 || score > meta.maxScore)) {
              showToast(`分数需在 0 – ${meta.maxScore} 之间`);
              return;
            }
            if (!appState.exams[d]) appState.exams[d] = {};
            const prev = appState.exams[d][meta.id] || {};
            appState.exams[d][meta.id] = {
              ...prev,
              score: score !== null ? score : prev.score,
              customTitle: (document.getElementById("subExamTitle")?.value || "").trim() || prev.customTitle || "",
              corrected: !!document.getElementById("subExamCorrected")?.checked,
              note: (document.getElementById("subExamNote")?.value || "").trim(),
              slot: prev.slot || meta.examWindow
            };
            saveState();
            renderExamList();
            renderSubjectsView();
            showToast(`已保存${meta.short}试卷记录`);
            return;
          }
          const delExam = e.target.closest("[data-sub-del-exam]");
          if (delExam) {
            const d = delExam.dataset.subDelExam;
            if (appState.exams[d] && appState.exams[d][activeSubjectHub]) {
              delete appState.exams[d][activeSubjectHub];
              if (Object.keys(appState.exams[d]).length === 0) delete appState.exams[d];
              saveState();
              renderExamList();
              renderSubjectsView();
              showToast("已删除该场试卷记录");
            }
            return;
          }
          const openSheet = e.target.closest("[data-sub-open-sheet]");
          if (openSheet) {
            openExamSheetModal(openSheet.dataset.subOpenSheet, activeSubjectHub);
            return;
          }
          if (e.target.closest("#subOpenNewSheetBtn")) {
            const d = document.getElementById("subNewSheetDate")?.value || appState.selectedDate;
            openExamSheetModal(d, activeSubjectHub);
            return;
          }
          const sigKb = e.target.closest("[data-sub-sig-kb]");
          if (sigKb) {
            const kbItem = FORMULA_KB.find(k => k.id === sigKb.dataset.subSigKb);
            const idx = Number(sigKb.dataset.subSigIdx || 0);
            if (kbItem && kbItem.pdfPages && kbItem.pdfPages.length) openSignalPdfGalleryViewer(kbItem, idx);
            return;
          }
          const svgKb = e.target.closest("[data-sub-svg-kb]");
          if (svgKb) {
            const kbItem = FORMULA_KB.find(k => k.id === svgKb.dataset.subSvgKb);
            const svgMarkup = MATH_DIAGRAMS_SVG[svgKb.dataset.subSvgKb];
            if (kbItem && svgMarkup) {
              document.getElementById("viewerFileTitle").textContent = `${kbItem.title}（矢量示意图）`;
              document.getElementById("viewerBody").innerHTML = `<div class="bg-white rounded-xl p-4 w-full max-w-4xl overflow-auto">${svgMarkup}</div>`;
              document.getElementById("fileViewerModal").classList.remove("hidden");
            }
            return;
          }
        });
        viewSubjects.addEventListener("change", e => {
          if (e.target.id === "subPlanPhaseSel") { subPlanPhaseFilter = e.target.value; renderSubjectsView(); }
          else if (e.target.id === "subPlanStatusSel") { subPlanStatusFilter = e.target.value; renderSubjectsView(); }
        });
        viewSubjects.addEventListener("input", e => {
          if (e.target.id === "subPlanSearchInput") {
            subPlanSearchQuery = e.target.value;
            if (window.flFilter) window.flFilter("plan");
          } else if (e.target.id === "subKbSearchInput") {
            subKbSearchQuery = e.target.value;
            const pos = e.target.selectionStart;
            renderSubjectsView();
            const el = document.getElementById("subKbSearchInput");
            if (el) { el.focus(); el.setSelectionRange(pos, pos); }
          }
        });
      }

      // Tab navigation (desktop + mobile + top 2-page switcher)
      document.querySelectorAll(".tab-btn, .mobile-tab-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          if (btn.dataset.subnav) {
            activeSubjectHub = btn.dataset.subnav;
            activeSubjectSection = "all";
          }
          switchTab(btn.dataset.tab);
        });
      });
      document.getElementById("topSwitchCheckin").addEventListener("click", () => {
        switchTab(appState.activeTab === "plotter" ? "today" : appState.activeTab);
      });
      document.getElementById("topSwitchPlotter").addEventListener("click", () => switchTab("plotter"));
      document.getElementById("btnBackToCheckin").addEventListener("click", () => switchTab("today"));

      // Date navigation
      document.getElementById("btnPrevDay").addEventListener("click", () => {
        const idx = SCHEDULE_DATA.findIndex(d => d.date === appState.selectedDate);
        if (idx > 0) selectDate(SCHEDULE_DATA[idx - 1].date, false);
      });
      document.getElementById("btnNextDay").addEventListener("click", () => {
        const idx = SCHEDULE_DATA.findIndex(d => d.date === appState.selectedDate);
        if (idx >= 0 && idx < SCHEDULE_DATA.length - 1) selectDate(SCHEDULE_DATA[idx + 1].date, false);
      });
      const _v162DpBtn = document.getElementById("v162DatePickerBtn"); if (_v162DpBtn) _v162DpBtn.addEventListener("click", openV162DatePickerModal);
      document.getElementById("datePickerInput").addEventListener("change", e => {
        if (SCHEDULE_MAP[e.target.value]) selectDate(e.target.value, false);
      });
      document.getElementById("btnJumpToday").addEventListener("click", () => {
        selectDate(getInitialDate(), false);
        showToast(`已定位至 ${getInitialDate()}`);
      });

      // Calendar month shift
      document.getElementById("miniCalPrev").addEventListener("click", () => shiftMonth(-1));
      document.getElementById("miniCalNext").addEventListener("click", () => shiftMonth(1));
      document.getElementById("fullCalPrev").addEventListener("click", () => shiftMonth(-1));
      document.getElementById("fullCalNext").addEventListener("click", () => shiftMonth(1));

      // Timeline delegation (check, hours, note, launch exam)
      const timeline = document.getElementById("timelineContainer");
      timeline.addEventListener("change", e => {
        const el = e.target;
        if (el.dataset.action === "toggle-task") {
          const d = appState.selectedDate;
          const tid = el.dataset.taskId;
          const rec = SCHEDULE_MAP[d];
          const taskObj = rec ? rec.tasks.find(x => x.id === tid) : null;
          const segCount = taskObj ? parseSegmentLabels(taskObj.time_range).length : 0;
          if (!appState.checkins[d]) appState.checkins[d] = {};
          if (!appState.checkins[d][tid]) appState.checkins[d][tid] = { done: false, actualHours: "", note: "" };
          appState.checkins[d][tid].done = el.checked;
          if (segCount >= 2) {
            appState.checkins[d][tid].segments = Array(segCount).fill(el.checked);
          }
          saveState();
          renderTodayView();
          renderMiniCalendar();
        } else if (el.dataset.action === "toggle-segment") {
          const d = appState.selectedDate;
          const tid = el.dataset.taskId;
          const idx = Number(el.dataset.segIdx);
          const total = Number(el.dataset.segTotal) || 2;
          if (!appState.checkins[d]) appState.checkins[d] = {};
          if (!appState.checkins[d][tid]) appState.checkins[d][tid] = { done: false, actualHours: "", note: "" };
          const cur = appState.checkins[d][tid];
          if (!Array.isArray(cur.segments) || cur.segments.length !== total) {
            cur.segments = Array(total).fill(Boolean(cur.done));
          }
          cur.segments[idx] = el.checked;
          cur.done = cur.segments.every(Boolean);
          saveState();
          renderTodayView();
          renderMiniCalendar();
        }
      });
      timeline.addEventListener("input", e => {
        const el = e.target;
        if (el.dataset.action === "task-hours" || el.dataset.action === "task-note") {
          const d = appState.selectedDate;
          const tid = el.dataset.taskId;
          if (!appState.checkins[d]) appState.checkins[d] = {};
          if (!appState.checkins[d][tid]) appState.checkins[d][tid] = { done: false, actualHours: "", note: "" };
          if (el.dataset.action === "task-hours") appState.checkins[d][tid].actualHours = el.value;
          else appState.checkins[d][tid].note = el.value;
          saveState();
        }
      });
      timeline.addEventListener("click", e => {
        const sh41 = e.target.closest("[data-action='open-sheet-today']");
        if (sh41) { openExamSheetModal(sh41.dataset.date, sh41.dataset.subject); return; }
        const mv = e.target.closest("[data-action='conflict-move']");
        if (mv) { v32ApplyMove(appState.selectedDate, mv.dataset.taskId, mv.dataset.to); return; }
        const mb = e.target.closest("[data-action='move-back']");
        if (mb) { v32MoveBack(appState.selectedDate, mb.dataset.taskId); return; }
        const cct = e.target.closest("[data-action='conflict-custom-toggle']");
        if (cct) {
          const tid = cct.dataset.taskId;
          const ed = document.querySelector(`[data-conflict-editor="${tid}"]`);
          if (ed) ed.classList.toggle("hidden");
          return;
        }
        const ccs = e.target.closest("[data-action='conflict-custom-save']");
        if (ccs) {
          const tid = ccs.dataset.taskId;
          const inp = document.querySelector(`[data-conflict-input="${tid}"]`);
          const val = (inp && inp.value || "").trim();
          if (!val || !v29ParseRanges(val).length) {
            showToast("请输入有效时段，如 20:30-22:30 或 10:15-12:15 / 20:30-22:30");
            return;
          }
          v32ApplyMove(appState.selectedDate, tid, val);
          return;
        }
        const ccd = e.target.closest("[data-action='conflict-dismiss']");
        if (ccd) {
          const tid = ccd.dataset.taskId;
          const d = appState.selectedDate;
          if (!appState.dismissedConflicts) appState.dismissedConflicts = {};
          v29ConflictsForDay(d).filter(c => c.taskId === tid).forEach(c => {
            appState.dismissedConflicts[v29ConflictKey(d, tid, c.ct)] = true;
          });
          saveState(); renderTodayView(); liveTick();
          showToast("已忽略今日此条冲突提醒");
          return;
        }
        const qs = e.target.closest("[data-action='quick-start']");
        if (qs) { v29QuickStart(qs); return; }
        const sh67 = e.target.closest("[data-action='shift-task']");
        if (sh67) { v67ShiftTask(sh67.dataset.taskId); return; }
        const sk65 = e.target.closest("[data-action='skip-task']");
        if (sk65) { v65SkipTask(sk65.dataset.taskId); return; }
        const rs65 = e.target.closest("[data-action='restore-skipped']");
        if (rs65) { v65RestoreSkipped(); return; }
        const undo99 = e.target.closest("[data-action='undo-shift-log']");
        if (undo99) { v99UndoShiftLog(undo99.dataset.logId, false); return; }
        const copy99 = e.target.closest("[data-action='copy-shift-ai']");
        if (copy99) { v99CopyShiftAiPrompt(copy99.dataset.logId); return; }
        const btn = e.target.closest("[data-action='launch-exam']");
        if (!btn) return;
        const d = btn.dataset.date;
        const sub = btn.dataset.subject;
        const slot = btn.dataset.slot;
        populateExamDateSelect();
        document.getElementById("examRecordDate").value = d;
        if (sub === "math" || sub === "signal") document.getElementById("examRecordSubject").value = sub;
        if (slot) appState.timer.presetSlot = `${sub === "math" ? "数学" : "信号"} ${slot}`;
        appState.timer.creditTaskId = sub;
        appState.timer.creditDate = d;
        if (!appState.timer.running) {
          appState.timer.totalSec = 180 * 60;
          appState.timer.remainingSec = 180 * 60;
          appState.timer.modeLabel = "3小时标准考卷";
        }
        switchTab("exam");
      });

      // Inline review tabs & inputs
      document.getElementById("reviewSubjectTabs")?.addEventListener("click", e => {
        const btn = e.target.closest(".review-sub-btn");
        if (!btn) return;
        appState.activeReviewSubject = btn.dataset.reviewSubject;
        renderInlineReviewPanel();
      if (typeof syncAllReviewExpandHeights === "function") syncAllReviewExpandHeights();
      });
      ["revKnowledge", "revErrors", "revMethods"].forEach(id => {
        document.getElementById(id)?.addEventListener("input", saveInlineReviewField);
      });
      const revColsEl = document.getElementById("dailyReviewColumns");
      revColsEl?.addEventListener("change", async e => {
        const inp = e.target;
        const col = inp && inp.dataset ? inp.dataset.revUpload : "";
        if (!col || !inp.files || inp.files.length === 0) return;
        const files = Array.from(inp.files);
        const key = `review__${appState.selectedDate}__${appState.activeReviewSubject}__${col}`;
        showToast(`正在保存 ${files.length} 个 AI 复盘附件...`);
        for (const file of files) {
          try {
            const isImg = file.type && file.type.startsWith("image/");
            const dataUrl = isImg ? await compressImageToDataUrl(file) : await readFileAsDataUrl(file);
            await putExamFile({
              id: "rf_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              examKey: key,
              name: file.name,
              mime: isImg ? "image/jpeg" : (file.type || "application/octet-stream"),
              category: "AI复盘附件",
              createdAt: new Date().toISOString(),
              dataUrl
            });
          } catch (err) {
            showToast(`附件 ${file.name} 保存失败`);
          }
        }
        inp.value = "";
        await renderReviewAttachments();
        showToast("AI 复盘附件已保存！");
      });
      revColsEl?.addEventListener("click", async e => {
        const delBtn = e.target.closest("[data-rev-del-id]");
        if (delBtn) {
          await deleteExamFile(delBtn.dataset.revDelId);
          await renderReviewAttachments();
          showToast("已删除该 AI 附件");
          return;
        }
        const viewBtn = e.target.closest("[data-rev-view-id]");
        if (viewBtn) {
          const files = await getExamFiles(viewBtn.dataset.revViewKey);
          const f = files.find(x => x.id === viewBtn.dataset.revViewId);
          if (!f) return;
          document.getElementById("viewerFileTitle").textContent = `AI 复盘附件 · ${f.name}`;
          const body = document.getElementById("viewerBody");
          if (f.mime && f.mime.startsWith("image/")) {
            body.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name)}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
          } else if (f.mime === "application/pdf") {
            body.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
          } else {
            body.innerHTML = `<div class="bg-white rounded-2xl p-6 max-w-md w-full text-center space-y-3"><div class="text-sm font-bold text-[#78350F]">${escapeHtml(f.name)}</div><p class="text-xs text-slate-500">该格式可点击下方按钮直接下载到本机打开查看。</p><a href="${f.dataUrl}" download="${escapeHtml(f.name)}" class="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#78350F] text-white text-xs font-semibold">下载打开附件</a></div>`;
          }
          document.getElementById("fileViewerModal").classList.remove("hidden");
        }
      });
      // Global Search Modal Events
      const searchModalEl = document.getElementById("globalSearchModal");
      if (document.getElementById("btnOpenSearch")) document.getElementById("btnOpenSearch").addEventListener("click", () => {
        searchModalEl.classList.remove("hidden");
        renderGlobalSearchResults();
        // Disabled auto-focus to avoid popping up tablet on-screen keyboard
        if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
      });
      document.getElementById("btnCloseSearchModal").addEventListener("click", () => {
        searchModalEl.classList.add("hidden");
      });
      document.getElementById("globalSearchInput").addEventListener("input", renderGlobalSearchResults);
      document.getElementById("kbSubjectBar").addEventListener("click", e => {
        const btn = e.target.closest(".kb-sub-btn");
        if (!btn) return;
        activeKbSubject = btn.dataset.kbSub;
        const styleMap = {
          "all": "bg-slate-100 text-slate-700 hover:bg-slate-200",
          "考研数学": "bg-blue-50 text-[#1D4ED8] hover:bg-blue-100",
          "西大844信号": "bg-cyan-50 text-[#0891B2] hover:bg-cyan-100",
          "考研英语": "bg-amber-50 text-[#B45309] hover:bg-amber-100",
          "考研政治": "bg-sky-50 text-[#0891B2] hover:bg-sky-100"
        };
        document.querySelectorAll(".kb-sub-btn").forEach(b => {
          b.className = b === btn
            ? "kb-sub-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#78350F] text-white"
            : `kb-sub-btn px-2.5 py-1 rounded-lg text-xs font-medium ${styleMap[b.dataset.kbSub] || "bg-slate-100 text-slate-700"}`;
        });

        renderGlobalSearchResults();
      });

      document.getElementById("searchScopeTabs").addEventListener("click", e => {
        const btn = e.target.closest(".search-scope-btn");
        if (!btn) return;
        activeSearchScope = btn.dataset.scope;
        document.querySelectorAll(".search-scope-btn").forEach(b => {
          b.className = b === btn
            ? "search-scope-btn px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#78350F] text-white"
            : "search-scope-btn px-2.5 py-1 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700";
        });
        renderGlobalSearchResults();
      });
      document.getElementById("searchHotTags").addEventListener("click", e => {
        const btn = e.target.closest("[data-hot]");
        if (!btn) return;
        document.getElementById("globalSearchInput").value = btn.dataset.hot;
        renderGlobalSearchResults();
      });
      document.getElementById("kbAutoAssignInput").addEventListener("change", async e => {
        await handleAutoAssignKbFiles(e.target.files);
        e.target.value = "";
      });

      document.getElementById("kbFileInput").addEventListener("change", async e => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const category = (activeKbSubject !== "all" ? activeKbSubject : "公式资料");
        const keywords = (document.getElementById("kbFileKeywords").value || "").trim();
        showToast(`正在保存 ${files.length} 份公式/知识点文件...`);
        for (const file of files) {
          try {
            const isImg = file.type && file.type.startsWith("image/");
            const dataUrl = isImg ? await compressImageToDataUrl(file) : await readFileAsDataUrl(file);
            await putExamFile({
              id: "kb_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              examKey: KB_FILES_KEY,
              name: file.name,
              mime: isImg ? "image/jpeg" : (file.type || "application/octet-stream"),
              category,
              keywords,
              createdAt: new Date().toISOString(),
              dataUrl
            });
          } catch (err) {
            showToast(`文件 ${file.name} 保存失败`);
          }
        }
        e.target.value = "";
        document.getElementById("kbFileKeywords").value = "";
        await renderGlobalSearchResults();
        showToast("已存入公式与知识点文件库！");
      });

      document.getElementById("globalSearchResults").addEventListener("change", async e => {
        const inp = e.target;
        const itemId = inp && inp.dataset ? inp.dataset.kbItemUpload : "";
        if (!itemId || !inp.files || inp.files.length === 0) return;
        const files = Array.from(inp.files);
        const itemKey = `kb_item__${itemId}`;
        showToast(`正在为该知识点保存 ${files.length} 张配图...`);
        for (const file of files) {
          try {
            const isImg = file.type && file.type.startsWith("image/");
            const dataUrl = isImg ? await compressImageToDataUrl(file) : await readFileAsDataUrl(file);
            await putExamFile({
              id: "kbi_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              examKey: itemKey,
              name: file.name,
              mime: isImg ? "image/jpeg" : (file.type || "application/pdf"),
              category: "知识点配图",
              createdAt: new Date().toISOString(),
              dataUrl
            });
          } catch (err) {
            showToast(`图片 ${file.name} 保存失败`);
          }
        }
        inp.value = "";
        await renderGlobalSearchResults();
        showToast("知识点配图已保存，点击图片可放大查看！");
      });

      document.getElementById("globalSearchResults").addEventListener("click", async e => {
        const delBtn = e.target.closest("[data-kb-del]");
        if (delBtn) {
          await deleteExamFile(delBtn.dataset.kbDel);
          await renderGlobalSearchResults();
          showToast("已删除该图片/文件");
          return;
        }
        const pickBtn = e.target.closest("[data-kb-pick-id]");
        if (pickBtn) {
          activeKbItemBySub[pickBtn.dataset.kbPickSub] = pickBtn.dataset.kbPickId;
          await renderGlobalSearchResults();
          return;
        }
        const sigPdfBtn = e.target.closest("[data-sig-pdf-item]");
        if (sigPdfBtn) {
          const item = FORMULA_KB.find(x => x.id === sigPdfBtn.dataset.sigPdfItem);
          const idx = Number(sigPdfBtn.dataset.sigPdfIdx) || 0;
          if (item && item.pdfPages && item.pdfPages.length) {
            openSignalPdfGalleryViewer(item, idx);
          }
          return;
        }
        const svgBtn = e.target.closest("[data-kb-svg]");
        if (svgBtn) {
          const item = FORMULA_KB.find(x => x.id === svgBtn.dataset.kbSvg);
          const svgMarkup = MATH_DIAGRAMS_SVG[svgBtn.dataset.kbSvg];
          if (item && svgMarkup) {
            document.getElementById("viewerFileTitle").textContent = `${item.category} · ${item.title}（几何/结构示意图）`;
            document.getElementById("viewerBody").innerHTML = `<div class="bg-white rounded-2xl p-4 w-full max-w-2xl shadow-2xl">${svgMarkup}</div>`;
            document.getElementById("fileViewerModal").classList.remove("hidden");
          }
          return;
        }
        const viewBtn = e.target.closest("[data-kb-view]");
        if (viewBtn) {
          const lookupKey = viewBtn.dataset.kbKey || KB_FILES_KEY;
          const allKbFiles = await getExamFiles(lookupKey);
          const f = allKbFiles.find(x => x.id === viewBtn.dataset.kbView);
          if (!f) return;
          document.getElementById("viewerFileTitle").textContent = `${f.category || "公式资料"} · ${f.name}`;
          const body = document.getElementById("viewerBody");
          if (f.mime && f.mime.startsWith("image/")) {
            body.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name)}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
          } else if (f.mime === "application/pdf") {
            body.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
          } else {
            body.innerHTML = `<div class="bg-white rounded-2xl p-6 max-w-md w-full text-center space-y-3"><div class="text-sm font-bold text-[#78350F]">${escapeHtml(f.name)}</div><p class="text-xs text-slate-500">点击下方按钮可直接下载到本机打开查看。</p><a href="${f.dataUrl}" download="${escapeHtml(f.name)}" class="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#78350F] text-white text-xs font-semibold">下载打开文件</a></div>`;
          }
          document.getElementById("fileViewerModal").classList.remove("hidden");
          return;
        }
        const exBtn = e.target.closest("[data-search-exam]");
        if (exBtn) {
          searchModalEl.classList.add("hidden");
          const parts = String(exBtn.dataset.searchExam || "").split("|");
          switchTab("exam");
          setTimeout(() => {
            const dSel = document.getElementById("examRecordDate");
            const sSel = document.getElementById("examRecordSubject");
            if (dSel && parts[0]) dSel.value = parts[0];
            if (sSel && parts[1]) sSel.value = parts[1];
            try { syncExamFormFields(); } catch (err) {}
            const card = document.getElementById("v77PaperReviewCard");
            if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 40);
          return;
        }
        const btn = e.target.closest("[data-search-jump]");
        if (!btn) return;
        searchModalEl.classList.add("hidden");
        selectDate(btn.dataset.searchJump, true);
      });

      // Exam Anti-Loss Checklist Events
      document.getElementById("examChecklistGrid").addEventListener("change", e => {
        const cb = e.target;
        if (cb && cb.dataset && cb.dataset.examCheck !== undefined) {
          examChecklistState[cb.dataset.examCheck] = cb.checked;
          saveChecklistState();
          renderExamChecklist();
        }
      });
      document.getElementById("btnResetExamChecklist").addEventListener("click", () => {
        examChecklistState = {};
        saveChecklistState();
        renderExamChecklist();
        showToast("已重置防丢分自查卡");
      });

      // AI Prompt Copy: Daily 3-Column Review
      document.getElementById("btnCopyAiReviewPrompt")?.addEventListener("click", () => {
        const rec = SCHEDULE_MAP[appState.selectedDate];
        const subName = appState.activeReviewSubject;
        const subIdMap = { "考研数学": "math", "西大844信号": "signal", "英语": "english", "考研政治": "politics" };
        const t = rec ? rec.tasks.find(x => x.id === subIdMap[subName]) : null;
        const ck = (appState.checkins[appState.selectedDate] && t && appState.checkins[appState.selectedDate][t.id]) || {};
        const prompt = `请你作为我的28考研辅导老师，结合我今天的学习记录帮我生成一份可直接粘贴存档的【每日完工总复盘】，请严格固定分为3栏输出：\n① 学习知识点\n② 题目错误与错因归类\n③ 核心做题方法\n\n【今日信息】\n- 日期：${appState.selectedDate}（${rec ? rec.weekday : ""} · ${rec ? rec.phase : ""}）\n- 科目：${subName}\n- 计划任务：${t ? t.title + "｜" + t.detail : "常规复习"}\n- 实际耗时：${ck.actualHours || (t ? t.duration : "")}\n- 我的备注/卡壳点：${ck.note || "（我将随后附上今天做题照片或错题）"}\n- 今日速记：${(appState.quickNotes || {})[appState.selectedDate] || "（无）"}`;
        copyTextSmart(prompt, "已复制【AI 复盘提示词】，直接粘贴发给 AI 即可！");
      });

      // AI Prompt Copy: Exam Standard Answer Sheet
      document.getElementById("btnCopyAiSheetPrompt").addEventListener("click", () => {
        const d = activeSheetCtx.date;
        const sub = activeSheetCtx.subject;
        const subLabel = sub === "math" ? "考研数学二（150分）" : sub === "signal" ? "西南大学844信号与系统（150分，严守吴大正第5版口径）" : "考研政治（100分）";
        const extraRule = sub === "signal"
          ? "请严格按西大844满分阅卷规范书写：每步写清「系统的零输入/零状态/全响应为…」、统一符号下标、写全0-/0+跳变与单双边ROC、劳斯/朱里稳定性依据，并在每道大题末尾写「故……」。"
          : "请按初试满分答题卡规范给出完整逐题步骤、关键踩分点与易错提醒。";
        const prompt = `请你帮我为【${d} ${subLabel}】生成一份完整的标准答题卡解答，我将把它放到我手写答题卡旁边逐题对照批改。\n要求：${extraRule}\n（我随后附上本场试卷原题或题目列表）`;
        copyTextSmart(prompt, "已复制【AI 标准答题卡提示词】，粘贴发给 AI 即可！");
      });

      document.getElementById("btnCopyDailyReview")?.addEventListener("click", () => {
        const text = `【${appState.selectedDate} ${appState.activeReviewSubject} 完工总复盘】\n① 学习知识点：\n${document.getElementById("revKnowledge").value}\n\n② 题目错误与错因归类：\n${document.getElementById("revErrors").value}\n\n③ 核心做题方法：\n${document.getElementById("revMethods").value}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => showToast("已复制本学科三栏复盘")).catch(() => fallbackCopy(text));
        } else {
          fallbackCopy(text);
        }
      });

      // Timer controls
      document.getElementById("timerDurationPresets").addEventListener("click", e => {
        const btn = e.target.closest(".dur-preset-btn");
        if (!btn) return;
        const mins = Number(btn.dataset.minutes) || 180;
        if (appState.timer.intervalId) clearInterval(appState.timer.intervalId);
        appState.timer.intervalId = null;
        appState.timer.running = false;
        appState.timer.totalSec = mins * 60;
        appState.timer.remainingSec = mins * 60;
        appState.timer.modeLabel = btn.dataset.label || `${mins}分钟计时`;
        updateTimerUI();
        showToast(`已切换为：${appState.timer.modeLabel}（${mins}分钟）`);
      });
      document.getElementById("examSlotPresets").addEventListener("click", e => {
        const btn = e.target.closest(".slot-preset-btn");
        if (!btn) return;
        if (appState.timer.intervalId) clearInterval(appState.timer.intervalId);
        appState.timer.intervalId = null;
        appState.timer.running = false;
        appState.timer.totalSec = 180 * 60;
        appState.timer.remainingSec = 180 * 60;
        appState.timer.modeLabel = "3小时标准考卷";
        appState.timer.presetSlot = btn.dataset.slot;
        updateTimerUI();
      });
      document.getElementById("btnTimerToggle").addEventListener("click", () => {
        const t = appState.timer;
        if (t.running) {
          timerTick();
          const elapsedSec = Math.max(0, (t.startedRemainingSec || 0) - t.remainingSec);
          if (t.creditTaskId && elapsedSec >= 300) v32LogFocus(Math.round(elapsedSec / 60), false);
          t.startedRemainingSec = t.remainingSec;
          if (t.intervalId) clearInterval(t.intervalId);
          t.intervalId = null; t.running = false; t.endAt = null;
          releaseWake();
        } else {
          if (t.remainingSec <= 0) t.remainingSec = t.totalSec;
          if (t.intervalId) clearInterval(t.intervalId);
          if (t.remainingSec >= t.totalSec && !t.v71FromExam) t.v71ExamKey = null;
          t.v71FromExam = false;
          t.running = true;
          t.startedRemainingSec = t.remainingSec;
          t.endAt = Date.now() + t.remainingSec * 1000;
          t.intervalId = setInterval(timerTick, 500);
          acquireWake();
        }
        if (typeof v167SaveMainTimer === "function") v167SaveMainTimer();
        updateTimerUI();
      });
      document.getElementById("btnTimerReset").addEventListener("click", () => {
        if (appState.timer.intervalId) clearInterval(appState.timer.intervalId);
        appState.timer.intervalId = null;
        appState.timer.running = false;
        appState.timer.endAt = null;
        appState.timer.activeAffair = null;
        appState.timer.remainingSec = appState.timer.totalSec;
        if (typeof v167SaveMainTimer === "function") v167SaveMainTimer();
        updateTimerUI();
        showToast(`计时器已重置为 ${Math.round(appState.timer.totalSec / 60)} 分钟`);
      });

      // Exam score form & list
      document.getElementById("examRecordDate").addEventListener("change", syncExamFormFields);
      document.getElementById("examRecordSubject").addEventListener("change", syncExamFormFields);
      document.getElementById("examScoreInput").addEventListener("input", updateExamAccuracyPreview);
      document.getElementById("btnSaveExamScore").addEventListener("click", () => {
        const d = document.getElementById("examRecordDate").value;
        const sub = document.getElementById("examRecordSubject").value;
        const scoreVal = document.getElementById("examScoreInput").value;
        const corrected = document.getElementById("examCorrectedCheck").checked;
        const note = document.getElementById("examNoteInput").value.trim();
        if (!appState.exams[d]) appState.exams[d] = {};
        const prevEx = appState.exams[d][sub] || {};
        const objMinRaw = (document.getElementById("examObjMinInput") || {}).value || "";
        const bigMinRaw = (document.getElementById("examBigMinInput") || {}).value || "";
        appState.exams[d][sub] = Object.assign({}, prevEx, {
          score: scoreVal === "" ? null : Math.max(0, Math.min(getExamMaxScore(sub, d), Number(scoreVal))),
          corrected,
          slot: appState.timer.presetSlot,
          note,
          objMin: objMinRaw === "" ? null : Math.max(0, Math.min(180, Number(objMinRaw))),
          bigMin: bigMinRaw === "" ? null : Math.max(0, Math.min(180, Number(bigMinRaw))),
          objScore: v63NumOrNull("v63ObjScore"),
          bigScore: v63NumOrNull("v63BigScore")
        });
        saveState();
        renderExamList();
        try { v77RenderPaperReview(); } catch (e) {}
        showToast("考卷成绩与订正状态已保存");
      });
      document.getElementById("examFilterBtns").addEventListener("click", e => {
        const btn = e.target.closest(".exam-filter-btn");
        if (!btn) return;
        appState.examFilter = btn.dataset.filter;
        document.querySelectorAll(".exam-filter-btn").forEach(b => {
          b.className = b === btn
            ? "exam-filter-btn px-3 py-1 rounded-lg text-xs font-semibold bg-[#78350F] text-white"
            : "exam-filter-btn px-3 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200";
        });
        renderExamList();
      });
      document.getElementById("btnOpenExamSheet").addEventListener("click", () => {
        const d = document.getElementById("examRecordDate").value;
        const sub = document.getElementById("examRecordSubject").value;
        if (d) openExamSheetModal(d, sub);
      });
      document.getElementById("btnCloseSheetModal").addEventListener("click", () => {
        document.getElementById("examSheetModal").classList.add("hidden");
      });
      document.getElementById("tabSheetGrid").addEventListener("click", () => switchSheetTab("grid"));
      document.getElementById("tabSheetFiles").addEventListener("click", () => switchSheetTab("files"));

      document.getElementById("panelSheetGrid").addEventListener("click", e => {
        const btn = e.target.closest("[data-sheet-toggle]");
        if (!btn) return;
        const k = btn.dataset.sheetToggle;
        const cur = activeSheetCtx.draft[k];
        if (cur === undefined) activeSheetCtx.draft[k] = true;
        else if (cur === true) activeSheetCtx.draft[k] = false;
        else delete activeSheetCtx.draft[k];
        renderSheetGrid();
        try { v51SaveDraftSoon(); } catch (e) {}
      });
      document.getElementById("panelSheetGrid").addEventListener("input", e => {
        const el = e.target;
        if (el.dataset.sheetScore) {
          activeSheetCtx.draft[el.dataset.sheetScore] = el.value === "" ? "" : Number(el.value);
          const bp = getSheetBlueprint(activeSheetCtx.subject);
          const total = computeSheetTotal(activeSheetCtx.subject, activeSheetCtx.draft);
          document.getElementById("sheetAutoScorePill").textContent = `${total} / ${bp.maxScore} (${((total / bp.maxScore) * 100).toFixed(1)}%)`;
        } else if (el.dataset.sheetNote) {
          activeSheetCtx.draft[el.dataset.sheetNote] = el.value;
        }
        try { v51SaveDraftSoon(); } catch (e) {}
      });

      document.getElementById("btnSaveSheetAll").addEventListener("click", () => {
        const d = activeSheetCtx.date;
        const sub = activeSheetCtx.subject;
        const total = computeSheetTotal(sub, activeSheetCtx.draft);
        if (!appState.exams[d]) appState.exams[d] = {};
        const prev = appState.exams[d][sub] || { corrected: false, slot: appState.timer.presetSlot, note: "" };
        appState.exams[d][sub] = {
          ...prev,
          score: total,
          sheet: JSON.parse(JSON.stringify(activeSheetCtx.draft)),
          aiSheet: JSON.parse(JSON.stringify(activeSheetCtx.aiSnap || {})),
          aiAnswerText: document.getElementById("aiSheetTextBox").value
        };
        saveState();
        let nb52 = 0;
        try { nb52 = v52RecordBias(); } catch (e) {}
        document.getElementById("examRecordDate").value = d;
        document.getElementById("examRecordSubject").value = sub;
        syncExamFormFields();
        renderExamList();
        if (appState.activeTab === "subjects") renderSubjectsView();
        showToast(`完整答题卡已保存，总分 ${total} 分已同步！` + (nb52 ? `（已记录 ${nb52} 题人工复核）` : ""));
      });

      document.getElementById("inputMySheetFiles").addEventListener("change", async e => {
        await handleUploadExamFiles(e.target.files, "我的手写答题卡");
        e.target.value = "";
      });
      document.getElementById("inputAiSheetFiles").addEventListener("change", async e => {
        await handleUploadExamFiles(e.target.files, "AI标准答题卡");
        e.target.value = "";
      });
      const dft57 = document.getElementById("v57DraftInput");
      if (dft57) dft57.addEventListener("change", async e => {
        await handleUploadExamFiles(e.target.files, "草稿纸");
        e.target.value = "";
      });
      document.getElementById("sheetFileInput").addEventListener("change", async e => {
        await handleUploadExamFiles(e.target.files, document.getElementById("sheetFileCategory").value);
        e.target.value = "";
      });
      document.getElementById("btnAiApiSave").addEventListener("click", () => {
        aiSetCfg({
          provider: document.getElementById("aiApiProvider").value,
          endpoint: document.getElementById("aiApiEndpoint").value.trim(),
          model: document.getElementById("aiApiModel").value.trim(),
          key: document.getElementById("aiApiKey").value.trim()
        });
        showToast("AI 接口配置已保存（仅本机）");
      });
      document.getElementById("aiApiProvider").addEventListener("change", e => {
        v39ApplyProvider(e.target.value, true);
        document.getElementById("aiTestStatus").textContent = "";
      });
      document.getElementById("btnAiTest").addEventListener("click", () => { v40Test(); });
      document.getElementById("btnAiModels").addEventListener("click", () => { v40Models(); });
      document.getElementById("aiModelChips").addEventListener("click", e => {
        const c = e.target.closest("[data-v44-model]");
        if (!c) return;
        document.getElementById("aiApiModel").value = c.dataset.v44Model;
        v44RenderChips();
        document.getElementById("aiTestStatus").textContent = "已选 " + c.dataset.v44Model + "，记得点「保存配置」再「测试连接」";
      });
      document.getElementById("aiApiModel").addEventListener("input", () => { v44RenderChips(); });
      document.getElementById("btnCfgExport").addEventListener("click", async () => {
        const tok48 = v48PackCfg({
          provider: document.getElementById("aiApiProvider").value,
          endpoint: document.getElementById("aiApiEndpoint").value.trim(),
          model: document.getElementById("aiApiModel").value.trim(),
          key: document.getElementById("aiApiKey").value.trim()
        });
        const st48 = document.getElementById("cfgIOStatus");
        const box48 = document.getElementById("cfgImportBox");
        const ta48 = document.getElementById("cfgPasteBox");
        box48.classList.remove("hidden");
        ta48.value = tok48;
        ta48.select();
        try { await navigator.clipboard.writeText(tok48); st48.textContent = "已复制口令（含 Key，别外传）"; }
        catch (e) { st48.textContent = "已生成口令，请长按下面文本框全选复制"; }
      });
      document.getElementById("btnCfgImport").addEventListener("click", async () => {
        const box48 = document.getElementById("cfgImportBox");
        const ta48 = document.getElementById("cfgPasteBox");
        const st48 = document.getElementById("cfgIOStatus");
        box48.classList.remove("hidden");
        st48.textContent = "把口令粘贴到下方文本框，再点「应用口令」";
        try {
          const txt = await navigator.clipboard.readText();
          if (txt && txt.indexOf("K28CFG:") === 0) { ta48.value = txt; st48.textContent = "已从剪贴板读取，点「应用口令」"; }
        } catch (e) {}
      });
      document.getElementById("btnCfgApply").addEventListener("click", () => {
        const st48 = document.getElementById("cfgIOStatus");
        const cfg48 = v48UnpackCfg(document.getElementById("cfgPasteBox").value);
        if (!cfg48) { st48.textContent = "口令无效：请完整复制 K28CFG: 开头的整串"; return; }
        const prov48 = cfg48.provider || "ark";
        document.getElementById("aiApiProvider").value = prov48;
        document.getElementById("aiApiEndpoint").value = cfg48.endpoint || "";
        document.getElementById("aiApiModel").value = cfg48.model || "";
        document.getElementById("aiApiKey").value = cfg48.key || "";
        v39ApplyProvider(prov48, false);
        v44RenderChips();
        aiSetCfg({ provider: prov48, endpoint: cfg48.endpoint || "", model: cfg48.model || "", key: cfg48.key || "" });
        st48.textContent = "配置已导入并保存（" + (cfg48.model || "未填模型") + "），建议点「测试连接」";
      });
      document.addEventListener("click", e => {
        const b42 = e.target.closest("[data-v42-open]");
        if (!b42) return;
        openExamSheetModal(b42.dataset.v42Open, b42.dataset.v42Sub, b42.dataset.v42Tab || "grid", b42.dataset.v42Cat || "");
      });
      document.getElementById("panelSheetFiles").addEventListener("click", async e => {
        const f42 = e.target.closest("[data-v42-filter]");
        if (!f42) return;
        v42FilesFilter = f42.dataset.v42Filter || "";
        await renderSheetFilesGallery();
      });
      let v43Pending = null;
      const v43Input = document.getElementById("v43QuickSheetInput");
      document.addEventListener("click", e => {
        const up = e.target.closest("[data-v43-up]");
        if (!up || !v43Input) return;
        const parts = String(up.dataset.v43Up || "").split("__");
        if (parts.length < 2) return;
        v43Pending = { date: parts[0], sub: parts[1] };
        v43Input.click();
      });
      v43Input.addEventListener("change", async e => {
        const files = e.target.files;
        const pend = v43Pending;
        e.target.value = "";
        if (!files || !files.length || !pend) return;
        const safeSub = pend.sub;
        activeSheetCtx.date = pend.date;
        activeSheetCtx.subject = safeSub;
        activeSheetCtx.draft = JSON.parse(JSON.stringify((appState.exams[pend.date] && appState.exams[pend.date][safeSub] && appState.exams[pend.date][safeSub].sheet) || {}));
        await handleUploadExamFiles(files, "我的手写答题卡");
        v43Pending = null;
        await v42RefreshAssetIndex();
        await openExamSheetModal(pend.date, safeSub, "files");
        showToast("答题卡已上传：点弹窗顶部「一键AI批改」即可批改出报告");
      });
      setTimeout(() => { v42RefreshAssetIndex(); }, 1200);
      document.getElementById("inputQPaperFiles").addEventListener("change", async e => {
        await handleUploadExamFiles(e.target.files, "试卷原题");
        e.target.value = "";
        await v38UpdateAssetCounts();
      });
      document.getElementById("inputStdAnsFiles").addEventListener("change", async e => {
        await handleUploadExamFiles(e.target.files, "标准答案");
        e.target.value = "";
        await v38UpdateAssetCounts();
      });
      document.getElementById("btnAiGrade").addEventListener("click", () => { v37AiGrade(); });
      document.getElementById("btnAiApply").addEventListener("click", () => { v37ApplyReport(); });
      document.getElementById("btnV49Grid").addEventListener("click", () => { v49ApplyScores(false); });
      document.getElementById("btnV49Wrong").addEventListener("click", () => { v49MistakesFromReport(); });
      document.getElementById("btnV51Copy").addEventListener("click", async () => {
        const txt51 = v37LastReport || "";
        if (!txt51) { showToast("还没有批改报告"); return; }
        try {
          await navigator.clipboard.writeText(txt51);
          showToast("批改报告已复制");
        } catch (e) {
          const ta51 = document.createElement("textarea");
          ta51.value = txt51; ta51.style.position = "fixed"; ta51.style.opacity = "0";
          document.body.appendChild(ta51); ta51.select();
          let ok51 = false;
          try { ok51 = document.execCommand("copy"); } catch (e2) {}
          document.body.removeChild(ta51);
          showToast(ok51 ? "批改报告已复制" : "复制失败，可长按报告文字手动选择");
        }
      });
      document.getElementById("btnV51Txt").addEventListener("click", () => {
        const txt51 = v37LastReport || "";
        if (!txt51) { showToast("还没有批改报告"); return; }
        const blob51 = new Blob([txt51], { type: "text/plain;charset=utf-8" });
        const a51 = document.createElement("a");
        a51.href = URL.createObjectURL(blob51);
        a51.download = "AI批改_" + activeSheetCtx.date + "_" + (V49_SUB_NAME[activeSheetCtx.subject] || "试卷") + ".txt";
        document.body.appendChild(a51); a51.click(); document.body.removeChild(a51);
        setTimeout(() => URL.revokeObjectURL(a51.href), 2000);
        showToast("批改报告已导出");
      });
      document.getElementById("btnV51Clear").addEventListener("click", () => { v51ClearGrade(); });
      const em53 = document.getElementById("exportModal");
      if (em53) em53.addEventListener("click", async ev => {
        const t53 = ev.target;
        if (t53 && t53.id === "btnV53RefreshStore") { try { await v53StoreStats(); } catch (e) {} return; }
        if (t53 && t53.id === "btnV53SnapNow") { v53TakeSnap(false); v53RenderSnaps(); showToast("已保存本地快照（保留最近 3 份）"); return; }
        if (t53 && t53.id === "btnV53CheckUpdate") { v53CheckUpdate(); return; }
        const cb53 = t53 && t53.closest ? t53.closest("[data-v53-cat]") : null;
        if (cb53) { await v53ClearCategory(cb53.dataset.v53Cat); return; }
        const sb53 = t53 && t53.closest ? t53.closest("[data-v53-snap]") : null;
        if (sb53) { v53RestoreSnap(sb53.dataset.v53Snap); return; }
        if (t53 && t53.id === "btnV54Connect") { await v54Connect(); return; }
        if (t53 && t53.id === "btnV54Backup") { await v54RunBackup(true); v54RenderState(); return; }
        if (t53 && t53.id === "btnV54Restore") { await v54Restore(); return; }
        if (t53 && t53.id === "btnV55Connect") { await v55BeginAuth(); return; }
        if (t53 && t53.id === "btnV55Backup") { await v55Backup(true); v55RenderState(); return; }
        if (t53 && t53.id === "btnV55Restore") { await v55Restore(); return; }
        if (t53 && t53.id === "btnV55Clear") {
          if (!confirm("清除 OneDrive 授权？（本机附件与云端文件都不会删除）")) return;
          const od = v55Cfg();
          delete od.clientId; delete od.refresh; delete od.access; delete od.accessExp; delete od.map; delete od.lastBackupDate;
          v55SaveCfg(od);
          const i55 = document.getElementById("v55ClientId"); if (i55) i55.value = "";
          v55SetStatus("已清除 OneDrive 授权");
          v55RenderState();
          return;
        }
        if (t53 && t53.id === "btnV54Clear") {
          if (!confirm("清除 Google Drive 授权与云端关联？（本机附件与云端文件都不会删除）")) return;
          v54Token = null; v54TokenExp = 0;
          const c54 = v54Cfg();
          delete c54.clientId; delete c54.folderId; delete c54.manifestId; delete c54.lastBackupDate;
          v54SaveCfg(c54);
          const inp54 = document.getElementById("v54ClientId"); if (inp54) inp54.value = "";
          v54SetStatus("已清除授权，如需备份请重新填写 Client ID 并连接");
          v54RenderState();
          return;
        }
      });
      const bd53 = document.getElementById("btnV53Draft");
      if (bd53) bd53.addEventListener("click", () => { v53ReviewDraft(); });
      document.addEventListener("click", e => {
        const b = e.target && e.target.closest ? e.target.closest("#v100WeeklyCard [data-v52-act]") : null;
        if (!b) return;
        const act = b.dataset.v52Act;
        const pre = document.getElementById("v52ReportBox");
        if (act === "weekly" && pre) { pre.textContent = v52BuildWeekly(appState.selectedDate).text; pre.classList.remove("hidden"); }
        else if (act === "weekly-copy") { if (!pre || !pre.textContent) { showToast("先点「生成本周战报」再复制"); return; } v52Copy(pre.textContent); }
      });
      const p52 = document.getElementById("v52TodayPanel");
      if (p52) p52.addEventListener("input", e => {
        if (e.target && e.target.id === "v53SearchInput") { try { v53RenderSearch(e.target.value); } catch (err) {} }
      });
      if (p52) p52.addEventListener("click", e => {
        const d55 = e.target.closest("[data-v55-act]");
        if (d55) {
          if (d55.dataset.v55Act === "connect") v55BeginAuth();
          else if (d55.dataset.v55Act === "backup") v55Backup(true);
          return;
        }
        const d54 = e.target.closest("[data-v54-act]");
        if (d54) {
          if (v54Busy) { showToast("备份进行中，请稍候"); return; }
          v54Connect();
          return;
        }
        const go53 = e.target.closest("[data-v53-go]");
        if (go53) {
          const tab = go53.dataset.v53Go;
          const tabBtn = document.querySelector('[data-tab="' + tab + '"]');
          if (tabBtn) tabBtn.click();
          return;
        }
        const b = e.target.closest("[data-v52-act]");
        if (!b) return;
        const act = b.dataset.v52Act;
        if (act === "review") {
          const tabBtn = document.querySelector('[data-tab="review"]');
          if (tabBtn) tabBtn.click();
        } else if (act === "weekly") {
          const pre = document.getElementById("v52ReportBox");
          if (!pre) return;
          pre.textContent = v52BuildWeekly(appState.selectedDate).text;
          pre.classList.remove("hidden");
        } else if (act === "weekly-copy") {
          const pre = document.getElementById("v52ReportBox");
          if (!pre || !pre.textContent) { showToast("先点「生成」再复制"); return; }
          v52Copy(pre.textContent);
        }
      });
      document.getElementById("inputDailyExamSummary")?.addEventListener("change", async e => {
        const files = Array.from(e.target.files || []);
        e.target.value = "";
        if (!files.length) return;
        const key49 = "review__" + appState.selectedDate + "__" + appState.activeReviewSubject + "__exam";
        showToast(`正在归档 ${files.length} 个试卷总结...`);
        for (const file of files) {
          try {
            const isImg = file.type && file.type.startsWith("image/");
            const dataUrl = isImg ? await compressImageToDataUrl(file) : await readFileAsDataUrl(file);
            await putExamFile({
              id: "rs_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              examKey: key49,
              name: file.name,
              mime: isImg ? "image/jpeg" : (file.type || "application/octet-stream"),
              category: "试卷总结",
              createdAt: new Date().toISOString(),
              dataUrl
            });
          } catch (err) { showToast(`附件 ${file.name} 保存失败`); }
        }
        await v49RenderExamSummary();
        showToast("试卷总结已归档到当日复盘");
      });
      document.getElementById("revExamSummaryFiles")?.addEventListener("click", async e => {
        const delBtn = e.target.closest("[data-rev-del-id]");
        if (delBtn) {
          await deleteExamFile(delBtn.dataset.revDelId);
          await v49RenderExamSummary();
          showToast("已删除该试卷总结");
          return;
        }
        const viewBtn = e.target.closest("[data-rev-view-id]");
        if (!viewBtn) return;
        const files = await getExamFiles(viewBtn.dataset.revViewKey);
        const f = files.find(x => x.id === viewBtn.dataset.revViewId);
        if (!f) return;
        document.getElementById("viewerFileTitle").textContent = `试卷总结 · ${f.name}`;
        const body = document.getElementById("viewerBody");
        if ((f.mime || "").startsWith("image/")) {
          body.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name)}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
        } else if (f.mime === "application/pdf") {
          body.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
        } else {
          body.innerHTML = `<div class="bg-white rounded-2xl p-6 max-w-md w-full text-center space-y-3"><div class="text-sm font-bold text-[#78350F]">${escapeHtml(f.name)}</div><a href="${f.dataUrl}" download="${escapeHtml(f.name)}" class="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#78350F] text-white text-xs font-semibold">下载打开附件</a></div>`;
        }
        document.getElementById("fileViewerModal").classList.remove("hidden");
      });
      document.getElementById("aiSheetTextBox").addEventListener("input", e => {
        const d = activeSheetCtx.date;
        const sub = activeSheetCtx.subject;
        if (!d) return;
        if (!appState.exams[d]) appState.exams[d] = {};
        if (!appState.exams[d][sub]) appState.exams[d][sub] = { score: null, corrected: false, slot: appState.timer.presetSlot, note: "" };
        appState.exams[d][sub].aiAnswerText = e.target.value;
        saveState();
      });

      document.getElementById("panelSheetFiles").addEventListener("click", async e => {
        const delBtn = e.target.closest("[data-del-file]");
        if (delBtn) {
          await deleteExamFile(delBtn.dataset.delFile);
          await renderSheetFilesGallery();
          showToast("已删除该文件");
          return;
        }
        const viewBtn = e.target.closest("[data-viewer-id]");
        if (viewBtn) {
          const examKey = `${activeSheetCtx.date}__${activeSheetCtx.subject}`;
          const files = await getExamFiles(examKey);
          const f = files.find(x => x.id === viewBtn.dataset.viewerId);
          if (!f) return;
          document.getElementById("viewerFileTitle").textContent = `${f.category} · ${f.name}`;
          const body = document.getElementById("viewerBody");
          if (f.mime === "application/pdf") {
            body.innerHTML = `<iframe src="${f.dataUrl}" class="w-full h-full min-h-[80vh] rounded-xl bg-white" title="PDF预览"></iframe>`;
          } else {
            body.innerHTML = `<img src="${f.dataUrl}" alt="${escapeHtml(f.name)}" class="max-w-full max-h-[85vh] rounded-xl shadow-2xl object-contain" />`;
          }
          document.getElementById("fileViewerModal").classList.remove("hidden");
        }
      });

      document.getElementById("btnCloseFileViewer").addEventListener("click", () => {
        document.getElementById("fileViewerModal").classList.add("hidden");
        document.getElementById("viewerBody").innerHTML = "";
      });

      document.getElementById("examListContainer").addEventListener("click", e => {
        const sheetBtn = e.target.closest("[data-action='open-sheet']");
        if (sheetBtn) {
          openExamSheetModal(sheetBtn.dataset.date, sheetBtn.dataset.subject);
          return;
        }
        const btn = e.target.closest("[data-action='pick-exam']");
        if (!btn) return;
        document.getElementById("examRecordDate").value = btn.dataset.date;
        if (["math", "signal", "politics"].includes(btn.dataset.subject)) {
          document.getElementById("examRecordSubject").value = btn.dataset.subject;
        }
        syncExamFormFields();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      // Mistake bank & Random Quiz
      document.getElementById("btnAddMistake").addEventListener("click", () => {
        const title = document.getElementById("mTitle").value.trim();
        if (!title) {
          showToast("请先输入题源或题号标题");
          return;
        }
        appState.mistakes.unshift({
          id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
          date: document.getElementById("mDate").value || appState.selectedDate,
          subject: document.getElementById("mSubject").value,
          tag: document.getElementById("mTag").value,
          title,
          knowledge: document.getElementById("mKnowledge").value.trim(),
          note: document.getElementById("mNote").value.trim()
        });
        srEnsure(appState.mistakes[0]);
        saveState();
        document.getElementById("mTitle").value = "";
        document.getElementById("mKnowledge").value = "";
        document.getElementById("mNote").value = "";
        renderMistakeBank();
        showToast("已加入错题/星标库");
      });

      // v56 批量导入
      const v56Toggle = document.getElementById("btnV56Toggle");
      if (v56Toggle) v56Toggle.addEventListener("click", () => {
        const body = document.getElementById("v56Body");
        const open = body.classList.contains("hidden");
        body.classList.toggle("hidden", !open);
        v56Toggle.textContent = open ? "收起 ▴" : "展开 ▾";
        const dEl = document.getElementById("v56Date");
        if (open && dEl && !dEl.value) dEl.value = appState.selectedDate;
        if (open) { v56RenderPreview(); v56RenderFiles(); }
      });
      const v56Pick = document.getElementById("btnV56Pick");
      if (v56Pick) v56Pick.addEventListener("click", () => {
        const inp = document.getElementById("v56FileInput");
        if (inp) { inp.value = ""; inp.click(); }
      });
      const v56Input = document.getElementById("v56FileInput");
      if (v56Input) v56Input.addEventListener("change", e => v56PickFiles(e.target.files));
      const v56FileBox = document.getElementById("v56FileList");
      if (v56FileBox) v56FileBox.addEventListener("click", e => {
        const del = e.target.closest("[data-v56-fdel]");
        if (!del) return;
        v56Files.splice(Number(del.dataset.v56Fdel), 1);
        v56RenderFiles();
      });
      const v56LocalBtn = document.getElementById("btnV56Local");
      if (v56LocalBtn) v56LocalBtn.addEventListener("click", v56RunLocal);
      const v56AiBtn = document.getElementById("btnV56Ai");
      if (v56AiBtn) v56AiBtn.addEventListener("click", v56AiParse);
      const v56CommitBtn = document.getElementById("btnV56Commit");
      if (v56CommitBtn) v56CommitBtn.addEventListener("click", () => { v56Commit().catch(err => showToast("入库失败：" + (err.message || err))); });
      const v56Prev = document.getElementById("v56Preview");
      if (v56Prev) {
        v56Prev.addEventListener("change", e => {
          const chk = e.target.closest("[data-v56-chk]");
          if (chk) { const i = Number(chk.dataset.v56Chk); if (v56Items[i]) v56Items[i]._on = chk.checked; v56RenderPreview(); return; }
          const fld = e.target.closest("[data-v56-field]");
          if (fld) { const i = Number(fld.dataset.v56I); if (v56Items[i]) v56Items[i][fld.dataset.v56Field] = fld.value; }
        });
        v56Prev.addEventListener("input", e => {
          const fld = e.target.closest("[data-v56-field]");
          if (!fld || fld.tagName === "SELECT") return;
          const i = Number(fld.dataset.v56I);
          if (v56Items[i]) v56Items[i][fld.dataset.v56Field] = fld.value;
        });
        v56Prev.addEventListener("click", e => {
          const all = e.target.closest("[data-v56-all]");
          if (all) {
            const anyOff = v56Items.some(x => x._on === false);
            v56Items.forEach(x => { x._on = anyOff; });
            v56RenderPreview();
            return;
          }
          const del = e.target.closest("[data-v56-del]");
          if (del) { v56Items.splice(Number(del.dataset.v56Del), 1); v56RenderPreview(); }
        });
      }
      document.getElementById("filterMistakeSubject").addEventListener("change", renderMistakeBank);
      document.getElementById("filterMistakeKnowledge").addEventListener("change", renderMistakeBank);
      document.getElementById("filterMistakeTag").addEventListener("change", renderMistakeBank);
      document.getElementById("mistakeListContainer").addEventListener("change", e => {
        const up = e.target.closest("[data-v57-mup]");
        if (!up) return;
        v57AttachMistake(up.dataset.v57Mup, up.files).catch(err => showToast("补传失败：" + (err.message || err)));
        up.value = "";
      });
      document.getElementById("mistakeListContainer").addEventListener("click", e => {
        const paperBtn = e.target.closest("[data-action='goto-paper']");
        if (paperBtn) {
          switchTab("exam");
          setTimeout(() => {
            const dSel = document.getElementById("examRecordDate");
            const sSel = document.getElementById("examRecordSubject");
            if (dSel && paperBtn.dataset.date) dSel.value = paperBtn.dataset.date;
            if (sSel && paperBtn.dataset.sub) sSel.value = paperBtn.dataset.sub;
            try { syncExamFormFields(); } catch (err) {}
            const card = document.getElementById("v77PaperReviewCard");
            if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 40);
          return;
        }
        const fBtn = e.target.closest("[data-action='view-mistake-file']");
        if (fBtn) {
          v56OpenFile(fBtn.dataset.mid, fBtn.dataset.fid);
          return;
        }
        const cycleBtn = e.target.closest("[data-action='cycle-tag']");
        if (cycleBtn) {
          const item = appState.mistakes.find(m => m.id === cycleBtn.dataset.id);
          if (item) {
            const nextIdx = (TAG_CYCLE.indexOf(item.tag) + 1) % TAG_CYCLE.length;
            item.tag = TAG_CYCLE[nextIdx];
            srEnsure(item);
            saveState();
            renderMistakeBank();
            showToast(`已切换为 ${TAG_LABELS[item.tag]}`);
          }
          return;
        }
        const delBtn = e.target.closest("[data-action='delete-mistake']");
        if (delBtn) {
          appState.mistakes = appState.mistakes.filter(m => m.id !== delBtn.dataset.id);
          saveState();
          renderMistakeBank();
          try { v77RenderPaperReview(); } catch (err) {}
          showToast("已删除该条记录");
        }
      });

      document.getElementById("btnRunRandomQuiz").addEventListener("click", runRandomQuiz);
      document.getElementById("quizResultsContainer").addEventListener("click", e => {
        const revBtn = e.target.closest("[data-action='reveal-hint']");
        if (revBtn) {
          const card = revBtn.closest("div.p-3");
          const hint = card ? card.querySelector(".quiz-hint-box") : null;
          if (hint) hint.classList.toggle("hidden");
          return;
        }
        const advBtn = e.target.closest("[data-action='sr-advance']");
        if (advBtn) {
          const item = appState.mistakes.find(m => m.id === advBtn.dataset.id);
          if (item) {
            srReview(item, true, appState.selectedDate);
            saveState();
            renderSrToday();
            renderMistakeBank();
            advBtn.textContent = item.tag === "√" ? "已毕业 √" : "已排入下一间隔";
            advBtn.disabled = true;
            showToast(item.tag === "√" ? "走完15天曲线，毕业为 √ 已熟！" : "已记住，排入下一复习间隔");
          }
          return;
        }
        const mastBtn = e.target.closest("[data-action='mark-mastered']");
        if (mastBtn) {
          const item = appState.mistakes.find(m => m.id === mastBtn.dataset.id);
          if (item) {
            item.tag = "√";
            srEnsure(item);
            saveState();
            renderMistakeBank();
            mastBtn.textContent = "已标记 √ 已熟";
            mastBtn.disabled = true;
            mastBtn.className = "px-2.5 py-1 rounded-lg bg-slate-200 text-slate-600 text-[11px] font-semibold";
            showToast("做减法成功！已移入【√ 已熟】");
          }
        }
      });

      document.getElementById("reviewSearchInput").addEventListener("input", renderReviewArchive);

      // Global jump-date delegation (calendars, milestones, review archive)
      document.body.addEventListener("click", e => {
        const btn = e.target.closest("[data-action='jump-date']");
        if (!btn) return;
        selectDate(btn.dataset.date, true);
      });

      // Cloud Sync Modal Events
      bindCloudSyncAndBackupEvents();
    }

    function fallbackCopy(text) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); showToast("已复制本学科三栏复盘"); } catch (e) {}
      document.body.removeChild(ta);
    }

    // ==================== PWA MANIFEST REGISTRATION ====================
    function attachInlineManifest() {
      try {
        const manifest = {
          name: "28考研全周期每日打卡与进度管理",
          short_name: "28考研打卡",
          start_url: ".",
          display: "standalone",
          background_color: "#F6F8FB",
          theme_color: "#78350F"
        };
        const blob = new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" });
        const link = document.createElement("link");
        link.rel = "manifest";
        link.href = URL.createObjectURL(blob);
        document.head.appendChild(link);
      } catch (e) {}
    }


