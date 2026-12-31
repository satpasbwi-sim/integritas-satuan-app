// Service worker: membuat aplikasi bisa dipasang di HP.
// - Aset aplikasi (same-origin): network-first dengan batas tunggu 3 detik agar sinyal macet (lie-fi) langsung
//   jatuh ke cache; respons 5xx juga jatuh ke cache.
// - Font Google: cache-first untuk file font (.woff2, fonts.gstatic.com) dan stale-while-revalidate untuk CSS
//   (fonts.googleapis.com) agar tampilan konsisten offline dan cepat.
// - Permintaan ke Apps Script (domain lain) tidak disentuh.
const CACHE = 'cw-pagi-v80';
const FONT_CACHE = 'cw-fonts';
const SHELL = ['./', 'index.html', 'pengaman.js', 'app.js', 'style.css', 'config.js', 'manifest.json', 'logo.png', 'icon-192.png', 'favicon.png', 'apple-touch-icon.png'];
const NET_TIMEOUT_MS = 3000;

self.addEventListener('install', (e) => {
  // cache: 'reload' = ambil dari server, bukan salinan lama browser (GitHub Pages mengizinkan salinan disimpan 10 menit)
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    // 'cw-id' = cadangan ID HP (app.js), 'cw-fonts' = cache font Google; tidak ikut dihapus saat ganti versi
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'cw-id' && k !== FONT_CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

// ketuk notifikasi pengingat: tampilkan aplikasi yang sudah terbuka, atau buka di tab yang diingatkan
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const tab = e.notification.data && e.notification.data.tab;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const ada = list.find((c) => 'focus' in c);
    return ada ? ada.focus() : self.clients.openWindow('./' + (tab === 'lapor' || tab === 'ceklok' ? '?tab=' + tab : ''));
  }));
});

function dariCache(req) {
  return caches.open(CACHE).then((c) =>
    c.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      if (req.mode === 'navigate') {
        return c.match('index.html', { ignoreSearch: true }).then((idx) => idx || c.match('./'));
      }
      return undefined;
    })
  );
}

function fetchDenganBatas(req, ms) {
  if (typeof AbortController === 'undefined') return fetch(req, { cache: 'no-cache' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(req, { cache: 'no-cache', signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

function simpanKeCache(e, nama, kunci, res) {
  const copy = res.clone();
  e.waitUntil(caches.open(nama).then((c) => c.put(kunci, copy)).catch(() => {}));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const origin = new URL(req.url).origin;

  // Font Google (.woff2): cache-first (file immutable)
  if (origin === 'https://fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONT_CACHE).then((c) =>
        c.match(req).then((hit) => hit || fetch(req).then((res) => {
          if (res.ok) simpanKeCache(e, FONT_CACHE, req, res);
          return res;
        }).catch(() => Response.error()))
      )
    );
    return;
  }

  // CSS Font Google: stale-while-revalidate
  if (origin === 'https://fonts.googleapis.com') {
    e.respondWith(
      caches.open(FONT_CACHE).then((c) =>
        c.match(req).then((hit) => {
          const segar = fetch(req).then((res) => {
            if (res.ok) simpanKeCache(e, FONT_CACHE, req, res);
            return res;
          }).catch(() => hit || new Response('', { status: 503 }));
          return hit || segar;
        })
      )
    );
    return;
  }

  if (origin !== self.location.origin) return;
  e.respondWith(
    fetchDenganBatas(req, NET_TIMEOUT_MS)
      .then((res) => {
        if (res.ok) {
          // respons redirect pada navigasi bisa gagal di Chromium/Safari; normalkan cache navigasi ke index.html
          if (!res.redirected) {
            simpanKeCache(e, CACHE, req.mode === 'navigate' ? 'index.html' : req, res);
            return res;
          }
          if (req.mode === 'navigate') {
            return new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers });
          }
          return res;
        }
        if (res.status >= 500) {
          return dariCache(req).then((hit) => hit || res);
        }
        return res;
      })
      .catch(() => dariCache(req).then((hit) => hit || Response.error()))
  );
});
