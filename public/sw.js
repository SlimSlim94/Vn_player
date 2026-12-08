// VN Player service worker: the shell installs, assets (backgrounds, sprites) cache as they are seen; the engine API never caches.
const SHELL = 'vnp-shell-v74', ASSETS = 'vnp-assets-v2';   // shell v61 (2026-11-10): the audit fixes change the shell files; assets v2 (2026-11-01): drops the art cached before sprite URLs carried ?v=
const SHELL_WAIT = 4000;   // network first, but a phone on a dying connection gets the cached shell after 4 s instead of a blank screen
let freshUntil = 0;   // the page posts 'vnp-fresh' before an update reload: for 20 s the shell waits for the network (no 4 s fallback)
const shell = ['/', '/index.html', '/app.js', '/style.css', '/outfits.mjs', '/parse.mjs', '/ngplan.mjs', '/kanji.mjs', '/rig.mjs', '/overlay.mjs', '/extras.mjs', '/extras.css', '/dock.mjs', '/dock.css', '/bunko.css', '/sfx.mjs', '/ult.mjs', '/cast.json', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png',
    '/fonts/BIZUDPGothic-700.woff2', '/fonts/BIZUDPGothic-400.woff2', '/fonts/BIZUDPMincho-400.woff2', '/fonts/SourceSans3-400.woff2', '/fonts/SourceSans3-400i.woff2', '/fonts/SourceSans3-600.woff2', '/fonts/BarlowCondensed-500.woff2', '/fonts/BarlowCondensed-600.woff2', '/fonts/BarlowCondensed-700.woff2',
    '/fonts/Literata-400.woff2', '/fonts/Literata-400i.woff2', '/fonts/Literata-600.woff2',
    '/fonts/Lexend.woff2', '/fonts/AtkinsonHyperlegible-400.woff2', '/fonts/AtkinsonHyperlegible-400i.woff2', '/fonts/AtkinsonHyperlegible-700.woff2', '/fonts/OpenDyslexic-400.woff', '/fonts/OpenDyslexic-400i.woff', '/fonts/OpenDyslexic-700.woff'];
// cache: 'reload' so a new version's install never copies the old files out of the browser's HTTP cache
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(shell.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![SHELL, ASSETS].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// the page's update reload (a new build stamp from the server): answer on the port it sent so the page can reload right after
self.addEventListener('message', (e) => { if (e.data === 'vnp-fresh') { freshUntil = Date.now() + 20000; e.ports?.[0]?.postMessage('ok'); } });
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
    e.respondWith(shellFirst(e));
});
// The shell, network first: online, a reload after a deploy always gets the new files (the server sends no-cache without
// validators, so the HTTP cache refetches). The copy for the cache is cloned before the page reads the body; cloning it after
// handing it over made every cache write fail, so the offline shell never updated (audit #28). A slow network falls back to the
// cached copy after SHELL_WAIT and the fetch still finishes into the cache; a reload, or 'vnp-fresh', waits for the network.
function shellFirst(e) {
    const req = e.request; let put = null;
    const net = fetch(req).then((r) => { if (r.status === 200) { const copy = r.clone(); put = caches.open(SHELL).then((c) => c.put(req, copy)); } return r; });
    e.waitUntil(net.then(() => put, () => null).catch(() => {}));   // the cache write outlives a response already served from the cache
    const cached = () => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : undefined));
    const patient = Date.now() < freshUntil || ['reload', 'no-cache', 'no-store'].includes(req.cache);
    const slow = patient ? net : new Promise((res) => setTimeout(res, SHELL_WAIT)).then(cached).then((hit) => hit || net);
    return Promise.race([net, slow]).catch(() => cached().then((hit) => hit || Response.error()));
}
