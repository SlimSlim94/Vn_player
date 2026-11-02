// VN Player server: serves the phone player and bridges it to the headless SillyTavern engine (engine.mjs).
//   node server.js            (READONLY=1 blocks chat/settings saves in the engine tab: tests while ST is open elsewhere)
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Engine } from './engine.mjs';
import * as voices from './voices.mjs';
import * as spritePool from './sprite-pool.mjs';
import * as push from './push.mjs';
import * as castDev from './cast-dev.mjs';
import { parse as parseText } from './public/parse.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.VNP_PORT) || 8010;
const ST = process.env.VNP_ST || 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging';
const ST_URL = process.env.VNP_ST_URL || 'http://127.0.0.1:8000/';
const GROUP = process.env.VNP_GROUP || '1792128267185';   // "Rajin Boom"
const READONLY = process.env.READONLY === '1';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

const clients = new Set();           // SSE connections
// a ping every 15 s (2026-10-29): Opus at xhigh can think for minutes without a token, and a silent connection is dropped
// by the phone or Tailscale without the page noticing; the player reconnects when pings stop arriving
setInterval(() => { const line = 'data: {"type":"ping"}\n\n'; for (const res of clients) { try { res.write(line); } catch { clients.delete(res); } } }, 15000).unref();
// a client that connects mid-reply gets the reply so far: the 'started' line and the latest stream text. Nothing else is
// replayed (2026-10-29): replaying finished events made a reconnecting phone re-live a reply it had already shown.
let live = null;                     // { started, stream } while the writer works
// a reply that fails says so on the phone (2026-11-01: a reply died with no sign; ST's error toast only showed in the hidden
// engine tab). ST's error toasts become alerts, its warnings only while a reply is out; a reply that ends with no message and
// no error gets its own alert. The latest alert is kept ten minutes for a phone that reconnects after it.
const REPLY_KINDS = new Set(['normal', 'swipe', 'regenerate', 'continue']);
let reply = null;                    // { alerted } while a reply is being written
let lastAlert = null;                // { t, ...alert }
function broadcast(ev) {
    if (ev.type === 'toast') {
        if (ev.level !== 'error' && !reply) { console.log('[engine] toast', ev.title, ev.text.slice(0, 120)); return; }
        if (reply) reply.alerted = true;
        ev = { type: 'alert', level: ev.level, title: ev.title || (ev.level === 'error' ? 'Error' : 'Warning'), text: ev.text, retry: !!reply };
    }
    if (ev.type === 'generation' && ev.state === 'started' && REPLY_KINDS.has(ev.kind)) reply = { alerted: false };
    else if (ev.type === 'message' && ['received', 'rendered', 'swiped'].includes(ev.state)) reply = null;
    else if (ev.type === 'generation' && ev.state === 'stopped') reply = null;   // the Stop button
    else if (ev.type === 'generation' && ev.state === 'ended' && reply) {
        // ST ends the generation a moment before the reply arrives, so wait before calling it lost
        const r = reply; setTimeout(() => { if (reply !== r) return; reply = null; if (!r.alerted) broadcast({ type: 'alert', level: 'error', title: 'No reply', text: 'The writer stopped without writing anything. Try again, or switch writers if it keeps happening.', retry: true }); }, 5000);
    }
    if (ev.type === 'alert') lastAlert = { t: Date.now(), ...ev };
    const line = `data: ${JSON.stringify({ t: Date.now(), ...ev })}\n\n`;
    if (ev.type !== 'stream') console.log('[engine]', JSON.stringify(ev).slice(0, 160));
    if (ev.type === 'generation' && ev.state === 'started') live = { started: line, stream: null };
    else if (ev.type === 'stream' && live) live.stream = line;
    else if (ev.type === 'generation' && (ev.state === 'ended' || ev.state === 'stopped')) live = null;
    for (const res of clients) { try { res.write(line); } catch { clients.delete(res); } }
    afterEvent(ev).catch((e) => console.warn('[background]', e.message));
}
// the PC keeps working when the phone is put away: every line of a new reply (or take) is voiced here, and the phone
// is told through Web Push when the reply lands and when its voices are done
let voiceJob = 0;
async function afterEvent(ev) {
    if (ev.type !== 'message' || !['rendered', 'swiped'].includes(ev.state)) return;
    const m = await engine.lastMessage().catch(() => null); if (!m || m.is_user) return;
    // ST re-renders the message before a deleted one (and fires RENDERED for it): only the last message's own event is a reply landing
    if (ev.id != null && Number(ev.id) !== m.i) return;
    if (ev.state === 'rendered') { const first = parseText(m.mes).pages.find((p) => p.text)?.text || ''; push.send('reply', { title: `${m.name} replied`, body: first.replace(/<[^>]+>/g, '').slice(0, 140), url: '/' }).catch(() => {}); }
    if (ev.state === 'rendered') castDev.maybeAuto(engine, broadcast, m.i).catch((e) => console.warn('[cast]', e.message));   // a chapter break drafts development notes in the background
    const n = ++voiceJob; broadcast({ type: 'voices', state: 'started', i: m.i });
    const r = await voices.prerender(m.mes, { onProgress: (p) => { if (n === voiceJob) broadcast({ type: 'voices', state: 'progress', i: m.i, ...p }); } });
    if (n !== voiceJob) return;
    broadcast({ type: 'voices', state: 'ready', i: m.i, ...r });
    if (r.total) push.send('voices', { title: 'Voices ready', body: `${r.done} of ${r.total} lines voiced for ${m.name}'s reply`, url: '/' }).catch(() => {});
}

