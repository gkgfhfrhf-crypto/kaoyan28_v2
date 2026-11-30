/* 28考研打卡 · 极速分层离线 Service Worker (v181：全自动无感刷新 + 0ms版本化缓存 + 大题库独立缓存) */
const APP_CACHE = "kaoyan28-app-v202";
const STATIC_CACHE = "kaoyan28-static-v10";

// 大体积静态库与稳定数据集：独立永久缓存，更新小版本时绝不重复下载（schedule-data.js 移出静态永久库，随 APP_CACHE 实时更新）
const STATIC_RE = /\/(?:exam-vault|knowledge-data|signal-pages|pdf\.worker\.min|pdf\.min|math|vocab-data|lucide\.min|chart\.umd)\.js$|\.(?:png|jpg|jpeg|svg|webp|woff2?|ttf|pdf)$/i;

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

async function notifyAppUpdated() {
  try {
    const cs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of cs) c.postMessage({ type: "APP_UPDATED" });
  } catch (_) {}
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isNav = req.mode === "navigate";
  const isStatic = STATIC_RE.test(url.pathname);
  const isVersioned = url.searchParams.has("v");
  const targetCacheName = isStatic ? STATIC_CACHE : APP_CACHE;

  event.respondWith(
    caches.open(targetCacheName).then(async (cache) => {
      // 1. 页面导航 (index.html)：0ms 缓存秒开 + 后台静默比对更新并通知页面自动刷新
      if (isNav) {
        const navHit = (await cache.match(req, { ignoreSearch: true })) || (await cache.match("./index.html"));
        if (navHit) {
          event.waitUntil(
            fetch(req, { cache: "no-cache" }).then(async (res) => {
              if (res && res.status === 200 && (res.type === "basic" || res.type === "cors")) {
                const oldTag = navHit.headers.get("etag") || navHit.headers.get("last-modified") || navHit.headers.get("content-length") || "";
                const newTag = res.headers.get("etag") || res.headers.get("last-modified") || res.headers.get("content-length") || "";
                await cache.put("./index.html", res.clone()).catch(() => {});
                if (oldTag && newTag && oldTag !== newTag) {
                  await notifyAppUpdated();
                }
              }
            }).catch(() => {})
          );
          return navHit;
        }
        try {
          const net = await fetch(req);
          if (net && net.status === 200 && (net.type === "basic" || net.type === "cors")) {
            cache.put("./index.html", net.clone()).catch(() => {});
          }
          return net;
        } catch (e) {
          return (await cache.match("./index.html")) || Response.error();
        }
      }

      // 2. 静态大库 & 带 ?v= 版本号的资源：精确命中即 0ms 返回；回源时加 no-cache 防止命中浏览器旧 HTTP 磁盘缓存
      if (isStatic || isVersioned) {
        const exactHit = await cache.match(req);
        if (exactHit) return exactHit;
        try {
          const net = await fetch(req, { cache: "no-cache" });
          if (net && net.status === 200 && (net.type === "basic" || net.type === "cors")) {
            cache.put(req, net.clone()).catch(() => {});
          }
          return net;
        } catch (e) {
          const fallbackHit = await cache.match(req, { ignoreSearch: true });
          return fallbackHit || Response.error();
        }
      }

      // 3. 其他同源小文件（manifest.json 等）：缓存优先，后台轻刷新
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) {
        event.waitUntil(
          fetch(req).then((res) => {
            if (res && res.status === 200 && (res.type === "basic" || res.type === "cors")) {
              cache.put(req, res.clone()).catch(() => {});
            }
          }).catch(() => {})
        );
        return hit;
      }

      try {
        const net = await fetch(req);
        if (net && net.status === 200 && (net.type === "basic" || net.type === "cors")) {
          cache.put(req, net.clone()).catch(() => {});
        }
        return net;
      } catch (e) {
        return Response.error();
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
