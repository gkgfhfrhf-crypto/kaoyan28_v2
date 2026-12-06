/* 28考研全周期打卡 · 完整版「自由笔记」工作台（分科归档 + GoodNotes 风格 A4 手写/文字/插图画布 + 附件管理 + PNG/PDF/JSON 多格式导出） */
import { esc, fmtBytes, uid as makeUid } from "../core/utils.js";
import { openModal, openPdfReader, showToast } from "../core/modal.js";

const DB_NAME = "kaoyan28_freenote_db_v97";
const STORE = "notebooks";
const COLORS = ["#1e293b", "#ef4444", "#2563eb", "#10b981", "#f59e0b", "#8b5cf6"];
const SUBS = [
  { id: "signal", name: "844信号", bg: "#ccfbf1", fg: "#0f766e" },
  { id: "math", name: "数学二", bg: "#dbeafe", fg: "#1d4ed8" },
  { id: "english", name: "考研英语", bg: "#fef3c7", fg: "#b45309" },
  { id: "politics", name: "考研政治", bg: "#ede9fe", fg: "#6d28d9" },
  { id: "retest", name: "复试电路", bg: "#e0e7ff", fg: "#3730a3" },
  { id: "general", name: "综合通用", bg: "#f1f5f9", fg: "#475569" }
];

const noteUid = () => makeUid("fn");
const subMeta = id => SUBS.find(x => x.id === id) || SUBS[5];

// ================= IndexedDB =================
function openNoteDb() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

export async function getAllNotes() {
  try {
    const db = await openNoteDb();
    return await new Promise(res => {
      const r = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      r.onsuccess = () => { db.close(); res(r.result || []); };
      r.onerror = () => { db.close(); res([]); };
    });
  } catch (_) {
    return [];
  }
}

let inFlightSave = Promise.resolve();

export async function putNote(nb) {
  try {
    const db = await openNoteDb();
    return await new Promise(res => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(nb);
      tx.oncomplete = () => {
        db.close();
        try { window.dispatchEvent(new Event("freenotes-changed")); } catch (_) {}
        res(true);
      };
      tx.onerror = () => { db.close(); res(false); };
    });
  } catch (_) {
    return false;
  }
}

async function deleteNote(id) {
  try {
    const db = await openNoteDb();
    return await new Promise(res => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => {
        db.close();
        try { window.dispatchEvent(new Event("freenotes-changed")); } catch (_) {}
        res(true);
      };
      tx.onerror = () => { db.close(); res(false); };
    });
  } catch (_) {
    return false;
  }
}

export async function flushPendingNoteSave() {
  try { await inFlightSave; } catch (_) {}
}

// ================= State =================
const fn = {
  books: [],
  bookId: null,
  pageId: null,
  subFilter: "all",
  newSub: "signal",
  sidebarOpen: typeof window !== "undefined" ? window.innerWidth > 768 : true,
  attOpen: false,
  tool: "pen",
  color: "#1e293b",
  width: 3,
  dashed: false,
  selStroke: -1,
  fontSize: 18,
  zoom: typeof window !== "undefined" && window.innerWidth <= 768 ? 0.52 : 1,
  redoStack: [],
  host: null
};

function defaultBook() {
  const pid = noteUid();
  return {
    id: "nb_default",
    name: "844 信号与系统笔记",
    subject: "signal",
    updatedAt: Date.now(),
    attachments: [],
    pages: [
      {
        id: pid,
        title: "第一章 · 重点公式与草稿",
        paper: "dot",
        strokes: [],
        texts: [
          { id: noteUid(), x: 0.08, y: 0.07, size: 26, color: "#1e293b", text: "自由笔记 · 分科归档与附件管理" },
          { id: noteUid(), x: 0.08, y: 0.14, size: 15, color: "#64748b", text: "左侧可按科目分类新建笔记本；顶栏支持手写批注、插图文字、上传附件与多格式导出。" }
        ],
        images: []
      }
    ]
  };
}

function normalizeBook(b) {
  if (!b || typeof b !== "object") return defaultBook();
  if (!b.id) b.id = noteUid();
  if (!b.name) b.name = b.title || "未命名笔记";
  if (!b.subject) b.subject = "signal";
  if (!Array.isArray(b.attachments)) b.attachments = [];
  if (!Array.isArray(b.pages) || !b.pages.length) {
    b.pages = [{ id: noteUid(), title: "第 1 页", paper: "dot", strokes: [], texts: [], images: [] }];
  }
  b.pages.forEach((p, idx) => {
    if (!p.id) p.id = noteUid();
    if (!p.title) p.title = `第 ${idx + 1} 页`;
    if (!p.paper) p.paper = "dot";
    if (!Array.isArray(p.strokes)) p.strokes = [];
    if (!Array.isArray(p.texts)) p.texts = [];
    if (!Array.isArray(p.images)) p.images = [];
    if (typeof p.text === "string" && p.text.trim() && !p.texts.length) {
      p.texts.push({ id: noteUid(), x: 0.07, y: 0.07, size: 17, color: "#1e293b", text: p.text.trim() });
      delete p.text;
    }
  });
  // 兼容从简版文本笔记迁移过来的内容
  if (typeof b.text === "string" && b.text.trim() && !b.pages[0].texts.length && !b.pages[0].strokes.length) {
    b.pages[0].texts.push({ id: noteUid(), x: 0.07, y: 0.07, size: 17, color: "#1e293b", text: b.text.trim() });
    delete b.text;
  }
  return b;
}

function visibleBooks() {
  const arr = fn.books.filter(bk => fn.subFilter === "all" || bk.subject === fn.subFilter);
  return arr.slice().sort((a, b) => {
    const pa = a.pinned ? 1 : 0;
    const pb = b.pinned ? 1 : 0;
    if (pa !== pb) return pb - pa;
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  });
}

function curBook() {
  return fn.books.find(b => b.id === fn.bookId) || fn.books[0] || null;
}

function curPage() {
  const b = curBook();
  if (!b) return null;
  return b.pages.find(p => p.id === fn.pageId) || b.pages[0] || null;
}

function saveCurBook() {
  const b = curBook();
  if (!b) return;
  b.updatedAt = Date.now();
  b.title = b.name;
  inFlightSave = putNote(b);
}

