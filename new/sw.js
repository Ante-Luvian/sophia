/* offline reading: every page and every file of text a reader has opened is kept, and given back when there is no
   connection; with one, the site's own copy is always fetched first, so nothing kept is ever shown out of date */
const CACHE = "sophia-v3";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || !(u.origin === location.origin || u.hostname === "ante-luvian.github.io")) return;
  // (the pages and their scripts asked of the server each time, never taken stale from the browser's cache)
  const fresh = r.mode === "navigate" || /\.(html|js|css)$/.test(u.pathname) || u.pathname.endsWith("/");
  const get = r.mode === "navigate" ? fetch(r.url, { cache: "no-cache", credentials: "same-origin" }) : fresh ? fetch(r, { cache: "no-cache" }) : fetch(r);
  e.respondWith(get.then(res => {
    if (res.ok && (res.type === "basic" || res.type === "cors")) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: r.mode === "navigate" }).then(m => m || Response.error())));
});
