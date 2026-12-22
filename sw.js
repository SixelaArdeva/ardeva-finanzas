/* ARDEVA Service Worker · P0 offline-first
   - Pre-cachea assets propios.
   - Bypass TOTAL a red para Firebase/Google Identity (nunca cachear auth/firestore).
   - Mismo origen: Network-First con fallback a caché (actualizaciones de GH Pages + offline).
   - CDNs (Tailwind, Google Fonts): Stale-While-Revalidate. */

const CACHE_NAME = 'ardeva-v7.4';
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon.svg',
  './css/ardeva.css',
  './css/animations.css',
  './js/custom-select.js',
  './js/version.js',
  './js/motion.js',
  './js/charts-motion.js',
  './js/council.js',
];

const NEVER_CACHE = [
  'googleapis.com',
  'firebase',
  'gstatic.com',
  'identitytoolkit',
  'securetoken',
  'accounts.google.com',
];

const CDN_STALE_REVALIDATE = [
  'cdn.tailwindcss.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Bypass estricto: auth, Firestore y CDNs de Google nunca se cachean
  if (NEVER_CACHE.some((frag) => url.href.includes(frag))) return;

  // Mismo origen: Network-First, fallback a caché
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // CDNs de estilos: Stale-While-Revalidate
  if (CDN_STALE_REVALIDATE.some((frag) => url.href.includes(frag))) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
  }
});
