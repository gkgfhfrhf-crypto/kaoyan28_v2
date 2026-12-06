/* 28考研全周期打卡 · 备考资料库（公式库 / 弹出式思维导图知识树 / 作文与政治 / 西大844大纲 / 每日10题） */
import { mountDialog } from "../core/modal.js";
import { ensureKnowledgeData, ensureVocabData } from "../core/data-loader.js";
import { KNOWLEDGE_TREES } from "../core/knowledge-trees.js";
import { lsGet, lsSet, store, TREE_MASTERY_KEY } from "../core/storage.js";
import { esc, formatMath, formatMathInline, SUBJECT_META } from "../core/utils.js";

const MASTERY_LEVELS = [
  { lv: 0, label: "未学", color: "#94a3b8" },
  { lv: 1, label: "薄弱", color: "#ef4444" },
  { lv: 2, label: "掌握中", color: "#f59e0b" },
  { lv: 3, label: "已掌握", color: "#10b981" }
];

let rState = { tab: "formulas", fSub: "all", fQ: "", tSub: "signal", tQ: "", mTab: "en" };

/* ==================== 弹出式真·可视化思维导图知识树 + 右侧知识内容联动工作台 ==================== */
function openKnowledgeTreePopup(node, subId, kb, onMasteryUpdated) {
  const stripHtml = html => String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

  // 组装思维导图分支：优先使用精心编排的学科知识树 + 自动补充该节点关联印刷体公式分支
  const baseBranches = (KNOWLEDGE_TREES[node.id] || []).map((b, idx) => ({
    id: `b_${idx}`,
    title: b.title,
    color: b.color || "#2563eb",
    children: (b.children || []).map((c, cIdx) => {
      const html = formatMathInline(esc(c.desc || ""));
      return {
        id: `b_${idx}_c_${cIdx}`,
        label: c.label,
        html,
        plain: `${c.label} ${c.desc || ""}`.toLowerCase(),
        previewHtml: formatMathInline(esc(String(c.desc || "").replace(/\s+/g, " ").trim().slice(0, 72)))
      };
    })
  }));

  const relFormulas = (node.fids || [])
    .map(fid => (kb.formulas || []).find(f => f.id === fid))
    .filter(Boolean);
  if (relFormulas.length) {
    const fIdx = baseBranches.length;
    baseBranches.push({
      id: `b_${fIdx}`,
      title: `核心公式速览 (${relFormulas.length})`,
      color: "#e11d48",
      children: relFormulas.map((f, cIdx) => {
        const html = `${formatMath(f.formula)}${f.tip ? `<div class="card-sub" style="margin-top:6px">💡 ${esc(f.tip)}</div>` : ""}`;
        return {
          id: `b_${fIdx}_c_${cIdx}`,
          label: f.title,
          html,
          plain: `${f.title} ${f.formula || ""} ${f.tip || ""}`.toLowerCase(),
          previewHtml: formatMathInline(esc(stripHtml(f.tip || f.formula || "").slice(0, 68)))
        };
      })
    });
  }

  let zoom = 1;
  let dualMode = baseBranches.length >= 2;
  let activeBranchFilter = "all"; // "all" | branch.id
  let searchQ = "";
  let selectedId = ""; // branch.id or child.id
  let detailOpen = window.innerWidth >= 860;
  const collapsed = new Set();

  const ov = document.createElement("div");
  ov.className = "kt-map-overlay";
  ov.setAttribute("data-kt-theme", subId || "signal");

  const getCurLv = () => Math.min(3, Math.max(0, Number(lsGet(TREE_MASTERY_KEY, {})[node.id] || 0)));
  const totalLeaves = baseBranches.reduce((s, b) => s + b.children.length, 0);

  ov.innerHTML = `
    <div class="kt-map-bar">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0">
        <span class="badge ${esc(subId)}">${esc(SUBJECT_META[subId]?.name || "")}</span>
        <strong style="font-size:15px;color:var(--text-strong)">🌳 ${esc(node.name)}</strong>
        ${node._weight ? `<span class="badge">考纲权重 ${esc(node._weight)}</span>` : ""}
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <input id="inpKtPopSearch" class="input" style="width:190px;padding:4px 10px;font-size:12.5px" placeholder="🔍 筛选分支/知识点/公式…" />
        <div id="ktPopMastery" class="kt-mastery-bar"></div>
        <span style="width:1px;height:18px;background:var(--border)"></span>
        <button type="button" class="btn sm soft" id="btnKtLayout" title="切换双翼居中布局 / 左到右树状布局">${dualMode ? "↔ 双翼导图" : "→ 树状导图"}</button>
        <button type="button" class="btn sm" id="btnKtExpandAll">📂 全展开</button>
        <button type="button" class="btn sm" id="btnKtCollapseAll">📁 全收起</button>
        <button type="button" class="btn sm" id="btnKtZoomOut">➖</button>
        <span id="ktZoomPct" class="badge tabular">100%</span>
        <button type="button" class="btn sm" id="btnKtZoomIn">➕</button>
        <button type="button" class="btn sm" id="btnKtZoomReset">🎯 居中</button>
        <button type="button" class="btn sm ${detailOpen ? "pri" : ""}" id="btnKtDetailToggle">📖 知识内容</button>
        <button type="button" class="btn sm danger" id="btnKtClose">✕ 关闭</button>
      </div>
    </div>
    <div id="ktFilterStrip" class="kt-filter-strip"></div>
    <div class="kt-workspace">
      <div id="ktMapStage" class="kt-map-stage">
        <div id="ktMmCanvas" class="kt-mm-canvas"></div>
      </div>
      <aside id="ktDetailPane" class="kt-detail-pane ${detailOpen ? "" : "hidden"}">
        <div class="kt-detail-hd">
          <div>
            <strong style="font-size:13.5px;color:var(--text-strong)">📖 知识内容精讲与速跳</strong>
            <div id="ktDetailStat" class="card-sub" style="margin-top:2px">点击左侧节点直达对应解析 · 点击卡片居中定位导图</div>
          </div>
        </div>
        <div id="ktDetailBody" class="kt-detail-body"></div>
      </aside>
    </div>
  `;
  const unmount = mountDialog(ov, node.name || "知识树", "#btnKtClose");

  const stage = ov.querySelector("#ktMapStage");
  const canvas = ov.querySelector("#ktMmCanvas");
  const filterStrip = ov.querySelector("#ktFilterStrip");
  const detailPane = ov.querySelector("#ktDetailPane");
  const detailBody = ov.querySelector("#ktDetailBody");
  const detailStat = ov.querySelector("#ktDetailStat");
  const detailToggleBtn = ov.querySelector("#btnKtDetailToggle");

  const renderMasteryBar = () => {
    const curLv = getCurLv();
    const mBar = ov.querySelector("#ktPopMastery");
    if (!mBar) return;
    mBar.innerHTML = MASTERY_LEVELS.map(ml => `
      <button type="button" class="kt-mastery-btn ${curLv === ml.lv ? "is-active" : ""}" data-pop-lv="${ml.lv}" style="${curLv === ml.lv ? `background:${ml.color}` : ""}">
        <span class="kt-dot" style="background:${curLv === ml.lv ? "#fff" : ml.color};width:7px;height:7px"></span>${ml.label}
      </button>
    `).join("");
    mBar.querySelectorAll("[data-pop-lv]").forEach(btn => btn.addEventListener("click", () => {
      const m = lsGet(TREE_MASTERY_KEY, {});
      m[node.id] = Number(btn.dataset.popLv);
      lsSet(TREE_MASTERY_KEY, m);
      store.save();
      renderMasteryBar();
      if (typeof onMasteryUpdated === "function") onMasteryUpdated();
    }));
  };
  renderMasteryBar();

  const getFilteredBranches = () => {
    const q = searchQ.trim().toLowerCase();
    const out = [];
    for (const b of baseBranches) {
      if (activeBranchFilter !== "all" && b.id !== activeBranchFilter) continue;
      const bMatch = !q || b.title.toLowerCase().includes(q);
      const kids = bMatch ? b.children : b.children.filter(c => c.plain.includes(q));
      if (!q || bMatch || kids.length) {
        out.push({ ...b, children: kids });
      }
    }
    return out;
  };

  const renderFilterStrip = () => {
    filterStrip.innerHTML = `
      <button type="button" class="kt-fchip ${activeBranchFilter === "all" ? "is-active" : ""}" data-kt-bf="all">全部 (${totalLeaves})</button>
      ${baseBranches.map(b => `
        <button type="button" class="kt-fchip ${activeBranchFilter === b.id ? "is-active" : ""}" data-kt-bf="${esc(b.id)}" style="--chip-clr:${esc(b.color)}">
          <span class="kt-dot" style="background:${esc(b.color)};width:7px;height:7px"></span>
          <span>${esc(b.title)}</span>
          <span class="kt-fchip-cnt">${b.children.length}</span>
        </button>
      `).join("")}
    `;
    filterStrip.querySelectorAll("[data-kt-bf]").forEach(btn => btn.addEventListener("click", () => {
      const target = btn.dataset.ktBf;
      activeBranchFilter = (activeBranchFilter === target && target !== "all") ? "all" : target;
      renderAll(true);
    }));
  };

  // 绘制平滑 SVG 贝塞尔连线（支持双翼居中左右展开与传统树状展开）
  const drawEdges = () => {
    const svg = canvas.querySelector("#ktMmSvg");
    const rootBox = canvas.querySelector("#ktMmRoot");
    if (!svg || !rootBox) return;
    const prevTransform = canvas.style.transform;
    canvas.style.transform = "none";
    const cRect = canvas.getBoundingClientRect();
    const rRect = rootBox.getBoundingClientRect();
    const rLeft = rRect.left - cRect.left;
    const rRight = rRect.right - cRect.left;
    const ry = rRect.top + rRect.height / 2 - cRect.top;

    let paths = "";
    canvas.querySelectorAll(".kt-mm-row").forEach(row => {
      const isLeft = row.classList.contains("is-left");
      const clr = row.dataset.bclr || "#2563eb";
      const brEl = row.querySelector(".kt-mm-branch");
      if (!brEl) return;
      const bRect = brEl.getBoundingClientRect();
      const by = bRect.top + bRect.height / 2 - cRect.top;
      if (isLeft) {
        const bxRight = bRect.right - cRect.left;
        const mx1 = rLeft + (bxRight - rLeft) * 0.52;
        paths += `<path d="M ${rLeft} ${ry} C ${mx1} ${ry}, ${mx1} ${by}, ${bxRight} ${by}" fill="none" stroke="${clr}" stroke-width="2.6" stroke-linecap="round" opacity="0.88" />`;
        const leavesBox = row.querySelector(".kt-mm-leaves");
        if (leavesBox && !leavesBox.classList.contains("is-collapsed")) {
          const bxLeft = bRect.left - cRect.left;
          leavesBox.querySelectorAll(".kt-mm-leaf").forEach(lf => {
            const lRect = lf.getBoundingClientRect();
            const lxRight = lRect.right - cRect.left;
            const ly = lRect.top + lRect.height / 2 - cRect.top;
            const mx2 = bxLeft + (lxRight - bxLeft) * 0.52;
            paths += `<path d="M ${bxLeft} ${by} C ${mx2} ${by}, ${mx2} ${ly}, ${lxRight} ${ly}" fill="none" stroke="${clr}" stroke-width="1.8" stroke-linecap="round" opacity="0.58" />`;
          });
        }
      } else {
        const bxLeft = bRect.left - cRect.left;
        const mx1 = rRight + (bxLeft - rRight) * 0.52;
        paths += `<path d="M ${rRight} ${ry} C ${mx1} ${ry}, ${mx1} ${by}, ${bxLeft} ${by}" fill="none" stroke="${clr}" stroke-width="2.6" stroke-linecap="round" opacity="0.88" />`;
        const leavesBox = row.querySelector(".kt-mm-leaves");
        if (leavesBox && !leavesBox.classList.contains("is-collapsed")) {
          const bxRight = bRect.right - cRect.left;
          leavesBox.querySelectorAll(".kt-mm-leaf").forEach(lf => {
            const lRect = lf.getBoundingClientRect();
            const lxLeft = lRect.left - cRect.left;
            const ly = lRect.top + lRect.height / 2 - cRect.top;
            const mx2 = bxRight + (lxLeft - bxRight) * 0.52;
            paths += `<path d="M ${bxRight} ${by} C ${mx2} ${by}, ${mx2} ${ly}, ${lxLeft} ${ly}" fill="none" stroke="${clr}" stroke-width="1.8" stroke-linecap="round" opacity="0.58" />`;
          });
        }
      }
    });

    svg.setAttribute("width", String(Math.ceil(canvas.scrollWidth)));
    svg.setAttribute("height", String(Math.ceil(canvas.scrollHeight)));
    svg.innerHTML = paths;
    canvas.style.transform = prevTransform;
  };

  const applyZoom = (val) => {
    zoom = Math.max(0.55, Math.min(1.5, Math.round(val * 100) / 100));
    canvas.style.transform = `scale(${zoom})`;
    ov.querySelector("#ktZoomPct").textContent = `${Math.round(zoom * 100)}%`;
  };

  const centerStageOnElement = (el, smooth = true) => {
    if (!el || !stage) return;
    const sRect = stage.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    const targetLeft = stage.scrollLeft + (eRect.left - sRect.left) - (sRect.width - eRect.width) / 2;
    const targetTop = stage.scrollTop + (eRect.top - sRect.top) - (sRect.height - eRect.height) / 2;
    stage.scrollTo({ left: Math.max(0, targetLeft), top: Math.max(0, targetTop), behavior: smooth ? "smooth" : "auto" });
  };

  const jumpToDetail = (targetId) => {
    selectedId = targetId;
    if (!detailOpen) {
      detailOpen = true;
      detailPane.classList.remove("hidden");
      detailToggleBtn.classList.add("pri");
      requestAnimationFrame(drawEdges);
    }
    canvas.querySelectorAll(".is-selected").forEach(x => x.classList.remove("is-selected"));
    canvas.querySelector(`[data-node-id="${CSS.escape(targetId)}"]`)?.classList.add("is-selected");
    detailBody.querySelectorAll(".is-selected").forEach(x => x.classList.remove("is-selected"));
    const card = detailBody.querySelector(`[data-detail-id="${CSS.escape(targetId)}"]`);
    if (card) {
      card.classList.add("is-selected");
      card.classList.remove("is-flash");
      void card.offsetWidth;
      card.classList.add("is-flash");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const jumpToMapNode = (targetId, branchId) => {
    selectedId = targetId;
    if (branchId && collapsed.has(branchId)) {
      collapsed.delete(branchId);
      renderAll(false);
    }
    canvas.querySelectorAll(".is-selected").forEach(x => x.classList.remove("is-selected"));
    detailBody.querySelectorAll(".is-selected").forEach(x => x.classList.remove("is-selected"));
    detailBody.querySelector(`[data-detail-id="${CSS.escape(targetId)}"]`)?.classList.add("is-selected");
    const nodeEl = canvas.querySelector(`[data-node-id="${CSS.escape(targetId)}"]`);
    if (nodeEl) {
      nodeEl.classList.add("is-selected");
      centerStageOnElement(nodeEl, true);
    }
  };

  const renderBranchRowHtml = (b, isLeft) => {
    const isCol = collapsed.has(b.id);
    return `
      <div class="kt-mm-row ${isLeft ? "is-left" : ""}" data-bid="${esc(b.id)}" data-bclr="${esc(b.color)}" style="--branch-clr:${esc(b.color)}">
        <div class="kt-mm-branch ${selectedId === b.id ? "is-selected" : ""}" data-node-id="${esc(b.id)}" data-jump-branch="${esc(b.id)}" title="点击定位右侧精讲；点数字折叠/展开">
          <span class="kt-mm-branch-title">${esc(b.title)}</span>
          <button type="button" class="kt-mm-branch-toggle" data-toggle-bid="${esc(b.id)}" title="展开或收起子分支">${isCol ? "▸" : "▾"} ${b.children.length}</button>
        </div>
        <div class="kt-mm-leaves ${isCol ? "is-collapsed" : ""}" data-bleaves="${esc(b.id)}">
          ${b.children.map(c => `
            <button type="button" class="kt-mm-leaf ${selectedId === c.id ? "is-selected" : ""}" data-node-id="${esc(c.id)}" data-jump-leaf="${esc(c.id)}" title="点击直接跳转到右侧对应详细内容">
              <div class="kt-mm-leaf-hd">${esc(c.label)}</div>
              <div class="kt-mm-leaf-preview">${c.previewHtml}</div>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  };

  const renderAll = (recenter = false) => {
    renderFilterStrip();
    const visBranches = getFilteredBranches();
    const useDual = dualMode && visBranches.length >= 2;
    canvas.className = `kt-mm-canvas ${useDual ? "is-dual" : "is-tree"}`;

    if (!visBranches.length) {
      canvas.innerHTML = `<div class="card" style="padding:28px 36px;text-align:center;color:var(--text-muted)">未找到匹配的知识点，请清空关键词或切换「全部」筛选</div>`;
      detailBody.innerHTML = `<div class="card-sub" style="text-align:center;padding:32px 12px">暂无匹配内容</div>`;
      detailStat.textContent = "匹配 0 条知识点";
      return;
    }

    const rootHtml = `
      <div id="ktMmRoot" class="kt-mm-root">
        <div class="kt-mm-root-sub">${esc(node._ch || SUBJECT_META[subId]?.name || "")}</div>
        <div class="kt-mm-root-title">${esc(node.name)}</div>
        <div class="kt-mm-root-meta">${visBranches.length} 分支 · ${visBranches.reduce((s, b) => s + b.children.length, 0)} 核心要点</div>
      </div>
    `;

    if (useDual) {
      const splitAt = Math.ceil(visBranches.length / 2);
      const leftB = visBranches.slice(0, splitAt);
      const rightB = visBranches.slice(splitAt);
      canvas.innerHTML = `
        <svg id="ktMmSvg" class="kt-mm-svg"></svg>
        <div class="kt-mm-branches is-left-wing">${leftB.map(b => renderBranchRowHtml(b, true)).join("")}</div>
        ${rootHtml}
        <div class="kt-mm-branches is-right-wing">${rightB.map(b => renderBranchRowHtml(b, false)).join("")}</div>
      `;
    } else {
      canvas.innerHTML = `
        <svg id="ktMmSvg" class="kt-mm-svg"></svg>
        ${rootHtml}
        <div class="kt-mm-branches">${visBranches.map(b => renderBranchRowHtml(b, false)).join("")}</div>
      `;
    }

    // 渲染右侧完整知识内容与公式精讲面板
    const visLeafCnt = visBranches.reduce((s, b) => s + b.children.length, 0);
    detailStat.textContent = `显示 ${visBranches.length} 个分支 · ${visLeafCnt} 条精讲（点击任意条居中定位导图）`;
    detailBody.innerHTML = visBranches.map(b => `
      <section class="kt-detail-sec" data-detail-id="${esc(b.id)}" style="--branch-clr:${esc(b.color)}">
        <div class="kt-detail-sec-hd" data-focus-map="${esc(b.id)}" data-focus-bid="${esc(b.id)}">
          <span class="kt-dot" style="background:${esc(b.color)}"></span>
          <strong>${esc(b.title)}</strong>
          <span class="badge tabular" style="margin-left:auto">${b.children.length} 条</span>
        </div>
        <div class="kt-detail-cards">
          ${b.children.map(c => `
            <article class="kt-detail-card ${selectedId === c.id ? "is-selected" : ""}" data-detail-id="${esc(c.id)}" data-focus-map="${esc(c.id)}" data-focus-bid="${esc(b.id)}">
              <div class="kt-detail-card-hd">
                <strong>${esc(c.label)}</strong>
                <span class="kt-locate-tag">🎯 定位</span>
              </div>
              <div class="kt-detail-card-bd">${c.html}</div>
            </article>
          `).join("")}
        </div>
      </section>
    `).join("");

    // 绑定导图交互：点数字折叠/展开，点分支/叶子直达右侧对应内容
    canvas.querySelectorAll("[data-toggle-bid]").forEach(btn => btn.addEventListener("click", e => {
      e.stopPropagation();
      const bid = btn.dataset.toggleBid;
      if (collapsed.has(bid)) collapsed.delete(bid);
      else collapsed.add(bid);
      renderAll(false);
    }));
    canvas.querySelectorAll("[data-jump-branch]").forEach(el => el.addEventListener("click", () => {
      jumpToDetail(el.dataset.jumpBranch);
    }));
    canvas.querySelectorAll("[data-jump-leaf]").forEach(el => el.addEventListener("click", () => {
      jumpToDetail(el.dataset.jumpLeaf);
    }));

    // 绑定右侧内容点击反向定位导图
    detailBody.querySelectorAll("[data-focus-map]").forEach(el => el.addEventListener("click", () => {
      jumpToMapNode(el.dataset.focusMap, el.dataset.focusBid);
    }));

    requestAnimationFrame(() => {
      drawEdges();
      if (recenter) {
        const prevT = canvas.style.transform;
        canvas.style.transform = "none";
        const cw = canvas.scrollWidth;
        const ch = canvas.scrollHeight;
        canvas.style.transform = prevT;
        const availW = Math.max(320, stage.clientWidth - 40);
        const availH = Math.max(280, stage.clientHeight - 40);
        const fit = Math.min(1, availW / Math.max(1, cw), availH / Math.max(1, ch));
        applyZoom(Math.max(0.68, Math.min(1, Math.floor(fit * 20) / 20)));
        centerStageOnElement(canvas.querySelector("#ktMmRoot"), false);
      }
      setTimeout(drawEdges, 100);
    });
  };

  ov.querySelector("#inpKtPopSearch").addEventListener("input", e => {
    searchQ = e.target.value;
    renderAll(false);
  });
  ov.querySelector("#btnKtLayout").addEventListener("click", e => {
    dualMode = !dualMode;
    e.currentTarget.textContent = dualMode ? "↔ 双翼导图" : "→ 树状导图";
    renderAll(true);
  });
  ov.querySelector("#btnKtExpandAll").addEventListener("click", () => { collapsed.clear(); renderAll(false); });
  ov.querySelector("#btnKtCollapseAll").addEventListener("click", () => { baseBranches.forEach(b => collapsed.add(b.id)); renderAll(false); });
  ov.querySelector("#btnKtZoomIn").addEventListener("click", () => applyZoom(zoom + 0.1));
  ov.querySelector("#btnKtZoomOut").addEventListener("click", () => applyZoom(zoom - 0.1));
  ov.querySelector("#btnKtZoomReset").addEventListener("click", () => {
    const prevT = canvas.style.transform;
    canvas.style.transform = "none";
    const fit = Math.min(1, Math.max(320, stage.clientWidth - 40) / Math.max(1, canvas.scrollWidth), Math.max(280, stage.clientHeight - 40) / Math.max(1, canvas.scrollHeight));
    canvas.style.transform = prevT;
    applyZoom(Math.max(0.68, Math.min(1, Math.floor(fit * 20) / 20)));
    centerStageOnElement(canvas.querySelector("#ktMmRoot"), true);
  });
  detailToggleBtn.addEventListener("click", () => {
    detailOpen = !detailOpen;
    detailPane.classList.toggle("hidden", !detailOpen);
    detailToggleBtn.classList.toggle("pri", detailOpen);
    requestAnimationFrame(drawEdges);
  });

  // 鼠标拖拽平移画布
  let panning = false, startX = 0, startY = 0, origSL = 0, origST = 0;
  stage.addEventListener("mousedown", e => {
    if (e.target.closest(".kt-mm-branch, .kt-mm-leaf, button, a, input")) return;
    panning = true;
    startX = e.clientX; startY = e.clientY;
    origSL = stage.scrollLeft; origST = stage.scrollTop;
    stage.classList.add("is-panning");
  });
  const onMove = e => {
    if (!panning) return;
    stage.scrollLeft = origSL - (e.clientX - startX);
    stage.scrollTop = origST - (e.clientY - startY);
  };
  const onUp = () => { panning = false; stage.classList.remove("is-panning"); };
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);

  const onResize = () => requestAnimationFrame(drawEdges);
  window.addEventListener("resize", onResize);

  const close = () => {
    unmount();
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("keydown", onKey);
  };
  const onKey = e => { if (e.key === "Escape" && !ov.nextElementSibling) close(); };
  document.addEventListener("keydown", onKey);
  ov.querySelector("#btnKtClose").addEventListener("click", close);

  renderAll(true);
}

export async function renderResourcesPage(host, navigate) {
  host.innerHTML = `<div class="card" style="text-align:center;padding:36px">正在加载备考资料库…</div>`;
  const kb = await ensureKnowledgeData();

  host.innerHTML = `
    <div class="card tone-teal">
      <div class="card-hd">
        <div>
          <h2 class="card-title">🧭 备考资料库</h2>
          <p class="card-sub">同类资料统一聚合、内部分科分类，顶部一键切换，绝不长页面乱跳</p>
        </div>
        <div class="pill-tabs">
          <button class="pill-tab ${rState.tab === "formulas" ? "is-active" : ""}" data-rtab="formulas">📐 公式库</button>
          <button class="pill-tab ${rState.tab === "tree" ? "is-active" : ""}" data-rtab="tree">🌳 知识树</button>
          <button class="pill-tab ${rState.tab === "memo" ? "is-active" : ""}" data-rtab="memo">✍️ 作文与政治</button>
          <button class="pill-tab ${rState.tab === "swu" ? "is-active" : ""}" data-rtab="swu">🎓 西大 844 大纲</button>
          <button class="pill-tab ${rState.tab === "quiz" ? "is-active" : ""}" data-rtab="quiz">🎯 每日 10 题</button>
        </div>
      </div>
      <div id="resBody"></div>
    </div>
  `;

  const body = host.querySelector("#resBody");
  host.querySelectorAll("[data-rtab]").forEach(b => b.addEventListener("click", () => { rState.tab = b.dataset.rtab; renderResourcesPage(host, navigate); }));

  if (rState.tab === "formulas") {
    const allF = kb.formulas || [];
    const renderGrid = () => {
      const q = rState.fQ.trim().toLowerCase();
      const list = allF.filter(f => {
        if (rState.fSub !== "all" && f.subject !== rState.fSub) return false;
        if (!q) return true;
        const hay = `${f.title || f.name || ""} ${f.chapter || ""} ${f.formula || ""} ${f.tip || f.note || ""} ${(f.tags || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      });
      const grid = body.querySelector("#formulaGrid");
      if (!grid) return;
      grid.innerHTML = list.length ? list.map(f => `
        <div class="task-card sub-${esc(f.subject)}" style="padding:12px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
            <strong style="font-size:13.5px;color:var(--text-strong)">${esc(f.title || f.name || "核心公式")}</strong>
            <span class="badge ${esc(f.subject)}" style="flex-shrink:0">${esc(f.chapter || SUBJECT_META[f.subject]?.short || "")}</span>
          </div>
          <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle);font-size:13.5px;overflow-x:auto">${formatMath(f.formula)}</div>
          ${(f.tip || f.note) ? `<div class="card-sub" style="line-height:1.55">💡 ${esc(f.tip || f.note)}</div>` : ""}
        </div>
      `).join("") : `<div class="card-sub" style="grid-column:1/-1;text-align:center;padding:28px">未找到匹配公式，试试换个关键词</div>`;
    };
    body.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;margin-bottom:12px">
        <div class="pill-tabs">
          <button class="pill-tab ${rState.fSub === "all" ? "is-active" : ""}" data-fsub="all">全部 (${allF.length})</button>
          <button class="pill-tab ${rState.fSub === "signal" ? "is-active" : ""}" data-fsub="signal">西大 844 信号 (${allF.filter(x => x.subject === "signal").length})</button>
          <button class="pill-tab ${rState.fSub === "math" ? "is-active" : ""}" data-fsub="math">考研数学二 (${allF.filter(x => x.subject === "math").length})</button>
        </div>
        <input id="inpFSearch" class="input" style="min-width:220px" placeholder="搜索公式名称、章节或关键词…" value="${esc(rState.fQ)}" />
      </div>
      <div id="formulaGrid" class="grid-2"></div>
    `;
    renderGrid();
    body.querySelectorAll("[data-fsub]").forEach(b => b.addEventListener("click", () => {
      rState.fSub = b.dataset.fsub;
      body.querySelectorAll("[data-fsub]").forEach(x => x.classList.toggle("is-active", x.dataset.fsub === rState.fSub));
      renderGrid();
    }));
    body.querySelector("#inpFSearch").addEventListener("input", e => { rState.fQ = e.target.value; renderGrid(); });
  } else if (rState.tab === "tree") {
    const chapters = (kb.tree || {})[rState.tSub] || [];
    const allNodes = chapters.flatMap(ch => (ch.nodes || []).map(nd => Object.assign({}, nd, { _ch: ch.ch, _weight: ch.weight })));

    body.innerHTML = `
      <div class="filter-toolbar" style="margin-bottom:14px">
        <div class="filter-row" style="justify-content:space-between">
          <div class="pill-tabs">
            ${["signal", "math", "english", "politics"].map(s => `<button type="button" class="pill-tab ${rState.tSub === s ? "is-active" : ""}" data-tsub="${s}">${SUBJECT_META[s].name}</button>`).join("")}
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <input id="inpTreeSearch" class="input" style="min-width:200px;padding:5px 10px" placeholder="搜索知识点或关键词…" value="${esc(rState.tQ)}" />
            <span id="ktProgBadge" class="badge ok tabular">已掌握 0 / ${allNodes.length}</span>
          </div>
        </div>
        <div class="card-sub">点击任意知识点卡片，即可弹出全屏<strong>可视化思维导图知识树</strong>（支持分支折叠展开、缩放与拖拽浏览）</div>
      </div>
      <div id="ktChapterList" class="task-list"></div>
    `;

    const renderChapters = () => {
      const mMap = lsGet(TREE_MASTERY_KEY, {});
      const q = rState.tQ.trim().toLowerCase();
      const doneN = allNodes.filter(n => (mMap[n.id] || 0) >= 3).length;
      const pct = allNodes.length ? Math.round((doneN / allNodes.length) * 100) : 0;
      const pb = body.querySelector("#ktProgBadge");
      if (pb) pb.textContent = `已掌握 ${doneN} / ${allNodes.length} (${pct}%)`;

      const listEl = body.querySelector("#ktChapterList");
      if (!listEl) return;
      listEl.innerHTML = chapters.map(ch => {
        const chNodes = (ch.nodes || []).filter(nd => !q || `${ch.ch} ${nd.name} ${nd.kw || ""}`.toLowerCase().includes(q));
        if (q && !chNodes.length) return "";
        return `
          <div class="card" style="padding:14px 16px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <strong style="font-size:14px;color:var(--text-strong)">${esc(ch.ch)}</strong>
              ${ch.weight ? `<span class="badge ${esc(rState.tSub)}">考纲权重 ${esc(ch.weight)}</span>` : ""}
            </div>
            <div class="kt-topic-grid">
              ${chNodes.map(nd => {
                const lv = Math.min(3, Math.max(0, Number(mMap[nd.id] || 0)));
                const meta = MASTERY_LEVELS[lv];
                const branchCnt = (KNOWLEDGE_TREES[nd.id] || []).length + ((nd.fids || []).length ? 1 : 0);
                return `
                  <button type="button" class="kt-topic-card" data-open-kt="${esc(nd.id)}">
                    <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1">
                      <span class="kt-dot" style="background:${meta.color}"></span>
                      <div style="min-width:0">
                        <div style="font-size:13.5px;font-weight:700;color:var(--text-strong)">${esc(nd.name)}</div>
                        <div class="card-sub" style="margin-top:2px">${branchCnt} 大分支 · 状态：${meta.label}</div>
                      </div>
                    </div>
                    <span class="badge sky" style="flex-shrink:0">🌳 展开知识树 →</span>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        `;
      }).join("") || `<div style="text-align:center;padding:32px;color:var(--text-muted)">未找到匹配知识点</div>`;

      listEl.querySelectorAll("[data-open-kt]").forEach(btn => btn.addEventListener("click", () => {
        const nd = allNodes.find(x => x.id === btn.dataset.openKt);
        if (nd) openKnowledgeTreePopup(nd, rState.tSub, kb, renderChapters);
      }));
    };

    renderChapters();
    body.querySelectorAll("[data-tsub]").forEach(b => b.addEventListener("click", () => {
      rState.tSub = b.dataset.tsub;
      renderResourcesPage(host, navigate);
    }));
    body.querySelector("#inpTreeSearch").addEventListener("input", e => {
      rState.tQ = e.target.value;
      renderChapters();
    });
  } else if (rState.tab === "memo") {
    const wp = kb.writingPolitics || {};
    const list = rState.mTab === "en" ? (wp.english || wp.englishTemplates || []) : (wp.politics || wp.politicsTemplates || []);
    body.innerHTML = `
      <div class="pill-tabs" style="margin-bottom:12px">
        <button class="pill-tab ${rState.mTab === "en" ? "is-active" : ""}" data-mtab="en">考研英语二作文模板 (${(wp.english || []).length})</button>
        <button class="pill-tab ${rState.mTab === "pol" ? "is-active" : ""}" data-mtab="pol">考研政治背记框架 (${(wp.politics || []).length})</button>
      </div>
      <div class="task-list">
        ${list.map(x => `
          <div class="card" style="padding:12px 14px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
              <strong style="font-size:13.5px">${esc(x.title)}</strong>
              ${x.type ? `<span class="badge ${rState.mTab === "en" ? "english" : "politics"}">${esc(x.type)}</span>` : ""}
            </div>
            <pre style="white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.7;margin:8px 0 0;color:var(--text-main)">${esc(x.content)}</pre>
          </div>
        `).join("")}
      </div>
    `;
    body.querySelectorAll("[data-mtab]").forEach(b => b.addEventListener("click", () => { rState.mTab = b.dataset.mtab; renderResourcesPage(host, navigate); }));
  } else if (rState.tab === "swu") {
    const swu = kb.swu844 || {};
    const syllabus = swu.syllabus || swu.chapters || [];
    const links = swu.officialLinks || [];
    body.innerHTML = `
      <div class="task-list">
        <div class="card" style="padding:14px 16px">
          <strong style="font-size:14.5px">🎓 ${esc(swu.school || "西南大学")} · ${esc(swu.major || "085401 新一代电子信息技术")}</strong>
          <p class="card-sub" style="margin-top:6px">初试科目：${esc(swu.subject || "844 信号与系统")}</p>
          <p class="card-sub" style="margin-top:3px">参考教材：${esc(swu.textbook || "吴大正《信号与线性系统分析》（第5版）")}</p>
          ${swu.retestNote ? `<p class="card-sub" style="margin-top:6px;color:var(--text-main)">📌 ${esc(swu.retestNote)}</p>` : ""}
          ${links.length ? `
            <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">
              ${links.map(lk => `<a class="btn sm soft" href="${esc(lk.url)}" target="_blank" rel="noopener noreferrer">🔗 ${esc(lk.name)} ↗</a>`).join("")}
            </div>
          ` : ""}
        </div>
        <div class="grid-2">
          ${syllabus.map(c => `
            <div class="task-card sub-signal" style="padding:12px 14px">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <strong style="font-size:13.5px">${esc(c.ch || c.title || c.name || "")}</strong>
                ${c.level ? `<span class="badge ${c.level.includes("重") || c.level.includes("必") ? "warn" : "signal"}">${esc(c.level)}</span>` : ""}
              </div>
              <div class="card-sub" style="margin-top:5px;line-height:1.6;color:var(--text-main)">${esc(c.focus || c.points || c.desc || "")}</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  } else if (rState.tab === "quiz") {
    let rows;
    try {
      ({ rows } = await ensureVocabData());
    } catch {
      body.textContent = "词库暂时无法加载，请检查网络后重新打开每日 10 题。";
      return;
    }
    const pool = rows.slice();
    const picks = [];
    for (let index = 0; index < Math.min(10, pool.length); index++) {
      const selected = index + Math.floor(Math.random() * (pool.length - index));
      [pool[index], pool[selected]] = [pool[selected], pool[index]];
      picks.push(pool[index]);
    }
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span class="card-sub">从 6026 核心词库随机抽取 10 词快测</span>
        <button type="button" class="btn sm pri" id="btnRefreshQuiz">🔄 换一批</button>
      </div>
      <div class="grid-2">
        ${picks.map((r, i) => `
          <div class="vocab-pos-row" style="flex-direction:column;gap:4px">
            <strong>${i + 1}. ${esc(r[0])}</strong>
            <details><summary>查看释义</summary><span class="card-sub">${esc(r[2])}</span></details>
          </div>
        `).join("")}
      </div>
    `;
    body.querySelector("#btnRefreshQuiz").addEventListener("click", () => renderResourcesPage(host, navigate));
  }
}
