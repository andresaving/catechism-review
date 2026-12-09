// cache-first so the app works offline once opened
const C = "catekids-13";
const FILES = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png"];
const M = "wsc-music-1"; // songs survive app updates
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"}))))); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== M).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.indexOf("/music/") >= 0) { e.respondWith(music(e.request)); return; }
  e.respondWith(fetch(e.request).then(r => { if (r.status === 200) { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); } return r; }).catch(() => caches.match(e.request, {ignoreSearch: true})));
});
// songs: cache only the full 200 file, then answer Range requests (iOS audio) by slicing it
async function music(req) {
  const c = await caches.open(M), key = req.url;
  let full = await c.match(key);
  if (!full) {
    const r = await fetch(key);
    if (r.status !== 200) return r;
    await c.put(key, r.clone()); full = r;
  }
  const range = req.headers.get("range");
  if (!range) return full;
  const buf = await full.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : buf.byteLength - 1;
  if (!m[1] && m[2]) { a = Math.max(0, buf.byteLength - +m[2]); b = buf.byteLength - 1; }
  b = Math.min(b, buf.byteLength - 1);
  if (a > b) return new Response(null, {status: 416, headers: {"Content-Range": "bytes */" + buf.byteLength}});
  return new Response(buf.slice(a, b + 1), {status: 206, headers: {"Content-Type": full.headers.get("Content-Type") || "audio/mp4", "Content-Range": `bytes ${a}-${b}/${buf.byteLength}`, "Content-Length": String(b - a + 1), "Accept-Ranges": "bytes"}});
}