// ================= Styles =================
function injectStyle() {
  if (document.getElementById("v97FnStyle")) return;
  const s = document.createElement("style");
  s.id = "v97FnStyle";
  s.textContent = `
    .v97-shell{display:flex;height:calc(100dvh - 96px);min-height:560px;max-width:100%;background:rgba(255,255,255,0.72);backdrop-filter:blur(8px);border:1px solid var(--border-strong);border-radius:16px;overflow:hidden;box-shadow:var(--shadow-sm);position:relative}
    .v97-side{width:264px;flex-shrink:0;background:rgba(248,250,252,0.92);border-right:1px solid var(--border);display:flex;flex-direction:column;transition:width .2s ease}
    .v97-side.collapsed{width:0;border-right:none;overflow:hidden}
    .v97-side-hd{padding:10px;border-bottom:1px solid var(--border)}
    .v97-side-list{flex:1;overflow-y:auto;padding:8px}
    .v97-sub-pills{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px}
    .v97-sub-pill{padding:2px 7px;border-radius:999px;font-size:11px;font-weight:600;border:1px solid #cbd5e1;background:#fff;color:#475569;cursor:pointer;transition:.15s}
    .v97-sub-pill.on{background:#4f46e5;color:#fff;border-color:#4f46e5}
    .v97-nb-item,.v97-pg-item{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px;border-radius:10px;font-size:12.5px;cursor:pointer;margin-bottom:4px;border:1px solid transparent;color:#334155}
    .v97-nb-item:hover,.v97-pg-item:hover{background:#e2e8f0}
    .v97-nb-item.on,.v97-pg-item.on{background:#e0f2fe;border-color:#7dd3fc;color:#0369a1;font-weight:700}
    .v97-main{flex:1;display:flex;flex-direction:column;min-width:0;position:relative}
    .v97-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;padding:8px 12px;background:rgba(255,255,255,0.94);border-bottom:1px solid var(--border)}
    .v97-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:7px 12px;background:rgba(255,255,255,0.94);border-bottom:1px solid var(--border)}
    .v97-att-bar{background:#f8fafc;border-bottom:1px solid var(--border);padding:8px 12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
    .v97-att-chip{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:4px 8px;font-size:11.5px;color:#1e293b}
    .v97-btn{display:inline-flex;align-items:center;gap:4px;padding:5px 9px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#1e293b;font-size:12px;font-weight:600;cursor:pointer;line-height:1.25}
    .v97-btn:hover{background:#f8fafc;border-color:#94a3b8}
    .v97-btn.on{background:#0284c7;color:#fff;border-color:#0284c7}
    .v97-btn.pri{background:#4f46e5;color:#fff;border-color:#4f46e5}
    .v97-btn.warm{background:#fff7ed;color:#c2410c;border-color:#fdba74}
    .v97-btn.ok{background:#0d9488;color:#fff;border-color:#0d9488}
    .v97-dot{width:19px;height:19px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;flex-shrink:0}
    .v97-dot.on{border-color:#0f172a;transform:scale(1.16)}
    .v97-stage{flex:1;overflow:auto;padding:24px;display:flex;justify-content:safe center;align-items:flex-start;background:rgba(241,238,255,0.45);position:relative}
    .v97-a4-holder{position:relative;flex-shrink:0}
    .v97-a4{position:relative;width:794px;height:1123px;background:#fffef9;border-radius:6px;box-shadow:0 8px 28px rgba(15,23,42,.13);transform-origin:top left;flex-shrink:0;overflow:hidden}
    .v97-a4.paper-dot{background-image:radial-gradient(rgba(148,163,184,.42) 1.1px,transparent 1.1px);background-size:22px 22px}
    .v97-a4.paper-grid{background-image:linear-gradient(to right,rgba(148,163,184,.22) 1px,transparent 1px),linear-gradient(to bottom,rgba(148,163,184,.22) 1px,transparent 1px);background-size:24px 24px}
    .v97-a4.paper-line{background-image:linear-gradient(to bottom,transparent 29px,rgba(148,163,184,.3) 30px);background-size:100% 30px}
    .v97-cv{position:absolute;inset:0;width:100%;height:100%;z-index:4}
    .v97-cv.draw{touch-action:none;cursor:crosshair}
    .v97-cv.select{cursor:pointer;touch-action:none}
    body.v96-pen-only .v97-cv.draw{touch-action:pan-x pan-y!important}
    .v97-sk-bar{background:#eef2ff;border-bottom:1px solid #c7d2fe;padding:6px 12px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;color:#312e81}
    .v97-obj-layer{position:absolute;inset:0;z-index:5;pointer-events:none}
    .v97-txt-box{position:absolute;pointer-events:auto;min-width:40px;padding:2px 5px;border-radius:6px;border:1px dashed transparent;white-space:pre-wrap;line-height:1.45;cursor:move;user-select:none}
    .v97-txt-box:hover{border-color:#38bdf8;background:rgba(224,242,254,.35)}
    .v97-txt-box .x,.v97-img-box .x{display:none;position:absolute;top:-10px;right:-10px;width:20px;height:20px;border-radius:50%;background:#ef4444;color:#fff;font-size:12px;line-height:20px;text-align:center;cursor:pointer;font-weight:700}
    .v97-txt-box:hover .x,.v97-img-box:hover .x{display:block}
    .v97-img-box{position:absolute;pointer-events:auto;border:1px dashed transparent;cursor:move;user-select:none}
    .v97-img-box:hover{border-color:#38bdf8}
    .v97-img-box img{display:block;width:100%;height:auto;border-radius:4px;pointer-events:none}
    .v97-img-box .rz{display:none;position:absolute;right:-6px;bottom:-6px;width:14px;height:14px;background:#0284c7;border-radius:3px;cursor:nwse-resize}
    .v97-img-box:hover .rz{display:block}
    .v97-zoom-pill{position:absolute;right:18px;bottom:14px;z-index:12;display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.94);border:1px solid #cbd5e1;border-radius:999px;padding:4px 10px;box-shadow:0 4px 12px rgba(15,23,42,.12);font-size:12px;font-weight:700;color:#1e293b}
    html.dark .v97-shell,html.dark-mode .v97-shell{background:rgba(15,23,42,0.88);border-color:#334155;color:#e2e8f0}
    html.dark .v97-side,html.dark .v97-top,html.dark .v97-bar,html.dark .v97-att-bar,
    html.dark-mode .v97-side,html.dark-mode .v97-top,html.dark-mode .v97-bar,html.dark-mode .v97-att-bar{background:#1e293b;border-color:#334155;color:#e2e8f0}
    html.dark .v97-btn,html.dark .v97-sub-pill,html.dark .v97-att-chip,html.dark .v97-zoom-pill,
    html.dark-mode .v97-btn,html.dark-mode .v97-sub-pill,html.dark-mode .v97-att-chip,html.dark-mode .v97-zoom-pill{background:#0f172a;border-color:#334155;color:#e2e8f0}
    html.dark .v97-btn.on,html.dark .v97-btn.pri,html.dark .v97-sub-pill.on,
    html.dark-mode .v97-btn.on,html.dark-mode .v97-btn.pri,html.dark-mode .v97-sub-pill.on{background:#4f46e5;border-color:#4f46e5;color:#fff}
    html.dark .v97-btn.ok,html.dark-mode .v97-btn.ok{background:#0d9488;border-color:#0d9488;color:#fff}
    html.dark .v97-btn.warm,html.dark-mode .v97-btn.warm{background:rgba(194,65,12,0.22);border-color:rgba(251,146,60,0.45);color:#fdba74}
    html.dark .v97-nb-item,html.dark .v97-pg-item,html.dark-mode .v97-nb-item,html.dark-mode .v97-pg-item{color:#cbd5e1}
    html.dark .v97-nb-item:hover,html.dark .v97-pg-item:hover,html.dark-mode .v97-nb-item:hover,html.dark-mode .v97-pg-item:hover{background:#334155}
    html.dark .v97-nb-item.on,html.dark .v97-pg-item.on,html.dark-mode .v97-nb-item.on,html.dark-mode .v97-pg-item.on{background:#312e81;border-color:#6366f1;color:#fff}
    html.dark .v97-stage,html.dark-mode .v97-stage{background:rgba(11,18,32,0.72)}
    html.dark .v97-sk-bar,html.dark-mode .v97-sk-bar{background:#1e1b4b;border-color:#4338ca;color:#e0e7ff}
    html.dark .v97-dot.on,html.dark-mode .v97-dot.on{border-color:#f8fafc}
    @media (max-width:768px){
      .v97-shell{height:calc(100dvh - 82px)}
      .v97-side{position:absolute;left:0;top:0;bottom:0;z-index:20;box-shadow:4px 0 18px rgba(0,0,0,.18)}
      .v97-stage{padding:12px}
    }
  `;
  document.head.appendChild(s);
}

