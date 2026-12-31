// Gündoğdu Technologies — GND Platform V12 Safe Service Worker
// Network-first for HTML & manifests so automatic Web updates always take effect.
// Never force-caches large game bundles (.pck/.wasm/.part*).
const CACHE = "gnd-platform-phase3-polarity12";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("gnd-platform-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith(".pck") || url.pathname.endsWith(".wasm") || url.pathname.includes(".part")) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
