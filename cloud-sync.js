    // ==================== BACKUP EXPORT / IMPORT (v8 FULL + LIGHT) ====================
    function estimateLocalStorageBytes() {
      let total = 0;
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          const v = localStorage.getItem(k) || "";
          total += (k.length + v.length) * 2;
        }
      } catch (e) {}
      return total;
    }

    function formatBytesHuman(bytes) {
      if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + " MB";
      if (bytes >= 1024) return (bytes / 1024).toFixed(1) + " KB";
      return bytes + " B";
    }

    async function openExportModal() {
      const modal = document.getElementById("exportModal");
      if (!modal) { await executeBackupExport(true); return; }
      modal.classList.remove("hidden");
      const lsEl = document.getElementById("exportLsUsage");
      const idbEl = document.getElementById("exportIdbUsage");
      const stEl = document.getElementById("exportStatusMsg");
      if (stEl) stEl.classList.add("hidden");
      const lsBytes = estimateLocalStorageBytes();
      const lsPct = Math.min(100, (lsBytes / (5 * 1024 * 1024)) * 100).toFixed(1);
      if (lsEl) lsEl.textContent = `${formatBytesHuman(lsBytes)}（约占 5MB 上限的 ${lsPct}%）`;
      if (idbEl) idbEl.textContent = "统计中...";
      const files = await getAllIndexedDBFiles();
      const idbBytes = files.reduce((acc, f) => acc + (f && f.dataUrl ? f.dataUrl.length : (Number(f && f.size) || 0)), 0);
      if (idbEl) idbEl.textContent = `${files.length} 份文件（约 ${formatBytesHuman(idbBytes)}）`;
      try { await v53StoreStats(); } catch (e) {}
      try { v53RenderSnaps(); } catch (e) {}
      try { await v53ShowVersion(); } catch (e) {}
      try { v54RenderState(); } catch (e) {}
      try { v55RenderState(); } catch (e) {}
    }

    function v181BlobToDataUrl(blob) {
      return new Promise(resolve => {
        if (!blob || typeof FileReader === "undefined") { resolve(""); return; }
        try {
          const fr = new FileReader();
          fr.onload = () => resolve(typeof fr.result === "string" ? fr.result : "");
          fr.onerror = () => resolve("");
          fr.readAsDataURL(blob);
        } catch (e) { resolve(""); }
      });
    }
    function v181DataUrlToBlob(dataUrl) {
      try {
        const parts = String(dataUrl || "").split(",");
        if (parts.length < 2) return null;
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
        const bin = atob(parts[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new Blob([bytes], { type: mime });
      } catch (e) { return null; }
    }
    function v181ReadExtraIdb(dbName, storeName) {
      return new Promise(resolve => {
        if (!window.indexedDB) { resolve([]); return; }
        try {
          const req = indexedDB.open(dbName, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: "id" });
          };
          req.onsuccess = () => {
            const db = req.result;
            try {
              if (!db.objectStoreNames.contains(storeName)) { db.close(); resolve([]); return; }
              const r = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
              r.onsuccess = () => { const res = r.result || []; db.close(); resolve(res); };
              r.onerror = () => { db.close(); resolve([]); };
            } catch (e) { try { db.close(); } catch (_) {} resolve([]); }
          };
          req.onerror = () => resolve([]);
        } catch (e) { resolve([]); }
      });
    }
    function v181WriteExtraIdb(dbName, storeName, records) {
      if (!Array.isArray(records) || !records.length || !window.indexedDB) return Promise.resolve(0);
      return new Promise(resolve => {
        try {
          const req = indexedDB.open(dbName, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: "id" });
          };
          req.onsuccess = () => {
            const db = req.result;
            try {
              if (!db.objectStoreNames.contains(storeName)) { db.close(); resolve(0); return; }
              const tx = db.transaction(storeName, "readwrite");
              const st = tx.objectStore(storeName);
              let n = 0;
              records.forEach(rec => { if (rec && rec.id) { st.put(rec); n++; } });
              tx.oncomplete = () => { db.close(); resolve(n); };
              tx.onerror = () => { db.close(); resolve(0); };
            } catch (e) { try { db.close(); } catch (_) {} resolve(0); }
          };
          req.onerror = () => resolve(0);
        } catch (e) { resolve(0); }
      });
    }
    async function v181DumpAllExtraIdb() {
      const [media149, freenote97, photosRaw] = await Promise.all([
        v181ReadExtraIdb("kaoyan28_media_v149", "images"),
        v181ReadExtraIdb("kaoyan28_freenote_db_v97", "notebooks"),
        v181ReadExtraIdb("kaoyan28_photos_v94", "photos")
      ]);
      const photos94 = await Promise.all((photosRaw || []).map(async p => {
        if (!p) return null;
        if (p.blob instanceof Blob) {
          const dataUrl = await v181BlobToDataUrl(p.blob);
          const cp = Object.assign({}, p, { _blobDataUrl: dataUrl });
          delete cp.blob;
          return cp;
        }
        return p;
      }));
      return {
        kaoyan28_media_v149: media149,
        kaoyan28_freenote_db_v97: freenote97,
        kaoyan28_photos_v94: photos94.filter(Boolean)
      };
    }
    async function v181RestoreAllExtraIdb(extraIdb) {
      if (!extraIdb || typeof extraIdb !== "object") return 0;
      let total = 0;
      if (Array.isArray(extraIdb.kaoyan28_media_v149) && extraIdb.kaoyan28_media_v149.length) {
        total += await v181WriteExtraIdb("kaoyan28_media_v149", "images", extraIdb.kaoyan28_media_v149);
      }
      if (Array.isArray(extraIdb.kaoyan28_freenote_db_v97) && extraIdb.kaoyan28_freenote_db_v97.length) {
        total += await v181WriteExtraIdb("kaoyan28_freenote_db_v97", "notebooks", extraIdb.kaoyan28_freenote_db_v97);
      }
      if (Array.isArray(extraIdb.kaoyan28_photos_v94) && extraIdb.kaoyan28_photos_v94.length) {
        const restoredPhotos = extraIdb.kaoyan28_photos_v94.map(p => {
          if (!p) return null;
          if (p._blobDataUrl) {
            const blob = v181DataUrlToBlob(p._blobDataUrl);
            const cp = Object.assign({}, p);
            delete cp._blobDataUrl;
            if (blob) cp.blob = blob;
            return cp;
          }
          return p;
        }).filter(Boolean);
        total += await v181WriteExtraIdb("kaoyan28_photos_v94", "photos", restoredPhotos);
      }
      return total;
    }

    async function executeBackupExport(includeFiles = true) {
      const stEl = document.getElementById("exportStatusMsg");
      if (stEl) {
        stEl.textContent = includeFiles ? "正在打包打卡数据、答题卡/PDF、自由笔记与错题照片，请稍候..." : "正在生成轻量 JSON 备份...";
        stEl.classList.remove("hidden");
      }
      let idbFiles = [];
      let extraIdb = undefined;
      if (includeFiles) {
        idbFiles = await getAllIndexedDBFiles();
        extraIdb = await v181DumpAllExtraIdb();
      }
      const payload = {
        app: "kaoyan28_tracker",
        version: includeFiles ? 2 : 1,
        includesFiles: Boolean(includeFiles),
        exportedAt: new Date().toISOString(),
        data: {
          checkins: appState.checkins,
          exams: appState.exams,
          reviews: appState.reviews,
          mistakes: appState.mistakes,
          masteryMatrix: appState.masteryMatrix,
          scoreTargets: appState.scoreTargets,
          examDayPrep: appState.examDayPrep,
          customTasks: appState.customTasks,
          planMoves: appState.planMoves,
          dismissedConflicts: appState.dismissedConflicts || {},
          skippedTasks: appState.skippedTasks || {},
          shiftLogs: Array.isArray(appState.shiftLogs) ? appState.shiftLogs : [],
          restDays: appState.restDays || {},
          makeupPool: appState.makeupPool || [],
          signupChecks: appState.signupChecks || {},
          quickNotes: appState.quickNotes,
          examChecklist: typeof examChecklistState !== "undefined" ? examChecklistState : {},
          ls: v69LSBundle()
        },
        idbFiles: includeFiles ? idbFiles : undefined,
        extraIdb: includeFiles ? extraIdb : undefined
      };
      const jsonStr = JSON.stringify(payload);
      const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = includeFiles
        ? `28考研完整备份_含文件_${getRealTodayIso()}.json`
        : `28考研轻量备份_${getRealTodayIso()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      safeLocalStorageSet("kaoyan28_last_backup", String(Date.now()), "备份时间戳");
      if (typeof window.__v181RefreshBackupDot === "function") window.__v181RefreshBackupDot();
      const modal = document.getElementById("exportModal");
      if (modal) modal.classList.add("hidden");
      const extraCnt = extraIdb ? ((extraIdb.kaoyan28_media_v149 || []).length + (extraIdb.kaoyan28_freenote_db_v97 || []).length + (extraIdb.kaoyan28_photos_v94 || []).length) : 0;
      showToast(includeFiles
        ? `已导出完整备份（含 ${idbFiles.length} 份答题卡/PDF 与 ${extraCnt} 项笔记/错题图片）`
        : "已导出轻量 JSON 学习记录备份");
      if (document.getElementById("backupReminder")) document.getElementById("backupReminder").remove();
    }

    function exportBackupJson() {
      openExportModal();
    }

    // ==================== CLOUD SYNC (GITHUB SECRET GIST · v201 平板 Edge 深度兼容加固) ====================
    window.__kaoyanSyncInFlight = false;
    let _syncPendingPush = false;
    let _lastCloudPullTryAt = 0;

    function sanitizeSyncToken(raw) {
      let s = String(raw || "")
        .replace(/[\u200B-\u200D\uFEFF\u00A0\u3000\r\n\t]/g, "")
        .trim();
      s = s.replace(/^(?:Bearer|token)\s+/i, "").trim();
      return s;
    }

    function sanitizeGistId(raw) {
      let s = String(raw || "")
        .replace(/[\u200B-\u200D\uFEFF\u00A0\u3000\r\n\t]/g, "")
        .trim();
      if (!s) return "";
      const urlMatch = s.match(/gist\.github\.com\/(?:[^\/\s#?]+\/)?([a-fA-F0-9]{16,64})/);
      if (urlMatch) return urlMatch[1];
      const apiMatch = s.match(/api\.github\.com\/gists\/([a-fA-F0-9]{16,64})/);
      if (apiMatch) return apiMatch[1];
      return s.replace(/^\/+|\/+$/g, "");
    }

    function validateSyncTokenAscii(token) {
      if (!token) return "请先填入 GitHub Token（需勾选 gist 权限）。";
      if (/[^\x21-\x7E]/.test(token)) {
        return "Token 中包含非法空格、中文或不可见字符，请重新在 GitHub 复制纯英文数字令牌（ghp_... 或 github_pat_...）。";
      }
      return "";
    }

    function setSyncIndicator(status, message) {
      const dot = document.getElementById("syncHeaderDot");
      const statusText = document.getElementById("syncStatusText");
      const lastTime = document.getElementById("syncLastTime");
      if (dot) {
        dot.className = status === "ok"
          ? "w-2 h-2 rounded-full bg-amber-400"
          : status === "busy"
            ? "w-2 h-2 rounded-full bg-amber-300 animate-pulse"
            : status === "error"
              ? "w-2 h-2 rounded-full bg-red-400"
              : "w-2 h-2 rounded-full bg-slate-300";
      }
      if (statusText && message) statusText.textContent = message;
      if (lastTime) {
        lastTime.textContent = syncConfig.lastSyncedAt
          ? new Date(syncConfig.lastSyncedAt).toLocaleString("zh-CN", { hour12: false, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
          : "--";
      }
    }

    function showSyncError(msg, isSuccess = false) {
      const box = document.getElementById("syncErrorBox");
      if (!box) return;
      if (!msg) {
        box.classList.add("hidden");
        box.textContent = "";
      } else {
        box.className = isSuccess
          ? "text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 whitespace-pre-line leading-relaxed"
          : "text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-xl px-3 py-2 whitespace-pre-line leading-relaxed";
        box.textContent = msg;
        box.classList.remove("hidden");
      }
    }

    function readSyncModalInputs() {
      const tokEl = document.getElementById("syncTokenInput");
      const idEl = document.getElementById("syncGistIdInput");
      const autoEl = document.getElementById("syncAutoCheck");
      const cleanToken = sanitizeSyncToken(tokEl ? tokEl.value : syncConfig.token);
      const cleanGistId = sanitizeGistId(idEl ? idEl.value : syncConfig.gistId);
      syncConfig.token = cleanToken;
      syncConfig.gistId = cleanGistId;
      syncConfig.autoSync = Boolean(autoEl ? autoEl.checked : syncConfig.autoSync);
      if (tokEl && tokEl.value !== cleanToken) tokEl.value = cleanToken;
      if (idEl && idEl.value !== cleanGistId) idEl.value = cleanGistId;
      saveSyncConfig();
    }

    function populateSyncModal() {
      syncConfig.token = sanitizeSyncToken(syncConfig.token);
      syncConfig.gistId = sanitizeGistId(syncConfig.gistId);
      document.getElementById("syncTokenInput").value = syncConfig.token;
      document.getElementById("syncGistIdInput").value = syncConfig.gistId;
      document.getElementById("syncAutoCheck").checked = syncConfig.autoSync;
      showSyncError("");
      if (syncConfig.token && syncConfig.gistId) {
        setSyncIndicator("ok", "云同步已配置" + (syncConfig.autoSync ? "（自动同步已开启）" : "（手动模式）"));
      } else {
        setSyncIndicator("idle", "尚未配置云同步（当前仅本地保存）");
      }
    }

    function scheduleAutoPush() {
      if (autoSyncDebounce) clearTimeout(autoSyncDebounce);
      setSyncIndicator("busy", "正在自动上传云端...");
      autoSyncDebounce = setTimeout(() => {
        pushToCloud(true);
      }, 2200);
    }

    async function cloudFetchWithRetry(url, options, timeoutMs = 18000, retries = 1) {
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        throw new Error("当前平板/设备处于离线状态，请连接 Wi-Fi 或移动网络后重试。");
      }
      let lastErr = null;
      for (let attempt = 0; attempt <= retries; attempt++) {
        let controller = null;
        let timer = null;
        try {
          if (typeof AbortController !== "undefined") {
            controller = new AbortController();
            timer = setTimeout(() => {
              try { controller.abort(); } catch (_) {}
            }, timeoutMs);
          }
          const resp = await fetch(url, Object.assign({
            cache: "no-store",
            mode: "cors",
            credentials: "omit"
          }, options, controller ? { signal: controller.signal } : {}));
          if (timer) clearTimeout(timer);
          return resp;
        } catch (err) {
          if (timer) clearTimeout(timer);
          lastErr = err;
          const isAbort = err && err.name === "AbortError";
          if (attempt < retries) {
            await new Promise(r => setTimeout(r, isAbort ? 600 : 900));
            continue;
          }
        }
      }
      if (lastErr && lastErr.name === "AbortError") {
        throw new Error("连接 GitHub 云端超时（18秒）。国内直连 api.github.com 可能受网络波动影响，请切换网络或开启网络加速后重试。");
      }
      const rawMsg = String((lastErr && lastErr.message) || "");
      if (/ISO-8859-1|Invalid value|headers/i.test(rawMsg)) {
        throw new Error("Token 含有特殊不可见字符导致浏览器拒绝发送，请清空 Token 输入框后重新粘贴纯英文令牌。");
      }
      throw new Error("无法连接 GitHub API（api.github.com）。平板 Edge 请检查：① 当前网络是否能直连 GitHub；② Edge 隐私设置中的「跟踪防护」建议设为「平衡」而非「严格」；③ 请勿在无痕/隐私模式下拦截跨域请求。");
    }

    async function formatGithubHttpError(resp, actionLabel) {
      let detail = "";
      try {
        const j = await resp.json();
        if (j && j.message) detail = String(j.message);
      } catch (_) {}
      const scopes = (resp.headers && resp.headers.get && resp.headers.get("x-oauth-scopes")) || "";
      if (resp.status === 401) {
        return `HTTP 401（Token 无效或已过期）：请重新生成 GitHub Token（classic）并勾选 gist 权限。${detail ? " [" + detail + "]" : ""}`;
      }
      if (resp.status === 403) {
        if (/rate limit/i.test(detail)) {
          return `HTTP 403（请求过于频繁触发限流）：请稍等 1 分钟再试。`;
        }
        return `HTTP 403（无权限）：请确认 Token 已勾选 gist 权限${scopes ? "（当前权限：" + scopes + "）" : ""}。${detail ? " [" + detail + "]" : ""}`;
      }
      if (resp.status === 404) {
        return `HTTP 404（找不到存档或 Token 缺少 gist 权限）：请核对云端存档 ID 是否完整，并确认 Token 已勾选 gist 权限。`;
      }
      if (resp.status === 422) {
        return `HTTP 422（云端拒绝写入）：存档内容或参数异常${detail ? " [" + detail + "]" : ""}。`;
      }
      return `HTTP ${resp.status}（${actionLabel}失败）${detail ? "：" + detail : ""}`;
    }

    async function testCloudConnection() {
      readSyncModalInputs();
      showSyncError("");
      const tokErr = validateSyncTokenAscii(syncConfig.token);
      if (tokErr) {
        showSyncError(tokErr);
        showToast("请先填入正确的 GitHub Token");
        return;
      }
      setSyncIndicator("busy", "正在诊断云端连接...");
      try {
        const headers = {
          "Accept": "application/vnd.github+json",
          "Authorization": `Bearer ${syncConfig.token}`
        };
        const uResp = await cloudFetchWithRetry("https://api.github.com/user", { method: "GET", headers }, 15000, 1);
        if (!uResp.ok) {
          throw new Error(await formatGithubHttpError(uResp, "令牌验证"));
        }
        const uJson = await uResp.json();
        const scopes = (uResp.headers && uResp.headers.get && uResp.headers.get("x-oauth-scopes")) || "";
        const login = (uJson && uJson.login) ? uJson.login : "已认证账号";
        const hasGistScope = !scopes || /\bgist\b/i.test(scopes);
        let msg = `✅ 网络与 GitHub API 连通正常！\n账号：${login}`;
        if (scopes) msg += `\nToken 权限：${scopes}`;
        if (!hasGistScope) {
          msg += `\n⚠️ 警告：当前 Token 未包含 gist 权限，上传/拉取将会失败，请重新勾选 gist。`;
          setSyncIndicator("error", "Token 缺少 gist 权限");
          showSyncError(msg, false);
          return;
        }
        if (syncConfig.gistId) {
          const gResp = await cloudFetchWithRetry(
            `https://api.github.com/gists/${encodeURIComponent(syncConfig.gistId)}`,
            { method: "GET", headers },
            15000,
            1
          );
          if (!gResp.ok) {
            throw new Error(await formatGithubHttpError(gResp, "存档检查"));
          }
          const gJson = await gResp.json();
          const fObj = gJson && gJson.files && gJson.files["kaoyan28_sync.json"];
          if (fObj) {
            const kb = fObj.size ? (fObj.size / 1024).toFixed(1) + " KB" : "正常";
            msg += `\n存档 ID 验证通过：kaoyan28_sync.json（${kb}${fObj.truncated ? " · 大文件自动分流模式" : ""}）`;
          } else {
            msg += `\n⚠️ 存档 ID 可访问，但尚未包含 kaoyan28_sync.json，点「一键上传」即可初始化。`;
          }
        } else {
          msg += `\n当前未填存档 ID，点击「一键上传」将自动创建新私有存档。`;
        }
        setSyncIndicator("ok", "云端连接诊断通过");
        showSyncError(msg, true);
        showToast("云同步连接诊断通过！");
      } catch (err) {
        setSyncIndicator("error", "云端连接诊断失败");
        showSyncError("诊断失败：" + (err && err.message ? err.message : "网络异常"), false);
      }
    }

    async function pushToCloud(silent = false) {
      if (!silent) readSyncModalInputs();
      else {
        syncConfig.token = sanitizeSyncToken(syncConfig.token);
        syncConfig.gistId = sanitizeGistId(syncConfig.gistId);
      }
      if (!silent) showSyncError("");
      const tokErr = validateSyncTokenAscii(syncConfig.token);
      if (tokErr) {
        showSyncError(tokErr);
        if (!silent) showToast(tokErr);
        return;
      }
      if (window.__kaoyanSyncInFlight) {
        if (silent) { _syncPendingPush = true; return; }
        showToast("云同步正在进行中，请稍候...");
        return;
      }
      window.__kaoyanSyncInFlight = true;
      setSyncIndicator("busy", "正在上传到云端...");
      let examDay2Cfg = null;
      try {
        const rawD2 = localStorage.getItem("kaoyan28_exam_day2_v200");
        if (rawD2) examDay2Cfg = JSON.parse(rawD2);
      } catch (_) {}
      const contentObj = {
        app: "kaoyan28_tracker",
        version: 2,
        updatedAt: appState.updatedAt || new Date().toISOString(),
        data: {
          checkins: appState.checkins,
          exams: appState.exams,
          reviews: appState.reviews,
          mistakes: appState.mistakes,
          masteryMatrix: appState.masteryMatrix,
          scoreTargets: appState.scoreTargets,
          examDayPrep: appState.examDayPrep,
          customTasks: appState.customTasks,
          planMoves: appState.planMoves,
          dismissedConflicts: appState.dismissedConflicts || {},
          skippedTasks: appState.skippedTasks || {},
          restDays: appState.restDays || {},
          makeupPool: appState.makeupPool || [],
          signupChecks: appState.signupChecks || {},
          quickNotes: appState.quickNotes,
          examDay2Cfg: examDay2Cfg
        }
      };
      const body = {
        description: "28考研全周期打卡云同步存档（私有）",
        public: false,
        files: {
          "kaoyan28_sync.json": {
            content: JSON.stringify(contentObj)
          }
        }
      };
      try {
        const isUpdate = Boolean(syncConfig.gistId);
        const url = isUpdate
          ? `https://api.github.com/gists/${encodeURIComponent(syncConfig.gistId)}`
          : "https://api.github.com/gists";
        const resp = await cloudFetchWithRetry(url, {
          method: isUpdate ? "PATCH" : "POST",
          headers: {
            "Accept": "application/vnd.github+json",
            "Authorization": `Bearer ${syncConfig.token}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(body)
        }, 20000, 1);
        if (!resp.ok) {
          throw new Error(await formatGithubHttpError(resp, "上传"));
        }
        const resJson = await resp.json();
        if (resJson && resJson.id) {
          syncConfig.gistId = resJson.id;
          const idInput = document.getElementById("syncGistIdInput");
          if (idInput) idInput.value = resJson.id;
        }
        syncConfig.lastSyncedAt = new Date().toISOString();
        saveSyncConfig();
        setSyncIndicator("ok", "云端同步成功");
        if (typeof window.__v181RefreshBackupDot === "function") window.__v181RefreshBackupDot();
        if (!silent) showToast(isUpdate ? "已上传最新记录到云端！" : "已创建私有云端存档，请复制存档 ID 到另一台设备！");
      } catch (err) {
        setSyncIndicator("error", "云端上传失败");
        showSyncError("上传失败：" + (err && err.message ? err.message : "网络异常"));
        if (!silent) showToast("云端上传失败，详情见弹窗提示");
      } finally {
        window.__kaoyanSyncInFlight = false;
        if (_syncPendingPush) {
          _syncPendingPush = false;
          scheduleAutoPush();
        }
      }
    }

    async function pullFromCloud(silent = false) {
      if (!silent) readSyncModalInputs();
      else {
        syncConfig.token = sanitizeSyncToken(syncConfig.token);
        syncConfig.gistId = sanitizeGistId(syncConfig.gistId);
      }
      if (!silent) showSyncError("");
      const tokErr = validateSyncTokenAscii(syncConfig.token);
      if (tokErr || !syncConfig.gistId) {
        const msg = tokErr || "拉取云端需要同时填写 GitHub Token 和云端存档 ID。";
        showSyncError(msg);
        if (!silent) showToast(msg);
        return;
      }
      if (window.__kaoyanSyncInFlight) {
        if (!silent) showToast("云同步正在进行中，请稍候...");
        return;
      }
      window.__kaoyanSyncInFlight = true;
      _lastCloudPullTryAt = Date.now();
      setSyncIndicator("busy", "正在从云端拉取...");
      try {
        const url = `https://api.github.com/gists/${encodeURIComponent(syncConfig.gistId)}`;
        const resp = await cloudFetchWithRetry(url, {
          method: "GET",
          headers: {
            "Accept": "application/vnd.github+json",
            "Authorization": `Bearer ${syncConfig.token}`
          }
        }, 18000, 1);
        if (!resp.ok) {
          throw new Error(await formatGithubHttpError(resp, "拉取"));
        }
        const resJson = await resp.json();
        const fileObj = resJson && resJson.files && resJson.files["kaoyan28_sync.json"];
        if (!fileObj || (!fileObj.content && !fileObj.raw_url)) {
          throw new Error("云端存档中未找到 kaoyan28_sync.json 文件");
        }
        let rawContent = fileObj.content || "";
        if ((fileObj.truncated || !rawContent) && fileObj.raw_url) {
          const rawResp = await cloudFetchWithRetry(fileObj.raw_url, { method: "GET" }, 20000, 1);
          if (!rawResp.ok) {
            throw new Error(`拉取完整大文件存档失败（HTTP ${rawResp.status}）`);
          }
          rawContent = await rawResp.text();
        }
        const parsed = JSON.parse(rawContent);
        const cloudTime = parsed.updatedAt || "";
        // In silent on-load mode, only overwrite local if cloud is strictly newer
        if (silent && appState.updatedAt && cloudTime && cloudTime <= appState.updatedAt) {
          syncConfig.lastSyncedAt = new Date().toISOString();
          saveSyncConfig();
          setSyncIndicator("ok", "已是最新记录");
          return;
        }
        const src = parsed.data || parsed;
        appState.checkins = src.checkins || {};
        appState.exams = src.exams || {};
        appState.reviews = src.reviews || {};
        appState.mistakes = Array.isArray(src.mistakes) ? src.mistakes : [];
        if (src.masteryMatrix && typeof src.masteryMatrix === 'object') appState.masteryMatrix = src.masteryMatrix;
        if (src.scoreTargets && typeof src.scoreTargets === 'object') appState.scoreTargets = normalizeScoreTargets(src.scoreTargets);
        if (src.examDayPrep && typeof src.examDayPrep === 'object') appState.examDayPrep = normalizeExamDayPrep(src.examDayPrep);
        if (src.customTasks && typeof src.customTasks === 'object') appState.customTasks = src.customTasks;
        if (src.planMoves && typeof src.planMoves === 'object') appState.planMoves = src.planMoves;
        if (src.dismissedConflicts && typeof src.dismissedConflicts === 'object') appState.dismissedConflicts = src.dismissedConflicts;
        if (src.skippedTasks && typeof src.skippedTasks === 'object') appState.skippedTasks = src.skippedTasks;
        if (src.restDays && typeof src.restDays === 'object') appState.restDays = src.restDays;
        if (Array.isArray(src.makeupPool)) appState.makeupPool = src.makeupPool;
        if (src.signupChecks && typeof src.signupChecks === 'object') appState.signupChecks = src.signupChecks;
        if (src.quickNotes && typeof src.quickNotes === 'object') appState.quickNotes = src.quickNotes;
        if (src.examDay2Cfg && typeof src.examDay2Cfg === 'object') {
          try { localStorage.setItem("kaoyan28_exam_day2_v200", JSON.stringify(src.examDay2Cfg)); } catch (_) {}
        }
        v33ReapplyMoves();
        appState.updatedAt = cloudTime || new Date().toISOString();
        saveState(true);
        syncConfig.lastSyncedAt = new Date().toISOString();
        saveSyncConfig();
        setSyncIndicator("ok", "已从云端拉取最新记录");
        renderMiniCalendar();
        switchTab(appState.activeTab);
        showToast("已从云端同步最新打卡记录！");
      } catch (err) {
        setSyncIndicator("error", "云端拉取失败");
        showSyncError("拉取失败：" + (err && err.message ? err.message : "网络异常"));
        if (!silent) showToast("云端拉取失败，详情见弹窗提示");
      } finally {
        window.__kaoyanSyncInFlight = false;
      }
    }


    function bindCloudSyncAndBackupEvents() {
      const syncModalEl = document.getElementById("syncModal");
      document.getElementById("btnOpenSync").addEventListener("click", () => {
        populateSyncModal();
        syncModalEl.classList.remove("hidden");
        if (window.__v152RefreshIcons) window.__v152RefreshIcons(); else if (window.lucide) lucide.createIcons();
      });
      document.getElementById("btnCloseSyncModal").addEventListener("click", () => {
        readSyncModalInputs();
        syncModalEl.classList.add("hidden");
      });
      syncModalEl.addEventListener("click", (e) => {
        if (e.target === syncModalEl) {
          readSyncModalInputs();
          syncModalEl.classList.add("hidden");
        }
      });
      document.getElementById("btnToggleTokenVis").addEventListener("click", e => {
        const inp = document.getElementById("syncTokenInput");
        if (inp.type === "password") {
          inp.type = "text";
          e.target.textContent = "隐藏";
        } else {
          inp.type = "password";
          e.target.textContent = "显示";
        }
      });
      document.getElementById("btnCopyGistId").addEventListener("click", () => {
        const idVal = (document.getElementById("syncGistIdInput").value || "").trim();
        if (!idVal) { showToast("当前还没有存档 ID，请先点一次上传"); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(idVal).then(() => showToast("已复制云端存档 ID")).catch(() => fallbackCopy(idVal));
        } else {
          fallbackCopy(idVal);
        }
      });
      document.getElementById("syncAutoCheck").addEventListener("change", () => {
        readSyncModalInputs();
        showToast(syncConfig.autoSync ? "已开启自动云同步" : "已切换为手动云同步");
      });
      document.getElementById("btnSyncPush").addEventListener("click", () => pushToCloud(false));
      document.getElementById("btnSyncPull").addEventListener("click", () => pullFromCloud(false));
      const btnSyncTestEl = document.getElementById("btnSyncTest");
      if (btnSyncTestEl) btnSyncTestEl.addEventListener("click", () => testCloudConnection());

      // Backup Export & Import Modal
      document.getElementById("btnExportJson").addEventListener("click", exportBackupJson);
      const modal = document.getElementById("importModal");
      const errBox = document.getElementById("importErrorMsg");
      let _pendingImportParsed = null;
      const previewBox = document.getElementById("importPreviewBox");
      const previewContent = document.getElementById("importPreviewContent");
      const closeModal = () => {
        modal.classList.add("hidden");
        errBox.classList.add("hidden");
        if (previewBox) previewBox.classList.add("hidden");
        _pendingImportParsed = null;
        document.getElementById("importFileInput").value = "";
      };
      document.getElementById("importFileInput").addEventListener("change", ev => {
        errBox.classList.add("hidden");
        _pendingImportParsed = null;
        const file = ev.target.files && ev.target.files[0];
        if (!file) { if (previewBox) previewBox.classList.add("hidden"); return; }
        const reader = new FileReader();
        reader.onload = e => {
          try {
            const parsed = JSON.parse(e.target.result);
            const src = parsed.data || parsed;
            if (!src || typeof src !== "object") throw new Error("格式不正确");
            _pendingImportParsed = parsed;
            const cDays = src.checkins ? Object.keys(src.checkins).length : 0;
            const eCnt = src.exams ? Object.values(src.exams).reduce((acc, obj) => acc + (obj ? Object.keys(obj).length : 0), 0) : 0;
            const rDays = src.reviews ? Object.keys(src.reviews).length : 0;
            const mCnt = Array.isArray(src.mistakes) ? src.mistakes.length : 0;
            const fCnt = Array.isArray(parsed.idbFiles) ? parsed.idbFiles.length : 0;
            const exIdb = parsed.extraIdb && typeof parsed.extraIdb === "object" ? parsed.extraIdb : null;
            const exCnt = exIdb ? ((exIdb.kaoyan28_media_v149 || []).length + (exIdb.kaoyan28_freenote_db_v97 || []).length + (exIdb.kaoyan28_photos_v94 || []).length) : 0;
            const expTime = parsed.exportedAt ? new Date(parsed.exportedAt).toLocaleString("zh-CN") : "未知时间";
            if (previewContent) {
              previewContent.innerHTML = `导出时间：<strong>${escapeHtml(expTime)}</strong><br/>包含：<strong>${cDays}</strong> 天打卡 · <strong>${eCnt}</strong> 场考卷 · <strong>${rDays}</strong> 天复盘 · <strong>${mCnt}</strong> 道错题 · <strong>${fCnt}</strong> 份答题卡/PDF文件` + (exCnt > 0 ? ` · <strong>${exCnt}</strong> 项笔记/错题图片` : "");
            }
            if (previewBox) previewBox.classList.remove("hidden");
          } catch (err) {
            if (previewBox) previewBox.classList.add("hidden");
            errBox.textContent = "无法解析该文件，请确认是有效的备份 JSON。";
            errBox.classList.remove("hidden");
          }
        };
        reader.readAsText(file, "utf-8");
      });
      document.getElementById("btnOpenImport").addEventListener("click", () => modal.classList.remove("hidden"));
      document.getElementById("btnCloseImportModal").addEventListener("click", closeModal);
      document.getElementById("btnCancelImport").addEventListener("click", closeModal);
      document.getElementById("btnConfirmImport").addEventListener("click", () => {
        const fileInput = document.getElementById("importFileInput");
        if (!fileInput.files || !fileInput.files[0]) {
          errBox.textContent = "请先选择一个 JSON 备份文件。";
          errBox.classList.remove("hidden");
          return;
        }
        const reader = new FileReader();
        reader.onload = async ev => {
          try {
            const parsed = JSON.parse(ev.target.result);
            const src = parsed.data || parsed;
            if (!src || typeof src !== "object") throw new Error("格式不正确");
            const modeEl = document.querySelector('input[name="importMode"]:checked');
            const isMerge = modeEl ? modeEl.value === "merge" : true;
            if (isMerge) {
              // Merge checkins (keep done=true or newer)
              Object.entries(src.checkins || {}).forEach(([d, tasksObj]) => {
                if (!appState.checkins[d]) appState.checkins[d] = {};
                Object.entries(tasksObj || {}).forEach(([tid, ck]) => {
                  const cur = appState.checkins[d][tid];
                  if (!cur || (!cur.done && ck && ck.done) || ((ck && ck.doneAt || "") > (cur.doneAt || ""))) {
                    appState.checkins[d][tid] = Object.assign({}, cur || {}, ck || {});
                  }
                });
              });
              // Merge exams
              Object.entries(src.exams || {}).forEach(([d, exObj]) => {
                if (!appState.exams[d]) appState.exams[d] = {};
                Object.entries(exObj || {}).forEach(([sub, rec]) => {
                  if (!appState.exams[d][sub] || (rec && rec.score !== null && rec.score !== undefined && rec.score !== "")) {
                    appState.exams[d][sub] = Object.assign({}, appState.exams[d][sub] || {}, rec || {});
                  }
                });
              });
              // Merge reviews
              Object.entries(src.reviews || {}).forEach(([d, revObj]) => {
                appState.reviews[d] = Object.assign({}, appState.reviews[d] || {}, revObj || {});
              });
              // Merge mistakes (deduplicate by id)
              if (Array.isArray(src.mistakes)) {
                const seen = new Set(appState.mistakes.map(m => m && m.id).filter(Boolean));
                src.mistakes.forEach(m => {
                  if (m && (!m.id || !seen.has(m.id))) {
                    appState.mistakes.push(m);
                    if (m.id) seen.add(m.id);
                  }
                });
              }
              if (src.masteryMatrix && typeof src.masteryMatrix === "object") {
                appState.masteryMatrix = Object.assign({}, appState.masteryMatrix || {}, src.masteryMatrix);
              }
              if (src.scoreTargets && typeof src.scoreTargets === "object") {
                appState.scoreTargets = normalizeScoreTargets(src.scoreTargets);
              }
              if (src.examDayPrep && typeof src.examDayPrep === "object") {
                const inc = normalizeExamDayPrep(src.examDayPrep);
                const cur = normalizeExamDayPrep(appState.examDayPrep);
                appState.examDayPrep = {
                  checked: Object.assign({}, cur.checked, inc.checked),
                  customItems: [...cur.customItems, ...inc.customItems.filter(x => !cur.customItems.some(c => c.id === x.id))],
                  venue: cur.venue || inc.venue,
                  seat: cur.seat || inc.seat,
                  hotel: cur.hotel || inc.hotel,
                  route: cur.route || inc.route
                };
              }
              if (src.customTasks && typeof src.customTasks === "object") {
                if (!appState.customTasks) appState.customTasks = {};
                Object.entries(src.customTasks).forEach(([d, arr]) => {
                  if (!Array.isArray(arr)) return;
                  const curArr = Array.isArray(appState.customTasks[d]) ? appState.customTasks[d] : [];
                  const curIds = new Set(curArr.map(x => x.id));
                  appState.customTasks[d] = [...curArr, ...arr.filter(x => x && !curIds.has(x.id))];
                });
              }
              if (src.planMoves && typeof src.planMoves === "object") {
                if (!appState.planMoves) appState.planMoves = {};
                Object.entries(src.planMoves).forEach(([d, m]) => { if (m && typeof m === "object") appState.planMoves[d] = Object.assign({}, appState.planMoves[d], m); });
              }
              if (src.quickNotes && typeof src.quickNotes === "object") {
                if (!appState.quickNotes) appState.quickNotes = {};
                Object.assign(appState.quickNotes, src.quickNotes);
              }
              if (src.skippedTasks && typeof src.skippedTasks === "object") {
                appState.skippedTasks = Object.assign({}, appState.skippedTasks || {}, src.skippedTasks);
              }
              if (src.dismissedConflicts && typeof src.dismissedConflicts === "object") {
                appState.dismissedConflicts = Object.assign({}, appState.dismissedConflicts || {}, src.dismissedConflicts);
              }
              if (Array.isArray(src.shiftLogs)) {
                const curLogs = Array.isArray(appState.shiftLogs) ? appState.shiftLogs.slice() : [];
                const seenLogs = new Set(curLogs.map(x => JSON.stringify(x)));
                src.shiftLogs.forEach(x => { const s = JSON.stringify(x); if (!seenLogs.has(s)) { curLogs.push(x); seenLogs.add(s); } });
                appState.shiftLogs = curLogs;
              }
              if (src.signupChecks && typeof src.signupChecks === "object") {
                appState.signupChecks = Object.assign({}, appState.signupChecks || {}, src.signupChecks);
              }
              if (src.restDays && typeof src.restDays === "object") {
                appState.restDays = Object.assign({}, appState.restDays || {}, src.restDays);
              }
              if (Array.isArray(src.makeupPool)) {
                const cur = (appState.makeupPool || []).slice();
                const ids = new Set(cur.map(x => x && x.id));
                src.makeupPool.forEach(x => { if (x && x.id && !ids.has(x.id)) { cur.push(x); ids.add(x.id); } });
                appState.makeupPool = cur;
              }
            } else {
              appState.checkins = src.checkins || {};
              appState.exams = src.exams || {};
              appState.reviews = src.reviews || {};
              appState.mistakes = Array.isArray(src.mistakes) ? src.mistakes : [];
              if (src.masteryMatrix && typeof src.masteryMatrix === "object") appState.masteryMatrix = src.masteryMatrix;
              if (src.scoreTargets && typeof src.scoreTargets === "object") appState.scoreTargets = normalizeScoreTargets(src.scoreTargets);
              if (src.examDayPrep && typeof src.examDayPrep === "object") appState.examDayPrep = normalizeExamDayPrep(src.examDayPrep);
              appState.customTasks = (src.customTasks && typeof src.customTasks === "object") ? src.customTasks : {};
              appState.planMoves = (src.planMoves && typeof src.planMoves === "object") ? src.planMoves : {};
              appState.dismissedConflicts = (src.dismissedConflicts && typeof src.dismissedConflicts === "object") ? src.dismissedConflicts : {};
              appState.skippedTasks = (src.skippedTasks && typeof src.skippedTasks === "object") ? src.skippedTasks : {};
              appState.shiftLogs = Array.isArray(src.shiftLogs) ? src.shiftLogs : [];
              appState.restDays = (src.restDays && typeof src.restDays === "object") ? src.restDays : {};
              appState.makeupPool = Array.isArray(src.makeupPool) ? src.makeupPool : [];
              appState.signupChecks = (src.signupChecks && typeof src.signupChecks === "object") ? src.signupChecks : {};
              appState.quickNotes = (src.quickNotes && typeof src.quickNotes === "object") ? src.quickNotes : {};
            }
            v69LSRestore(src.ls, isMerge);
            if (src.examChecklist && typeof src.examChecklist === "object" && typeof examChecklistState !== "undefined") {
              Object.assign(examChecklistState, src.examChecklist);
              saveChecklistState();
            }
            saveState();
            v33ReapplyMoves();

            let restoredFilesCount = 0;
            if (Array.isArray(parsed.idbFiles) && parsed.idbFiles.length > 0) {
              try {
                restoredFilesCount = await putManyIndexedDBFiles(parsed.idbFiles);
              } catch (idbErr) {
                reportStorageError(idbErr, "恢复答题卡/PDF文件库");
              }
            }
            let restoredExtraCount = 0;
            if (parsed.extraIdb && typeof parsed.extraIdb === "object") {
              try {
                restoredExtraCount = await v181RestoreAllExtraIdb(parsed.extraIdb);
              } catch (idbErr2) {
                reportStorageError(idbErr2, "恢复自由笔记/错题图片库");
              }
            }
            closeModal();
            renderMiniCalendar();
            switchTab(appState.activeTab);
            showToast((restoredFilesCount > 0 || restoredExtraCount > 0)
              ? `已成功恢复打卡数据、${restoredFilesCount} 份答题卡/PDF 与 ${restoredExtraCount} 项笔记/错题图片！`
              : "备份数据已成功恢复！");
          } catch (err) {
            errBox.textContent = "JSON 文件解析失败，请确认是有效的备份文件。";
            errBox.classList.remove("hidden");
          }
        };
        reader.readAsText(fileInput.files[0], "utf-8");
      });
    }