// ================= Canvas & Objects =================
function drawPageStrokes() {
  const cv = fn.host?.querySelector("#v97Canvas");
  const pg = curPage();
  if (!cv || !pg) return;
  const W = 794, H = 1123;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== W * dpr || cv.height !== H * dpr) {
    cv.width = W * dpr;
    cv.height = H * dpr;
  }
  const ctx = cv.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  (pg.strokes || []).forEach((sk, idx) => {
    if (!sk.pts || !sk.pts.length) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = sk.color || "#1e293b";
    ctx.globalAlpha = sk.tool === "hl" ? 0.32 : 1;
    ctx.lineWidth = sk.tool === "hl" ? Math.max(12, (sk.w || 3) * 4.5) : (sk.w || 3);
    if (sk.dashed) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(sk.pts[0][0] * W, sk.pts[0][1] * H);
    for (let i = 1; i < sk.pts.length; i++) ctx.lineTo(sk.pts[i][0] * W, sk.pts[i][1] * H);
    if (sk.pts.length === 1) ctx.lineTo(sk.pts[0][0] * W + 0.5, sk.pts[0][1] * H + 0.5);
    ctx.stroke();
    if (idx === fn.selStroke && fn.tool === "select") {
      let minX = 1, maxX = 0, minY = 1, maxY = 0;
      sk.pts.forEach(p => {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      });
      ctx.setLineDash([5, 4]);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#4f46e5";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(minX * W - 6, minY * H - 6, (maxX - minX) * W + 12, (maxY - minY) * H + 12);
    }
    ctx.restore();
  });
}

function bindDragObj(el, obj, resizable) {
  let mode = null, sx = 0, sy = 0, ox = 0, oy = 0, ow = 0;
  el.addEventListener("pointerdown", ev => {
    if (ev.target.classList.contains("x")) return;
    if (fn.tool !== "select" && fn.tool !== "text") return;
    ev.stopPropagation();
    ev.preventDefault();
    mode = resizable && ev.target.classList.contains("rz") ? "resize" : "move";
    sx = ev.clientX;
    sy = ev.clientY;
    ox = obj.x;
    oy = obj.y;
    ow = obj.w || 0.35;
    el.setPointerCapture?.(ev.pointerId);
  });
  el.addEventListener("pointermove", ev => {
    if (!mode) return;
    ev.preventDefault();
    const a4 = fn.host?.querySelector("#v97A4");
    const r = a4 ? a4.getBoundingClientRect() : { width: 794, height: 1123 };
    const dx = (ev.clientX - sx) / (r.width || 794);
    const dy = (ev.clientY - sy) / (r.height || 1123);
    if (mode === "move") {
      obj.x = Math.max(0, Math.min(0.92, ox + dx));
      obj.y = Math.max(0, Math.min(0.95, oy + dy));
      el.style.left = (obj.x * 100) + "%";
      el.style.top = (obj.y * 100) + "%";
    } else {
      obj.w = Math.max(0.1, Math.min(0.95, ow + dx));
      el.style.width = (obj.w * 100) + "%";
    }
  });
  const done = () => {
    if (!mode) return;
    mode = null;
    saveCurBook();
  };
  el.addEventListener("pointerup", done);
  el.addEventListener("pointercancel", done);
}

function renderObjects() {
  const layer = fn.host?.querySelector("#v97ObjLayer");
  const pg = curPage();
  if (!layer || !pg) return;
  layer.innerHTML = "";
  (pg.images || []).forEach(im => {
    const box = document.createElement("div");
    box.className = "v97-img-box";
    box.style.left = (im.x * 100) + "%";
    box.style.top = (im.y * 100) + "%";
    box.style.width = (im.w * 100) + "%";
    box.innerHTML = `<img src="${esc(im.src)}" alt="笔记插图" /><span class="x" title="删除">×</span><span class="rz" title="拖拽缩放"></span>`;
    box.querySelector(".x").onclick = ev => {
      ev.stopPropagation();
      pg.images = pg.images.filter(k => k.id !== im.id);
      saveCurBook();
      renderObjects();
    };
    bindDragObj(box, im, true);
    layer.appendChild(box);
  });
  (pg.texts || []).forEach(tx => {
    const box = document.createElement("div");
    box.className = "v97-txt-box";
    box.style.left = (tx.x * 100) + "%";
    box.style.top = (tx.y * 100) + "%";
    box.style.fontSize = (tx.size || 18) + "px";
    box.style.color = tx.color || "#1e293b";
    const sp = document.createElement("span");
    sp.textContent = tx.text;
    const del = document.createElement("span");
    del.className = "x";
    del.textContent = "×";
    del.onclick = ev => {
      ev.stopPropagation();
      pg.texts = pg.texts.filter(k => k.id !== tx.id);
      saveCurBook();
      renderObjects();
    };
    box.ondblclick = ev => {
      ev.stopPropagation();
      const nt = prompt("修改文字内容：", tx.text);
      if (nt !== null && nt.trim()) {
        tx.text = nt.trim();
        saveCurBook();
        renderObjects();
      }
    };
    box.appendChild(sp);
    box.appendChild(del);
    bindDragObj(box, tx, false);
    layer.appendChild(box);
  });
}

function bindCanvasEvents() {
  const cv = fn.host?.querySelector("#v97Canvas");
  if (!cv || cv._bound) return;
  cv._bound = true;
  let drawing = false, curSk = null, dragSk = false, dragLast = null;

  const hitStroke = pt => {
    const pg = curPage();
    if (!pg) return -1;
    const arr = pg.strokes || [];
    for (let i = arr.length - 1; i >= 0; i--) {
      const pts = arr[i].pts || [];
      for (let j = 0; j < pts.length; j++) {
        const dx = pts[j][0] - pt[0], dy = pts[j][1] - pt[1];
        if (dx * dx + dy * dy < 0.0006) return i;
      }
    }
    return -1;
  };
  const norm = ev => {
    const r = cv.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (ev.clientX - r.left) / (r.width || 1))),
      Math.max(0, Math.min(1, (ev.clientY - r.top) / (r.height || 1)))
    ];
  };
  const eraseAt = pt => {
    const pg = curPage();
    if (!pg) return;
    const before = (pg.strokes || []).length;
    pg.strokes = (pg.strokes || []).filter(sk => !(sk.pts || []).some(p => {
      const dx = p[0] - pt[0], dy = p[1] - pt[1];
      return dx * dx + dy * dy < 0.00055;
    }));
    if (pg.strokes.length !== before) {
      saveCurBook();
      drawPageStrokes();
    }
  };

  cv.addEventListener("pointerdown", ev => {
    if (localStorage.getItem("kaoyan28_pen_only") === "1" && ev.pointerType === "touch" && (fn.tool === "pen" || fn.tool === "hl" || fn.tool === "eraser")) {
      return;
    }
    const pt0 = norm(ev);
    if (fn.tool === "select") {
      const hi = hitStroke(pt0);
      fn.selStroke = hi;
      if (hi >= 0) {
        ev.preventDefault();
        dragSk = true;
        dragLast = pt0;
        cv.setPointerCapture?.(ev.pointerId);
      }
      renderStudio();
      return;
    }
    ev.preventDefault();
    const pg = curPage();
    if (!pg) return;
    if (fn.tool === "text") {
      const txt = prompt("输入文字（双击已贴文字可修改）：");
      if (txt && txt.trim()) {
        pg.texts = pg.texts || [];
        pg.texts.push({ id: noteUid(), x: pt0[0], y: pt0[1], size: fn.fontSize, color: fn.color, text: txt.trim() });
        saveCurBook();
        renderObjects();
      }
      return;
    }
    cv.setPointerCapture?.(ev.pointerId);
    drawing = true;
    if (fn.tool === "eraser") { eraseAt(pt0); return; }
    curSk = { tool: fn.tool, color: fn.color, w: fn.width, dashed: Boolean(fn.dashed), pts: [pt0] };
  });

  cv.addEventListener("pointermove", ev => {
    if (dragSk && fn.selStroke >= 0) {
      ev.preventDefault();
      const pNow = norm(ev);
      const dx = pNow[0] - dragLast[0], dy = pNow[1] - dragLast[1];
      dragLast = pNow;
      const pgD = curPage();
      if (pgD?.strokes?.[fn.selStroke]) {
        pgD.strokes[fn.selStroke].pts.forEach(p => {
          p[0] = Math.max(0, Math.min(1, p[0] + dx));
          p[1] = Math.max(0, Math.min(1, p[1] + dy));
        });
        drawPageStrokes();
      }
      return;
    }
    if (!drawing) return;
    ev.preventDefault();
    const pt = norm(ev);
    if (fn.tool === "eraser") { eraseAt(pt); return; }
    if (!curSk) return;
    const last = curSk.pts[curSk.pts.length - 1];
    if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 0.002) return;
    curSk.pts.push(pt);
    const ctx = cv.getContext("2d");
    const W = 794, H = 1123;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = curSk.color;
    ctx.globalAlpha = curSk.tool === "hl" ? 0.32 : 1;
    ctx.lineWidth = curSk.tool === "hl" ? Math.max(12, curSk.w * 4.5) : curSk.w;
    if (curSk.dashed) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(last[0] * W, last[1] * H);
    ctx.lineTo(pt[0] * W, pt[1] * H);
    ctx.stroke();
    ctx.restore();
  });

  const end = () => {
    if (dragSk) {
      dragSk = false;
      dragLast = null;
      saveCurBook();
      return;
    }
    if (!drawing) return;
    drawing = false;
    if (curSk && curSk.pts.length) {
      const pg = curPage();
      if (pg) {
        pg.strokes = pg.strokes || [];
        pg.strokes.push(curSk);
        fn.redoStack = [];
        saveCurBook();
      }
      curSk = null;
      drawPageStrokes();
      const cntEl = fn.host?.querySelector(`[data-pg-strokes="${CSS.escape(curPage()?.id || "")}"]`);
      if (cntEl && curPage()) cntEl.textContent = String((curPage().strokes || []).length);
    }
  };
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);
}

