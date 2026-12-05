/* 28考研打卡 2.0 · 备考资料库（公式库 / 知识树 / 背记与长难句 / 西大844 / 每日10题，全部顶部干净切换） */
import { ensureKnowledgeData, ensureVocabData } from "../core/data-loader.js";
import { lsGet, lsSet, TREE_MASTERY_KEY } from "../core/storage.js";
import { esc, formatMath, SUBJECT_META } from "../core/utils.js";

let rState = { tab: "formulas", fSub: "all", fQ: "", tSub: "math", mTab: "en" };

export async function renderResourcesPage(host) {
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
  host.querySelectorAll("[data-rtab]").forEach(b => b.addEventListener("click", () => { rState.tab = b.dataset.rtab; renderResourcesPage(host); }));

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
    const mastery = lsGet(TREE_MASTERY_KEY, {});
    const chapters = (kb.tree || {})[rState.tSub] || [];
    body.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px">
        <div class="pill-tabs">
          ${["math", "signal", "english", "politics"].map(s => `<button class="pill-tab ${rState.tSub === s ? "is-active" : ""}" data-tsub="${s}">${SUBJECT_META[s].name}</button>`).join("")}
        </div>
        <span class="card-sub">点击任意知识点切换掌握度：未学 → ◐ 一知半解 → ✓ 已掌握</span>
      </div>
      <div class="task-list">
        ${chapters.map(ch => `
          <div class="card" style="padding:12px 14px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <strong style="font-size:13.5px">${esc(ch.ch || ch.chapter || "")}</strong>
              ${ch.weight ? `<span class="badge ${esc(rState.tSub)}">权重 ${esc(ch.weight)}</span>` : ""}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
              ${(ch.nodes || []).map(nd => {
                const lv = mastery[nd.id] || 0;
                const cls = lv >= 2 ? "ok" : (lv === 1 ? "warn" : "");
                return `<button type="button" class="btn sm ${cls}" data-node="${esc(nd.id)}" title="${esc(nd.kw || "")}">${lv >= 2 ? "✓ " : (lv === 1 ? "◐ " : "")}${esc(nd.name)}</button>`;
              }).join("")}
            </div>
          </div>
        `).join("")}
      </div>
    `;
    body.querySelectorAll("[data-tsub]").forEach(b => b.addEventListener("click", () => { rState.tSub = b.dataset.tsub; renderResourcesPage(host); }));
    body.querySelectorAll("[data-node]").forEach(b => b.addEventListener("click", () => {
      const m = lsGet(TREE_MASTERY_KEY, {});
      m[b.dataset.node] = ((m[b.dataset.node] || 0) + 1) % 3;
      lsSet(TREE_MASTERY_KEY, m);
      renderResourcesPage(host);
    }));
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
    body.querySelectorAll("[data-mtab]").forEach(b => b.addEventListener("click", () => { rState.mTab = b.dataset.mtab; renderResourcesPage(host); }));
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
    const v = await ensureVocabData();
    const picks = [];
    for (let i = 0; i < 10; i++) picks.push(v.rows[Math.floor(Math.random() * v.rows.length)]);
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span class="card-sub">从 6026 核心词库随机抽取 10 词快测</span>
        <button type="button" class="btn sm pri" id="btnRefreshQuiz">🔄 换一批</button>
      </div>
      <div class="grid-2">
        ${picks.map((r, i) => `
          <div class="vocab-pos-row" style="flex-direction:column;gap:4px">
            <strong>${i + 1}. ${esc(r[0])}</strong>
            <span class="card-sub">${esc(r[2])}</span>
          </div>
        `).join("")}
      </div>
    `;
    body.querySelector("#btnRefreshQuiz").addEventListener("click", () => renderResourcesPage(host));
  }
}
