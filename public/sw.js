const CACHE_NAME = "lastminute-static-v1";
const APP_PATH = "/";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const response = await fetch(APP_PATH, { cache: "no-store" });
        if (response.ok) await cache.put(APP_PATH, response);
      } catch {
        // First installation may happen without a network response.
      }
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      await Promise.all(keys.filter((key) => key.startsWith("lastminute-static-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
      await self.clients.claim();
    }),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" && url.pathname === APP_PATH) {
    event.respondWith(
      fetch(request).then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(APP_PATH, response.clone());
        }
        return response;
      }).catch(async () => {
        const cached = await caches.match(APP_PATH);
        return cached ?? new Response("You are offline. Reconnect to load LastMinute.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }),
    );
    return;
  }

  const isPublicAsset =
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/images/maama/") ||
    url.pathname.startsWith("/_next/static/");
  if (!isPublicAsset) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    }),
  );
});
