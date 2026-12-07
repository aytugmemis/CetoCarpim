'use strict';

const cachePrefix = 'carpim-atolyesi-';
const cacheName = cachePrefix + 'v5';
const appFiles = [
  './', './index.html', './style.css?v=5', './app.js?v=5', './manifest.webmanifest',
  './carpim-atolyesi-hero.webp', './carpim-atolyesi-ince-kol.webp', './carpim-atolyesi-kuvvet-kolu.webp',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(appFiles)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== cacheName)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(new URL('./', self.registration.scope))));
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(request)) || fetch(request);
  })());
});
