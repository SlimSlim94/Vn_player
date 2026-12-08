// Fish Audio as the voice (2026-10-27): spoken lines go to drama-3 with a few words of direction in brackets, narration
// and cards go to the plain model (s2.1-pro-free while it is free, s2.1-pro after). Each cast clip is uploaded once as a
// private voice model (fish-voices.json remembers the ids); a clip that will not upload is sent inline instead. Every
// request's billed bytes and spend are tallied in fish-usage.json so /api/voices/status can show the month's spend.
// 2026-11-10 (audit #36): the tally moved out of voices/ (the take cache, which prune empties oldest first), the drama-3
// price cutover is looked up per request (it was fixed when the process started, so a server up across Nov 12 kept the
// launch price), each request's spend is recorded at the price it was billed at, and a monthly cap refuses paid renders
// past it (FISH_CAP_USD, else cast-fish.json "monthlyCapUsd", else CAP_USD): those lines fall back to the free model.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { plain } from './public/parse.mjs';
import { readState, writeState } from './state-file.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));   // decodes %20 and the like (the old pathname regex did not)
const API = 'https://api.fish.audio';
const REFS = process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio';   // the cast clips (Breeze and Chatterbox read the same folder)
const TEXTS = process.env.VNP_REF_TEXTS || 'D:/AI/breeze-tts/refs';                   // their transcripts, <stem>.txt
const VOICES_FILE = path.join(HERE, 'fish-voices.json');
const USAGE_FILE = path.join(HERE, 'fish-usage.json'), OLD_USAGE_FILE = path.join(HERE, 'voices', 'fish-usage.json');
const PRICE = { 's2.1-pro': 15, 's2-pro': 15, 's2.1-pro-free': 0, s1: 15 };   // $ per million UTF-8 bytes
/** $ per million bytes for a model right now (drama-3: $10 launch price until Nov 12 2026 17:00 UTC, $50 after). */
export const priceOf = (model, at = Date.now()) => model === 'drama-3' ? (at < Date.parse('2026-11-12T17:00:00Z') ? 10 : 50) : PRICE[model] ?? 15;
const CAP_USD = 20;
export const capUsd = () => { const n = Number(process.env.FISH_CAP_USD ?? (() => { try { return config().monthlyCapUsd; } catch { return undefined; } })() ?? CAP_USD); return Number.isFinite(n) && n >= 0 ? n : CAP_USD; };

let key = null;
export function apiKey() {
    if (key !== null) return key;
    key = process.env.FISH_API_KEY || (fs.existsSync(path.join(HERE, 'fish.key')) ? fs.readFileSync(path.join(HERE, 'fish.key'), 'utf8').trim() : '');
    return key;
}
export const available = () => !!apiKey();

let cfg = null;
function config() { if (!cfg) cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'cast-fish.json'), 'utf8')); return cfg; }
export function modelFor(kind) {
    const m = config().models;
    if (kind === 'say') return m.say;
    return Date.now() > Date.parse(m.freeEnds) ? m.narrationAfterFreeEnds : m.narration;
}
const lookup = (map, names) => { for (const n of names) { if (!n) continue; const k = Object.keys(map).find((x) => x.toLowerCase() === String(n).toLowerCase()); if (k && map[k]) return map[k]; } return ''; };
/** A Fish library / cloud voice id named in cast-fish.json for any of these names ('' when none). */
export const libraryVoice = (...names) => lookup(config().voices || {}, names);
/** The short drama-3 direction for any of these names ('' when none: narration, unknown speakers). */
export const directionFor = (...names) => lookup(config().directions || {}, names);
/** A reference clip named for the character in cast-fish.json (clips map), overriding the cast.json fallback clip. */
export const clipFor = (...names) => lookup(config().clips || {}, names);
const clipPath = (ref) => path.isAbsolute(ref) ? ref : path.join(REFS, ref);

