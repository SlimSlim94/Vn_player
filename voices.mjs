// Voices on the PC (2026-10-26): the server renders every line of a reply through Breeze the moment it lands, so the phone
// can be closed while the voices cook, and serves them from a disk cache afterwards. The page split and the voice rules
// are the player's own (public/parse.mjs, cast.json), so the keys match what the phone asks for.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse, plain, words } from './public/parse.mjs';
import * as fish from './fish.mjs';
import * as sing from './sing.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const DIR = path.join(HERE, 'voices');
const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
// the provider: VNP_TTS=fish|breeze; unset = Fish when a key is present, else Breeze
export const PROVIDER = (process.env.VNP_TTS || (fish.available() ? 'fish' : 'breeze')).toLowerCase() === 'fish' && fish.available() ? 'fish' : 'breeze';
const MAX_FILES = 700;
fs.mkdirSync(DIR, { recursive: true });
let cast = null; const castPath = path.join(HERE, 'cast.json');
function castData() { if (!cast) cast = JSON.parse(fs.readFileSync(castPath, 'utf8')); return cast; }
const inflight = new Map();   // key -> Promise<file>

// VN-FX's own voice choice: the speaker resolves to a roster key (pixel-stage ROSTER, via cast.json), the cast's clone +
// direction when there is one, the Narrator's voice for a woman on the roster's female list, the male default otherwise.
// FX cards ("Broadcast") are read by the Narrator.
let keyByName = null;
export function keyOfName(name) {
    const c = castData(); if (!keyByName) { keyByName = new Map(); for (const [k, r] of Object.entries(c.roster || {})) { keyByName.set(k, k); for (const n of (Array.isArray(r) ? r : r?.names || [])) keyByName.set(String(n).toLowerCase(), k); } }
    const l = String(name || '').trim().toLowerCase(); if (!l) return null;
    if (keyByName.has(l)) return keyByName.get(l);
    const a = c.aliases?.[l]; if (a && keyByName.has(String(a).toLowerCase())) return keyByName.get(String(a).toLowerCase());
    return [...keyByName.keys()].find((n) => n.length > 3 && l.split(/\s+/).includes(n)) ? keyByName.get([...keyByName.keys()].find((n) => n.length > 3 && l.split(/\s+/).includes(n))) : null;
}
export function voiceFor(name) {
    const c = castData(); const raw = /^broadcast$/i.test(String(name || '').trim()) ? 'Narrator' : String(name || '').trim(); const l = raw.toLowerCase(); const key = keyOfName(raw);
    const names = key ? [key, ...(c.roster[key] || [])].map((n) => String(n).toLowerCase()) : [l];   // every name that means this character, so "Mina" finds the Ashido voice or direction and vice versa
    const canon = c.aliases?.[l] || Object.keys(c.voices).find((k) => names.includes(k.toLowerCase())) || Object.keys(c.directions).find((k) => names.includes(k.toLowerCase())) || Object.keys(c.voices).find((k) => l.split(/\s+/).includes(k.toLowerCase())) || raw;
    const find = (o) => o[canon] || o[raw] || o[Object.keys(o).find((k) => k.toLowerCase() === canon.toLowerCase()) || ''];
    let ref = find(c.voices);
    if (!ref) ref = (key ? (c.female || []).includes(key) : (c.female || []).some((f) => l === f || l.split(/\s+/).includes(f) || canon.toLowerCase() === f)) ? c.voices.Narrator : c.male;
    return { ref: String(ref).replace(/^ref:/, ''), instruction: find(c.directions) || c.any, canon, key };
}
export const keyOf = (who, text) => `${PROVIDER === 'fish' ? 'fish|' : ''}${who}|${plain(text)}`;   // Breeze keys are the old ones, so a rollback finds its cache
const hash = (k) => crypto.createHash('sha1').update(k).digest('hex');
function cachedFile(key) { const h = hash(key); for (const ext of ['wav', 'mp3', 'ogg', 'bin']) { const f = path.join(DIR, `${h}.${ext}`); if (fs.existsSync(f)) { try { const t = new Date(); fs.utimesSync(f, t, t); } catch { /* ignore */ } return f; } } return null; }
const extOf = (ct) => /wav/.test(ct) ? 'wav' : /mpeg|mp3/.test(ct) ? 'mp3' : /ogg/.test(ct) ? 'ogg' : 'bin';

