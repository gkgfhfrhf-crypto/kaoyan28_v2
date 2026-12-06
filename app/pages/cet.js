import { openPracticeItem } from "./practice.js";
import { cetExpired, isCetItem } from "../core/cet.js";
import { idbDelete, idbGetAll, lsGet, lsSet, rebuildScheduleIndex, store } from "../core/storage.js";
import { openPdfReader } from "../core/modal.js";
import { esc } from "../core/utils.js";

const CATEGORIES = [
  ["listening", "听力"], ["reading", "阅读"], ["writing", "作文模板"], ["other", "词汇、翻译与预测"]
];
const CET_PATH = "/assets/study/english/cet/";
let expiredApplied = false;
let catalogPromise;

export function getCetCatalog() {
  if (cetExpired()) return Promise.resolve([]);
  if (!catalogPromise) {
    catalogPromise = fetch("./assets/study/english/cet/catalog.json")
      .then(result => result.ok ? result.json() : [])
      .then(items => Array.isArray(items) ? items : [])
      .catch(() => []);
  }
  return catalogPromise;
}

export async function expireCet() {
  if (!cetExpired() || expiredApplied) return false;
  expiredApplied = true;
  rebuildScheduleIndex();
  let changed = false;
  for (const map of [store.state.checkins, store.state.exams]) {
    for (const row of Object.values(map)) {
      if (row && Object.hasOwn(row, "cet4_exam")) {
        delete row.cet4_exam;
        changed = true;
      }
    }
  }
  const examKey = "exam::2026-12-12__cet4_exam";
  if (Object.hasOwn(store.state.exams, examKey)) {
    delete store.state.exams[examKey];
    changed = true;
  }
  if (changed) store.save(true);
  window.dispatchEvent(new Event("cet-expired"));
  const records = await idbGetAll("practice_files");
  const cetRecords = records.filter(isCetItem);
  const ids = new Set(cetRecords.map(item => item.id));
  const belongs = id => /^cet-/.test(id) || ids.has(id);
  for (const name of ["kaoyan28_practice_done_v2", "kaoyan28_pdf_progress_v2"]) {
    const old = lsGet(name, {});
    const clean = Object.fromEntries(Object.entries(old).filter(([id]) => !belongs(id.replace(/^practice::/, "").split("::")[0])));
    if (Object.keys(clean).length !== Object.keys(old).length) lsSet(name, clean);
  }
  await Promise.allSettled([
    ...cetRecords.map(item => idbDelete("practice_files", item.id)),
    idbGetAll("pdf_notes").then(notes => Promise.allSettled(notes
      .filter(note => belongs(String(note.key).replace(/^(?:scratch|ink)::(?:practice::)?/, "").split("::")[0]))
      .map(note => idbDelete("pdf_notes", note.key)))),
    (async () => {
      if (!("caches" in window)) return;
      for (const name of (await caches.keys()).filter(value => /^kaoyan28-/.test(value))) {
        const cache = await caches.open(name);
        for (const req of await cache.keys()) {
          if (new URL(req.url).pathname.includes(CET_PATH)) await cache.delete(req);
        }
      }
    })()
  ]);
  return true;
}

export async function renderCetPage(host) {
  if (cetExpired()) return;
  const [original, stored] = await Promise.all([
    getCetCatalog(),
    idbGetAll("practice_files")
  ]);
  const items = [...original, ...stored.filter(isCetItem).map(item => ({ ...item, category: "other", local: true }))];
  if (!host.isConnected || cetExpired()) return;
  host.innerHTML = `<section class="card tone-amber">
    <h2 class="card-title">四级英语</h2>
    <p class="card-sub">四级笔试结束后，本专区及其练习缓存自动清理。</p>
    <div class="pill-tabs" aria-label="四级资料分类">
      ${CATEGORIES.map(([cat,label]) => `<button class="pill-tab" data-cet-tab="${cat}" type="button">${label}</button>`).join("")}
    </div>
    <div id="cetItems" class="task-list" style="margin-top:12px"></div></section>`;
  const render = cat => {
    host.querySelectorAll("[data-cet-tab]").forEach(button => button.classList.toggle("is-active", button.dataset.cetTab === cat));
    host.querySelector("#cetItems").innerHTML = items.filter(item => item.category === cat).map(item => `
      <div class="task-card"><div class="row" style="flex-wrap:wrap;justify-content:space-between">
        <strong>${esc(item.title)}</strong>
        <div class="row" style="flex-wrap:wrap">
          <button class="btn sm pri" type="button" data-cet-open="${esc(item.id)}">${item.audio ? "打开听力练习" : "打开资料"}</button>
        </div></div>
        ${item.audio && !item.matched ? '<p class="card-sub">原题和原文已按套拆分。音频与原题对应关系待核对。</p>' : ""}
      </div>`).join("") || '<p class="card-sub">此分类暂无资料。</p>';
  };
  host.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || cetExpired()) return;
    if (button.dataset.cetTab) return render(button.dataset.cetTab);
    const item = items.find(entry => entry.id === button.dataset.cetOpen);
    if (!item) return;
    if (item.local) return openPracticeItem(item);
    openPdfReader({ src: item.pdf, title: item.title, pdfKey: `cet-${item.id}`, cetStudy: item });
  });
  render("listening");
}