// ================= Export & Attachment Helpers =================
function renderPageToDataUrl(pg) {
  return new Promise(resolve => {
    const W = 794 * 2, H = 1123 * 2;
    const out = document.createElement("canvas");
    out.width = W;
    out.height = H;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#fffef9";
    ctx.fillRect(0, 0, W, H);

    // 同步绘出底纹（点阵/方格/横线）
    ctx.save();
    if (pg.paper === "dot") {
      ctx.fillStyle = "rgba(148,163,184,0.38)";
      for (let x = 22; x < W; x += 44) {
        for (let y = 22; y < H; y += 44) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pg.paper === "grid") {
      ctx.strokeStyle = "rgba(148,163,184,0.2)";
      ctx.lineWidth = 1.5;
      for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    } else if (pg.paper === "line") {
      ctx.strokeStyle = "rgba(148,163,184,0.28)";
      ctx.lineWidth = 1.5;
      for (let y = 60; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    }
    ctx.restore();

    const imgs = pg.images || [];
    Promise.all(imgs.map(im => new Promise(res => {
      const el = new Image();
      el.onload = () => res({ el, im });
      el.onerror = () => res(null);
      el.src = im.src;
    }))).then(loaded => {
      loaded.forEach(item => {
        if (!item) return;
        const iw = item.im.w * W;
        const ih = iw * (item.el.naturalHeight / (item.el.naturalWidth || 1));
        ctx.drawImage(item.el, item.im.x * W, item.im.y * H, iw, ih);
      });
      (pg.strokes || []).forEach(sk => {
        if (!sk.pts || !sk.pts.length) return;
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = sk.color || "#1e293b";
        ctx.globalAlpha = sk.tool === "hl" ? 0.32 : 1;
        ctx.lineWidth = (sk.tool === "hl" ? Math.max(12, (sk.w || 3) * 4.5) : (sk.w || 3)) * 2;
        if (sk.dashed) ctx.setLineDash([16, 12]);
        ctx.beginPath();
        ctx.moveTo(sk.pts[0][0] * W, sk.pts[0][1] * H);
        for (let i = 1; i < sk.pts.length; i++) ctx.lineTo(sk.pts[i][0] * W, sk.pts[i][1] * H);
        ctx.stroke();
        ctx.restore();
      });
      (pg.texts || []).forEach(tx => {
        ctx.fillStyle = tx.color || "#1e293b";
        ctx.font = `${(tx.size || 18) * 2}px -apple-system,'PingFang SC',sans-serif`;
        (tx.text || "").split("\n").forEach((ln, li) => {
          ctx.fillText(ln, tx.x * W, tx.y * H + (tx.size || 18) * 2 * (li + 1));
        });
      });
      resolve(out.toDataURL("image/png"));
    });
  });
}

function exportPagePng(pg) {
  renderPageToDataUrl(pg).then(url => {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${pg.title || "自由笔记"}.png`;
    a.click();
    showToast("已导出当前页 PNG");
  });
}

function printNotebook() {
  const b = curBook();
  if (!b) return;
  Promise.all(b.pages.map(renderPageToDataUrl)).then(urls => {
    const pgHtml = urls.map((u, i) => `
      <div style="page-break-after:always;text-align:center;margin-bottom:14px">
        <div class="card-sub" style="margin-bottom:4px">第 ${i + 1} / ${urls.length} 页 · ${esc(b.pages[i]?.title || "")}</div>
        <img src="${u}" alt="第${i + 1}页" style="width:100%;max-width:794px;border:1px solid #cbd5e1;border-radius:8px;background:#fff" />
      </div>
    `).join("");
    openModal({
      title: `🖨️ 自由笔记预览 · ${b.name}（共 ${urls.length} 页）`,
      wide: true,
      bodyHtml: `<div id="v97PrintRoot">${pgHtml}</div>`,
      footerHtml: `<button type="button" class="btn" data-close-modal>关闭</button><button type="button" class="btn pri" id="btnV97DoPrint">🖨️ 立即打印 / 存 PDF</button>`,
      onMount(wrap) {
        wrap.querySelector("#btnV97DoPrint")?.addEventListener("click", () => window.print());
      }
    });
  });
}

function exportNotebookJson() {
  const b = curBook();
  if (!b) return;
  const blob = new Blob([JSON.stringify(b)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `自由笔记_${subMeta(b.subject).name}_${b.name}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  showToast("已导出当前笔记包（含页面与附件）");
}

function exportAllNotebooksJson() {
  if (!fn.books.length) return showToast("暂无可备份的笔记本");
  const d = new Date();
  const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const payload = { type: "kaoyan28_freenote_full_backup", version: 1, exportedAt: new Date().toISOString(), books: fn.books };
  const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `自由笔记_全库备份_${ds}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  showToast(`已导出全部 ${fn.books.length} 本自由笔记（含所有科目与附件）`);
}

function importNotebookJson(file) {
  const fr = new FileReader();
  fr.onload = async () => {
    try {
      const raw = JSON.parse(fr.result);
      if (raw && raw.type === "kaoyan28_freenote_full_backup" && Array.isArray(raw.books)) {
        const existingIds = new Set(fn.books.map(x => x.id));
        let added = 0;
        for (const item of raw.books) {
          const nb = normalizeBook(item);
          if (existingIds.has(nb.id)) nb.id = noteUid();
          nb.updatedAt = nb.updatedAt || Date.now();
          fn.books.unshift(nb);
          await putNote(nb);
          added++;
        }
        if (added && fn.books.length) {
          fn.subFilter = "all";
          fn.bookId = fn.books[0].id;
          fn.pageId = fn.books[0].pages[0].id;
        }
        renderStudio();
        showToast(`已导入全库备份：共 ${added} 本自由笔记`);
        return;
      }
      const nb = normalizeBook(raw);
      nb.id = noteUid();
      nb.updatedAt = Date.now();
      fn.books.unshift(nb);
      fn.subFilter = "all";
      fn.bookId = nb.id;
      fn.pageId = nb.pages[0].id;
      await putNote(nb);
      renderStudio();
      showToast(`已导入笔记本：${nb.name}`);
    } catch (_) {
      showToast("笔记包文件格式无效");
    }
  };
  fr.readAsText(file);
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl || "").split(",");
  const mime = (parts[0].match(/:(.*?);/) || [])[1] || "application/octet-stream";
  const bin = atob(parts[1] || "");
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function downloadAttachment(att) {
  try {
    const blob = dataUrlToBlob(att.dataUrl);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = att.name || "附件";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  } catch (e) {
    showToast(`下载失败：${e?.message || e}`);
  }
}

function previewAttachment(att) {
  const name = att.name || "附件";
  const type = att.type || "";
  const isPdf = /pdf/i.test(type) || /\.pdf$/i.test(name);
  const isImg = /^image\//i.test(type) || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name);
  const isTxt = /^text\//i.test(type) || /\.(txt|md|csv|json|log)$/i.test(name);

  if (isPdf) {
    const blob = dataUrlToBlob(att.dataUrl);
    openPdfReader({ blob, title: name, pdfKey: `fn_att::${att.id}` });
    return;
  }

  if (isImg) {
    openModal({
      title: `🖼️ ${name}`,
      wide: true,
      bodyHtml: `<div style="text-align:center"><img src="${esc(att.dataUrl)}" alt="${esc(name)}" style="max-width:100%;border-radius:8px;box-shadow:var(--shadow-sm)" /></div>`,
      footerHtml: `<button type="button" class="btn" id="btnAttModDl">⬇️ 下载原文件</button><button type="button" class="btn pri" id="btnAttModIns">🖼️ 插入当前画布</button><button type="button" class="btn" data-close-modal>关闭</button>`,
      onMount(wrap, close) {
        wrap.querySelector("#btnAttModDl")?.addEventListener("click", () => downloadAttachment(att));
        wrap.querySelector("#btnAttModIns")?.addEventListener("click", () => {
          const pg = curPage();
          if (pg) {
            pg.images = pg.images || [];
            pg.images.push({ id: noteUid(), x: 0.1, y: 0.2, w: 0.48, src: att.dataUrl });
            fn.tool = "select";
            saveCurBook();
            renderStudio();
            showToast("已将附件图片插入当前画布");
          }
          close();
        });
      }
    });
    return;
  }

  if (isTxt) {
    const blob = dataUrlToBlob(att.dataUrl);
    blob.text().then(txt => {
      openModal({
        title: `📄 ${name}`,
        wide: true,
        bodyHtml: `<pre style="background:var(--bg-subtle);padding:14px;border-radius:10px;white-space:pre-wrap;font-size:13px;line-height:1.7;margin:0;color:var(--text-main)">${esc(txt)}</pre>`,
        footerHtml: `<button type="button" class="btn pri" id="btnAttModDl">⬇️ 下载原文件</button><button type="button" class="btn" data-close-modal>关闭</button>`,
        onMount(wrap) {
          wrap.querySelector("#btnAttModDl")?.addEventListener("click", () => downloadAttachment(att));
        }
      });
    });
    return;
  }

  openModal({
    title: `📎 ${name}`,
    bodyHtml: `
      <div style="text-align:center;padding:18px 8px;line-height:1.8">
        <div style="font-size:32px;margin-bottom:8px">📄</div>
        <strong>${esc(name)}</strong>
        <div class="card-sub" style="margin-top:8px">浏览器离线环境不支持直接在线预览 Word / PPT / 压缩包格式，请点击下方下载用本机软件打开，或另存为 PDF 后上传即可直接批注阅读。</div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn pri" id="btnAttModDl">⬇️ 下载原文件</button><button type="button" class="btn" data-close-modal>关闭</button>`,
    onMount(wrap) {
      wrap.querySelector("#btnAttModDl")?.addEventListener("click", () => downloadAttachment(att));
    }
  });
}

// ================= Render Studio =================
function renderStudio() {
  const host = fn.host;
  if (!host) return;
  const b = curBook();
  const pg = curPage();
  if (!b || !pg) return;
  const vis = visibleBooks();
  const sm = subMeta(b.subject);
  const paperNames = { dot: "底纹：点阵", grid: "底纹：方格", line: "底纹：横线", blank: "底纹：空白" };
  const penOnlyOn = localStorage.getItem("kaoyan28_pen_only") === "1";
  document.body.classList.toggle("v96-pen-only", penOnlyOn);
  const scaledW = Math.round(794 * fn.zoom);
  const scaledH = Math.round(1123 * fn.zoom);

  host.innerHTML = `
    <div class="v97-shell">
      <aside class="v97-side ${fn.sidebarOpen ? "" : "collapsed"}">
        <div class="v97-side-hd">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
            <b style="font-size:13.5px">📝 自由笔记 · 分科归档</b>
            <span style="font-size:10.5px;color:var(--text-muted)">${fn.books.length} 本</span>
          </div>
          <div class="v97-sub-pills">
            <button type="button" class="v97-sub-pill ${fn.subFilter === "all" ? "on" : ""}" data-v97="sflt:all">全部</button>
            ${SUBS.map(s => `<button type="button" class="v97-sub-pill ${fn.subFilter === s.id ? "on" : ""}" data-v97="sflt:${s.id}">${s.name}</button>`).join("")}
          </div>
          <div style="display:flex;gap:4px;margin-bottom:6px">
            <select id="v97NewSub" class="v97-btn" style="padding:4px 5px;font-size:11px">
              ${SUBS.map(s => `<option value="${s.id}" ${fn.newSub === s.id ? "selected" : ""}>${s.name}</option>`).join("")}
            </select>
            <button type="button" class="v97-btn pri" style="flex:1;justify-content:center" data-v97="nb-add">＋ 新建笔记本</button>
          </div>
          <label class="v97-btn" style="width:100%;justify-content:center;cursor:pointer;font-size:11px">
            📥 导入笔记包(.json)
            <input id="v97ImpNb" type="file" accept=".json" style="display:none" />
          </label>
        </div>

        <div class="v97-side-list">
          <div style="font-size:11px;color:var(--text-muted);font-weight:700;padding:4px 6px">笔记本项目 (${vis.length})</div>
          ${vis.length ? vis.map(bk => {
            const m = subMeta(bk.subject);
            return `
              <div class="v97-nb-item ${bk.id === b.id ? "on" : ""}" data-v97="nb-sel:${esc(bk.id)}">
                <div style="min-width:0;display:flex;align-items:center;gap:5px">
                  <span style="font-size:10px;padding:1px 5px;border-radius:999px;background:${m.bg};color:${m.fg};flex-shrink:0">${m.name}</span>
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(bk.name)}</span>
                </div>
                <div style="display:flex;align-items:center;gap:4px;flex-shrink:0">
                  <span data-v97="nb-pin:${esc(bk.id)}" style="cursor:pointer;font-size:12px;color:${bk.pinned ? "#f59e0b" : "#94a3b8"}" title="${bk.pinned ? "取消置顶" : "置顶常用笔记本"}">${bk.pinned ? "★" : "☆"}</span>
                  <span style="font-size:10.5px;opacity:.7">${bk.pages.length}页</span>
                  ${fn.books.length > 1 ? `<span data-v97="nb-del:${esc(bk.id)}" style="color:#ef4444;padding:0 3px" title="删除笔记本">×</span>` : ""}
                </div>
              </div>
            `;
          }).join("") : `<div style="font-size:12px;color:var(--text-muted);padding:8px">该科目下暂无笔记，点上方新建</div>`}

          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 6px 4px">
            <span style="font-size:11px;color:var(--text-muted);font-weight:700">当前本页面</span>
            <button type="button" class="v97-btn" style="padding:2px 8px;font-size:11px" data-v97="pg-add">＋ 加页</button>
          </div>
          ${b.pages.map((p, idx) => `
            <div class="v97-pg-item ${p.id === pg.id ? "on" : ""}" data-v97="pg-sel:${esc(p.id)}">
              <div style="min-width:0">
                <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.title || `第 ${idx + 1} 页`)}</div>
                <div style="font-size:10.5px;color:var(--text-muted)">第 ${idx + 1} 页 · 笔迹 <span data-pg-strokes="${esc(p.id)}">${(p.strokes || []).length}</span></div>
              </div>
              ${b.pages.length > 1 ? `<span data-v97="pg-del:${esc(p.id)}" style="color:#ef4444;padding:0 4px" title="删除此页">×</span>` : ""}
            </div>
          `).join("")}
        </div>
      </aside>

      <div class="v97-main">
        <div class="v97-top">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">
            <button type="button" class="v97-btn" data-v97="toggle-side">${fn.sidebarOpen ? "◀ 收起栏" : "▶ 笔记本"}</button>
            <select id="v97CurSub" class="v97-btn" style="background:${sm.bg};color:${sm.fg};border-color:transparent" title="切换当前笔记本归属科目">
              ${SUBS.map(s => `<option value="${s.id}" ${b.subject === s.id ? "selected" : ""}>📂 ${s.name}</option>`).join("")}
            </select>
            <button type="button" class="v97-btn" style="border-color:transparent;background:transparent;font-weight:800;font-size:13px" data-v97="nb-rename" title="点击重命名笔记本">${esc(b.name)}</button>
            <span style="opacity:.4">/</span>
            <b style="font-size:13px;cursor:pointer" data-v97="pg-rename" title="点击重命名当前页">${esc(pg.title)} ✎</b>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:5px">
            <label class="v97-btn ok" style="cursor:pointer">
              📎 上传附件
              <input id="v97AttInp" type="file" multiple style="display:none" />
            </label>
            <button type="button" class="v97-btn ${fn.attOpen ? "on" : ""}" data-v97="att-toggle">📁 附件(${(b.attachments || []).length})</button>
            <button type="button" class="v97-btn" data-v97="undo">↩️ 撤销</button>
            <button type="button" class="v97-btn" data-v97="redo">↪️ 重做</button>
            <button type="button" class="v97-btn" data-v97="clear">🗑️ 清空</button>
            <button type="button" class="v97-btn pri" data-v97="export-png">📷 导出PNG</button>
            <button type="button" class="v97-btn warm" data-v97="print-pdf">🖨️ 打印/PDF</button>
            <button type="button" class="v97-btn" data-v97="export-json" title="导出当前笔记本与附件">📦 导出本本</button>
            <button type="button" class="v97-btn" data-v97="export-all-json" title="一键导出全部科目自由笔记与附件">💾 全库备份</button>
          </div>
        </div>

        ${fn.attOpen ? `
          <div class="v97-att-bar">
            <span style="font-size:11.5px;font-weight:700;color:var(--text-muted)">📎 本笔记本附件（${(b.attachments || []).length}）：</span>
            ${(b.attachments || []).length ? (b.attachments || []).map(att => {
              const isImg = /^image\//i.test(att.type || "");
              return `
                <span class="v97-att-chip">
                  <span>${isImg ? "🖼️" : "📄"} ${esc(att.name)} <span style="opacity:.65">(${fmtBytes(att.size || 0)})</span></span>
                  <button type="button" class="v97-btn ok" style="padding:1px 6px;font-size:11px" data-v97="att-open:${esc(att.id)}">👁️ 打开</button>
                  <button type="button" class="v97-btn" style="padding:1px 6px;font-size:11px" data-v97="att-dl:${esc(att.id)}">下载</button>
                  ${isImg ? `<button type="button" class="v97-btn pri" style="padding:1px 6px;font-size:11px" data-v97="att-ins:${esc(att.id)}">插画布</button>` : ""}
                  <button type="button" class="v97-btn" style="padding:1px 5px;font-size:11px;color:#ef4444" data-v97="att-del:${esc(att.id)}">×</button>
                </span>
              `;
            }).join("") : `<span style="font-size:11.5px;color:var(--text-muted)">暂无附件，点上方「📎 上传附件」可存入 PDF、Word、讲义图片等资料。</span>`}
          </div>
        ` : ""}

        <div class="v97-bar">
          <button type="button" class="v97-btn ${fn.tool === "select" ? "on" : ""}" data-v97="tool:select">🖱️ 选择/拖动</button>
          <button type="button" class="v97-btn ${fn.tool === "pen" ? "on" : ""}" data-v97="tool:pen">✏️ 画笔</button>
          <button type="button" class="v97-btn ${fn.tool === "hl" ? "on" : ""}" data-v97="tool:hl">🖍️ 荧光笔</button>
          <button type="button" class="v97-btn ${fn.tool === "eraser" ? "on" : ""}" data-v97="tool:eraser">🧹 橡皮</button>
          <button type="button" class="v97-btn ${fn.tool === "text" ? "on" : ""}" data-v97="tool:text">T 文字</button>
          <label class="v97-btn" style="cursor:pointer">
            🖼️ 插图
            <input id="v97ImgInp" type="file" accept="image/*" style="display:none" />
          </label>
          <span style="width:1px;height:18px;background:var(--border-strong);margin:0 2px"></span>
          ${COLORS.map(c => `<button type="button" class="v97-dot ${fn.color === c ? "on" : ""}" style="background:${c}" data-v97="clr:${c}" title="${c}"></button>`).join("")}
          <label style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:var(--text-muted)">
            粗细<input id="v97Width" type="range" min="1" max="10" value="${fn.width}" style="width:66px" />
          </label>
          <select id="v97FontSz" class="v97-btn" title="文字字号">
            ${[15, 18, 24, 30].map(sz => `<option value="${sz}" ${fn.fontSize === sz ? "selected" : ""}>${sz}px</option>`).join("")}
          </select>
          <input id="v97CustomClr" type="color" value="${esc(fn.color)}" title="自定义画笔颜色" style="width:24px;height:24px;border:none;background:none;cursor:pointer;padding:0" />
          <button type="button" class="v97-btn ${penOnlyOn ? "on" : ""}" data-v97="toggle-penonly" title="开启后仅触控笔/鼠标书写，手掌搭屏不误触">${penOnlyOn ? "✍️ 仅笔写:开" : "✍️ 防误触"}</button>
          <button type="button" class="v97-btn ${fn.dashed ? "on" : ""}" data-v97="toggle-dash" title="实线/虚线画笔">${fn.dashed ? "┄ 虚线" : "━ 实线"}</button>
          <button type="button" class="v97-btn" data-v97="paper">${paperNames[pg.paper] || "底纹：点阵"}</button>
        </div>

        ${fn.tool === "select" && fn.selStroke >= 0 && pg.strokes?.[fn.selStroke] ? (() => {
          const ssk = pg.strokes[fn.selStroke];
          return `
            <div class="v97-sk-bar">
              <b>✏️ 已选中笔迹（可直接拖动移动）：</b>
              ${COLORS.map(c => `<button type="button" class="v97-dot ${ssk.color === c ? "on" : ""}" style="background:${c}" data-v97="sk-clr:${c}" title="修改笔迹颜色"></button>`).join("")}
              <button type="button" class="v97-btn" data-v97="sk-w-">变细</button>
              <button type="button" class="v97-btn" data-v97="sk-w+">变粗</button>
              <button type="button" class="v97-btn" data-v97="sk-dash">${ssk.dashed ? "改为实线" : "改为虚线"}</button>
              <button type="button" class="v97-btn" data-v97="sk-hl">${ssk.tool === "hl" ? "转为画笔" : "转为荧光笔"}</button>
              <button type="button" class="v97-btn" style="color:#ef4444" data-v97="sk-del">🗑️ 删除此笔迹</button>
              <button type="button" class="v97-btn" data-v97="sk-desel">完成</button>
            </div>
          `;
        })() : ""}

        <div class="v97-stage" id="v97Stage">
          <div class="v97-a4-holder" style="width:${scaledW}px;height:${scaledH}px">
            <div id="v97A4" class="v97-a4 paper-${esc(pg.paper || "dot")}" style="transform:scale(${fn.zoom})">
              <canvas id="v97Canvas" class="v97-cv ${fn.tool === "select" ? "select" : "draw"}"></canvas>
              <div id="v97ObjLayer" class="v97-obj-layer"></div>
            </div>
          </div>
        </div>

        <div class="v97-zoom-pill">
          <button type="button" class="v97-btn" style="padding:2px 7px" data-v97="z-">-</button>
          <span class="tabular">${Math.round(fn.zoom * 100)}%</span>
          <button type="button" class="v97-btn" style="padding:2px 7px" data-v97="z+">+</button>
          <button type="button" class="v97-btn" style="padding:2px 7px" data-v97="z1">100%</button>
        </div>
      </div>
    </div>
  `;

  drawPageStrokes();
  renderObjects();
  bindCanvasEvents();
}