/** The audio file for one page ({ who, kind, text }); rendered through Breeze when not cached. Throws when Breeze cannot. */
export function render(page) {
    const key = keyOf(page.who, page.text); const hit = cachedFile(key); if (hit) return Promise.resolve(hit);
    if (inflight.has(key)) return inflight.get(key);
    const job = (async () => {
        let text = plain(page.text); if (!text) throw new Error('empty');
        // Breeze answers 500 to a middle dot ("HERO COSTUME · FIRST FIELD USE"), and a card's row separators are read as sentence breaks
        text = text.replace(/\s*\|\|\s*/g, '. ').replace(/\s*[·•]\s*/g, ', ').replace(/([.!?])\s*\.\s/g, '$1 ').replace(/\s+/g, ' ').trim();
        // a "NOW PLAYING" radio card (an FX block: FM 89.4 · NOW PLAYING / WHAT I'VE DONE / LINKIN PARK) is read as a sentence, not a station number
        if (page.kind === 'callout' && /now\s+playing/i.test(text)) { const rows = String(page.text).split(' || ').map((r) => plain(r)).filter(Boolean); const k = rows.findIndex((r) => /now\s+playing/i.test(r)); const after = (rows[k].split(/now\s+playing/i)[1] || '').replace(/^[\s:·\-–—]+/, ''); const rest = [after, ...rows.slice(k + 1)].filter(Boolean); const tc = (t) => /[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s(\-/"“])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\bi\b/g, 'I'); if (rest[0]) text = `The radio plays ${tc(rest[0])}${rest[1] ? ' by ' + tc(rest[1]) : ''}.`; }
        const v = voiceFor(page.who);
        if (v.canon === 'Sean' && page.kind === 'say' && words(text) >= 3) {   // Sean's lines are sung when the library knows the lyric (sing.mjs: recorded a cappella takes, no model)
            const sung = sing.render(text);
            if (sung) { const f = path.join(DIR, `${hash(key)}.wav`); fs.writeFileSync(f, sung.buf); prune(); console.log(`[sing] ${sung.title} (${sung.seconds.toFixed(1)}s)`); return f; }
        }
        if (PROVIDER === 'fish') {   // Fish Audio: a library voice id for the character when cast-fish.json names one, else its clip as a private clone
            const c = castData(); const nref = String(c.voices.Narrator).replace(/^ref:/, ''), mref = String(c.male).replace(/^ref:/, '');
            const clip = fish.clipFor(v.canon, v.key, page.who); const ref = clip || v.ref;   // a clip named for the character beats the cast.json fallback
            const fv = fish.libraryVoice(v.canon, v.key, page.who, !clip && v.ref === nref ? 'Narrator' : !clip && v.ref === mref ? 'default' : '');
            const out = await fish.tts(page, { ref: fv ? null : ref, voice: fv, canon: v.canon, direction: page.kind === 'say' ? fish.directionFor(v.canon, v.key, page.who) : '' });
            const f = path.join(DIR, `${hash(key)}.${extOf(out.contentType)}`); fs.writeFileSync(f, out.buf); prune(); return f;
        }
        let r = null;
        {
            const tone = (String(page.text).match(/\[\s*tone\s*:\s*([^\]]{1,80})\]/i) || [])[1];
            r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction: tone ? `${v.instruction} This line: ${tone}.` : v.instruction, language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(180000) });
            if (!r.ok) throw new Error('tts ' + r.status);
        }
        const buf = Buffer.from(await r.arrayBuffer()); const f = path.join(DIR, `${hash(key)}.${extOf(r.headers.get('content-type') || '')}`);
        fs.writeFileSync(f, buf); prune(); return f;
    })();
    inflight.set(key, job); job.finally(() => inflight.delete(key)).catch(() => {});
    return job;
}
function prune() {   // the cache stays small: the oldest files go first
    try {
        const files = fs.readdirSync(DIR).map((n) => ({ n, t: fs.statSync(path.join(DIR, n)).mtimeMs })).sort((a, b) => a.t - b.t);
        for (const f of files.slice(0, Math.max(0, files.length - MAX_FILES))) fs.unlinkSync(path.join(DIR, f.n));
    } catch { /* ignore */ }
}
/** Pre-render a whole message (three lanes, like the phone did); resolves with { done, failed, total } when every line is tried. */
export async function prerender(mes, { user = false, onProgress = null } = {}) {
    const { pages } = parse(mes, { user });
    const todo = pages.filter((p) => plain(p.text)); let i = 0, done = 0, failed = 0;
    const lane = async () => { while (i < todo.length) { const p = todo[i++]; try { await render(p); done++; } catch { failed++; } onProgress?.({ done, failed, total: todo.length }); } };
    await Promise.all([lane(), lane(), lane()]);
    return { done, failed, total: todo.length };
}
export function readyCount(mes, { user = false } = {}) { const { pages } = parse(mes, { user }); const todo = pages.filter((p) => plain(p.text)); return { ready: todo.filter((p) => cachedFile(keyOf(p.who, p.text))).length, total: todo.length }; }
/** Forget the cached audio of a message's lines spoken by these names (after a voice change), so the next render redoes them.
 *  Returns how many lines were dropped. Names match the cast the way voiceFor does (canon or roster key). */
export function forget(mes, who = [], { user = false } = {}) {
    const all = who.includes('*'); const want = new Set(who.map((n) => voiceFor(n).canon.toLowerCase()));
    let n = 0;
    for (const p of parse(mes, { user }).pages) {
        if (!plain(p.text) || !(all || want.has(voiceFor(p.who).canon.toLowerCase()))) continue;
        const f = cachedFile(keyOf(p.who, p.text)); if (f) { try { fs.unlinkSync(f); n++; } catch { /* ignore */ } }
    }
    return n;
}
/** For /api/voices/status: which provider voices the story, and (Fish) this month's bytes and estimated spend. */
export function providerInfo() { return PROVIDER === 'fish' ? { provider: 'fish', models: { say: fish.modelFor('say'), narration: fish.modelFor('narration') }, usage: fish.usageSummary() } : { provider: 'breeze' }; }
export const mimeOf = (f) => ({ wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg' })[path.extname(f).slice(1)] || 'application/octet-stream';
