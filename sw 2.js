/* ==========================================================================
   FINORA · sw.js
   Service Worker — cache do App Shell, estratégia Stale-While-Revalidate
   ========================================================================== */

const CACHE_NAME = 'finora-cache-v1';

const APP_SHELL = [
  './finora.html',
  './db.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

/* -------------------- Instalação -------------------- */

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

/* -------------------- Ativação (limpar caches antigos) -------------------- */

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

/* -------------------- Fetch — Stale While Revalidate -------------------- */

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Somente lidar com requisições GET do próprio app shell.
  if (request.method !== 'GET') return;

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) => (
      cache.match(request).then((cachedResponse) => {
        const networkFetch = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(request, networkResponse.clone());
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        // Retorna cache imediatamente se existir; caso contrário aguarda a rede.
        return cachedResponse || networkFetch;
      })
    ))
  );
});
