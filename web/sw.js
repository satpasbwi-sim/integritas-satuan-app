// Service worker: membuat aplikasi bisa dipasang di HP.
// Network-first dengan batas tunggu 3 detik agar sinyal macet (lie-fi) langsung jatuh ke cache;
// respons 5xx juga jatuh ke cache. Permintaan ke Apps Script (domain lain) tidak disentuh.
const CACHE = 'cw-pagi-v74';
const SHELL = ['./', 'index.html', 'pengaman.js', 'app.js', 'style.css', 'config.js', 'manifest.json', 'logo.png', 'icon-192.png', 'favicon.png', 'apple-touch-icon.png'];
const NET_TIMEOUT_MS = 3000;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    // 'cw-id' = cadangan ID HP (app.js), tidak ikut dihapus saat ganti versi
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'cw-id').map((k) => caches.delete(k))))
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
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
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
