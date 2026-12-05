/* 28考研全周期打卡 · 西大844 (v1.0.0) 分层离线 Service Worker */
const APP_CACHE = "kaoyan28-v1.0.0";
const STATIC_CACHE = "kaoyan28-assets-v1.0.0";

// 大体积静态库与稳定离线资源（独立长期缓存，减少小版本更新流量）
const STATIC_RE = /\/(?:exam-vault(?:-meta|-sealed)?|knowledge-data|signal-pages|plotter-data|pdf\.worker\.min|pdf\.min|math|lucide\.min|chart\.umd)\.js$|\/6026[^/]*\.json$|\.(?:png|jpg|jpeg|svg|webp|woff2?|ttf|pdf)$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((k) => k !== APP_CACHE && k !== STATIC_CACHE)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // HTML 入口：网络优先，离线回退缓存
  if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(APP_CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
    );
    return;
  }

  // 大体积静态资源：缓存优先 + 后台补齐
  if (STATIC_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(req, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
            return res;
          });
        })
      )
    );
    return;
  }

  // 应用代码与样式：网络优先（确保新版本立刻生效），离线自动回退缓存
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(APP_CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
