/* 28考研全周期打卡 · 统一弹窗、Toast 与 站内 PDF 批注/9档自动滚动/右侧草稿分屏播放器 */
import { esc, speakWord } from "./utils.js";
import { idbGet, idbPut, lsGet, lsSet } from "./storage.js";
import { ensureVocabData, loadScriptOnce } from "./data-loader.js";
import { manualTranslate } from "./translate.js";
import { openAutoGradeModal } from "./auto-grade.js";

export function showToast(msg, ms = 2400) {
  const root = document.getElementById("toastRoot");
  if (!root) return;
  const el = document.createElement("div");
  el.className = "toast-item";
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity 0.25s"; setTimeout(() => el.remove(), 260); }, ms);
}

// Dialogs share a stack so only the top layer can receive pointer or keyboard input.
export function mountDialog(dialog, label, closeButton) {
  const root = document.getElementById("modalRoot");
  const shell = document.getElementById("appShell");
  const previous = document.activeElement;
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-label", label);
  dialog.tabIndex = -1;
  root.lastElementChild?.setAttribute("inert", "");
  root.appendChild(dialog);
  if (shell) shell.inert = true;
  const initialFocus = () => (dialog.querySelector(closeButton) || dialog).focus({ preventScroll: true });
  initialFocus();

  const trapTab = event => {
    if (event.key !== "Tab" || root.lastElementChild !== dialog) return;
    const controls = [...dialog.querySelectorAll("button, input, select, textarea, a[href], audio[controls], summary, [tabindex]")]
      .filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
    const first = controls[0];
    const last = controls.at(-1);
    if (!first || (event.shiftKey ? document.activeElement === first : document.activeElement === last) ||
        !controls.includes(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last || dialog : first || dialog).focus();
    }
  };
  dialog.addEventListener("keydown", trapTab);
  return () => {
    if (!dialog.isConnected) return;
    const wasTop = root.lastElementChild === dialog;
    dialog.remove();
    if (!wasTop) return;
    const top = root.lastElementChild;
    if (top) top.inert = false;
    else if (shell) shell.inert = false;
    if (previous?.isConnected && !previous.closest("[inert]")) previous.focus({ preventScroll: true });
    else (top || document.getElementById("mainView"))?.focus({ preventScroll: true });
  };
}

