// VN Player service worker: the shell installs, assets (backgrounds, sprites) cache as they are seen; the engine API never caches.
const SHELL = 'vnp-shell-v7', ASSETS = 'vnp-assets-v1';
const shell = ['/', '/index.html', '/app.js', '/style.css', '/outfits.mjs', '/rig.mjs', '/overlay.mjs', '/extras.mjs', '/extras.css', '/cast.json', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png',
    '/fonts/SourceSans3-400.woff2', '/fonts/SourceSans3-400i.woff2', '/fonts/SourceSans3-600.woff2', '/fonts/BarlowCondensed-500.woff2', '/fonts/BarlowCondensed-600.woff2', '/fonts/BarlowCondensed-700.woff2',
    '/fonts/Literata-400.woff2', '/fonts/Literata-400i.woff2', '/fonts/Literata-600.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(shell)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![SHELL, ASSETS].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
    const url = new URL(e.request.url);
    if (url.origin !== location.origin || e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
    if (url.pathname.startsWith('/st/')) {   // story art: cache first, refresh in the background
        e.respondWith(caches.open(ASSETS).then(async (c) => { const hit = await c.match(e.request); const net = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit); return hit || net; }));
        return;
    }
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) caches.open(SHELL).then((c) => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request)));
});
