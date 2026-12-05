/* 28考研全周期打卡 (v1.0.0) · 万能自动打分引擎（支持任意内容：拍照 / 文字作答 / PDF手写合图 + 历史记录） */
import { lsGet, lsSet } from "./storage.js";
import { openModal, showToast } from "./modal.js";
import { esc, SUBJECT_META, uid } from "./utils.js";

const AI_CFG_KEY = "kaoyan28_ai_cfg_v37";
const HISTORY_KEY = "kaoyan28_autograde_history_v2";

export function getAutoGradeHistory() {
  return lsGet(HISTORY_KEY, []);
}

export function getItemLatestScore(refId) {
  if (!refId) return null;
  const list = getAutoGradeHistory();
  return list.find(x => x.refId === refId) || null;
}

function saveGradeRecord(rec) {
  const list = getAutoGradeHistory();
  list.unshift(rec);
  lsSet(HISTORY_KEY, list.slice(0, 100));
}

export function openAutoGradeModal({
  title = "任意内容自动打分",
  subject = "general",
  maxScore = 100,
  refId = "",
  presetImages = [], // [{ name, dataUrl }]
  presetText = "",
  onScored = null
} = {}) {
  const aiCfg = lsGet(AI_CFG_KEY, { apiUrl: "", apiKey: "", model: "gpt-4o-mini" });
  const history = getAutoGradeHistory();
  let images = Array.isArray(presetImages) ? presetImages.slice() : [];
  let curSub = SUBJECT_META[subject] ? subject : "general";
  let curMax = Number(maxScore) || 100;

  openModal({
    title: `✨ 万能自动打分 · ${title}`,
    wide: true,
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:var(--bg-subtle)">
          <div class="pill-tabs" id="agSubTabs">
            ${Object.values(SUBJECT_META).map(s => `<button type="button" class="pill-tab ${curSub === s.id ? "is-active" : ""}" data-agsub="${s.id}">${s.short}</button>`).join("")}
          </div>
          <div style="display:flex;align-items:center;gap:6px">
            <span style="font-size:12px;font-weight:700">满分</span>
            <input id="inpAgMax" type="number" min="1" max="500" class="input tabular" style="width:76px;padding:4px 8px" value="${curMax}" />
            <div class="pill-tabs">
              ${[150, 100, 25, 15, 10].map(v => `<button type="button" class="btn sm" data-agmax="${v}">${v}</button>`).join("")}
            </div>
          </div>
        </div>

        <div class="grid-2">
          <div style="display:flex;flex-direction:column;gap:6px">
            <div style="display:flex;align-items:center;justify-content:space-between">
              <strong style="font-size:12.5px">📷 作答图片 / PDF 手写页（可多张）</strong>
              <label class="btn sm soft" style="cursor:pointer">
                + 添加图片
                <input id="inpAgPhotos" type="file" multiple accept="image/*" class="hidden" />
              </label>
            </div>
            <div id="agImgList" style="display:flex;flex-wrap:wrap;gap:6px;min-height:46px;padding:8px;border:1px dashed var(--border-strong);border-radius:10px;background:var(--bg-subtle)"></div>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px">
            <strong style="font-size:12.5px">✍️ 文字作答 / 英语作文 / 选填答案（可选）</strong>
            <textarea id="inpAgText" class="textarea" rows="4" placeholder="直接粘贴英语作文、翻译、政治分析题或选填答案；只传图片时这里可留空…">${esc(presetText)}</textarea>
          </div>
        </div>

        <label style="display:flex;flex-direction:column;gap:4px">
          <span style="font-size:12px;font-weight:700">补充题目要求或参考答案（可选，留空时 AI 自动识题并按考研标准判分）</span>
          <input id="inpAgRef" type="text" class="input" placeholder="例如：2024英语二大作文图表题 / 高数中值定理证明题…" value="${esc(title !== "任意内容自动打分" ? title : "")}" />
        </label>

        <details ${!aiCfg.apiUrl || !aiCfg.apiKey ? "open" : ""}>
          <summary class="card-sub" style="cursor:pointer;font-weight:600">⚙️ AI 接口配置（一次填写永久保存，与考卷 AI 批改互通）</summary>
          <div class="grid-3" style="margin-top:8px">
            <input id="inpAgUrl" class="input" placeholder="API Base URL (如 https://api.openai.com/v1)" value="${esc(aiCfg.apiUrl || "")}" />
            <input id="inpAgKey" type="password" class="input" placeholder="API Key (sk-...)" value="${esc(aiCfg.apiKey || "")}" />
            <input id="inpAgModel" class="input" placeholder="模型名 (如 gpt-4o / gemini-2.5-pro)" value="${esc(aiCfg.model || "gpt-4o-mini")}" />
          </div>
        </details>

        <div id="agResultCard" class="hidden card" style="padding:14px;background:var(--bg-subtle)">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
            <strong style="font-size:14px">📊 自动打分结果</strong>
            <span id="agScoreBadge" class="badge ok tabular" style="font-size:15px;padding:4px 12px">-- / ${curMax}</span>
          </div>
          <pre id="agReportPre" style="white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.65;margin:0"></pre>
        </div>

        ${history.length ? `
          <details>
            <summary class="card-sub" style="cursor:pointer;font-weight:600">🕘 历史自动打分记录（最近 ${Math.min(history.length, 10)} 条）</summary>
            <div class="task-list" style="margin-top:8px;max-height:180px;overflow-y:auto">
              ${history.slice(0, 10).map(h => `
                <div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:8px;background:var(--bg-subtle);font-size:12px">
                  <span><strong>${esc(h.title)}</strong> · ${esc(SUBJECT_META[h.subject]?.short || "通用")}</span>
                  <span class="badge ok tabular">${h.score != null ? `${h.score}/${h.maxScore}` : "已点评"}</span>
                </div>
              `).join("")}
            </div>
          </details>
        ` : ""}
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn" data-close-modal>关闭</button>
      <button type="button" class="btn pri" id="btnStartAutoGrade">✨ 开始自动打分</button>
    `,
    onMount(wrap) {
      const imgList = wrap.querySelector("#agImgList");
      const renderImgs = () => {
        imgList.innerHTML = images.length ? images.map((im, idx) => `
          <div style="position:relative;width:64px;height:64px;border-radius:8px;overflow:hidden;border:1px solid var(--border)">
            <img src="${im.dataUrl}" style="width:100%;height:100%;object-fit:cover" alt="${esc(im.name)}" />
            <button type="button" data-rmimg="${idx}" style="position:absolute;top:2px;right:2px;border:0;border-radius:50%;width:18px;height:18px;background:rgba(15,23,42,.65);color:#fff;font-size:10px;line-height:18px;padding:0">✕</button>
          </div>
        `).join("") : `<span class="card-sub" style="margin:auto">暂未添加图片（支持拍照上传，或在 PDF 阅读器里直接点「本页自动打分」自动带入）</span>`;
        imgList.querySelectorAll("[data-rmimg]").forEach(b => b.addEventListener("click", () => {
          images.splice(Number(b.dataset.rmimg), 1);
          renderImgs();
        }));
      };
      renderImgs();

      wrap.querySelectorAll("[data-agsub]").forEach(b => b.addEventListener("click", () => {
        curSub = b.dataset.agsub;
        wrap.querySelectorAll("[data-agsub]").forEach(x => x.classList.toggle("is-active", x.dataset.agsub === curSub));
      }));
      wrap.querySelectorAll("[data-agmax]").forEach(b => b.addEventListener("click", () => {
        curMax = Number(b.dataset.agmax);
        wrap.querySelector("#inpAgMax").value = curMax;
      }));
      wrap.querySelector("#inpAgPhotos").addEventListener("change", async e => {
        for (const f of Array.from(e.target.files || []).slice(0, 6)) {
          const dataUrl = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); });
          images.push({ name: f.name, dataUrl });
        }
        renderImgs();
      });

      wrap.querySelector("#btnStartAutoGrade").addEventListener("click", async () => {
        const apiUrl = wrap.querySelector("#inpAgUrl").value.trim();
        const apiKey = wrap.querySelector("#inpAgKey").value.trim();
        const model = wrap.querySelector("#inpAgModel").value.trim() || "gpt-4o-mini";
        lsSet(AI_CFG_KEY, { apiUrl, apiKey, model });

        const maxVal = Number(wrap.querySelector("#inpAgMax").value) || 100;
        const userText = wrap.querySelector("#inpAgText").value.trim();
        const refText = wrap.querySelector("#inpAgRef").value.trim();

        if (!images.length && !userText) return showToast("请先添加作答图片或输入文字作答");
        if (!apiUrl || !apiKey) return showToast("请填写 AI 接口地址与 API Key");

        const resCard = wrap.querySelector("#agResultCard");
        const pre = wrap.querySelector("#agReportPre");
        const badge = wrap.querySelector("#agScoreBadge");
        resCard.classList.remove("hidden");
        badge.textContent = "评分中…";
        pre.textContent = "正在由 AI 按 28 考研标准逐项阅卷打分，请稍候…";

        try {
          const subName = SUBJECT_META[curSub]?.name || "综合考研";
          const prompt = [
            `你是一位严格的 2028 考研阅卷老师（科目：${subName}，满分：${maxVal} 分）。`,
            refText ? `题目/内容背景：${refText}` : "",
            userText ? `考生文字作答：\n${userText}` : "",
            images.length ? `考生同时上传了 ${images.length} 张作答图片/手写页，请仔细识别图片中的题目与作答步骤。` : "",
            `请严格按以下格式输出：\n1. 第一行必须严格写：总分：XX / ${maxVal} 分\n2. 得分明细（按题号或评分维度给出扣分点）\n3. 错因诊断与标准改进写法（简明精准，方便考生立刻提分）。`
          ].filter(Boolean).join("\n\n");

          const content = [{ type: "text", text: prompt }];
          for (const im of images.slice(0, 6)) {
            content.push({ type: "image_url", image_url: { url: im.dataUrl } });
          }
          const endpoint = apiUrl.replace(/\/+$/, "") + "/chat/completions";
          const resp = await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
            body: JSON.stringify({ model, messages: [{ role: "user", content }] })
          });
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
          const data = await resp.json();
          const report = data.choices?.[0]?.message?.content || "未收到打分内容";
          pre.textContent = report;

          const m = report.match(/总分[：:]\s*(\d+(?:\.\d+)?)/);
          const score = m ? Number(m[1]) : null;
          badge.textContent = score != null ? `${score} / ${maxVal} 分` : "已完成点评";

          const rec = {
            id: uid("ag"),
            refId,
            title: refText || title,
            subject: curSub,
            score,
            maxScore: maxVal,
            report,
            createdAt: new Date().toISOString()
          };
          saveGradeRecord(rec);
          if (typeof onScored === "function") onScored(rec);
          showToast(score != null ? `自动打分完成：${score} / ${maxVal} 分` : "自动点评完成并已存档");
        } catch (err) {
          badge.textContent = "评分失败";
          pre.textContent = "自动打分失败：" + err.message + "\n请检查 API 地址、Key 或模型名是否正确。";
        }
      });
    }
  });
}
