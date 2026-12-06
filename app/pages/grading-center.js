/* 溯知 · 阅卷研习中心（溯其所失，知其所以）
 * 复用全屏倒计时背景渐变与动态粒子引擎，统一接入阶段 0-9 已验收评分、档案与同步内核。
 */
import { showToast } from "../core/modal.js";
import { mountFsBgParticles } from "../core/effects.js";
import { lsGet, lsSet } from "../core/storage.js";
import { downloadText, esc, uid } from "../core/utils.js";
import { archiveService, buildRuntimeCatalog, gradingService, llmAdapter, scoreService, settingsService, syncService } from "../core/services.js";
import { parseRubric } from "../domain/grading/rubric.js";
import { createManualOverride, GRADING_MODE, VERDICT } from "../domain/grading/types.js";
import { DELETE_SCOPE } from "../domain/archive/manifest.js";
import { loadBuiltinPracticeIndex } from "../core/data-loader.js";
import { buildReportJson, buildReportMarkdown, buildReportTxt, buildZipBlob, openReportPrintPdf, sha256Bytes, STATUS_ZH, VERDICT_ZH, writeExternalDirAndVerify } from "../ui/suzhi-export.js";

const DRAFT_KEY = "kaoyan28_suzhi_draft_v1";
const MISTAKES_KEY = "kaoyan28_mistakes_v1";

const SUBJECT_PRESETS = {
  math: { label: "数学二", standard: "方法、公式、计算过程、定义域、步骤分、错误延续及最终答案" },
  sig: { label: "844 信号与系统", standard: "依据吴大正《信号与线性系统分析》第5版，覆盖 ROC、变换、系统性质、波形、频谱、单位与推导" },
  eng: { label: "英语二", standard: "阅读客观题、翻译准确性、作文内容、结构、语法与表达" },
  pol: { label: "政治", standard: "理论准确性、采分点、材料结合与答题逻辑" },
  gen: { label: "通用科目", standard: "依据固定评分细则逐项核分" }
};

const DEMO_INTEGRAL_RUBRIC = parseRubric({
  rubricId: "rub_demo_integral_xex",
  paperId: "demo__integral_xex",
  version: "r1",
  totalScore: 10,
  source: "manual",
  status: "validated",
  sections: [{
    sectionId: "sec_1",
    title: "演示样题：∫xeˣdx（隔离演示，不计入正式统计）",
    items: [{
      itemId: "q_int",
      no: "1",
      type: "step",
      max: 10,
      steps: [
        { stepId: "method", label: "方法选择（IBP）", type: "objective", expected: "IBP", max: 2 },
        { stepId: "formula", label: "分部积分公式（u*v - I）", type: "math", expected: "u*v - I", max: 2 },
        { stepId: "calc", label: "计算过程（x*e^x - e^x）", type: "math", expected: "x*e^x - e^x", max: 3 },
        { stepId: "simplify", label: "化简（(x-1)e^x）", type: "math", expected: "(x - 1)e^x", max: 1 },
        { stepId: "final", label: "最终答案（含+C）", type: "math", expected: "(x - 1)e^x + C", requireConstant: true, max: 2 }
      ]
    }]
  }]
});

function buildPaperRubric(paper, fallbackMax = 100) {
  if (!paper) return null;
  if (paper.paperId === "demo__integral_xex") return DEMO_INTEGRAL_RUBRIC;
  const max = Number(paper.totalScore) > 0 ? Number(paper.totalScore) : fallbackMax;
  return parseRubric({
    rubricId: `rub_${paper.paperId}`,
    paperId: paper.paperId,
    version: "r1",
    totalScore: max,
    source: "manual",
    status: "validated",
    sections: [{
      sectionId: "sec_overall",
      title: paper.displayTitle || paper.paperId,
      items: [{
        itemId: "q_overall",
        no: "1",
        type: "step",
        max,
        steps: [{ stepId: "overall", label: "核心步骤与最终得分", type: "subjective", expected: "", max }]
      }]
    }]
  });
}

