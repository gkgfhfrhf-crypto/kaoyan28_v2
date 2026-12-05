/* 28考研全周期打卡 (v1.0.0) · 云同步（含自动防抖双向同步）、本地备份与 AI 重排计划导入 */
import {
  applyPlanOverride, hasCustomPlanOverride, lsGet, lsSet,
  RESCHED_KEY, resetPlanOverride,
  store, SYNC_CFG_KEY, TREE_MASTERY_KEY, UNSEALED_KEY
} from "./storage.js";
import { openModal, showToast } from "./modal.js";
import { downloadText, esc, todayIso } from "./utils.js";
import { APP_VERSION } from "./version.js";

function sanitizeToken(v) { return String(v || "").replace(/[\s\u200B-\u200D\uFEFF]/g, ""); }
function sanitizeGistId(v) {
  const s = String(v || "").trim();
  const m = s.match(/([0-9a-f]{20,40})/i);
  return m ? m[1] : s.replace(/[^a-zA-Z0-9_-]/g, "");
}

async function fetchRetry(url, opts, timeoutMs = 15000) {
  let lastErr;
  for (let i = 0; i < 2; i++) {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, Object.assign({ cache: "no-store", credentials: "omit", signal: ctrl.signal }, opts));
      clearTimeout(tid);
      return res;
    } catch (e) {
      clearTimeout(tid);
      lastErr = e;
    }
  }
  throw lastErr || new Error("网络请求超时");
}

export function getSyncConfig() {
  const c = lsGet(SYNC_CFG_KEY, {});
  return {
    token: sanitizeToken(c.token),
    gistId: sanitizeGistId(c.gistId),
    autoSync: Boolean(c.autoSync),
    lastSyncedAt: c.lastSyncedAt || ""
  };
}

function buildSyncPayload() {
  return {
    app: "kaoyan28_tracker",
    version: APP_VERSION,
    updatedAt: store.state.updatedAt || new Date().toISOString(),
    data: {
      checkins: store.state.checkins,
      exams: store.state.exams,
      scores: store.state.scores,
      scoreTargets: store.state.scoreTargets,
      customTasks: store.state.customTasks,
      skippedTasks: store.state.skippedTasks,
      swappedTasks: store.state.swappedTasks,
      quickNotes: store.state.quickNotes,
      v152Unsealed: lsGet(UNSEALED_KEY, {}),
      v152Rescheduled: lsGet(RESCHED_KEY, {}),
      treeMastery: lsGet(TREE_MASTERY_KEY, {})
    }
  };
}

function applyImportedPayload(parsed) {
  const src = parsed?.data || parsed || {};
  if (src.checkins) store.state.checkins = src.checkins;
  if (src.exams) store.state.exams = src.exams;
  if (src.scores) store.state.scores = src.scores;
  if (src.scoreTargets) store.state.scoreTargets = Object.assign(store.state.scoreTargets, src.scoreTargets);
  if (src.customTasks) store.state.customTasks = src.customTasks;
  if (src.skippedTasks) store.state.skippedTasks = src.skippedTasks;
  if (src.swappedTasks) store.state.swappedTasks = src.swappedTasks;
  if (src.quickNotes) store.state.quickNotes = src.quickNotes;
  if (src.v152Unsealed) lsSet(UNSEALED_KEY, Object.assign(lsGet(UNSEALED_KEY, {}), src.v152Unsealed));
  if (src.v152Rescheduled) lsSet(RESCHED_KEY, Object.assign(lsGet(RESCHED_KEY, {}), src.v152Rescheduled));
  if (src.treeMastery) lsSet(TREE_MASTERY_KEY, Object.assign(lsGet(TREE_MASTERY_KEY, {}), src.treeMastery));
  store.save(true);
}