// ---- ST assets: backgrounds and sprites are read straight from ST's data folder (index) and proxied with ST's basic auth (files) ----
import YAML from 'yaml';
const DATA = `${ST}/data/default-user`;
const VNFX = `${ST}/public/scripts/extensions/third-party/VN-Reaction-FX`;   // the run-2 big-sprite sets live in the extension (pixel/big)
const stCfg = YAML.parse(fs.readFileSync(`${ST}/config.yaml`, 'utf8'));
const stAuth = stCfg.basicAuthMode ? 'Basic ' + Buffer.from(`${stCfg.basicAuthUser.username}:${stCfg.basicAuthUser.password}`).toString('base64') : null;
let assetsCache = null;
function assets() {
    if (assetsCache && Date.now() - assetsCache.at < 60000) return assetsCache.data;
    const backgrounds = fs.readdirSync(`${DATA}/backgrounds`).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
    const sprites = {};
    for (const d of fs.readdirSync(`${DATA}/characters`, { withFileTypes: true })) {
        if (!d.isDirectory()) continue;
        const files = fs.readdirSync(`${DATA}/characters/${d.name}`).filter((f) => /\.(webp|png|gif)$/i.test(f));
        if (files.length) sprites[d.name] = files;
    }
    let bg = {};
    try { bg = JSON.parse(fs.readFileSync(`${DATA}/settings.json`, 'utf8')).extension_settings?.vn_scene_backgrounds || {}; } catch { /* no map */ }
    let big = {}; try { big = JSON.parse(fs.readFileSync(`${VNFX}/pixel/big/index.json`, 'utf8')); } catch { /* no big sets */ }
    // a version per set (big-build rewrites every sheet of a set): a rebuilt set gets new URLs, so the phone's caches can't pair an old
    // sheet with the new eye points (2026-11-01: Sean's v2 turtleneck art showed for a day with the v3 eye glow off his face)
    for (const [k, e] of Object.entries(big)) { const stem = Object.values(e?.emos || {})[0]; try { if (stem) e.v = Math.round(fs.statSync(`${VNFX}/pixel/big/${k.replace('@', '_')}/${stem}.webp`).mtimeMs / 1000).toString(36); } catch { /* no sheet */ } }
    const portraits = {};   // the pixel-art cut-in cards: key -> { types, eyes, strips }
    for (const root of [`${VNFX}/pixel/portrait`, path.join(HERE, 'public', 'pixel', 'portrait')]) {
        try {
            if (!fs.existsSync(root)) continue;
            for (const d of fs.readdirSync(root, { withFileTypes: true })) {
                if (!d.isDirectory()) continue;
                try {
                    const dir = path.join(root, d.name);
                    const sheet = JSON.parse(fs.readFileSync(path.join(dir, 'sheet.json'), 'utf8'));
                    let eyes = portraits[d.name]?.eyes || null;
                    try { eyes = JSON.parse(fs.readFileSync(path.join(dir, 'eyes.json'), 'utf8')); } catch { /* none */ }
                    const strips = fs.readdirSync(dir).filter((f) => /_strip\.png$/i.test(f)).map((f) => f.replace(/_strip\.png$/i, ''));
                    portraits[d.name] = { types: Object.keys(sheet.poses || {}), eyes, strips };
                } catch { /* no sheet */ }
            }
        } catch { /* no portraits */ }
    }
    const pool = spritePool.alias(big);   // 'npc:<name>' entries for walk-ons that have a generic set (sprite-pool.mjs)
    const data = { backgrounds, bgMap: bg.generated || {}, bgAliases: bg.aliases || '', sprites, big, portraits, pool };
    assetsCache = { at: Date.now(), data }; return data;
}
function proxySt(req, res, p) {
    if (!/^\/(backgrounds|characters|user|big|pixel)\//.test(p) || p.includes('..')) { res.writeHead(404); return res.end(); }
    if (p.startsWith('/pixel/')) {
        const local = path.normalize(path.join(HERE, 'public', p));
        if (local.startsWith(path.join(HERE, 'public', 'pixel')) && fs.existsSync(local) && !fs.statSync(local).isDirectory()) {
            res.writeHead(200, { 'Content-Type': MIME[path.extname(local)] || 'image/png', 'Cache-Control': 'no-cache' });
            return fs.createReadStream(local).pipe(res);
        }
    }
    const u = new URL(p.startsWith('/big/') ? '/scripts/extensions/third-party/VN-Reaction-FX/pixel' + p : p.startsWith('/pixel/') ? '/scripts/extensions/third-party/VN-Reaction-FX' + p : p, ST_URL);
    const up = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: 'GET', headers: { ...(stAuth ? { Authorization: stAuth } : {}), 'If-None-Match': req.headers['if-none-match'] || '' } }, (r) => {
        res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400', ...(r.headers.etag ? { ETag: r.headers.etag } : {}) });
        r.pipe(res);
    });
    up.on('error', () => { res.writeHead(502); res.end(); }); up.end();
}

