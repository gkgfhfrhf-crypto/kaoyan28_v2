/* 28考研打卡 2.0 · GitHub Gist 云同步 & 本地导入导出（100% 兼容 1.x kaoyan28_sync.json） */
import { SYNC_CFG_KEY, lsGet, lsSet, store } from "./storage.js";
import { openModal, showToast } from "./modal.js";
import { downloadText, esc, todayIso } from "./utils.js";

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
  return { token: sanitizeToken(c.token), gistId: sanitizeGistId(c.gistId), autoSync: Boolean(c.autoSync), lastSyncedAt: c.lastSyncedAt || "" };
}

export async function pushToGist(cfg) {
  const token = sanitizeToken(cfg.token);
  const gistId = sanitizeGistId(cfg.gistId);
  if (!token) throw new Error("请先填写 GitHub Token");
  const payload = {
    app: "kaoyan28_tracker",
    version: 2,
    updatedAt: store.state.updatedAt || new Date().toISOString(),
    data: {
      checkins: store.state.checkins,
      exams: store.state.exams,
      scores: store.state.scores,
      scoreTargets: store.state.scoreTargets,
      customTasks: store.state.customTasks,
      skippedTasks: store.state.skippedTasks,
      swappedTasks: store.state.swappedTasks,
      restDays: store.state.restDays,
      quickNotes: store.state.quickNotes
    }
  };
  const url = gistId ? `https://api.github.com/gists/${encodeURIComponent(gistId)}` : "https://api.github.com/gists";
  const res = await fetchRetry(url, {
    method: gistId ? "PATCH" : "POST",
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      description: "28考研全周期打卡云同步存档（私有）",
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
  const src = parsed.data || parsed;
  if (src.checkins) store.state.checkins = src.checkins;
  if (src.exams) store.state.exams = src.exams;
  if (src.scores) store.state.scores = src.scores;
  if (src.scoreTargets) store.state.scoreTargets = Object.assign(store.state.scoreTargets, src.scoreTargets);
  if (src.customTasks) store.state.customTasks = src.customTasks;
  if (src.skippedTasks) store.state.skippedTasks = src.skippedTasks;
  if (src.swappedTasks) store.state.swappedTasks = src.swappedTasks;
  if (src.restDays) store.state.restDays = src.restDays;
  if (src.quickNotes) store.state.quickNotes = src.quickNotes;
  store.save(true);
  lsSet(SYNC_CFG_KEY, { token, gistId, autoSync: Boolean(cfg.autoSync), lastSyncedAt: new Date().toISOString() });
  return true;
}

export function openSyncModal(onDone) {
  const cfg = getSyncConfig();
  openModal({
    title: "☁️ 云同步设置（GitHub Gist）",
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:12px">
        <p class="card-sub">100% 兼容 1.x 云端存档（<code>kaoyan28_sync.json</code>），电脑与平板随时一键双向同步。</p>
        <label style="display:flex;flex-direction:column;gap:4px">
          <span style="font-size:12px;font-weight:700">GitHub Personal Access Token (需 gist 权限)</span>
          <input id="inpSyncToken" type="password" class="input" value="${esc(cfg.token)}" placeholder="ghp_xxx..." />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px">
          <span style="font-size:12px;font-weight:700">Gist 存档 ID（首次上传留空将自动创建）</span>
          <input id="inpSyncGist" type="text" class="input" value="${esc(cfg.gistId)}" placeholder="留空自动创建" />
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
        autoSync: cfg.autoSync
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
  const data = {
    app: "kaoyan28_tracker",
    version: 2,
    exportedAt: new Date().toISOString(),
    data: store.state
  };
  downloadText(`28考研打卡备份_${todayIso()}.json`, JSON.stringify(data, null, 2));
  showToast("已导出本地完整备份 JSON");
}

export function openImportBackupModal(onDone) {
  openModal({
    title: "⬆️ 导入本地备份 (.json)",
    bodyHtml: `
      <div style="display:flex;flex-direction:column;gap:10px">
        <p class="card-sub">支持导入 1.x 与 2.0 导出的 JSON 备份文件，自动恢复打卡、考卷成绩、目标分与备注。</p>
        <input id="inpBackupFile" type="file" accept=".json" class="input" />
      </div>
    `,
    footerHtml: `<button type="button" class="btn pri" id="btnConfirmImport">确认导入</button>`,
    onMount(wrap, close) {
      wrap.querySelector("#btnConfirmImport").addEventListener("click", async () => {
        const f = wrap.querySelector("#inpBackupFile").files?.[0];
        if (!f) return showToast("请先选择 .json 文件");
        try {
          const parsed = JSON.parse(await f.text());
          const src = parsed.data || parsed;
          if (src.checkins) store.state.checkins = src.checkins;
          if (src.exams) store.state.exams = src.exams;
          if (src.scores) store.state.scores = src.scores;
          if (src.scoreTargets) store.state.scoreTargets = Object.assign(store.state.scoreTargets, src.scoreTargets);
          if (src.customTasks) store.state.customTasks = src.customTasks;
          if (src.skippedTasks) store.state.skippedTasks = src.skippedTasks;
          if (src.swappedTasks) store.state.swappedTasks = src.swappedTasks;
          if (src.restDays) store.state.restDays = src.restDays;
          if (src.quickNotes) store.state.quickNotes = src.quickNotes;
          store.save(true);
          showToast("备份导入成功！");
          if (onDone) onDone();
          close();
        } catch (e) { showToast("解析失败：" + e.message); }
      });
    }
  });
}