// ---- voice models: one private clone per cast clip, made on first use ----
let voices = null;
function voiceCache() { if (!voices) voices = readState(VOICES_FILE, () => ({})).data; return voices; }
const uploading = new Map();
/** The Fish voice id for a reference clip (file name in REFS), uploading it once; null when it cannot be uploaded. */
export async function voiceId(ref, title) {
    const cache = voiceCache(); if (cache[ref]?.id) return cache[ref].id;
    if (cache[ref]?.failedAt && Date.now() - cache[ref].failedAt < 3600e3) return null;   // do not hammer a failing upload
    if (uploading.has(ref)) return uploading.get(ref);
    const job = (async () => {
        const file = clipPath(ref); if (!fs.existsSync(file)) throw new Error(`no clip ${ref}`);
        const fd = new FormData();
        fd.append('type', 'tts'); fd.append('title', `VN Player ${path.basename(ref).replace(/\.[a-z0-9]+$/i, '')}`); /* named after the clip: the default clip serves every unknown speaker */ fd.append('train_mode', 'fast'); fd.append('visibility', 'private'); fd.append('enhance_audio_quality', 'true');
        fd.append('voices', new Blob([fs.readFileSync(file)], { type: ref.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav' }), path.basename(ref));
        const t = transcript(ref); if (t) fd.append('texts', t);
        const r = await fetch(`${API}/model`, { method: 'POST', headers: { Authorization: `Bearer ${apiKey()}` }, body: fd, signal: AbortSignal.timeout(120000) });
        if (!r.ok) throw new Error(`model ${r.status} ${(await r.text()).slice(0, 200)}`);
        const j = await r.json(); if (!j._id) throw new Error('model: no id');
        cache[ref] = { id: j._id, title: j.title, state: j.state, at: new Date().toISOString() }; save(VOICES_FILE, cache);
        console.log(`[fish] voice ${title || ref} -> ${j._id} (${j.state})`);
        return j._id;
    })().catch((e) => { console.warn('[fish] voice upload failed:', e.message); cache[ref] = { ...(cache[ref] || {}), failedAt: Date.now(), error: e.message }; save(VOICES_FILE, cache); return null; });
    uploading.set(ref, job); job.finally(() => uploading.delete(ref));
    return job;
}
const transcript = (ref) => { const f = path.join(TEXTS, path.basename(ref).replace(/\.[a-z0-9]+$/i, '.txt')); try { return fs.readFileSync(f, 'utf8').replace(/\s+/g, ' ').trim(); } catch { return ''; } };
const save = (f, o) => { try { writeState(f, o, 2); } catch (e) { console.error(`\n[fish] !!! ${path.basename(f)} not saved (${e.code || e.message})\n`); } };   // whole or not at all (state-file.mjs), and loudly

// ---- the text: drama-3 reads [direction] before the words, <emphasis> around stressed words; the plain model gets neither ----
export function fishText(page, { model, canon, direction, tone }) {
    const raw = String(page.text || '');
    tone = tone ?? (raw.match(/\[\s*tone\s*:\s*([^\]]{1,80})\]/i) || [])[1];   // voices.mjs passes toneOf(): the [tone: x] note, else the one-word cues
    const drama = model === 'drama-3';
    // keep *emphasis* through plain() (which strips asterisks) as placeholders, then make it a paired tag
    let t = raw.replace(/\*([^*\n]{1,60})\*/g, (m, w) => drama ? `\u0001${w}\u0002` : w);
    t = plain(t).replace(/\u0001/g, '<emphasis>').replace(/\u0002/g, '</emphasis>');
    t = t.replace(/\s*\|\|\s*/g, '. ').replace(/\s*[·•]\s*/g, ', ').replace(/([.!?])\s*\.\s/g, '$1 ').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    if (drama) {
        // one actor's brief: who they are, then how this line goes. No volume rules (2026-10-31): the old global cap, "not a
        // scream; a full shout only on !", made Drama 3 shout calm lines, as the same kind of sentence did on Breeze
        const brief = direction || config().directions[canon] || ''; const line = tone ? String(tone).trim() : '';
        const dir = [brief, line && (brief ? `this line: ${line}` : line)].filter(Boolean).join('; ');
        if (dir) t = `[${dir}] ${t}`;
    }
    return t;
}

// ---- usage: bytes per model per month ----
function usage() {   // a locked file throws (the cap check then refuses rather than guessing); the old place is read once, until the first tally writes the new one
    const r = readState(USAGE_FILE, () => ({})); return r.missing ? readState(OLD_USAGE_FILE, () => ({})).data : r.data;
}
function tally(model, bytes) {
    let u; try { u = usage(); } catch (e) { console.error(`\n[fish] !!! usage not tallied (${e.message}): ${bytes} bytes on ${model}\n`); return; }   // the take is paid for: keep it const month = new Date().toISOString().slice(0, 7); u[month] ??= {}; u[month][model] ??= { bytes: 0, lines: 0 };
    const e = u[month][model]; if (e.usd === undefined) e.usd = (e.bytes / 1e6) * priceOf(model);   // an entry from before: its bytes at today's price, once
    e.bytes += bytes; e.lines += 1; e.usd = Math.round((e.usd + (bytes / 1e6) * priceOf(model)) * 1e6) / 1e6; save(USAGE_FILE, u);
}
/** This month's spend so far ($). */
const spentUsd = () => { const u = usage()[new Date().toISOString().slice(0, 7)] || {}; let usd = 0; for (const [m, v] of Object.entries(u)) usd += v.usd ?? (v.bytes / 1e6) * priceOf(m); return usd; };
/** This month's bytes, lines and spend (each request at the price it was billed at), and the cap, for /api/voices/status. */
export function usageSummary() {
    const month = new Date().toISOString().slice(0, 7); const u = usage()[month] || {}; let bytes = 0, lines = 0;
    for (const v of Object.values(u)) { bytes += v.bytes; lines += v.lines; }
    return { month, bytes, lines, usd: Math.round(spentUsd() * 100) / 100, capUsd: capUsd(), models: u };
}

let capNoted = false;
/** Render one page. Returns { buf, contentType, model, bytes }. Throws on failure (after one retry on 429 / 5xx). */
export async function tts(page, { ref, voice, canon, direction, tone }, model = modelFor(page.kind)) {
    const text = fishText(page, { model, canon, direction, tone }); if (!text) throw new Error('empty');
    const cost = (Buffer.byteLength(text) / 1e6) * priceOf(model);
    if (cost > 0 && spentUsd() + cost > capUsd()) {   // the month's cap: a paid line goes to the free model when there is one, else it is refused
        const plainModel = modelFor('narration');
        if (model !== plainModel && priceOf(plainModel) === 0) { if (!capNoted) { capNoted = true; console.warn(`[fish] monthly cap $${capUsd()} reached ($${spentUsd().toFixed(2)} spent): paid lines go to ${plainModel}`); } return tts(page, { ref, voice, canon, direction, tone }, plainModel); }
        throw new Error(`fish: monthly cap $${capUsd()} reached ($${spentUsd().toFixed(2)} spent this month)`);
    }
    const id = voice || (ref ? await voiceId(ref, canon) : null);
    const body = { text, format: 'wav', latency: 'normal', temperature: 0.7, top_p: 0.7, prosody: { speed: 1, volume: 0, normalize_loudness: true } };
    const headers = { Authorization: `Bearer ${apiKey()}`, model };
    let payload;
    if (id) { body.reference_id = id; headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    else if (ref && fs.existsSync(clipPath(ref))) { body.references = [{ audio: fs.readFileSync(clipPath(ref)), text: transcript(ref) }]; headers['Content-Type'] = 'application/msgpack'; payload = pack(body); }
    else { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    for (let attempt = 0; ; attempt++) {
        const r = await fetch(`${API}/v1/tts`, { method: 'POST', headers, body: payload, signal: AbortSignal.timeout(90000) });
        if (r.ok) { const buf = Buffer.from(await r.arrayBuffer()); const bytes = Buffer.byteLength(text); tally(model, bytes); return { buf, contentType: r.headers.get('content-type') || 'audio/wav', model, bytes }; }
        const detail = (await r.text().catch(() => '')).slice(0, 160);
        // a paid model with no balance (402, or 403 naming payment): the line is read by the plain model rather than left silent
        const plainModel = modelFor('narration');
        if (model !== plainModel && (r.status === 402 || (r.status === 403 && /pay|balance|credit|insufficient/i.test(detail)))) { console.warn(`[fish] ${model} ${r.status}: ${detail || 'no balance'}; using ${plainModel}`); return tts(page, { ref, voice, canon, direction, tone }, plainModel); }
        if (attempt === 0 && (r.status === 429 || r.status >= 500)) { await new Promise((res) => setTimeout(res, 2500)); continue; }
        throw new Error(`fish ${model} ${r.status} ${detail}`);
    }
}

// a minimal MessagePack encoder (maps, strings, binary, numbers, booleans, arrays): only for inline references
export function pack(v) {
    const parts = []; const push = (...b) => parts.push(Buffer.from(b));
    const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; }; const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
    const enc = (x) => {
        if (x === null || x === undefined) return push(0xc0);
        if (x === true) return push(0xc3); if (x === false) return push(0xc2);
        if (Buffer.isBuffer(x)) { const n = x.length; if (n < 256) push(0xc4, n); else if (n < 65536) { push(0xc5); parts.push(u16(n)); } else { push(0xc6); parts.push(u32(n)); } return parts.push(x); }
        if (typeof x === 'number') { if (Number.isInteger(x) && x >= 0 && x < 128) return push(x); if (Number.isInteger(x) && x >= -32 && x < 0) return push(0x100 + x); const b = Buffer.alloc(9); b[0] = 0xcb; b.writeDoubleBE(x, 1); return parts.push(b); }
        if (typeof x === 'string') { const s = Buffer.from(x, 'utf8'); const n = s.length; if (n < 32) push(0xa0 | n); else if (n < 256) push(0xd9, n); else if (n < 65536) { push(0xda); parts.push(u16(n)); } else { push(0xdb); parts.push(u32(n)); } return parts.push(s); }
        if (Array.isArray(x)) { const n = x.length; if (n < 16) push(0x90 | n); else { push(0xdc); parts.push(u16(n)); } return x.forEach(enc); }
        const keys = Object.keys(x); const n = keys.length; if (n < 16) push(0x80 | n); else { push(0xde); parts.push(u16(n)); }
        for (const k of keys) { enc(k); enc(x[k]); }
    };
    enc(v); return Buffer.concat(parts);
}
