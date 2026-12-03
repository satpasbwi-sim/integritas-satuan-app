// Service worker: membuat aplikasi bisa dipasang di HP.
// - Aset aplikasi (same-origin): network-first dengan batas tunggu 3 detik agar sinyal macet (lie-fi) langsung
//   jatuh ke cache; respons 5xx juga jatuh ke cache.
// - Font Google: cache-first untuk file font (.woff2, fonts.gstatic.com) dan stale-while-revalidate untuk CSS
//   (fonts.googleapis.com) agar tampilan konsisten offline dan cepat.
// - Permintaan ke Apps Script (domain lain) tidak disentuh.
const CACHE = 'cw-pagi-v76';
const FONT_CACHE = 'cw-fonts';
const SHELL = ['./', 'index.html', 'pengaman.js', 'app.js', 'style.css', 'config.js', 'manifest.json', 'logo.png', 'icon-192.png', 'favicon.png', 'apple-touch-icon.png'];
const NET_TIMEOUT_MS = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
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

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const origin = new URL(req.url).origin;

  // Font Google (.woff2): cache-first (file immutable)
  if (origin === 'https://fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONT_CACHE).then((c) =>
        c.match(req).then((hit) => hit || fetch(req).then((res) => {
          if (res.ok) c.put(req, res.clone());
          return res;
        }))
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
            if (res.ok) c.put(req, res.clone());
            return res;
          }).catch(() => hit);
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
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        }
        if (res.status >= 500) {
          return dariCache(req).then((hit) => hit || res);
        }
        return res;
      })
      .catch(() => dariCache(req).then((hit) => hit || fetch(req)))
  );
});
