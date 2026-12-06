/* 28考研全周期打卡 · 顶栏独立「自由笔记」工作台（离线持久化存储） */
import { esc, uid } from "../core/utils.js";
import { showToast } from "../core/modal.js";

const DB_NAME = "kaoyan28_freenote_db_v97";
const STORE = "notebooks";

function openNoteDb() {
  return new Promise((res, rej) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}

export async function getAllNotes() {
  try {
    const db = await openNoteDb();
    return await new Promise(res => {
      const r = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      r.onsuccess = () => { db.close(); res(r.result || []); };
      r.onerror = () => { db.close(); res([]); };
    });
  } catch (_) { return []; }
}

export async function putNote(nb) {
  const db = await openNoteDb();
  return new Promise(res => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(nb);
    tx.oncomplete = () => { db.close(); res(true); };
    tx.onerror = () => { db.close(); res(false); };
  });
}

async function deleteNote(id) {
  const db = await openNoteDb();
  return new Promise(res => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); res(true); };
    tx.onerror = () => { db.close(); res(false); };
  });
}

let activeId = null;
let autoSaveTimer = null;
let pendingFlush = null;

export async function flushPendingNoteSave() {
  if (autoSaveTimer) { clearTimeout(autoSaveTimer); autoSaveTimer = null; }
  if (typeof pendingFlush === "function") {
    const fn = pendingFlush;
    pendingFlush = null;
    await fn();
  }
}

export async function renderNotesPage(host) {
  await flushPendingNoteSave();
  const books = await getAllNotes();
  books.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (!activeId && books.length) activeId = books[0].id;
  const cur = books.find(b => b.id === activeId) || null;

  host.innerHTML = `
    <div class="grid-2 notes-workspace" style="align-items:stretch;min-height:calc(100dvh - 104px)">
      <div class="card" style="padding:12px;display:flex;flex-direction:column">
        <div class="card-hd" style="margin-bottom:8px">
          <strong style="font-size:13.5px">📓 我的笔记本 (${books.length})</strong>
          <button id="btnNewNote" type="button" class="btn sm pri">+ 新建</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;flex:1;overflow-y:auto">
          ${books.length ? books.map(b => `
            <button type="button" class="btn sm ${b.id === cur?.id ? "pri" : ""}" style="justify-content:flex-start" data-pick-nb="${esc(b.id)}">${esc(b.title || "未命名笔记")}</button>
          `).join("") : `<div class="card-sub">暂无笔记，点「+ 新建」开始记录。</div>`}
        </div>
      </div>

      <div class="card" style="display:flex;flex-direction:column">
        ${cur ? `
          <div class="card-hd">
            <input id="inpNbTitle" class="input" style="font-weight:800;font-size:15px;flex:1" value="${esc(cur.title || "")}" />
            <div style="display:flex;gap:6px;flex-shrink:0;align-items:center">
              <span id="nbSaveStatus" class="card-sub tabular" style="font-size:11.5px">实时自动保存</span>
              <button id="btnSaveNb" type="button" class="btn sm pri">💾 保存</button>
              <button id="btnDelNb" type="button" class="btn sm danger">🗑️ 删除</button>
            </div>
          </div>
          <textarea id="inpNbBody" class="textarea" style="flex:1;min-height:420px" placeholder="自由记录公式推导、错题总结或灵感（输入即自动保存）…">${esc(cur.text || (cur.pages?.[0]?.text || ""))}</textarea>
        ` : `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--text-muted);font-size:14px">
          <span>暂无选中的笔记本</span>
          <button id="btnNewNoteEmpty" type="button" class="btn pri">+ 新建第一本笔记</button>
        </div>`}
      </div>
    </div>
  `;

  const saveCurrentSilent = async () => {
    if (!cur) return;
    const titleEl = host.querySelector("#inpNbTitle");
    const bodyEl = host.querySelector("#inpNbBody");
    if (!titleEl || !bodyEl) return;
    cur.title = titleEl.value.trim() || "未命名笔记";
    cur.text = bodyEl.value;
    cur.updatedAt = Date.now();
    await putNote(cur);
    const listBtn = host.querySelector(`[data-pick-nb="${CSS.escape(cur.id)}"]`);
    if (listBtn) listBtn.textContent = cur.title;
    const st = host.querySelector("#nbSaveStatus");
    if (st) {
      const d = new Date();
      const pad = n => String(n).padStart(2, "0");
      st.textContent = `已自动保存 ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }
  };

  const scheduleAutoSave = () => {
    if (!cur) return;
    const st = host.querySelector("#nbSaveStatus");
    if (st) st.textContent = "保存中…";
    pendingFlush = saveCurrentSilent;
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => {
      autoSaveTimer = null;
      pendingFlush = null;
      saveCurrentSilent();
    }, 300);
  };

  host.querySelector("#inpNbTitle")?.addEventListener("input", scheduleAutoSave);
  host.querySelector("#inpNbBody")?.addEventListener("input", scheduleAutoSave);
  host.querySelector("#inpNbTitle")?.addEventListener("blur", () => flushPendingNoteSave());
  host.querySelector("#inpNbBody")?.addEventListener("blur", () => flushPendingNoteSave());

  const createNew = async () => {
    await flushPendingNoteSave();
    const nb = { id: uid("fn"), title: "新笔记 " + new Date().toLocaleDateString("zh-CN"), subject: "general", text: "", pages: [{ id: uid("pg"), text: "" }], updatedAt: Date.now() };
    await putNote(nb);
    activeId = nb.id;
    renderNotesPage(host);
  };
  host.querySelector("#btnNewNote").addEventListener("click", createNew);
  host.querySelector("#btnNewNoteEmpty")?.addEventListener("click", createNew);
  host.querySelectorAll("[data-pick-nb]").forEach(b => b.addEventListener("click", async () => {
    await flushPendingNoteSave();
    activeId = b.dataset.pickNb;
    renderNotesPage(host);
  }));
  host.querySelector("#btnSaveNb")?.addEventListener("click", async () => {
    if (!cur) return;
    if (autoSaveTimer) { clearTimeout(autoSaveTimer); autoSaveTimer = null; }
    pendingFlush = null;
    await saveCurrentSilent();
    showToast("笔记已保存至本机 IndexedDB");
    renderNotesPage(host);
  });
  host.querySelector("#btnDelNb")?.addEventListener("click", async () => {
    if (!cur || !confirm(`确认删除笔记本「${cur.title || "未命名笔记"}」？`)) return;
    if (autoSaveTimer) { clearTimeout(autoSaveTimer); autoSaveTimer = null; }
    pendingFlush = null;
    await deleteNote(cur.id);
    activeId = null;
    showToast("已删除笔记本");
    renderNotesPage(host);
  });
}
