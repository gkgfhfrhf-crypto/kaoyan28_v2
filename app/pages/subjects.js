/* 28考研打卡 2.0 · 初试四科专属工作台（英语二含：排期 / 听力音频+原文PDF / 阅读PDF / 手动查词翻译） */
import { ensureSignalPages } from "../core/data-loader.js";
import { idbDelete, idbGetAll, idbPut, SCHEDULE_DAYS, store } from "../core/storage.js";
import { openModal, openPdfReader, showToast } from "../core/modal.js";
import { manualTranslate } from "../core/translate.js";
import { esc, fmtBytes, speakWord, SUBJECT_META, uid } from "../core/utils.js";

let engTab = "plan"; // plan | listening | reading | translate
let activeAudioUrl = "";

export async function renderSubjectPage(host, subId, navigate) {
  const meta = SUBJECT_META[subId] || SUBJECT_META.math;
  const tasks = [];
  let doneCnt = 0;
  for (const d of SCHEDULE_DAYS) {
    for (const t of d.tasks) {
      if (t.id === subId) {
        const done = Boolean(store.state.checkins[d.date]?.[t.id]?.done);
        if (done) doneCnt++;
        tasks.push({ date: d.date, phase: d.phase, task: t, done });
      }
    }
  }
  const pct = tasks.length ? Math.round((doneCnt / tasks.length) * 100) : 0;
  const examCnt = tasks.filter(x => x.task.is_exam).length;
  const nextUndone = tasks.find(x => !x.done);

  let allFiles = [];
  if (subId === "english") {
    allFiles = (await idbGetAll("practice_files")).filter(f => f.subject === "english");
  }

  const subTone = subId === "math" ? "tone-sky" : (subId === "signal" ? "tone-teal" : (subId === "english" ? "tone-amber" : "tone-violet"));

  host.innerHTML = `
    <div class="card ${subTone}">
      <div class="card-hd">
        <div>
          <h2 class="card-title">${esc(meta.name)}</h2>
          <p class="card-sub">全周期共 ${tasks.length} 次排期任务 · 已完成 ${doneCnt} 次 (${pct}%)</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${subId === "english" ? `<button type="button" class="btn sm pri" id="btnGoVocabCenter">📚 6026 单词中心</button>` : ""}
          ${subId === "signal" ? `<button type="button" class="btn sm pri" id="btnOpenSigPages">💠 浏览 844 高清讲义图库</button>` : ""}
          ${nextUndone ? `<button type="button" class="btn sm soft" data-jump-day="${nextUndone.date}">跳至下一场 (${nextUndone.date.slice(5)}) →</button>` : ""}
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:14px">
        <div class="kpi-card" style="padding:10px 13px">
          <div class="kpi-label">排期总任务</div>
          <div class="kpi-val tabular" style="font-size:20px">${tasks.length} <span class="card-sub">次</span></div>
        </div>
        <div class="kpi-card" style="padding:10px 13px">
          <div class="kpi-label">已完成进度</div>
          <div class="kpi-val tabular" style="font-size:20px;color:var(--ok)">${pct}% <span class="card-sub">${doneCnt}/${tasks.length}</span></div>
        </div>
        <div class="kpi-card" style="padding:10px 13px">
          <div class="kpi-label">含正式模考</div>
          <div class="kpi-val tabular" style="font-size:20px;color:var(--warn)">${examCnt} <span class="card-sub">场</span></div>
        </div>
        <div class="kpi-card" style="padding:10px 13px">
          <div class="kpi-label">下一待完成</div>
          <div class="kpi-val tabular" style="font-size:17px;color:var(--brand)">${nextUndone ? nextUndone.date : "已全部完成"}</div>
        </div>
      </div>

      ${subId === "english" ? `
        <div class="pill-tabs" style="margin-bottom:14px">
          <button type="button" class="pill-tab ${engTab === "plan" ? "is-active" : ""}" data-etab="plan">📅 排期进度</button>
          <button type="button" class="pill-tab ${engTab === "listening" ? "is-active" : ""}" data-etab="listening">🎧 听力音频 + 原文PDF</button>
          <button type="button" class="pill-tab ${engTab === "reading" ? "is-active" : ""}" data-etab="reading">📄 阅读真题PDF</button>
          <button type="button" class="pill-tab ${engTab === "translate" ? "is-active" : ""}" data-etab="translate">🔤 随手查词/句翻译</button>
        </div>
      ` : ""}

      <div id="subBodyHost"></div>
    </div>
  `;

  const body = host.querySelector("#subBodyHost");
  host.querySelector("#btnGoVocabCenter")?.addEventListener("click", () => navigate("vocab"));
  host.querySelectorAll("[data-etab]").forEach(b => b.addEventListener("click", () => { engTab = b.dataset.etab; renderSubjectPage(host, subId, navigate); }));

  if (subId !== "english" || engTab === "plan") {
    body.innerHTML = `
      <div class="task-list" style="max-height:620px;overflow-y:auto">
        ${tasks.map(x => `
          <div class="task-card sub-${esc(subId)} ${x.done ? "is-done" : ""}" style="padding:10px 13px">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
              <div style="min-width:0">
                <div style="display:flex;gap:6px;align-items:center;margin-bottom:3px">
                  <span class="badge tabular">${x.date}</span>
                  <span class="badge">${esc(x.phase)}</span>
                  ${x.task.is_exam ? `<span class="badge warn">考卷</span>` : ""}
                </div>
                <div class="task-title" style="font-size:13.5px">${esc(x.task.title)}</div>
                ${x.task.detail ? `<div class="task-detail">${esc(x.task.detail)}</div>` : ""}
              </div>
              <button type="button" class="btn sm soft" data-jump-day="${x.date}">跳至该日</button>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  } else if (engTab === "listening") {
    const audios = allFiles.filter(f => f.category === "audio" || (f.mime || "").startsWith("audio/"));
    const scripts = allFiles.filter(f => f.category === "transcript");
    body.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">
        <label class="btn sm pri">⬆️ 上传听力音频 (MP3/M4A/WAV)<input id="upAudio" type="file" multiple accept="audio/*" class="hidden" /></label>
        <label class="btn sm soft">⬆️ 上传听力原文 PDF<input id="upScriptPdf" type="file" multiple accept=".pdf" class="hidden" /></label>
      </div>
      <div id="audioPlayerBar" class="hidden card" style="padding:12px;margin-bottom:12px;background:var(--bg-subtle)">
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
          <strong id="curAudioName" style="font-size:13px">音频</strong>
          <div style="display:flex;gap:6px;align-items:center">
            <button type="button" class="btn sm" id="btnRew5">⏪ -5s</button>
            <button type="button" class="btn sm" id="btnFwd5">⏩ +5s</button>
            <select id="selAudioRate" class="select" style="padding:4px 8px;font-size:12px">
              <option value="0.8">0.8x</option><option value="1" selected>1.0x</option><option value="1.25">1.25x</option><option value="1.5">1.5x</option>
            </select>
          </div>
        </div>
        <audio id="engAudioEl" controls style="width:100%"></audio>
      </div>
      <div class="grid-2">
        <div class="card" style="padding:12px">
          <strong style="font-size:13px">🎧 听力音频 (${audios.length})</strong>
          <div class="task-list" style="margin-top:8px">
            ${audios.length ? audios.map(a => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <button type="button" class="btn sm" style="flex:1;justify-content:flex-start" data-play-audio="${esc(a.id)}">▶ ${esc(a.title)}</button>
                <button type="button" class="btn sm danger" data-del-eng="${esc(a.id)}">删</button>
              </div>
            `).join("") : `<div class="card-sub">暂无音频，点击上方上传 MP3/M4A</div>`}
          </div>
        </div>
        <div class="card" style="padding:12px">
          <strong style="font-size:13px">📄 听力原文 PDF (${scripts.length})</strong>
          <div class="task-list" style="margin-top:8px">
            ${scripts.length ? scripts.map(s => `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                <button type="button" class="btn sm soft" style="flex:1;justify-content:flex-start" data-open-epdf="${esc(s.id)}">📖 ${esc(s.title)}</button>
                <button type="button" class="btn sm danger" data-del-eng="${esc(s.id)}">删</button>
              </div>
            `).join("") : `<div class="card-sub">暂无原文 PDF，点击上方上传</div>`}
          </div>
        </div>
      </div>
    `;
    const up = async (files, cat) => {
      for (const f of Array.from(files || [])) {
        await idbPut("practice_files", { id: uid("eng"), title: f.name.replace(/\.[^.]+$/, ""), name: f.name, subject: "english", category: cat, mime: f.type, size: f.size, blob: f, createdAt: Date.now() });
      }
      renderSubjectPage(host, subId, navigate);
    };
    body.querySelector("#upAudio").addEventListener("change", e => up(e.target.files, "audio"));
    body.querySelector("#upScriptPdf").addEventListener("change", e => up(e.target.files, "transcript"));
    const audioEl = body.querySelector("#engAudioEl");
    body.querySelectorAll("[data-play-audio]").forEach(b => b.addEventListener("click", () => {
      const item = audios.find(x => x.id === b.dataset.playAudio);
      if (!item?.blob) return;
      if (activeAudioUrl) URL.revokeObjectURL(activeAudioUrl);
      activeAudioUrl = URL.createObjectURL(item.blob);
      audioEl.src = activeAudioUrl;
      body.querySelector("#curAudioName").textContent = item.title;
      body.querySelector("#audioPlayerBar").classList.remove("hidden");
      audioEl.play().catch(() => {});
    }));
    body.querySelector("#btnRew5").addEventListener("click", () => { audioEl.currentTime = Math.max(0, audioEl.currentTime - 5); });
    body.querySelector("#btnFwd5").addEventListener("click", () => { audioEl.currentTime += 5; });
    body.querySelector("#selAudioRate").addEventListener("change", e => { audioEl.playbackRate = Number(e.target.value) || 1; });
  } else if (engTab === "reading") {
    const reads = allFiles.filter(f => f.category === "reading" || ((f.mime || "").includes("pdf") && f.category !== "transcript"));
    body.innerHTML = `
      <div style="margin-bottom:12px">
        <label class="btn sm pri">⬆️ 批量上传英语阅读真题 PDF<input id="upReadPdf" type="file" multiple accept=".pdf" class="hidden" /></label>
      </div>
      <div class="task-list">
        ${reads.length ? reads.map(r => `
          <div class="task-card sub-english" style="padding:10px 12px;flex-direction:row;align-items:center;justify-content:space-between">
            <div><strong style="font-size:13.5px">${esc(r.title)}</strong><div class="card-sub">${fmtBytes(r.size)}</div></div>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn sm pri" data-open-epdf="${esc(r.id)}">📖 打开阅读/批注</button>
              <button type="button" class="btn sm danger" data-del-eng="${esc(r.id)}">删</button>
            </div>
          </div>
        `).join("") : `<div class="card-sub">暂无阅读 PDF，点击上方批量导入</div>`}
      </div>
    `;
    body.querySelector("#upReadPdf").addEventListener("change", async e => {
      for (const f of Array.from(e.target.files || [])) {
        await idbPut("practice_files", { id: uid("eng"), title: f.name.replace(/\.[^.]+$/, ""), name: f.name, subject: "english", category: "reading", mime: f.type, size: f.size, blob: f, createdAt: Date.now() });
      }
      renderSubjectPage(host, subId, navigate);
    });
  } else if (engTab === "translate") {
    body.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <p class="card-sub">纯手动触发：输入或粘贴阅读/听力中的单词或长难句，点击「翻译」后才会查询。</p>
        <textarea id="inpEngTrans" class="textarea" rows="4" placeholder="输入英文单词或长难句…"></textarea>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn pri" id="btnDoEngTrans">🔍 翻译</button>
          <button type="button" class="btn" id="btnSpeakEngTrans">🔊 朗读</button>
        </div>
        <div id="engTransRes" class="card hidden" style="padding:12px;background:var(--bg-subtle)"></div>
      </div>
    `;
    body.querySelector("#btnDoEngTrans").addEventListener("click", async () => {
      const box = body.querySelector("#engTransRes");
      box.classList.remove("hidden");
      box.textContent = "查询中…";
      const r = await manualTranslate(body.querySelector("#inpEngTrans").value);
      box.innerHTML = r.ok ? `<strong>【${esc(r.source)}】</strong><div style="margin-top:4px">${esc(r.meaning)}</div>` : esc(r.msg);
    });
    body.querySelector("#btnSpeakEngTrans").addEventListener("click", () => speakWord(body.querySelector("#inpEngTrans").value));
  }

  body.querySelectorAll("[data-open-epdf]").forEach(b => b.addEventListener("click", () => {
    const item = allFiles.find(x => x.id === b.dataset.openEpdf);
    if (item) openPdfReader({ blob: item.blob, title: item.title, pdfKey: "eng::" + item.id });
  }));
  body.querySelectorAll("[data-del-eng]").forEach(b => b.addEventListener("click", async () => {
    await idbDelete("practice_files", b.dataset.delEng);
    showToast("已删除");
    renderSubjectPage(host, subId, navigate);
  }));

  host.querySelector("#btnOpenSigPages")?.addEventListener("click", async () => {
    const pages = await ensureSignalPages();
    const keys = Object.keys(pages).slice(0, 24);
    openModal({
      title: "💠 西大 844 信号高清讲义图库（预览前 24 页）",
      wide: true,
      bodyHtml: `<div style="display:flex;flex-direction:column;gap:12px">${keys.map(k => `<img src="${pages[k]}" style="width:100%;border-radius:8px;border:1px solid var(--border)" alt="${esc(k)}" />`).join("")}</div>`
    });
  });
  host.querySelectorAll("[data-jump-day]").forEach(b => b.addEventListener("click", () => {
    store.setDate(b.dataset.jumpDay);
    navigate("today");
  }));
}
