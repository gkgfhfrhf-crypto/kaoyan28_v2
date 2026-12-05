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
    const list = (kb.formulas || []).filter(f => (rState.fSub === "all" || f.subject === rState.fSub) && (!rState.fQ || (f.name + f.formula + f.note).toLowerCase().includes(rState.fQ.toLowerCase())));
    body.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;margin-bottom:12px">
        <div class="pill-tabs">
          <button class="pill-tab ${rState.fSub === "all" ? "is-active" : ""}" data-fsub="all">全部 (${(kb.formulas || []).length})</button>
          <button class="pill-tab ${rState.fSub === "signal" ? "is-active" : ""}" data-fsub="signal">西大 844 信号</button>
          <button class="pill-tab ${rState.fSub === "math" ? "is-active" : ""}" data-fsub="math">考研数学二</button>
        </div>
        <input id="inpFSearch" class="input" style="min-width:220px" placeholder="搜索公式名称或关键词…" value="${esc(rState.fQ)}" />
      </div>
      <div class="grid-2">
        ${list.map(f => `
          <div class="task-card sub-${esc(f.subject)}" style="padding:12px">
            <div style="display:flex;justify-content:space-between;gap:6px">
              <strong style="font-size:13.5px">${esc(f.name)}</strong>
              <span class="badge ${esc(f.subject)}">${esc(f.chapter || SUBJECT_META[f.subject]?.short || "")}</span>
            </div>
            <div style="padding:8px 10px;border-radius:8px;background:var(--bg-subtle);font-size:13.5px;overflow-x:auto">${formatMath(f.formula)}</div>
            ${f.note ? `<div class="card-sub">${formatMath(f.note)}</div>` : ""}
          </div>
        `).join("")}
      </div>
    `;
    body.querySelectorAll("[data-fsub]").forEach(b => b.addEventListener("click", () => { rState.fSub = b.dataset.fsub; renderResourcesPage(host); }));
    body.querySelector("#inpFSearch").addEventListener("input", e => { rState.fQ = e.target.value; renderResourcesPage(host); });
  } else if (rState.tab === "tree") {
    const mastery = lsGet(TREE_MASTERY_KEY, {});
    const chapters = (kb.tree || {})[rState.tSub] || [];
    body.innerHTML = `
      <div class="pill-tabs" style="margin-bottom:12px">
        ${["math", "signal", "english", "politics"].map(s => `<button class="pill-tab ${rState.tSub === s ? "is-active" : ""}" data-tsub="${s}">${SUBJECT_META[s].name}</button>`).join("")}
      </div>
      <div class="task-list">
        ${chapters.map(ch => `
          <div class="card" style="padding:12px 14px">
            <strong style="font-size:13.5px">${esc(ch.chapter)}</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
              ${(ch.nodes || []).map(nd => {
                const lv = mastery[nd.id] || 0;
                const cls = lv >= 2 ? "ok" : (lv === 1 ? "warn" : "");
                return `<button type="button" class="btn sm ${cls}" data-node="${esc(nd.id)}">${lv >= 2 ? "✓ " : (lv === 1 ? "◐ " : "")}${esc(nd.name)}</button>`;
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
    const list = rState.mTab === "en" ? (wp.englishTemplates || []) : (wp.politicsTemplates || []);
    body.innerHTML = `
      <div class="pill-tabs" style="margin-bottom:12px">
        <button class="pill-tab ${rState.mTab === "en" ? "is-active" : ""}" data-mtab="en">考研英语二作文模板</button>
        <button class="pill-tab ${rState.mTab === "pol" ? "is-active" : ""}" data-mtab="pol">考研政治背记框架</button>
      </div>
      <div class="task-list">
        ${list.map(x => `
          <div class="card" style="padding:12px 14px">
            <strong style="font-size:13.5px">${esc(x.title)}</strong>
            <pre style="white-space:pre-wrap;font-family:inherit;font-size:13px;margin:8px 0 0;color:var(--text-main)">${esc(x.content)}</pre>
          </div>
        `).join("")}
      </div>
    `;
    body.querySelectorAll("[data-mtab]").forEach(b => b.addEventListener("click", () => { rState.mTab = b.dataset.mtab; renderResourcesPage(host); }));
  } else if (rState.tab === "swu") {
    const swu = kb.swu844 || {};
    body.innerHTML = `
      <div class="task-list">
        <div class="card" style="padding:12px 14px">
          <strong>🎓 西南大学 085401 新一代电子信息技术 · 844 信号与系统</strong>
          <p class="card-sub">参考教材：${esc(swu.textbook || "吴大正《信号与线性系统分析》（第5版）")}</p>
        </div>
        ${(swu.chapters || []).map(c => `
          <div class="card" style="padding:12px 14px">
            <strong style="font-size:13.5px">${esc(c.title || c.name)}</strong>
            <div class="card-sub" style="margin-top:4px">${esc(c.points || c.desc || "")}</div>
          </div>
        `).join("")}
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