export function openModal({ title = "", bodyHtml = "", footerHtml = "", wide = false, onMount = null, onClose = null }) {
  const wrap = document.createElement("div");
  wrap.className = "modal-backdrop";
  wrap.innerHTML = `
    <div class="modal-box ${wide ? "wide" : ""}">
      <div class="modal-hd">
        <h3 class="modal-title">${esc(title)}</h3>
        <button type="button" class="icon-btn sm" data-close-modal aria-label="关闭">✕</button>
      </div>
      <div class="modal-bd">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-ft">${footerHtml}</div>` : ""}
    </div>
  `;
  const close = () => {
    if (!wrap.isConnected) return;
    unmount();
    document.removeEventListener("keydown", onKey);
    onClose?.();
  };
  const onKey = e => { if (e.key === "Escape" && !wrap.nextElementSibling) close(); };
  wrap.addEventListener("click", e => { if (e.target === wrap || e.target.closest("[data-close-modal]")) close(); });
  document.addEventListener("keydown", onKey);
  const unmount = mountDialog(wrap, title, ".modal-hd [data-close-modal]");
  if (typeof onMount === "function") onMount(wrap, close);
  return { el: wrap, close };
}

/* ==================== 站内 PDF 批注 + 9 档丝滑滚动 + 词库分类/单元速跳 + 离线词表兜底 ==================== */
const SPEEDS = [0.1, 0.2, 0.4, 0.7, 1.0, 1.5, 2.0, 3.0, 4.0];

const VOCAB_CAT_META = [
  { id: "all", label: "全库 6026", range: [1, 160], file: "all.pdf" },
  { id: "high", label: "高频词", range: [1, 12], file: "high.pdf" },
  { id: "medium", label: "中频词", range: [13, 21], file: "medium.pdf" },
  { id: "low", label: "低频词", range: [22, 30], file: "low.pdf" },
  { id: "occasional", label: "偶考词", range: [31, 81], file: "occasional.pdf" },
  { id: "simple", label: "简单词", range: [82, 142], file: "simple.pdf" },
  { id: "supplement", label: "补充词", range: [143, 160], file: "supplement.pdf" }
];

async function ensurePdfJsReady() {
  if (window.pdfjsLib) return window.pdfjsLib;
  await loadScriptOnce("./assets/vendor/pdf.min.js");
  if (!window.pdfjsLib) throw new Error("PDF 引擎未就绪");
  return window.pdfjsLib;
}

async function fetchPdfBytesWithRetry(url, onProgress, isClosed) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (isClosed()) return null;
    const ctrl = new AbortController();
    let timer = setTimeout(() => ctrl.abort(new Error("下载超时")), 45000);
    const bumpTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => ctrl.abort(new Error("下载中断或超时")), 30000);
    };
    try {
      if (attempt > 1) onProgress?.(`重试加载 (${attempt}/3)…`);
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      bumpTimer();
      const total = Number(res.headers.get("content-length")) || 0;
      if (!res.body || !total) {
        const buf = await res.arrayBuffer();
        clearTimeout(timer);
        return new Uint8Array(buf);
      }
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        if (isClosed()) { clearTimeout(timer); try { reader.cancel(); ctrl.abort(); } catch {} return null; }
        const { done, value } = await reader.read();
        if (done) break;
        bumpTimer();
        chunks.push(value);
        received += value.byteLength;
        const pct = Math.min(99, Math.round((received / total) * 100));
        onProgress?.(`下载中 ${pct}%…`);
      }
      clearTimeout(timer);
      const out = new Uint8Array(received);
      let off = 0;
      for (const c of chunks) { out.set(c, off); off += c.byteLength; }
      return out;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < 3) await new Promise(r => setTimeout(r, 700 * attempt));
    }
  }
  throw lastErr || new Error("PDF 网络加载失败");
}

export async function openPdfReader({ src, blob = null, title = "PDF 阅读器", pdfKey = "", legacyPdfKey = "", vocabNav = null, cetStudy = null }) {
  let curSrc = src;
  let curBlob = blob;
  let curTitle = title;
  let key = pdfKey || (typeof src === "string" ? src.split("?")[0] : title);
  let curLegacyKey = legacyPdfKey;
  let curVocabNav = vocabNav ? { ...vocabNav } : null;
  let offlineTextMode = false;

  const savedSpeed = Number(lsGet("kaoyan28_pdf_scroll_speed", 1.0)) || 1.0;
  const getLastPage = () => {
    const progMap = lsGet("kaoyan28_pdf_progress_v2", {});
    return Number(progMap[key] || (curLegacyKey && progMap[curLegacyKey]) || 1);
  };
  const getNote = async (prefix, suffix = "") => {
    const note = await idbGet("pdf_notes", prefix + key + suffix);
    return note || (curLegacyKey ? idbGet("pdf_notes", prefix + curLegacyKey + suffix) : null);
  };

  const ov = document.createElement("div");
  ov.className = "pdf-overlay";
  const syncPdfTheme = () => {
    let theme = "";
    if (curVocabNav) {
      if (curVocabNav.kind === "day") theme = "vocab-day";
      else if (curVocabNav.kind === "all") theme = "vocab-all";
      else if (curVocabNav.catId && curVocabNav.catId !== "all") theme = `vocab-${curVocabNav.catId}`;
      else if (curVocabNav.unitNo) {
        const cat = VOCAB_CAT_META.find(c => c.id !== "all" && curVocabNav.unitNo >= c.range[0] && curVocabNav.unitNo <= c.range[1]);
        theme = cat ? `vocab-${cat.id}` : "vocab-day";
      } else {
        theme = "vocab-all";
      }
    } else if (typeof curSrc === "string") {
      if (/vocabulary\/day-/i.test(curSrc)) theme = "vocab-day";
      else if (/vocabulary\/all\.pdf/i.test(curSrc)) theme = "vocab-all";
      else {
        const m = curSrc.match(/vocabulary\/(high|medium|low|occasional|simple|supplement)/i);
        if (m) theme = `vocab-${m[1].toLowerCase()}`;
      }
    }
    if (theme) ov.setAttribute("data-pdf-theme", theme);
    else ov.removeAttribute("data-pdf-theme");
  };
  syncPdfTheme();
  ov.innerHTML = `
    <div class="pdf-bar">
      <div class="pdf-tools">
        <strong id="pdfTitleEl" style="font-size:13.5px;max-width:250px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(curTitle)}</strong>
        <span id="pdfPageInfo" class="badge tabular">加载中…</span>
        <span id="pdfJumpWrap" style="display:inline-flex;align-items:center;gap:4px">
          <input id="inpPdfJumpPage" type="number" min="1" class="input tabular" style="width:58px;padding:3px 6px;font-size:12px" placeholder="页码" aria-label="跳转页码" />
          <button type="button" class="btn sm" id="btnPdfJumpPage">跳页</button>
        </span>
        <select id="selPdfZoom" class="select" aria-label="PDF 缩放">
          <option value="1">100%</option>
          <option value="1.25">125%</option>
          <option value="1.5">150%</option>
          <option value="2">200%</option>
        </select>
      </div>
      <div class="pdf-tools">
        <button type="button" class="btn sm pri" data-tool="browse">✋ 浏览</button>
        <button type="button" class="btn sm" data-tool="pen">🖊️ 红笔批注</button>
        <button type="button" class="btn sm" data-tool="hl">🖍️ 荧光笔</button>
        <button type="button" class="btn sm" data-tool="eraser">🧽 橡皮</button>
        <button type="button" class="btn sm" id="btnPdfUndo">↩️ 撤销</button>
        <button type="button" class="btn sm" id="btnPdfClearPage">🗑️ 清本页</button>
        <span style="width:1px;height:18px;background:var(--border)"></span>
        <button type="button" class="btn sm ok" id="btnPdfPlay">▶ 自动滚动</button>
        <select id="selPdfSpeed" class="select" style="padding:4px 8px;font-size:12px">
          ${SPEEDS.map(v => `<option value="${v}" ${v === savedSpeed ? "selected" : ""}>${v}x</option>`).join("")}
        </select>
        <button type="button" class="btn sm soft" id="btnPdfScratch">📝 右侧草稿</button>
        <button type="button" class="btn sm" id="btnPdfTransToggle">🔤 查词/翻译</button>
        <button type="button" class="btn sm" id="btnPdfGradePage">✨ 本页自动打分</button>
        <button type="button" class="btn sm" id="btnPdfExportInk">🖼️ 导出本页批注</button>
        <a id="btnPdfDownload" class="btn sm ${curSrc ? "" : "hidden"}" href="${esc(curSrc || "#")}" download>⬇️ 下载</a>
        <button type="button" class="btn sm danger" id="btnPdfClose">✕ 关闭</button>
      </div>
    </div>
    <div id="pdfVocabBar" class="pdf-vocab-bar ${curVocabNav ? "" : "hidden"}"></div>
    ${cetStudy?.audio ? `<div class="pdf-trans-bar" id="cetListenBar">
      <audio id="cetAudio" preload="metadata" controls src="${esc(cetStudy.audio)}" style="width:min(320px,100%);max-width:100%"></audio>
      <button class="btn sm pri" id="cetQuestions" type="button" aria-pressed="true">练习题</button>
      <button class="btn sm" id="cetTranscript" type="button" aria-pressed="false">原文、答案与解析</button>
      ${cetStudy.matched ? "" : '<span class="card-sub">同编号音频 · 对应关系待核对</span>'}
      <span id="cetAudioError" class="card-sub hidden" role="status">音频无法播放，请检查资料或网络。</span>
    </div>` : ""}
    <div id="pdfTransBar" class="pdf-trans-bar hidden">
      <input id="inpPdfTrans" class="input" style="flex:1;min-width:220px;padding:5px 10px" placeholder="输入或粘贴 PDF 中的英文单词 / 句子（仅点击翻译或按回车时查询）…" />
      <button type="button" class="btn sm pri" id="btnPdfDoTrans">🔍 翻译</button>
      <span id="pdfTransOut" class="card-sub" style="flex-basis:100%;color:var(--text-strong)"></span>
    </div>
    <div class="pdf-stage">
      <div id="pdfScrollArea" class="pdf-scroll-area"></div>
      <div id="pdfScratchPane" class="pdf-scratch hidden">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <strong style="font-size:13px">📝 随堂草稿 / 笔记</strong>
          <span class="card-sub">自动保存</span>
        </div>
        <textarea id="pdfScratchText" class="textarea" style="flex:1;min-height:240px" placeholder="在这里边看 PDF 边记思路、公式推导或错因…"></textarea>
      </div>
    </div>
  `;
  const unmount = mountDialog(ov, curTitle, "#btnPdfClose");

  const titleEl = ov.querySelector("#pdfTitleEl");
  const dlLink = ov.querySelector("#btnPdfDownload");
  const area = ov.querySelector("#pdfScrollArea");
  const infoEl = ov.querySelector("#pdfPageInfo");
  const playBtn = ov.querySelector("#btnPdfPlay");
  const vocabBar = ov.querySelector("#pdfVocabBar");
  const jumpInput = ov.querySelector("#inpPdfJumpPage");
  let zoom = 1;
  let totalPages = 0;
  const updatePageBadge = (pn, suffix = "") => {
    if (!infoEl) return;
    infoEl.textContent = totalPages ? `第 ${pn} / ${totalPages} 页${suffix}` : "加载中…";
  };
  const jumpToPage = () => {
    const target = Math.max(1, Math.min(totalPages || 1, Number(jumpInput.value) || 1));
    const el = area.querySelector(`[data-page="${target}"]`);
    if (el) {
      el.scrollIntoView({ block: "start", behavior: "smooth" });
      activePageNum = target;
      updatePageBadge(target);
    }
  };
  ov.querySelector("#btnPdfJumpPage").addEventListener("click", jumpToPage);
  jumpInput.addEventListener("keydown", e => { if (e.key === "Enter") jumpToPage(); });

  ov.querySelector("#selPdfZoom").addEventListener("change", e => {
    const active = area.querySelector(`[data-page="${activePageNum}"]`);
    zoom = Number(e.target.value);
    area.querySelectorAll(".pdf-page-wrap").forEach(page => { page.style.zoom = zoom; });
    if (active) active.scrollIntoView({ block: "start" });
  });
  const spdSel = ov.querySelector("#selPdfSpeed");
  const scratchPane = ov.querySelector("#pdfScratchPane");
  const scratchText = ov.querySelector("#pdfScratchText");

  const loadScratchForKey = () => {
    scratchText.value = "";
    getNote("scratch::").then(scratchRec => {
      if (ov.isConnected && !scratchText.value && scratchRec?.text) scratchText.value = scratchRec.text;
    });
  };
  loadScratchForKey();
  let scratchTimer = null;
  const flushScratch = () => {
    if (!scratchTimer) return;
    clearTimeout(scratchTimer);
    scratchTimer = null;
    idbPut("pdf_notes", { key: "scratch::" + key, text: scratchText.value, updatedAt: Date.now() });
  };
  scratchText.addEventListener("input", () => {
    clearTimeout(scratchTimer);
    scratchTimer = setTimeout(() => {
      scratchTimer = null;
      idbPut("pdf_notes", { key: "scratch::" + key, text: scratchText.value, updatedAt: Date.now() });
    }, 400);
  });
  ov.querySelector("#btnPdfScratch").addEventListener("click", () => scratchPane.classList.toggle("hidden"));
  const transBar = ov.querySelector("#pdfTransBar");
  ov.querySelector("#btnPdfTransToggle").addEventListener("click", () => {
    transBar.classList.toggle("hidden");
    if (!transBar.classList.contains("hidden")) ov.querySelector("#inpPdfTrans").focus();
  });
  const doPdfTrans = async () => {
    const out = ov.querySelector("#pdfTransOut");
    out.textContent = "查询中…";
    const r = await manualTranslate(ov.querySelector("#inpPdfTrans").value);
    out.textContent = r.ok ? `【${r.source}】${r.meaning}` : r.msg;
  };
  ov.querySelector("#btnPdfDoTrans").addEventListener("click", doPdfTrans);
  ov.querySelector("#inpPdfTrans").addEventListener("keydown", e => { if (e.key === "Enter") doPdfTrans(); });
  ov.querySelector("#btnPdfGradePage").addEventListener("click", () => {
    const wrap = area.querySelector(`.pdf-page-wrap[data-page="${activePageNum}"]`);
    const renderCv = wrap?.querySelector("canvas.pdf-render");
    const inkCv = wrap?.querySelector("canvas.pdf-ink");
    if (!renderCv || !inkCv) return showToast("当前页尚未渲染完成");
    const merged = document.createElement("canvas");
    merged.width = renderCv.width;
    merged.height = renderCv.height;
    const ctx = merged.getContext("2d");
    ctx.drawImage(renderCv, 0, 0);
    ctx.drawImage(inkCv, 0, 0, merged.width, merged.height);
    const dataUrl = merged.toDataURL("image/jpeg", 0.88);
    openAutoGradeModal({
      title: `${curTitle} · 第 ${activePageNum} 页`,
      subject: "general",
      maxScore: 100,
      refId: `${key}_p${activePageNum}`,
      presetImages: [{ name: `第${activePageNum}页手写作答.jpg`, dataUrl }],
      presetText: scratchText.value.trim()
    });
  });
  ov.querySelector("#btnPdfExportInk").addEventListener("click", () => {
    const wrap = area.querySelector(`.pdf-page-wrap[data-page="${activePageNum}"]`);
    const renderCv = wrap?.querySelector("canvas.pdf-render");
    const inkCv = wrap?.querySelector("canvas.pdf-ink");
    if (!renderCv || !inkCv) return showToast("当前页尚未渲染完成");
    const merged = document.createElement("canvas");
    merged.width = renderCv.width;
    merged.height = renderCv.height;
    const ctx = merged.getContext("2d");
    ctx.drawImage(renderCv, 0, 0);
    ctx.drawImage(inkCv, 0, 0, merged.width, merged.height);
    const a = document.createElement("a");
    a.href = merged.toDataURL("image/png");
    a.download = `${curTitle}_第${activePageNum}页批注.png`;
    a.click();
    showToast(`已导出第 ${activePageNum} 页带批注图片`);
  });

  // 工具状态
  let tool = "browse";
  const inkCanvases = new Map(); // pageNum -> { canvas, ctx, history: [] }
  let activePageNum = 1;

  const setTool = t => {
    tool = t;
    ov.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("pri", b.dataset.tool === t));
    for (const { canvas } of inkCanvases.values()) {
      canvas.classList.toggle("is-browse", t === "browse");
    }
  };
  ov.querySelectorAll("[data-tool]").forEach(b => b.addEventListener("click", () => setTool(b.dataset.tool)));

  const savePageInk = pageNum => {
    const entry = inkCanvases.get(pageNum);
    if (!entry) return;
    try {
      const dataUrl = entry.canvas.toDataURL("image/png");
      idbPut("pdf_notes", { key: `ink::${key}::p${pageNum}`, dataUrl, updatedAt: Date.now() });
    } catch (_) {}
  };

  ov.querySelector("#btnPdfUndo").addEventListener("click", () => {
    const entry = inkCanvases.get(activePageNum);
    if (!entry || !entry.history.length) return showToast("当前页无可撤销笔迹");
    const prev = entry.history.pop();
    entry.ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
    if (prev) entry.ctx.putImageData(prev, 0, 0);
    savePageInk(activePageNum);
  });

  ov.querySelector("#btnPdfClearPage").addEventListener("click", () => {
    const entry = inkCanvases.get(activePageNum);
    if (!entry) return;
    entry.history.push(entry.ctx.getImageData(0, 0, entry.canvas.width, entry.canvas.height));
    entry.ctx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
    savePageInk(activePageNum);
    showToast(`已清空第 ${activePageNum} 页批注`);
  });

  // 9 档丝滑自动滚动播放（浮点像素累加器，彻底修复 0.1x / 0.2x 与高刷屏下子像素被截断不动的问题）
  let scrolling = false, rafId = 0, lastTs = 0, scrollPos = 0, closed = false;
  const stopScroll = () => {
    scrolling = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    playBtn.textContent = "▶ 自动滚动";
  };
  const stepScroll = ts => {
    if (!scrolling || closed) return;
    if (!lastTs) { lastTs = ts; scrollPos = area.scrollTop; }
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    const spd = Number(spdSel.value) || 1.0;
    scrollPos += spd * 48 * dt;
    const nextTop = Math.floor(scrollPos);
    if (nextTop !== area.scrollTop) area.scrollTop = nextTop;
    if (area.scrollTop + area.clientHeight >= area.scrollHeight - 2) { stopScroll(); return; }
    rafId = requestAnimationFrame(stepScroll);
  };
  const toggleScroll = () => {
    if (scrolling) stopScroll();
    else {
      scrolling = true;
      lastTs = 0;
      scrollPos = area.scrollTop;
      playBtn.textContent = "⏸ 暂停滚动";
      rafId = requestAnimationFrame(stepScroll);
    }
  };
  playBtn.addEventListener("click", toggleScroll);
  spdSel.addEventListener("change", () => lsSet("kaoyan28_pdf_scroll_speed", Number(spdSel.value) || 1.0));
  area.addEventListener("wheel", () => { if (scrolling) stopScroll(); }, { passive: true });
  area.addEventListener("touchstart", () => { if (scrolling) stopScroll(); }, { passive: true });

  // 追踪当前页码并持久化阅读进度
  area.addEventListener("scroll", () => {
    if (offlineTextMode) return;
    const wraps = area.querySelectorAll(".pdf-page-wrap");
    const mid = area.scrollTop + area.clientHeight * 0.35;
    for (const w of wraps) {
      if (w.offsetTop <= mid && w.offsetTop + w.offsetHeight >= mid) {
        const pn = Number(w.dataset.page);
        if (pn !== activePageNum) {
          activePageNum = pn;
          updatePageBadge(pn);
          const map = lsGet("kaoyan28_pdf_progress_v2", {});
          map[key] = pn;
          lsSet("kaoyan28_pdf_progress_v2", map);
        }
        break;
      }
    }
  }, { passive: true });

  let loadTask = null;
  let observer = null;
  let loadSeq = 0;
  const cetAudio = ov.querySelector("#cetAudio");
  const close = () => {
    if (closed) return;
    closed = true;
    loadSeq++;
    flushScratch();
    if (cetAudio) {
      cetAudio.pause();
      cetAudio.removeAttribute("src");
      cetAudio.load();
    }
    window.removeEventListener("cet-expired", close);
    observer?.disconnect();
    loadTask?.destroy().catch(() => {});
    stopScroll();
    unmount();
    document.removeEventListener("keydown", onKey);
  };
  const onKey = e => {
    if (e.key === "Escape" && !ov.nextElementSibling) close();
    else if (e.code === "Space" && !ov.nextElementSibling && !e.target?.closest?.("button, a, input, textarea, select, summary, [contenteditable]")) {
      e.preventDefault();
      toggleScroll();
    }
  };
  document.addEventListener("keydown", onKey);
  ov.querySelector("#btnPdfClose").addEventListener("click", close);

  // 离线高清词表兜底/快捷视图（直接从已缓存 vocabulary.json 渲染，0ms 秒开）
  const renderOfflineVocabView = async (highlightWord = "") => {
    stopScroll();
    observer?.disconnect();
    loadTask?.destroy().catch(() => {});
    offlineTextMode = true;
    area.innerHTML = `<div class="pdf-offline-sheet"><div class="card-sub" style="text-align:center;padding:24px">正在载入离线词表…</div></div>`;
    try {
      const data = await ensureVocabData();
      if (closed) return;
      let targetUnits = [];
      if (curVocabNav?.kind === "day" && curVocabNav.dayNo) {
        const st = (curVocabNav.dayNo - 1) * 4;
        targetUnits = data.units.slice(st, st + 4);
      } else if (curVocabNav?.kind === "unit" && curVocabNav.unitNo) {
        const u = data.units[curVocabNav.unitNo - 1];
        if (u) targetUnits = [u];
      } else if (curVocabNav?.kind === "category" && curVocabNav.catId && curVocabNav.catId !== "all") {
        targetUnits = data.units.filter(u => u.category === curVocabNav.catId);
      } else {
        targetUnits = data.units.slice(0, 12);
      }
      const totalW = targetUnits.reduce((s, u) => s + (u.words?.length || 0), 0);
      infoEl.textContent = `离线词表 · ${targetUnits.length} 单元 / ${totalW} 词`;
      area.innerHTML = `
        <div class="pdf-offline-sheet">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <div>
              <strong style="font-size:15px;color:var(--text-strong)">📖 ${esc(curTitle)}（离线高清词表模式）</strong>
              <div class="card-sub">共 ${targetUnits.length} 个单元 · ${totalW} 词 · 支持直接自动滚动背诵与点击朗读</div>
            </div>
            <button type="button" class="btn sm pri" id="btnBackToPdfMode">📄 切回原版 PDF 视图</button>
          </div>
          ${targetUnits.map(u => `
            <div>
              <div class="pdf-offline-unit-hd">
                <span>Unit ${u.number} · ${esc(u.label)}（${u.words.length} 词）</span>
                <span class="card-sub">${esc(u.source || "")}</span>
              </div>
              <div>
                ${u.words.map((w, idx) => `
                  <div class="pdf-offline-word-row" ${highlightWord && w.word.toLowerCase() === highlightWord.toLowerCase() ? 'style="background:rgba(245,158,11,0.18);border-radius:8px"' : ""}>
                    <strong style="color:var(--text-strong)">${idx + 1}. ${esc(w.word)}</strong>
                    <span>${esc(w.meaning_zh)}</span>
                    <button type="button" class="btn sm ghost" data-off-speak="${esc(w.word)}">🔊</button>
                  </div>
                `).join("")}
              </div>
            </div>
          `).join("")}
        </div>
      `;
      area.querySelector("#btnBackToPdfMode")?.addEventListener("click", () => loadCurrentPdf());
      area.querySelectorAll("[data-off-speak]").forEach(b => b.addEventListener("click", () => speakWord(b.dataset.offSpeak)));
      area.scrollTop = 0;
    } catch (e) {
      area.innerHTML = `<div class="card" style="max-width:420px;margin:40px auto;text-align:center">词表载入失败：${esc(e?.message || "")}</div>`;
    }
  };

  // 渲染 PDF 页面并挂载透明手写批注层（整包下载+3次重试+防Range断链+自动无Worker兜底）
  const loadCurrentPdf = async () => {
    const seq = ++loadSeq;
    stopScroll();
    offlineTextMode = false;
    observer?.disconnect();
    loadTask?.destroy().catch(() => {});
    inkCanvases.clear();
    totalPages = 0;
    activePageNum = 1;
    titleEl.textContent = curTitle;
    if (dlLink) {
      dlLink.href = curSrc || "#";
      dlLink.classList.toggle("hidden", !curSrc);
    }
    infoEl.textContent = "加载中…";
    area.innerHTML = `<div class="card" style="margin:36px auto;padding:24px 32px;text-align:center">⏳ 正在载入「${esc(curTitle)}」…</div>`;

    try {
      const pdfjs = await ensurePdfJsReady();
      if (closed || seq !== loadSeq) return;
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = "./assets/vendor/pdf.worker.min.js";
      }
      let bytes;
      if (curBlob) {
        bytes = new Uint8Array(await curBlob.arrayBuffer());
      } else {
        bytes = await fetchPdfBytesWithRetry(curSrc, msg => {
          if (!closed && seq === loadSeq) infoEl.textContent = msg;
        }, () => closed || seq !== loadSeq);
      }
      if (!bytes || closed || seq !== loadSeq) return;

      infoEl.textContent = "解析页面中…";
      let pdf;
      try {
        loadTask = pdfjs.getDocument({ data: bytes.slice(), disableRange: true, disableStream: true });
        pdf = await loadTask.promise;
      } catch (_) {
        if (closed || seq !== loadSeq) return;
        loadTask = pdfjs.getDocument({ data: bytes.slice(), disableRange: true, disableStream: true, disableWorker: true });
        pdf = await loadTask.promise;
      }
      if (closed || seq !== loadSeq) return;

      totalPages = pdf.numPages;
      const lastPage = getLastPage();
      activePageNum = Math.min(totalPages, Math.max(1, lastPage));
      jumpInput.max = String(totalPages);
      updatePageBadge(activePageNum, lastPage > 1 ? " · 已续读" : "");
      area.innerHTML = "";

      const maxW = Math.min(920, (area.clientWidth || 860) - 36);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const firstPage = await pdf.getPage(1);
      if (closed || seq !== loadSeq) return;
      const firstSize = firstPage.getViewport({ scale: 1 });

      async function renderPage(wrap) {
        const num = Number(wrap.dataset.page);
        if (closed || seq !== loadSeq) return;
        const page = await pdf.getPage(num);
        if (closed || seq !== loadSeq) return;
        const vp0 = page.getViewport({ scale: 1 });
        const scale = maxW / vp0.width;
        const cssW = Math.floor(vp0.width * scale);
        const cssH = Math.floor(vp0.height * scale);
        const vp = page.getViewport({ scale: scale * dpr });

        wrap.style.width = cssW + "px";
        wrap.style.height = cssH + "px";

        const renderCv = document.createElement("canvas");
        renderCv.className = "pdf-render";
        renderCv.width = Math.floor(vp.width);
        renderCv.height = Math.floor(vp.height);
        renderCv.style.width = cssW + "px";
        renderCv.style.height = cssH + "px";

        const inkCv = document.createElement("canvas");
        inkCv.className = "pdf-ink" + (tool === "browse" ? " is-browse" : "");
        inkCv.width = cssW * dpr;
        inkCv.height = cssH * dpr;
        inkCv.style.width = cssW + "px";
        inkCv.style.height = cssH + "px";
        const inkCtx = inkCv.getContext("2d");
        inkCtx.scale(dpr, dpr);

        wrap.appendChild(renderCv);
        wrap.appendChild(inkCv);

        const entry = { canvas: inkCv, ctx: inkCtx, history: [] };
        inkCanvases.set(num, entry);

        const savedInk = await getNote("ink::", `::p${num}`);
        if (savedInk?.dataUrl) {
          const img = new Image();
          img.onload = () => inkCtx.drawImage(img, 0, 0, cssW, cssH);
          img.src = savedInk.dataUrl;
        }

        let drawing = false;
        const getPos = ev => {
          const r = inkCv.getBoundingClientRect();
          return [(ev.clientX - r.left) * cssW / r.width, (ev.clientY - r.top) * cssH / r.height];
        };
        inkCv.addEventListener("pointerdown", ev => {
          if (tool === "browse") return;
          activePageNum = num;
          drawing = true;
          inkCv.setPointerCapture(ev.pointerId);
          entry.history.push(inkCtx.getImageData(0, 0, inkCv.width, inkCv.height));
          if (entry.history.length > 20) entry.history.shift();
          const [x, y] = getPos(ev);
          inkCtx.beginPath();
          inkCtx.moveTo(x, y);
          inkCtx.lineCap = "round";
          inkCtx.lineJoin = "round";
          if (tool === "pen") {
            inkCtx.globalCompositeOperation = "source-over";
            inkCtx.strokeStyle = "#dc2626";
            inkCtx.lineWidth = 2.2;
          } else if (tool === "hl") {
            inkCtx.globalCompositeOperation = "source-over";
            inkCtx.strokeStyle = "rgba(250, 204, 21, 0.36)";
            inkCtx.lineWidth = 14;
          } else if (tool === "eraser") {
            inkCtx.globalCompositeOperation = "destination-out";
            inkCtx.lineWidth = 18;
          }
        });
        inkCv.addEventListener("pointermove", ev => {
          if (!drawing) return;
          const [x, y] = getPos(ev);
          inkCtx.lineTo(x, y);
          inkCtx.stroke();
        });
        const endDraw = () => {
          if (!drawing) return;
          drawing = false;
          inkCtx.closePath();
          inkCtx.globalCompositeOperation = "source-over";
          savePageInk(num);
        };
        inkCv.addEventListener("pointerup", endDraw);
        inkCv.addEventListener("pointercancel", endDraw);

        await page.render({ canvasContext: renderCv.getContext("2d"), viewport: vp }).promise;
      }

      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || closed || seq !== loadSeq) continue;
          observer.unobserve(entry.target);
          renderPage(entry.target).catch(() => {
            if (!closed && seq === loadSeq) entry.target.textContent = "此页加载失败，请点顶部重试或重新打开。";
          });
        }
      }, { root: area, rootMargin: "500px 0px" });

      for (let num = 1; num <= pdf.numPages; num++) {
        const wrap = document.createElement("div");
        wrap.className = "pdf-page-wrap";
        wrap.dataset.page = String(num);
        wrap.style.width = maxW + "px";
        wrap.style.height = Math.floor(maxW * firstSize.height / firstSize.width) + "px";
        wrap.style.zoom = zoom;
        area.appendChild(wrap);
        observer.observe(wrap);
      }
      if (activePageNum > 1) {
        area.querySelector(`[data-page="${activePageNum}"]`)?.scrollIntoView({ block: "start" });
      }
    } catch (err) {
      if (closed || seq !== loadSeq) return;
      infoEl.textContent = "PDF 加载失败";
      area.innerHTML = `
        <div class="card" role="status" style="max-width:480px;margin:40px auto;text-align:center;display:flex;flex-direction:column;gap:12px;align-items:center">
          <strong>站内 PDF 暂时无法加载</strong>
          <div class="card-sub">原因：${esc(err?.message || "网络超时或连接中断")}。可直接重试、切换单单元小文件，或切换离线词表模式。</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
            <button type="button" class="btn sm pri" id="btnRetryPdfLoad">🔄 重新加载 PDF</button>
            ${curVocabNav ? `<button type="button" class="btn sm ok" id="btnPdfFallbackOffline">📖 切换离线高清词表</button>` : ""}
            ${curSrc ? `<a class="btn sm" href="${esc(curSrc)}" download>⬇️ 下载原文件</a>` : ""}
          </div>
        </div>
      `;
      area.querySelector("#btnRetryPdfLoad")?.addEventListener("click", () => loadCurrentPdf());
      area.querySelector("#btnPdfFallbackOffline")?.addEventListener("click", () => renderOfflineVocabView());
    }
  };

  if (cetStudy) window.addEventListener("cet-expired", close);
  if (cetAudio) {
    const questions = ov.querySelector("#cetQuestions");
    const transcript = ov.querySelector("#cetTranscript");
    cetAudio.addEventListener("error", () => ov.querySelector("#cetAudioError").classList.remove("hidden"));
    const showPart = review => {
      const next = review ? cetStudy.review : cetStudy.pdf;
      if (next === curSrc) return;
      flushScratch();
      curSrc = next;
      curTitle = cetStudy.title + (review ? " · 原文与解析" : " · 练习题");
      key = `cet-${cetStudy.id}${review ? "::transcript" : ""}`;
      questions.setAttribute("aria-pressed", String(!review));
      transcript.setAttribute("aria-pressed", String(review));
      questions.classList.toggle("pri", !review);
      transcript.classList.toggle("pri", review);
      loadScratchForKey();
      loadCurrentPdf();
    };
    questions.addEventListener("click", () => showPart(false));
    transcript.addEventListener("click", () => showPart(true));
  }

  // 词库 PDF 专属分类 / Day / 单元筛选与搜词速跳栏
  const switchVocabTarget = (next) => {
    flushScratch();
    curSrc = next.src;
    curBlob = null;
    curTitle = next.title;
    key = next.pdfKey;
    curLegacyKey = next.legacyPdfKey || "";
    curVocabNav = { ...curVocabNav, ...next.nav };
    syncPdfTheme();
    loadScratchForKey();
    renderVocabBar();
    loadCurrentPdf();
  };

  let vocabBarCat = curVocabNav?.catId || "all";
  let vocabSearchQ = "";
  const renderVocabBar = () => {
    if (!curVocabNav || !vocabBar) return;
    const catMeta = VOCAB_CAT_META.find(c => c.id === vocabBarCat) || VOCAB_CAT_META[0];
    const [uMin, uMax] = catMeta.range;
    const activeDay = curVocabNav.kind === "day" ? curVocabNav.dayNo : 0;
    const activeUnit = curVocabNav.kind === "unit" ? curVocabNav.unitNo : 0;
    const todayDayNo = curVocabNav.todayDayNo || 0;
    const quickDay = activeDay || todayDayNo;

    vocabBar.innerHTML = `
      <div class="pdf-vocab-row">
        <span style="font-size:12px;font-weight:800;color:var(--text-muted)">分类筛选</span>
        <div class="pill-tabs">
          ${VOCAB_CAT_META.map(c => {
            const isAct = (curVocabNav.kind === "category" && curVocabNav.catId === c.id) || (curVocabNav.kind === "all" && c.id === "all");
            return `<button type="button" class="pill-tab ${isAct ? "is-active" : ""}" data-pvcat="${c.id}">${c.label}${c.id !== "all" ? ` (U${c.range[0]}-${c.range[1]})` : ""}</button>`;
          }).join("")}
        </div>
        <button type="button" class="btn sm soft" id="btnPdfVocabOffline" style="margin-left:auto" title="秒开离线词表视图，不依赖网络">📖 离线词表</button>
      </div>
      <div class="pdf-vocab-row">
        <select id="selPdfVocabDay" class="select" style="padding:4px 8px;font-size:12px">
          <option value="">📅 按 Day 1–40（四单元）直达…</option>
          ${Array.from({ length: 40 }, (_, i) => {
            const d = i + 1;
            const s = i * 4 + 1;
            return `<option value="${d}" ${activeDay === d ? "selected" : ""}>Day ${d}（单元 ${s}–${s + 3}）${todayDayNo === d ? " · 今日" : ""}</option>`;
          }).join("")}
        </select>
        <select id="selPdfVocabUnit" class="select" style="padding:4px 8px;font-size:12px">
          <option value="">📘 按单元直达（${catMeta.label} U${uMin}–U${uMax}）…</option>
          ${Array.from({ length: uMax - uMin + 1 }, (_, i) => {
            const u = uMin + i;
            return `<option value="${u}" ${activeUnit === u ? "selected" : ""}>Unit ${u}（单单元秒开）</option>`;
          }).join("")}
        </select>
        ${quickDay ? `
          <div style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap">
            <span class="card-sub" style="font-size:11.5px">Day ${quickDay}:</span>
            <button type="button" class="btn sm ${activeDay === quickDay ? "pri" : ""}" data-pvday="${quickDay}">4单元合集</button>
            ${[0, 1, 2, 3].map(off => {
              const u = (quickDay - 1) * 4 + 1 + off;
              return `<button type="button" class="btn sm ${activeUnit === u ? "pri" : ""}" data-pvunit="${u}">U${u}</button>`;
            }).join("")}
          </div>
        ` : ""}
        <input id="inpPdfVocabFind" class="input" style="flex:1;min-width:170px;padding:4px 10px;font-size:12px" placeholder="🔍 搜词直达对应单元 PDF（英文/中文）…" value="${esc(vocabSearchQ)}" />
      </div>
      <div id="pdfVocabHits" class="pdf-vocab-hits hidden"></div>
    `;

    vocabBar.querySelectorAll("[data-pvcat]").forEach(btn => btn.addEventListener("click", () => {
      const cid = btn.dataset.pvcat;
      vocabBarCat = cid;
      const cm = VOCAB_CAT_META.find(x => x.id === cid) || VOCAB_CAT_META[0];
      if (cid === "all") {
        switchVocabTarget({
          src: "./assets/study/vocabulary/all.pdf",
          title: "6026 全库重点 PDF",
          pdfKey: "vocab_all",
          nav: { kind: "all", catId: "all", dayNo: 0, unitNo: 0 }
        });
      } else {
        switchVocabTarget({
          src: `./assets/study/vocabulary/${cm.file}`,
          title: `${cm.label}（Unit ${cm.range[0]}–${cm.range[1]}）单词 PDF`,
          pdfKey: `vocab_category_${cid}`,
          nav: { kind: "category", catId: cid, dayNo: 0, unitNo: 0 }
        });
      }
    }));

    const openDay = d => {
      const first = (d - 1) * 4 + 1;
      switchVocabTarget({
        src: `./assets/study/vocabulary/day-${d}.pdf`,
        title: `Day ${d}（单元 ${first}–${first + 3}）重点单词 PDF`,
        pdfKey: `vocab_day_${d}`,
        nav: { kind: "day", dayNo: d, unitNo: 0 }
      });
    };
    const openUnit = u => {
      const cat = VOCAB_CAT_META.find(c => c.id !== "all" && u >= c.range[0] && u <= c.range[1]);
      if (cat) vocabBarCat = cat.id;
      switchVocabTarget({
        src: `./assets/study/vocabulary/unit-${u}.pdf`,
        title: `Unit ${u}${cat ? ` · ${cat.label}` : ""} 单词 PDF`,
        pdfKey: `vocab_unit_${u}`,
        nav: { kind: "unit", unitNo: u, dayNo: Math.ceil(u / 4), catId: cat?.id || "all" }
      });
    };

    vocabBar.querySelector("#selPdfVocabDay")?.addEventListener("change", e => {
      const d = Number(e.target.value);
      if (d >= 1 && d <= 40) openDay(d);
    });
    vocabBar.querySelector("#selPdfVocabUnit")?.addEventListener("change", e => {
      const u = Number(e.target.value);
      if (u >= 1 && u <= 160) openUnit(u);
    });
    vocabBar.querySelectorAll("[data-pvday]").forEach(b => b.addEventListener("click", () => openDay(Number(b.dataset.pvday))));
    vocabBar.querySelectorAll("[data-pvunit]").forEach(b => b.addEventListener("click", () => openUnit(Number(b.dataset.pvunit))));
    vocabBar.querySelector("#btnPdfVocabOffline")?.addEventListener("click", () => renderOfflineVocabView());

    const findInp = vocabBar.querySelector("#inpPdfVocabFind");
    const hitsBox = vocabBar.querySelector("#pdfVocabHits");
    const runFind = async () => {
      const q = findInp.value.trim().toLowerCase();
      vocabSearchQ = findInp.value;
      if (!q) { hitsBox.classList.add("hidden"); hitsBox.innerHTML = ""; return; }
      const data = await ensureVocabData();
      if (closed || !hitsBox.isConnected) return;
      const matches = [];
      for (const u of data.units) {
        for (const w of u.words) {
          if (w.word.toLowerCase().includes(q) || String(w.meaning_zh || "").toLowerCase().includes(q)) {
            matches.push({ word: w.word, meaning: w.meaning_zh, unit: u.number, label: u.label, day: Math.ceil(u.number / 4) });
            if (matches.length >= 12) break;
          }
        }
        if (matches.length >= 12) break;
      }
      hitsBox.classList.remove("hidden");
      hitsBox.innerHTML = matches.length ? matches.map(m => `
        <button type="button" class="btn sm soft" data-hit-unit="${m.unit}" title="${esc(m.meaning)}">
          <strong>${esc(m.word)}</strong>
          <span class="badge">${esc(m.label)} · U${m.unit}</span>
        </button>
      `).join("") : `<span class="card-sub">未在 6026 词库中找到「${esc(findInp.value.trim())}」</span>`;
      hitsBox.querySelectorAll("[data-hit-unit]").forEach(b => b.addEventListener("click", () => {
        vocabSearchQ = "";
        openUnit(Number(b.dataset.hitUnit));
      }));
    };
    findInp?.addEventListener("input", runFind);
    if (vocabSearchQ.trim()) runFind();
  };

  if (curVocabNav) renderVocabBar();
  loadCurrentPdf();
}
