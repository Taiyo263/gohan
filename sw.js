// アプリ本体を端末に保存して、2回目からは通信を待たずに開く。更新は裏で取りに行き、次に開いたときに反映する。
const SHELL = 'hc-shell-v2', IMG = 'hc-img', FONT = 'hc-font';
const EXTRA = ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.add(new Request('index.html', { cache: 'reload' }))   // 本体だけは必ず入れる
    .then(() => Promise.all(EXTRA.map((f) => c.add(f).catch(() => {}))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {   // 古い版の本体だけ消す（ほかの保存には触らない）
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf('hc-shell-') === 0 && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
function refresh(c, key, req) { return fetch(req).then((res) => (res.ok ? c.put(key, res.clone()).then(() => res) : res)); }
function trim(c, max, drop) { return c.keys().then((ks) => (ks.length > max ? Promise.all(ks.slice(0, drop).map((k) => c.delete(k))) : null)).catch(() => {}); }
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (/\.(bin|ver)$/.test(u.pathname) || u.pathname.indexOf('/_dev/') >= 0 || u.searchParams.has('fresh')) return;   // 索引と写真、新しい版の本体（?fresh=）は、アプリが自分で取りに行く
    const page = r.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname);
    const key = page ? 'index.html' : r;
    e.respondWith(caches.open(SHELL).then((c) => c.match(key, { ignoreSearch: true }).then((hit) => {
      const net = refresh(c, key, page ? new Request('index.html', { cache: 'no-cache' }) : r);
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net.catch(() => new Response('オフラインです。電波のある所で、もう一度ひらいてね', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
    })));
    return;
  }
  if (u.hostname === 'healsio.s3.ap-northeast-1.amazonaws.com') {   // 料理の写真は、一度見たものを端末に残す（多くなったら古いものから消す）
    e.respondWith(caches.open(IMG).then((c) => c.match(r).then((hit) => hit || fetch(r).then((res) => {
      if (res.ok || res.type === 'opaque') e.waitUntil(c.put(r, res.clone()).then(() => trim(c, 700, 100)).catch(() => {}));
      return res;
    }))));
    return;
  }
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT).then((c) => c.match(r).then((hit) => {
      const net = fetch(r).then((res) => { if (res.ok || res.type === 'opaque') return c.put(r, res.clone()).then(() => res); return res; });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    })));
  }
});
