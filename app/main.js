import { idbGetAll } from "./core/storage.js";
import { cetExpired, CET_END, isCetItem } from "./core/cet.js";
import { expireCet, getCetCatalog, renderCetPage } from "./pages/cet.js";
import { APP_BUILD_TAG, RELEASE_ID } from "./core/version.js";
/* 28考研全周期打卡 · 主入口与路由调度器 */
import { daysUntil, downloadText, esc, EXAM_DATE, todayIso } from "./core/utils.js";
import { computeOverviewStats, getEffectiveTasks, lsGet, lsSet, RETEST_STATE_KEY, SCHEDULE_DAYS, store, THEME_KEY } from "./core/storage.js";
import { openModal, showToast } from "./core/modal.js";
import { openAutoGradeModal } from "./core/auto-grade.js";
import { exportLocalBackup, initAutoSync, openImportBackupModal, openImportPlanModal, openSyncModal } from "./core/sync.js";
import { timerEngine } from "./core/timer.js";
import { applyParticlesState, mountGlobalParticles, mountTopbarParticles, openExamCountdownFullscreen, toggleParticles } from "./core/effects.js";

import { renderTodayPage } from "./pages/today.js";
import { closePracticeMedia, listAllPracticeItems, openPracticeItem, renderPracticePage } from "./pages/practice.js";
import { renderVocabPage } from "./pages/vocab.js";
import { renderResourcesPage } from "./pages/resources.js";
import { renderSubjectPage } from "./pages/subjects.js";
import { clearExamFocus, focusExamRoute, renderExtExamsPage, renderStandardExamsPage } from "./pages/exams.js";
import { renderTimerPage } from "./pages/timer.js";
import { renderCalendarPage } from "./pages/calendar.js";
import { isRetestLocked, openRetestLockedModal, renderRetestPage } from "./pages/retest.js";
import { flushPendingNoteSave, renderNotesPage } from "./pages/notes.js";
import { renderPlotterPage } from "./pages/plotter.js";

let currentMode = "checkin"; // checkin | plotter | notes
let currentRoute = "today";

let currentView = document.getElementById("mainView");
const workspace = document.querySelector(".workspace");
const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");

function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", Boolean(dark));
  document.documentElement.classList.toggle("dark-mode", Boolean(dark));
  lsSet(THEME_KEY, Boolean(dark));
}
applyTheme(lsGet(THEME_KEY, false));

// 启动全局星尘粒子 + 原版顶栏星尘粒子
mountGlobalParticles();
mountTopbarParticles(document.getElementById("mainTopbar"));
applyParticlesState();
if (window.lucide && typeof window.lucide.createIcons === "function") {
  window.lucide.createIcons();
}

async function refreshBadges() {
  const cd = document.getElementById("topCountdownText");
  if (cd) cd.textContent = `距28初试 ${daysUntil(EXAM_DATE)} 天`;
  const dot = document.getElementById("syncStatusDot");
  if (dot) {
    let hasSync = false;
    try { const cfg = JSON.parse(localStorage.getItem("kaoyan28_sync_cfg_v1") || "null"); hasSync = Boolean(cfg && cfg.token && cfg.gistId); } catch {}
    dot.classList.toggle("is-synced", hasSync);
  }
  // 实时更新今日打卡进度 & 四科进度侧边栏徽章
  const curDate = store.state.selectedDate;
  const curTasks = getEffectiveTasks(curDate);
  const ck = store.state.checkins[curDate] || {};
  const todayDone = curTasks.filter(t => ck[t.id]?.done).length;
  const todayPct = curTasks.length ? Math.round((todayDone / curTasks.length) * 100) : 0;
  const tpEl = document.getElementById("badgeTodayPct");
  if (tpEl) tpEl.textContent = `${todayPct}%`;

  const ovStats = computeOverviewStats();
  for (const sid of ["math", "signal", "english", "politics"]) {
    const el = document.getElementById(`badgeSub_${sid}`);
    if (el) {
      const tot = ovStats.subTotal[sid] || 0;
      const dn = ovStats.subDays[sid] || 0;
      el.textContent = `${tot ? Math.round((dn / tot) * 100) : 0}%`;
    }
  }

  const list = await listAllPracticeItems();
  const pb = document.getElementById("badgePracticeCnt");
  if (pb) pb.textContent = String(list.length);

  const rb = document.getElementById("badgeRetest");
  if (rb) {
    if (isRetestLocked()) {
      rb.textContent = "初试后";
    } else {
      const rst = lsGet(RETEST_STATE_KEY, { chapters: {} });
      const doneCh = Object.values(rst.chapters || {}).filter(Boolean).length;
      rb.textContent = `${doneCh}/18`;
    }
  }
}
store.subscribe(() => refreshBadges());

