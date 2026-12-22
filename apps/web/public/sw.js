/* global self, caches */
// Makes the app installable and keeps its static files. No data is ever cached: API answers and
// pages always come from the network (TechSpec: no offline data).
const CACHE = 'teacherhub-static-v1';
const OFFLINE_PAGE = '/offline.html';
const PRECACHED = [OFFLINE_PAGE, '/icons/icon-192.png'];
// Build files are named after their content, so a cached one never goes stale.
const STATIC_PREFIXES = ['/_next/static/', '/icons/'];
const MAX_ENTRIES = 200;

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(PRECACHED);
}

async function dropOldCaches() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
}

async function trim(cache) {
  const keys = await cache.keys();
  const excess = keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES));
  await Promise.all(excess.map((key) => cache.delete(key)));
}

async function fromCacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    await trim(cache);
  }
  return response;
}

async function fromNetworkOrOfflinePage(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const offline = await caches.match(OFFLINE_PAGE);
    if (offline) return offline;
    throw error;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(dropOldCaches().then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(fromCacheFirst(request));
  } else if (request.mode === 'navigate') {
    event.respondWith(fromNetworkOrOfflinePage(request));
  }
});
