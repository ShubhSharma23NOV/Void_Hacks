const CACHE_NAME = 'learn-cache-v3';
const FILES_TO_CACHE = [
  '/src/index.html',
  '/src/css/styles.css',
  '/src/js/app.js',
  '/src/js/idb.js',
  '/src/js/offline-sync.js',
  '/src/js/sw-register.js',
  '/src/dashboard.html',
  '/src/community.html',
  '/public/manifest.json',
  '/public/sample-data/lessons.json',
  '/public/sample-data/quizzes.json'
];

self.addEventListener('install', evt => {
  evt.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(FILES_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', evt => {
  evt.waitUntil(
    caches.keys().then(keyList => {
      return Promise.all(keyList.map(key => {
        if (key !== CACHE_NAME) {
          return caches.delete(key);
        }
      }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', evt => {
  if (!evt.request.url.startsWith(self.location.origin)) {
    return;
  }

  evt.respondWith(
    caches.match(evt.request).then(cached => {
      if (cached) return cached;
      const url = new URL(evt.request.url);
      const isPublicJson = url.pathname.startsWith('/public/sample-data/');
      return fetch(evt.request).then(resp => {
        if (!resp || resp.status !== 200) return resp;
        const copy = resp.clone();
        if (isPublicJson) {
          caches.open(CACHE_NAME).then(cache => cache.put(evt.request, copy));
        }
        return resp;
      }).catch(() => {
        if (isPublicJson) {
          return caches.match(evt.request);
        }
        return new Response('offline');
      });
    })
  );
});
