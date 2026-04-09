/**
 * ZEDU Service Worker
 *
 * Implements:
 *  1. Cache-first strategy for static assets (reduces data usage in Zambia)
 *  2. Network-first with offline fallback for API calls
 *  3. Background Sync – notifies the client to flush the outbox when online
 */

importScripts(
  "https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js"
);

const { precaching, routing, strategies, backgroundSync } = workbox;

// ---- Pre-cache app shell ----
precaching.precacheAndRoute(self.__WB_MANIFEST || []);

// ---- Static assets: cache first (save bandwidth) ----
routing.registerRoute(
  ({ request }) =>
    request.destination === "style" ||
    request.destination === "script" ||
    request.destination === "image",
  new strategies.CacheFirst({
    cacheName: "zedu-static-v1",
  })
);

// ---- API routes: network first, fall back to cache ----
routing.registerRoute(
  ({ url }) => url.pathname.startsWith("/api/"),
  new strategies.NetworkFirst({
    cacheName: "zedu-api-v1",
  })
);

// ---- Background Sync ----
self.addEventListener("sync", (event) => {
  if (event.tag === "zedu-outbox-sync") {
    event.waitUntil(
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) =>
          client.postMessage({ type: "BACKGROUND_SYNC" })
        );
      })
    );
  }
});

// ---- Connectivity detection ----
self.addEventListener("fetch", (event) => {
  if (!navigator.onLine) return;
  // When back online, trigger sync
  event.waitUntil(
    self.clients.matchAll().then((clients) => {
      clients.forEach((client) =>
        client.postMessage({ type: "BACKGROUND_SYNC" })
      );
    })
  );
});
