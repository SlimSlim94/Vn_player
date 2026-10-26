"""2026-10-26: background work. Voices render on the PC (voices.mjs) as soon as a reply lands and the phone fetches them from
the server's cache; Web Push (push.mjs) tells the installed app when the reply / its voices are ready; HTTPS on 8443 when
certs/tailscale.crt exists (push needs a secure origin).   python tools/patch-background.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'engine.mjs'), [
    ("    async send(text) {",
     "    /** Just the last message (the voice pre-render and the push notices need no more). */\n    async lastMessage() {\n        return this.page.evaluate(() => { const ctx = SillyTavern.getContext(); const chat = ctx.chat || []; const i = chat.length - 1; const m = chat[i]; return m ? { i, is_user: !!m.is_user, name: m.name, mes: m.mes ?? '', swipe_id: m.swipe_id ?? 0 } : null; });\n    }\n\n    async send(text) {"),
])

patch(os.path.join(ROOT, 'server.js'), [
    ("import http from 'node:http';\n", "import http from 'node:http';\nimport https from 'node:https';\n"),
    ("import { Engine } from './engine.mjs';\n", "import { Engine } from './engine.mjs';\nimport * as voices from './voices.mjs';\nimport * as push from './push.mjs';\nimport { parse as parseText } from './public/parse.mjs';\n"),
    ("    for (const res of clients) { try { res.write(line); } catch { clients.delete(res); } }\n}",
     "    for (const res of clients) { try { res.write(line); } catch { clients.delete(res); } }\n    afterEvent(ev).catch((e) => console.warn('[background]', e.message));\n}\n"
     "// the PC keeps working when the phone is put away: every line of a new reply (or take) is voiced here, and the phone\n"
     "// is told through Web Push when the reply lands and when its voices are done\n"
     "let voiceJob = 0;\n"
     "async function afterEvent(ev) {\n"
     "    if (ev.type !== 'message' || !['rendered', 'swiped'].includes(ev.state)) return;\n"
     "    const m = await engine.lastMessage().catch(() => null); if (!m || m.is_user) return;\n"
     "    if (ev.state === 'rendered') { const first = parseText(m.mes).pages.find((p) => p.text)?.text || ''; push.send('reply', { title: `${m.name} replied`, body: first.replace(/<[^>]+>/g, '').slice(0, 140), url: '/' }).catch(() => {}); }\n"
     "    const n = ++voiceJob; broadcast({ type: 'voices', state: 'started', i: m.i });\n"
     "    const r = await voices.prerender(m.mes, { onProgress: (p) => { if (n === voiceJob) broadcast({ type: 'voices', state: 'progress', i: m.i, ...p }); } });\n"
     "    if (n !== voiceJob) return;\n"
     "    broadcast({ type: 'voices', state: 'ready', i: m.i, ...r });\n"
     "    if (r.total) push.send('voices', { title: 'Voices ready', body: `${r.done} of ${r.total} lines voiced for ${m.name}'s reply`, url: '/' }).catch(() => {});\n"
     "}"),
    ("        if (url.pathname === '/api/assets') return json(res, 200, assets());\n",
     "        if (url.pathname === '/api/assets') return json(res, 200, assets());\n"
     "        // voices come from the PC's cache (rendered through Breeze here, once)\n"
     "        if (req.method === 'POST' && url.pathname === '/api/voice') { const b = await body(req); try { const f = await voices.render({ who: String(b.who || ''), kind: b.kind, text: String(b.text || '') }); res.writeHead(200, { 'Content-Type': voices.mimeOf(f), 'Cache-Control': 'private, max-age=86400', 'Access-Control-Allow-Origin': '*' }); return fs.createReadStream(f).pipe(res); } catch (e) { return json(res, 502, { error: String(e.message || e) }); } }\n"
     "        if (url.pathname === '/api/voices/status') { const m = await engine.lastMessage().catch(() => null); return json(res, 200, m ? { i: m.i, ...voices.readyCount(m.mes, { user: m.is_user }) } : {}); }\n"
     "        if (req.method === 'POST' && url.pathname === '/api/voices/prerender') { afterEvent({ type: 'message', state: 'swiped' }).catch(() => {}); return json(res, 200, { result: 'started' }); }\n"
     "        // Web Push: the phone subscribes once (needs the https origin); the server pings it when the story is ready\n"
     "        if (url.pathname === '/api/push/key') return json(res, 200, { key: push.publicKey(), count: push.count(), https: !!tls, host: process.env.VNP_HTTPS_HOST || 'seanieboom.tail909428.ts.net', port: HTTPS_PORT });\n"
     "        if (req.method === 'POST' && url.pathname === '/api/push/subscribe') { const b = await body(req); return json(res, 200, push.subscribe(b.subscription, b.prefs)); }\n"
     "        if (req.method === 'POST' && url.pathname === '/api/push/unsubscribe') { const b = await body(req); return json(res, 200, push.unsubscribe(String(b.endpoint || ''))); }\n"
     "        if (req.method === 'POST' && url.pathname === '/api/push/test') return json(res, 200, { sent: await push.send('test', { title: 'VN Player', body: 'Notifications work. The story will reach you here.', url: '/' }) });\n"),
    ("const server = http.createServer(async (req, res) => {\n    const url = new URL(req.url, 'http://x');",
     "async function handle(req, res) {\n    const url = new URL(req.url, 'http://x');"),
    ("    } catch (err) {\n        console.error(err); json(res, 500, { error: String(err.message || err) });\n    }\n});\n\nserver.listen(PORT, '0.0.0.0', () => console.log(`vn-player on http://0.0.0.0:${PORT}${READONLY ? ' (READONLY engine)' : ''}`));",
     "    } catch (err) {\n        console.error(err); json(res, 500, { error: String(err.message || err) });\n    }\n}\nconst server = http.createServer(handle);\n\nserver.listen(PORT, '0.0.0.0', () => console.log(`vn-player on http://0.0.0.0:${PORT}${READONLY ? ' (READONLY engine)' : ''}`));\n"
     "// HTTPS for the phone (service worker + push need a secure origin): the Tailscale certificate for this PC, made with\n"
     "//   tailscale cert --cert-file certs/tailscale.crt --key-file certs/tailscale.key seanieboom.tail909428.ts.net\n"
     "const HTTPS_PORT = Number(process.env.VNP_HTTPS_PORT) || 8443;\n"
     "let tls = null; try { tls = { cert: fs.readFileSync(path.join(HERE, 'certs', 'tailscale.crt')), key: fs.readFileSync(path.join(HERE, 'certs', 'tailscale.key')) }; } catch { /* no certificate yet: http only */ }\n"
     "if (tls) https.createServer(tls, handle).listen(HTTPS_PORT, '0.0.0.0', () => console.log(`vn-player on https://seanieboom.tail909428.ts.net:${HTTPS_PORT}`));"),
])

patch(os.path.join(ROOT, 'public', 'sw.js'), [
    ("'/outfits.mjs', '/rig.mjs'", "'/outfits.mjs', '/parse.mjs', '/rig.mjs'"), ('vnp-shell-v7', 'vnp-shell-v8'),
    ("self.addEventListener('fetch', (e) => {",
     "// the PC's notices (a reply landed, its voices are done): shown only when no player page is on screen; a tap opens it\n"
     "self.addEventListener('push', (e) => {\n"
     "    let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'VN Player', body: e.data?.text() || '' }; }\n"
     "    e.waitUntil((async () => {\n"
     "        const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });\n"
     "        if (d.kind !== 'test' && wins.some((w) => w.visibilityState === 'visible')) return;\n"
     "        await self.registration.showNotification(d.title || 'VN Player', { body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: 'vnp-' + (d.kind || 'story'), renotify: true, data: { url: d.url || '/' } });\n"
     "    })());\n"
     "});\n"
     "self.addEventListener('notificationclick', (e) => {\n"
     "    e.notification.close();\n"
     "    e.waitUntil((async () => { const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); const w = wins[0]; if (w) { await w.focus(); return; } await self.clients.openWindow(e.notification.data?.url || '/'); })());\n"
     "});\n"
     "self.addEventListener('fetch', (e) => {"),
])

patch(os.path.join(ROOT, 'public', 'index.html'), [
    ("  <h3>Reply</h3>\n",
     "  <h3>Away from the phone</h3>\n"
     "  <p class=\"quiet\">The PC keeps writing and voicing while the app is closed. Turn these on to be told when it is done.</p>\n"
     "  <div class=\"row\"><span>Notify when the reply lands</span><button id=\"opt-notify\" class=\"toggle\" aria-pressed=\"false\"><svg><use href=\"#i-phone\"/></svg></button></div>\n"
     "  <div class=\"row\"><span>Notify when the voices are ready</span><button id=\"opt-notify-voices\" class=\"toggle\" aria-pressed=\"false\"><svg><use href=\"#i-voice\"/></svg></button></div>\n"
     "  <div class=\"row\"><button id=\"opt-notify-test\" class=\"wide\">Send a test notification</button></div>\n"
     "  <p class=\"quiet\" id=\"notify-note\"></p>\n"
     "  <h3>Reply</h3>\n"),
])

patch(os.path.join(ROOT, 'public', 'app.js'), [
    # the phone asks the PC for each line; the PC renders it once (Breeze) and keeps it
    ("        const text = plain(page.text); if (!text) throw new Error('empty');\n        if (canon(page.who) === 'Sean' && page.kind === 'say' && words(text) >= 3) {\n            try { const r = await fetch(`${BREEZE}/sing`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(6000) }); if (r.ok) return URL.createObjectURL(await r.blob()); } catch { /* spoken instead */ }\n        }\n        const v = voiceFor(page.who); const tone = (page.text.match(/\\[\\s*tone\\s*:\\s*([^\\]]{1,80})\\]/i) || [])[1];\n        const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction: tone ? `${v.instruction} This line: ${tone}.` : v.instruction, language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(120000) });\n        if (!r.ok) throw new Error('tts ' + r.status);\n        return URL.createObjectURL(await r.blob());",
     "        const text = plain(page.text); if (!text) throw new Error('empty');\n        // the PC renders and keeps every line (voices.mjs: Sean's lines sung when known, else the cast clone + direction); the phone only fetches\n        const r = await fetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ who: page.who, kind: page.kind, text: page.text }), signal: AbortSignal.timeout(180000) });\n        if (!r.ok) throw new Error('voice ' + r.status);\n        return URL.createObjectURL(await r.blob());"),
    ("            case 'chat': if (ev.state === 'changed') refresh({ goto: 'last' }); break;",
     "            case 'chat': if (ev.state === 'changed') refresh({ goto: 'last' }); break;\n            case 'voices': if (ev.state === 'progress' && S.mode === 'wait') status(`voices ${Math.max(readyCount(), ev.done)} / ${ev.total}`); if (ev.state === 'ready' && S.mode === 'wait') { prefetchAll(S.pages); onReady(); } break;"),
    # notifications: subscribe the installed app to the PC's push notices
    ("$('#opt-continue').onclick = () => { closeSheets(); slash('/continue'); };",
     "// away from the phone: Web Push needs the https address and a granted permission; the prefs ride with the subscription\n"
     "const NOTIFY = { reply: false, voices: false };\n"
     "try { Object.assign(NOTIFY, JSON.parse(localStorage.getItem('vnp_notify') || '{}')); } catch { /* ignore */ }\n"
     "function notifyNote(t) { $('#notify-note').textContent = t; }\n"
     "function renderNotify() { $('#opt-notify').setAttribute('aria-pressed', String(NOTIFY.reply)); $('#opt-notify-voices').setAttribute('aria-pressed', String(NOTIFY.voices)); }\n"
     "async function pushSync() {\n"
     "    try { localStorage.setItem('vnp_notify', JSON.stringify(NOTIFY)); } catch { /* ignore */ }\n"
     "    renderNotify();\n"
     "    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.isSecureContext) {\n"
     "        const k = await fetch('/api/push/key').then((r) => r.json()).catch(() => null);\n"
     "        notifyNote(k?.https ? `Notifications need the secure address: open https://${k.host}:${k.port}/ and install from there.` : 'Notifications need the https address; the PC has no certificate yet (see DESIGN.md: tailscale cert).');\n"
     "        return;\n"
     "    }\n"
     "    const reg = await navigator.serviceWorker.ready;\n"
     "    if (!NOTIFY.reply && !NOTIFY.voices) { const sub = await reg.pushManager.getSubscription(); if (sub) { await post('/api/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe(); } notifyNote('Notifications off.'); return; }\n"
     "    if (Notification.permission === 'denied') { notifyNote('Notifications are blocked for this site in the phone settings.'); return; }\n"
     "    const perm = await Notification.requestPermission(); if (perm !== 'granted') { NOTIFY.reply = NOTIFY.voices = false; renderNotify(); notifyNote('Permission not granted.'); return; }\n"
     "    const { key } = await fetch('/api/push/key').then((r) => r.json());\n"
     "    const b64 = key.replace(/-/g, '+').replace(/_/g, '/'); const raw = atob(b64 + '='.repeat((4 - b64.length % 4) % 4)); const appKey = Uint8Array.from(raw, (c) => c.charCodeAt(0));\n"
     "    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey }));\n"
     "    const r = await (await post('/api/push/subscribe', { subscription: sub.toJSON(), prefs: NOTIFY })).json();\n"
     "    notifyNote(r.result === 'subscribed' ? `This phone will be told ${NOTIFY.reply && NOTIFY.voices ? 'when the reply lands and when its voices are ready' : NOTIFY.reply ? 'when the reply lands' : 'when the voices are ready'}.` : 'Could not subscribe: ' + r.result);\n"
     "}\n"
     "$('#opt-notify').onclick = () => { NOTIFY.reply = !NOTIFY.reply; pushSync().catch((e) => notifyNote('Notifications failed: ' + e.message)); };\n"
     "$('#opt-notify-voices').onclick = () => { NOTIFY.voices = !NOTIFY.voices; pushSync().catch((e) => notifyNote('Notifications failed: ' + e.message)); };\n"
     "$('#opt-notify-test').onclick = async () => { const r = await (await post('/api/push/test')).json(); notifyNote(r.sent ? `Sent to ${r.sent} phone${r.sent === 1 ? '' : 's'}.` : 'No phone is subscribed yet: turn a notice on first.'); };\n"
     "renderNotify();\n"
     "$('#opt-continue').onclick = () => { closeSheets(); slash('/continue'); };"),
])
print('patched engine.mjs, server.js, sw.js, index.html, app.js')
