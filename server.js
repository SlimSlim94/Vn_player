// VN Player server: serves the phone player and bridges it to the headless SillyTavern engine (engine.mjs).
//   node server.js            (READONLY=1 blocks chat/settings saves in the engine tab: tests while ST is open elsewhere)
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Engine, checkSlash } from './engine.mjs';
import * as voices from './voices.mjs';
import * as spritePool from './sprite-pool.mjs';
import * as push from './push.mjs';
import * as castDev from './cast-dev.mjs';
import { RUNS, RUN, RUNS_ERROR, setActive, RUNS_FILE } from './runs.mjs';
import { parse as parseText } from './public/parse.mjs';
import { pickPlan, PICK as PICK_RULES } from './public/ngplan.mjs';

// nothing a stray promise, stream or timer does may take the whole player down mid-story (2026-11-10 audit #29): it is logged
// loudly and the server keeps serving. A port that is already taken (another copy running) still ends the process, below.
process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));
process.on('uncaughtException', (e, origin) => console.error(`[uncaughtException] (${origin})`, e));

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');
const PORT = Number(process.env.VNP_PORT) || 8010;
const ST = process.env.VNP_ST || 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging';
const ST_URL = process.env.VNP_ST_URL || 'http://127.0.0.1:8000/';
// the story being played: runs.mjs reads runs.json (each run's ST group, writer profile and books); POST /api/run switches
const GROUP = process.env.VNP_GROUP || RUN.group || '1792128267185';   // Run 2 = "Rajin Boom"
const READONLY = process.env.READONLY === '1';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };   // audio: the voice-sample pages under public/samples (2026-11-08)
const TEXT = /^\.(html|js|mjs|css|json|svg|webmanifest)$/;   // the static files worth gzipping (audio, images and fonts are compressed already)

