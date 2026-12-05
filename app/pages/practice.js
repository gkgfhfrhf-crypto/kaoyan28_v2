/* 28考研全周期打卡 (v1.0.0) · 我的自由练习库（内置压缩包资源 + 本机 IndexedDB 批量导入，支持原页批注阅读） */
import { idbDelete, idbGetAll, idbPut, lsGet, lsSet } from "../core/storage.js";
import { loadBuiltinPracticeIndex } from "../core/data-loader.js";
import { openModal, openPdfReader, showToast } from "../core/modal.js";
import { getItemLatestScore, openAutoGradeModal } from "../core/auto-grade.js";
import { openAiPromptBuilder } from "./ai-prompt.js";
import { esc, fmtBytes, SUBJECT_META, uid } from "../core/utils.js";

export const PRACTICE_CATS = [
  { id: "drill", label: "专题刷题" },
  { id: "paper", label: "练习试卷" },
  { id: "note", label: "学习讲义 PDF" }
];

const DONE_KEY = "kaoyan28_practice_done_v2";
let uiState = { sub: "all", cat: "all", status: "all", q: "" };

export async function listAllPracticeItems() {
  const [builtin, local] = await Promise.all([loadBuiltinPracticeIndex(), idbGetAll("practice_files")]);
  const doneMap = lsGet(DONE_KEY, {});
  const merged = [
    ...builtin.map(x => Object.assign({ source: "builtin" }, x, { done: Boolean(doneMap[x.id]) })),
    ...local.map(x => Object.assign({ source: "local" }, x, { done: Boolean(doneMap[x.id]) }))
  ];
  merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  return merged;
}

export function togglePracticeDone(id, done) {
  const map = lsGet(DONE_KEY, {});
  map[id] = Boolean(done);
  lsSet(DONE_KEY, map);
}

export async function openPracticeItem(item) {
  if (!item) return;
  const isPdf = (item.mime || "").includes("pdf") || /\.pdf$/i.test(item.name || item.url || "");
  if (isPdf) {
    await openPdfReader({
      src: item.url || "",
      blob: item.blob || null,
      title: item.title || item.name || "PDF 文档",
      pdfKey: "practice::" + item.id
    });
  } else {
    const src = item.url || (item.blob ? URL.createObjectURL(item.blob) : "");
    openModal({
      title: item.title || item.name || "图片预览",
      wide: true,
      bodyHtml: `<div style="text-align:center"><img src="${esc(src)}" style="max-width:100%;border-radius:10px" alt="题目图片" /></div>`
    });
  }
}

export function autoClassifyFile(filename, fallbackSub, fallbackCat) {
  const n = String(filename || "").toLowerCase();
  let subject = fallbackSub || "math";
  if (/英语|作文|阅读|完形|长难句|单词|词汇|english/.test(n)) subject = "english";
  else if (/844|信号|傅里叶|拉氏|z变换|卷积|signal/.test(n)) subject = "signal";
  else if (/政治|马原|毛中特|史纲|思修|肖四|肖八|politics/.test(n)) subject = "politics";
  else if (/数学|高数|线代|积分|微分|矩阵|math/.test(n)) subject = "math";

  let category = fallbackCat || "drill";
  if (/模板|讲义|笔记|公式|总结|大纲|手册|note/.test(n)) category = "note";
  else if (/卷|真题|模拟|测试|paper|exam/.test(n)) category = "paper";
  else if (/题|练习|刷题|660|严选|drill/.test(n)) category = "drill";
  return { subject, category };
}

export async function batchImportPracticeFiles(files, subject, category) {
  const arr = Array.from(files || []);
  let ok = 0;
  for (const f of arr) {
    if (!f) continue;
    const cls = autoClassifyFile(f.name, subject, category);
    const rec = {
      id: uid("pf"),
      title: f.name.replace(/\.[^.]+$/, ""),
      name: f.name,
      subject: cls.subject,
      category: cls.category,
      mime: f.type || (/\.pdf$/i.test(f.name) ? "application/pdf" : "image/png"),
      size: f.size || 0,
      blob: f,
      createdAt: Date.now()
    };
    await idbPut("practice_files", rec);
    ok++;
  }
  return ok;
}

