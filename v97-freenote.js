/* v98 独立「自由笔记」工作台（顶栏入口 + 科目分类归纳 + 附件上传管理 + 多格式导出）
   - 入口移至顶栏模式切换条「打卡 | 绘图台 | 自由笔记」，不占用左侧导航栏
   - 支持按科目（844信号 / 数学二 / 考研英语 / 考研政治 / 复试电路 / 综合通用）分类新建、筛选与归档笔记本
   - 支持上传任意学习附件（PDF / Word / 图片 / 文档）随笔记项目存本机 IndexedDB，支持下载、图片一键插画布与删除
   - 支持导出当前页 PNG、整本打印/存 PDF、导出/导入完整笔记包（.json，含所有页面与附件） */
(function () {
  "use strict";

  var DB_NAME = "kaoyan28_freenote_db_v97";
  var STORE = "notebooks";
  var COLORS = ["#1e293b", "#ef4444", "#2563eb", "#10b981", "#f59e0b", "#8b5cf6"];
  var SUBS = [
    { id: "signal", name: "844信号", bg: "#ccfbf1", fg: "#0f766e" },
    { id: "math", name: "数学二", bg: "#dbeafe", fg: "#1d4ed8" },
    { id: "english", name: "考研英语", bg: "#fef3c7", fg: "#b45309" },
    { id: "politics", name: "考研政治", bg: "#ede9fe", fg: "#6d28d9" },
    { id: "retest", name: "复试电路", bg: "#e0e7ff", fg: "#3730a3" },
    { id: "general", name: "综合通用", bg: "#f1f5f9", fg: "#475569" }
  ];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(m) { try { if (typeof showToast === "function") showToast(m); } catch (e) {} }
  function uid() { return "fn_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6); }
  function fmtBytes(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + "MB" : (n > 1024 ? Math.round(n / 1024) + "KB" : n + "B"); }
  function subMeta(id) { return SUBS.find(function (x) { return x.id === id; }) || SUBS[5]; }

  // ================= IndexedDB =================
  function openDB() {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function dbGetAll() {
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        var req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
        req.onsuccess = function () { db.close(); resolve(req.result || []); };
        req.onerror = function () { db.close(); resolve([]); };
      });
    }).catch(function () { return []; });
  }
  function dbPut(nb) {
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(nb);
        tx.oncomplete = function () { db.close(); window.dispatchEvent(new Event("freenotes-changed")); resolve(); };
        tx.onerror = function () { db.close(); resolve(); };
      });
    }).catch(function () {});
  }
  function dbDel(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = function () { db.close(); window.dispatchEvent(new Event("freenotes-changed")); resolve(); };
        tx.onerror = function () { db.close(); resolve(); };
      });
    }).catch(function () {});
  }

  // ================= App State =================
  var fn = {
    books: [],
    bookId: null,
    pageId: null,
    subFilter: "all",
    newSub: "signal",
    sidebarOpen: true,
    attOpen: false,
    tool: "pen",
    color: "#1e293b",
    width: 3,
    dashed: false,
    selStroke: -1,
    fontSize: 18,
    zoom: 1,
    redoStack: [],
    loaded: false,
    active: false
  };

  function defaultBook() {
    var pid = uid();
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
            { id: uid(), x: 0.08, y: 0.07, size: 26, color: "#1e293b", text: "自由笔记 · 分科归档与附件管理" },
            { id: uid(), x: 0.08, y: 0.14, size: 15, color: "#64748b", text: "左侧可按科目分类新建笔记本；顶栏支持上传附件、导出 PNG / PDF 与完整笔记包。" }
          ],
          images: []
        }
      ]
    };
  }

  function normalizeBook(b) {
    if (!b.subject) b.subject = "signal";
    if (!Array.isArray(b.attachments)) b.attachments = [];
    if (!Array.isArray(b.pages) || !b.pages.length) {
      b.pages = [{ id: uid(), title: "第 1 页", paper: "dot", strokes: [], texts: [], images: [] }];
    }
    return b;
  }

  function visibleBooks() {
    var arr = fn.books.filter(function (bk) { return fn.subFilter === "all" || bk.subject === fn.subFilter; });
    return arr.slice().sort(function (a, b) {
      var pa = a.pinned ? 1 : 0, pb = b.pinned ? 1 : 0;
      if (pa !== pb) return pb - pa;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }
  function curBook() { return fn.books.find(function (b) { return b.id === fn.bookId; }) || fn.books[0]; }
  function curPage() {
    var b = curBook();
    if (!b) return null;
    return b.pages.find(function (p) { return p.id === fn.pageId; }) || b.pages[0];
  }
  function saveCurBook() {
    var b = curBook();
    if (!b) return;
    b.updatedAt = Date.now();
    dbPut(b);
  }

  // ================= Styles =================
  function injectStyle() {
    if ($("#v97FnStyle")) return;
    var s = document.createElement("style");
    s.id = "v97FnStyle";
    s.textContent = [
      "header.sticky #topSwitchFreenote{color:#fff!important}",
      "header.sticky #topSwitchFreenote.v98-top-on{background:#fff!important;color:#6F4F10!important;font-weight:700!important}",
      "body.v98-fn-active header.sticky #topSwitchCheckin{background:transparent!important;color:#fff!important}",
      "body.v98-fn-active header.sticky #topSwitchCheckin *{color:#fff!important}",
      ".v97-shell{display:flex;height:calc(100vh - 96px);min-height:560px;background:#eef2f7;border:1px solid #cbd5e1;border-radius:16px;overflow:hidden;box-shadow:0 4px 16px rgba(15,23,42,.06)}",
      ".v97-side{width:262px;flex-shrink:0;background:#f8fafc;border-right:1px solid #e2e8f0;display:flex;flex-direction:column;transition:.2s}",
      ".v97-side.collapsed{width:0;border-right:none;overflow:hidden}",
      ".v97-side-hd{padding:10px;border-bottom:1px solid #e2e8f0}",
      ".v97-side-list{flex:1;overflow-y:auto;padding:8px}",
      ".v97-sub-pills{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px}",
      ".v97-sub-pill{padding:2px 7px;border-radius:999px;font-size:11px;font-weight:600;border:1px solid #cbd5e1;background:#fff;color:#475569;cursor:pointer}",
      ".v97-sub-pill.on{background:#4f46e5;color:#fff;border-color:#4f46e5}",
      ".v97-nb-item,.v97-pg-item{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px;border-radius:10px;font-size:12.5px;cursor:pointer;margin-bottom:4px;border:1px solid transparent;color:#334155}",
      ".v97-nb-item:hover,.v97-pg-item:hover{background:#e2e8f0}",
      ".v97-nb-item.on,.v97-pg-item.on{background:#e0f2fe;border-color:#7dd3fc;color:#0369a1;font-weight:700}",
      ".v97-main{flex:1;display:flex;flex-direction:column;min-width:0;position:relative}",
      ".v97-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;padding:8px 12px;background:#fff;border-bottom:1px solid #e2e8f0}",
      ".v97-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:7px 12px;background:#fff;border-bottom:1px solid #e2e8f0}",
      ".v97-att-bar{background:#f8fafc;border-bottom:1px solid #e2e8f0;padding:8px 12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}",
      ".v97-att-chip{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:4px 8px;font-size:11.5px;color:#1e293b}",
      ".v97-btn{display:inline-flex;align-items:center;gap:4px;padding:5px 9px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#1e293b;font-size:12px;font-weight:600;cursor:pointer}",
      ".v97-btn:hover{background:#f8fafc}",
      ".v97-btn.on{background:#0284c7;color:#fff;border-color:#0284c7}",
      ".v97-btn.pri{background:#4f46e5;color:#fff;border-color:#4f46e5}",
      ".v97-btn.warm{background:#fff7ed;color:#c2410c;border-color:#fdba74}",
      ".v97-btn.ok{background:#0d9488;color:#fff;border-color:#0d9488}",
      ".v97-dot{width:19px;height:19px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}",
      ".v97-dot.on{border-color:#0f172a;transform:scale(1.16)}",
      ".v97-stage{flex:1;overflow:auto;padding:24px;display:flex;justify-content:center;align-items:flex-start;background:#e8eef5;position:relative}",
      ".v97-a4{position:relative;width:794px;height:1123px;background:#fffef9;border-radius:6px;box-shadow:0 8px 28px rgba(15,23,42,.12);transform-origin:top center;flex-shrink:0;overflow:hidden}",
      ".v97-a4.paper-dot{background-image:radial-gradient(rgba(148,163,184,.42) 1.1px,transparent 1.1px);background-size:22px 22px}",
      ".v97-a4.paper-grid{background-image:linear-gradient(to right,rgba(148,163,184,.22) 1px,transparent 1px),linear-gradient(to bottom,rgba(148,163,184,.22) 1px,transparent 1px);background-size:24px 24px}",
      ".v97-a4.paper-line{background-image:linear-gradient(to bottom,transparent 29px,rgba(148,163,184,.3) 30px);background-size:100% 30px}",
      ".v97-cv{position:absolute;inset:0;width:100%;height:100%;z-index:4}",
      ".v97-cv.draw{touch-action:none;cursor:crosshair}",
      "body.v96-pen-only .v97-cv.draw{touch-action:pan-x pan-y!important}",
      "html.dark-mode .v97-shell{background:#0f172a!important;border-color:#334155!important;color:#e2e8f0!important}",
      "html.dark-mode .v97-side,html.dark-mode .v97-top,html.dark-mode .v97-bar{background:#1e293b!important;border-color:#334155!important;color:#e2e8f0!important}",
      "html.dark-mode .v97-btn,html.dark-mode .v97-sub-pill{background:#0f172a!important;border-color:#334155!important;color:#e2e8f0!important}",
      "html.dark-mode .v97-btn.on,html.dark-mode .v97-btn.pri,html.dark-mode .v97-sub-pill.on{background:#4f46e5!important;border-color:#4f46e5!important;color:#fff!important}",
      "html.dark-mode .v97-nb-item:hover,html.dark-mode .v97-pg-item:hover{background:#334155!important}",
      "html.dark-mode .v97-nb-item.on,html.dark-mode .v97-pg-item.on{background:#312e81!important;color:#fff!important}",
      "html.dark-mode .v97-stage{background:#0b1220!important}",
      "html.dark-mode .v97-page{background-color:#f3eedf!important}",
      ".v97-cv.select{cursor:pointer;touch-action:none}",
      ".v97-sk-bar{background:#eef2ff;border-bottom:1px solid #c7d2fe;padding:6px 12px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;color:#312e81}",
      ".v97-obj-layer{position:absolute;inset:0;z-index:5;pointer-events:none}",
      ".v97-txt-box{position:absolute;pointer-events:auto;min-width:40px;padding:2px 5px;border-radius:6px;border:1px dashed transparent;white-space:pre-wrap;line-height:1.45;cursor:move;user-select:none}",
      ".v97-txt-box:hover{border-color:#38bdf8;background:rgba(224,242,254,.35)}",
      ".v97-txt-box .x,.v97-img-box .x{display:none;position:absolute;top:-10px;right:-10px;width:20px;height:20px;border-radius:50%;background:#ef4444;color:#fff;font-size:12px;line-height:20px;text-align:center;cursor:pointer;font-weight:700}",
      ".v97-txt-box:hover .x,.v97-img-box:hover .x{display:block}",
      ".v97-img-box{position:absolute;pointer-events:auto;border:1px dashed transparent;cursor:move;user-select:none}",
      ".v97-img-box:hover{border-color:#38bdf8}",
      ".v97-img-box img{display:block;width:100%;height:auto;border-radius:4px;pointer-events:none}",
      ".v97-img-box .rz{display:none;position:absolute;right:-6px;bottom:-6px;width:14px;height:14px;background:#0284c7;border-radius:3px;cursor:nwse-resize}",
      ".v97-img-box:hover .rz{display:block}",
      "@media (max-width:768px){.v97-side{position:absolute;left:0;top:0;bottom:0;z-index:20;box-shadow:4px 0 18px rgba(0,0,0,.15)}}"
    ].join("\n");
    document.head.appendChild(s);
  }

  // ================= Canvas & Objects =================
  function drawPageStrokes() {
    var cv = $("#v97Canvas"), pg = curPage();
    if (!cv || !pg) return;
    var W = 794, H = 1123, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    (pg.strokes || []).forEach(function (sk, idx) {
      if (!sk.pts || !sk.pts.length) return;
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = sk.color || "#1e293b";
      ctx.globalAlpha = sk.tool === "hl" ? 0.32 : 1;
      ctx.lineWidth = sk.tool === "hl" ? Math.max(12, sk.w * 4.5) : (sk.w || 3);
      if (sk.dashed) ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(sk.pts[0][0] * W, sk.pts[0][1] * H);
      for (var i = 1; i < sk.pts.length; i++) ctx.lineTo(sk.pts[i][0] * W, sk.pts[i][1] * H);
      if (sk.pts.length === 1) ctx.lineTo(sk.pts[0][0] * W + 0.5, sk.pts[0][1] * H + 0.5);
      ctx.stroke();
      // Selection highlight box
      if (idx === fn.selStroke && fn.tool === "select") {
        var minX = 1, maxX = 0, minY = 1, maxY = 0;
        sk.pts.forEach(function (p) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; });
        ctx.setLineDash([5, 4]);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#4f46e5";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(minX * W - 6, minY * H - 6, (maxX - minX) * W + 12, (maxY - minY) * H + 12);
      }
      ctx.restore();
    });
  }

  function renderObjects() {
    var layer = $("#v97ObjLayer"), pg = curPage();
    if (!layer || !pg) return;
    layer.innerHTML = "";
    (pg.images || []).forEach(function (im) {
      var box = document.createElement("div");
      box.className = "v97-img-box";
      box.style.left = (im.x * 100) + "%"; box.style.top = (im.y * 100) + "%"; box.style.width = (im.w * 100) + "%";
      box.innerHTML = '<img src="' + im.src + '"><span class="x" title="删除">×</span><span class="rz" title="拖拽缩放"></span>';
      box.querySelector(".x").onclick = function (ev) {
        ev.stopPropagation();
        pg.images = pg.images.filter(function (k) { return k.id !== im.id; });
        saveCurBook(); renderObjects();
      };
      bindDragObj(box, im, true);
      layer.appendChild(box);
    });
    (pg.texts || []).forEach(function (tx) {
      var box = document.createElement("div");
      box.className = "v97-txt-box";
      box.style.left = (tx.x * 100) + "%"; box.style.top = (tx.y * 100) + "%";
      box.style.fontSize = (tx.size || 18) + "px"; box.style.color = tx.color || "#1e293b";
      var sp = document.createElement("span"); sp.textContent = tx.text;
      var del = document.createElement("span"); del.className = "x"; del.textContent = "×";
      del.onclick = function (ev) {
        ev.stopPropagation();
        pg.texts = pg.texts.filter(function (k) { return k.id !== tx.id; });
        saveCurBook(); renderObjects();
      };
      box.ondblclick = function (ev) {
        ev.stopPropagation();
        var nt = prompt("修改文字内容：", tx.text);
        if (nt !== null && nt.trim()) { tx.text = nt.trim(); saveCurBook(); renderObjects(); }
      };
      box.appendChild(sp); box.appendChild(del);
      bindDragObj(box, tx, false);
      layer.appendChild(box);
    });
  }

  function bindDragObj(el, obj, resizable) {
    var mode = null, sx = 0, sy = 0, ox = 0, oy = 0, ow = 0;
    el.addEventListener("pointerdown", function (ev) {
      if (ev.target.classList.contains("x")) return;
      if (fn.tool !== "select" && fn.tool !== "text") return;
      ev.stopPropagation(); ev.preventDefault();
      mode = (resizable && ev.target.classList.contains("rz")) ? "resize" : "move";
      sx = ev.clientX; sy = ev.clientY; ox = obj.x; oy = obj.y; ow = obj.w || 0.35;
      el.setPointerCapture && el.setPointerCapture(ev.pointerId);
    });
    el.addEventListener("pointermove", function (ev) {
      if (!mode) return;
      ev.preventDefault();
      var r = $("#v97A4").getBoundingClientRect();
      var dx = (ev.clientX - sx) / (r.width || 794), dy = (ev.clientY - sy) / (r.height || 1123);
      if (mode === "move") {
        obj.x = Math.max(0, Math.min(0.92, ox + dx)); obj.y = Math.max(0, Math.min(0.95, oy + dy));
        el.style.left = (obj.x * 100) + "%"; el.style.top = (obj.y * 100) + "%";
      } else {
        obj.w = Math.max(0.1, Math.min(0.95, ow + dx)); el.style.width = (obj.w * 100) + "%";
      }
    });
    function done() { if (!mode) return; mode = null; saveCurBook(); }
    el.addEventListener("pointerup", done); el.addEventListener("pointercancel", done);
  }

  function bindCanvasEvents() {
    var cv = $("#v97Canvas");
    if (!cv || cv._bound) return;
    cv._bound = true;
    var drawing = false, curSk = null, dragSk = false, dragLast = null;
    function hitStroke(pt) {
      var pg = curPage(); if (!pg) return -1;
      var arr = pg.strokes || [];
      for (var i = arr.length - 1; i >= 0; i--) {
        var pts = arr[i].pts || [];
        for (var j = 0; j < pts.length; j++) {
          var dx = pts[j][0] - pt[0], dy = pts[j][1] - pt[1];
          if (dx * dx + dy * dy < 0.0006) return i;
        }
      }
      return -1;
    }
    function norm(ev) {
      var r = cv.getBoundingClientRect();
      return [Math.max(0, Math.min(1, (ev.clientX - r.left) / (r.width || 1))), Math.max(0, Math.min(1, (ev.clientY - r.top) / (r.height || 1)))];
    }
    function eraseAt(pt) {
      var pg = curPage(); if (!pg) return;
      var before = (pg.strokes || []).length;
      pg.strokes = (pg.strokes || []).filter(function (sk) {
        return !(sk.pts || []).some(function (p) { var dx = p[0] - pt[0], dy = p[1] - pt[1]; return dx * dx + dy * dy < 0.00055; });
      });
      if (pg.strokes.length !== before) { saveCurBook(); drawPageStrokes(); }
    }
    cv.addEventListener("pointerdown", function (ev) {
      if (localStorage.getItem("kaoyan28_pen_only") === "1" && ev.pointerType === "touch" && (fn.tool === "pen" || fn.tool === "hl" || fn.tool === "eraser")) return;
      var pt0 = norm(ev);
      if (fn.tool === "select") {
        var hi = hitStroke(pt0);
        fn.selStroke = hi;
        if (hi >= 0) {
          ev.preventDefault();
          dragSk = true; dragLast = pt0;
          cv.setPointerCapture && cv.setPointerCapture(ev.pointerId);
        }
        renderStudio();
        return;
      }
      ev.preventDefault();
      var pt = norm(ev), pg = curPage(); if (!pg) return;
      if (fn.tool === "text") {
        var txt = prompt("输入文字（双击已贴文字可修改）：");
        if (txt && txt.trim()) {
          pg.texts = pg.texts || [];
          pg.texts.push({ id: uid(), x: pt[0], y: pt[1], size: fn.fontSize, color: fn.color, text: txt.trim() });
          saveCurBook(); renderObjects();
        }
        return;
      }
      cv.setPointerCapture && cv.setPointerCapture(ev.pointerId);
      drawing = true;
      if (fn.tool === "eraser") { eraseAt(pt); return; }
      curSk = { tool: fn.tool, color: fn.color, w: fn.width, dashed: !!fn.dashed, pts: [pt] };
    });
    cv.addEventListener("pointermove", function (ev) {
      if (dragSk && fn.selStroke >= 0) {
        ev.preventDefault();
        var pNow = norm(ev), dx = pNow[0] - dragLast[0], dy = pNow[1] - dragLast[1];
        dragLast = pNow;
        var pgD = curPage();
        if (pgD && pgD.strokes && pgD.strokes[fn.selStroke]) {
          pgD.strokes[fn.selStroke].pts.forEach(function (p) {
            p[0] = Math.max(0, Math.min(1, p[0] + dx));
            p[1] = Math.max(0, Math.min(1, p[1] + dy));
          });
          drawPageStrokes();
        }
        return;
      }
      if (!drawing) return;
      ev.preventDefault();
      var pt = norm(ev);
      if (fn.tool === "eraser") { eraseAt(pt); return; }
      if (!curSk) return;
      var last = curSk.pts[curSk.pts.length - 1];
      if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 0.002) return;
      curSk.pts.push(pt);
      var ctx = cv.getContext("2d"), W = 794, H = 1123, dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = curSk.color; ctx.globalAlpha = curSk.tool === "hl" ? 0.32 : 1;
      ctx.lineWidth = curSk.tool === "hl" ? Math.max(12, curSk.w * 4.5) : curSk.w;
      ctx.beginPath(); ctx.moveTo(last[0] * W, last[1] * H); ctx.lineTo(pt[0] * W, pt[1] * H); ctx.stroke(); ctx.restore();
    });
    function end() {
      if (dragSk) { dragSk = false; dragLast = null; saveCurBook(); return; }
      if (!drawing) return;
      drawing = false;
      if (curSk && curSk.pts.length) {
        var pg = curPage();
        if (pg) { pg.strokes = pg.strokes || []; pg.strokes.push(curSk); fn.redoStack = []; saveCurBook(); }
        curSk = null; drawPageStrokes();
      }
    }
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
  }

  // ================= Export & Attachment Helpers =================
  function renderPageToDataUrl(pg) {
    return new Promise(function (resolve) {
      var W = 794 * 2, H = 1123 * 2;
      var out = document.createElement("canvas");
      out.width = W; out.height = H;
      var ctx = out.getContext("2d");
      ctx.fillStyle = "#fffef9"; ctx.fillRect(0, 0, W, H);
      var imgs = pg.images || [];
      var loadPromises = imgs.map(function (im) {
        return new Promise(function (res) {
          var el = new Image();
          el.onload = function () { res({ el: el, im: im }); };
          el.onerror = function () { res(null); };
          el.src = im.src;
        });
      });
      Promise.all(loadPromises).then(function (loaded) {
        loaded.forEach(function (item) {
          if (!item) return;
          var iw = item.im.w * W;
          var ih = iw * (item.el.naturalHeight / (item.el.naturalWidth || 1));
          ctx.drawImage(item.el, item.im.x * W, item.im.y * H, iw, ih);
        });
        (pg.strokes || []).forEach(function (sk) {
          if (!sk.pts || !sk.pts.length) return;
          ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
          ctx.strokeStyle = sk.color || "#1e293b";
          ctx.globalAlpha = sk.tool === "hl" ? 0.32 : 1;
          ctx.lineWidth = (sk.tool === "hl" ? Math.max(12, sk.w * 4.5) : (sk.w || 3)) * 2;
          ctx.beginPath();
          ctx.moveTo(sk.pts[0][0] * W, sk.pts[0][1] * H);
          for (var i = 1; i < sk.pts.length; i++) ctx.lineTo(sk.pts[i][0] * W, sk.pts[i][1] * H);
          ctx.stroke(); ctx.restore();
        });
        (pg.texts || []).forEach(function (tx) {
          ctx.fillStyle = tx.color || "#1e293b";
          ctx.font = ((tx.size || 18) * 2) + "px -apple-system,'PingFang SC',sans-serif";
          (tx.text || "").split("\n").forEach(function (ln, li) {
            ctx.fillText(ln, tx.x * W, tx.y * H + (tx.size || 18) * 2 * (li + 1));
          });
        });
        resolve(out.toDataURL("image/png"));
      });
    });
  }

  function exportPagePng(pg) {
    renderPageToDataUrl(pg).then(function (url) {
      var a = document.createElement("a");
      a.href = url; a.download = (pg.title || "自由笔记") + ".png"; a.click();
      toast("已导出当前页 PNG");
    });
  }

  function printNotebook() {
    var b = curBook(); if (!b) return;
    Promise.all(b.pages.map(renderPageToDataUrl)).then(function (urls) {
      var old = document.getElementById("v97InlinePrintOverlay");
      if (old) old.remove();
      var pgHtml = urls.map(function (u, i) {
        return '<div style="page-break-after:always;text-align:center;margin-bottom:14px"><div style="font-size:11px;color:#64748b;margin-bottom:4px">第 ' + (i + 1) + ' / ' + urls.length + ' 页</div><img src="' + u + '" style="width:100%;max-width:794px;border:1px solid #cbd5e1;border-radius:8px;background:#fff"></div>';
      }).join("");
      var ov = document.createElement("div");
      ov.id = "v97InlinePrintOverlay";
      ov.className = "fixed inset-0 flex items-center justify-center p-2 sm:p-4";
      ov.style.cssText = "z-index:9996;background:rgba(15,23,42,.58);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)";
      ov.innerHTML =
        '<div style="width:min(880px,96vw);height:min(90dvh,90vh);background:#fff;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,.35);border:1.5px solid #cbd5e1">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:#eef2ff;border-bottom:1px solid #c7d2fe;flex-shrink:0">' +
            '<div style="font-size:13.5px;font-weight:800;color:#3730a3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">🖨️ 自由笔记预览 · ' + esc(b.name) + '（共 ' + urls.length + ' 页）</div>' +
            '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0">' +
              '<button type="button" id="v97InlineDoPrint" style="padding:6px 14px;border-radius:8px;background:#4f46e5;color:#fff;border:none;font-size:12px;font-weight:700;cursor:pointer">🖨️ 立即打印 / 存 PDF</button>' +
              '<button type="button" id="v97InlineClosePrint" style="padding:6px 12px;border-radius:8px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:12px;font-weight:700;cursor:pointer">✕ 关闭</button>' +
            '</div>' +
          '</div>' +
          '<div style="flex:1;overflow-y:auto;background:#f1f5f9;padding:14px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch">' + pgHtml + '</div>' +
        '</div>';
      document.body.appendChild(ov);
      var closeFn = function () { ov.remove(); document.removeEventListener("keydown", onEsc); };
      var onEsc = function (ev) { if (ev.key === "Escape") closeFn(); };
      document.addEventListener("keydown", onEsc);
      ov.addEventListener("click", function (ev) { if (ev.target === ov) closeFn(); });
      var cBtn = document.getElementById("v97InlineClosePrint");
      if (cBtn) cBtn.onclick = closeFn;
      var pBtn = document.getElementById("v97InlineDoPrint");
      if (pBtn) pBtn.onclick = function () {
        var pa = document.getElementById("v62PrintArea");
        if (pa) {
          pa.innerHTML = '<div style="padding:8px">' + pgHtml + '</div>';
          document.body.classList.add("v62-printing");
          window.print();
          setTimeout(function () { document.body.classList.remove("v62-printing"); }, 500);
        } else {
          window.print();
        }
      };
    });
  }

  function exportNotebookJson() {
    var b = curBook(); if (!b) return;
    var blob = new Blob([JSON.stringify(b)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "自由笔记_" + (subMeta(b.subject).name) + "_" + b.name + ".json";
    a.click();
    toast("已导出当前笔记包（含页面与附件）");
  }

  function exportAllNotebooksJson() {
    if (!fn.books || !fn.books.length) { toast("暂无可备份的笔记本"); return; }
    var d = new Date();
    var ds = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    var payload = { type: "kaoyan28_freenote_full_backup", version: 1, exportedAt: new Date().toISOString(), books: fn.books };
    var blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "自由笔记_全库备份_" + ds + ".json";
    a.click();
    toast("已导出全部 " + fn.books.length + " 本自由笔记（含所有科目与附件）");
  }

  function importNotebookJson(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var raw = JSON.parse(fr.result);
        if (raw && raw.type === "kaoyan28_freenote_full_backup" && Array.isArray(raw.books)) {
          var existingIds = {};
          fn.books.forEach(function (x) { existingIds[x.id] = true; });
          var added = 0;
          raw.books.forEach(function (item) {
            var nb = normalizeBook(item);
            if (existingIds[nb.id]) nb.id = uid();
            nb.updatedAt = nb.updatedAt || Date.now();
            fn.books.unshift(nb);
            dbPut(nb);
            added++;
          });
          if (added && fn.books.length) {
            fn.subFilter = "all";
            fn.bookId = fn.books[0].id;
            fn.pageId = fn.books[0].pages[0].id;
          }
          renderStudio();
          toast("已导入全库备份：共 " + added + " 本自由笔记！");
          return;
        }
        var nb = normalizeBook(raw);
        nb.id = uid();
        nb.updatedAt = Date.now();
        fn.books.unshift(nb);
        fn.subFilter = "all";
        fn.bookId = nb.id;
        fn.pageId = nb.pages[0].id;
        dbPut(nb);
        renderStudio();
        toast("已导入笔记本：" + nb.name);
      } catch (e) { toast("笔记包文件格式无效"); }
    };
    fr.readAsText(file);
  }

  function dataUrlToBlob(dataUrl) {
    var parts = String(dataUrl || "").split(",");
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || "application/octet-stream";
    var bin = atob(parts[1] || "");
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  function downloadAttachment(att) {
    try {
      var blob = dataUrlToBlob(att.dataUrl);
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = att.name || "附件";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    } catch (e) { toast("下载失败：" + (e && e.message || e)); }
  }

  function previewAttachment(att) {
    var old = $("#v98AttModal"); if (old) old.remove();
    var m = document.createElement("div");
    m.id = "v98AttModal";
    m.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.68);display:flex;align-items:center;justify-content:center;padding:14px";
    var name = att.name || "附件", type = att.type || "";
    var isPdf = /pdf/i.test(type) || /\.pdf$/i.test(name);
    var isImg = /^image\//i.test(type) || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(name);
    var isTxt = /^text\//i.test(type) || /\.(txt|md|csv|json|log)$/i.test(name);

    m.innerHTML = '<div style="background:#fff;width:min(960px,96vw);height:min(88vh,860px);border-radius:16px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.35)">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-bottom:1px solid #e2e8f0;background:#f8fafc">' +
      '<b style="font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">📎 ' + esc(name) + '</b>' +
      '<div style="display:flex;gap:6px;flex-shrink:0">' +
      (isPdf || isImg ? '<button id="v98SendSplit" class="v97-btn ok">📌 发到分屏涂改</button>' : '') +
      '<button id="v98ModalDl" class="v97-btn pri">⬇️ 下载原文件</button>' +
      '<button id="v98ModalClose" class="v97-btn">✕ 关闭</button></div></div>' +
      '<div id="v98ModalBody" style="flex:1;overflow:auto;padding:16px;background:#e8eef5"></div></div>';
    document.body.appendChild(m);

    $("#v98ModalClose", m).onclick = function () { m.remove(); };
    m.onclick = function (ev) { if (ev.target === m) m.remove(); };
    $("#v98ModalDl", m).onclick = function () { downloadAttachment(att); };
    var ss = $("#v98SendSplit", m);
    if (ss) ss.onclick = function () {
      try {
        var blob = dataUrlToBlob(att.dataUrl);
        var file = new File([blob], name, { type: type || blob.type });
        m.remove();
        var openBtn = document.querySelector("[data-v94-split-open]");
        if (openBtn) openBtn.click();
        setTimeout(function () { if (window.v94OpenSplitFile) window.v94OpenSplitFile(file); }, 120);
      } catch (e) { toast("发送到分屏失败"); }
    };

    var body = $("#v98ModalBody", m);
    if (isImg) {
      body.innerHTML = '<div style="text-align:center"><img src="' + att.dataUrl + '" style="max-width:100%;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.12)"></div>';
    } else if (isPdf) {
      if (!window.pdfjsLib) { body.innerHTML = '<div style="padding:24px;text-align:center;color:#ef4444">PDF 组件未加载，请点击右上角下载原文件查看。</div>'; return; }
      body.innerHTML = '<div style="padding:24px;text-align:center;color:#475569">⏳ 正在加载 PDF 页面...</div>';
      try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.js"; } catch (e) {}
      var blob = dataUrlToBlob(att.dataUrl);
      blob.arrayBuffer().then(function (buf) {
        var u8 = new Uint8Array(buf);
        return window.pdfjsLib.getDocument({ data: u8 }).promise.catch(function () {
          return window.pdfjsLib.getDocument({ data: u8, disableWorker: true }).promise;
        });
      }).then(function (pdf) {
        body.innerHTML = "";
        var maxP = Math.min(pdf.numPages, 30);
        if (pdf.numPages > 30) {
          var tip = document.createElement("div");
          tip.style.cssText = "text-align:center;font-size:12px;color:#475569;margin-bottom:10px";
          tip.textContent = "共 " + pdf.numPages + " 页（预览前 30 页，完整阅读可点右上角「发到分屏涂改」或下载）";
          body.appendChild(tip);
        }
        var chain = Promise.resolve();
        for (var i = 1; i <= maxP; i++) {
          (function (pNum) {
            chain = chain.then(function () {
              return pdf.getPage(pNum).then(function (pg) {
                var vp = pg.getViewport({ scale: 1.4 });
                var wrap = document.createElement("div");
                wrap.style.cssText = "max-width:794px;margin:0 auto 12px;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,.08)";
                var cv = document.createElement("canvas");
                cv.width = vp.width; cv.height = vp.height; cv.style.cssText = "width:100%;height:auto;display:block";
                wrap.appendChild(cv); body.appendChild(wrap);
                return pg.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
              });
            });
          })(i);
        }
      }).catch(function (e) {
        body.innerHTML = '<div style="padding:24px;text-align:center;color:#ef4444">PDF 预览失败：' + esc(e && e.message || e) + '，可点击右上角下载原文件。</div>';
      });
    } else if (isTxt) {
      var blob2 = dataUrlToBlob(att.dataUrl);
      blob2.text().then(function (txt) {
        body.innerHTML = '<pre style="background:#fff;padding:16px;border-radius:10px;white-space:pre-wrap;font-size:13px;line-height:1.7;margin:0">' + esc(txt) + '</pre>';
      });
    } else {
      body.innerHTML = '<div style="background:#fff;padding:28px;border-radius:12px;text-align:center;max-width:520px;margin:30px auto;line-height:1.8">' +
        '<div style="font-size:32px;margin-bottom:8px">📄</div><b>' + esc(name) + '</b><br>' +
        '<div style="font-size:13px;color:#b45309;margin:6px 0">浏览器离线环境不支持直接在线预览 Word (.docx) / PPT (.pptx) / 压缩包等格式。</div>' +
        '<div style="font-size:12px;color:#64748b">请点击右上角「⬇️ 下载原文件」用本机 WPS/Office 打开，或另存为 PDF 后上传即可直接预览与手写涂改。</div></div>';
    }
  }

  // ================= Render Studio =================
  function renderStudio() {
    var host = $("#view-v97freenote");
    if (!host) return;
    var b = curBook(), pg = curPage();
    if (!b || !pg) return;
    var vis = visibleBooks();
    var sm = subMeta(b.subject);
    var paperNames = { dot: "底纹：点阵", grid: "底纹：方格", line: "底纹：横线", blank: "底纹：空白" };

    var h = '<div class="v97-shell">';
    // Left Sidebar: Subject Filter + New Notebook + Notebooks + Pages
    h += '<aside class="v97-side ' + (fn.sidebarOpen ? "" : "collapsed") + '">';
    h += '<div class="v97-side-hd">';
    h += '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px"><b style="font-size:13.5px">📝 自由笔记 · 分科归档</b><span style="font-size:10.5px;color:#64748b">' + fn.books.length + '本</span></div>';
    // Subject filter pills
    h += '<div class="v97-sub-pills"><button class="v97-sub-pill ' + (fn.subFilter === "all" ? "on" : "") + '" data-v97="sflt:all">全部</button>';
    SUBS.forEach(function (s) {
      h += '<button class="v97-sub-pill ' + (fn.subFilter === s.id ? "on" : "") + '" data-v97="sflt:' + s.id + '">' + s.name + '</button>';
    });
    h += '</div>';
    // Quick create notebook with subject selector
    h += '<div style="display:flex;gap:4px;margin-bottom:6px">';
    h += '<select id="v97NewSub" class="v97-btn" style="padding:4px 5px;font-size:11px">' + SUBS.map(function (s) { return '<option value="' + s.id + '"' + (fn.newSub === s.id ? " selected" : "") + '>' + s.name + '</option>'; }).join("") + '</select>';
    h += '<button class="v97-btn pri" style="flex:1;justify-content:center" data-v97="nb-add">＋ 新建笔记本</button></div>';
    h += '<label class="v97-btn" style="width:100%;justify-content:center;cursor:pointer;font-size:11px">📥 导入笔记包(.json)<input id="v97ImpNb" type="file" accept=".json" style="display:none"></label>';
    h += '</div>';

    h += '<div class="v97-side-list">';
    h += '<div style="font-size:11px;color:#64748b;font-weight:700;padding:4px 6px">笔记本项目 (' + vis.length + ')</div>';
    if (!vis.length) h += '<div style="font-size:12px;color:#94a3b8;padding:8px">该科目下暂无笔记，点上方新建</div>';
    vis.forEach(function (bk) {
      var m = subMeta(bk.subject);
      h += '<div class="v97-nb-item ' + (bk.id === b.id ? "on" : "") + '" data-v97="nb-sel:' + esc(bk.id) + '">';
      h += '<div style="min-width:0;display:flex;align-items:center;gap:5px"><span style="font-size:10px;padding:1px 5px;border-radius:999px;background:' + m.bg + ';color:' + m.fg + ';flex-shrink:0">' + m.name + '</span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(bk.name) + '</span></div>';
      h += '<div style="display:flex;align-items:center;gap:4px;flex-shrink:0"><span data-v97="nb-pin:' + esc(bk.id) + '" style="cursor:pointer;font-size:12px;color:' + (bk.pinned ? '#f59e0b' : '#cbd5e1') + '" title="' + (bk.pinned ? '取消置顶' : '置顶常用笔记本') + '">' + (bk.pinned ? '★' : '☆') + '</span><span style="font-size:10.5px;opacity:.7">' + bk.pages.length + '页</span>';
      if (fn.books.length > 1) h += '<span data-v97="nb-del:' + esc(bk.id) + '" style="color:#ef4444;padding:0 3px" title="删除笔记本">×</span>';
      h += '</div></div>';
    });

    h += '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 6px 4px"><span style="font-size:11px;color:#64748b;font-weight:700">当前本页面</span><button class="v97-btn" style="padding:2px 8px;font-size:11px" data-v97="pg-add">＋ 加页</button></div>';
    b.pages.forEach(function (p, idx) {
      h += '<div class="v97-pg-item ' + (p.id === pg.id ? "on" : "") + '" data-v97="pg-sel:' + esc(p.id) + '"><div style="min-width:0"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.title || ("第 " + (idx + 1) + " 页")) + '</div><div style="font-size:10.5px;color:#64748b">第 ' + (idx + 1) + ' 页 · 笔迹 ' + (p.strokes || []).length + '</div></div>';
      if (b.pages.length > 1) h += '<span data-v97="pg-del:' + esc(p.id) + '" style="color:#ef4444;padding:0 4px" title="删除此页">×</span>';
      h += '</div>';
    });
    h += '</div></aside>';

    // Main Workspace
    h += '<div class="v97-main">';
    // Top bar: sidebar toggle, subject tag changer, page title, attachment upload, export buttons
    h += '<div class="v97-top"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">';
    h += '<button class="v97-btn" data-v97="toggle-side">' + (fn.sidebarOpen ? "◀ 收起栏" : "▶ 笔记本") + '</button>';
    h += '<select id="v97CurSub" class="v97-btn" style="background:' + sm.bg + ';color:' + sm.fg + ';border-color:transparent" title="切换当前笔记本归属科目">' + SUBS.map(function (s) { return '<option value="' + s.id + '"' + (b.subject === s.id ? " selected" : "") + '>📂 ' + s.name + '</option>'; }).join("") + '</select>';
    h += '<b style="font-size:13.5px;cursor:pointer" data-v97="pg-rename" title="点击重命名当前页">' + esc(pg.title) + ' ✎</b></div>';

    h += '<div style="display:flex;flex-wrap:wrap;gap:5px">';
    h += '<label class="v97-btn ok" style="cursor:pointer">📎 上传附件<input id="v97AttInp" type="file" multiple style="display:none"></label>';
    h += '<button class="v97-btn ' + (fn.attOpen ? "on" : "") + '" data-v97="att-toggle">📁 附件(' + (b.attachments || []).length + ')</button>';
    h += '<button class="v97-btn" data-v97="undo">↩️ 撤销</button>';
    h += '<button class="v97-btn" data-v97="redo">↪️ 重做</button>';
    h += '<button class="v97-btn" data-v97="clear">🗑️ 清空</button>';
    h += '<button class="v97-btn pri" data-v97="export-png">📷 导出PNG</button>';
    h += '<button class="v97-btn warm" data-v97="print-pdf">🖨️ 打印/PDF</button>';
    h += '<button class="v97-btn" data-v97="export-json" title="导出当前笔记本与附件">📦 导出本本</button>';
    h += '<button class="v97-btn" data-v97="export-all-json" title="一键导出全部科目自由笔记与附件（平板/电脑双端同步）">💾 全库备份</button>';
    h += '</div></div>';

    // Attachments Drawer (if toggled open or has attachments when opened)
    if (fn.attOpen) {
      h += '<div class="v97-att-bar"><span style="font-size:11.5px;font-weight:700;color:#475569">📎 本笔记本附件（' + (b.attachments || []).length + '）：</span>';
      if (!(b.attachments || []).length) {
        h += '<span style="font-size:11.5px;color:#94a3b8">暂无附件，点上方「📎 上传附件」可存入 PDF、Word、讲义图片等资料。</span>';
      } else {
        (b.attachments || []).forEach(function (att) {
          var isImg = /^image\//i.test(att.type || "");
          h += '<span class="v97-att-chip"><span>' + (isImg ? "🖼️" : "📄") + ' ' + esc(att.name) + ' <span style="color:#94a3b8">(' + fmtBytes(att.size || 0) + ')</span></span>';
          h += '<button class="v97-btn ok" style="padding:1px 6px;font-size:11px" data-v97="att-open:' + esc(att.id) + '">👁️ 打开</button>';
          h += '<button class="v97-btn" style="padding:1px 6px;font-size:11px" data-v97="att-dl:' + esc(att.id) + '">下载</button>';
          if (isImg) h += '<button class="v97-btn pri" style="padding:1px 6px;font-size:11px" data-v97="att-ins:' + esc(att.id) + '">插画布</button>';
          h += '<button class="v97-btn" style="padding:1px 5px;font-size:11px;color:#ef4444" data-v97="att-del:' + esc(att.id) + '">×</button></span>';
        });
      }
      h += '</div>';
    }

    // Drawing toolbar
    h += '<div class="v97-bar">';
    h += '<button class="v97-btn ' + (fn.tool === "select" ? "on" : "") + '" data-v97="tool:select">🖱️ 选择/拖动</button>';
    h += '<button class="v97-btn ' + (fn.tool === "pen" ? "on" : "") + '" data-v97="tool:pen">✏️ 画笔</button>';
    h += '<button class="v97-btn ' + (fn.tool === "hl" ? "on" : "") + '" data-v97="tool:hl">🖍️ 荧光笔</button>';
    h += '<button class="v97-btn ' + (fn.tool === "eraser" ? "on" : "") + '" data-v97="tool:eraser">🧹 橡皮</button>';
    h += '<button class="v97-btn ' + (fn.tool === "text" ? "on" : "") + '" data-v97="tool:text">T 文字</button>';
    h += '<label class="v97-btn" style="cursor:pointer">🖼️ 插图<input id="v97ImgInp" type="file" accept="image/*" style="display:none"></label>';
    h += '<span style="width:1px;height:18px;background:#cbd5e1;margin:0 2px"></span>';
    COLORS.forEach(function (c) {
      h += '<button class="v97-dot ' + (fn.color === c ? "on" : "") + '" style="background:' + c + '" data-v97="clr:' + c + '"></button>';
    });
    h += '<label style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;color:#475569">粗细<input id="v97Width" type="range" min="1" max="10" value="' + fn.width + '" style="width:68px"></label>';
    h += '<select id="v97FontSz" class="v97-btn" title="文字字号"><option value="15"' + (fn.fontSize === 15 ? " selected" : "") + '>15px</option><option value="18"' + (fn.fontSize === 18 ? " selected" : "") + '>18px</option><option value="24"' + (fn.fontSize === 24 ? " selected" : "") + '>24px</option><option value="30"' + (fn.fontSize === 30 ? " selected" : "") + '>30px</option></select>';
    h += '<input id="v97CustomClr" type="color" value="' + esc(fn.color) + '" title="自定义画笔颜色" style="width:24px;height:24px;border:none;background:none;cursor:pointer;padding:0">';
    var penOnlyOn = localStorage.getItem("kaoyan28_pen_only") === "1";
    document.body.classList.toggle("v96-pen-only", penOnlyOn);
    h += '<button class="v97-btn ' + (penOnlyOn ? "on" : "") + '" data-v97="toggle-penonly" title="开启后仅触控笔/鼠标书写，手掌搭屏不误触">' + (penOnlyOn ? "✍️ 仅笔写:开" : "✍️ 防误触") + '</button>';
    h += '<button class="v97-btn ' + (fn.dashed ? "on" : "") + '" data-v97="toggle-dash" title="实线/虚线画笔">' + (fn.dashed ? "┄ 虚线" : "━ 实线") + '</button>';
    h += '<button class="v97-btn" data-v97="paper">' + (paperNames[pg.paper] || "底纹：点阵") + '</button>';
    h += '</div>';
    if (fn.tool === "select" && fn.selStroke >= 0 && pg.strokes && pg.strokes[fn.selStroke]) {
      var ssk = pg.strokes[fn.selStroke];
      h += '<div class="v97-sk-bar"><b>✏️ 已选中笔迹（可直接拖动移动）：</b>';
      COLORS.forEach(function (c) { h += '<button class="v97-dot ' + (ssk.color === c ? "on" : "") + '" style="background:' + c + '" data-v97="sk-clr:' + c + '" title="修改笔迹颜色"></button>'; });
      h += '<button class="v97-btn" data-v97="sk-w-">变细</button><button class="v97-btn" data-v97="sk-w+">变粗</button>';
      h += '<button class="v97-btn" data-v97="sk-dash">' + (ssk.dashed ? "改为实线" : "改为虚线") + '</button>';
      h += '<button class="v97-btn" data-v97="sk-hl">' + (ssk.tool === "hl" ? "转为画笔" : "转为荧光笔") + '</button>';
      h += '<button class="v97-btn" style="color:#ef4444" data-v97="sk-del">🗑️ 删除此笔迹</button>';
      h += '<button class="v97-btn" data-v97="sk-desel">完成</button></div>';
    }

    // A4 Canvas Stage
    h += '<div class="v97-stage" id="v97Stage">';
    h += '<div id="v97A4" class="v97-a4 paper-' + esc(pg.paper || "dot") + '" style="transform:scale(' + fn.zoom + ')">';
    h += '<canvas id="v97Canvas" class="v97-cv ' + (fn.tool === "select" ? "select" : "draw") + '"></canvas>';
    h += '<div id="v97ObjLayer" class="v97-obj-layer"></div>';
    h += '</div></div>';
    h += '<div style="position:absolute;right:18px;bottom:14px;z-index:12;display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.95);border:1px solid #cbd5e1;border-radius:999px;padding:4px 10px;box-shadow:0 4px 12px rgba(15,23,42,.12);font-size:12px;font-weight:700">';
    h += '<button class="v97-btn" style="padding:2px 7px" data-v97="z-">-</button><span>' + Math.round(fn.zoom * 100) + '%</span><button class="v97-btn" style="padding:2px 7px" data-v97="z+">+</button><button class="v97-btn" style="padding:2px 7px" data-v97="z1">100%</button></div>';
    h += '</div></div>';

    host.innerHTML = h;
    drawPageStrokes();
    renderObjects();
    bindCanvasEvents();
  }

  function setTopActive(on) {
    fn.active = on;
    document.body.classList.toggle("v98-fn-active", on);
    var tb = $("#topSwitchFreenote");
    if (tb) tb.classList.toggle("v98-top-on", on);
  }

  function openFreeNotePage() {
    ensureMount();
    if (window.KaoyanRouter) {
      window.KaoyanRouter.show("view-v97freenote", { activeBtn: false });
    } else {
      $$("main section[id^='view-']").forEach(function (s) { s.classList.add("hidden"); });
      var sec = $("#view-v97freenote");
      if (sec) sec.classList.remove("hidden");
    }
    setTopActive(true);
    if (!fn.loaded) {
      dbGetAll().then(function (books) {
        fn.books = (books && books.length ? books : [defaultBook()]).map(normalizeBook);
        if (!books || !books.length) dbPut(fn.books[0]);
        fn.bookId = fn.books[0].id;
        fn.pageId = fn.books[0].pages[0].id;
        fn.loaded = true;
        renderStudio();
      });
    } else {
      renderStudio();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function ensureMount() {
    injectStyle();
    // Remove old sidebar button if present
    var oldBtn = $("#v97NavBtn");
    if (oldBtn) oldBtn.remove();
    // Mount directly into the top header mode switcher ("打卡 | 绘图台 | 自由笔记")
    var modeBar = $(".v93-mode");
    if (modeBar && !$("#topSwitchFreenote")) {
      var b = document.createElement("button");
      b.id = "topSwitchFreenote";
      b.type = "button";
      b.className = "px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium transition";
      b.textContent = "自由笔记";
      b.title = "打开独立 A4 自由笔记（分科归档、附件上传、导出）";
      b.addEventListener("click", openFreeNotePage);
      modeBar.appendChild(b);
    }
    var main = $("main") || ($("#view-today") && $("#view-today").parentNode);
    if (main && !$("#view-v97freenote")) {
      var sec = document.createElement("section");
      sec.id = "view-v97freenote";
      sec.className = "hidden";
      main.appendChild(sec);
    }
    if (!window._v97NavHooked) {
      window._v97NavHooked = true;
      document.addEventListener("click", function (e) {
        var ob = e.target.closest && e.target.closest(".tab-btn[data-tab], #v95NavBtn, #v100NavBtn, #topSwitchCheckin, #topSwitchPlotter");
        if (ob) {
          var s = $("#view-v97freenote");
          if (s) s.classList.add("hidden");
          setTopActive(false);
        }
      }, true);
    }
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("[data-v97]");
    if (!el) return;
    var act = el.getAttribute("data-v97");
    var b = curBook(), pg = curPage();
    if (act === "toggle-side") { fn.sidebarOpen = !fn.sidebarOpen; renderStudio(); }
    else if (act === "att-toggle") { fn.attOpen = !fn.attOpen; renderStudio(); }
    else if (act.indexOf("sflt:") === 0) {
      fn.subFilter = act.slice(5);
      if (fn.subFilter !== "all") fn.newSub = fn.subFilter;
      var vis = visibleBooks();
      if (vis.length && !vis.some(function (x) { return x.id === fn.bookId; })) {
        fn.bookId = vis[0].id; fn.pageId = vis[0].pages[0].id;
      }
      renderStudio();
    }
    else if (act.indexOf("tool:") === 0) { fn.tool = act.slice(5); if (fn.tool !== "select") fn.selStroke = -1; renderStudio(); }
    else if (act === "toggle-penonly") {
      var nextP = localStorage.getItem("kaoyan28_pen_only") !== "1";
      localStorage.setItem("kaoyan28_pen_only", nextP ? "1" : "0");
      document.body.classList.toggle("v96-pen-only", nextP);
      renderStudio();
      toast(nextP ? "已开启仅触控笔书写（手掌防误触）" : "已关闭防误触，手指也可书写");
    }
    else if (act === "toggle-dash") { fn.dashed = !fn.dashed; renderStudio(); }
    else if (act.indexOf("sk-clr:") === 0 && pg && pg.strokes[fn.selStroke]) { pg.strokes[fn.selStroke].color = act.slice(7); saveCurBook(); renderStudio(); }
    else if (act === "sk-w-" && pg && pg.strokes[fn.selStroke]) { pg.strokes[fn.selStroke].w = Math.max(1, (pg.strokes[fn.selStroke].w || 3) - 1); saveCurBook(); renderStudio(); }
    else if (act === "sk-w+" && pg && pg.strokes[fn.selStroke]) { pg.strokes[fn.selStroke].w = Math.min(12, (pg.strokes[fn.selStroke].w || 3) + 1); saveCurBook(); renderStudio(); }
    else if (act === "sk-dash" && pg && pg.strokes[fn.selStroke]) { pg.strokes[fn.selStroke].dashed = !pg.strokes[fn.selStroke].dashed; saveCurBook(); renderStudio(); }
    else if (act === "sk-hl" && pg && pg.strokes[fn.selStroke]) { pg.strokes[fn.selStroke].tool = pg.strokes[fn.selStroke].tool === "hl" ? "pen" : "hl"; saveCurBook(); renderStudio(); }
    else if (act === "sk-del" && pg && pg.strokes[fn.selStroke]) { pg.strokes.splice(fn.selStroke, 1); fn.selStroke = -1; saveCurBook(); renderStudio(); }
    else if (act === "sk-desel") { fn.selStroke = -1; renderStudio(); }
    else if (act.indexOf("clr:") === 0) { fn.color = act.slice(4); if (fn.tool === "select" || fn.tool === "eraser") fn.tool = "pen"; renderStudio(); }
    else if (act === "paper" && pg) {
      var ord = ["dot", "grid", "line", "blank"];
      pg.paper = ord[(ord.indexOf(pg.paper || "dot") + 1) % ord.length];
      saveCurBook(); renderStudio();
    }
    else if (act === "nb-add") {
      var selSub = ($("#v97NewSub") && $("#v97NewSub").value) || fn.newSub || "signal";
      var nm = prompt("新建「" + subMeta(selSub).name + "」笔记本名称：", subMeta(selSub).name + "重点笔记");
      if (!nm || !nm.trim()) return;
      var pid = uid();
      var nb = { id: uid(), name: nm.trim(), subject: selSub, updatedAt: Date.now(), attachments: [], pages: [{ id: pid, title: "第 1 页", paper: "dot", strokes: [], texts: [], images: [] }] };
      fn.books.unshift(nb); fn.bookId = nb.id; fn.pageId = pid;
      if (fn.subFilter !== "all" && fn.subFilter !== selSub) fn.subFilter = selSub;
      dbPut(nb); renderStudio(); toast("已新建「" + subMeta(selSub).name + "」笔记本：" + nb.name);
    }
    else if (act.indexOf("nb-del:") === 0) {
      e.stopPropagation();
      if (fn.books.length <= 1 || !confirm("删除整本笔记及其附件？")) return;
      var did = act.slice(7);
      fn.books = fn.books.filter(function (x) { return x.id !== did; });
      dbDel(did);
      if (fn.bookId === did) { fn.bookId = fn.books[0].id; fn.pageId = fn.books[0].pages[0].id; }
      renderStudio();
    }
    else if (act.indexOf("nb-pin:") === 0) {
      var pid = act.slice(7);
      var tb = fn.books.find(function (x) { return x.id === pid; });
      if (tb) { tb.pinned = !tb.pinned; dbPut(tb); renderStudio(); toast(tb.pinned ? "已置顶笔记本：" + tb.name : "已取消置顶"); }
    }
    else if (act.indexOf("nb-sel:") === 0) {
      fn.bookId = act.slice(7);
      var nb2 = curBook(); fn.pageId = nb2.pages[0].id; fn.redoStack = [];
      renderStudio();
    }
    else if (act === "pg-add" && b) {
      var np = { id: uid(), title: "第 " + (b.pages.length + 1) + " 页", paper: (pg && pg.paper) || "dot", strokes: [], texts: [], images: [] };
      b.pages.push(np); fn.pageId = np.id; fn.redoStack = [];
      saveCurBook(); renderStudio();
    }
    else if (act.indexOf("pg-del:") === 0 && b) {
      e.stopPropagation();
      if (b.pages.length <= 1 || !confirm("删除这一页？")) return;
      var pid2 = act.slice(7);
      b.pages = b.pages.filter(function (p) { return p.id !== pid2; });
      if (fn.pageId === pid2) fn.pageId = b.pages[0].id;
      saveCurBook(); renderStudio();
    }
    else if (act.indexOf("pg-sel:") === 0) { fn.pageId = act.slice(7); fn.redoStack = []; renderStudio(); }
    else if (act === "pg-rename" && pg) {
      var nt = prompt("重命名当前页：", pg.title);
      if (nt && nt.trim()) { pg.title = nt.trim(); saveCurBook(); renderStudio(); }
    }
    else if (act.indexOf("att-open:") === 0 && b) {
      var attOpen = (b.attachments || []).find(function (x) { return x.id === act.slice(9); });
      if (attOpen) previewAttachment(attOpen);
    }
    else if (act.indexOf("att-dl:") === 0 && b) {
      var att = (b.attachments || []).find(function (x) { return x.id === act.slice(7); });
      if (att) downloadAttachment(att);
    }
    else if (act.indexOf("att-ins:") === 0 && b && pg) {
      var att2 = (b.attachments || []).find(function (x) { return x.id === act.slice(8); });
      if (att2) {
        pg.images = pg.images || [];
        pg.images.push({ id: uid(), x: 0.1, y: 0.2, w: 0.48, src: att2.dataUrl });
        fn.tool = "select"; saveCurBook(); renderStudio(); toast("已将附件图片插入当前画布");
      }
    }
    else if (act.indexOf("att-del:") === 0 && b) {
      var aid = act.slice(8);
      b.attachments = (b.attachments || []).filter(function (x) { return x.id !== aid; });
      saveCurBook(); renderStudio();
    }
    else if (act === "undo" && pg && pg.strokes.length) { fn.redoStack.push(pg.strokes.pop()); saveCurBook(); drawPageStrokes(); }
    else if (act === "redo" && pg && fn.redoStack.length) { pg.strokes.push(fn.redoStack.pop()); saveCurBook(); drawPageStrokes(); }
    else if (act === "clear" && pg) {
      if (!confirm("清空当前页所有笔迹、文字和插图？")) return;
      pg.strokes = []; pg.texts = []; pg.images = []; fn.redoStack = [];
      saveCurBook(); renderStudio();
    }
    else if (act === "z-") { fn.zoom = Math.max(0.5, Math.round((fn.zoom - 0.15) * 100) / 100); renderStudio(); }
    else if (act === "z+") { fn.zoom = Math.min(2.2, Math.round((fn.zoom + 0.15) * 100) / 100); renderStudio(); }
    else if (act === "z1") { fn.zoom = 1; renderStudio(); }
    else if (act === "export-png" && pg) { exportPagePng(pg); }
    else if (act === "print-pdf") { printNotebook(); }
    else if (act === "export-json") { exportNotebookJson(); }
    else if (act === "export-all-json") { exportAllNotebooksJson(); }
  });

  document.addEventListener("input", function (e) {
    if (e.target && e.target.id === "v97Width") fn.width = Number(e.target.value) || 3;
    else if (e.target && e.target.id === "v97CustomClr") { fn.color = e.target.value; if (fn.tool === "select" && fn.selStroke >= 0 && curPage() && curPage().strokes[fn.selStroke]) { curPage().strokes[fn.selStroke].color = fn.color; saveCurBook(); drawPageStrokes(); } }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === "v97FontSz") fn.fontSize = Number(t.value) || 18;
    else if (t.id === "v97NewSub") fn.newSub = t.value;
    else if (t.id === "v97CurSub") {
      var b = curBook();
      if (b) { b.subject = t.value; saveCurBook(); renderStudio(); toast("已归类至「" + subMeta(t.value).name + "」"); }
    }
    else if (t.id === "v97ImgInp" && t.files && t.files[0]) {
      var pg = curPage(); if (!pg) return;
      var fr = new FileReader();
      fr.onload = function () {
        pg.images = pg.images || [];
        pg.images.push({ id: uid(), x: 0.1, y: 0.22, w: 0.45, src: fr.result });
        fn.tool = "select"; saveCurBook(); renderStudio(); toast("已插入图片，可拖动与右下角缩放");
      };
      fr.readAsDataURL(t.files[0]); t.value = "";
    }
    else if (t.id === "v97AttInp" && t.files && t.files.length) {
      var b2 = curBook(); if (!b2) return;
      var files = Array.prototype.slice.call(t.files);
      var left = files.length;
      files.forEach(function (f) {
        var fr = new FileReader();
        fr.onload = function () {
          b2.attachments = b2.attachments || [];
          b2.attachments.unshift({ id: uid(), name: f.name, type: f.type, size: f.size, addedAt: Date.now(), dataUrl: fr.result });
          if (--left === 0) { fn.attOpen = true; saveCurBook(); renderStudio(); toast("已上传 " + files.length + " 个附件至当前笔记"); }
        };
        fr.readAsDataURL(f);
      });
      t.value = "";
    }
    else if (t.id === "v97ImpNb" && t.files && t.files[0]) {
      importNotebookJson(t.files[0]); t.value = "";
    }
  });

  window.openFreeNotePage = openFreeNotePage;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ensureMount);
  else setTimeout(ensureMount, 150);
})();
