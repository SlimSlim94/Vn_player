// Voices on the PC (2026-10-26): the server renders every line of a reply through Breeze the moment it lands, so the phone
// can be closed while the voices cook, and serves them from a disk cache afterwards. The page split and the voice rules
// are the player's own (public/parse.mjs, cast.json), so the keys match what the phone asks for.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse, plain, words } from './public/parse.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const DIR = path.join(HERE, 'voices');
const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const MAX_FILES = 700;
fs.mkdirSync(DIR, { recursive: true });
let cast = null; const castPath = path.join(HERE, 'cast.json');
function castData() { if (!cast) cast = JSON.parse(fs.readFileSync(castPath, 'utf8')); return cast; }
const inflight = new Map();   // key -> Promise<file>

// the same voice choice as the phone made before: the cast's clone + direction, the Narrator's voice for an unknown woman, the male default otherwise
export function voiceFor(name) {
    const c = castData(); const raw = String(name || '').trim(); const l = raw.toLowerCase();
    const canon = c.aliases?.[l] || Object.keys(c.voices).find((k) => k.toLowerCase() === l) || Object.keys(c.directions).find((k) => k.toLowerCase() === l) || Object.keys(c.voices).find((k) => l.split(/\s+/).includes(k.toLowerCase())) || raw;
    const find = (o) => o[canon] || o[raw] || o[Object.keys(o).find((k) => k.toLowerCase() === canon.toLowerCase()) || ''];
    let ref = find(c.voices); if (!ref) ref = (c.female || []).some((f) => l === f || l.split(/\s+/).includes(f) || canon.toLowerCase() === f) ? c.voices.Narrator : c.male;
    return { ref: String(ref).replace(/^ref:/, ''), instruction: find(c.directions) || c.any, canon };
}
export const keyOf = (who, text) => `${who}|${plain(text)}`;
const hash = (k) => crypto.createHash('sha1').update(k).digest('hex');
function cachedFile(key) { const h = hash(key); for (const ext of ['wav', 'mp3', 'ogg', 'bin']) { const f = path.join(DIR, `${h}.${ext}`); if (fs.existsSync(f)) { try { const t = new Date(); fs.utimesSync(f, t, t); } catch { /* ignore */ } return f; } } return null; }
const extOf = (ct) => /wav/.test(ct) ? 'wav' : /mpeg|mp3/.test(ct) ? 'mp3' : /ogg/.test(ct) ? 'ogg' : 'bin';

/** The audio file for one page ({ who, kind, text }); rendered through Breeze when not cached. Throws when Breeze cannot. */
export function render(page) {
    const key = keyOf(page.who, page.text); const hit = cachedFile(key); if (hit) return Promise.resolve(hit);
    if (inflight.has(key)) return inflight.get(key);
    const job = (async () => {
        let text = plain(page.text); if (!text) throw new Error('empty');
        // a "NOW PLAYING" radio card (an FX block: FM 89.4 · NOW PLAYING / WHAT I'VE DONE / LINKIN PARK) is read as a sentence, not a station number
        if (page.kind === 'callout' && /now\s+playing/i.test(text)) { const rows = String(page.text).split(' || ').map((r) => plain(r)).filter(Boolean); const k = rows.findIndex((r) => /now\s+playing/i.test(r)); const after = (rows[k].split(/now\s+playing/i)[1] || '').replace(/^[\s:·\-–—]+/, ''); const rest = [after, ...rows.slice(k + 1)].filter(Boolean); const tc = (t) => /[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s(\-/"“])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\bi\b/g, 'I'); if (rest[0]) text = `The radio plays ${tc(rest[0])}${rest[1] ? ' by ' + tc(rest[1]) : ''}.`; }
        const v = voiceFor(page.who);
        let r = null;
        if (v.canon === 'Sean' && page.kind === 'say' && words(text) >= 3) {   // Sean's lines are sung when the library knows them
            try { const s = await fetch(`${BREEZE}/sing`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(8000) }); if (s.ok) r = s; } catch { /* spoken instead */ }
        }
        if (!r) {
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
export const mimeOf = (f) => ({ wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg' })[path.extname(f).slice(1)] || 'application/octet-stream';