function renderCurrent() {
  const mainView = currentView.cloneNode(false);
  currentView.replaceWith(mainView);
  currentView = mainView;
  window.scrollTo({ top: 0, behavior: "smooth" });
  renderView(mainView).catch(() => {
    if (mainView.isConnected) mainView.textContent = "此页面暂时无法加载，请重新打开后重试。";
  });
}

async function renderView(mainView) {

  if (currentMode === "plotter") {
    workspace.classList.add("is-full");
    document.body.setAttribute("data-subject-theme", "");
    document.body.setAttribute("data-route-theme", "plotter");
    await renderPlotterPage(mainView);
    return;
  }
  if (currentMode === "notes") {
    workspace.classList.add("is-full");
    document.body.setAttribute("data-subject-theme", "");
    document.body.setAttribute("data-route-theme", "notes");
    await renderNotesPage(mainView);
    return;
  }

  workspace.classList.remove("is-full");
  document.body.setAttribute("data-subject-theme", currentRoute.startsWith("subject:") ? currentRoute.split(":")[1] : "");
  document.body.setAttribute("data-route-theme", currentRoute.startsWith("subject:") ? "" : currentRoute);
  if (currentRoute === "today") await renderTodayPage(mainView, navigate);
  else if (currentRoute === "vocab") await renderVocabPage(mainView);
  else if (currentRoute === "cet") await renderCetPage(mainView);
  else if (currentRoute === "practice") await renderPracticePage(mainView, refreshBadges);
  else if (currentRoute.startsWith("subject:")) await renderSubjectPage(mainView, currentRoute.split(":")[1], navigate);
  else if (currentRoute === "exams") renderStandardExamsPage(mainView, navigate);
  else if (currentRoute === "ext-exams") renderExtExamsPage(mainView, navigate);
  else if (currentRoute === "timer") renderTimerPage(mainView, navigate);
  else if (currentRoute === "resources") await renderResourcesPage(mainView, navigate);
  else if (currentRoute === "calendar") renderCalendarPage(mainView, navigate);
  else if (currentRoute === "retest") renderRetestPage(mainView, navigate);
  refreshBadges();
}

export function navigate(route, opts = {}) {
  if (route === "cet" && cetExpired()) route = "today";
  if (route === "retest" && isRetestLocked()) {
    sidebar.classList.remove("is-open");
    sidebarBackdrop.classList.add("hidden");
    openRetestLockedModal();
    return;
  }
  flushPendingNoteSave();
  closePracticeMedia();
  if (!opts.keepExamFocus) clearExamFocus(route);
  currentMode = "checkin";
  currentRoute = route;
  document.querySelectorAll(".mode-btn").forEach(b => b.classList.toggle("is-active", b.dataset.mode === "checkin"));
  document.querySelectorAll("[data-route]").forEach(b => b.classList.toggle("is-active", b.dataset.route === route));
  sidebar.classList.remove("is-open");
  sidebarBackdrop.classList.add("hidden");
  renderCurrent();
}

function setMode(mode) {
  flushPendingNoteSave();
  closePracticeMedia();
  currentMode = mode;
  document.querySelectorAll(".mode-btn").forEach(b => b.classList.toggle("is-active", b.dataset.mode === mode));
  renderCurrent();
}

// 顶栏模式与导航事件
document.querySelectorAll(".mode-btn").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
document.querySelectorAll("[data-route]").forEach(b => b.addEventListener("click", () => navigate(b.dataset.route)));
const brandHome = document.getElementById("btnBrandHome");
brandHome.addEventListener("click", () => navigate("today"));
brandHome.addEventListener("keydown", e => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate("today"); }
});
document.getElementById("miniTimerPill").addEventListener("click", () => navigate("timer"));
document.getElementById("btnThemeToggle").addEventListener("click", () => applyTheme(!document.documentElement.classList.contains("dark")));

document.getElementById("btnToggleSidebar").addEventListener("click", () => {
  sidebar.classList.toggle("is-open");
  sidebarBackdrop.classList.toggle("hidden", !sidebar.classList.contains("is-open"));
});
sidebarBackdrop.addEventListener("click", () => {
  sidebar.classList.remove("is-open");
  sidebarBackdrop.classList.add("hidden");
});

