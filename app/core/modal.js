/* 28考研全周期打卡 · 统一弹窗、Toast 与 站内 PDF 批注/9档自动滚动/右侧草稿分屏播放器 */
import { esc } from "./utils.js";
import { idbGet, idbPut, lsGet, lsSet } from "./storage.js";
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

/* ==================== 站内 PDF 批注 + 9 档滚动 + 阅读进度记忆 + 右侧草稿分屏 ==================== */
const SPEEDS = [0.1, 0.2, 0.4, 0.7, 1.0, 1.5, 2.0, 3.0, 4.0];

export async function openPdfReader({ src, blob = null, title = "PDF 阅读器", pdfKey = "", legacyPdfKey = "" }) {
  const key = pdfKey || (typeof src === "string" ? src.split("?")[0] : title);
  const savedSpeed = Number(lsGet("kaoyan28_pdf_scroll_speed", 1.0)) || 1.0;
  const progMap = lsGet("kaoyan28_pdf_progress_v2", {});
  const lastPage = Number(progMap[key] || (legacyPdfKey && progMap[legacyPdfKey]) || 1);
  const getNote = async (prefix, suffix = "") => {
    const note = await idbGet("pdf_notes", prefix + key + suffix);
    return note || (legacyPdfKey ? idbGet("pdf_notes", prefix + legacyPdfKey + suffix) : null);
  };

  const ov = document.createElement("div");
  ov.className = "pdf-overlay";
  ov.innerHTML = `
    <div class="pdf-bar">
      <div class="pdf-tools">
        <strong style="font-size:13.5px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(title)}</strong>
        <span id="pdfPageInfo" class="badge">加载中…</span>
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
        ${src ? `<a class="btn sm" href="${esc(src)}" download>⬇️ 下载</a>` : ""}
        <button type="button" class="btn sm danger" id="btnPdfClose">✕ 关闭</button>
      </div>
    </div>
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
  const unmount = mountDialog(ov, title, "#btnPdfClose");

  const area = ov.querySelector("#pdfScrollArea");
  const infoEl = ov.querySelector("#pdfPageInfo");
  const playBtn = ov.querySelector("#btnPdfPlay");
  let zoom = 1;
  let totalPages = 0;
  const updatePageBadge = (pn, suffix = "") => {
    if (!infoEl) return;
    infoEl.textContent = totalPages ? `第 ${pn} / ${totalPages} 页${suffix}` : "加载中…";
  };
  ov.querySelector("#selPdfZoom").addEventListener("change", e => {
    const active = area.querySelector(`[data-page="${activePageNum}"]`);
    zoom = Number(e.target.value);
    area.querySelectorAll(".pdf-page-wrap").forEach(page => { page.style.zoom = zoom; });
    if (active) active.scrollIntoView({ block: "start" });
  });
  const spdSel = ov.querySelector("#selPdfSpeed");
  const scratchPane = ov.querySelector("#pdfScratchPane");
  const scratchText = ov.querySelector("#pdfScratchText");

  // 载入右侧草稿文字
  getNote("scratch::").then(scratchRec => {
    if (ov.isConnected && !scratchText.value && scratchRec?.text) scratchText.value = scratchRec.text;
  });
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
      title: `${title} · 第 ${activePageNum} 页`,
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
    a.download = `${title}_第${activePageNum}页批注.png`;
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

  // 9 档自动滚动播放
  let scrolling = false, rafId = 0, lastTs = 0, closed = false;
  const stopScroll = () => {
    scrolling = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    playBtn.textContent = "▶ 自动滚动";
  };
  const stepScroll = ts => {
    if (!scrolling || closed) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    const spd = Number(spdSel.value) || 1.0;
    area.scrollTop += spd * 42 * dt;
    if (area.scrollTop + area.clientHeight >= area.scrollHeight - 2) { stopScroll(); return; }
    rafId = requestAnimationFrame(stepScroll);
  };
  const toggleScroll = () => {
    if (scrolling) stopScroll();
    else { scrolling = true; lastTs = 0; playBtn.textContent = "⏸ 暂停滚动"; rafId = requestAnimationFrame(stepScroll); }
  };
  playBtn.addEventListener("click", toggleScroll);
  spdSel.addEventListener("change", () => lsSet("kaoyan28_pdf_scroll_speed", Number(spdSel.value) || 1.0));
  area.addEventListener("wheel", () => { if (scrolling) stopScroll(); }, { passive: true });
  area.addEventListener("touchstart", () => { if (scrolling) stopScroll(); }, { passive: true });

  // 追踪当前页码并持久化阅读进度
  area.addEventListener("scroll", () => {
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

  let loadTask;
  let observer;
  const close = () => {
    closed = true;
    flushScratch();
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

  // 渲染 PDF 页面并挂载透明手写批注层
  try {
    if (!window.pdfjsLib) throw new Error("PDF 引擎未就绪");
    if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./assets/vendor/pdf.worker.min.js";
    }
    const loadArg = blob ? { data: await blob.arrayBuffer() } : src;
    loadTask = window.pdfjsLib.getDocument(loadArg);
    const pdf = await loadTask.promise;
    if (closed) return;
    totalPages = pdf.numPages;
    activePageNum = Math.min(totalPages, Math.max(1, lastPage));
    updatePageBadge(activePageNum, lastPage > 1 ? " · 已续读" : "");
    const maxW = Math.min(920, (area.clientWidth || 860) - 36);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const firstPage = await pdf.getPage(1);
    if (closed) return;
    const firstSize = firstPage.getViewport({ scale: 1 });
    async function renderPage(wrap) {
      const num = Number(wrap.dataset.page);
      if (closed) return;
      const page = await pdf.getPage(num);
      if (closed) return;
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

      // 恢复该页已保存的手写批注
      const savedInk = await getNote("ink::", `::p${num}`);
      if (savedInk?.dataUrl) {
        const img = new Image();
        img.onload = () => inkCtx.drawImage(img, 0, 0, cssW, cssH);
        img.src = savedInk.dataUrl;
      }

      // 绑定 Pointer 绘图事件（支持平板手写笔 / 触控 / 电脑鼠标）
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
        if (!entry.isIntersecting || closed) continue;
        observer.unobserve(entry.target);
        renderPage(entry.target).catch(() => {
          if (!closed) entry.target.textContent = "此页加载失败，请重新打开 PDF。";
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
    if (lastPage > 1) area.querySelector(`[data-page="${lastPage}"]`)?.scrollIntoView({ block: "start" });
  } catch (err) {
    if (closed) return;
    infoEl.textContent = "站内 PDF 加载失败";
    if (src) {
      area.innerHTML = `<div class="card" role="status">站内预览无法加载。请检查网络，或尝试直接下载文件。</div>`;
    } else {
      area.innerHTML = `<div class="card" style="max-width:420px;margin:40px auto;text-align:center">PDF 加载失败：${esc(err?.message || "未知错误")}</div>`;
    }
  }
}
