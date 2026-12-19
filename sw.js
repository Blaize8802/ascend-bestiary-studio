/* ASCEND Bestiary Studio — offline support.
   Network-first: prefer fresh server assets while online; serve the last successful
   response from this versioned shell cache when offline. Keep this list in sync with
   index.html and the local fonts referenced by css/fonts.css. */
const CACHE = "ascend-shell-v19";
const SHELL = [
  "./", "./index.html", "./simulator.html",
  "./css/tailwind.css", "./css/fonts.css", "./css/styles.css", "./css/simulator.css",
  "./fonts/cinzel-600.woff2", "./fonts/cinzel-700.woff2", "./fonts/cinzel-800.woff2",
  "./fonts/inter-400.woff2", "./fonts/inter-500.woff2", "./fonts/inter-600.woff2", "./fonts/inter-700.woff2",
  "./js/data/creatures.js", "./js/data/evolutions.js", "./js/data/skills.js",
  "./js/data/equipment.js", "./js/data/training_definitions.js", "./js/data/regions.js", "./js/data/titles.js", "./js/data/schemas.js",
  "./js/prompts.js", "./js/i18n.js", "./js/rules.js", "./js/battle.js", "./js/simulation/core.js", "./js/simulation/world.js", "./js/simulation/ecology.js", "./js/simulation/resources.js", "./js/simulation/operations.js", "./js/simulation/operations-ui.js", "./js/simulation/navigation.js", "./js/simulation/perception.js", "./js/simulation/survival.js", "./js/simulation/behavior.js", "./js/simulation/environment.js", "./js/simulation/population.js", "./js/simulation/runtime.js", "./js/simulation/persistence.js", "./js/simulation/editor.js", "./js/simulation/species-manager.js", "./js/app.js"
];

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
