// VN Player service worker: the shell installs, assets (backgrounds, sprites) cache as they are seen; the engine API never caches.
const SHELL = 'vnp-shell-v35', ASSETS = 'vnp-assets-v2';   // assets v2 (2026-11-01): drops the art cached before sprite URLs carried ?v=
const shell = ['/', '/index.html', '/app.js', '/style.css', '/outfits.mjs', '/parse.mjs', '/rig.mjs', '/overlay.mjs', '/extras.mjs', '/extras.css', '/dock.mjs', '/dock.css', '/sfx.mjs', '/ult.mjs', '/cast.json', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png',
    '/fonts/SourceSans3-400.woff2', '/fonts/SourceSans3-400i.woff2', '/fonts/SourceSans3-600.woff2', '/fonts/BarlowCondensed-500.woff2', '/fonts/BarlowCondensed-600.woff2', '/fonts/BarlowCondensed-700.woff2',
    '/fonts/Literata-400.woff2', '/fonts/Literata-400i.woff2', '/fonts/Literata-600.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(shell)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![SHELL, ASSETS].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// the PC's notices (a reply landed, its voices are done): shown only when no player page is on screen; a tap opens it
self.addEventListener('push', (e) => {
    let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'VN Player', body: e.data?.text() || '' }; }
    e.waitUntil((async () => {
        const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        if (d.kind !== 'test' && wins.some((w) => w.visibilityState === 'visible')) return;
        await self.registration.showNotification(d.title || 'VN Player', { body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: 'vnp-' + (d.kind || 'story'), renotify: true, data: { url: d.url || '/' } });
    })());
});
self.addEventListener('notificationclick', (e) => {
    e.notification.close();
    e.waitUntil((async () => { const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); const w = wins[0]; if (w) { await w.focus(); return; } await self.clients.openWindow(e.notification.data?.url || '/'); })());
});
self.addEventListener('fetch', (e) => {
    const url = new URL(e.request.url);
    if (url.origin !== location.origin || e.request.method !== 'GET' || url.pathname.startsWith('/api/')) return;
    if (url.pathname.startsWith('/st/')) {   // story art: cache first, refresh in the background
        e.respondWith(caches.open(ASSETS).then(async (c) => { const hit = await c.match(e.request); const net = fetch(e.request).then((r) => { if (r.ok) { const fresh = r.clone(); (url.search ? c.delete(url.pathname, { ignoreSearch: true }) : Promise.resolve()).then(() => c.put(e.request, fresh)); } return r; }).catch(() => hit); return hit || net; }));
        return;
    }
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) caches.open(SHELL).then((c) => c.put(e.request, r.clone())); return r; }).catch(() => caches.match(e.request)));
});