// ================= Scoped Host Delegation =================
function bindHostEvents(host) {
  if (host._v97Bound) return;
  host._v97Bound = true;

  host.addEventListener("click", e => {
    const el = e.target.closest?.("[data-v97]");
    if (!el) return;
    const act = el.getAttribute("data-v97");
    const b = curBook();
    const pg = curPage();

    if (act === "toggle-side") { fn.sidebarOpen = !fn.sidebarOpen; renderStudio(); }
    else if (act === "att-toggle") { fn.attOpen = !fn.attOpen; renderStudio(); }
    else if (act.startsWith("sflt:")) {
      fn.subFilter = act.slice(5);
      if (fn.subFilter !== "all") fn.newSub = fn.subFilter;
      const vis = visibleBooks();
      if (vis.length && !vis.some(x => x.id === fn.bookId)) {
        fn.bookId = vis[0].id;
        fn.pageId = vis[0].pages[0].id;
      }
      renderStudio();
    }
    else if (act.startsWith("tool:")) {
      fn.tool = act.slice(5);
      if (fn.tool !== "select") fn.selStroke = -1;
      renderStudio();
    }
    else if (act === "toggle-penonly") {
      const nextP = localStorage.getItem("kaoyan28_pen_only") !== "1";
      localStorage.setItem("kaoyan28_pen_only", nextP ? "1" : "0");
      document.body.classList.toggle("v96-pen-only", nextP);
      renderStudio();
      showToast(nextP ? "已开启仅触控笔书写（手掌防误触）" : "已关闭防误触，手指也可书写");
    }
    else if (act === "toggle-dash") { fn.dashed = !fn.dashed; renderStudio(); }
    else if (act.startsWith("sk-clr:") && pg?.strokes?.[fn.selStroke]) {
      pg.strokes[fn.selStroke].color = act.slice(7); saveCurBook(); renderStudio();
    }
    else if (act === "sk-w-" && pg?.strokes?.[fn.selStroke]) {
      pg.strokes[fn.selStroke].w = Math.max(1, (pg.strokes[fn.selStroke].w || 3) - 1); saveCurBook(); renderStudio();
    }
    else if (act === "sk-w+" && pg?.strokes?.[fn.selStroke]) {
      pg.strokes[fn.selStroke].w = Math.min(12, (pg.strokes[fn.selStroke].w || 3) + 1); saveCurBook(); renderStudio();
    }
    else if (act === "sk-dash" && pg?.strokes?.[fn.selStroke]) {
      pg.strokes[fn.selStroke].dashed = !pg.strokes[fn.selStroke].dashed; saveCurBook(); renderStudio();
    }
    else if (act === "sk-hl" && pg?.strokes?.[fn.selStroke]) {
      pg.strokes[fn.selStroke].tool = pg.strokes[fn.selStroke].tool === "hl" ? "pen" : "hl"; saveCurBook(); renderStudio();
    }
    else if (act === "sk-del" && pg?.strokes?.[fn.selStroke]) {
      pg.strokes.splice(fn.selStroke, 1); fn.selStroke = -1; saveCurBook(); renderStudio();
    }
    else if (act === "sk-desel") { fn.selStroke = -1; renderStudio(); }
    else if (act.startsWith("clr:")) {
      fn.color = act.slice(4);
      if (fn.tool === "select" || fn.tool === "eraser") fn.tool = "pen";
      renderStudio();
    }
    else if (act === "paper" && pg) {
      const ord = ["dot", "grid", "line", "blank"];
      pg.paper = ord[(ord.indexOf(pg.paper || "dot") + 1) % ord.length];
      saveCurBook();
      renderStudio();
    }
    else if (act === "nb-add") {
      const selSub = host.querySelector("#v97NewSub")?.value || fn.newSub || "signal";
      const nm = prompt(`新建「${subMeta(selSub).name}」笔记本名称：`, `${subMeta(selSub).name}重点笔记`);
      if (!nm || !nm.trim()) return;
      const pid = noteUid();
      const nb = {
        id: noteUid(),
        name: nm.trim(),
        title: nm.trim(),
        subject: selSub,
        updatedAt: Date.now(),
        attachments: [],
        pages: [{ id: pid, title: "第 1 页", paper: "dot", strokes: [], texts: [], images: [] }]
      };
      fn.books.unshift(nb);
      fn.bookId = nb.id;
      fn.pageId = pid;
      if (fn.subFilter !== "all" && fn.subFilter !== selSub) fn.subFilter = selSub;
      inFlightSave = putNote(nb);
      renderStudio();
      showToast(`已新建「${subMeta(selSub).name}」笔记本：${nb.name}`);
    }
    else if (act === "nb-rename" && b) {
      const nm = prompt("重命名当前笔记本：", b.name);
      if (nm && nm.trim()) {
        b.name = nm.trim();
        saveCurBook();
        renderStudio();
      }
    }
    else if (act.startsWith("nb-del:")) {
      e.stopPropagation();
      if (fn.books.length <= 1 || !confirm("删除整本笔记及其附件？")) return;
      const did = act.slice(7);
      fn.books = fn.books.filter(x => x.id !== did);
      deleteNote(did);
      if (fn.bookId === did) {
        fn.bookId = fn.books[0].id;
        fn.pageId = fn.books[0].pages[0].id;
      }
      renderStudio();
    }
    else if (act.startsWith("nb-pin:")) {
      e.stopPropagation();
      const pid = act.slice(7);
      const tb = fn.books.find(x => x.id === pid);
      if (tb) {
        tb.pinned = !tb.pinned;
        inFlightSave = putNote(tb);
        renderStudio();
        showToast(tb.pinned ? `已置顶笔记本：${tb.name}` : "已取消置顶");
      }
    }
    else if (act.startsWith("nb-sel:")) {
      fn.bookId = act.slice(7);
      const nb2 = curBook();
      fn.pageId = nb2?.pages?.[0]?.id || null;
      fn.redoStack = [];
      fn.selStroke = -1;
      renderStudio();
    }
    else if (act === "pg-add" && b) {
      const np = { id: noteUid(), title: `第 ${b.pages.length + 1} 页`, paper: pg?.paper || "dot", strokes: [], texts: [], images: [] };
      b.pages.push(np);
      fn.pageId = np.id;
      fn.redoStack = [];
      fn.selStroke = -1;
      saveCurBook();
      renderStudio();
    }
    else if (act.startsWith("pg-del:") && b) {
      e.stopPropagation();
      if (b.pages.length <= 1 || !confirm("删除这一页？")) return;
      const pid2 = act.slice(7);
      b.pages = b.pages.filter(p => p.id !== pid2);
      if (fn.pageId === pid2) fn.pageId = b.pages[0].id;
      saveCurBook();
      renderStudio();
    }
    else if (act.startsWith("pg-sel:")) {
      fn.pageId = act.slice(7);
      fn.redoStack = [];
      fn.selStroke = -1;
      renderStudio();
    }
    else if (act === "pg-rename" && pg) {
      const nt = prompt("重命名当前页：", pg.title);
      if (nt && nt.trim()) {
        pg.title = nt.trim();
        saveCurBook();
        renderStudio();
      }
    }
    else if (act.startsWith("att-open:") && b) {
      const attOpen = (b.attachments || []).find(x => x.id === act.slice(9));
      if (attOpen) previewAttachment(attOpen);
    }
    else if (act.startsWith("att-dl:") && b) {
      const att = (b.attachments || []).find(x => x.id === act.slice(7));
      if (att) downloadAttachment(att);
    }
    else if (act.startsWith("att-ins:") && b && pg) {
      const att2 = (b.attachments || []).find(x => x.id === act.slice(8));
      if (att2) {
        pg.images = pg.images || [];
        pg.images.push({ id: noteUid(), x: 0.1, y: 0.2, w: 0.48, src: att2.dataUrl });
        fn.tool = "select";
        saveCurBook();
        renderStudio();
        showToast("已将附件图片插入当前画布");
      }
    }
    else if (act.startsWith("att-del:") && b) {
      const aid = act.slice(8);
      b.attachments = (b.attachments || []).filter(x => x.id !== aid);
      saveCurBook();
      renderStudio();
    }
    else if (act === "undo" && pg && pg.strokes.length) {
      fn.redoStack.push(pg.strokes.pop());
      saveCurBook();
      drawPageStrokes();
      const cntEl = host.querySelector(`[data-pg-strokes="${CSS.escape(pg.id)}"]`);
      if (cntEl) cntEl.textContent = String(pg.strokes.length);
    }
    else if (act === "redo" && pg && fn.redoStack.length) {
      pg.strokes.push(fn.redoStack.pop());
      saveCurBook();
      drawPageStrokes();
      const cntEl = host.querySelector(`[data-pg-strokes="${CSS.escape(pg.id)}"]`);
      if (cntEl) cntEl.textContent = String(pg.strokes.length);
    }
    else if (act === "clear" && pg) {
      if (!confirm("清空当前页所有笔迹、文字和插图？")) return;
      pg.strokes = [];
      pg.texts = [];
      pg.images = [];
      fn.redoStack = [];
      fn.selStroke = -1;
      saveCurBook();
      renderStudio();
    }
    else if (act === "z-") { fn.zoom = Math.max(0.45, Math.round((fn.zoom - 0.15) * 100) / 100); renderStudio(); }
    else if (act === "z+") { fn.zoom = Math.min(2.2, Math.round((fn.zoom + 0.15) * 100) / 100); renderStudio(); }
    else if (act === "z1") { fn.zoom = 1; renderStudio(); }
    else if (act === "export-png" && pg) { exportPagePng(pg); }
    else if (act === "print-pdf") { printNotebook(); }
    else if (act === "export-json") { exportNotebookJson(); }
    else if (act === "export-all-json") { exportAllNotebooksJson(); }
  });

  host.addEventListener("input", e => {
    const t = e.target;
    if (!t) return;
    if (t.id === "v97Width") {
      fn.width = Number(t.value) || 3;
    } else if (t.id === "v97CustomClr") {
      fn.color = t.value;
      const pg = curPage();
      if (fn.tool === "select" && fn.selStroke >= 0 && pg?.strokes?.[fn.selStroke]) {
        pg.strokes[fn.selStroke].color = fn.color;
        saveCurBook();
        drawPageStrokes();
      }
    }
  });

  host.addEventListener("change", e => {
    const t = e.target;
    if (!t) return;
    if (t.id === "v97FontSz") {
      fn.fontSize = Number(t.value) || 18;
    } else if (t.id === "v97NewSub") {
      fn.newSub = t.value;
    } else if (t.id === "v97CurSub") {
      const b = curBook();
      if (b) {
        b.subject = t.value;
        saveCurBook();
        renderStudio();
        showToast(`已归类至「${subMeta(t.value).name}」`);
      }
    } else if (t.id === "v97ImgInp" && t.files?.[0]) {
      const pg = curPage();
      if (!pg) return;
      const fr = new FileReader();
      fr.onload = () => {
        pg.images = pg.images || [];
        pg.images.push({ id: noteUid(), x: 0.1, y: 0.22, w: 0.45, src: fr.result });
        fn.tool = "select";
        saveCurBook();
        renderStudio();
        showToast("已插入图片，可拖动与右下角缩放");
      };
      fr.readAsDataURL(t.files[0]);
      t.value = "";
    } else if (t.id === "v97AttInp" && t.files?.length) {
      const b2 = curBook();
      if (!b2) return;
      const files = Array.from(t.files);
      let left = files.length;
      files.forEach(f => {
        const fr = new FileReader();
        fr.onload = () => {
          b2.attachments = b2.attachments || [];
          b2.attachments.unshift({ id: noteUid(), name: f.name, type: f.type, size: f.size, addedAt: Date.now(), dataUrl: fr.result });
          if (--left === 0) {
            fn.attOpen = true;
            saveCurBook();
            renderStudio();
            showToast(`已上传 ${files.length} 个附件至当前笔记`);
          }
        };
        fr.readAsDataURL(f);
      });
      t.value = "";
    } else if (t.id === "v97ImpNb" && t.files?.[0]) {
      importNotebookJson(t.files[0]);
      t.value = "";
    }
  });
}

export async function renderNotesPage(host) {
  await flushPendingNoteSave();
  injectStyle();
  fn.host = host;
  bindHostEvents(host);

  const rawBooks = await getAllNotes();
  fn.books = (rawBooks && rawBooks.length ? rawBooks : [defaultBook()]).map(normalizeBook);
  if (!rawBooks || !rawBooks.length) {
    await putNote(fn.books[0]);
  }
  if (!fn.bookId || !fn.books.some(b => b.id === fn.bookId)) {
    fn.bookId = fn.books[0].id;
  }
  const activeBook = curBook();
  if (!fn.pageId || !activeBook.pages.some(p => p.id === fn.pageId)) {
    fn.pageId = activeBook.pages[0].id;
  }
  renderStudio();
}
