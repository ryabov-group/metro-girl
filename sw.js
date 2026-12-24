const CACHE_NAME = 'metro-girl-v8.2';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './img/hero-home.png',
  './img/hero-training.png',
  './img/hero-reference.png',
  './img/hero-exam.png',
  './img/hero-emergency.png',
  './img/hero-achievements.png',
  './img/splash-metro-girl.png',
  './img/splash-metro-girl-mobile.jpg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url))))
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Google Sheets и внешние запросы всегда идут напрямую в сеть
  if (url.origin !== self.location.origin) {
    return;
  }

  // Для HTML / навигации — Network First (всегда свежая версия при наличии сети, офлайн — из кэша)
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Для иконок и манифеста — тоже Network First, чтобы новая иконка подхватывалась сразу
  if (
    url.pathname.endsWith('icon-192.png') ||
    url.pathname.endsWith('icon-512.png') ||
    url.pathname.endsWith('apple-touch-icon.png') ||
    url.pathname.endsWith('icon.svg') ||
    url.pathname.endsWith('manifest.json')
  ) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Для остальной статики (картинки, баннеры) — Stale-While-Revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
