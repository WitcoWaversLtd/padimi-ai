const CACHE_NAME = "padimi-v1";
const essentialUrls = [
  "/",
  "/api/health",
  "web/src/styles.css",
  "apps/business-workspace/src/workspace.css",
  "apps/admin-centre/src/admin.css",
  "web/src/PublicSite.jsx",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(essentialUrls);
    })
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      return fetch(event.request).then((networkResponse) => {
        return networkResponse;
      });
    })
  );
});