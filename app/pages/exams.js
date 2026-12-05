/* 28考研打卡 2.0 · 双考卷独立页面（120场标准考卷 vs 61套拓展库彻底分离，含拆封/精解/录分/一键AI批改） */
import { ensureVaultSealed } from "../core/data-loader.js";
import { lsGet, lsSet, SCHEDULE_DAYS, store, UNSEALED_KEY } from "../core/storage.js";
import { openModal, showToast } from "../core/modal.js";
import { esc, formatMathInline, SUBJECT_META } from "../core/utils.js";

let stdFilter = "all"; // all | r1 | r1b | r2 | r3a | r3
let extFilter = "all"; // all | math_real | math_sim | sig_sim

function collectStandardExams() {
  const list = [];
  for (const d of SCHEDULE_DAYS) {
    for (const t of d.tasks) {
      if (!t.is_exam) continue;
      list.push({
        date: d.date,
        phase: d.phase,
        sub: t.id,
        title: t.title,
        detail: t.detail,
        totalScore: t.exam_total_score || (t.id === "english" || t.id === "politics" ? 100 : 150),
        origKey: t.vault_orig_key || `${d.date}__${t.id}`
      });
    }
  }
  return list;
}

function matchStdStage(phase, f) {
  if (f === "all") return true;
  if (f === "r1") return phase.includes("一轮基础");
  if (f === "r2") return phase.includes("二轮基础") || phase.includes("强化");
  if (f === "r3a") return phase.includes("真题三轮");
  if (f === "r3") return phase.includes("冲刺");
  return true;
}

