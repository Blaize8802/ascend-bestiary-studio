/* ASCEND Bestiary Studio — offline support.
   Network-first: always prefers the server copy when online (so updates land on
   refresh); falls back to the cache only when the network fails. Bump CACHE on
   deploy to drop every old asset. */
const CACHE = "ascend-shell-v1";
const SHELL = ["./", "./index.html", "./css/tailwind.css", "./css/styles.css", "./css/fonts.css", "./js/app.js", "./js/data.js", "./js/rules.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(keys => {
      const old = keys.filter(k => k !== CACHE);
      return Promise.all(old.map(k => caches.delete(k))).then(() => old.length > 0);
    }).then(updated => {
      if (!updated) return;
      return self.clients.matchAll().then(cs => cs.forEach(c => { try { c.postMessage({ type: "ascend-updated" }); } catch (e) {} }));
    }).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});
