/* Offline application shell. Study resources cache only when opened. */
/* sw-release: 1.0-unify-1 */
importScripts("./app/core/cache-version.js");
const APP_CACHE = "kaoyan28-app-1.0-suzhi-1";
const STATIC_CACHE = "kaoyan28-assets-" + self.KAOYAN_CACHE_VERSION;

const SHELL = [
  "./index.html", "./manifest.json",
  "./app/styles/tokens.css", "./app/styles/layout.css", "./app/styles/components.css",
  "./app/main.js", "./app/core/cet.js", "./app/pages/cet.js",
  "./app/core/audio.js", "./app/core/auto-grade.js", "./app/core/cache-version.js", "./app/core/data-loader.js",
  "./app/core/effects.js", "./app/core/knowledge-trees.js", "./app/core/math-pretty.js",
  "./app/core/modal.js", "./app/core/services.js", "./app/core/storage.js", "./app/core/sync.js",
  "./app/core/timer.js", "./app/core/translate.js", "./app/core/utils.js", "./app/core/version.js",
  "./app/adapters/idb/idb-core.js", "./app/adapters/idb/grading-db.js", "./app/adapters/idb/image-db.js",
  "./app/adapters/idb/vault-repo.js", "./app/adapters/idb/freenote-repo.js",
  "./app/adapters/ls/ls-store.js", "./app/adapters/net/llm.js",
  "./app/domain/grading/types.js", "./app/domain/grading/rubric.js", "./app/domain/grading/scoring.js",
  "./app/domain/grading/engine.js", "./app/domain/grading/root-cause.js", "./app/domain/grading/merge.js",
  "./app/domain/grading/legacy.js", "./app/domain/grading/protocol.js",
  "./app/domain/math/normalize.js", "./app/domain/math/equiv.js",
  "./app/domain/score/model.js", "./app/domain/score/aggregate.js",
  "./app/domain/paper/catalog.js", "./app/domain/paper/context.js", "./app/domain/paper/answer-gate.js",
  "./app/domain/answer/model.js", "./app/domain/paper-image/pipeline.js",
  "./app/domain/archive/manifest.js", "./app/domain/sync/merge.js", "./app/domain/timer/engine.js",
  "./app/services/score-service.js", "./app/services/settings-service.js", "./app/services/answer-service.js",
  "./app/services/rubric-service.js", "./app/services/grading-service.js", "./app/services/attempt-service.js",
  "./app/services/archive-service.js", "./app/services/sync-service.js", "./app/services/search-service.js",
  "./app/ui/grading-modal.js",
  "./app/ui/suzhi-export.js",
  "./app/pages/ai-prompt.js", "./app/pages/calendar.js", "./app/pages/exams.js", "./app/pages/grading-center.js",
  "./app/pages/notes.js", "./app/pages/plotter.js", "./app/pages/practice.js",
  "./app/pages/resources.js", "./app/pages/retest.js", "./app/pages/subjects.js",
  "./app/pages/plan-calendar.js", "./app/pages/study-guide.js", "./app/pages/timer.js", "./app/pages/today.js", "./app/pages/vocab.js",
  "./assets/data/schedule-data.js", "./assets/data/exam-vault-meta.js",
  "./assets/data/vocabulary.json", "./assets/study/practice-index.json",
  "./assets/vendor/pdf.min.js", "./assets/vendor/pdf.worker.min.js",
  "./assets/vendor/lucide.min.js", "./assets/vendor/chart.umd.js"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(APP_CACHE).then(cache => cache.addAll(
    SHELL.map(path => new Request(new URL(path, self.location.href), { cache: "reload" }))
  )).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => /^kaoyan28-(?:app-|static-|assets-|v\d)/.test(key) && key !== APP_CACHE && key !== STATIC_CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (Date.now() >= Date.parse("2026-12-12T11:20:00+08:00") && url.pathname.includes("/assets/study/english/cet/")) {
    event.respondWith(new Response("Gone", { status: 410 }));
    return;
  }
  if (req.headers.has("Range") || req.destination === "audio" || /\.(?:mp3|aac|m4a|wav|ogg|opus|flac)$/i.test(url.pathname)) return;
  const isVersioned = url.searchParams.has("v");
  const isDataScript = /\/assets\/data\/.*\.js$/i.test(url.pathname);
  const asset = !isDataScript && (/\/assets\/vendor\//i.test(url.pathname) || /\.(?:png|jpg|jpeg|svg|webp|woff2?|ttf|pdf)$/i.test(url.pathname));
  event.respondWith((async () => {
    const cache = await caches.open(asset ? STATIC_CACHE : APP_CACHE);
    const lookupExact = async () => (await cache.match(req)) ||
      (asset ? await (await caches.open(APP_CACHE)).match(req) : null);
    const lookupFallback = async () => (await lookupExact()) ||
      (await cache.match(req, { ignoreSearch: true })) ||
      (asset ? await (await caches.open(APP_CACHE)).match(req, { ignoreSearch: true }) : null);
    if (asset) {
      const cached = isVersioned ? await lookupExact() : await lookupFallback();
      if (cached) return cached;
    }
    try {
      const response = await fetch(req, req.mode === "navigate" ? { signal: AbortSignal.timeout(3500) } : {});
      if (response.status === 200) {
        try { await cache.put(req, response.clone()); } catch {}
      }
      return response;
    } catch {
      return (await lookupFallback()) ||
        (req.mode === "navigate" && await cache.match("./index.html")) || Response.error();
    }
  })());
});