async function openPaperModal(origKey, title, showAns) {
  const sealed = await ensureVaultSealed();
  const b64 = sealed[origKey];
  if (!b64) return showToast("该场次暂无内置电子原卷，请使用纸质卷作答后直接录分");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const paper = JSON.parse(new TextDecoder("utf-8").decode(bytes));

  const unsealed = lsGet(UNSEALED_KEY, {});
  if (!unsealed[origKey]) {
    unsealed[origKey] = { at: new Date().toISOString() };
    lsSet(UNSEALED_KEY, unsealed);
  }

  const hasImgPages = Array.isArray(paper.imagePages) && paper.imagePages.length > 0;
  const hasSections = Array.isArray(paper.sections) && paper.sections.length > 0;

  openModal({
    title: paper.title || title,
    wide: true,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:12px">
        ${paper.badge ? `<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span class="badge sky">${esc(paper.badge)}</span>${paper.difficultyLabel ? `<span class="badge amber">${esc(paper.difficultyLabel)}</span>` : ""}</div>` : ""}
        ${paper.blueprint ? `<div class="card-sub">${esc(paper.blueprint)}</div>` : ""}
        ${showAns && paper.noBuiltInAns ? `<div class="card" style="padding:10px 12px;background:rgba(245,158,11,0.1);border-color:rgba(245,158,11,0.35);font-size:12.5px">💡 该年官方真题暂未内置文字解析，作答完成后可使用「录分 / AI批改」拍照自动批改并生成逐题解析。</div>` : ""}
        ${hasImgPages ? `
          <div style="display:flex;flex-direction:column;gap:14px">
            ${paper.imagePages.map((imgSrc, idx) => `
              <div style="border:1px solid var(--border);border-radius:10px;overflow:hidden;background:#fff">
                <div style="padding:6px 12px;background:var(--bg-subtle);border-bottom:1px solid var(--border);font-size:12px;font-weight:700;color:var(--text-muted)">第 ${idx + 1} / ${paper.imagePages.length} 页 · 官方真题原卷</div>
                <img src="./${esc(imgSrc)}" alt="第${idx + 1}页" loading="lazy" style="display:block;width:100%;height:auto" />
              </div>
            `).join("")}
          </div>
        ` : ""}
        ${hasSections ? paper.sections.map(sec => `
          <div class="card" style="padding:12px">
            <strong style="font-size:13.5px">${esc(sec.heading || "")}</strong>
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:8px">
              ${(sec.items || []).map(it => `
                <div style="padding:10px 12px;border-radius:8px;background:var(--bg-subtle)">
                  <div style="font-weight:700;font-size:13px">${esc(it.no || "")}${it.pts ? `（${esc(it.pts)}分）` : ""}</div>
                  <div style="margin-top:5px;line-height:1.75">${formatMathInline(it.q || "")}</div>
                  ${showAns && it.a ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border);color:var(--ok);line-height:1.7">${formatMathInline(it.a)}</div>` : ""}
                </div>
              `).join("")}
            </div>
          </div>
        `).join("") : ""}
        ${paper.shellGuideHtml ? `
          <div class="card" style="padding:12px 14px;background:var(--bg-subtle)">
            <strong style="font-size:13px">📋 考场实战节奏与复盘指南</strong>
            <ul style="margin:8px 0 0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:12.5px;line-height:1.65">${paper.shellGuideHtml}</ul>
          </div>
        ` : ""}
      </div>
    `
  });
}

function openScoreAndAiModal(date, sub, title, maxScore, rerender) {
  const cur = store.state.exams[date]?.[sub] || {};
  const aiCfg = lsGet("kaoyan28_ai_cfg_v37", { apiUrl: "", apiKey: "", model: "gpt-4o-mini" });

  openModal({
    title: `📝 录分与一键 AI 批改 · ${title}`,
    wide: true,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div class="grid-2">
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">卷面得分（满分 ${maxScore}）</span>
            <input id="inpExamScore" type="number" min="0" max="${maxScore}" class="input tabular" value="${cur.score != null ? cur.score : ""}" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">复盘备注</span>
            <input id="inpExamNote" type="text" class="input" value="${esc(cur.note || "")}" placeholder="记录卡壳题型或时间分配…" />
          </label>
        </div>

        <div class="card" style="padding:12px;background:var(--bg-subtle)">
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
            <strong style="font-size:13px">🤖 一键 AI 批改（支持上传答题卡照片）</strong>
            <button type="button" class="btn sm pri" id="btnRunAiGrade">✨ 开始 AI 批改</button>
          </div>
          <input id="inpAiPhotos" type="file" multiple accept="image/*" class="input" style="margin-bottom:8px" />
          <details>
            <summary class="card-sub" style="cursor:pointer">AI 接口配置（与 1.x 自动互通）</summary>
            <div class="grid-3" style="margin-top:8px">
              <input id="inpAiUrl" class="input" placeholder="API Base URL" value="${esc(aiCfg.apiUrl || "")}" />
              <input id="inpAiKey" type="password" class="input" placeholder="API Key" value="${esc(aiCfg.apiKey || "")}" />
              <input id="inpAiModel" class="input" placeholder="模型名" value="${esc(aiCfg.model || "gpt-4o-mini")}" />
            </div>
          </details>
          <pre id="aiReportBox" style="white-space:pre-wrap;font-size:12.5px;margin:8px 0 0">${esc(cur.aiReport || "")}</pre>
        </div>
      </div>
    `,
    footerHtml: `<button type="button" class="btn pri" id="btnSaveExamScore">保存成绩</button>`,
    onMount(wrap, close) {
      wrap.querySelector("#btnSaveExamScore").addEventListener("click", () => {
        const val = wrap.querySelector("#inpExamScore").value;
        const score = val === "" ? null : Number(val);
        const dayEx = (store.state.exams[date] ||= {});
        dayEx[sub] = {
          score,
          note: wrap.querySelector("#inpExamNote").value,
          aiReport: wrap.querySelector("#aiReportBox").textContent,
          updatedAt: new Date().toISOString()
        };
        store.save();
        showToast("成绩已保存");
        close();
        rerender();
      });

      wrap.querySelector("#btnRunAiGrade").addEventListener("click", async () => {
        const apiUrl = wrap.querySelector("#inpAiUrl").value.trim();
        const apiKey = wrap.querySelector("#inpAiKey").value.trim();
        const model = wrap.querySelector("#inpAiModel").value.trim() || "gpt-4o-mini";
        lsSet("kaoyan28_ai_cfg_v37", { apiUrl, apiKey, model });
        if (!apiUrl || !apiKey) return showToast("请先展开并填写 AI 接口地址与 API Key");

        const repBox = wrap.querySelector("#aiReportBox");
        repBox.textContent = "正在调用 AI 批改…";
        try {
          const files = Array.from(wrap.querySelector("#inpAiPhotos").files || []);
          const content = [{ type: "text", text: `请批改这份《${title}》（满分 ${maxScore} 分），给出逐题诊断、扣分原因与最终总分（格式：总分：XX分）。` }];
          for (const f of files.slice(0, 4)) {
            const dataUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
            content.push({ type: "image_url", image_url: { url: dataUrl } });
          }
          const endpoint = apiUrl.replace(/\/+$/, "") + "/chat/completions";
          const res = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({ model, messages: [{ role: "user", content }] })
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const j = await res.json();
          const txt = j.choices?.[0]?.message?.content || "未返回内容";
          repBox.textContent = txt;
          const m = txt.match(/总分[：:]\s*(\d+(?:\.\d+)?)/);
          if (m) wrap.querySelector("#inpExamScore").value = m[1];
          showToast("AI 批改完成");
        } catch (e) {
          repBox.textContent = "批改失败：" + e.message;
        }
      });
    }
  });
}

