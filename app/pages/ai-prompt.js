/* 28考研全周期打卡 · 28考研(西大085401) AI 出题/制卷积木式提示词生成器（无大文本框） */
import { SCHEDULE_MAP, store } from "../core/storage.js";
import { openModal, showToast } from "../core/modal.js";
import { esc } from "../core/utils.js";

const EXAM_PRESETS = {
  math: {
    name: "考研数学二（150分）",
    syllabusRule: "严格遵守考研数学二考纲，绝对禁止出现概率论与数理统计、无穷级数、三重积分、曲线曲面积分等数一/数三超纲内容。",
    chapters: [
      "高数 Ch.1 函数极限连续", "高数 Ch.2 导数与微分", "高数 Ch.3 中值定理与导数应用",
      "高数 Ch.4 不定积分", "高数 Ch.5 定积分与反常积分", "高数 Ch.6 定积分应用",
      "高数 Ch.7 微分方程", "高数 Ch.8 多元函数微分学", "高数 Ch.9 二重积分",
      "线代 Ch.1 行列式", "线代 Ch.2 矩阵", "线代 Ch.3 向量",
      "线代 Ch.4 线性方程组", "线代 Ch.5 特征值与特征向量", "线代 Ch.6 二次型"
    ],
    qTypes: [
      { id: "choice", label: "选择题(5分)", defDrill: 5, defPaper: 10 },
      { id: "blank", label: "填空题(5分)", defDrill: 3, defPaper: 6 },
      { id: "calc", label: "计算/解答题", defDrill: 3, defPaper: 5 },
      { id: "proof", label: "证明题", defDrill: 1, defPaper: 1 }
    ]
  },
  signal: {
    name: "西大 844 信号与系统（150分）",
    syllabusRule: "严格对齐西南大学 844 信号与系统（吴大正第5版）考纲与三段式满分规范，不超纲。",
    chapters: [
      "Ch.1 信号与系统基本概念", "Ch.2 连续系统时域分析", "Ch.3 傅里叶变换与频域分析",
      "Ch.4 拉普拉斯变换与s域分析", "Ch.5 离散时间系统时域分析", "Ch.6 z变换与z域分析",
      "Ch.7 状态变量分析法"
    ],
    qTypes: [
      { id: "choice", label: "单选题(5分)", defDrill: 3, defPaper: 5 },
      { id: "blank", label: "填空题(5分)", defDrill: 3, defPaper: 5 },
      { id: "calc", label: "计算/系统分析大题", defDrill: 3, defPaper: 6 }
    ]
  },
  english: {
    name: "考研英语二（100分）",
    syllabusRule: "严格对齐考研英语二（专硕）大纲题型与难度。",
    chapters: ["6026核心词汇语境", "长难句拆解", "阅读理解真题逻辑", "完形与新题型", "英译汉", "大小作文"],
    qTypes: [
      { id: "cloze", label: "完形填空(10分)", defDrill: 0, defPaper: 1 },
      { id: "read", label: "阅读理解(每篇10分)", defDrill: 2, defPaper: 4 },
      { id: "newtype", label: "新题型(10分)", defDrill: 0, defPaper: 1 },
      { id: "trans", label: "英译汉(15分)", defDrill: 1, defPaper: 1 },
      { id: "write", label: "大小作文(25分)", defDrill: 0, defPaper: 1 }
    ]
  },
  politics: {
    name: "考研政治（100分）",
    syllabusRule: "严格对齐考研政治大纲口径与最新时政。",
    chapters: ["马原", "毛中特与习思想", "中国近现代史纲要", "思修与法治", "形势与政策"],
    qTypes: [
      { id: "single", label: "单选题(1分)", defDrill: 10, defPaper: 16 },
      { id: "multi", label: "多选题(2分)", defDrill: 5, defPaper: 17 },
      { id: "essay", label: "材料分析题(10分)", defDrill: 1, defPaper: 5 }
    ]
  }
};

function detectCurrentContext() {
  const day = SCHEDULE_MAP[store.state.selectedDate];
  const tasks = day?.tasks || [];
  const primary = tasks.find(t => t.id === "math" || t.id === "signal") || tasks[0];
  const sub = (primary && EXAM_PRESETS[primary.id]) ? primary.id : "math";
  const title = primary?.title || "";
  const preset = EXAM_PRESETS[sub];
  let matchedCh = preset.chapters[0];
  const chMatch = title.match(/Ch\.?\s*(\d+)/i);
  if (chMatch) {
    const found = preset.chapters.find(c => c.includes("Ch." + chMatch[1]));
    if (found) matchedCh = found;
  }
  return { sub, phase: day?.phase || "一轮基础", chapter: matchedCh, taskTitle: title };
}

