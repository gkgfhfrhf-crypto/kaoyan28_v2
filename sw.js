/* 28考研打卡 · 极速分层离线 Service Worker (v176：安装0阻塞秒激活 + 静态大库永久缓存 + 容错写入) */
const APP_CACHE = "kaoyan28-app-v177";
const STATIC_CACHE = "kaoyan28-static-v1";

// Heavy libraries & datasets (>200KB): cached lazily on first use into permanent STATIC_CACHE (never re-downloaded on app updates!)
const STATIC_RE = /\/(?:signal-pages|pdf\.worker\.min|pdf\.min|math|vocab-data|lucide\.min|chart\.umd)\.js$|\.(?:png|jpg|jpeg|svg|webp|woff2?|pdf)$/i;

// Install activates IMMEDIATELY (<50ms) without downloading 10MB of heavy libraries!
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

  const isStatic = STATIC_RE.test(url.pathname);
  const targetCacheName = isStatic ? STATIC_CACHE : APP_CACHE;

  event.respondWith(
    caches.open(targetCacheName).then(async (cache) => {
      const hit = (await cache.match(req, { ignoreSearch: true })) ||
                  (req.mode === "navigate" ? await cache.match("./index.html") : null);

      if (hit) {
        // Heavy static files: pure Cache-First (0ms, zero background network traffic)
        // App files: serve 0ms from cache, revalidate quietly in background for next open
        if (!isStatic) {
          event.waitUntil(
            fetch(req).then((res) => {
              if (res && res.status === 200 && (res.type === "basic" || res.type === "cors")) cache.put(req, res.clone()).catch(() => {});
            }).catch(() => {})
          );
        }
        return hit;
      }

      try {
        const net = await fetch(req);
        if (net && net.status === 200 && (net.type === "basic" || net.type === "cors")) cache.put(req, net.clone()).catch(() => {});
        return net;
      } catch (e) {
        return (req.mode === "navigate" ? await cache.match("./index.html") : null) || Response.error();
      }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
      for (const c of cs) { if ("focus" in c) return c.focus(); }
      return self.clients.openWindow("./");
    })
  );
});