export function renderStandardExamsPage(host) {
  const all = collectStandardExams();
  const filtered = all.filter(x => matchStdStage(x.phase, stdFilter));
  const rerender = () => renderStandardExamsPage(host);

  host.innerHTML = `
    <div class="card tone-peach">
      <div class="card-hd">
        <div>
          <h2 class="card-title">📝 3小时标准考卷（120 场正式排期）</h2>
          <p class="card-sub">独立于拓展库 · 支持拆封电子原卷、查看精解、录分与一键 AI 批改</p>
        </div>
        <div class="pill-tabs">
          <button class="pill-tab ${stdFilter === "all" ? "is-active" : ""}" data-ef="all">全部 (${all.length})</button>
          <button class="pill-tab ${stdFilter === "r1" ? "is-active" : ""}" data-ef="r1">一轮基础</button>
          <button class="pill-tab ${stdFilter === "r2" ? "is-active" : ""}" data-ef="r2">二轮 / 强化</button>
          <button class="pill-tab ${stdFilter === "r3a" ? "is-active" : ""}" data-ef="r3a">真题三轮</button>
          <button class="pill-tab ${stdFilter === "r3" ? "is-active" : ""}" data-ef="r3">冲刺模考</button>
        </div>
      </div>

      <div class="task-list">
        ${filtered.map(ex => {
          const rec = store.state.exams[ex.date]?.[ex.sub];
          const subCls = ex.sub === "math" || ex.sub === "signal" || ex.sub === "english" || ex.sub === "politics" ? ex.sub : "general";
          return `
            <div class="task-card sub-${subCls}">
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
                <div style="min-width:0">
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                    <span class="badge tabular">${ex.date}</span>
                    <span class="badge ${subCls}">${SUBJECT_META[subCls]?.short || ex.sub}</span>
                    <span class="badge">${esc(ex.phase)}</span>
                    ${rec?.score != null ? `<span class="badge ok tabular">已录 ${rec.score}/${ex.totalScore}</span>` : ""}
                  </div>
                  <div class="task-title">${esc(ex.title)}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button type="button" class="btn sm soft" data-open-paper="${esc(ex.origKey)}" data-ptitle="${esc(ex.title)}">📄 拆封原卷</button>
                  <button type="button" class="btn sm" data-open-ans="${esc(ex.origKey)}" data-ptitle="${esc(ex.title)}">💡 精解</button>
                  <button type="button" class="btn sm pri" data-score="${ex.date}|${ex.sub}|${ex.totalScore}" data-ptitle="${esc(ex.title)}">📝 录分 / AI批改</button>
                </div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;

  host.querySelectorAll("[data-ef]").forEach(b => b.addEventListener("click", () => { stdFilter = b.dataset.ef; rerender(); }));
  host.querySelectorAll("[data-open-paper]").forEach(b => b.addEventListener("click", () => openPaperModal(b.dataset.openPaper, b.dataset.ptitle, false)));
  host.querySelectorAll("[data-open-ans]").forEach(b => b.addEventListener("click", () => openPaperModal(b.dataset.openAns, b.dataset.ptitle, true)));
  host.querySelectorAll("[data-score]").forEach(b => b.addEventListener("click", () => {
    const [d, s, m] = b.dataset.score.split("|");
    openScoreAndAiModal(d, s, b.dataset.ptitle, Number(m), rerender);
  }));
}