// 设置下拉菜单
const settingsBtn = document.getElementById("btnSettingsMenu");
const settingsMenu = document.getElementById("settingsDropdown");
document.querySelectorAll("[data-app-version]").forEach(el => { el.textContent = APP_BUILD_TAG; });
function setSettingsOpen(open) {
  settingsMenu.classList.toggle("hidden", !open);
  settingsBtn.setAttribute("aria-expanded", String(open));
}
settingsBtn.addEventListener("click", e => {
  e.stopPropagation();
  setSettingsOpen(settingsMenu.classList.contains("hidden"));
});
document.addEventListener("click", e => {
  if (!settingsMenu.contains(e.target)) setSettingsOpen(false);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !settingsMenu.classList.contains("hidden")) {
    setSettingsOpen(false);
    settingsBtn.focus();
  }
});
settingsMenu.addEventListener("click", e => {
  const act = e.target.closest("[data-action]")?.dataset.action;
  if (!act) return;
  setSettingsOpen(false);
  settingsBtn.focus();
  if (act === "open-sync") openSyncModal(renderCurrent);
  else if (act === "export-backup") exportLocalBackup();
  else if (act === "import-backup") openImportBackupModal(renderCurrent);
  else if (act === "export-plan-all") {
    downloadText(`28考研全周期安排_${todayIso()}.json`, JSON.stringify(SCHEDULE_DAYS, null, 2));
    showToast("已导出全部 391 天安排");
  } else if (act === "export-plan-from-today") {
    const t = todayIso();
    downloadText(`28考研安排_今日起_${t}.json`, JSON.stringify(SCHEDULE_DAYS.filter(d => d.date >= t), null, 2));
    showToast("已导出今日起精简安排");
  } else if (act === "import-plan") {
    openImportPlanModal(renderCurrent);
  } else if (act === "toggle-particles") {
    const on = toggleParticles();
    showToast(on ? "✨ 已开启星尘粒子特效" : "已切换省电模式（关闭星尘粒子特效）");
  }
});

// 分屏速记草稿板
const splitBtn = document.getElementById("btnSplitPane");
const splitDrawer = document.getElementById("splitDrawer");
const splitNotes = document.getElementById("splitNotesArea");
if (splitNotes) {
  splitNotes.value = lsGet("kaoyan28_v2_split_notes", "");
  splitNotes.addEventListener("input", () => lsSet("kaoyan28_v2_split_notes", splitNotes.value));
}
function toggleSplit(force) {
  const open = typeof force === "boolean" ? force : splitDrawer.classList.contains("hidden");
  splitDrawer.classList.toggle("hidden", !open);
  workspace.classList.toggle("has-split", open);
  splitBtn.classList.toggle("is-active", open);
}
splitBtn.addEventListener("click", () => toggleSplit());
document.getElementById("btnSplitClose").addEventListener("click", () => toggleSplit(false));
document.getElementById("btnSplitClear").addEventListener("click", () => {
  if (!splitNotes.value || confirm("清空分屏速记草稿内容？")) {
    splitNotes.value = "";
    lsSet("kaoyan28_v2_split_notes", "");
  }
});