async function readImageFileMeta(file, pageNo) {
  const dataUrl = await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ""));
    fr.onerror = () => reject(fr.error || new Error("read_failed"));
    fr.readAsDataURL(file);
  });
  let width = 0, height = 0;
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });
    width = img.naturalWidth || 0;
    height = img.naturalHeight || 0;
  } catch { /* fallback */ }
  return { id: uid("img"), name: file.name, type: file.type || "image/jpeg", size: file.size, width, height, pageNo, rotation: 0, cropped: false, dataUrl };
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openGradingCenterModal({ initialTab = "single", presetPaperId = "", practiceItems = [] } = {}) {
  let catalog = buildRuntimeCatalog(practiceItems);
  const resolveDisplayTitle = pid => {
    if (pid === "demo__integral_xex") return "演示样题 · 分部积分 ∫xeˣdx";
    if (String(pid).startsWith("single__")) {
      const code = String(pid).slice(8);
      return `${SUBJECT_PRESETS[code]?.label || "通用"} · 随题批阅`;
    }
    return catalog.find(p => p.paperId === pid)?.displayTitle || "自定义试卷";
  };
  if (!practiceItems.length) {
    loadBuiltinPracticeIndex().then(items => {
      if (Array.isArray(items) && items.length) {
        catalog = buildRuntimeCatalog(items);
        if (activeTab === "exam") renderGradingTab();
      }
    }).catch(() => {});
  }
  const tabMap = { grade: "single", single: "single", exam: "exam", ocr: "ocr", history: "history", ai: "ai" };
  let activeTab = tabMap[initialTab] || "single";
  let isPaper = false;
  let particlesOff = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;

  // State
  const draft = lsGet(DRAFT_KEY, {});
  let sub = draft.sub || "math";
  let mode = GRADING_MODE.STANDARD;
  let detailLevel = "standard";
  let isDemoMode = false;
  let selectedPaperId = presetPaperId || (catalog[0]?.paperId || "");
  let questionText = draft.questionText || "";
  let referenceText = draft.referenceText || "";
  let customMaxScore = Number(draft.customMaxScore) || 10;
  let activeSession = null;
  let lastRunResult = null;
  let scoreStale = false;
  let uploadedFiles = [];
  let imageWarnings = [];
  let ocrOriginal = {};
  let ocrRevisions = [];
  let manualOverridesLog = [];
  let selectedReportSessionId = "";
  let stepInputs = {
    method: "IBP",
    formula: "u*v - I",
    calc: "x*e^x - e^x",
    simplify: "(x - 1)e^x",
    final: "(x + 1)e^x + C",
    overall: ""
  };

  let ov = document.getElementById("suzhiOverlay");
  if (ov) ov.remove();
  ov = document.createElement("div");
  ov.id = "suzhiOverlay";
  ov.className = "suzhi-overlay";
  if (particlesOff) ov.dataset.particlesOff = "1";
  ov.innerHTML = `
    <div class="suzhi-shell">
      <header class="suzhi-header">
        <div>
          <div class="suzhi-brand-title">溯知 · 阅卷研习中心</div>
          <div class="suzhi-brand-sub">溯其所失，知其所以</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <button type="button" class="btn sm" id="btnSzPaper">📄 浅色纸张</button>
          <button type="button" class="btn sm" id="btnSzParticles">${particlesOff ? "✨ 开启粒子" : "✨ 关闭粒子"}</button>
          <button type="button" class="btn sm" id="btnSzClose">退出溯知</button>
        </div>
      </header>
      <nav class="pill-tabs" id="szTabs">
        <button type="button" class="pill-tab" data-sztab="single">随题批阅</button>
        <button type="button" class="pill-tab" data-sztab="exam">整卷研评</button>
        <button type="button" class="pill-tab" data-sztab="ocr">识别校对</button>
        <button type="button" class="pill-tab" data-sztab="history">阅卷档案 · 辨误研思</button>
        <button type="button" class="pill-tab" data-sztab="ai">接口配置</button>
      </nav>
      <main class="suzhi-main" id="szBody"></main>
    </div>
  `;
  document.body.appendChild(ov);
  mountFsBgParticles(ov);

  const body = ov.querySelector("#szBody");
  const tabs = ov.querySelectorAll("[data-sztab]");

  const prevActiveModeBtn = document.querySelector('.mode-switch .mode-btn.is-active:not(#btnTopSuzhi)') || document.querySelector('.mode-switch .mode-btn[data-mode="checkin"]');
  document.querySelectorAll(".mode-switch .mode-btn").forEach(b => b.classList.toggle("is-active", b.id === "btnTopSuzhi"));

  const closeOverlay = () => {
    ov.classList.add("hidden");
    ov.remove();
    document.removeEventListener("keydown", onEsc);
    document.querySelectorAll(".mode-switch .mode-btn").forEach(b => b.classList.toggle("is-active", b === prevActiveModeBtn));
  };
  const onEsc = e => { if (e.key === "Escape") closeOverlay(); };
  document.addEventListener("keydown", onEsc);

  ov.querySelector("#btnSzClose").addEventListener("click", closeOverlay);
  ov.querySelector("#btnSzPaper").addEventListener("click", e => {
    isPaper = !isPaper;
    ov.classList.toggle("is-paper", isPaper);
    e.currentTarget.textContent = isPaper ? "🌌 深邃星海" : "📄 浅色纸张";
  });
  ov.querySelector("#btnSzParticles").addEventListener("click", e => {
    particlesOff = !particlesOff;
    ov.dataset.particlesOff = particlesOff ? "1" : "0";
    const cv = ov.querySelector(".fs-particles-canvas");
    if (cv) cv.style.display = particlesOff ? "none" : "";
    e.currentTarget.textContent = particlesOff ? "✨ 开启粒子" : "✨ 关闭粒子";
  });

  const getCurrentRubric = () => {
    if (activeTab === "exam") {
      const p = catalog.find(x => x.paperId === selectedPaperId);
      return buildPaperRubric(p, 100);
    }
    if (isDemoMode) return DEMO_INTEGRAL_RUBRIC;
    return buildPaperRubric({ paperId: `single__${sub}`, displayTitle: `${SUBJECT_PRESETS[sub]?.label || "通用"} · 随题批阅`, totalScore: customMaxScore }, customMaxScore);
  };

  function syncStepInputs() {
    body.querySelectorAll("[data-step-input]").forEach(el => {
      stepInputs[el.dataset.stepInput] = el.value;
    });
  }

  function saveDraft() {
    lsSet(DRAFT_KEY, { sub, questionText, referenceText, customMaxScore });
  }

  const setTab = t => {
    activeTab = t;
    tabs.forEach(b => b.classList.toggle("is-active", b.dataset.sztab === t));
    if (t === "single" || t === "exam") renderGradingTab();
    else if (t === "ocr") renderOcrTab();
    else if (t === "history") renderHistoryTab();
    else renderAiTab();
  };
  tabs.forEach(b => b.addEventListener("click", () => setTab(b.dataset.sztab)));

  async function renderGradingTab() {
    const aiCfg = settingsService.getAI();
    const hasAi = Boolean(aiCfg.apiUrl && aiCfg.apiKey);
    const isExam = activeTab === "exam";
    const rubric = getCurrentRubric();
    const item = rubric?.sections?.[0]?.items?.[0];
    const steps = item?.steps || [];
    const resolvedSteps = lastRunResult?.scored?.resolved?.items?.[0]?.steps || [];
    const unresolved = lastRunResult?.scored?.unresolved || [];
    const total = lastRunResult?.scored?.resolved?.total;
    const range = lastRunResult?.scored?.resolved?.scoreRange;
    const maxTotal = rubric?.totalScore || customMaxScore;

    body.innerHTML = `
      <section class="suzhi-panel" style="display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;flex:1">
            ${isExam ? `
              <select id="szExamSel" class="select" style="flex:1;min-width:240px">
                ${catalog.map(p => `<option value="${esc(p.paperId)}" ${selectedPaperId === p.paperId ? "selected" : ""}>${esc(p.displayTitle)}（满分 ${p.totalScore ?? 100}）</option>`).join("")}
              </select>
            ` : `
              <select id="szSubSel" class="select">
                ${Object.entries(SUBJECT_PRESETS).map(([k, v]) => `<option value="${k}" ${sub === k ? "selected" : ""}>${v.label}</option>`).join("")}
              </select>
              <label style="font-size:12px;display:flex;align-items:center;gap:4px">
                <input type="checkbox" id="szDemoChk" ${isDemoMode ? "checked" : ""} /> 演示样题模式（∫xeˣdx，隔离不计入正式统计）
              </label>
            `}
            <select id="szModeSel" class="select">
              <option value="standard" ${mode === "standard" ? "selected" : ""}>标准批阅</option>
              <option value="fast" ${mode === "fast" ? "selected" : ""}>快速批阅</option>
              <option value="fine" ${mode === "fine" ? "selected" : ""}>精细批阅</option>
              <option value="manual" ${mode === "manual" ? "selected" : ""}>纯人工批阅</option>
            </select>
            <select id="szDetailSel" class="select" title="仅调整练习反馈详细程度，不改变正式固定细则总分">
              <option value="standard" ${detailLevel === "standard" ? "selected" : ""}>标准诊断</option>
              <option value="detailed" ${detailLevel === "detailed" ? "selected" : ""}>详尽辨误（练习模式）</option>
            </select>
          </div>
          <span class="badge ${hasAi ? "ok" : ""}">${hasAi ? "AI 接口已配置" : "离线/人工降级可用"}</span>
        </div>

        <div class="card-sub" style="font-size:12px">
          科目标准：${esc(SUBJECT_PRESETS[sub]?.standard || "")} · 正式考研评分严格依据固定 rubric，禁止由 LLM 直接决定最终总分。
        </div>

        ${!isExam ? `
          <div class="suzhi-grid-2">
            <div>
              <label style="font-size:12px;font-weight:700">原始题目（文字 / 可附题目图或 PDF）</label>
              <textarea id="szQText" class="input" rows="2" style="width:100%;margin-top:4px" placeholder="粘贴题干或留空使用所选样题…">${esc(questionText)}</textarea>
            </div>
            <div>
              <label style="font-size:12px;font-weight:700">参考答案与评分细则（独立输入）</label>
              <textarea id="szRefText" class="input" rows="2" style="width:100%;margin-top:4px" placeholder="输入参考答案或采分点说明…">${esc(referenceText)}</textarea>
            </div>
          </div>
        ` : ""}

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
          <label class="btn sm">🖼️ 导入答卷图片（多图/质量检测）<input id="szImgInput" type="file" accept="image/*" multiple class="hidden" /></label>
          <button type="button" class="btn sm" id="btnSzSaveDraft">💾 保存草稿</button>
          <span class="card-sub" id="szImgStatus">已导入 ${uploadedFiles.length} 张原图${imageWarnings.length ? ` · 质量提醒：${esc(imageWarnings[0].message)}` : ""}</span>
        </div>

        ${uploadedFiles.length ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${uploadedFiles.map((im, idx) => `
              <div style="border:1px solid rgba(148,197,255,0.22);border-radius:10px;padding:6px;width:132px;font-size:11px">
                <img src="${im.dataUrl}" style="width:100%;height:74px;object-fit:cover;border-radius:6px;transform:rotate(${im.rotation || 0}deg)" />
                <div style="margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(im.name)}</div>
                <div style="display:flex;gap:4px;margin-top:4px;flex-wrap:wrap">
                  <button type="button" class="btn sm" data-img-rot="${idx}" title="旋转90°">↻</button>
                  <button type="button" class="btn sm" data-img-up="${idx}" title="前移">←</button>
                  <button type="button" class="btn sm danger" data-img-del="${idx}" title="删除">×</button>
                </div>
              </div>
            `).join("")}
          </div>
        ` : ""}
      </section>

      <section class="suzhi-panel" style="display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <strong>结构化作答步骤证据（留空=证据缺失将阻塞确认；填 __UNANSWERED__ =明确未作答计0分）</strong>
          ${!isExam && isDemoMode ? `
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn sm" id="btnSzPreset8">8/10 末步误写样例</button>
              <button type="button" class="btn sm" id="btnSzPreset10">10/10 满分样例</button>
              <button type="button" class="btn sm" id="btnSzPresetMissing">末步证据缺失</button>
              <button type="button" class="btn sm" id="btnSzPresetUnans">末步明确未作答</button>
            </div>
          ` : ""}
        </div>

        ${scoreStale ? `<div class="badge warn">⚠️ 识别校对已修改作答证据，旧评分已失效，请重新运行评分！</div>` : ""}

        ${steps.map(st => {
          const rs = !scoreStale ? resolvedSteps.find(x => x.stepId === st.stepId) : null;
          return `
            <div class="suzhi-step-row">
              <span style="font-size:12px;font-weight:700">${esc(st.label)} (${st.max}分)</span>
              <input class="input" data-step-input="${esc(st.stepId)}" placeholder="输入步骤表达式或作答证据…" value="${esc(stepInputs[st.stepId] ?? "")}" />
              <span class="badge ${rs ? (rs.verdict === "met" ? "ok" : rs.verdict === "uncertain" ? "warn" : "") : ""}" data-step-badge="${esc(st.stepId)}">${rs ? `${VERDICT_ZH[rs.verdict] || rs.verdict} (${rs.score ?? "?"}/${st.max})` : "待评分"}</span>
              <button type="button" class="btn sm" data-step-manual="${esc(st.stepId)}" data-step-max="${st.max}">人工裁决</button>
            </div>
          `;
        }).join("")}

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-top:4px">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn pri" id="btnGcRun">⚡ 运行逐步评分</button>
            <button type="button" class="btn ok" id="btnGcFinalize" ${!activeSession || scoreStale ? "disabled" : ""}>✅ 确认成绩</button>
          </div>
          <div id="gcScoreSummary" class="badge tabular" style="font-size:13px">
            ${lastRunResult && !scoreStale ? (unresolved.length ? `待核对 ${unresolved.length} 项 · 区间 ${range[0]}–${range[1]}/${maxTotal}` : `拟定总分：${total} / ${maxTotal}`) : "尚未运行评分"}
          </div>
        </div>
        <div id="gcMsg" class="card-sub" role="status"></div>
      </section>
    `;

    body.querySelector("#szExamSel")?.addEventListener("change", e => { selectedPaperId = e.target.value; activeSession = null; lastRunResult = null; scoreStale = false; renderGradingTab(); });
    body.querySelector("#szSubSel")?.addEventListener("change", e => { sub = e.target.value; saveDraft(); renderGradingTab(); });
    body.querySelector("#szDemoChk")?.addEventListener("change", e => { isDemoMode = e.target.checked; activeSession = null; lastRunResult = null; scoreStale = false; renderGradingTab(); });
    body.querySelector("#szModeSel")?.addEventListener("change", e => { mode = e.target.value; });
    body.querySelector("#szDetailSel")?.addEventListener("change", e => { detailLevel = e.target.value; });
    body.querySelector("#btnSzSaveDraft")?.addEventListener("click", () => {
      questionText = body.querySelector("#szQText")?.value || "";
      referenceText = body.querySelector("#szRefText")?.value || "";
      syncStepInputs();
      saveDraft();
      showToast("随题批阅草稿已保存");
    });

    body.querySelector("#btnSzPreset8")?.addEventListener("click", () => { stepInputs = { ...stepInputs, method: "IBP", formula: "u*v - I", calc: "x*e^x - e^x", simplify: "(x - 1)e^x", final: "(x + 1)e^x + C" }; scoreStale = false; renderGradingTab(); });
    body.querySelector("#btnSzPreset10")?.addEventListener("click", () => { stepInputs = { ...stepInputs, method: "IBP", formula: "u*v - I", calc: "x*e^x - e^x", simplify: "(x - 1)e^x", final: "(x - 1)e^x + C" }; scoreStale = false; renderGradingTab(); });
    body.querySelector("#btnSzPresetMissing")?.addEventListener("click", () => { syncStepInputs(); stepInputs.final = ""; scoreStale = false; renderGradingTab(); });
    body.querySelector("#btnSzPresetUnans")?.addEventListener("click", () => { syncStepInputs(); stepInputs.final = "__UNANSWERED__"; scoreStale = false; renderGradingTab(); });

    body.querySelector("#szImgInput")?.addEventListener("change", async e => {
      syncStepInputs();
      const rawFiles = Array.from(e.target.files || []);
      const files = await Promise.all(rawFiles.map((f, i) => readImageFileMeta(f, uploadedFiles.length + i + 1)));
      if (!activeSession) activeSession = await gradingService.createSession({ paperId: rubric.paperId, entry: "topbar", mode });
      const res = await gradingService.addImages(activeSession.sessionId, files);
      uploadedFiles = [...uploadedFiles, ...files];
      imageWarnings = res.warnings;
      renderGradingTab();
    });
    body.querySelectorAll("[data-img-rot]").forEach(b => b.addEventListener("click", () => { const i = Number(b.dataset.imgRot); uploadedFiles[i].rotation = ((uploadedFiles[i].rotation || 0) + 90) % 360; renderGradingTab(); }));
    body.querySelectorAll("[data-img-up]").forEach(b => b.addEventListener("click", () => { const i = Number(b.dataset.imgUp); if (i > 0) { [uploadedFiles[i - 1], uploadedFiles[i]] = [uploadedFiles[i], uploadedFiles[i - 1]]; renderGradingTab(); } }));
    body.querySelectorAll("[data-img-del]").forEach(b => b.addEventListener("click", () => { uploadedFiles.splice(Number(b.dataset.imgDel), 1); renderGradingTab(); }));

    body.querySelector("#btnGcRun")?.addEventListener("click", async () => {
      syncStepInputs();
      const curRubric = getCurrentRubric();
      const curItem = curRubric.sections[0].items[0];
      const stepPayload = {};
      for (const st of curItem.steps) {
        const val = String(stepInputs[st.stepId] ?? "").trim();
        if (val === "__UNANSWERED__") stepPayload[st.stepId] = { status: "unanswered" };
        else if (val) stepPayload[st.stepId] = val;
        if (!(st.stepId in ocrOriginal)) ocrOriginal[st.stepId] = val;
      }
      if (!activeSession || activeSession.paperId !== curRubric.paperId) {
        activeSession = await gradingService.createSession({ paperId: curRubric.paperId, entry: "topbar", mode });
      }
      lastRunResult = await gradingService.runAuto(activeSession.sessionId, {
        rubric: curRubric,
        submissions: { [curItem.itemId]: { steps: stepPayload, imageCount: uploadedFiles.length } }
      });
      scoreStale = false;
      renderGradingTab();
    });

    body.querySelectorAll("[data-step-manual]").forEach(btn => btn.addEventListener("click", async () => {
      syncStepInputs();
      if (!activeSession) return showToast("请先运行一次评分");
      const curRubric = getCurrentRubric();
      const curItem = curRubric.sections[0].items[0];
      const stepId = btn.dataset.stepManual;
      const max = Number(btn.dataset.stepMax);
      const raw = prompt(`人工裁决步骤「${stepId}」得分（0–${max}）：`, String(max));
      if (raw == null || raw.trim() === "") return;
      const sc = Number(raw);
      if (!Number.isFinite(sc) || sc < 0 || sc > max) return showToast(`请输入 0–${max} 的数字`);
      const ovr = createManualOverride({ itemId: curItem.itemId, stepId, score: sc, verdict: sc >= max ? VERDICT.MET : sc > 0 ? VERDICT.PARTIAL : VERDICT.NOT_MET });
      const res = await gradingService.applyManual(activeSession.sessionId, ovr, curRubric);
      manualOverridesLog.push({ ...ovr, at: new Date().toISOString() });
      lastRunResult = { ...lastRunResult, scored: res.scored };
      scoreStale = false;
      renderGradingTab();
    }));

    body.querySelector("#btnGcFinalize")?.addEventListener("click", async () => {
      if (!activeSession || scoreStale) return;
      const curRubric = getCurrentRubric();
      const isDemo = curRubric.paperId === "demo__integral_xex";
      const msg = body.querySelector("#gcMsg");
      if (isDemo) {
        const unresolvedNow = lastRunResult?.scored?.unresolved || [];
        if (unresolvedNow.length) {
          if (msg) msg.textContent = `⛔ 演示样题仍有 ${unresolvedNow.length} 项待核对，已阻止确认。`;
          return;
        }
        if (msg) msg.textContent = `✅ 演示样题已核验完成：${lastRunResult.scored.resolved.total} / ${curRubric.totalScore} 分（隔离演示，不计入正式学习统计）`;
        return;
      }
      const fin = await gradingService.finalize(activeSession.sessionId, {
        rubric: curRubric,
        sub,
        title: curRubric.sections[0].title
      });
      if (!fin.ok) {
        if (msg) msg.textContent = `⛔ 无法确认：仍有 ${fin.unresolved.length} 项待核对，请先人工裁决。`;
        return showToast("存在待核对项，已阻止确认正式成绩");
      }
      if (msg) msg.textContent = `✅ 正式成绩已确认并写入新成绩库：${fin.finalScore} / ${fin.maxTotal} 分`;
      showToast(`成绩已确认：${fin.finalScore} / ${fin.maxTotal}`);
    });
  }

  function renderOcrTab() {
    const rubric = getCurrentRubric();
    const steps = rubric?.sections?.[0]?.items?.[0]?.steps || [];
    body.innerHTML = `
      <section class="suzhi-panel" style="display:flex;flex-direction:column;gap:12px">
        <div>
          <strong>识别校对（原图对照 · 识别纠错与知识纠错严格分离）</strong>
          <div class="card-sub">严禁 AI 将学生实际写错的答案自动改成正确答案。修改任意识别证据后，旧评分将自动失效并需重新评分。</div>
        </div>
        <div class="suzhi-grid-2">
          <div style="border:1px solid rgba(148,197,255,0.2);border-radius:12px;padding:10px;min-height:180px">
            <div style="font-size:12px;font-weight:700;margin-bottom:6px">答卷原图对照区（${uploadedFiles.length} 张）</div>
            ${uploadedFiles.length ? uploadedFiles.map(im => `<img src="${im.dataUrl}" style="max-width:100%;max-height:220px;border-radius:8px;margin-bottom:6px;transform:rotate(${im.rotation || 0}deg)" />`).join("") : `<div class="card-sub">尚未导入原图，请在「随题批阅」或「整卷研评」中导入。</div>`}
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <div style="font-size:12px;font-weight:700">识别结果与公式人工校对</div>
            ${steps.map(st => `
              <div style="display:flex;flex-direction:column;gap:4px">
                <label style="font-size:12px">${esc(st.label)} ${!stepInputs[st.stepId] ? `<span class="badge warn">疑似漏识别/空缺</span>` : ""}</label>
                <input class="input" data-ocr-edit="${esc(st.stepId)}" value="${esc(stepInputs[st.stepId] ?? "")}" />
              </div>
            `).join("")}
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
              <button type="button" class="btn pri sm" id="btnOcrApply">💾 保存校对并使旧评分失效</button>
            </div>
            <div id="ocrMsg" class="card-sub">修订记录：${ocrRevisions.length} 条</div>
          </div>
        </div>
      </section>
    `;
    body.querySelector("#btnOcrApply")?.addEventListener("click", () => {
      let changed = 0;
      body.querySelectorAll("[data-ocr-edit]").forEach(el => {
        const sid = el.dataset.ocrEdit;
        const next = el.value.trim();
        const prev = String(stepInputs[sid] ?? "").trim();
        if (next !== prev) {
          ocrRevisions.push({ stepId: sid, before: prev, after: next, at: new Date().toISOString() });
          stepInputs[sid] = next;
          changed++;
        }
      });
      if (changed > 0) {
        scoreStale = true;
        body.querySelector("#ocrMsg").textContent = `✅ 已记录 ${changed} 处识别校对修订，旧评分已标记失效，请返回重新评分。`;
        showToast("已保存识别校对，旧评分已失效");
      } else {
        body.querySelector("#ocrMsg").textContent = "未检测到文本变更。";
      }
    });
  }

  async function renderHistoryTab() {
    const [sessions, scores, archives] = await Promise.all([
      gradingService.listSessions(),
      scoreService.list(),
      archiveService.list({ includeTrashed: false })
    ]);
    const formalSessions = sessions.filter(s => s.paperId !== "demo__integral_xex");
    const activeSes = sessions.find(x => x.sessionId === selectedReportSessionId) || sessions[0] || null;
    const activeSc = activeSes ? scores.find(x => x.sessionId === activeSes.sessionId) : null;
    const activeReport = activeSes ? {
      title: activeSc?.title || resolveDisplayTitle(activeSes.paperId),
      paperId: activeSes.paperId,
      sub: activeSc?.sub || sub,
      subLabel: SUBJECT_PRESETS[activeSc?.sub || sub]?.label || "通用",
      confirmed: Boolean(activeSc),
      score: activeSc?.score ?? lastRunResult?.scored?.resolved?.total ?? null,
      maxScore: activeSc?.maxScore ?? 10,
      createdAt: activeSc?.createdAt || activeSes.createdAt,
      steps: (lastRunResult?.scored?.resolved?.items?.[0]?.steps || []).map(st => ({ ...st, evidence: stepInputs[st.stepId] || "" })),
      analysis: { rootCause: "符号/计算末步疏忽或步骤缺失", referenceSolution: "见固定评分细则标准推导", advice: "先复核关键定义域与常数项，再二次代入验算。" },
      ocrRevisions,
      manualOverrides: manualOverridesLog,
      images: uploadedFiles
    } : null;

    body.innerHTML = `
      <section class="suzhi-panel" style="display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <strong>阅卷档案（正式会话 ${formalSessions.length} · 正式成绩 ${scores.length} · 外部归档 ${archives.length}）</strong>
          <button type="button" class="btn sm pri" id="btnGcExportSync">☁️ 导出脱敏同步包 (kaoyan28_grading.json)</button>
        </div>
        <div class="task-list" style="max-height:220px;overflow-y:auto">
          ${sessions.length ? sessions.map(s => {
            const sc = scores.find(x => x.sessionId === s.sessionId);
            const ar = archives.find(x => x.attemptId === s.attemptId);
            const isDemoSes = s.paperId === "demo__integral_xex";
            const dispTitle = sc?.title || resolveDisplayTitle(s.paperId);
            return `
              <div class="task-card" data-gc-ses="${esc(s.sessionId)}">
                <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
                  <div>
                    <strong>${esc(dispTitle)}</strong>
                    ${isDemoSes ? `<span class="badge warn">演示样例（不计入正式统计）</span>` : `<span class="badge">${esc(STATUS_ZH[s.status] || s.status)}</span>`}
                    ${sc ? `<span class="badge ok tabular">${sc.score}/${sc.maxScore}</span>` : `<span class="badge">未确认</span>`}
                    ${ar?.verified ? `<span class="badge ok">已校验归档</span>` : ""}
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <button type="button" class="btn sm" data-gc-view="${esc(s.sessionId)}">查看报告</button>
                    <button type="button" class="btn sm" data-gc-archive="${esc(s.sessionId)}">本地归档</button>
                    <button type="button" class="btn sm danger" data-gc-delrep="${esc(s.sessionId)}">删除报告</button>
                  </div>
                </div>
              </div>
            `;
          }).join("") : `<div class="card-sub">暂无阅卷档案。</div>`}
        </div>
        <div id="gcHistMsg" class="card-sub" role="status"></div>
      </section>

      ${activeReport ? `
        <section class="suzhi-paper-sheet">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            <div>
              <strong style="font-size:15px">学业研评报告 · ${esc(activeReport.title)}</strong>
              <div class="card-sub" style="font-size:12px">状态：${activeReport.confirmed ? "正式已确认成绩" : "未确认草稿报告"} · 得分：${activeReport.score ?? "待确认"}/${activeReport.maxScore}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn sm" id="btnExpPdf">PDF 打印</button>
              <button type="button" class="btn sm" id="btnExpMd">Markdown</button>
              <button type="button" class="btn sm" id="btnExpTxt">TXT</button>
              <button type="button" class="btn sm" id="btnExpJson">JSON</button>
              <button type="button" class="btn sm" id="btnExpZip">ZIP 归档</button>
              <button type="button" class="btn sm ok" id="btnAddMistake">➕ 加入错题本</button>
            </div>
          </div>
          <div class="card-sub" style="font-size:12px">
            <strong>辨误研思：</strong>${esc(activeReport.analysis.rootCause)} · <strong>改进建议：</strong>${esc(activeReport.analysis.advice)}
          </div>
        </section>
      ` : ""}
    `;

    body.querySelectorAll("[data-gc-view]").forEach(b => b.addEventListener("click", () => { selectedReportSessionId = b.dataset.gcView; renderHistoryTab(); }));
    body.querySelector("#btnGcExportSync")?.addEventListener("click", () => {
      const payload = syncService.buildPayload({ scores, sessions });
      downloadText(syncService.filename, JSON.stringify(payload, null, 2));
      body.querySelector("#gcHistMsg").textContent = `✅ 已生成脱敏同步包 ${syncService.filename}（不含原图/API Key/Token）`;
    });

    if (activeReport) {
      body.querySelector("#btnExpPdf")?.addEventListener("click", () => openReportPrintPdf(activeReport, { includeImages: true, includeAnalysis: true }));
      body.querySelector("#btnExpMd")?.addEventListener("click", () => downloadText(`suzhi_${activeReport.paperId}.md`, buildReportMarkdown(activeReport)));
      body.querySelector("#btnExpTxt")?.addEventListener("click", () => downloadText(`suzhi_${activeReport.paperId}.txt`, buildReportTxt(activeReport)));
      body.querySelector("#btnExpJson")?.addEventListener("click", () => downloadText(`suzhi_${activeReport.paperId}.json`, buildReportJson(activeReport)));
      body.querySelector("#btnExpZip")?.addEventListener("click", () => {
        const zip = buildZipBlob([
          { name: "report.json", text: buildReportJson(activeReport) },
          { name: "report.md", text: buildReportMarkdown(activeReport) }
        ]);
        downloadBlob(`suzhi_archive_${activeReport.paperId}.zip`, zip);
      });
      body.querySelector("#btnAddMistake")?.addEventListener("click", () => {
        const list = lsGet(MISTAKES_KEY, []);
        list.unshift({ id: uid("mk"), sub: activeReport.sub, title: activeReport.title, reason: activeReport.analysis.rootCause, createdAt: new Date().toISOString() });
        lsSet(MISTAKES_KEY, list);
        showToast("已加入现有错题管理体系");
      });
    }

    body.querySelectorAll("[data-gc-archive]").forEach(btn => btn.addEventListener("click", async () => {
      const ses = sessions.find(x => x.sessionId === btn.dataset.gcArchive);
      if (!ses) return;
      const sc = scores.find(x => x.sessionId === ses.sessionId) || null;
      const reportJson = buildReportJson({ session: ses, score: sc });
      const bytes = new TextEncoder().encode(reportJson);
      const sha256 = await sha256Bytes(bytes);
      const aid = `ar_${ses.sessionId}`;
      const msg = body.querySelector("#gcHistMsg");
      if (typeof window.showDirectoryPicker === "function") {
        try {
          const dir = await window.showDirectoryPicker({ mode: "readwrite" });
          const verifiedHashes = await writeExternalDirAndVerify(dir, [{ name: "report.json", bytes }]);
          await archiveService.archive({ archiveId: aid, paperId: ses.paperId, attemptId: ses.attemptId, sub: sc?.sub || "math", paperType: "mock", title: sc?.title || ses.paperId, files: [{ path: "report.json", size: bytes.byteLength, sha256 }] });
          await archiveService.verifyArchive(aid, verifiedHashes);
          showToast("外部目录文件已写入并完成回读 SHA-256 校验");
          renderHistoryTab();
          return;
        } catch { /* user cancelled -> fallback to ZIP download without false verification */ }
      }
      const zip = buildZipBlob([{ name: "report.json", bytes }]);
      downloadBlob(`suzhi_external_${ses.sessionId}.zip`, zip);
      if (msg) msg.textContent = "📦 已导出外部 ZIP 归档包（浏览器未授权本地目录回读时，不会伪造校验通过状态或释放缓存）。";
    }));

    body.querySelectorAll("[data-gc-delrep]").forEach(btn => btn.addEventListener("click", async () => {
      const ses = sessions.find(x => x.sessionId === btn.dataset.gcDelrep);
      if (!ses) return;
      if (!confirm("确认删除该条阅卷报告索引？\n\n• 将删除：浏览器内该条归档报告索引\n• 将保留：正式已确认成绩、本地文件夹已导出文件与原卷记录")) return;
      const ar = archives.find(x => x.attemptId === ses.attemptId);
      if (ar) await archiveService.purge(ar.archiveId, { confirm: true, scope: DELETE_SCOPE.REPORT_ONLY });
      body.querySelector("#gcHistMsg").textContent = "✅ 已清理归档报告索引，正式成绩与本地目录文件不受影响。";
      renderHistoryTab();
    }));
  }

  function renderAiTab() {
    const cfg = settingsService.getAI();
    body.innerHTML = `
      <section class="suzhi-panel" style="display:flex;flex-direction:column;gap:10px">
        <strong>AI 接口配置（复用现有全站配置，不另建重复设置）</strong>
        <div class="card-sub">⚠️ 隐私提示：调用外部 AI 接口时，仅会传输您主动选择的题目与答卷内容；API Key 默认隐藏且禁止写入日志、报告、同步包与 GitHub。</div>
        <div class="suzhi-grid-2">
          <div><label style="font-size:12px">API Base URL</label><input id="szAiUrl" class="input" style="width:100%" value="${esc(cfg.apiUrl || "")}" placeholder="https://api.openai.com/v1/chat/completions" /></div>
          <div><label style="font-size:12px">API Key（默认隐藏）</label><input id="szAiKey" type="password" class="input" style="width:100%" value="${esc(cfg.apiKey || "")}" placeholder="sk-..." /></div>
          <div><label style="font-size:12px">文本模型名称</label><input id="szAiModel" class="input" style="width:100%" value="${esc(cfg.model || "")}" placeholder="gpt-4o-mini / deepseek-chat" /></div>
          <div><label style="font-size:12px">视觉模型名称（识图专用）</label><input id="szAiVision" class="input" style="width:100%" value="${esc(cfg.visionModel || cfg.model || "")}" placeholder="gpt-4o / qwen-vl-max" /></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn pri sm" id="btnSzAiSave">💾 保存配置</button>
          <button type="button" class="btn sm" id="btnSzAiTest">🔌 连通性测试</button>
          <button type="button" class="btn sm danger" id="btnSzAiClearKey">🗑️ 清除 API Key</button>
        </div>
        <div id="szAiMsg" class="card-sub" role="status"></div>
      </section>
    `;
    body.querySelector("#btnSzAiSave")?.addEventListener("click", () => {
      settingsService.patchAI({
        apiUrl: body.querySelector("#szAiUrl").value.trim(),
        apiKey: body.querySelector("#szAiKey").value.trim(),
        model: body.querySelector("#szAiModel").value.trim(),
        visionModel: body.querySelector("#szAiVision").value.trim()
      });
      body.querySelector("#szAiMsg").textContent = "✅ 已保存至统一 AI 配置。";
    });
    body.querySelector("#btnSzAiClearKey")?.addEventListener("click", () => {
      settingsService.patchAI({ apiKey: "" });
      body.querySelector("#szAiKey").value = "";
      body.querySelector("#szAiMsg").textContent = "✅ 已清除本地 API Key，自动切换为离线/人工降级模式。";
    });
    body.querySelector("#btnSzAiTest")?.addEventListener("click", async () => {
      const url = body.querySelector("#szAiUrl").value.trim();
      const key = body.querySelector("#szAiKey").value.trim();
      const model = body.querySelector("#szAiModel").value.trim();
      const msg = body.querySelector("#szAiMsg");
      if (!url || !key) { msg.textContent = "⛔ 未配置 Base URL 或 API Key，当前可使用离线/纯人工批阅。"; return; }
      msg.textContent = "正在测试连通性（超时 15s）…";
      try {
        await llmAdapter.chat({ apiUrl: url, apiKey: key, model, messages: [{ role: "user", content: "ping" }], timeoutMs: 15000 });
        msg.textContent = "✅ 接口连通性正常。";
      } catch (err) {
        msg.textContent = `⛔ 连通性测试失败：${err?.message || "网络或鉴权异常"}（已支持人工降级）`;
      }
    });
  }

  setTab(activeTab);
}