const clients = new Set();           // SSE connections
// a ping every 15 s (2026-10-29): Opus at xhigh can think for minutes without a token, and a silent connection is dropped
// by the phone or Tailscale without the page noticing; the player reconnects when pings stop arriving
setInterval(() => { const line = 'data: {"type":"ping"}\n\n'; for (const res of clients) { try { res.write(line); } catch { clients.delete(res); } } }, 15000).unref();
// a client that connects mid-reply gets the reply so far: the 'started' line and the latest stream text. Nothing else is
// replayed (2026-10-29): replaying finished events made a reconnecting phone re-live a reply it had already shown.
let live = null;                     // { started, stream } while the writer works
// a reply that fails says so on the phone (2026-11-01: a reply died with no sign; ST's error toast only showed in the hidden
// engine tab). ST's error toasts become alerts, its warnings only while a reply is out; a reply that ends with no message and
// no error gets its own alert. The latest alert is kept ten minutes for a phone that reconnects after it, until a reply lands.
const REPLY_KINDS = new Set(['normal', 'swipe', 'regenerate', 'continue']);
let reply = null;                    // { alerted } while a reply is being written
let lastAlert = null;                // { t, ...alert }
let engineStatus = { state: RUNS_ERROR ? 'failed' : 'starting', text: RUNS_ERROR || '' };   // the engine's last word, for a phone that connects later
// ---- the writer's provider is busy (2026-11-28, user: Vertex "Resource exhausted" took 10+ manual tries): the PC asks again on its own ----
const PROVIDER_BUSY = /resource.?exhausted|\b429\b|too many requests|rate.?limit|overloaded|\b503\b|\bunavailable\b|try again later/i;
const RETRY_MAX = 40, RETRY_WAITS = [3, 5, 8, 10, 15, 20, 25, 30];   // seconds before try n (the last one repeats)
let retry = null;                    // { attempt, kind, state: 'waiting'|'trying', nextAt, reason, since, timer, watch } while the PC retries
let lastReplyAt = 0, lastReplyKind = 'normal';
const retryInfo = () => retry && { state: retry.state, attempt: retry.attempt, max: RETRY_MAX, inMs: retry.nextAt ? Math.max(0, retry.nextAt - Date.now()) : 0, reason: retry.reason, since: retry.since };
function retryStop(why) { if (!retry) return; clearTimeout(retry.timer); clearTimeout(retry.watch); const r = retry; retry = null; broadcast({ type: 'retry', state: why, attempt: r.attempt, max: RETRY_MAX }); }
/** A busy error on a reply: schedule the next try (true), or give up after RETRY_MAX (false: the caller shows the alert). */
function retryOnBusy(ev) {
    if (!retry) retry = { attempt: 0, kind: lastReplyKind, since: Date.now() };
    clearTimeout(retry.timer); clearTimeout(retry.watch);
    if (retry.attempt >= RETRY_MAX) { retryStop('gaveup'); return false; }
    const wait = Math.round((RETRY_WAITS[Math.min(retry.attempt, RETRY_WAITS.length - 1)] + Math.random() * 2) * 1000);
    Object.assign(retry, { state: 'waiting', nextAt: Date.now() + wait, reason: String(ev.text || ev.title || '').slice(0, 160) });
    retry.timer = setTimeout(retryFire, wait);
    broadcast({ type: 'retry', ...retryInfo() });
    return true;
}
async function retryFire() {
    const r = retry; if (!r) return;
    if (await isBusy()) { if (retry === r) r.timer = setTimeout(retryFire, 3000); return; }   // ST still winding down the failed call
    if (retry !== r) return;
    r.attempt++; r.state = 'trying'; r.nextAt = 0; broadcast({ type: 'retry', ...retryInfo() });
    let res = ''; try { res = String(r.kind === 'continue' ? await engine.continueOrTrigger() : await engine.regenerate()); } catch (e) { res = 'not started: ' + (e?.message || e); }
    if (retry !== r) return;
    if (/^not started|^no swipe|could not/i.test(res)) { r.attempt--; r.state = 'waiting'; r.nextAt = Date.now() + 3000; r.timer = setTimeout(retryFire, 3000); broadcast({ type: 'retry', ...retryInfo() }); return; }
    // the outcome comes as events: a busy toast schedules the next try, a reply ends it; this catches a try that just went quiet
    r.watch = setTimeout(() => { if (retry === r && r.state === 'trying') { retryStop('noreply'); broadcast({ type: 'alert', level: 'error', title: 'No reply', text: 'The writer stopped without writing anything. Try again, or switch writers if it keeps happening.', retry: true }); } }, 600000);
}
let museJob = { running: false, started: 0, finished: 0, args: null, ideas: null, error: null };   // the last Plot Muse brainstorm (see /api/muse/*)
function broadcast(ev) {
    if (ev.type === 'toast' && ev.level === 'error' && PROVIDER_BUSY.test(`${ev.title} ${ev.text}`) && (reply || retry || Date.now() - lastReplyAt < 20000)) {
        if (reply) reply.alerted = true;
        if (retryOnBusy(ev)) { console.log('[engine] provider busy, retrying', retry?.attempt, ev.text.slice(0, 100)); return; }
        ev = { ...ev, text: `Gave up after ${RETRY_MAX} tries. ${ev.text}` };
    } else if (ev.type === 'toast' && ev.level === 'error' && retry) retryStop('failed');   // another kind of error: say it, stop trying
    if (ev.type === 'generation' && REPLY_KINDS.has(ev.kind) && ev.state === 'started') { lastReplyAt = Date.now(); lastReplyKind = ev.kind; }
    if (ev.type === 'generation' && (ev.state === 'ended' || ev.state === 'stopped')) lastReplyAt = Date.now();
    if (ev.type === 'message' && ['received', 'rendered'].includes(ev.state) && retry) retryStop('done');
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
        const r = reply; setTimeout(() => { if (reply !== r) return; reply = null; if (retry) return; if (!r.alerted) broadcast({ type: 'alert', level: 'error', title: 'No reply', text: 'The writer stopped without writing anything. Try again, or switch writers if it keeps happening.', retry: true }); }, 5000);
    }
    // a reply landed: the alert before it is answered, and its Retry (resent in every 'hello') would only write another take (audit #10)
    if (ev.type === 'message' && ev.state === 'rendered') lastAlert = null;
    if (ev.type === 'alert') lastAlert = { t: Date.now(), ...ev };
    if (ev.type === 'engine') engineStatus = { state: ev.state, text: ev.text || '' };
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
// the two replies before message i: a walk-on's introduction is often the reply before they first speak (voices.mjs learnSpeakers)
async function repliesBefore(i) { try { const st = await engine.state(); return (st.messages || []).filter((x) => !x.is_user && x.i < i).slice(-2).map((x) => x.mes); } catch { return []; } }
async function afterEvent(ev) {
    if (ev.type !== 'message' || !['rendered', 'swiped'].includes(ev.state)) return;
    const m = await engine.lastMessage().catch(() => null); if (!m || m.is_user) return;
    // ST re-renders the message before a deleted one (and fires RENDERED for it): only the last message's own event is a reply landing
    if (ev.id != null && Number(ev.id) !== m.i) return;
    if (ev.state === 'rendered') { const first = parseText(m.mes).pages.find((p) => p.text)?.text || ''; push.send('reply', { title: `${m.name} replied`, body: first.replace(/<[^>]+>/g, '').slice(0, 140), url: '/' }).catch(() => {}); }
    if (ev.state === 'rendered') castDev.maybeAuto(engine, broadcast, m.i).catch((e) => console.warn('[cast]', e.message));   // a chapter break drafts development notes in the background
    const n = ++voiceJob; broadcast({ type: 'voices', state: 'started', i: m.i });
    // stale: a newer take or reply has taken over, so the rest of this one is not voiced (audit #31)
    const r = await voices.prerender(m.mes, { before: await repliesBefore(m.i), onProgress: (p) => { if (n === voiceJob) broadcast({ type: 'voices', state: 'progress', i: m.i, ...p }); }, stale: () => n !== voiceJob });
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
// A run's own art (runs.json "art": "r4", 2026-11-25): pixel/big/index.<art>.json holds sets keyed K@<art> (folder K_<art>) and
// K@<art>_X (folder K_<art>_X). For every character it covers, its sets REPLACE that character's sets: K@<art> becomes K with
// dir K_<art> (the phone's bigUrl builds <dir>_<look> for looks), K@<art>_X becomes K@X, and every other K@* is dropped (old
// damage sets and Run 3 outfits), except KEEP_LOOKS (Mirko keeps her face in Run 4, so her Run 3 casual, gown and sleep stay;
// their folders are linked as mirko_r4_casual etc.). Runs without "art" (Run 2, Run 3) see index.json unchanged.
const KEEP_LOOKS = { mirko: ['casual', 'gown', 'sleep'] };
function overlayArt(big, art) {
    let add = {}; try { add = JSON.parse(fs.readFileSync(`${VNFX}/pixel/big/index.${art}.json`, 'utf8')); } catch { return big; }
    const tag = `@${art}`, out = { ...big }, bases = new Set();
    for (const k of Object.keys(add)) { const i = k.indexOf(tag); if (i > 0) bases.add(k.slice(0, i)); }
    for (const b of bases) for (const k of Object.keys(out)) if (k === b || (k.startsWith(`${b}@`) && !(KEEP_LOOKS[b] || []).includes(k.slice(b.length + 1)))) delete out[k];
    for (const [k, e] of Object.entries(add)) {
        const i = k.indexOf(tag); if (i <= 0) continue; const b = k.slice(0, i), rest = k.slice(i + tag.length);
        if (!rest) out[b] = { ...e, dir: `${b}_${art}` }; else if (rest.startsWith('_')) out[`${b}@${rest.slice(1)}`] = e;
    }
    return out;
}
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
    if (RUN.art) big = overlayArt(big, RUN.art);   // Run 4 (2026-11-25): its own sets from index.<art>.json replace the same characters' sets
    // a version per set (big-build rewrites every sheet of a set): a rebuilt set gets new URLs, so the phone's caches can't pair an old
    // sheet with the new eye points (2026-11-01: Sean's v2 turtleneck art showed for a day with the v3 eye glow off his face)
    for (const [k, e] of Object.entries(big)) { const stem = Object.values(e?.emos || {})[0]; const [b, look] = k.split('@'); const dir = look ? `${big[b]?.dir || b}_${look}` : (e.dir || k); try { if (stem) e.v = Math.round(fs.statSync(`${VNFX}/pixel/big/${dir}/${stem}.webp`).mtimeMs / 1000).toString(36); } catch { /* no sheet */ } }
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
    // a run's own cards (2026-11-27, user: "The reaction sprites still have dog Lilly"): <key>_<art> stands in for <key>
    if (RUN.art) for (const name of Object.keys(portraits)) { const tag = `_${RUN.art}`; if (name.endsWith(tag) && name.length > tag.length) portraits[name.slice(0, -tag.length)] = { ...portraits[name], dir: name }; }
    const pool = spritePool.alias(big);   // 'npc:<name>' entries for walk-ons that have a generic set (sprite-pool.mjs)
    const data = { backgrounds, bgMap: bg.generated || {}, bgAliases: bg.aliases || '', sprites, big, portraits, pool };
    assetsCache = { at: Date.now(), data }; return data;
}
function proxySt(req, res, p) {
    // under /user/ only the chat images (2026-11-10: /st/user/files/ handed out ST's Data Bank, every uploaded document)
    if (!/^\/(backgrounds|characters|user\/images|big|pixel)\//.test(p) || p.includes('..')) { res.writeHead(404); return res.end(); }
    if (p.startsWith('/pixel/')) {
        const local = path.normalize(path.join(PUBLIC, p));
        if (local.startsWith(path.join(PUBLIC, 'pixel') + path.sep) && statFile(local)) return sendFile(res, local, { 'Content-Type': MIME[path.extname(local)] || 'image/png', 'Cache-Control': 'no-cache' });
    }
    const u = new URL(p.startsWith('/big/') ? '/scripts/extensions/third-party/VN-Reaction-FX/pixel' + p : p.startsWith('/pixel/') ? '/scripts/extensions/third-party/VN-Reaction-FX' + p : p, ST_URL);
    const up = http.request({ host: u.hostname, port: u.port, path: u.pathname, method: 'GET', headers: { ...(stAuth ? { Authorization: stAuth } : {}), 'If-None-Match': req.headers['if-none-match'] || '' } }, (r) => {
        r.on('error', () => res.destroy());
        res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400', ...(r.headers.etag ? { ETag: r.headers.etag } : {}) });
        r.pipe(res);
    });
    // ST gone mid-file: the phone's request ends instead of the process (a second writeHead after the headers threw)
    up.setTimeout(30000, () => up.destroy(new Error('timeout')));
    up.on('error', () => { if (!res.headersSent) { res.writeHead(502); res.end(); } else res.destroy(); }); up.end();
    res.on('close', () => { if (!res.writableFinished) up.destroy(); });
}

// Run 4's Sean switch: the run's persona is written into the chat's header lock before the engine opens it (ST selects the locked
// persona when the chat opens; switching it with /persona-set inside the open chat hung the headless tab on a popup)
(function syncPersona() {
    if (!RUN.seanToggle || !RUN.persona || !GROUP) return;
    try {
        const g = JSON.parse(fs.readFileSync(`${DATA}/groups/${GROUP}.json`, 'utf8')); const f = `${DATA}/group chats/${g.chat_id}.jsonl`;
        const text = fs.readFileSync(f, 'utf8'); const nl = text.indexOf('\n'); const head = JSON.parse(nl < 0 ? text : text.slice(0, nl));
        if (head.chat_metadata?.persona === RUN.persona) return;
        head.chat_metadata = { ...(head.chat_metadata || {}), persona: RUN.persona };
        const tmp = `${f}.tmp`; fs.writeFileSync(tmp, JSON.stringify(head) + (nl < 0 ? '' : text.slice(nl))); fs.renameSync(tmp, f);
        console.log(`[run] chat persona -> ${RUN.persona}`);
    } catch (e) { console.warn(`[run] persona sync failed: ${e.message}`); }
})();
// Deep scene toggle (2026-12-07): on/off kept in deep-scene.json, the instruction text in deep-scene.txt (edit freely; read at each switch)
const DEEP_FILE = path.join(HERE, 'deep-scene.json'), DEEP_TEXT = path.join(HERE, 'deep-scene.txt');
let DEEP_ON = false; try { DEEP_ON = !!JSON.parse(fs.readFileSync(DEEP_FILE, 'utf8')).on; } catch { /* off */ }
const deepText = () => { try { return fs.readFileSync(DEEP_TEXT, 'utf8').trim(); } catch { return ''; } };
const engine = new Engine({ st: ST, url: ST_URL, groupId: GROUP, groupName: process.env.VNP_GROUP_NAME || (process.env.VNP_GROUP ? '' : RUN.groupName) || 'Rajin Boom', profile: process.env.VNP_GROUP ? '' : (RUN.profile || ''), book: process.env.VNP_GROUP ? '' : (RUN.book || ''), readonly: READONLY, onEvent: broadcast, mode: RUN.seanToggle ? { player: RUN.player ?? '', persona: RUN.persona || '' } : null });   // book: the run's lorebook for Secrets / Undercurrents
engine.deep = DEEP_ON ? deepText() : '';   // applied by engine.open() on every (re)load

// NanoGPT model picker (2026-12-07, user: "a nanogpt preset that lets me just choose from all models available ... we might have to
// adjust memory and context per model chosen"). One ST profile (PICK_PROFILE, on the balance key that sees every model) and its
// Run 4 presets; the phone picks the model. The sizing per model is public/ngplan.mjs (shared with the phone): context = the limit, at most 300k unless asked
// for; reply room = max output, at most 32k and a quarter of the context; lorebook budget % sized so the rules
// and cards and about 30k of recent chat still fit, 10-50% (50% = every other writer's). Kept in nanogpt-pick.json.
const PICK_FILE = path.join(HERE, 'nanogpt-pick.json');
const PICK_PROFILE = 'NanoGPT (pick a model) - Run 4', PICK_KEY_LABEL = 'NanoGPT balance (Kimi)';
let PICK = null; try { PICK = JSON.parse(fs.readFileSync(PICK_FILE, 'utf8')); } catch { /* none yet */ }
engine.pick = PICK;
let ngModels = { at: 0, list: null, error: '' };
function ngKey() {
    const k = JSON.parse(fs.readFileSync(path.join(ST, 'data', 'default-user', 'secrets.json'), 'utf8')).api_key_nanogpt;
    const a = Array.isArray(k) ? k : [{ value: k }];
    return (a.find((x) => x.label === PICK_KEY_LABEL) || a.find((x) => x.active) || a[0])?.value || '';
}
async function nanoModels(force = false) {
    if (!force && ngModels.list && Date.now() - ngModels.at < 6 * 3600e3) return ngModels.list;
    const r = await fetch('https://nano-gpt.com/api/v1/models?detailed=true', { headers: { Authorization: `Bearer ${ngKey()}`, 'User-Agent': 'vn-player' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`NanoGPT model list: HTTP ${r.status}`);
    const data = (await r.json()).data || [];
    ngModels = { at: Date.now(), error: '', list: data.filter((m) => /->text$/.test(m.architecture?.modality || '->text') && m.available !== false).map((m) => {
        const x = { id: m.id, name: m.name || m.id, cat: m.category || '', by: m.owned_by || '', ctx: m.context_length || 0, maxOut: m.max_output_tokens || 0,
            in: m.pricing?.prompt ?? null, out: m.pricing?.completion ?? null, sub: !!m.subscription?.included, subX: m.subscription?.inputTokenMultiplier || 1,
            reasoning: !!m.capabilities?.reasoning, efforts: m.reasoning_efforts || [], open: !!m.open_weights };
        x.plan = pickPlan(x); return x;
    }) };
    return ngModels.list;
}

const acceptsGzip = (req) => /\bgzip\b/i.test(req?.headers?.['accept-encoding'] || '');
// JSON answers over 1 KB go gzipped when the phone takes it (audit #33: the whole chat went out plain, up to three times a turn)
const json = (res, code, obj, extra = {}) => {
    const buf = Buffer.from(JSON.stringify(obj)); const head = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ...extra };
    if (buf.length > 1024 && acceptsGzip(res.req)) {
        return zlib.gzip(buf, (err, gz) => { if (res.destroyed) return; if (err) { res.writeHead(code, head); return res.end(buf); } res.writeHead(code, { ...head, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' }); res.end(gz); });
    }
    res.writeHead(code, head); res.end(buf);
};
// the request body (audit #38): kept as bytes and decoded once (a character split across two chunks came out garbled), too big
// is a 413 instead of a request that never answers, and JSON that will not parse is a 400 instead of {}
class HttpError extends Error { constructor(code, message) { super(message); this.code = code; } }
const body = (req, limit = 12e6) => new Promise((resolve, reject) => {
    const parts = []; let size = 0, over = false;
    req.on('data', (c) => { if (over) return; size += c.length; if (size > limit) { over = true; parts.length = 0; reject(new HttpError(413, 'too large')); } else parts.push(c); });   // the rest drains unread
    req.on('end', () => {
        if (over) return; const s = Buffer.concat(parts).toString('utf8'); if (!s.trim()) return resolve({});
        let v; try { v = JSON.parse(s); } catch { return reject(new HttpError(400, 'bad JSON')); }
        if (!v || typeof v !== 'object' || Array.isArray(v)) return reject(new HttpError(400, 'the body must be a JSON object'));
        resolve(v);
    });
    req.on('error', reject);
});
// one test for "ST is writing" (engine.busy, the same one state().generating uses): what changes the chat or starts a reply waits
const isBusy = () => engine.busy().catch(() => false);
const BUSY = (res) => json(res, 409, { error: 'busy' });
// the engine's one-word outcomes as HTTP: a message that is not there, a take or chat that moved on meanwhile
const OUTCOME = { 'no message': 404, 'take changed': 409, 'chat changed': 409, 'bad split': 400 };
const answer = (res, r) => (r === 'ok' || String(r).startsWith('ok:') ? json(res, 200, { result: r }) : json(res, OUTCOME[r] || 502, { error: String(r) }));
// every slash command from the phone takes this one path: the /api/slash route, and a line typed into the send box that starts with
// "/" (ST runs such a line as commands, any commands: 2026-11-10, it now meets the same whitelist)
async function runSlash(res, cmd, sent = false) {
    const chk = checkSlash(cmd); if (!chk.ok) return json(res, 400, { error: `refused: ${chk.why}` });
    if (chk.busy && await isBusy()) return BUSY(res);
    const r = String(await engine.slash(cmd));
    if (/^(refused|error):/.test(r)) return json(res, r.startsWith('refused') ? 400 : 502, { error: r });
    if (chk.name === 'profile') { await new Promise((ok) => setTimeout(ok, 3000)); await engine.ensureMode(); await engine.applyPick(); }   // a writer change keeps the mode's preset; the NanoGPT pick (or the usual lore budget) follows
    return json(res, 200, sent ? { result: 'sent', command: chk.name, output: r } : { result: r });
}

// a file through a stream that can fail (audit #29: a read stream with no error listener took the process down): the headers go out
// once the file is open, so a file pruned or locked meanwhile is a 404/500 instead of a crash
const statFile = (f) => { try { const s = fs.statSync(f); return s.isFile() ? s : null; } catch { return null; } };
function sendFile(res, file, head, gzip = false) {
    const src = fs.createReadStream(file);
    src.on('error', (e) => { console.warn('[file]', path.basename(file), e.code || e.message); if (!res.headersSent) { res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end(); } else res.destroy(); });
    src.on('open', () => {
        if (!gzip) { res.writeHead(200, head); src.pipe(res); return; }
        res.writeHead(200, { ...head, 'Content-Encoding': 'gzip' });
        const gz = zlib.createGzip(); gz.on('error', () => res.destroy()); src.pipe(gz).pipe(res);
    });
    res.on('close', () => src.destroy());
}
// the browser's copy is current: If-None-Match decides when it is sent (weak comparison), else If-Modified-Since to the second
function notModified(req, tag, mtimeMs) {
    const inm = req.headers['if-none-match'];
    if (inm) return inm.trim() === '*' || inm.split(',').some((t) => t.trim().replace(/^W\//, '') === tag.replace(/^W\//, ''));
    const ims = Date.parse(req.headers['if-modified-since'] || ''); return !Number.isNaN(ims) && Math.floor(mtimeMs / 1000) <= Math.floor(ims / 1000);
}
// the player's build (2026-11-10): a short hash over the shell files' names, sizes and times, sent in 'hello' so an open phone
// reloads after an update instead of running the old shell against the new server; recomputed at most every 5 s
let buildCache = { at: 0, v: '' };
function build() {
    if (buildCache.v && Date.now() - buildCache.at < 5000) return buildCache.v;
    const h = crypto.createHash('sha1');
    try {
        const files = fs.readdirSync(PUBLIC).filter((f) => /\.(html|js|mjs|css|json|webmanifest)$/i.test(f)).sort().map((f) => [f, path.join(PUBLIC, f)]);
        for (const [f, full] of [...files, ['cast.json', path.join(HERE, 'cast.json')]]) { const s = statFile(full); if (s) h.update(`${f}:${s.size}:${Math.round(s.mtimeMs)}\n`); }   // + cast.json, served as /cast.json
    } catch { /* no public folder */ }
    buildCache = { at: Date.now(), v: h.digest('hex').slice(0, 10) }; return buildCache.v;
}

async function handle(req, res) {
    try {
        const url = new URL(req.url, 'http://x');   // inside the try (audit #29): a request line it cannot parse threw past the catch
        if (url.pathname === '/api/events') {
            res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'Access-Control-Allow-Origin': '*' });
            res.write(`data: ${JSON.stringify({ type: 'hello', ready: engine.ready, readonly: READONLY, writing: !!live, build: build(), engine: engineStatus, alert: lastAlert && Date.now() - lastAlert.t < 600000 ? lastAlert : null, retry: retryInfo() || null })}\n\n`);
            if (live) { res.write(live.started); if (live.stream) res.write(live.stream); }
            clients.add(res); req.on('close', () => clients.delete(res)); res.on('error', () => clients.delete(res));
            return;
        }
        if (url.pathname === '/api/health') return json(res, 200, { ok: true, ready: engine.ready, readonly: READONLY, clients: clients.size });
        if (!engine.ready && url.pathname.startsWith('/api/')) return json(res, 503, { error: RUNS_ERROR || 'engine starting', ...(engineStatus.text ? { detail: engineStatus.text } : {}) });
        if (url.pathname === '/api/state') {   // ?since=N: only messages N.. (plus total, the chat's length), for the phone's catch-up
            const runInfo = { id: RUN.id || '', player: RUN.player ?? 'Sean', noDamage: !!RUN.noDamage };   // Run 4: player '' = director mode
            const s = url.searchParams.get('since'); if (s == null) return json(res, 200, { ...(await engine.state()), run: runInfo, deep: DEEP_ON, ngpick: PICK, ngProfile: PICK_PROFILE });
            const since = Number(s); if (!Number.isInteger(since) || since < 0) return json(res, 400, { error: 'since must be a message index' });
            return json(res, 200, { ...(await engine.state({ since })), run: runInfo, deep: DEEP_ON, ngpick: PICK, ngProfile: PICK_PROFILE });
        }
        if (req.method === 'POST' && url.pathname === '/api/send') {   // "sent" only when ST took the line (engine.send), else 409 busy / 502 why
            const b = await body(req); if (typeof b.text !== 'string' || !b.text.trim()) return json(res, 400, { error: 'empty' });
            if (b.text.trim().startsWith('/')) return runSlash(res, b.text, true);
            retryStop('stopped');
            if (await isBusy()) return BUSY(res);
            const r = await engine.send(b.text); return r === 'sent' ? json(res, 200, { result: 'sent' }) : json(res, 502, { error: r });
        }
        if (req.method === 'POST' && url.pathname === '/api/swipe') { const b = await body(req); retryStop('stopped'); if (await isBusy()) return BUSY(res); return json(res, 200, { result: await engine.swipe(b.dir) }); }
        if (req.method === 'POST' && url.pathname === '/api/regenerate') { retryStop('stopped'); if (await isBusy()) return BUSY(res); const r = await engine.regenerate(); return /^(new take|no reply yet)/.test(r) ? json(res, 200, { result: r }) : json(res, 502, { error: r }); }
        if (req.method === 'POST' && url.pathname === '/api/stop') { retryStop('stopped'); return json(res, 200, { result: await engine.stop() }); }
        if (req.method === 'POST' && url.pathname === '/api/retry/stop') { const was = !!retry; retryStop('stopped'); if (was && await isBusy()) await engine.stop(); return json(res, 200, { result: was ? 'stopped' : 'not retrying' }); }
        // edit / delete / split check their input (audit #8: Number(null) is 0, so a malformed delete removed the opening message)
        if (req.method === 'POST' && url.pathname === '/api/edit') {   // {i, text, swipe?}: swipe = the take the editor opened on; another take showing now is 409
            const b = await body(req);
            if (!Number.isInteger(b.i) || b.i < 0) return json(res, 400, { error: 'i must be a message index' });
            if (typeof b.text !== 'string') return json(res, 400, { error: 'text must be a string' });
            if (b.swipe != null && (!Number.isInteger(b.swipe) || b.swipe < 0)) return json(res, 400, { error: 'swipe must be a take index' });
            if (await isBusy()) return BUSY(res);
            return answer(res, await engine.edit(b.i, b.text, b.swipe ?? null));
        }
        if (req.method === 'POST' && url.pathname === '/api/delete') {   // {i, last?}: delete that message (the player confirms first); last: only while it is still the last one
            const b = await body(req); if (!Number.isInteger(b.i) || b.i < 0) return json(res, 400, { error: 'i must be a message index' });
            if (await isBusy()) return BUSY(res);
            return answer(res, await engine.remove(b.i, b.last === true));
        }
        if (req.method === 'POST' && url.pathname === '/api/split') {   // the tail of message i (from char `keep`) becomes the writer's own message
            const b = await body(req); if (!Number.isInteger(b.i) || b.i < 0 || !Number.isInteger(b.keep) || b.keep < 1) return json(res, 400, { error: 'i and keep must be whole numbers' });
            if (await isBusy()) return BUSY(res);
            return answer(res, await engine.split(b.i, b.keep));
        }
        if (req.method === 'POST' && url.pathname === '/api/attach') { const b = await body(req); if (!/^data:image\//.test(String(b.dataUrl || ''))) return json(res, 400, { error: 'image data URL only' }); return json(res, 200, { result: await engine.attach(b.dataUrl, b.name) }); }
        if (req.method === 'POST' && url.pathname === '/api/impersonate') { const b = await body(req); if (await isBusy()) return BUSY(res); return json(res, 200, { text: await engine.impersonate(b.hint) }); }
        if (req.method === 'POST' && url.pathname === '/api/mute') { const b = await body(req); return json(res, 200, { result: await engine.mute(b.name, b.on) }); }
        if (req.method === 'POST' && url.pathname === '/api/vnfx') { const b = await body(req); if (!/^[a-zA-Z]+$/.test(String(b.fn || ''))) return json(res, 400, { error: 'fn' }); return json(res, 200, await engine.api(b.fn, b.args || [])); }
        if (url.pathname === '/api/runs') return json(res, 200, { active: RUNS.active, sean: RUN.seanToggle ? { on: RUN.player === 'Sean', falcon: RUN.player === 'White Falcon', canFalcon: !!RUN.seanToggle.falcon } : null, runs: Object.fromEntries(Object.entries(RUNS.runs || {}).map(([k, r]) => [k, { label: r.label || k }])) });
        if (req.method === 'POST' && url.pathname === '/api/sean') {   // Run 4: Sean is back on/off; saved in runs.json, then a restart
            const b = await body(req); const t = RUN.seanToggle; if (!t) return json(res, 400, { error: 'this run has no Sean switch' });
            // mode: director | falcon (2026-11-26: the user plays White Falcon until Sean's return) | sean; the old { on } still works
            const mode = b.mode || (b.on ? 'sean' : 'director'); const PL = { director: '', falcon: 'White Falcon', sean: 'Sean' };
            if (!(mode in PL) || (mode === 'falcon' && !t.falcon)) return json(res, 400, { error: 'unknown mode' });
            if (PL[mode] === (RUN.player ?? '')) return json(res, 200, { ok: true, same: true });
            const all = JSON.parse(fs.readFileSync(RUNS_FILE, 'utf8')); Object.assign(all.runs[RUN.id], { player: PL[mode], persona: { director: t.off, falcon: t.falcon, sean: t.on }[mode] });
            const tmp = `${RUNS_FILE}.tmp`; fs.writeFileSync(tmp, JSON.stringify(all, null, 2) + '\n'); fs.renameSync(tmp, RUNS_FILE);
            json(res, 200, { ok: true, restarting: true }); setTimeout(() => process.exit(0), 400); return;
        }
        if (req.method === 'POST' && url.pathname === '/api/run') {   // switch the story: save, answer, exit; the launcher restarts us on it
            const b = await body(req); const id = String(b.id || '');
            if (!RUNS.runs?.[id]) return json(res, 400, { error: 'unknown run' });
            if (id === RUNS.active) return json(res, 200, { ok: true, same: true });
            setActive(id);   // atomic: a crash mid-write cannot leave runs.json half-written
            json(res, 200, { ok: true, restarting: true }); setTimeout(() => process.exit(0), 400); return;
        }
        // Plot Muse as a background job (2026-11-07): a brainstorm reads the whole story and takes 2-3 minutes; the phone's own
        // request died when the screen locked and the ideas were lost. The server runs it and keeps the last result; the sheet polls.
        if (req.method === 'POST' && url.pathname === '/api/muse/start') {
            const b = await body(req);
            if (!museJob.running) {
                museJob = { running: true, started: Date.now(), args: { horizon: b.horizon || 'both', count: Number(b.count) || 5, focus: String(b.focus || '') }, ideas: null, error: null, finished: 0 };
                engine.api('museIdeas', [museJob.args]).then((r) => { museJob.ideas = r?.error ? null : (r?.result ?? r); museJob.error = r?.error || null; }, (e) => { museJob.error = String(e?.message || e); }).finally(() => { museJob.running = false; museJob.finished = Date.now(); });
            }
            return json(res, 200, { running: museJob.running, started: museJob.started });
        }
        if (url.pathname === '/api/muse/status') return json(res, 200, { running: museJob.running, started: museJob.started, finished: museJob.finished, args: museJob.args, ideas: museJob.ideas, error: museJob.error });
        if (req.method === 'POST' && url.pathname === '/api/guided') { const b = await body(req); if (await isBusy()) return BUSY(res); return json(res, 200, { result: await engine.guided(b.kind, b.text, b.member) }); }
        if (url.pathname === '/api/deep') {   // GET {on} | POST {on}: the deep-scene toggle (next replies; the one being written is not changed)
            if (req.method === 'POST') {
                const b = await body(req); DEEP_ON = !!b.on;
                try { fs.writeFileSync(DEEP_FILE, JSON.stringify({ on: DEEP_ON })); } catch { /* keep going */ }
                await engine.setDeep(DEEP_ON ? deepText() : ''); broadcast({ type: 'deep', on: DEEP_ON });
            }
            return json(res, 200, { on: DEEP_ON });
        }
        if (url.pathname === '/api/nanogpt/models') {   // GET: every NanoGPT text model with its plan (?fresh re-reads the list)
            try { return json(res, 200, { profile: PICK_PROFILE, pick: PICK, models: await nanoModels(url.searchParams.has('fresh')) }); }
            catch (err) { return json(res, 502, { error: String(err?.message || err) }); }
        }
        if (url.pathname === '/api/nanogpt/pick') {   // GET {profile, pick} | POST {model, ctx?}: pick a model (and switch the writer to the NanoGPT profile)
            if (req.method !== 'POST') return json(res, 200, { profile: PICK_PROFILE, pick: PICK });
            const b = await body(req); if (await isBusy()) return BUSY(res);
            let m; try { m = (await nanoModels()).find((x) => x.id === b.model); } catch (err) { return json(res, 502, { error: String(err?.message || err) }); }
            if (!m) return json(res, 404, { error: `no NanoGPT model ${b.model}` });
            const plan = pickPlan(m, Number(b.ctx) || 0);
            if (plan.fit === 'too small') return json(res, 400, { error: `${m.name} holds ${Math.round(m.ctx / 1000)}k tokens: too small for Run 4's rules and cards` });
            PICK = { profile: PICK_PROFILE, model: m.id, name: m.name, want: Number(b.ctx) || 0, ctx: plan.ctx, out: plan.out, effort: plan.effort, wi: plan.wi, wiNormal: PICK_RULES.WI_NORMAL, lore: plan.lore, cost: plan.cost, sub: m.sub, at: new Date().toISOString() };
            try { fs.writeFileSync(PICK_FILE, JSON.stringify(PICK, null, 1)); } catch { /* keep going */ }
            let r = await engine.setPick(PICK);
            if (r === 'other writer') {   // switch the writer like the menu does, then the pick lands
                await engine.slash(`/profile ${PICK_PROFILE}`); await new Promise((ok) => setTimeout(ok, 3000)); await engine.ensureMode();
                for (let i = 0; i < 6 && !/^(ok|error)/.test(r = await engine.applyPick()); i++) await new Promise((ok) => setTimeout(ok, 2500));
            }
            broadcast({ type: 'ngpick', pick: PICK });
            return /^ok/.test(r) ? json(res, 200, { result: r, pick: PICK }) : json(res, 502, { error: r, pick: PICK });
        }
        if (req.method === 'POST' && url.pathname === '/api/slash') { const b = await body(req); return runSlash(res, b.cmd); }   // refused 400, busy 409 (commands that write or delete)
        if (url.pathname === '/api/prompt') return json(res, 200, await engine.prompts(Number(url.searchParams.get('n')) || 2, { dry: url.searchParams.has('dry') }));   // the last n prompts as sent, or ?dry: the next one assembled without sending (cache diagnostics)
        if (url.pathname === '/api/memory') { const b = req.method === 'POST' ? await body(req) : {}; return json(res, 200, await engine.memory(b.op || 'status', b.args || {})); }   // the memory stack: status, or {op:'prompt', args:{text}}
        if (url.pathname === '/api/cast' && req.method === 'GET') return json(res, 200, await castDev.roster(engine, { fresh: url.searchParams.has('fresh') }));   // the Cast sheet: who has been around, base cards, development notes
        if (req.method === 'POST' && url.pathname.startsWith('/api/cast/')) { const b = await body(req); try { return json(res, 200, await castDev.op(engine, url.pathname.slice('/api/cast/'.length), b, broadcast)); } catch (e) { return json(res, 400, { error: e.message }); } }
        if (url.pathname === '/api/lore') { const b = req.method === 'POST' ? await body(req) : {}; return json(res, 200, await engine.lore(b.op || 'list', b.args || {})); }   // lorebooks: list | get {book,uid} | append {book,uid,text,before,sep} | secrets | secret {text} (the Author's Secrets entry) | currents | current {text} (the Undercurrents entry)
        if (url.pathname === '/api/assets') return json(res, 200, assets());
        if (req.method === 'POST' && url.pathname === '/api/sprite-pool') {   // {name}: the generic sprite set for a speaker without one (assigned once, remembered)
            const b = await body(req); const name = String(b.name || '').trim(); if (!name) return json(res, 400, { error: 'name' });
            try { const m = await engine.lastMessage(); if (m && !m.is_user) voices.learnSpeakers(m.mes, { before: await repliesBefore(m.i) }); } catch { /* no message */ }   // gender / type from the story first
            const big = assets().big; const a = spritePool.assign(name, big); if (!a) return json(res, 200, { key: null });
            assetsCache = null; return json(res, 200, { key: spritePool.npcKey(name), set: a.set, name: a.name, gender: a.gender, entry: { ...big[`gen_${a.set}`], dir: `gen_${a.set}` } });
        }
        // voices come from the PC's cache (rendered through Breeze here, once)
        if (req.method === 'POST' && url.pathname === '/api/voice') { const b = await body(req); try { const f = await voices.render({ who: String(b.who || ''), kind: b.kind, text: String(b.text || '') }); return sendFile(res, f, { 'Content-Type': voices.mimeOf(f), 'Cache-Control': 'private, max-age=86400', 'Access-Control-Allow-Origin': '*' }); } catch (e) { return json(res, 502, { error: String(e.message || e) }); } }
        if (url.pathname === '/api/voices/status') { const m = await engine.lastMessage().catch(() => null); return json(res, 200, { ...(m ? { i: m.i, ...voices.readyCount(m.mes, { user: m.is_user }) } : {}), ...voices.providerInfo() }); }
        if (req.method === 'POST' && url.pathname === '/api/voices/redo') {   // {who:[names]}: drop those speakers' cached lines in the last reply and voice them again (after a voice change)
            const b = await body(req); const m = await engine.lastMessage().catch(() => null); if (!m) return json(res, 400, { error: 'no message' });
            const who = Array.isArray(b.who) ? b.who.map(String) : String(b.who || '').split(',').map((x) => x.trim()).filter(Boolean); if (!who.length) return json(res, 400, { error: 'who' });
            const dropped = voices.forget(m.mes, who, { user: m.is_user }); if (!m.is_user) afterEvent({ type: 'message', state: 'swiped', id: m.i }).catch(() => {});
            return json(res, 200, { i: m.i, dropped, who });
        }
        if (req.method === 'POST' && url.pathname === '/api/voices/prerender') { afterEvent({ type: 'message', state: 'swiped' }).catch(() => {}); return json(res, 200, { result: 'started' }); }
        // Web Push: the phone subscribes once (needs the https origin); the server pings it when the story is ready
        if (url.pathname === '/api/push/key') return json(res, 200, { key: push.publicKey(), count: push.count(), https: !!tls, host: process.env.VNP_HTTPS_HOST || 'seanieboom.tail909428.ts.net', port: HTTPS_PORT, off: push.disabled() });   // off: why push is switched off (push.json unreadable), else null
        if (req.method === 'POST' && url.pathname === '/api/push/subscribe') { const b = await body(req); return json(res, 200, push.subscribe(b.subscription, b.prefs)); }
        if (req.method === 'POST' && url.pathname === '/api/push/unsubscribe') { const b = await body(req); return json(res, 200, push.unsubscribe(String(b.endpoint || ''))); }
        if (req.method === 'POST' && url.pathname === '/api/push/test') return json(res, 200, { sent: await push.send('test', { title: 'VN Player', body: 'Notifications work. The story will reach you here.', url: '/' }) });
        if (url.pathname.startsWith('/st/')) return proxySt(req, res, url.pathname.slice(3));
        // static player: validators (ETag, Last-Modified) answer an unchanged file with 304, and text goes gzipped (audit #33: the
        // 566 KB shell went out whole on every load). Audio, images and fonts go as they are.
        const p = url.pathname === '/' ? '/index.html' : url.pathname;
        const file = p === '/cast.json' ? path.join(HERE, 'cast.json') : path.normalize(path.join(PUBLIC, p));
        const st = file.startsWith(PUBLIC + path.sep) || file === path.join(HERE, 'cast.json') ? statFile(file) : null;
        if (!st) { res.writeHead(404); return res.end('not found'); }
        const ext = path.extname(file).toLowerCase(), text = TEXT.test(ext), gz = text && acceptsGzip(req);
        const tag = `W/"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}${gz ? '-gz' : ''}"`;
        const valid = { 'Cache-Control': 'no-cache', ETag: tag, 'Last-Modified': st.mtime.toUTCString(), ...(text ? { Vary: 'Accept-Encoding' } : {}) };
        if (notModified(req, tag, st.mtimeMs)) { res.writeHead(304, valid); return res.end(); }
        return sendFile(res, file, { 'Content-Type': MIME[ext] || 'application/octet-stream', ...valid, ...(gz ? {} : { 'Content-Length': st.size }) }, gz);
    } catch (err) {
        if (err instanceof HttpError) return json(res, err.code, { error: err.message }, err.code === 413 ? { Connection: 'close' } : {});
        console.error(err);
        if (res.headersSent) return res.destroy();
        json(res, 500, { error: String(err.message || err) });
    }
}
const server = http.createServer(handle);

// HTTPS for the phone (service worker + push need a secure origin): the Tailscale certificate for this PC, made with
//   tailscale cert --cert-file certs/tailscale.crt --key-file certs/tailscale.key seanieboom.tail909428.ts.net
const HTTPS_PORT = Number(process.env.VNP_HTTPS_PORT) || 8443;
let tls = null; try { tls = { cert: fs.readFileSync(path.join(HERE, 'certs', 'tailscale.crt')), key: fs.readFileSync(path.join(HERE, 'certs', 'tailscale.key')) }; } catch { /* no certificate yet: http only */ }
// the engine opens its ST tab only once every port is ours: a port already taken means another copy is running, and a second tab
// on the same chat would overwrite its saves, so this copy stops instead
let waiting = tls ? 2 : 1;
function listen(srv, port, label) {
    const failed = (e) => { console.error(`[server] cannot listen on ${port}: ${e.code || e.message}. Is another VN Player running?`); process.exit(1); };
    srv.once('error', failed);
    srv.listen(port, '0.0.0.0', () => { srv.off('error', failed); srv.on('error', (e) => console.error('[server]', e)); console.log(label); if (--waiting === 0) startEngine(); });
}
function startEngine() {
    fs.writeFileSync(path.join(HERE, 'server.pid'), String(process.pid));   // only now: a copy refused at listen must not overwrite the running one's pid
    if (RUNS_ERROR) { console.error(`[engine] not started: ${RUNS_ERROR}`); return; }   // the phone hears why in 'hello' and every /api answer
    engine.start().catch((err) => { console.error('engine failed:', err); broadcast({ type: 'engine', state: 'failed', text: String(err.message || err) }); });   // start() retries by itself; this is the last resort
}
listen(server, PORT, `vn-player on http://0.0.0.0:${PORT}${READONLY ? ' (READONLY engine)' : ''}`);
if (tls) listen(https.createServer(tls, handle), HTTPS_PORT, `vn-player on https://seanieboom.tail909428.ts.net:${HTTPS_PORT}`);
process.on('SIGINT', async () => { await engine.close(); process.exit(0); });