// 全局搜索 (Ctrl+K)
function openGlobalSearch() {
  let prac = [];
  openModal({
    title: "🔍 全局搜索（课表 / 自由练习库 / 考卷）",
    wide: true,
    bodyHtml: `
      <input id="inpGs" class="input" style="width:100%;margin-bottom:10px" placeholder="输入关键词搜索…" autofocus />
      <div id="gsHits" class="task-list" style="max-height:360px;overflow-y:auto"></div>
    `,
    onMount(wrap, close) {
      const inp = wrap.querySelector("#inpGs");
      const box = wrap.querySelector("#gsHits");
      const run = () => {
        const q = inp.value.trim().toLowerCase();
        if (!q) { box.innerHTML = `<div class="card-sub">请输入关键词…</div>`; return; }
        const hits = [];
        for (const p of prac) {
          if ((p.title + p.name).toLowerCase().includes(q)) hits.push({ tag: "自由练习库", title: p.title, fn: () => openPracticeItem(p) });
        }
        for (const meta of Object.values(window.__EXAM_VAULT_META__ || {})) {
          if (!String(meta.key).startsWith("ext-")) continue;
          if (`${meta.code} ${meta.title} ${meta.examYear || ""}`.toLowerCase().includes(q)) {
            hits.push({ tag: "考卷拓展库", title: meta.title, fn: () => navigate(focusExamRoute(meta.key), { keepExamFocus: true }) });
          }
        }
        for (const d of SCHEDULE_DAYS) {
          for (const t of d.tasks) {
            if ((t.title + t.detail).toLowerCase().includes(q)) {
              if (t.is_exam) {
                hits.push({ tag: "排期考卷", title: t.title, fn: () => navigate(focusExamRoute(t.vault_orig_key || `${d.date}__${t.id}`), { keepExamFocus: true }) });
              } else {
                hits.push({ tag: d.date, title: t.title, fn: () => { store.setDate(d.date); navigate("today"); } });
              }
            }
          }
          if (hits.length >= 30) break;
        }
        box.innerHTML = hits.length ? hits.slice(0, 30).map((h, i) => `
          <button type="button" class="btn sm" style="justify-content:space-between" data-gshit="${i}">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.title)}</span>
            <span class="badge">${esc(h.tag)}</span>
          </button>
        `).join("") : `<div class="card-sub">未找到匹配结果</div>`;
        box.querySelectorAll("[data-gshit]").forEach(b => b.addEventListener("click", () => {
          close();
          hits[Number(b.dataset.gshit)].fn();
        }));
      };
      inp.addEventListener("input", run);
      inp.focus({ preventScroll: true });
      run();
      listAllPracticeItems().then(items => {
        prac = items;
        if (wrap.isConnected) run();
      });
    }
  });
}
document.getElementById("btnTopAutoGrade").addEventListener("click", () => openAutoGradeModal());
document.getElementById("topCountdownPill").addEventListener("click", () => openExamCountdownFullscreen());
document.getElementById("btnGlobalSearch").addEventListener("click", openGlobalSearch);
document.addEventListener("keydown", e => {
  if (!document.querySelector("#modalRoot > :last-child, .fs-cd-overlay:not(.hidden)") &&
      (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openGlobalSearch(); }
});

window.addEventListener("kaoyan28:timer-done", e => {
  const d = e.detail || {};
  const label = typeof d === "string" ? d : (d.label || "计时结束");
  if (d.autoDone && d.focusTask?.date && d.focusTask?.id) {
    store.toggleTask(d.focusTask.date, d.focusTask.id, true);
    showToast(`⏱️ 计时完成：${label}（已自动勾选完成）`);
    if (currentRoute === "today") renderCurrent();
  } else {
    showToast(`⏱️ 计时完成：${label}`);
  }
});
timerEngine.syncMiniPill();
const cetNav = document.getElementById("navCetEnglish");
const cleanCet = () => {
  if (!cetExpired()) return;
  cetNav.classList.add("hidden");
  expireCet().catch(() => {});
};
window.addEventListener("cet-expired", () => {
  if (currentRoute === "cet") navigate("today");
  else if (currentMode === "checkin") renderCurrent();
});
if (!cetExpired()) {
  Promise.all([getCetCatalog(), idbGetAll("practice_files")]).then(([catalog, local]) => {
    if (!cetExpired() && (catalog.length || local.some(isCetItem))) cetNav.classList.remove("hidden");
  });
  setTimeout(cleanCet, CET_END - Date.now());
} else cleanCet();
document.addEventListener("visibilitychange", cleanCet);
initAutoSync(renderCurrent);
renderCurrent();

// 跨标签页状态实时同步 + 跨零点自动更新日期与倒计时
window.addEventListener("storage", e => {
  if (e.key && e.key.startsWith("kaoyan28_")) {
    store.reloadFromStorage();
    renderCurrent();
  }
});
let lastRealToday = todayIso();
setInterval(() => {
  const nowDay = todayIso();
  if (nowDay !== lastRealToday) {
    lastRealToday = nowDay;
    refreshBadges();
    if (currentRoute === "today") renderCurrent();
  }
}, 60000);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || swReloading) return;
      swReloading = true;
      showToast("✨ 检测到新版本，正在自动更新页面…", 1800);
      setTimeout(() => window.location.reload(), 600);
    });
    navigator.serviceWorker.register("./sw.js?v=" + RELEASE_ID).then(reg => {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update().catch(() => {});
      });
    }).catch(() => {});
  });
}
