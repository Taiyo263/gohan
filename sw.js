// アプリ本体を端末に保存して、2回目からは通信を待たずに開く。更新は裏で取りに行き、次に開いたときに反映する。
const SHELL = 'hc-shell-v1', IMG = 'hc-img', FONT = 'hc-font';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => [SHELL, IMG, FONT].indexOf(k) < 0).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
function swr(e, name, opt) {
  e.respondWith(caches.open(name).then((c) => c.match(e.request, opt).then((hit) => {
    const net = fetch(e.request).then((res) => { if (res.ok || res.type === 'opaque') c.put(e.request, res.clone()); return res; }).catch(() => hit);
    if (hit) { e.waitUntil(net); return hit; }
    return net;
  })));
}
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) { if (/data\.(bin|ver)$/.test(u.pathname) || u.pathname.indexOf('/_dev/') >= 0) return; swr(e, SHELL, { ignoreSearch: true }); return; }
  if (u.hostname === 'healsio.s3.ap-northeast-1.amazonaws.com') {   // 料理の写真は、一度見たものを端末に残す
    e.respondWith(caches.open(IMG).then((c) => c.match(r).then((hit) => hit || fetch(r).then((res) => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
    return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') swr(e, FONT);
});
