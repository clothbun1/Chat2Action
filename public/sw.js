const SHELL_CACHE = 'chat2action-shell-v6';
const SHARE_TARGET_CACHE = 'chat2action-share-target-v1';
const STATIC_ASSETS = [
  '/',
  '/theme-init.js',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

const PRECACHE_MANIFEST = self.__WB_MANIFEST || [];

self.addEventListener('install', (event) => {
  const manifestUrls = PRECACHE_MANIFEST.map((entry) =>
    typeof entry === 'string' ? entry : entry.url,
  ).filter(Boolean);
  const urlsToCache = Array.from(new Set([...STATIC_ASSETS, ...manifestUrls]));

  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.allSettled(
          urlsToCache.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined),
          ),
        ),
      )
      .then(() => {
        if (typeof self.skipWaiting === 'function') {
          return self.skipWaiting();
        }
      }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== SHELL_CACHE && key !== SHARE_TARGET_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => {
        const swGlobal = /** @type {any} */ (self);
        if (swGlobal.clients && typeof swGlobal.clients.claim === 'function') {
          return swGlobal.clients.claim();
        }
      }),
  );
});

self.addEventListener('fetch', (event) => {
  const fetchEvent = /** @type {any} */ (event);
  const request = fetchEvent.request;
  const url = new URL(request.url);

  // 0. Crawler, API & Vite dev bypass: never intercept robots.txt, sitemap.xml, manifests, /api/*, or Vite dev module paths
  if (
    url.pathname === '/robots.txt' ||
    url.pathname === '/sitemap.xml' ||
    url.pathname === '/manifest.json' ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // 1. Intercept incoming POST requests from Android / Chrome Web Share Target
  if (request.method === 'POST' && url.pathname === '/share-target') {
    fetchEvent.respondWith(
      (async () => {
        try {
          const formData = await request.formData();
          const cache = await caches.open(SHARE_TARGET_CACHE);

          const title = String(formData.get('title') || '');
          const text = String(formData.get('text') || '');
          const sharedUrl = String(formData.get('url') || '');

          const seenFiles = new Set();
          const allFiles = [];
          const pushSharedFile = (entry) => {
            if (entry instanceof File && entry.size > 0 && !seenFiles.has(entry)) {
              seenFiles.add(entry);
              allFiles.push(entry);
            }
          };

          for (const entry of formData.getAll('shared_media')) {
            pushSharedFile(entry);
          }
          for (const [, entry] of formData.entries()) {
            pushSharedFile(entry);
          }

          await cache.put(
            '/shared-meta',
            new Response(JSON.stringify({ title, text, url: sharedUrl }), {
              headers: { 'Content-Type': 'application/json' },
            }),
          );

          // Clear any old multi-file share entries
          for (let i = 0; i < 5; i++) {
            await cache.delete(`/shared-file-${i}`);
          }
          await cache.delete('/shared-files-count');
          await cache.delete('/shared-audio');

          const cappedFiles = allFiles.slice(0, 5);
          if (cappedFiles.length > 0) {
            await cache.put(
              '/shared-files-count',
              new Response(String(cappedFiles.length), {
                headers: { 'Content-Type': 'text/plain' },
              }),
            );
            for (let i = 0; i < cappedFiles.length; i++) {
              const sharedFile = cappedFiles[i];
              await cache.put(
                `/shared-file-${i}`,
                new Response(sharedFile, {
                  headers: {
                    'Content-Type': sharedFile.type || 'application/octet-stream',
                    'X-File-Name': encodeURIComponent(
                      sharedFile.name || `shared_media_${i + 1}`,
                    ),
                  },
                }),
              );
            }
            if (cappedFiles.length === 1) {
              const singleFile = cappedFiles[0];
              await cache.put(
                '/shared-audio',
                new Response(singleFile, {
                  headers: {
                    'Content-Type': singleFile.type || 'application/octet-stream',
                    'X-File-Name': encodeURIComponent(
                      singleFile.name || 'shared_media_1',
                    ),
                  },
                }),
              );
            }
          }
        } catch (err) {
          console.error('Share target processing failed:', err);
        }

        return Response.redirect('/?shared=1', 303);
      })(),
    );
    return;
  }

  if (request.method !== 'GET') {
    return;
  }

  // 2. Navigation requests: Network-first; only cache HTTP 200 responses, never serve stale error pages
  if (request.mode === 'navigate') {
    fetchEvent.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200 && url.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/', { ignoreSearch: true });
          if (cached && cached.status === 200) {
            return cached;
          }
          return Response.error();
        }),
    );
    return;
  }

  // 3. Static assets & Google Fonts: Cache-first with background refresh; strictly cache only HTTP 200
  const isSameOrigin = url.origin === self.location.origin;
  const isGoogleFont =
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

  if (isSameOrigin || isGoogleFont) {
    fetchEvent.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches
                .open(SHELL_CACHE)
                .then((cache) => cache.put(request, copy))
                .catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached || Response.error());

        return cached || networkFetch;
      }),
    );
  }
});
