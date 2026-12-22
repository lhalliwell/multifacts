/* BearFacts Service Worker — bump CACHE_VERSION whenever you deploy new code or rewards */
const CACHE_VERSION = 'bearfacts-v13';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/srs.js',
  './js/storage.js',
  './js/rewards.js',
  './js/bear.js',
  './js/audio.js',
  './js/confetti.js',
  './rewards/catalog.json',
  './rewards/media/sticker-jong-bear.svg',
  './rewards/media/sticker-abuelo-owl.svg',
  './rewards/media/sticker-grand-penguin.svg',
  './rewards/media/sticker-gizmo.svg',
  './rewards/media/sticker-paradise.svg',
  './icons/icon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) =>
      Promise.allSettled(APP_SHELL.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // Never intercept Range requests or video/audio files — iOS Safari requires
  // native 206 Partial Content handling for <video> playback.
  if (req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\.(mp4|mov|webm|m4v|mp3|m4a)$/i.test(url.pathname)) return;

  // Network-first for HTML, JS, CSS, and rewards catalog so updates apply immediately when online
  // (falls back to cache when offline!)
  const isFreshFirst =
    req.mode === 'navigate' ||
    url.pathname.endsWith('catalog.json') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css');

  if (isFreshFirst) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Stale-while-revalidate for JS, CSS, icons, and reward images
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
