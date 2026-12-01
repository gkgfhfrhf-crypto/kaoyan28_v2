/* v96 分屏自由涂改与自由笔记引擎（FreeNotes 风格）
   - 支持在分屏打开的 PDF 每一页与图片上直接自由涂改、荧光笔高亮、橡皮擦、文字便签
   - 归一化坐标存储（0~1），放大/缩小/调宽时笔迹始终精准贴合原图不偏移、不丢失
   - 内置「📝 自由笔记」多页草稿本（空白 / 方格 / 横线底纹 + 加页），无需开 PDF 也能随时演算记笔记
   - 自动按文档+页码持久化保存到 localStorage（kaoyan28_v96_split_notes，自动纳入完整备份），切去干别的事或关闭分屏再打开都不丢 */
(function () {
  "use strict";

  var STORE_KEY = "kaoyan28_v96_split_notes";
  var PAPER_KEY = "kaoyan28_v96_freenote_meta";

  var COLORS = [
    { id: "blk", hex: "#0f172a", label: "黑" },
    { id: "red", hex: "#ef4444", label: "红" },
    { id: "blu", hex: "#2563eb", label: "蓝" },
    { id: "grn", hex: "#10b981", label: "绿" },
    { id: "ylw", hex: "#facc15", label: "黄" }
  ];
  var SIZES = [
    { id: "s", w: 0.0028, hl: 0.018, label: "细" },
    { id: "m", w: 0.0052, hl: 0.030, label: "中" },
    { id: "l", w: 0.0095, hl: 0.046, label: "粗" }
  ];

  var st = {
    tool: "browse", // browse | pen | hl | eraser | text
    color: "#ef4444",
    size: "m",
    docKey: "freenote",
    activePage: 1,
    inFreeNote: false,
    redoMap: {}
  };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function toast(m) { try { if (typeof showToast === "function") showToast(m); } catch (e) {} }

  function allNotes() { return lsGet(STORE_KEY, {}); }
  function pageKey(docKey, pageNum) { return (docKey || "freenote") + "::p" + (pageNum || 1); }
  function getPageData(docKey, pageNum) {
    var all = allNotes();
    var k = pageKey(docKey, pageNum);
    return all[k] || { strokes: [], texts: [] };
  }
  function savePageData(docKey, pageNum, data) {
    var all = allNotes();
    all[pageKey(docKey, pageNum)] = data;
    lsSet(STORE_KEY, all);
  }

  function freeMeta() { return lsGet(PAPER_KEY, { pages: 2, paper: "grid" }); }
  function saveFreeMeta(m) { lsSet(PAPER_KEY, m); }

  function injectStyle() {
    if ($("#v96SplitNoteStyle")) return;
    var s = document.createElement("style");
    s.id = "v96SplitNoteStyle";
    s.textContent = [
      "#v96NoteBar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:6px 8px;background:#f8fafc;border-bottom:1px solid #cbd5e1;font-size:12px;user-select:none}",
      "#v96NoteBar button{padding:4px 8px;border-radius:7px;border:1px solid #cbd5e1;background:#fff;color:#1e293b;font-size:11.5px;font-weight:600;cursor:pointer;line-height:1.2}",
      "#v96NoteBar button.on{background:#4f46e5;color:#fff;border-color:#4f46e5}",
      "#v96NoteBar .c-dot{width:18px;height:18px;border-radius:50%;border:2px solid transparent;padding:0;display:inline-block}",
      "#v96NoteBar .c-dot.on{border-color:#0f172a;transform:scale(1.15)}",
      ".v96-page-host{position:relative !important;overflow:hidden}",
      ".v96-ink{position:absolute;inset:0;width:100%;height:100%;z-index:5;pointer-events:none}",
      ".v96-drawing .v96-ink{pointer-events:auto;touch-action:none;cursor:crosshair}",
      ".v96-drawing.v96-tool-eraser .v96-ink{cursor:cell}",
      ".v96-drawing.v96-tool-text .v96-ink{cursor:text}",
      ".v96-txt-layer{position:absolute;inset:0;z-index:6;pointer-events:none}",
      ".v96-txt-pin{position:absolute;pointer-events:auto;background:rgba(255,251,235,.94);border:1px solid #f59e0b;border-radius:6px;padding:2px 6px;font-size:12px;color:#0f172a;max-width:75%;box-shadow:0 2px 6px rgba(0,0,0,.1);white-space:pre-wrap;line-height:1.4}",
      ".v96-txt-pin .del{margin-left:5px;color:#ef4444;cursor:pointer;font-weight:700}",
      ".v96-freenote-page{position:relative;width:100%;aspect-ratio:1/1.414;margin:8px 0;border-radius:10px;border:1px solid #cbd5e1;background:#fff;box-shadow:0 2px 8px rgba(15,23,42,.06)}",
      ".v96-freenote-page.paper-grid{background-image:linear-gradient(to right,rgba(148,163,184,.22) 1px,transparent 1px),linear-gradient(to bottom,rgba(148,163,184,.22) 1px,transparent 1px);background-size:24px 24px}",
      ".v96-freenote-page.paper-line{background-image:linear-gradient(to bottom,transparent 27px,rgba(148,163,184,.32) 28px);background-size:100% 28px}",
      ".v96-freenote-tag{position:absolute;top:6px;right:10px;font-size:11px;color:#94a3b8;z-index:2;pointer-events:none}",
      "html.dark #v96NoteBar,body.dark #v96NoteBar{background:#1e293b;border-color:#334155}",
      "html.dark #v96NoteBar button,body.dark #v96NoteBar button{background:#0f172a;border-color:#475569;color:#e2e8f0}",
      "html.dark #v96NoteBar button.on,body.dark #v96NoteBar button.on{background:#4f46e5;color:#fff}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function renderNoteBar() {
    var pane = $("#v94SplitPane");
    if (!pane) return;
    var bar = $("#v96NoteBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "v96NoteBar";
      var tb = pane.querySelector(".tb");
      if (tb && tb.nextSibling) pane.insertBefore(bar, tb.nextSibling);
      else pane.appendChild(bar);
    }
    var fm = freeMeta();
    var h = "";
    h += '<button type="button" data-v96="tool:browse" class="' + (st.tool === "browse" ? "on" : "") + '" title="正常滑动翻页">🖐️ 浏览</button>';
    h += '<button type="button" data-v96="tool:pen" class="' + (st.tool === "pen" ? "on" : "") + '" title="自由手写涂改">✏️ 画笔</button>';
    h += '<button type="button" data-v96="tool:hl" class="' + (st.tool === "hl" ? "on" : "") + '" title="荧光笔高亮">🖍️ 荧光</button>';
    h += '<button type="button" data-v96="tool:eraser" class="' + (st.tool === "eraser" ? "on" : "") + '" title="点击或划过擦除笔迹">🧹 橡皮</button>';
    h += '<span style="width:1px;height:16px;background:#cbd5e1;margin:0 2px"></span>';
    COLORS.forEach(function (c) {
      h += '<button type="button" class="c-dot ' + (st.color === c.hex ? "on" : "") + '" style="background:' + c.hex + '" data-v96="clr:' + c.hex + '" title="' + c.label + '"></button>';
    });
    SIZES.forEach(function (sz) {
      h += '<button type="button" data-v96="sz:' + sz.id + '" class="' + (st.size === sz.id ? "on" : "") + '">' + sz.label + '</button>';
    });
    h += '<span style="width:1px;height:16px;background:#cbd5e1;margin:0 2px"></span>';
    h += '<button type="button" data-v96="undo">↩️ 撤销</button>';
    h += '<button type="button" data-v96="clear">🗑️ 清空本页</button>';
    h += '<button type="button" data-v96="freenote" class="' + (st.inFreeNote ? "on" : "") + '">📝 自由笔记</button>';
    if (st.inFreeNote) {
      h += '<button type="button" data-v96="paper">' + (fm.paper === "grid" ? "方格纸" : (fm.paper === "line" ? "横线纸" : "空白纸")) + '</button>';
      h += '<button type="button" data-v96="addpage">＋加页</button>';
    }
    h += '<button type="button" data-v96="export-png">📷 存图</button>';
    bar.innerHTML = h;

    var body = $("#v94SplitBody");
    if (body) {
      body.classList.toggle("v96-drawing", st.tool !== "browse");
      body.classList.remove("v96-tool-pen", "v96-tool-hl", "v96-tool-eraser", "v96-tool-text");
      body.classList.add("v96-tool-" + st.tool);
    }
  }

  function redrawCanvas(cv) {
    var host = cv.parentElement;
    if (!host) return;
    var w = host.clientWidth || 600;
    var h = host.clientHeight || 800;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var docKey = cv.dataset.docKey || st.docKey;
    var pNum = Number(cv.dataset.pNum || 1);
    var data = getPageData(docKey, pNum);

    (data.strokes || []).forEach(function (sk) {
      if (!sk.pts || sk.pts.length < 1) return;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = sk.color || "#ef4444";
      ctx.globalAlpha = sk.tool === "hl" ? 0.34 : 1;
      ctx.lineWidth = Math.max(1.5, (sk.w || 0.005) * w);
      ctx.beginPath();
      ctx.moveTo(sk.pts[0][0] * w, sk.pts[0][1] * h);
      for (var i = 1; i < sk.pts.length; i++) {
        ctx.lineTo(sk.pts[i][0] * w, sk.pts[i][1] * h);
      }
      if (sk.pts.length === 1) ctx.lineTo(sk.pts[0][0] * w + 0.5, sk.pts[0][1] * h + 0.5);
      ctx.stroke();
      ctx.restore();
    });

    // Render text sticky notes
    var tLayer = host.querySelector(".v96-txt-layer");
    if (tLayer) {
      tLayer.innerHTML = "";
      (data.texts || []).forEach(function (tx, idx) {
        var pin = document.createElement("div");
        pin.className = "v96-txt-pin";
        pin.style.left = (tx.x * 100).toFixed(2) + "%";
        pin.style.top = (tx.y * 100).toFixed(2) + "%";
        var sp = document.createElement("span");
        sp.textContent = tx.text;
        var del = document.createElement("span");
        del.className = "del";
        del.textContent = "×";
        del.title = "删除便签";
        del.onclick = function (ev) {
          ev.stopPropagation();
          var d = getPageData(docKey, pNum);
          d.texts.splice(idx, 1);
          savePageData(docKey, pNum, d);
          redrawCanvas(cv);
        };
        pin.appendChild(sp);
        pin.appendChild(del);
        tLayer.appendChild(pin);
      });
    }
  }

  function attachOverlay(host, docKey, pageNum) {
    if (!host) return;
    host.classList.add("v96-page-host");
    var cv = host.querySelector("canvas.v96-ink");
    if (!cv) {
      cv = document.createElement("canvas");
      cv.className = "v96-ink";
      host.appendChild(cv);
      var tl = document.createElement("div");
      tl.className = "v96-txt-layer";
      host.appendChild(tl);
      bindDrawing(cv);
    }
    cv.dataset.docKey = docKey;
    cv.dataset.pNum = String(pageNum);
    redrawCanvas(cv);
  }

  function bindDrawing(cv) {
    var drawing = false;
    var curStroke = null;

    function normPt(ev) {
      var r = cv.getBoundingClientRect();
      return [
        Math.max(0, Math.min(1, (ev.clientX - r.left) / (r.width || 1))),
        Math.max(0, Math.min(1, (ev.clientY - r.top) / (r.height || 1)))
      ];
    }

    function eraseNear(pt) {
      var docKey = cv.dataset.docKey || st.docKey;
      var pNum = Number(cv.dataset.pNum || 1);
      var data = getPageData(docKey, pNum);
      var before = data.strokes.length;
      var thr = 0.028;
      data.strokes = data.strokes.filter(function (sk) {
        return !(sk.pts || []).some(function (p) {
          var dx = p[0] - pt[0], dy = p[1] - pt[1];
          return dx * dx + dy * dy < thr * thr;
        });
      });
      if (data.strokes.length !== before) {
        savePageData(docKey, pNum, data);
        redrawCanvas(cv);
      }
    }

    cv.addEventListener("pointerdown", function (ev) {
      if (st.tool === "browse") return;
      if (localStorage.getItem("kaoyan28_pen_only") === "1" && ev.pointerType === "touch") return;
      ev.preventDefault();
      st.activePage = Number(cv.dataset.pNum || 1);
      var pt = normPt(ev);
      
      cv.setPointerCapture && cv.setPointerCapture(ev.pointerId);
      drawing = true;
      if (st.tool === "eraser") { eraseNear(pt); return; }
      var szObj = SIZES.find(function (x) { return x.id === st.size; }) || SIZES[1];
      curStroke = {
        tool: st.tool,
        color: st.color,
        w: st.tool === "hl" ? szObj.hl : szObj.w,
        pts: [pt]
      };
    });

    cv.addEventListener("pointermove", function (ev) {
      if (!drawing) return;
      ev.preventDefault();
      var pt = normPt(ev);
      if (st.tool === "eraser") { eraseNear(pt); return; }
      if (!curStroke) return;
      var last = curStroke.pts[curStroke.pts.length - 1];
      if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 0.0025) return;
      curStroke.pts.push(pt);
      // Fast incremental draw
      var ctx = cv.getContext("2d");
      var w = cv.clientWidth || 600, h = cv.clientHeight || 800;
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = curStroke.color;
      ctx.globalAlpha = curStroke.tool === "hl" ? 0.34 : 1;
      ctx.lineWidth = Math.max(1.5, curStroke.w * w);
      ctx.beginPath();
      ctx.moveTo(last[0] * w, last[1] * h);
      ctx.lineTo(pt[0] * w, pt[1] * h);
      ctx.stroke();
      ctx.restore();
    });

    function finish() {
      if (!drawing) return;
      drawing = false;
      if (curStroke && curStroke.pts.length > 0) {
        var docKey = cv.dataset.docKey || st.docKey;
        var pNum = Number(cv.dataset.pNum || 1);
        var data = getPageData(docKey, pNum);
        data.strokes = data.strokes || [];
        data.strokes.push(curStroke);
        savePageData(docKey, pNum, data);
        curStroke = null;
        redrawCanvas(cv);
      }
    }
    cv.addEventListener("pointerup", finish);
    cv.addEventListener("pointercancel", finish);
  }

  function openFreeNote() {
    var body = $("#v94SplitBody");
    if (!body) return;
    st.inFreeNote = true;
    st.docKey = "freenote";
    if (st.tool === "browse") st.tool = "pen";
    var fm = freeMeta();
    body.innerHTML = "";
    var wrap = document.createElement("div");
    wrap.id = "v94PdfWrap";
    wrap.style.width = "100%";
    body.appendChild(wrap);
    for (var i = 1; i <= (fm.pages || 2); i++) {
      var pg = document.createElement("div");
      pg.className = "v96-freenote-page paper-" + (fm.paper || "grid");
      pg.dataset.p = String(i);
      pg.innerHTML = '<span class="v96-freenote-tag">自由笔记 · 第 ' + i + ' 页</span>';
      wrap.appendChild(pg);
      attachOverlay(pg, "freenote", i);
    }
    renderNoteBar();
  }

  function syncOverlays() {
    var body = $("#v94SplitBody");
    if (!body) return;
    // Case 1: PDF pages or FreeNote pages inside #v94PdfWrap
    var pdfWrap = $("#v94PdfWrap", body);
    if (pdfWrap) {
      Array.prototype.forEach.call(pdfWrap.children, function (pg) {
        var pNum = Number(pg.dataset.p || 1);
        attachOverlay(pg, st.docKey, pNum);
      });
      return;
    }
    // Case 2: Opened image #v94SplitImg
    var img = $("#v94SplitImg", body);
    if (img) {
      var wrap = img.parentElement;
      if (!wrap || !wrap.classList.contains("v96-img-wrap")) {
        wrap = document.createElement("div");
        wrap.className = "v96-img-wrap v96-page-host";
        wrap.style.cssText = "position:relative;display:inline-block;width:100%";
        img.parentNode.insertBefore(wrap, img);
        wrap.appendChild(img);
      }
      var doAttach = function () { attachOverlay(wrap, st.docKey, 1); };
      if (img.complete) doAttach(); else img.addEventListener("load", doAttach, { once: true });
    }
  }

  function exportActivePagePng() {
    var body = $("#v94SplitBody");
    if (!body) return;
    var host = body.querySelector('[data-p="' + st.activePage + '"]') || body.querySelector(".v96-page-host");
    if (!host) { toast("请先打开 PDF/图片或进入自由笔记"); return; }
    var w = host.clientWidth || 800, h = host.clientHeight || 1100;
    var dpr = 2;
    var out = document.createElement("canvas");
    out.width = w * dpr; out.height = h * dpr;
    var ctx = out.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, out.width, out.height);
    var baseCv = host.querySelector("canvas:not(.v96-ink)");
    var baseImg = host.querySelector("img");
    if (baseCv) ctx.drawImage(baseCv, 0, 0, out.width, out.height);
    else if (baseImg) ctx.drawImage(baseImg, 0, 0, out.width, out.height);
    var ink = host.querySelector("canvas.v96-ink");
    if (ink) ctx.drawImage(ink, 0, 0, out.width, out.height);
    var a = document.createElement("a");
    a.href = out.toDataURL("image/png");
    a.download = "分屏笔记_p" + st.activePage + ".png";
    a.click();
    toast("已导出当前页带批注图片");
  }

  // Track opened file name for persistent per-file annotations
  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "v94SplitFile" && e.target.files && e.target.files[0]) {
      var f = e.target.files[0];
      st.inFreeNote = false;
      st.docKey = "file:" + f.name + ":" + f.size;
      st.activePage = 1;
      setTimeout(syncOverlays, 450);
      setTimeout(syncOverlays, 1200);
      renderNoteBar();
    }
  }, true);

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-v96]");
    if (!b) return;
    var act = b.getAttribute("data-v96");
    if (act.indexOf("tool:") === 0) {
      st.tool = act.slice(5);
      // If user clicks pen/hl on empty welcome screen, auto-open FreeNote!
      var body = $("#v94SplitBody");
      if (st.tool !== "browse" && body && !body.querySelector(".v96-page-host") && !$("#v94PdfWrap", body) && !$("#v94SplitImg", body)) {
        openFreeNote();
        return;
      }
      renderNoteBar();
      syncOverlays();
    } else if (act.indexOf("clr:") === 0) {
      st.color = act.slice(4);
      if (st.tool === "browse" || st.tool === "eraser") st.tool = "pen";
      renderNoteBar();
    } else if (act.indexOf("sz:") === 0) {
      st.size = act.slice(3);
      renderNoteBar();
    } else if (act === "undo") {
      var d = getPageData(st.docKey, st.activePage);
      if (d.strokes && d.strokes.length) {
        d.strokes.pop();
        savePageData(st.docKey, st.activePage, d);
        syncOverlays();
      } else if (d.texts && d.texts.length) {
        d.texts.pop();
        savePageData(st.docKey, st.activePage, d);
        syncOverlays();
      }
    } else if (act === "clear") {
      if (!confirm("清空当前页（第 " + st.activePage + " 页）的所有涂改笔迹？")) return;
      savePageData(st.docKey, st.activePage, { strokes: [], texts: [] });
      syncOverlays();
      toast("已清空第 " + st.activePage + " 页批注");
    } else if (act === "freenote") {
      openFreeNote();
    } else if (act === "paper") {
      var fm = freeMeta();
      fm.paper = fm.paper === "grid" ? "line" : (fm.paper === "line" ? "blank" : "grid");
      saveFreeMeta(fm);
      openFreeNote();
    } else if (act === "addpage") {
      var fm2 = freeMeta();
      fm2.pages = (fm2.pages || 2) + 1;
      saveFreeMeta(fm2);
      openFreeNote();
      toast("已新增第 " + fm2.pages + " 页自由笔记");
    } else if (act === "export-png") {
      exportActivePagePng();
    }
  });

  // Re-sync overlays whenever zoom/width changes or PDF pages finish rendering
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-sp]")) {
      setTimeout(syncOverlays, 120);
      setTimeout(syncOverlays, 450);
    }
  });
  var _v96ResizeTimer = null;
  window.addEventListener("resize", function () { clearTimeout(_v96ResizeTimer); _v96ResizeTimer = setTimeout(syncOverlays, 150); });

  function boot() {
    injectStyle();
    var check = setInterval(function () {
      var pane = $("#v94SplitPane");
      if (!pane) return;
      renderNoteBar();
      var body = $("#v94SplitBody");
      if (body && !body._v96Obs) {
        var obsTimer = null;
        body._v96Obs = new MutationObserver(function (muts) {
          var relevant = muts.some(function (m) {
            return Array.prototype.some.call(m.addedNodes || [], function (n) {
              return n.nodeType === 1 && !n.classList.contains("v96-ink") && !n.classList.contains("v96-txt-layer") && !n.classList.contains("v96-txt-pin");
            });
          });
          if (!relevant) return;
          clearTimeout(obsTimer);
          obsTimer = setTimeout(syncOverlays, 180);
        });
        body._v96Obs.observe(body, { childList: true, subtree: true });
      }
      clearInterval(check);
    }, 300);
  }

  /* ---------- 自由拉伸分屏宽度 + 一键全屏 ---------- */
  var fsOn = false, prevW = null;
  function getCurSplitW() {
    var v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sp-w"));
    return isFinite(v) && v > 0 ? v : 46;
  }
  function setSplitW(pct, save) {
    pct = Math.max(22, Math.min(88, Math.round(pct * 10) / 10));
    document.documentElement.style.setProperty("--sp-w", pct + "%");
    if (save) {
      var sp = lsGet("kaoyan28_split_v94", { w: pct });
      sp.w = Math.round(pct);
      lsSet("kaoyan28_split_v94", sp);
    }
  }
  function toggleFullSplit(force) {
    fsOn = typeof force === "boolean" ? force : !fsOn;
    if (fsOn) {
      prevW = getCurSplitW();
      document.body.classList.add("v96-split-full");
    } else {
      document.body.classList.remove("v96-split-full");
      if (prevW) setSplitW(prevW, false);
    }
    var btn = $("#v96FullBtn");
    if (btn) {
      btn.textContent = fsOn ? "🗗 退出全屏" : "⛶ 全屏";
      btn.classList.toggle("on", fsOn);
    }
    setTimeout(function () {
      try { window.dispatchEvent(new Event("resize")); } catch (e) {}
      syncOverlays();
    }, 80);
  }

  function injectResizeAndFull() {
    if (!$("#v96ResizeStyle")) {
      var stEl = document.createElement("style");
      stEl.id = "v96ResizeStyle";
      stEl.textContent = [
        "#v96ResizeHandle{position:absolute;top:0;right:-5px;width:12px;height:100%;z-index:20;cursor:col-resize;touch-action:none;display:flex;align-items:center;justify-content:center}",
        "body.v96-pen-only .v96-drawing .v96-ink{touch-action:pan-x pan-y!important}",
        "html.dark-mode #v96ToolBar{background:#1e293b!important;border-color:#334155!important;color:#e2e8f0!important}",
        "html.dark-mode #v96ToolBar button{background:#0f172a!important;border-color:#334155!important;color:#e2e8f0!important}",
        "html.dark-mode #v96ToolBar button.on{background:#4f46e5!important;border-color:#4f46e5!important;color:#fff!important}",
        "body.v96-split-right #v94SplitPane{left:auto!important;right:0!important;border-right:none!important;border-left:1px solid #cbd5e1!important}",
        "body.v96-split-right #v96ResizeHandle{right:auto!important;left:-5px!important}",
        "body.v96-split-right.v94-split-on{margin-left:0!important;padding-left:0!important}",
        "#v96ResizeHandle::after{content:'';width:4px;height:44px;border-radius:999px;background:rgba(99,102,241,.45);transition:.15s}",
        "#v96ResizeHandle:hover::after,#v96ResizeHandle.dragging::after{background:#4f46e5;height:68px;width:5px}",
        "body.v96-split-full #v94SplitPane{width:100vw !important;max-width:100vw !important;z-index:9999 !important;border-right:none !important}",
        "body.v96-split-full #v96ResizeHandle{display:none !important}"
      ].join("\n");
      document.head.appendChild(stEl);
    }
    var pane = $("#v94SplitPane");
    if (!pane) return;
    if (!$("#v96ResizeHandle", pane)) {
      var hd = document.createElement("div");
      hd.id = "v96ResizeHandle";
      hd.title = "左右拖动自由拉伸分屏宽度（双击恢复50%）";
      pane.appendChild(hd);
      var dragging = false;
      hd.addEventListener("pointerdown", function (ev) {
        if (fsOn) return;
        ev.preventDefault();
        dragging = true;
        hd.classList.add("dragging");
        hd.setPointerCapture && hd.setPointerCapture(ev.pointerId);
      });
      hd.addEventListener("pointermove", function (ev) {
        if (!dragging) return;
        ev.preventDefault();
        var pct = document.body.classList.contains("v96-split-right") ? (((window.innerWidth || 1) - ev.clientX) / (window.innerWidth || 1)) * 100 : (ev.clientX / (window.innerWidth || 1)) * 100;
        setSplitW(pct, false);
      });
      function endDrag() {
        if (!dragging) return;
        dragging = false;
        hd.classList.remove("dragging");
        setSplitW(getCurSplitW(), true);
        setTimeout(function () {
          try { window.dispatchEvent(new Event("resize")); } catch (e) {}
          syncOverlays();
        }, 60);
      }
      hd.addEventListener("pointerup", endDrag);
      hd.addEventListener("pointercancel", endDrag);
      hd.addEventListener("dblclick", function () {
        if (fsOn) return;
        setSplitW(50, true);
        toast("分屏宽度已恢复 50%");
        setTimeout(syncOverlays, 80);
      });
    }
    var tb = pane.querySelector(".tb");
    var penOn = localStorage.getItem("kaoyan28_pen_only") === "1";
    document.body.classList.toggle("v96-pen-only", penOn);
    var rightSide = localStorage.getItem("kaoyan28_split_side") === "right";
    document.body.classList.toggle("v96-split-right", rightSide);
    if (tb && !$("#v96PenOnlyBtn", tb)) {
      var pb = document.createElement("button");
      pb.id = "v96PenOnlyBtn";
      pb.type = "button";
      pb.textContent = penOn ? "✍️ 仅笔写:开" : "✍️ 防误触";
      pb.title = "开启后仅手写笔/鼠标可画，手掌与手指不误触";
      pb.addEventListener("click", function () {
        var next = localStorage.getItem("kaoyan28_pen_only") !== "1";
        localStorage.setItem("kaoyan28_pen_only", next ? "1" : "0");
        document.body.classList.toggle("v96-pen-only", next);
        pb.textContent = next ? "✍️ 仅笔写:开" : "✍️ 防误触";
        toast(next ? "已开启仅触控笔书写（防手掌误触）" : "已关闭防误触，手指也可涂改");
      });
      var closeBtn0 = tb.querySelector('[data-sp="close"]');
      if (closeBtn0) tb.insertBefore(pb, closeBtn0); else tb.appendChild(pb);
    }
    if (tb && !$("#v96SwapBtn", tb)) {
      var sb = document.createElement("button");
      sb.id = "v96SwapBtn";
      sb.type = "button";
      sb.textContent = "⇄ 左右互换";
      sb.title = "切换分屏看题区在左侧或右侧";
      sb.addEventListener("click", function () {
        var nextR = localStorage.getItem("kaoyan28_split_side") !== "right";
        localStorage.setItem("kaoyan28_split_side", nextR ? "right" : "left");
        document.body.classList.toggle("v96-split-right", nextR);
        toast(nextR ? "看题区已切换至右侧" : "看题区已切换至左侧");
      });
      var closeBtn1 = tb.querySelector('[data-sp="close"]');
      if (closeBtn1) tb.insertBefore(sb, closeBtn1); else tb.appendChild(sb);
    }
    if (tb && !$("#v96FullBtn", tb)) {
      var fb = document.createElement("button");
      fb.id = "v96FullBtn";
      fb.type = "button";
      fb.textContent = fsOn ? "🗗 退出全屏" : "⛶ 全屏";
      fb.title = "分屏全屏/恢复（支持按 Esc 退出）";
      fb.addEventListener("click", function () { toggleFullSplit(); });
      var closeBtn = tb.querySelector('[data-sp="close"]');
      if (closeBtn) tb.insertBefore(fb, closeBtn); else tb.appendChild(fb);
    }
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && fsOn) toggleFullSplit(false);
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest('[data-sp="close"]') && fsOn) toggleFullSplit(false);
  });
  setInterval(function(){
    if (document.hidden) return;
    if (!document.getElementById("v94SplitPanel")) return;
    if (document.getElementById("v96ResizeHandle") && document.getElementById("v96FullBtn")) return;
    injectResizeAndFull();
  }, 8000);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
