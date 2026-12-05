/* 28考研打卡 · v151 全能学习闭环套件
 * 视觉规范：100% 复用原站 .pn-* 多彩柔色卡片与原生边框，醒目特色提醒徽章，紧凑防拉长排版
 */
(function () {
  if (window.__V149_SUITE_LOADED__) return;
  window.__V149_SUITE_LOADED__ = true;

  /* ==================== 0. Native .pn-* Matched Styles & Compact Layout ==================== */
  const css = document.createElement("style");
  css.id = "v149-suite-css";
  css.textContent = [
    ".v149-btn{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:9px;font-size:11px;font-weight:700;border:1.5px solid #7DD3FC;background:#E8F4FF;color:#0369A1;cursor:pointer;transition:all .15s;white-space:nowrap}",
    ".v149-btn:hover{filter:brightness(.97);transform:translateY(-0.5px)}",
    ".v149-btn.coral{border-color:#FDBA9A;background:#FFF1EA;color:#C2410C}",
    ".v149-btn.violet{border-color:#C4B5FD;background:#F5EFFF;color:#6D28D9}",
    ".v149-btn.mint{border-color:#6EE7B7;background:#E7FBF1;color:#047857}",
    ".v149-btn.sakura{border-color:#F9A8D4;background:#FFF0F6;color:#BE185D}",
    ".v149-btn.amber-solid{border-color:#F59E0B;background:linear-gradient(135deg,#F59E0B,#EA580C);color:#FFFFFF;box-shadow:0 2px 8px rgba(234,88,12,.22)}",
    ".v149-btn.solid{border-color:#0284C7;background:linear-gradient(135deg,#0EA5E9,#0284C7);color:#FFFFFF}",
    "html.dark-mode .v149-btn{background:#0E2236;border-color:#0369A1;color:#7DD3FC}",
    "html.dark-mode .v149-btn.coral{background:#2B1810;border-color:#9A3412;color:#FDBA74}",
    "html.dark-mode .v149-btn.violet{background:#231A3B;border-color:#6D28D9;color:#C4B5FD}",
    "html.dark-mode .v149-btn.mint{background:#0B2A20;border-color:#047857;color:#6EE7B7}",
    /* Compact single-row footer inside Today Gate */
    ".v149-gate-foot{margin-top:8px;padding-top:7px;border-top:1px dashed rgba(14,116,144,.22);display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}",
    /* Distinctive alert badges */
    ".v149-alert-warn{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800;background:linear-gradient(90deg,#FFE4E6,#FFEDD5);border:1.5px solid #FB7185;color:#BE123C;box-shadow:0 1px 4px rgba(225,29,72,.14)}",
    ".v149-alert-ok{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#E7FBF1;border:1px solid #6EE7B7;color:#047857}",
    ".v149-alert-dot{width:7px;height:7px;border-radius:999px;background:#E11D48;box-shadow:0 0 0 3px rgba(225,29,72,.22)}",
    /* Native modal shell */
    ".v149-modal-bg{position:fixed;inset:0;z-index:120;background:rgba(15,23,42,.50);backdrop-filter:blur(3px);display:none;align-items:center;justify-content:center;padding:12px}",
    ".v149-modal-bg.open{display:flex}",
    ".v149-modal-shell{background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,.26);width:min(820px,100%);max-height:86vh;display:flex;flex-direction:column;overflow:hidden}",
    "html.dark-mode .v149-modal-shell{background:#0F172A;border-color:#334155;color:#E2E8F0}",
    ".v149-modal-head{padding:12px 18px;background:linear-gradient(135deg,#78350F,#9A3412);color:#FFFFFF;display:flex;align-items:center;justify-content:space-between;gap:12px}",
    ".v149-modal-head h3{margin:0;font-size:14px;font-weight:700;display:flex;align-items:center;gap:6px}",
    ".v149-modal-close{border:none;background:rgba(255,255,255,.14);color:#FFFFFF;padding:3px 9px;border-radius:8px;cursor:pointer;font-size:13px;font-weight:700}",
    ".v149-modal-bar{padding:9px 16px;border-bottom:1.5px solid #E2E8F0;background:#F8FAFC;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}",
    "html.dark-mode .v149-modal-bar{background:#1E293B;border-color:#334155}",
    ".v149-modal-body{padding:12px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:9px}",
    ".v149-modal-foot{padding:10px 16px;border-top:1.5px solid #E2E8F0;background:#F8FAFC;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}",
    "html.dark-mode .v149-modal-foot{background:#1E293B;border-color:#334155}",
    /* Multi-pastel flashcards using native --pn-* vars */
    ".v149-fc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:9px}",
    ".v149-fc-card{border:1.5px solid var(--pn-bd,#7DD3FC);border-radius:14px;padding:9px 11px;background:var(--pn-bg,#E8F4FF);display:flex;flex-direction:column;gap:5px}",
    ".v149-fc-ans{padding:6px 8px;border-radius:9px;background:var(--pn-in,#FFFFFF);border:1px dashed var(--pn-bd,#7DD3FC);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;color:#0F172A;cursor:pointer;user-select:none;transition:filter .16s}",
    "html.dark-mode .v149-fc-ans{color:#F1F5F9}",
    ".v149-fc-ans.is-masked{filter:blur(6px);opacity:.78}",
    /* Horizontal compact strip for Review snapshots (saves vertical height!) */
    ".v149-hstrip{display:flex;gap:8px;overflow-x:auto;padding:6px 2px 2px;scrollbar-width:thin}",
    ".v149-thumb{position:relative;flex:0 0 132px;border:1.5px solid var(--pn-bd,#6EE7B7);border-radius:12px;overflow:hidden;background:#FFFFFF;cursor:pointer}",
    ".v149-thumb img{width:100%;height:78px;object-fit:cover;display:block}",
    ".v149-thumb-cap{font-size:10.5px;padding:3px 6px;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:#F8FAFC}",
    ".v149-thumb-del{position:absolute;top:4px;right:4px;width:20px;height:20px;border-radius:999px;border:none;background:rgba(15,23,42,.68);color:#FFFFFF;font-size:11px;cursor:pointer;display:flex;align-items:center;justify-content:center}",
    /* Compact mistake wall grid */
    ".v149-mgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(136px,1fr));gap:8px;max-height:220px;overflow-y:auto;padding-right:2px}",
    ".v149-annot-stage{position:relative;width:100%;max-height:52vh;overflow:auto;border:1.5px solid #CBD5E1;border-radius:12px;background:#F1F5F9;display:flex;justify-content:center;align-items:center;touch-action:none}",
    ".v149-annot-canvas{max-width:100%;height:auto;display:block;touch-action:none;cursor:crosshair}",
    ".v149-postpone-row{display:grid;grid-template-columns:22px 1.25fr 122px 128px auto;gap:8px;align-items:center;padding:8px 10px;border:1.5px solid var(--pn-bd,#BAE6FD);border-radius:14px;background:var(--pn-bg,#F0F9FF)}",
    ".v149-postpone-row.is-cf{border-color:#FB7185;border-left:4px solid #E11D48;background:#FFF1F2}",
    "html.dark-mode .v149-postpone-row.is-cf{background:#2B1218;border-color:#E11D48}",
    "@media(max-width:680px){.v149-postpone-row{grid-template-columns:22px 1fr;gap:6px}}"
  ].join("\n");
  document.head.appendChild(css);

  function toast(msg) {
    try { if (typeof showToast === "function") showToast(msg); } catch (e) {}
  }
  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function getSelectedIso() {
    try { return (typeof appState !== "undefined" && appState && appState.selectedDate) || new Date().toISOString().slice(0, 10); } catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function addDaysIso(iso, delta) {
    const d = new Date(iso + "T00:00:00");
    d.setDate(d.getDate() + delta);
    const p2 = n => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
  }

  /* ==================== 1. IndexedDB Media Store ==================== */
  const DB_NAME = "kaoyan28_media_v149";
  const STORE = "images";
  let dbPromise = null;
  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (e) { reject(e); }
    });
    return dbPromise;
  }
  async function idbPut(rec) {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(rec);
      tx.oncomplete = () => res(rec.id);
      tx.onerror = () => rej(tx.error);
    });
  }
  async function idbGetAll() {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
  }
  async function idbDelete(id) {
    const db = await openDB();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }

  function compressDataUrl(dataUrl, maxW, quality) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, (maxW || 1280) / Math.max(1, img.width));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const cx = c.getContext("2d");
        cx.fillStyle = "#ffffff";
        cx.fillRect(0, 0, c.width, c.height);
        cx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", quality || 0.84));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  /* ==================== 2. Review Strip (Mint) & Compact Collapsible Mistake Wall (Coral) ==================== */
  let cachedMedia = [];
  let mistakeFilter = "全部";

  async function refreshMediaCache() {
    try {
      cachedMedia = (await idbGetAll()).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    } catch (e) { cachedMedia = []; }
    renderReviewGallery();
    renderMistakePhotoWall();
  }

  async function saveMediaItem(kind, title, subject, note, dataUrl, dateStr) {
    const compressed = await compressDataUrl(dataUrl, 1360, 0.85);
    const rec = {
      id: "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      kind: kind,
      date: dateStr || getSelectedIso(),
      subject: subject || ((typeof appState !== "undefined" && appState && appState.activeReviewSubject) || "西大844信号"),
      title: title || (kind === "review" ? "绘图/草稿附图" : "错题拍图"),
      note: note || "",
      dataUrl: compressed,
      ts: Date.now()
    };
    await idbPut(rec);
    await refreshMediaCache();
    return rec;
  }

  window.addEventListener("message", async function (e) {
    const d = e && e.data;
    if (!d || d.type !== "v149-save-snapshot" || !d.dataUrl) return;
    const kind = d.target === "mistake" ? "mistake" : "review";
    await saveMediaItem(kind, d.title || "绘图台快照", (typeof appState !== "undefined" && appState && appState.activeReviewSubject) || "西大844信号", "", d.dataUrl, getSelectedIso());
    toast(kind === "mistake" ? "✅ 已存入「错题拍图批注」" : "✅ 已附图到今日复盘（" + getSelectedIso() + "）");
  });

  // Compact horizontal Mint strip inside Today's inline review panel (adds almost zero vertical height)
  function renderReviewGallery() {
    const anchor = document.getElementById("revFiles-methods");
    if (!anchor) return;
    let box = document.getElementById("v149RevGalleryBox");
    if (!box) {
      box = document.createElement("div");
      box.id = "v149RevGalleryBox";
      box.className = "mt-2.5 rounded-xl border px-3 py-2 pn-mint";
      box.style.background = "var(--pn-bg)";
      box.style.borderColor = "var(--pn-bd)";
      anchor.parentNode.appendChild(box);
    }
    const day = getSelectedIso();
    const list = cachedMedia.filter(m => m.kind === "review" && m.date === day);
    box.innerHTML =
      '<div class="flex items-center justify-between gap-2 flex-wrap">' +
      '<span class="text-[11.5px] font-bold" style="color:var(--pn-ttl)">📎 今日复盘附图（' + list.length + ' 张）</span>' +
      '<label class="v149-btn mint">📷 本地添图<input type="file" accept="image/*" class="hidden" id="v149RevFileInp"></label>' +
      '</div>' +
      (list.length
        ? '<div class="v149-hstrip">' + list.map(m =>
            '<div class="v149-thumb" data-v149-open="' + m.id + '">' +
            '<img src="' + m.dataUrl + '" alt="">' +
            '<div class="v149-thumb-cap">' + esc(m.title) + '</div>' +
            '<button type="button" class="v149-thumb-del" data-v149-del="' + m.id + '" title="删除">×</button>' +
            '</div>'
          ).join("") + '</div>'
        : '');

    const fi = document.getElementById("v149RevFileInp");
    if (fi) fi.onchange = () => {
      const f = fi.files && fi.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = async () => {
        await saveMediaItem("review", f.name.replace(/\.[^.]+$/, ""), (appState && appState.activeReviewSubject) || "考研数学", "", r.result, day);
        toast("✅ 已添加到今日复盘附图");
      };
      r.readAsDataURL(f);
    };
  }

  // Compact collapsible Coral card in #view-review (native .pn .pn-coral border & tint, never stretches page!)
  function renderMistakePhotoWall() {
    const viewRev = document.getElementById("view-review");
    if (!viewRev) return;
    let wall = document.getElementById("v149MistakeWall");
    const wasOpen = wall ? wall.open : false;
    if (!wall) {
      wall = document.createElement("details");
      wall.id = "v149MistakeWall";
      wall.className = "pn pn-coral rounded-2xl border p-3.5 sm:p-4 shadow-sm";
      wall.style.background = "var(--pn-bg)";
      wall.style.borderColor = "var(--pn-bd)";
      viewRev.insertBefore(wall, viewRev.firstChild);
    }
    const allM = cachedMedia.filter(m => m.kind === "mistake");
    wall.open = wasOpen || allM.length > 0;
    const subs = ["全部", "考研数学", "西大844信号", "英语", "本科数电", "考研政治"];
    const shown = mistakeFilter === "全部" ? allM : allM.filter(m => m.subject === mistakeFilter);

    wall.innerHTML =
      '<summary class="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none list-none">' +
      '<div class="flex items-center gap-2">' +
      '<span class="text-sm font-bold" style="color:var(--pn-ttl)">📸 错题拍图与红笔批注</span>' +
      '<span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/80" style="color:var(--pn-ttl);border:1px solid var(--pn-bd)">' + allM.length + ' 题</span>' +
      '</div>' +
      '<span class="text-[11px]" style="color:var(--pn-ttl)">展开/收起 ▾</span>' +
      '</summary>' +
      '<div class="mt-3 space-y-2.5">' +
      '<div class="flex flex-wrap items-center justify-between gap-2">' +
      '<div class="flex flex-wrap gap-1.5">' +
      subs.map(s => '<button type="button" data-v149-mf="' + s + '" class="px-2 py-0.5 rounded-lg text-[11px] font-bold border transition ' + (mistakeFilter === s ? 'text-white' : 'bg-white/90') + '" style="' + (mistakeFilter === s ? 'background:#C2410C;border-color:#C2410C' : 'border-color:var(--pn-bd);color:var(--pn-ttl)') + '">' + s + '</button>').join("") +
      '</div>' +
      '<div class="flex flex-wrap items-center gap-1.5">' +
      '<select id="v149MSub" class="rounded-lg border px-2 py-1 text-[11px] bg-white font-semibold" style="border-color:var(--pn-bd);color:var(--pn-ttl)">' +
      subs.slice(1).map(s => '<option value="' + s + '">' + s + '</option>').join("") +
      '</select>' +
      '<label class="v149-btn coral">📷 拍照/选图<input type="file" accept="image/*" class="hidden" id="v149MFileInp"></label>' +
      '<button type="button" id="v149MPasteBtn" class="v149-btn sakura">📋 粘贴截图</button>' +
      '<button type="button" id="v149OpenFcFromRev" class="v149-btn violet">🃏 公式抽背</button>' +
      '</div></div>' +
      (shown.length
        ? '<div class="v149-mgrid">' + shown.map(m =>
            '<div class="v149-thumb" style="flex:auto;border-color:var(--pn-bd)" data-v149-open="' + m.id + '">' +
            '<img src="' + m.dataUrl + '" alt="" style="height:96px">' +
            '<div class="v149-thumb-cap"><b>[' + esc(m.subject) + ']</b> ' + esc(m.note || m.title) + '</div>' +
            '<button type="button" class="v149-thumb-del" data-v149-del="' + m.id + '" title="删除">×</button>' +
            '</div>'
          ).join("") + '</div>'
        : '<div class="rounded-xl border border-dashed bg-white/75 px-3 py-2.5 text-center text-[11.5px]" style="border-color:var(--pn-bd);color:var(--pn-ttl)">暂无错题图 · 点「拍照/选图」或直接 Ctrl+V 粘贴截图，点图即可红笔圈画批注</div>') +
      '</div>';

    wall.querySelectorAll("[data-v149-mf]").forEach(b => b.onclick = () => { mistakeFilter = b.dataset.v149Mf; renderMistakePhotoWall(); });
    const fcBtn = document.getElementById("v149OpenFcFromRev");
    if (fcBtn) fcBtn.onclick = openFlashcardsModal;

    const mInp = document.getElementById("v149MFileInp");
    if (mInp) mInp.onchange = () => {
      const f = mInp.files && mInp.files[0];
      if (!f) return;
      const sub = (document.getElementById("v149MSub") || {}).value || "考研数学";
      const r = new FileReader();
      r.onload = async () => {
        const rec = await saveMediaItem("mistake", f.name.replace(/\.[^.]+$/, ""), sub, "", r.result, getSelectedIso());
        toast("✅ 已添加错题图，可直接红笔圈画");
        openAnnotatorModal(rec.id);
      };
      r.readAsDataURL(f);
    };
    const pBtn = document.getElementById("v149MPasteBtn");
    if (pBtn) pBtn.onclick = async () => {
      try {
        if (!navigator.clipboard || !navigator.clipboard.read) { toast("请直接按 Ctrl+V 粘贴截图，或点「拍照/选图」"); return; }
        const items = await navigator.clipboard.read();
        for (const it of items) {
          const imgType = it.types.find(t => t.startsWith("image/"));
          if (imgType) {
            const blob = await it.getType(imgType);
            const r = new FileReader();
            const sub = (document.getElementById("v149MSub") || {}).value || "考研数学";
            r.onload = async () => {
              const rec = await saveMediaItem("mistake", "剪贴板错题", sub, "", r.result, getSelectedIso());
              toast("✅ 已粘贴截图，可红笔批注");
              openAnnotatorModal(rec.id);
            };
            r.readAsDataURL(blob);
            return;
          }
        }
        toast("剪贴板里没有图片");
      } catch (e) { toast("浏览器拦截了剪贴板读取，请直接 Ctrl+V 或点「拍照/选图」"); }
    };
  }

  document.addEventListener("paste", function (e) {
    const viewRev = document.getElementById("view-review");
    if (!viewRev || viewRev.classList.contains("hidden")) return;
    const items = (e.clipboardData && e.clipboardData.items) || [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (!file) continue;
        e.preventDefault();
        const sub = (document.getElementById("v149MSub") || {}).value || "考研数学";
        const r = new FileReader();
        r.onload = async () => {
          const rec = await saveMediaItem("mistake", "粘贴错题图", sub, "", r.result, getSelectedIso());
          toast("✅ 已粘贴错题截图");
          openAnnotatorModal(rec.id);
        };
        r.readAsDataURL(file);
        break;
      }
    }
  });

  document.addEventListener("click", async function (e) {
    const delBtn = e.target.closest && e.target.closest("[data-v149-del]");
    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.getAttribute("data-v149-del");
      if (confirm("确认删除这张图片吗？")) {
        await idbDelete(id);
        await refreshMediaCache();
        toast("已删除图片");
      }
      return;
    }
    const openCard = e.target.closest && e.target.closest("[data-v149-open]");
    if (openCard) openAnnotatorModal(openCard.getAttribute("data-v149-open"));
  });

  // Red-Pen Annotator Modal
  let annotRec = null, annotStrokes = [], annotCur = null, annotDrawing = false, annotImg = null;
  let annotColor = "#DC2626", annotWidth = 4, annotAlpha = 1;

  function ensureAnnotModal() {
    let bg = document.getElementById("v149AnnotBg");
    if (bg) return bg;
    bg = document.createElement("div");
    bg.id = "v149AnnotBg";
    bg.className = "v149-modal-bg";
    bg.innerHTML =
      '<div class="v149-modal-shell">' +
      '<div class="v149-modal-head">' +
      '<h3>✏️ 图片查看与红笔圈画批注</h3>' +
      '<button type="button" id="v149AnnotClose" class="v149-modal-close">✕</button>' +
      '</div>' +
      '<div class="v149-modal-bar">' +
      '<input id="v149AnnotNote" type="text" placeholder="写一句错因 / 题号备注（如：660 第84题 漏了0-跳变）" class="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs bg-white" />' +
      '<div class="flex items-center gap-1.5 flex-wrap">' +
      '<button type="button" data-acol="#DC2626" data-aw="4" data-aa="1" class="v149-btn sakura">🔴 红笔</button>' +
      '<button type="button" data-acol="#0284C7" data-aw="4" data-aa="1" class="v149-btn">🔵 蓝笔</button>' +
      '<button type="button" data-acol="#FACC15" data-aw="16" data-aa="0.38" class="v149-btn coral">🖍 荧光笔</button>' +
      '<button type="button" id="v149AnnotUndo" class="v149-btn">↶ 撤销</button>' +
      '<button type="button" id="v149AnnotSave" class="v149-btn amber-solid">💾 保存批注</button>' +
      '</div></div>' +
      '<div class="v149-modal-body">' +
      '<div class="v149-annot-stage"><canvas id="v149AnnotCanvas" class="v149-annot-canvas"></canvas></div>' +
      '</div></div>';
    document.body.appendChild(bg);

    const cv = document.getElementById("v149AnnotCanvas");
    const cx = cv.getContext("2d");
    function redrawAnnot() {
      if (!annotImg) return;
      cx.clearRect(0, 0, cv.width, cv.height);
      cx.globalAlpha = 1;
      cx.drawImage(annotImg, 0, 0, cv.width, cv.height);
      const drawS = s => {
        if (!s || !s.pts.length) return;
        cx.save();
        cx.globalAlpha = s.alpha;
        cx.strokeStyle = s.color;
        cx.lineWidth = s.width;
        cx.lineCap = "round"; cx.lineJoin = "round";
        cx.beginPath();
        cx.moveTo(s.pts[0].x, s.pts[0].y);
        for (let i = 1; i < s.pts.length; i++) cx.lineTo(s.pts[i].x, s.pts[i].y);
        cx.stroke();
        cx.restore();
      };
      annotStrokes.forEach(drawS);
      if (annotCur) drawS(annotCur);
    }
    cv._redraw = redrawAnnot;

    function getPt(e) {
      const r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (cv.width / Math.max(1, r.width)), y: (e.clientY - r.top) * (cv.height / Math.max(1, r.height)) };
    }
    cv.addEventListener("pointerdown", e => {
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      annotDrawing = true;
      annotCur = { color: annotColor, width: annotWidth, alpha: annotAlpha, pts: [getPt(e)] };
      redrawAnnot();
    });
    cv.addEventListener("pointermove", e => {
      if (!annotDrawing || !annotCur) return;
      e.preventDefault();
      annotCur.pts.push(getPt(e));
      redrawAnnot();
    });
    const finish = () => {
      if (!annotDrawing) return;
      annotDrawing = false;
      if (annotCur && annotCur.pts.length) annotStrokes.push(annotCur);
      annotCur = null; redrawAnnot();
    };
    cv.addEventListener("pointerup", finish);
    cv.addEventListener("pointercancel", finish);

    bg.querySelectorAll("[data-acol]").forEach(b => b.onclick = () => {
      annotColor = b.dataset.acol; annotWidth = Number(b.dataset.aw) || 4; annotAlpha = Number(b.dataset.aa) || 1;
    });
    document.getElementById("v149AnnotUndo").onclick = () => { annotStrokes.pop(); redrawAnnot(); };
    document.getElementById("v149AnnotClose").onclick = () => bg.classList.remove("open");
    bg.addEventListener("click", e => { if (e.target === bg) bg.classList.remove("open"); });
    document.getElementById("v149AnnotSave").onclick = async () => {
      if (!annotRec) return;
      redrawAnnot();
      annotRec.dataUrl = cv.toDataURL("image/jpeg", 0.86);
      annotRec.note = (document.getElementById("v149AnnotNote").value || "").trim();
      await idbPut(annotRec);
      await refreshMediaCache();
      bg.classList.remove("open");
      toast("✅ 已保存红笔批注与备注");
    };
    return bg;
  }

  function openAnnotatorModal(id) {
    const rec = cachedMedia.find(m => m.id === id);
    if (!rec) return;
    const bg = ensureAnnotModal();
    annotRec = Object.assign({}, rec);
    annotStrokes = [];
    document.getElementById("v149AnnotNote").value = rec.note || "";
    const cv = document.getElementById("v149AnnotCanvas");
    const img = new Image();
    img.onload = () => {
      annotImg = img;
      cv.width = img.width;
      cv.height = img.height;
      cv._redraw();
      bg.classList.add("open");
    };
    img.src = rec.dataUrl;
  }

  function mountFreeNoteArchiveBtns() {
    const splitBtn = document.getElementById("v98SendSplit");
    if (!splitBtn || document.getElementById("v149FnSaveRev")) return;
    const mk = (id, label, kind) => {
      const b = document.createElement("button");
      b.id = id; b.type = "button";
      b.className = "v149-btn " + (kind === "mistake" ? "coral" : "mint");
      b.textContent = label;
      b.style.marginLeft = "4px";
      b.onclick = async () => {
        const cv = document.getElementById("v97Canvas");
        if (!cv) { toast("未找到自由笔记画布"); return; }
        await saveMediaItem(kind, "自由笔记草稿", (appState && appState.activeReviewSubject) || "考研数学", "", cv.toDataURL("image/png"), getSelectedIso());
        toast(kind === "mistake" ? "✅ 自由笔记已存到错题批注墙" : "✅ 自由笔记已附图到今日复盘");
      };
      return b;
    };
    splitBtn.insertAdjacentElement("afterend", mk("v149FnSaveMis", "📎 存错题", "mistake"));
    splitBtn.insertAdjacentElement("afterend", mk("v149FnSaveRev", "📎 存复盘", "review"));
  }

  /* ==================== 3. Multi-Pastel Formula Flashcards ==================== */
  const CAT_THEME = {
    "数二·泰勒": "pn-sky",
    "数二·积分/方程": "pn-violet",
    "844·傅里叶": "pn-mint",
    "844·拉氏/Z": "pn-amber",
    "自定义": "pn-sakura"
  };

  const BUILTIN_CARDS = [
    { id:"m1", cat:"数二·泰勒", q:"e^x 麦克劳林展开（到 x³）", a:"1 + x + x²/2! + x³/3! + o(x³)" },
    { id:"m2", cat:"数二·泰勒", q:"sin x 展开（到 x⁵）", a:"x − x³/3! + x⁵/5! + o(x⁵)" },
    { id:"m3", cat:"数二·泰勒", q:"cos x 展开（到 x⁴）", a:"1 − x²/2! + x⁴/4! + o(x⁴)" },
    { id:"m4", cat:"数二·泰勒", q:"ln(1+x) 展开（到 x³）", a:"x − x²/2 + x³/3 + o(x³)" },
    { id:"m5", cat:"数二·泰勒", q:"(1+x)^α 展开（到 x²）", a:"1 + αx + α(α−1)x²/2! + o(x²)" },
    { id:"m6", cat:"数二·泰勒", q:"tan x 与 arcsin x 三阶展开", a:"tan x = x + x³/3 + o(x³) ｜ arcsin x = x + x³/6 + o(x³)" },
    { id:"m7", cat:"数二·泰勒", q:"x − sin x 与 tan x − sin x 等价无穷小", a:"x − sin x ~ x³/6 ｜ tan x − sin x ~ x³/2" },
    { id:"m8", cat:"数二·泰勒", q:"1 − cos^α x 等价无穷小", a:"(α/2) x²" },
    { id:"i1", cat:"数二·积分/方程", q:"∫ dx / (x² + a²)", a:"(1/a) arctan(x/a) + C" },
    { id:"i2", cat:"数二·积分/方程", q:"∫ dx / √(a² − x²)", a:"arcsin(x/a) + C" },
    { id:"i3", cat:"数二·积分/方程", q:"∫ dx / √(x² ± a²)", a:"ln |x + √(x² ± a²)| + C" },
    { id:"i4", cat:"数二·积分/方程", q:"∫ sec x dx", a:"ln |sec x + tan x| + C" },
    { id:"i5", cat:"数二·积分/方程", q:"Wallis 点火公式 ∫[0,π/2] sin^n x dx", a:"偶: [(n-1)!!/n!!]·(π/2) ｜ 奇: (n-1)!!/n!!" },
    { id:"i6", cat:"数二·积分/方程", q:"一阶线性微分方程 y' + P(x)y = Q(x) 通解", a:"y = e^(-∫Pdx) [ ∫ Q(x)e^(∫Pdx)dx + C ]" },
    { id:"i7", cat:"数二·积分/方程", q:"二阶常系数齐次复根 α ± iβ 通解", a:"y = e^(αx) (C₁ cos βx + C₂ sin βx)" },
    { id:"i8", cat:"数二·积分/方程", q:"欧拉方程 x²y'' + pxy' + qy = 0 代换", a:"令 x = e^t (x>0)：xy' = Dy，x²y'' = D(D−1)y" },
    { id:"f1", cat:"844·傅里叶", q:"单边指数 e^(-at)u(t) (a>0) ↔ F(jω)", a:"1 / (a + jω)" },
    { id:"f2", cat:"844·傅里叶", q:"双边指数 e^(-a|t|) (a>0) ↔ F(jω)", a:"2a / (a² + ω²)" },
    { id:"f3", cat:"844·傅里叶", q:"门函数 G_τ(t) ↔ F(jω)", a:"τ · Sa(ωτ/2)" },
    { id:"f4", cat:"844·傅里叶", q:"冲激 δ(t) 与 直流 1 ↔ F(jω)", a:"δ(t) ↔ 1 ｜ 1 ↔ 2πδ(ω)" },
    { id:"f5", cat:"844·傅里叶", q:"阶跃信号 u(t) ↔ F(jω)", a:"πδ(ω) + 1/(jω)" },
    { id:"f6", cat:"844·傅里叶", q:"cos(ω₀t) 与 sin(ω₀t) ↔ F(jω)", a:"π[δ(ω-ω₀)+δ(ω+ω₀)] ｜ jπ[δ(ω+ω₀)-δ(ω-ω₀)]" },
    { id:"f7", cat:"844·傅里叶", q:"尺度变换 f(at) 与 时移 f(t−t₀)", a:"f(at) ↔ (1/|a|)F(jω/a) ｜ f(t−t₀) ↔ e^(-jωt₀)F(jω)" },
    { id:"f8", cat:"844·傅里叶", q:"对称性（对偶性）若 f(t) ↔ F(jω)", a:"F(jt) ↔ 2π f(−ω)" },
    { id:"z1", cat:"844·拉氏/Z", q:"单边拉氏 e^(-at)u(t) 与 t^n e^(-at)u(t)", a:"1/(s+a) ｜ n! / (s+a)^(n+1)   (Re(s) > -a)" },
    { id:"z2", cat:"844·拉氏/Z", q:"单边拉氏微分性质 f'(t) 与 f''(t)", a:"sF(s)−f(0⁻) ｜ s²F(s)−sf(0⁻)−f'(0⁻)" },
    { id:"z3", cat:"844·拉氏/Z", q:"拉氏初值定理与终值定理", a:"f(0⁺)=lim_{s→∞}sF(s) ｜ f(∞)=lim_{s→0}sF(s)（极点在左半平面）" },
    { id:"z4", cat:"844·拉氏/Z", q:"单边 Z 变换 a^k u[k] 及收敛域", a:"z / (z − a)   (|z| > |a|)" },
    { id:"z5", cat:"844·拉氏/Z", q:"Z 变换 k·a^k u[k]（z 域微分）", a:"az / (z − a)²   (|z| > |a|)" },
    { id:"z6", cat:"844·拉氏/Z", q:"单边 Z 变换右移 f[k−1]u[k]", a:"z⁻¹F(z) + f[−1]" },
    { id:"z7", cat:"844·拉氏/Z", q:"Z 域初值与终值定理", a:"f[0]=lim_{z→∞}F(z) ｜ f[∞]=lim_{z→1}(z−1)F(z)" },
    { id:"z8", cat:"844·拉氏/Z", q:"因果 LTI 离散系统稳定充要条件", a:"H(z) 全部极点严格位于单位圆内（|p_i| < 1）" }
  ];

  const FC_STAR_KEY = "kaoyan28_v149_fc_stars";
  const FC_CUSTOM_KEY = "kaoyan28_v149_fc_custom";
  let fcMask = true, fcCat = "全部", fcOnlyStar = false;

  function loadStars() { try { return JSON.parse(localStorage.getItem(FC_STAR_KEY) || "{}"); } catch (e) { return {}; } }
  function saveStars(o) { try { localStorage.setItem(FC_STAR_KEY, JSON.stringify(o)); } catch (e) {} }
  function loadCustomCards() { try { return JSON.parse(localStorage.getItem(FC_CUSTOM_KEY) || "[]"); } catch (e) { return []; } }
  function saveCustomCards(a) { try { localStorage.setItem(FC_CUSTOM_KEY, JSON.stringify(a)); } catch (e) {} }

  function openFlashcardsModal() {
    let bg = document.getElementById("v149FcBg");
    if (!bg) {
      bg = document.createElement("div");
      bg.id = "v149FcBg";
      bg.className = "v149-modal-bg";
      document.body.appendChild(bg);
      bg.addEventListener("click", e => { if (e.target === bg) bg.classList.remove("open"); });
    }
    renderFlashcardsModal(bg);
    bg.classList.add("open");
  }

  function renderFlashcardsModal(bg, randomOneId) {
    const stars = loadStars();
    const allCards = loadCustomCards().concat(BUILTIN_CARDS);
    const cats = ["全部", "数二·泰勒", "数二·积分/方程", "844·傅里叶", "844·拉氏/Z", "自定义"];
    let list = allCards.filter(c => (fcCat === "全部" || c.cat === fcCat) && (!fcOnlyStar || stars[c.id]));
    if (randomOneId) list = allCards.filter(c => c.id === randomOneId);

    bg.innerHTML =
      '<div class="v149-modal-shell">' +
      '<div class="v149-modal-head" style="background:linear-gradient(135deg,#4C1D95,#6D28D9)">' +
      '<h3>🃏 数二 + 西大844 公式与变换对抽背卡</h3>' +
      '<button type="button" id="v149FcClose" class="v149-modal-close">✕</button>' +
      '</div>' +
      '<div class="v149-modal-bar">' +
      '<div class="flex flex-wrap items-center gap-1.5">' +
      cats.map(c => '<button type="button" data-fc-cat="' + c + '" class="v149-btn ' + (fcCat === c && !randomOneId ? 'solid' : (c === "数二·积分/方程" ? "violet" : c === "844·傅里叶" ? "mint" : c === "844·拉氏/Z" ? "coral" : c === "自定义" ? "sakura" : "")) + '">' + c + '</button>').join("") +
      '<button type="button" id="v149FcStarFilter" class="v149-btn ' + (fcOnlyStar ? 'amber-solid' : 'coral') + '">⭐ 标星 (' + Object.values(stars).filter(Boolean).length + ')</button>' +
      '</div>' +
      '<div class="flex items-center gap-1.5">' +
      '<button type="button" id="v149FcMaskBtn" class="v149-btn violet">' + (fcMask ? "👁 遮盖自测：开" : "👁 遮盖自测：关") + '</button>' +
      '<button type="button" id="v149FcRandBtn" class="v149-btn amber-solid">🎲 随机抽 1 题</button>' +
      '</div></div>' +
      '<div class="v149-modal-body">' +
      '<details class="rounded-xl border px-3 py-1.5 text-xs pn-sakura" style="background:var(--pn-bg);border-color:var(--pn-bd)">' +
      '<summary class="cursor-pointer font-bold" style="color:var(--pn-ttl)">➕ 添加自定义公式卡</summary>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">' +
      '<input id="v149FcNewQ" type="text" placeholder="题目/左式（如：反双曲正弦导数）" class="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">' +
      '<input id="v149FcNewA" type="text" placeholder="公式/右式（如：1 / √(1+x²)）" class="rounded-lg border border-slate-200 px-2.5 py-1.5 bg-white">' +
      '</div>' +
      '<button type="button" id="v149FcAddBtn" class="mt-2 v149-btn solid">保存卡片</button>' +
      '</details>' +
      '<div class="v149-fc-grid">' +
      (list.length ? list.map(c =>
        '<div class="v149-fc-card ' + (CAT_THEME[c.cat] || 'pn-sky') + '">' +
        '<div class="flex items-center justify-between gap-1">' +
        '<span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/90" style="color:var(--pn-ttl)">' + esc(c.cat) + '</span>' +
        '<button type="button" data-fc-star="' + c.id + '" class="text-sm leading-none cursor-pointer" title="标星不熟">' + (stars[c.id] ? "⭐" : "☆") + '</button>' +
        '</div>' +
        '<div class="text-xs font-bold" style="color:var(--pn-ttl)">' + esc(c.q) + '</div>' +
        '<div class="v149-fc-ans ' + (fcMask ? "is-masked" : "") + '" data-fc-flip="1" title="点击显示/隐藏答案">' + esc(c.a) + '</div>' +
        '</div>'
      ).join("") : '<div class="text-xs text-slate-400 p-4">当前筛选下暂无卡片。</div>') +
      '</div></div></div>';

    document.getElementById("v149FcClose").onclick = () => bg.classList.remove("open");
    document.getElementById("v149FcMaskBtn").onclick = () => { fcMask = !fcMask; renderFlashcardsModal(bg); };
    document.getElementById("v149FcStarFilter").onclick = () => { fcOnlyStar = !fcOnlyStar; renderFlashcardsModal(bg); };
    document.getElementById("v149FcRandBtn").onclick = () => {
      const pool = allCards.filter(c => (fcCat === "全部" || c.cat === fcCat) && (!fcOnlyStar || stars[c.id]));
      if (!pool.length) { toast("当前筛选下没有可抽取的卡片"); return; }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      fcMask = true;
      renderFlashcardsModal(bg, pick.id);
    };
    bg.querySelectorAll("[data-fc-cat]").forEach(b => b.onclick = () => { fcCat = b.dataset.fcCat; renderFlashcardsModal(bg); });
    bg.querySelectorAll("[data-fc-star]").forEach(b => b.onclick = () => {
      const st = loadStars();
      st[b.dataset.fcStar] = !st[b.dataset.fcStar];
      saveStars(st);
      renderFlashcardsModal(bg, randomOneId);
    });
    bg.querySelectorAll("[data-fc-flip]").forEach(el => el.onclick = () => el.classList.toggle("is-masked"));
    const addBtn = document.getElementById("v149FcAddBtn");
    if (addBtn) addBtn.onclick = () => {
      const q = (document.getElementById("v149FcNewQ").value || "").trim();
      const a = (document.getElementById("v149FcNewA").value || "").trim();
      if (!q || !a) { toast("请把题目和公式都填完整"); return; }
      const arr = loadCustomCards();
      arr.unshift({ id: "c_" + Date.now(), cat: "自定义", q, a });
      saveCustomCards(arr);
      toast("✅ 已新增自定义公式卡");
      renderFlashcardsModal(bg);
    };
  }

  /* ==================== 4. Smart Batch Postpone / Reschedule Assistant (Distinctive Alerts + Multi-Pastel) ==================== */
  function parseIntervals(str) {
    const out = [];
    const re = /(\d{1,2}):(\d{2})\s*[-–—~]\s*(\d{1,2}):(\d{2})/g;
    let m;
    while ((m = re.exec(String(str || ""))) !== null) {
      const s = Number(m[1]) * 60 + Number(m[2]);
      const e = Number(m[3]) * 60 + Number(m[4]);
      if (e > s) out.push([s, e]);
    }
    return out;
  }
  function fmtHM(m) {
    return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  }
  function getBusyIntervals(dateIso) {
    const busy = [];
    try {
      const rec = typeof SCHEDULE_MAP !== "undefined" && SCHEDULE_MAP[dateIso];
      if (rec && Array.isArray(rec.tasks)) {
        rec.tasks.forEach(t => parseIntervals(t.time_range).forEach(iv => busy.push(iv)));
      }
      const customs = (appState && appState.customTasks && appState.customTasks[dateIso]) || [];
      customs.forEach(ct => parseIntervals(ct.timeRange || ct.time_range).forEach(iv => busy.push(iv)));
    } catch (e) {}
    busy.push([12 * 60 + 15, 13 * 60 + 15], [17 * 60 + 45, 18 * 60 + 30]);
    return busy;
  }
  function hasConflict(dateIso, rangeStr, extraBusy) {
    const mine = parseIntervals(rangeStr);
    if (!mine.length) return false;
    const busy = getBusyIntervals(dateIso).concat(extraBusy || []);
    return mine.some(([s1, e1]) => busy.some(([s2, e2]) => Math.max(s1, s2) < Math.min(e1, e2)));
  }
  function findFreeSlot(dateIso, durationMin, extraBusy) {
    const dur = Math.max(30, Math.min(180, durationMin || 60));
    const busy = getBusyIntervals(dateIso).concat(extraBusy || []).sort((a, b) => a[0] - b[0]);
    for (let s = 8 * 60 + 30; s + dur <= 23 * 60; s += 15) {
      const e = s + dur;
      const hit = busy.some(([bs, be]) => Math.max(s, bs) < Math.min(e, be));
      if (!hit) return fmtHM(s) + "-" + fmtHM(e);
    }
    return "21:30-22:30";
  }

  const ROW_PASTELS = ["pn-sky", "pn-mint", "pn-amber", "pn-violet", "pn-lake"];
  let postponeRows = [];
  function openPostponeModal() {
    const today = getSelectedIso();
    const defaultTarget = addDaysIso(today, 1);
    const rec = (typeof SCHEDULE_MAP !== "undefined" && SCHEDULE_MAP[today]) || null;
    const dayChecks = (appState && appState.checkins && appState.checkins[today]) || {};
    const skipped = (typeof v65SkippedList === "function") ? v65SkippedList(today) : [];

    postponeRows = [];
    const allocBusy = [];
    if (rec && Array.isArray(rec.tasks)) {
      rec.tasks.forEach(t => {
        if (skipped.indexOf(t.id) !== -1) return;
        if ((dayChecks[t.id] || {}).done) return;
        const durH = (typeof v65DurH === "function") ? v65DurH(t.duration) : 1.0;
        const durMin = Math.max(30, Math.round((durH || 1) * 60));
        const autoSlot = findFreeSlot(defaultTarget, durMin, allocBusy);
        parseIntervals(autoSlot).forEach(iv => allocBusy.push(iv));
        postponeRows.push({
          checked: true,
          sourceTaskId: t.id,
          subject: t.subject || "顺延任务",
          title: "【顺延】" + (t.title || t.subject),
          targetDate: defaultTarget,
          timeRange: autoSlot,
          durMin: durMin,
          skipOriginal: true
        });
      });
    }

    let bg = document.getElementById("v149PostponeBg");
    if (!bg) {
      bg = document.createElement("div");
      bg.id = "v149PostponeBg";
      bg.className = "v149-modal-bg";
      document.body.appendChild(bg);
      bg.addEventListener("click", e => { if (e.target === bg) bg.classList.remove("open"); });
    }
    renderPostponeModal(bg, today, defaultTarget);
    bg.classList.add("open");
  }

  function renderPostponeModal(bg, fromDate, batchDate) {
    let conflictCount = 0;
    const selectedCount = postponeRows.filter(r => r.checked).length;

    const rowsHtml = postponeRows.map((r, idx) => {
      const siblingBusy = [];
      postponeRows.forEach((other, j) => {
        if (j !== idx && other.checked && other.targetDate === r.targetDate) {
          parseIntervals(other.timeRange).forEach(iv => siblingBusy.push(iv));
        }
      });
      const cf = r.checked && hasConflict(r.targetDate, r.timeRange, siblingBusy);
      if (cf) conflictCount++;
      const rowTheme = cf ? "is-cf" : ROW_PASTELS[idx % ROW_PASTELS.length];
      return (
        '<div class="v149-postpone-row ' + rowTheme + '">' +
        '<input type="checkbox" data-pr-chk="' + idx + '" ' + (r.checked ? "checked" : "") + ' class="w-4 h-4 accent-[#0891B2] cursor-pointer">' +
        '<div class="space-y-1 min-w-0">' +
        '<input type="text" data-pr-title="' + idx + '" value="' + esc(r.title) + '" class="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold bg-white" />' +
        '<div class="flex items-center gap-2 text-[10.5px] text-slate-600 flex-wrap">' +
        (cf
          ? '<span class="v149-alert-warn"><i class="v149-alert-dot"></i>🚨 与该日安排冲突</span>'
          : '<span class="v149-alert-ok">✨ 空闲无冲突</span>') +
        (r.sourceTaskId ? '<label class="inline-flex items-center gap-1 cursor-pointer"><input type="checkbox" data-pr-skip="' + idx + '" ' + (r.skipOriginal ? "checked" : "") + '> 原任务从今日移走</label>' : '<span>自由新增项</span>') +
        '</div></div>' +
        '<input type="date" data-pr-date="' + idx + '" value="' + esc(r.targetDate) + '" class="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white" />' +
        '<input type="text" data-pr-time="' + idx + '" value="' + esc(r.timeRange) + '" placeholder="19:00-20:30" class="rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono bg-white" />' +
        '<button type="button" data-pr-auto="' + idx + '" class="v149-btn mint" title="重新为此项自动找空闲时段">✨ 找空档</button>' +
        '</div>'
      );
    }).join("");

    bg.innerHTML =
      '<div class="v149-modal-shell">' +
      '<div class="v149-modal-head">' +
      '<h3>🔄 今日未完成打包顺延与自由调课（' + esc(fromDate) + '）</h3>' +
      '<button type="button" id="v149PpClose" class="v149-modal-close">✕</button>' +
      '</div>' +
      '<div class="v149-modal-bar pn-lake" style="background:var(--pn-bg);border-color:var(--pn-bd)">' +
      '<label class="text-xs font-bold" style="color:var(--pn-ttl)">统一目标日期：<input id="v149PpBatchDate" type="date" value="' + esc(batchDate) + '" class="ml-1 rounded-lg border px-2 py-1 bg-white text-xs" style="border-color:var(--pn-bd)"></label>' +
      '<div class="flex items-center gap-1.5 flex-wrap">' +
      '<button type="button" id="v149PpAutoAll" class="v149-btn solid">✨ 全部自动分配空闲时段</button>' +
      '<button type="button" id="v149PpAddCustom" class="v149-btn coral">＋ 自由新增一条</button>' +
      '</div></div>' +
      '<div class="v149-modal-body">' +
      (rowsHtml || '<div class="text-xs text-slate-500 p-4 text-center border border-dashed rounded-xl pn-mint" style="background:var(--pn-bg);border-color:var(--pn-bd)">🎉 今天所有计划任务都已完成！你也可以点上方「＋ 自由新增一条」往任意日期加任务。</div>') +
      '</div>' +
      '<div class="v149-modal-foot">' +
      '<div class="flex items-center gap-2 flex-wrap text-xs font-semibold">' +
      '<span>已选 <b style="color:#0369A1">' + selectedCount + '</b> 项</span>' +
      (conflictCount
        ? '<span class="v149-alert-warn"><i class="v149-alert-dot"></i>⚠️ ' + conflictCount + ' 项冲突（点右侧找空档或手动改）</span>'
        : '<span class="v149-alert-ok">✅ 全部无冲突 · 可安心确认</span>') +
      '</div>' +
      '<div class="flex items-center gap-2">' +
      '<button type="button" id="v149PpCancel2" class="v149-btn">暂不修改</button>' +
      '<button type="button" id="v149PpConfirm" class="v149-btn amber-solid" style="padding:6px 14px">✅ 确认顺延并添加 (' + selectedCount + ')</button>' +
      '</div></div></div>';

    const rerender = () => renderPostponeModal(bg, fromDate, (document.getElementById("v149PpBatchDate") || {}).value || batchDate);
    document.getElementById("v149PpClose").onclick = () => bg.classList.remove("open");
    document.getElementById("v149PpCancel2").onclick = () => bg.classList.remove("open");

    document.getElementById("v149PpAutoAll").onclick = () => {
      const td = (document.getElementById("v149PpBatchDate") || {}).value || batchDate;
      const alloc = [];
      postponeRows.forEach(r => {
        r.targetDate = td;
        r.timeRange = findFreeSlot(td, r.durMin || 60, alloc);
        parseIntervals(r.timeRange).forEach(iv => alloc.push(iv));
      });
      toast("✨ 已为全部任务自动匹配空闲时段");
      rerender();
    };
    document.getElementById("v149PpAddCustom").onclick = () => {
      const td = (document.getElementById("v149PpBatchDate") || {}).value || batchDate;
      const alloc = postponeRows.filter(r => r.targetDate === td).flatMap(r => parseIntervals(r.timeRange));
      postponeRows.push({
        checked: true,
        sourceTaskId: null,
        subject: "自定义任务",
        title: "自由补学任务",
        targetDate: td,
        timeRange: findFreeSlot(td, 60, alloc),
        durMin: 60,
        skipOriginal: false
      });
      rerender();
    };

    bg.querySelectorAll("[data-pr-chk]").forEach(el => el.onchange = () => { postponeRows[+el.dataset.prChk].checked = el.checked; rerender(); });
    bg.querySelectorAll("[data-pr-skip]").forEach(el => el.onchange = () => { postponeRows[+el.dataset.prSkip].skipOriginal = el.checked; });
    bg.querySelectorAll("[data-pr-title]").forEach(el => el.oninput = () => { postponeRows[+el.dataset.prTitle].title = el.value; });
    bg.querySelectorAll("[data-pr-date]").forEach(el => el.onchange = () => { postponeRows[+el.dataset.prDate].targetDate = el.value; rerender(); });
    bg.querySelectorAll("[data-pr-time]").forEach(el => el.onchange = () => { postponeRows[+el.dataset.prTime].timeRange = el.value; rerender(); });
    bg.querySelectorAll("[data-pr-auto]").forEach(el => el.onclick = () => {
      const idx = +el.dataset.prAuto;
      const r = postponeRows[idx];
      const alloc = postponeRows.filter((o, j) => j !== idx && o.checked && o.targetDate === r.targetDate).flatMap(o => parseIntervals(o.timeRange));
      r.timeRange = findFreeSlot(r.targetDate, r.durMin || 60, alloc);
      rerender();
    });

    document.getElementById("v149PpConfirm").onclick = () => {
      const chosen = postponeRows.filter(r => r.checked && (r.title || "").trim());
      if (!chosen.length) { toast("请至少勾选 1 项任务"); return; }
      const summary = chosen.map(r => "• " + r.targetDate + " " + r.timeRange + " " + r.title).join("\n");
      if (!confirm("确认写入以下 " + chosen.length + " 项安排吗？\n\n" + summary)) return;

      if (typeof appState !== "undefined" && appState) {
        if (!appState.customTasks) appState.customTasks = {};
        chosen.forEach(r => {
          const td = r.targetDate || batchDate;
          if (!Array.isArray(appState.customTasks[td])) appState.customTasks[td] = [];
          const sourceExam = typeof SCHEDULE_MAP !== "undefined" && SCHEDULE_MAP[fromDate]?.tasks.find(task => task.id === r.sourceTaskId && task.is_exam);
          const origK = sourceExam && (sourceExam.vault_orig_key || fromDate + "__" + sourceExam.id);
          if (origK && window.__V152_VAULT_META__?.[origK]) {
            try {
              const rm = JSON.parse(localStorage.getItem("kaoyan28_v152_rescheduled") || "{}");
              rm[origK] = { date: td, timeRange: (r.timeRange || "").trim(), updatedAt: new Date().toISOString() };
              localStorage.setItem("kaoyan28_v152_rescheduled", JSON.stringify(rm));
              appState.v152Rescheduled = rm;
              if (typeof window.__v152GetEffectiveSchedule === "function") {
                const eff = window.__v152GetEffectiveSchedule(origK);
                if (Date.now() < eff.openAt) {
                  const um = JSON.parse(localStorage.getItem("kaoyan28_v152_unsealed") || "{}");
                  delete um[origK];
                  localStorage.setItem("kaoyan28_v152_unsealed", JSON.stringify(um));
                  appState.v152Unsealed = um;
                }
              }
            } catch (e) {}
          }
          appState.customTasks[td].push({
            id: "v149_pp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
            title: r.title.trim(),
            timeRange: (r.timeRange || "").trim(),
            subject: r.subject || "顺延任务",
            done: false
          });
          if (r.sourceTaskId && r.skipOriginal && typeof v65SkipTask === "function") {
            try { v65SkipTask(fromDate, r.sourceTaskId); } catch (e) {}
          } else if (r.sourceTaskId && r.skipOriginal) {
            try {
              const k = "kaoyan28_skip_v65";
              const map = JSON.parse(localStorage.getItem(k) || "{}");
              if (!Array.isArray(map[fromDate])) map[fromDate] = [];
              if (!map[fromDate].includes(r.sourceTaskId)) map[fromDate].push(r.sourceTaskId);
              localStorage.setItem(k, JSON.stringify(map));
            } catch (e) {}
          }
        });
        try { if (typeof saveState === "function") saveState(); } catch (e) {}
        try { if (typeof renderTodayView === "function") renderTodayView(); } catch (e) {}
        try { if (typeof window.__v152RefreshAllExamViews === "function") window.__v152RefreshAllExamViews(); } catch (e) {}
        try { if (typeof renderCustomTasks === "function") renderCustomTasks(); } catch (e) {}
      }
      bg.classList.remove("open");
      toast("✅ 已确认顺延并添加 " + chosen.length + " 项任务");
    };
  }

  /* ==================== 5. Slim Single-Row Action Bar in Today Gate ==================== */
  function mountTodayGateActions() {
    const card = document.getElementById("v86GateCard");
    if (!card || document.getElementById("v149GateActions")) return;
    const bar = document.createElement("div");
    bar.id = "v149GateActions";
    bar.className = "v149-gate-foot";
    bar.innerHTML =
      '<span class="text-[11px] font-semibold" style="color:#0369A1">✨ 快捷调课与公式抽背</span>' +
      '<div class="flex items-center gap-1.5 flex-wrap">' +
      '<button type="button" id="v149BtnPostpone" class="v149-btn coral" title="把今日未完成任务一键打包顺延或自由调课">🔄 打包顺延</button>' +
      '<button type="button" id="v149BtnFlashcards" class="v149-btn violet" title="数二+844公式与变换对抽背自测卡">🃏 公式抽背</button>' +
      '</div>';
    card.appendChild(bar);

    document.getElementById("v149BtnPostpone").onclick = openPostponeModal;
    document.getElementById("v149BtnFlashcards").onclick = openFlashcardsModal;
  }

  function initSuite() {
    mountTodayGateActions();
    mountFreeNoteArchiveBtns();
    refreshMediaCache();
    const dateSel = document.getElementById("dateSelector");
    if (dateSel && !dateSel.__v149Bound) {
      dateSel.__v149Bound = true;
      dateSel.addEventListener("change", () => setTimeout(renderReviewGallery, 120));
    }
    document.addEventListener("click", e => {
      if (e.target && e.target.closest && e.target.closest("#btnPrevDay, #btnNextDay, #btnJumpToday, [data-cal-date]")) {
        setTimeout(renderReviewGallery, 120);
      }
      if (e.target && e.target.closest && e.target.closest("#topSwitchFreenote")) {
        setTimeout(mountFreeNoteArchiveBtns, 300);
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(initSuite, 220));
  else setTimeout(initSuite, 220);
})();