export async function pushToGist(cfg) {
  const token = sanitizeToken(cfg.token);
  const gistId = sanitizeGistId(cfg.gistId);
  if (!token) throw new Error("请先填写 GitHub Token");
  const payload = buildSyncPayload();
  const url = gistId ? `https://api.github.com/gists/${encodeURIComponent(gistId)}` : "https://api.github.com/gists";
  const res = await fetchRetry(url, {
    method: gistId ? "PATCH" : "POST",
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      description: `28考研全周期打卡云同步存档 (v${APP_VERSION} 私有)`,
      public: false,
      files: { "kaoyan28_sync.json": { content: JSON.stringify(payload) } }
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  const next = { token, gistId: j.id || gistId, autoSync: Boolean(cfg.autoSync), lastSyncedAt: new Date().toISOString() };
  lsSet(SYNC_CFG_KEY, next);
  return next;
}

export async function pullFromGist(cfg) {
  const token = sanitizeToken(cfg.token);
  const gistId = sanitizeGistId(cfg.gistId);
  if (!token || !gistId) throw new Error("请填写 GitHub Token 和 Gist ID");
  const res = await fetchRetry(`https://api.github.com/gists/${encodeURIComponent(gistId)}`, {
    method: "GET",
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  const file = j.files && (j.files["kaoyan28_sync.json"] || Object.values(j.files)[0]);
  if (!file) throw new Error("Gist 中未找到同步文件");
  let text = file.content || "";
  if (file.truncated && file.raw_url) {
    const rawRes = await fetchRetry(file.raw_url, { method: "GET" });
    text = await rawRes.text();
  }
  const parsed = JSON.parse(text);
  applyImportedPayload(parsed);
  lsSet(SYNC_CFG_KEY, { token, gistId, autoSync: Boolean(cfg.autoSync), lastSyncedAt: new Date().toISOString() });
  return true;
}

// 自动防抖云同步引擎（保存打卡/成绩/改期/错题后 3 秒静默推送）
let autoPushTimer = null;
export function initAutoSync(onRemotePulled) {
  window.addEventListener("kaoyan28:state-saved", () => {
    const cfg = getSyncConfig();
    if (!cfg.autoSync || !cfg.token || !cfg.gistId) return;
    clearTimeout(autoPushTimer);
    autoPushTimer = setTimeout(() => {
      pushToGist(cfg).catch(() => {});
    }, 3000);
  });

  // 启动时若已开启自动云同步，静默对比远端更新时间
  const cfg = getSyncConfig();
  if (cfg.autoSync && cfg.token && cfg.gistId && navigator.onLine) {
    fetchRetry(`https://api.github.com/gists/${encodeURIComponent(cfg.gistId)}`, {
      method: "GET",
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${cfg.token}` }
    }, 8000).then(async res => {
      if (!res.ok) return;
      const j = await res.json();
      const file = j.files && (j.files["kaoyan28_sync.json"] || Object.values(j.files)[0]);
      if (!file?.content) return;
      const parsed = JSON.parse(file.content);
      const remoteTs = Date.parse(parsed.updatedAt || "");
      const localTs = Date.parse(store.state.updatedAt || "");
      if (Number.isFinite(remoteTs) && (!Number.isFinite(localTs) || remoteTs > localTs + 2000)) {
        applyImportedPayload(parsed);
        lsSet(SYNC_CFG_KEY, Object.assign({}, cfg, { lastSyncedAt: new Date().toISOString() }));
        showToast("☁️ 已自动同步云端最新打卡进度");
        if (typeof onRemotePulled === "function") onRemotePulled();
      }
    }).catch(() => {});
  }
}

export function openSyncModal(onDone) {
  const cfg = getSyncConfig();
  openModal({
    title: "☁️ 云同步设置（GitHub Gist）",
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:12px">
        <p class="card-sub">完整同步打卡记录、考卷双锁与改期状态、成绩曲线与知识树进度（<code>kaoyan28_sync.json</code>）。</p>
        <label style="display:flex;flex-direction:column;gap:4px">
          <span style="font-size:12px;font-weight:700">GitHub Personal Access Token (需 gist 权限)</span>
          <input id="inpSyncToken" type="password" class="input" value="${esc(cfg.token)}" placeholder="ghp_xxx..." />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px">
          <span style="font-size:12px;font-weight:700">Gist 存档 ID（首次上传留空将自动创建）</span>
          <input id="inpSyncGist" type="text" class="input" value="${esc(cfg.gistId)}" placeholder="留空自动创建" />
        </label>
        <label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);font-size:12.5px;font-weight:700;cursor:pointer">
          <input id="chkAutoSync" type="checkbox" ${cfg.autoSync ? "checked" : ""} />
          开启自动云同步（每次打卡/录分/改期后 3 秒静默上传，打开页面自动拉取更新）
        </label>
        <div id="syncStatusBox" class="card-sub">${cfg.lastSyncedAt ? "上次同步：" + new Date(cfg.lastSyncedAt).toLocaleString("zh-CN") : "尚未同步"}</div>
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn" id="btnDoPull">⬇️ 从云端拉取</button>
      <button type="button" class="btn pri" id="btnDoPush">⬆️ 上传到云端</button>
    `,
    onMount(wrap, close) {
      const st = wrap.querySelector("#syncStatusBox");
      const readCfg = () => ({
        token: wrap.querySelector("#inpSyncToken").value,
        gistId: wrap.querySelector("#inpSyncGist").value,
        autoSync: wrap.querySelector("#chkAutoSync").checked
      });
      wrap.querySelector("#chkAutoSync").addEventListener("change", () => {
        const cur = getSyncConfig();
        lsSet(SYNC_CFG_KEY, Object.assign({}, cur, readCfg()));
      });
      wrap.querySelector("#btnDoPush").addEventListener("click", async () => {
        st.textContent = "正在上传到 GitHub Gist…";
        try {
          const next = await pushToGist(readCfg());
          wrap.querySelector("#inpSyncGist").value = next.gistId;
          st.textContent = "✅ 上传成功！Gist ID: " + next.gistId;
          showToast("云端上传成功");
          if (onDone) onDone();
        } catch (e) { st.textContent = "❌ 上传失败：" + e.message; }
      });
      wrap.querySelector("#btnDoPull").addEventListener("click", async () => {
        st.textContent = "正在从云端拉取…";
        try {
          await pullFromGist(readCfg());
          st.textContent = "✅ 拉取成功！已同步最新打卡记录";
          showToast("已从云端拉取最新记录");
          if (onDone) onDone();
          setTimeout(close, 500);
        } catch (e) { st.textContent = "❌ 拉取失败：" + e.message; }
      });
    }
  });
}

export function exportLocalBackup() {
  const data = buildSyncPayload();
  data.exportedAt = new Date().toISOString();
  downloadText(`28考研打卡备份_${todayIso()}.json`, JSON.stringify(data, null, 2));
  showToast("已导出完整本地备份 JSON");
}

export function openImportBackupModal(onDone) {
  openModal({
    title: "⬆️ 导入本地备份 (.json)",
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:10px">
        <p class="card-sub">导入本应用导出的完整备份文件，自动恢复打卡进度、考卷双锁与改期记录、成绩与知识树进度。</p>
        <input id="inpBackupFile" type="file" accept=".json" class="input" />
      </div>
    `,
    footerHtml: `<button type="button" class="btn" data-close-modal>取消</button><button type="button" class="btn pri" id="btnConfirmImport">确认导入</button>`,
    onMount(wrap, close) {
      wrap.querySelector("#btnConfirmImport").addEventListener("click", async () => {
        const f = wrap.querySelector("#inpBackupFile").files?.[0];
        if (!f) return showToast("请先选择 .json 文件");
        try {
          applyImportedPayload(JSON.parse(await f.text()));
          showToast("备份导入成功！");
          if (onDone) onDone();
          close();
        } catch (e) { showToast("解析失败：" + e.message); }
      });
    }
  });
}

export function openImportPlanModal(onDone) {
  const hasCustom = hasCustomPlanOverride();
  openModal({
    title: "📥 导入 AI 重排计划 (.json)",
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:10px">
        <p class="card-sub">可先点「导出精简安排」交给 AI 重排，再把生成的 JSON 文件导入此处；导入后今日打卡、四科月历、标准考卷日期将自动实时切换为新排期。</p>
        ${hasCustom ? `<div class="badge warn" style="align-self:flex-start">当前正在使用自定义导入的 AI 重排计划</div>` : ""}
        <input id="inpPlanFile" type="file" accept=".json" class="input" />
      </div>
    `,
    footerHtml: `
      <button type="button" class="btn" data-close-modal>取消</button>
      ${hasCustom ? `<button type="button" class="btn warn" id="btnResetPlan">恢复内置 391 天原计划</button>` : ""}
      <button type="button" class="btn pri" id="btnConfirmPlan">确认应用新计划</button>
    `,
    onMount(wrap, close) {
      wrap.querySelector("#btnResetPlan")?.addEventListener("click", () => {
        resetPlanOverride();
        showToast("已恢复内置 391 天原计划");
        close();
        if (onDone) onDone();
      });
      wrap.querySelector("#btnConfirmPlan").addEventListener("click", async () => {
        const f = wrap.querySelector("#inpPlanFile").files?.[0];
        if (!f) return showToast("请先选择排期 .json 文件");
        try {
          const parsed = JSON.parse(await f.text());
          const days = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.days) ? parsed.days : null);
          applyPlanOverride(days);
          showToast(`已成功应用 AI 重排计划（共 ${days.length} 天）`);
          close();
          if (onDone) onDone();
        } catch (e) { showToast("计划导入失败：" + e.message); }
      });
    }
  });
}