const engine = new Engine({ st: ST, url: ST_URL, groupId: GROUP, groupName: process.env.VNP_GROUP_NAME || 'Rajin Boom', readonly: READONLY, onEvent: broadcast });
fs.writeFileSync(path.join(HERE, 'server.pid'), String(process.pid));

const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(obj)); };
const body = (req) => new Promise((resolve) => { let d = ''; req.on('data', (c) => { d += c; if (d.length > 12e6) req.destroy(); }); req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch { resolve({}); } }); });

async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    try {
        if (url.pathname === '/api/events') {
            res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'Access-Control-Allow-Origin': '*' });
            res.write(`data: ${JSON.stringify({ type: 'hello', ready: engine.ready, readonly: READONLY, writing: !!live, alert: lastAlert && Date.now() - lastAlert.t < 600000 ? lastAlert : null })}\n\n`);
            if (live) { res.write(live.started); if (live.stream) res.write(live.stream); }
            clients.add(res); req.on('close', () => clients.delete(res));
            return;
        }
        if (url.pathname === '/api/health') return json(res, 200, { ok: true, ready: engine.ready, readonly: READONLY, clients: clients.size });
        if (!engine.ready && url.pathname.startsWith('/api/')) return json(res, 503, { error: 'engine starting' });
        if (url.pathname === '/api/state') return json(res, 200, await engine.state());
        if (req.method === 'POST' && url.pathname === '/api/send') { const b = await body(req); if (!String(b.text || '').trim()) return json(res, 400, { error: 'empty' }); return json(res, 200, { result: await engine.send(b.text) }); }
        if (req.method === 'POST' && url.pathname === '/api/swipe') { const b = await body(req); return json(res, 200, { result: await engine.swipe(b.dir) }); }
        if (req.method === 'POST' && url.pathname === '/api/regenerate') return json(res, 200, { result: await engine.regenerate() });
        if (req.method === 'POST' && url.pathname === '/api/stop') return json(res, 200, { result: await engine.stop() });
        if (req.method === 'POST' && url.pathname === '/api/edit') { const b = await body(req); return json(res, 200, { result: await engine.edit(b.i, b.text) }); }
        if (req.method === 'POST' && url.pathname === '/api/delete') { const b = await body(req); return json(res, 200, { result: await engine.remove(b.i) }); }   // {i}: delete that message (the player confirms first)
        if (req.method === 'POST' && url.pathname === '/api/split') { const b = await body(req); return json(res, 200, { result: await engine.split(b.i, b.keep) }); }   // the tail of message i (from char `keep`) becomes the writer's own message
        if (req.method === 'POST' && url.pathname === '/api/attach') { const b = await body(req); if (!/^data:image\//.test(String(b.dataUrl || ''))) return json(res, 400, { error: 'image data URL only' }); return json(res, 200, { result: await engine.attach(b.dataUrl, b.name) }); }
        if (req.method === 'POST' && url.pathname === '/api/impersonate') { const b = await body(req); return json(res, 200, { text: await engine.impersonate(b.hint) }); }
        if (req.method === 'POST' && url.pathname === '/api/mute') { const b = await body(req); return json(res, 200, { result: await engine.mute(b.name, b.on) }); }
        if (req.method === 'POST' && url.pathname === '/api/vnfx') { const b = await body(req); if (!/^[a-zA-Z]+$/.test(String(b.fn || ''))) return json(res, 400, { error: 'fn' }); return json(res, 200, await engine.api(b.fn, b.args || [])); }
        if (req.method === 'POST' && url.pathname === '/api/guided') { const b = await body(req); return json(res, 200, { result: await engine.guided(b.kind, b.text, b.member) }); }
        if (req.method === 'POST' && url.pathname === '/api/slash') { const b = await body(req); return json(res, 200, { result: await engine.slash(b.cmd) }); }
        if (url.pathname === '/api/prompt') return json(res, 200, await engine.prompts(Number(url.searchParams.get('n')) || 2, { dry: url.searchParams.has('dry') }));   // the last n prompts as sent, or ?dry: the next one assembled without sending (cache diagnostics)
        if (url.pathname === '/api/memory') { const b = req.method === 'POST' ? await body(req) : {}; return json(res, 200, await engine.memory(b.op || 'status', b.args || {})); }   // the memory stack: status, or {op:'prompt', args:{text}}
        if (url.pathname === '/api/cast' && req.method === 'GET') return json(res, 200, await castDev.roster(engine, { fresh: url.searchParams.has('fresh') }));   // the Cast sheet: who has been around, base cards, development notes
        if (req.method === 'POST' && url.pathname.startsWith('/api/cast/')) { const b = await body(req); try { return json(res, 200, await castDev.op(engine, url.pathname.slice('/api/cast/'.length), b, broadcast)); } catch (e) { return json(res, 400, { error: e.message }); } }
        if (url.pathname === '/api/lore') { const b = req.method === 'POST' ? await body(req) : {}; return json(res, 200, await engine.lore(b.op || 'list', b.args || {})); }   // lorebooks: list | get {book,uid} | append {book,uid,text,before} | secrets | secret {text} (the Author's Secrets entry)
        if (url.pathname === '/api/assets') return json(res, 200, assets());
        if (req.method === 'POST' && url.pathname === '/api/sprite-pool') {   // {name}: the generic sprite set for a speaker without one (assigned once, remembered)
            const b = await body(req); const name = String(b.name || '').trim(); if (!name) return json(res, 400, { error: 'name' });
            try { const m = await engine.lastMessage(); if (m && !m.is_user) voices.learnSpeakers(m.mes); } catch { /* no message */ }   // gender / role from the narration first
            const big = assets().big; const a = spritePool.assign(name, big); if (!a) return json(res, 200, { key: null });
            assetsCache = null; return json(res, 200, { key: spritePool.npcKey(name), set: a.set, name: a.name, gender: a.gender, entry: { ...big[`gen_${a.set}`], dir: `gen_${a.set}` } });
        }
        // voices come from the PC's cache (rendered through Breeze here, once)
        if (req.method === 'POST' && url.pathname === '/api/voice') { const b = await body(req); try { const f = await voices.render({ who: String(b.who || ''), kind: b.kind, text: String(b.text || '') }); res.writeHead(200, { 'Content-Type': voices.mimeOf(f), 'Cache-Control': 'private, max-age=86400', 'Access-Control-Allow-Origin': '*' }); return fs.createReadStream(f).pipe(res); } catch (e) { return json(res, 502, { error: String(e.message || e) }); } }
        if (url.pathname === '/api/voices/status') { const m = await engine.lastMessage().catch(() => null); return json(res, 200, { ...(m ? { i: m.i, ...voices.readyCount(m.mes, { user: m.is_user }) } : {}), ...voices.providerInfo() }); }
        if (req.method === 'POST' && url.pathname === '/api/voices/redo') {   // {who:[names]}: drop those speakers' cached lines in the last reply and voice them again (after a voice change)
            const b = await body(req); const m = await engine.lastMessage().catch(() => null); if (!m) return json(res, 400, { error: 'no message' });
            const who = Array.isArray(b.who) ? b.who.map(String) : String(b.who || '').split(',').map((x) => x.trim()).filter(Boolean); if (!who.length) return json(res, 400, { error: 'who' });
            const dropped = voices.forget(m.mes, who, { user: m.is_user }); if (!m.is_user) afterEvent({ type: 'message', state: 'swiped', id: m.i }).catch(() => {});
            return json(res, 200, { i: m.i, dropped, who });
        }
        if (req.method === 'POST' && url.pathname === '/api/voices/prerender') { afterEvent({ type: 'message', state: 'swiped' }).catch(() => {}); return json(res, 200, { result: 'started' }); }
        // Web Push: the phone subscribes once (needs the https origin); the server pings it when the story is ready
        if (url.pathname === '/api/push/key') return json(res, 200, { key: push.publicKey(), count: push.count(), https: !!tls, host: process.env.VNP_HTTPS_HOST || 'seanieboom.tail909428.ts.net', port: HTTPS_PORT });
        if (req.method === 'POST' && url.pathname === '/api/push/subscribe') { const b = await body(req); return json(res, 200, push.subscribe(b.subscription, b.prefs)); }
        if (req.method === 'POST' && url.pathname === '/api/push/unsubscribe') { const b = await body(req); return json(res, 200, push.unsubscribe(String(b.endpoint || ''))); }
        if (req.method === 'POST' && url.pathname === '/api/push/test') return json(res, 200, { sent: await push.send('test', { title: 'VN Player', body: 'Notifications work. The story will reach you here.', url: '/' }) });
        if (url.pathname.startsWith('/st/')) return proxySt(req, res, url.pathname.slice(3));
        // static player
        let p = url.pathname === '/' ? '/index.html' : url.pathname;
        if (p === '/cast.json') p = '/../cast.json';
        const file = path.normalize(path.join(HERE, 'public', p));
        if (!file.startsWith(path.join(HERE)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
        fs.createReadStream(file).pipe(res);
    } catch (err) {
        console.error(err); json(res, 500, { error: String(err.message || err) });
    }
}
const server = http.createServer(handle);

server.listen(PORT, '0.0.0.0', () => console.log(`vn-player on http://0.0.0.0:${PORT}${READONLY ? ' (READONLY engine)' : ''}`));
// HTTPS for the phone (service worker + push need a secure origin): the Tailscale certificate for this PC, made with
//   tailscale cert --cert-file certs/tailscale.crt --key-file certs/tailscale.key seanieboom.tail909428.ts.net
const HTTPS_PORT = Number(process.env.VNP_HTTPS_PORT) || 8443;
let tls = null; try { tls = { cert: fs.readFileSync(path.join(HERE, 'certs', 'tailscale.crt')), key: fs.readFileSync(path.join(HERE, 'certs', 'tailscale.key')) }; } catch { /* no certificate yet: http only */ }
if (tls) https.createServer(tls, handle).listen(HTTPS_PORT, '0.0.0.0', () => console.log(`vn-player on https://seanieboom.tail909428.ts.net:${HTTPS_PORT}`));
engine.start().catch((err) => { console.error('engine failed:', err); broadcast({ type: 'engine', state: 'failed', text: String(err.message || err) }); });
process.on('SIGINT', async () => { await engine.close(); process.exit(0); });