export function renderExtExamsPage(host) {
  const extList = Array.isArray(window.__V157_EXT_EXAMS__) ? window.__V157_EXT_EXAMS__ : [];
  const filtered = extList.filter(x => {
    if (extFilter === "all") return true;
    if (extFilter === "math_real") return x.task.id === "math" && x.task.paper_type === "real_pdf";
    if (extFilter === "math_sim") return x.task.id === "math" && x.task.paper_type === "mock";
    if (extFilter === "sig_sim") return x.task.id === "signal";
    return true;
  });
  const rerender = () => renderExtExamsPage(host);

  host.innerHTML = `
    <div class="card tone-indigo">
      <div class="card-hd">
        <div>
          <h2 class="card-title">🗂️ 考卷拓展库（${extList.length} 套独立专页）</h2>
          <p class="card-sub">早年数二真题 + 20 套数二原创模拟 + 20 套西大 844 信号模拟卷，独立成页从头浏览</p>
        </div>
        <div class="pill-tabs">
          <button class="pill-tab ${extFilter === "all" ? "is-active" : ""}" data-xf="all">全部 (${extList.length})</button>
          <button class="pill-tab ${extFilter === "math_real" ? "is-active" : ""}" data-xf="math_real">数二早年真题</button>
          <button class="pill-tab ${extFilter === "math_sim" ? "is-active" : ""}" data-xf="math_sim">数二原创模拟</button>
          <button class="pill-tab ${extFilter === "sig_sim" ? "is-active" : ""}" data-xf="sig_sim">西大 844 模拟</button>
        </div>
      </div>

      <div class="task-list">
        ${filtered.map(item => {
          const t = item.task;
          const origKey = `${item.date}__${t.id}`;
          const rec = store.state.exams[item.date]?.[t.id];
          return `
            <div class="task-card sub-${esc(t.id)}">
              <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
                <div style="min-width:0">
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                    <span class="badge ${esc(t.id)}">${SUBJECT_META[t.id]?.short || t.id}</span>
                    <span class="badge">${esc(item.phase)}</span>
                    ${rec?.score != null ? `<span class="badge ok tabular">已录 ${rec.score}/${t.exam_total_score || 150}</span>` : ""}
                  </div>
                  <div class="task-title">${esc(t.title)}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button type="button" class="btn sm soft" data-open-paper="${esc(origKey)}" data-ptitle="${esc(t.title)}">📄 拆封原卷</button>
                  <button type="button" class="btn sm" data-open-ans="${esc(origKey)}" data-ptitle="${esc(t.title)}">💡 精解</button>
                  <button type="button" class="btn sm pri" data-score="${item.date}|${t.id}|${t.exam_total_score || 150}" data-ptitle="${esc(t.title)}">📝 录分 / AI批改</button>
                </div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;

  host.querySelectorAll("[data-xf]").forEach(b => b.addEventListener("click", () => { extFilter = b.dataset.xf; rerender(); }));
  host.querySelectorAll("[data-open-paper]").forEach(b => b.addEventListener("click", () => openPaperModal(b.dataset.openPaper, b.dataset.ptitle, false)));
  host.querySelectorAll("[data-open-ans]").forEach(b => b.addEventListener("click", () => openPaperModal(b.dataset.openAns, b.dataset.ptitle, true)));
  host.querySelectorAll("[data-score]").forEach(b => b.addEventListener("click", () => {
    const [d, s, m] = b.dataset.score.split("|");
    openScoreAndAiModal(d, s, b.dataset.ptitle, Number(m), rerender);
  }));
}