export function openAiPromptBuilder() {
  const ctx = detectCurrentContext();
  let sub = ctx.sub;
  let mode = "drill"; // drill | paper
  let diff = "中档强化";
  let showAllChapters = false;
  let selectedChapters = new Set([ctx.chapter]);
  let counts = {};
  let opts = { ans: true, noOver: true, score: true };

  const resetCounts = () => {
    counts = {};
    for (const qt of EXAM_PRESETS[sub].qTypes) {
      counts[qt.id] = mode === "paper" ? qt.defPaper : qt.defDrill;
    }
  };
  resetCounts();

  const buildPromptText = () => {
    const p = EXAM_PRESETS[sub];
    const chList = selectedChapters.size ? Array.from(selectedChapters).join("、") : p.chapters[0];
    if (mode === "material") {
      const matReq = sub === "english"
        ? "请全面输出：1) 小作文（书信/通知/倡议等）与大作文（图表/图画）完整高分万能模板；2) 分主题高频替换句型与亮点词汇；3) 经典范文与审题立意避坑。"
        : sub === "politics"
        ? "请全面输出：1) 核心考点脉络梳理；2) 易混概念对比表；3) 选择题高频干扰项陷阱；4) 材料分析题万能答题框架与背记口诀。"
        : "请全面输出：1) 核心定义、定理与完整公式体系；2) 高频母题标准解题通法与步骤；3) 典型例题精讲；4) 计算易错点与考场避坑清单。";
      return [
        `请为我整理一份全面系统的【${p.name} · 学习资料/模板大全】。`,
        `1. 覆盖范围：${chList}（当前阶段：${ctx.phase}）。`,
        `2. 内容要求：${matReq}`,
        opts.noOver ? `3. 考纲红线：${p.syllabusRule}` : "",
        `4. 排版要求：结构清晰、分点分级排版，方便我直接导出为 PDF 长期背记与查阅。`
      ].filter(Boolean).join("\n");
    }
    const typeParts = p.qTypes.filter(q => (counts[q.id] || 0) > 0).map(q => `${q.label}×${counts[q.id]}`);
    return [
      `请为我命制一份【${p.name} · ${mode === "paper" ? "阶段全真模拟卷" : "专题强化刷题"}】。`,
      `1. 考查范围（仅限已选章节）：${chList}（当前阶段：${ctx.phase}）。`,
      `2. 题型与题量：${typeParts.length ? typeParts.join("，") : "按标准配比"}。`,
      `3. 难度定位：${diff}。`,
      opts.noOver ? `4. 考纲红线：${p.syllabusRule}` : "",
      opts.score ? `5. 排版要求：先集中给出完整试题卷（标清题号与分值），不要把答案混在题目后面。` : "",
      opts.ans ? `6. 解析要求：最后单独附上详细三段式标准解析（考点定位 → 规范推导 → 易错避坑）与答案速查表，方便我导出 PDF 刷题。` : ""
    ].filter(Boolean).join("\n");
  };

  openModal({
    title: "✨ AI 出题 / 制卷提示词生成器",
    wide: true,
    bodyHtml: `<div id="aiPromptHost" style="display:flex;flex-direction:column;gap:14px"></div>`,
    footerHtml: `<button type="button" class="btn pri" id="btnCopyAiPrompt">📋 一键生成并复制提示词</button>`,
    onMount(wrap, close) {
      const host = wrap.querySelector("#aiPromptHost");
      const render = () => {
        const p = EXAM_PRESETS[sub];
        const previewChapters = Array.from(selectedChapters).filter(ch => p.chapters.includes(ch));
        const visibleChapters = showAllChapters ? p.chapters : (previewChapters.length ? previewChapters : [p.chapters[0]]);
        host.innerHTML = `
          <div style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);font-size:12.5px">
            当前目标（<strong>${esc(ctx.phase)}</strong>）：<strong>${esc(p.name)} · ${esc(visibleChapters[0] || p.chapters[0])}</strong>
          </div>

          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:6px">1. 报考科目与类型</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between">
              <div class="pill-tabs">
                ${Object.entries(EXAM_PRESETS).map(([k, v]) => `<button type="button" class="pill-tab ${sub === k ? "is-active" : ""}" data-psub="${k}">${v.name.split("（")[0]}</button>`).join("")}
              </div>
              <div class="pill-tabs">
                <button type="button" class="pill-tab ${mode === "drill" ? "is-active" : ""}" data-pmode="drill">专题刷题</button>
                <button type="button" class="pill-tab ${mode === "paper" ? "is-active" : ""}" data-pmode="paper">标准模拟卷</button>
                <button type="button" class="pill-tab ${mode === "material" ? "is-active" : ""}" data-pmode="material">学习资料/模板</button>
              </div>
            </div>
          </div>

          <div>
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
              <span style="font-size:12px;font-weight:700">2. 考查章节（默认只显当前进度）</span>
              <button type="button" class="btn sm soft" id="btnToggleAllCh">${showAllChapters ? "收起章节 ▴" : "选择更多章节 ▾"}</button>
            </div>
            <div class="pill-tabs">
              ${visibleChapters.map(ch => `
                <button type="button" class="pill-tab ${selectedChapters.has(ch) ? "is-active" : ""}" data-pch="${esc(ch)}">${esc(ch)}</button>
              `).join("")}
              ${showAllChapters ? `<button type="button" class="pill-tab" id="btnSelectAllCh">全选本学科</button>` : ""}
            </div>
          </div>

          ${mode === "material" ? `
          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:6px">3. 资料内容定位（自动生成全面考点、模板、套路与避坑清单）</div>
            <div class="card-sub" style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle)">
              ${sub === "english" ? "将生成：小作文（书信/通知）+ 大作文（图表/图画）完整万能模板、高分替换句型、高级词汇与范文赏析。" : sub === "politics" ? "将生成：核心考点梳理、易混概念对比表、选择题高频干扰项避坑与材料分析题万能答题框架。" : "将生成：核心概念与公式体系全梳理、高频母题解题通法套路、典型例题精讲与常见计算易错点清单。"}
            </div>
          </div>
          ` : `
          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:6px">3. 题型分类与题量（点 +/- 调整，减到 0 即不出该题型）</div>
            <div class="grid-2">
              ${p.qTypes.map(q => `
                <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid var(--border);border-radius:10px">
                  <span style="font-size:12.5px;font-weight:700">${esc(q.label)}</span>
                  <div style="display:flex;align-items:center;gap:8px">
                    <button type="button" class="icon-btn sm" data-qdec="${q.id}">-</button>
                    <strong class="tabular" style="min-width:22px;text-align:center">${counts[q.id] || 0}</strong>
                    <button type="button" class="icon-btn sm" data-qinc="${q.id}">+</button>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
          `}

          <div>
            <div style="font-size:12px;font-weight:700;margin-bottom:6px">4. 难度与附加要求</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between">
              <div class="pill-tabs">
                ${["基础巩固", "中档强化", "压轴拔高"].map(d => `<button type="button" class="pill-tab ${diff === d ? "is-active" : ""}" data-pdiff="${d}">${d}</button>`).join("")}
              </div>
              <div class="pill-tabs">
                <button type="button" class="pill-tab ${opts.ans ? "is-active" : ""}" data-popt="ans">✓ 附三段式解析</button>
                <button type="button" class="pill-tab ${opts.noOver ? "is-active" : ""}" data-popt="noOver">✓ 严格不超纲</button>
                <button type="button" class="pill-tab ${opts.score ? "is-active" : ""}" data-popt="score">✓ 题解分离排版</button>
              </div>
            </div>
          </div>
        `;

        host.querySelectorAll("[data-psub]").forEach(b => b.addEventListener("click", () => {
          sub = b.dataset.psub;
          selectedChapters = new Set([EXAM_PRESETS[sub].chapters[0]]);
          resetCounts();
          render();
        }));
        host.querySelectorAll("[data-pmode]").forEach(b => b.addEventListener("click", () => {
          mode = b.dataset.pmode;
          resetCounts();
          render();
        }));
        host.querySelector("#btnToggleAllCh").addEventListener("click", () => { showAllChapters = !showAllChapters; render(); });
        host.querySelector("#btnSelectAllCh")?.addEventListener("click", () => {
          selectedChapters = new Set(EXAM_PRESETS[sub].chapters);
          render();
        });
        host.querySelectorAll("[data-pch]").forEach(b => b.addEventListener("click", () => {
          const ch = b.dataset.pch;
          if (selectedChapters.has(ch) && selectedChapters.size > 1) selectedChapters.delete(ch);
          else selectedChapters.add(ch);
          render();
        }));
        host.querySelectorAll("[data-qdec]").forEach(b => b.addEventListener("click", () => {
          counts[b.dataset.qdec] = Math.max(0, (counts[b.dataset.qdec] || 0) - 1);
          render();
        }));
        host.querySelectorAll("[data-qinc]").forEach(b => b.addEventListener("click", () => {
          counts[b.dataset.qinc] = Math.min(30, (counts[b.dataset.qinc] || 0) + 1);
          render();
        }));
        host.querySelectorAll("[data-pdiff]").forEach(b => b.addEventListener("click", () => { diff = b.dataset.pdiff; render(); }));
        host.querySelectorAll("[data-popt]").forEach(b => b.addEventListener("click", () => {
          opts[b.dataset.popt] = !opts[b.dataset.popt];
          render();
        }));
      };
      render();

      wrap.querySelector("#btnCopyAiPrompt").addEventListener("click", async () => {
        const text = buildPromptText();
        try {
          await navigator.clipboard.writeText(text);
          showToast("已复制 AI 出题提示词！直接粘贴给 AI 即可");
          close();
        } catch (_) {
          showToast("复制失败，请检查浏览器剪贴板权限");
        }
      });
    }
  });
}