export async function renderPracticePage(host, onBadgeRefresh) {
  const items = await listAllPracticeItems();
  const filtered = items.filter(it => {
    if (uiState.sub !== "all" && it.subject !== uiState.sub) return false;
    if (uiState.cat !== "all" && it.category !== uiState.cat) return false;
    if (uiState.status === "todo" && it.done) return false;
    if (uiState.status === "done" && !it.done) return false;
    if (uiState.q && !`${it.title} ${it.name}`.toLowerCase().includes(uiState.q.toLowerCase())) return false;
    return true;
  });

  host.innerHTML = `
    <div class="card tone-mint">
      <div class="card-hd">
        <div>
          <h2 class="card-title">📂 我的自由练习库</h2>
          <p class="card-sub">独立于 180 套正式考卷 · 支持批量拖拽/多选 PDF 或图片，支持首页「临时换任务」按分类挑选，点开直接站内批注阅读</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <button id="btnOpenAiPrompt" type="button" class="btn sm soft">✨ AI 出题/模板提示词</button>
          <button id="btnPracticeAutoGrade" type="button" class="btn sm">🎯 万能自动打分</button>
          <span class="badge ok">共 ${items.length} 份</span>
        </div>
      </div>

      <div id="practiceDropZone" style="border:2px dashed var(--border-strong);border-radius:14px;padding:14px;background:var(--bg-subtle);display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:14px">
        <select id="impSub" class="select">
          <option value="math">考研数学二</option>
          <option value="signal">西大 844 信号</option>
          <option value="english">考研英语二</option>
          <option value="politics">考研政治</option>
          <option value="general">综合通用</option>
        </select>
        <select id="impCat" class="select">
          ${PRACTICE_CATS.map(c => `<option value="${c.id}">${c.label}</option>`).join("")}
        </select>
        <label class="btn pri">
          ⬆️ 批量选择 PDF / 图片
          <input id="impFileInput" type="file" multiple accept=".pdf,image/*" class="hidden" />
        </label>
        <span class="card-sub">也可直接把多个文件拖进此虚线框，或日后发压缩包让我内置进 <code>practice-vault/</code></span>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
        <div class="pill-tabs">
          <button class="pill-tab ${uiState.sub === "all" ? "is-active" : ""}" data-fsub="all">全部科目</button>
          ${Object.values(SUBJECT_META).map(s => `<button class="pill-tab ${uiState.sub === s.id ? "is-active" : ""}" data-fsub="${s.id}">${s.short}</button>`).join("")}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
          <div class="pill-tabs">
            <button class="pill-tab ${uiState.cat === "all" ? "is-active" : ""}" data-fcat="all">全部分类</button>
            ${PRACTICE_CATS.map(c => `<button class="pill-tab ${uiState.cat === c.id ? "is-active" : ""}" data-fcat="${c.id}">${c.label}</button>`).join("")}
          </div>
          <select id="selPracStatus" class="select" style="padding:5px 9px;font-size:12px">
            <option value="all" ${uiState.status === "all" ? "selected" : ""}>全部状态</option>
            <option value="todo" ${uiState.status === "todo" ? "selected" : ""}>未做</option>
            <option value="done" ${uiState.status === "done" ? "selected" : ""}>已做</option>
          </select>
          <input id="inpPracSearch" class="input" style="flex:1;min-width:160px;padding:5px 10px" placeholder="搜索文件名…" value="${esc(uiState.q)}" />
        </div>
      </div>

      <div class="task-list">
        ${filtered.length ? filtered.map(it => {
          const sm = SUBJECT_META[it.subject] || SUBJECT_META.general;
          const cm = PRACTICE_CATS.find(c => c.id === it.category) || PRACTICE_CATS[0];
          const scored = getItemLatestScore(it.id);
          return `
            <div class="task-card sub-${esc(it.subject)} ${it.done ? "is-done" : ""}">
              <div class="task-top" style="align-items:center">
                <input type="checkbox" class="task-check" data-pdone="${esc(it.id)}" ${it.done ? "checked" : ""} />
                <div style="flex:1;min-width:0">
                  <div class="task-title">${esc(it.title)}</div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;align-items:center">
                    <span class="badge ${esc(it.subject)}">${sm.short}</span>
                    <span class="badge">${cm.label}</span>
                    ${scored?.score != null ? `<span class="badge ok tabular">得分 ${scored.score}/${scored.maxScore}</span>` : ""}
                    <span class="card-sub">${it.source === "builtin" ? "内置库" : fmtBytes(it.size)}</span>
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;flex-wrap:wrap">
                  <button type="button" class="btn sm pri" data-popen="${esc(it.id)}">📖 阅读/批注</button>
                  <button type="button" class="btn sm soft" data-pgrade="${esc(it.id)}">✨ 打分</button>
                  ${it.source === "local" ? `<button type="button" class="btn sm" data-pedit="${esc(it.id)}">✏️ 修改</button><button type="button" class="btn sm danger" data-pdel="${esc(it.id)}">删除</button>` : ""}
                </div>
              </div>
            </div>
          `;
        }).join("") : `<div style="text-align:center;padding:34px 12px;color:var(--text-muted)">暂无符合条件的题目或 PDF，点上方「批量选择」即可一次导入多份。</div>`}
      </div>
    </div>

    <!-- 底部双栏伴学区：四科统计看板 + 智能命名归类指南 -->
    <div class="grid-2">
      <div class="card tone-sky">
        <div class="card-hd" style="margin-bottom:10px">
          <div>
            <h3 class="card-title">🗂️ 四科自由练习统计</h3>
            <p class="card-sub">点击任一科目卡片快速筛选对应题集与讲义</p>
          </div>
        </div>
        <div class="grid-2">
          ${["math", "signal", "english", "politics"].map(sid => {
            const sm = SUBJECT_META[sid];
            const subItems = items.filter(x => x.subject === sid);
            const subDone = subItems.filter(x => x.done).length;
            return `
              <button type="button" class="prac-stat-tile sub-${sid}" data-fsub="${sid}">
                <div style="display:flex;justify-content:space-between;align-items:center;width:100%">
                  <strong style="font-size:13.5px">${sm.name}</strong>
                  <span class="badge ${sid} tabular">${subItems.length} 份</span>
                </div>
                <div class="card-sub" style="margin-top:4px">已完成 ${subDone} / ${subItems.length} 份</div>
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <div class="card tone-peach">
        <div class="card-hd" style="margin-bottom:10px">
          <div>
            <h3 class="card-title">💡 批量导入自动归类说明</h3>
            <p class="card-sub">文件名含以下关键词时，拖入即可自动识别科目与分类</p>
          </div>
        </div>
        <div class="rule-chip-list">
          <div><span class="badge math">数学二</span> 文件名含：数二 / 高数 / 线代 / 积分 / 微分方程 / 严选题</div>
          <div><span class="badge signal">西大844</span> 文件名含：844 / 信号 / 傅里叶 / 拉氏 / Z变换 / 卷积</div>
          <div><span class="badge english">英语二</span> 文件名含：英语 / 阅读 / 作文 / 完型 / 翻译 / 四级</div>
          <div><span class="badge politics">政治</span> 文件名含：政治 / 肖八 / 肖四 / 马原 / 毛中特 / 史纲</div>
        </div>
        <div class="row" style="margin-top:12px">
          <button type="button" class="btn sm soft" id="btnGuideAiPrompt">✨ 打开 AI 出题提示词生成器</button>
          <button type="button" class="btn sm soft" id="btnGuideAutoGrade">🎯 打开万能自动打分</button>
        </div>
      </div>
    </div>
  `;

  const rerender = () => { if (onBadgeRefresh) onBadgeRefresh(); renderPracticePage(host, onBadgeRefresh); };
  host.querySelector("#btnOpenAiPrompt").addEventListener("click", openAiPromptBuilder);
  host.querySelector("#btnPracticeAutoGrade").addEventListener("click", () => openAutoGradeModal({ onScored: rerender }));
  host.querySelector("#btnGuideAiPrompt")?.addEventListener("click", openAiPromptBuilder);
  host.querySelector("#btnGuideAutoGrade")?.addEventListener("click", () => openAutoGradeModal({ onScored: rerender }));
  const handleFiles = async fileList => {
    const sub = host.querySelector("#impSub").value;
    const cat = host.querySelector("#impCat").value;
    const n = await batchImportPracticeFiles(fileList, sub, cat);
    if (n) { showToast(`已批量导入 ${n} 份文件`); rerender(); }
  };
  host.querySelector("#impFileInput").addEventListener("change", e => handleFiles(e.target.files));
  const dz = host.querySelector("#practiceDropZone");
  dz.addEventListener("dragover", e => { e.preventDefault(); dz.style.borderColor = "var(--brand)"; });
  dz.addEventListener("dragleave", () => { dz.style.borderColor = "var(--border-strong)"; });
  dz.addEventListener("drop", e => { e.preventDefault(); dz.style.borderColor = "var(--border-strong)"; handleFiles(e.dataTransfer.files); });

  host.querySelectorAll("[data-fsub]").forEach(b => b.addEventListener("click", () => { uiState.sub = b.dataset.fsub; rerender(); }));
  host.querySelectorAll("[data-fcat]").forEach(b => b.addEventListener("click", () => { uiState.cat = b.dataset.fcat; rerender(); }));
  host.querySelector("#selPracStatus").addEventListener("change", e => { uiState.status = e.target.value; rerender(); });
  host.querySelector("#inpPracSearch").addEventListener("input", e => {
    const pos = e.target.selectionStart || e.target.value.length;
    uiState.q = e.target.value;
    renderPracticePage(host, onBadgeRefresh).then(() => {
      const el = host.querySelector("#inpPracSearch");
      if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} }
    });
  });

  host.querySelectorAll("[data-pdone]").forEach(ck => ck.addEventListener("change", () => {
    togglePracticeDone(ck.dataset.pdone, ck.checked);
    rerender();
  }));
  host.querySelectorAll("[data-popen]").forEach(btn => btn.addEventListener("click", () => {
    const item = items.find(x => x.id === btn.dataset.popen);
    openPracticeItem(item);
  }));
  host.querySelectorAll("[data-pgrade]").forEach(btn => btn.addEventListener("click", () => {
    const it = items.find(x => x.id === btn.dataset.pgrade);
    if (!it) return;
    const defMax = (it.subject === "math" || it.subject === "signal") && it.category === "paper" ? 150 : 100;
    openAutoGradeModal({ title: it.title, subject: it.subject, maxScore: defMax, refId: it.id, onScored: rerender });
  }));
  host.querySelectorAll("[data-pedit]").forEach(btn => btn.addEventListener("click", () => {
    const it = items.find(x => x.id === btn.dataset.pedit);
    if (!it) return;
    openModal({
      title: "✏️ 修改练习资料信息",
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:10px">
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">名称</span>
            <input id="editPracTitle" class="input" value="${esc(it.title)}" />
          </label>
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">科目</span>
            <select id="editPracSub" class="select">
              ${Object.values(SUBJECT_META).map(s => `<option value="${s.id}" ${it.subject === s.id ? "selected" : ""}>${s.name}</option>`).join("")}
            </select>
          </label>
          <label style="display:flex;flex-direction:column;gap:4px">
            <span style="font-size:12px;font-weight:700">分类</span>
            <select id="editPracCat" class="select">
              ${PRACTICE_CATS.map(c => `<option value="${c.id}" ${it.category === c.id ? "selected" : ""}>${c.label}</option>`).join("")}
            </select>
          </label>
        </div>
      `,
      footerHtml: `<button type="button" class="btn pri" id="btnSavePracEdit">保存修改</button>`,
      onMount(wrap, close) {
        wrap.querySelector("#btnSavePracEdit").addEventListener("click", async () => {
          const updated = Object.assign({}, it, {
            title: wrap.querySelector("#editPracTitle").value.trim() || it.title,
            subject: wrap.querySelector("#editPracSub").value,
            category: wrap.querySelector("#editPracCat").value
          });
          delete updated.source;
          delete updated.done;
          await idbPut("practice_files", updated);
          showToast("已更新资料信息");
          close();
          rerender();
        });
      }
    });
  }));
  host.querySelectorAll("[data-pdel]").forEach(btn => btn.addEventListener("click", async () => {
    await idbDelete("practice_files", btn.dataset.pdel);
    showToast("已删除该文件");
    rerender();
  }));
}
