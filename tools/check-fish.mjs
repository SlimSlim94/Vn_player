// Fish Audio trial (2026-10-27): one line of the story through api.fish.audio with a cast clip as a zero-shot reference
// (msgpack body, no saved voice model). Writes .impeccable/review/fish-<who>.<fmt> and prints bytes billed + timing.
//   FISH_API_KEY=... node tools/check-fish.mjs [who] [model]      (who defaults to Sean; model to s2.1-pro-free)
// The reference clip comes from Breeze's folder (BREEZE_REFS) by the cast.json name, or REF=<path> overrides it.
import fs from 'node:fs';
import path from 'node:path';

const KEY = process.env.FISH_API_KEY; if (!KEY) { console.error('set FISH_API_KEY'); process.exit(2); }
const who = process.argv[2] || 'Sean'; const model = process.argv[3] || 's2.1-pro-free';
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const cast = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'cast.json'), 'utf8'));
const refName = String(cast.voices[who] || cast.male).replace(/^ref:/, '');
const ref = process.env.REF || path.join(process.env.BREEZE_REFS || '', refName);
if (!fs.existsSync(ref)) { console.error(`reference clip not found: ${ref} (set BREEZE_REFS or REF)`); process.exit(2); }
const LINES = {
    Sean: `Four rounds. You hit like a truck, I'll give you that. But you're holding back, and I'm not. Last chance to call it before I stop being polite.`,
    Momo: `It's not that I doubt you. It's that you make it so easy to stop worrying, and I've learned what happens to people who stop worrying around you.`,
    Narrator: `The door shuddered under the next blow. Dust sifted down from the frame in a slow gold curtain, and for one breath nobody in the corridor moved.`,
};
const text = LINES[who] || LINES.Narrator;
const refText = process.env.REF_TEXT || '';   // the clip's transcript, when known; Fish transcribes it otherwise

// a minimal MessagePack encoder: maps, strings, binary, numbers, booleans, arrays (all this request needs)
function pack(v) {
    const parts = [];
    const push = (...b) => parts.push(Buffer.from(b));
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
    const u16 = (n) => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; }; const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b; };
    enc(v); return Buffer.concat(parts);
}

const body = pack({ text, references: [{ audio: fs.readFileSync(ref), text: refText }], format: 'wav', latency: 'normal', temperature: 0.7, top_p: 0.7, prosody: { speed: 1, volume: 0, normalize_loudness: true } });
console.log(`who=${who} model=${model} ref=${path.basename(ref)} (${(fs.statSync(ref).size / 1024).toFixed(0)} KB) text=${Buffer.byteLength(text)} bytes`);
const t0 = Date.now();
const r = await fetch('https://api.fish.audio/v1/tts', { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/msgpack', model }, body });
const ttfb = Date.now() - t0;
if (!r.ok) { console.error('HTTP', r.status, (await r.text()).slice(0, 500)); process.exit(1); }
const buf = Buffer.from(await r.arrayBuffer()); const total = Date.now() - t0;
const out = path.join(HERE, '..', '.impeccable', 'review', `fish-${who.toLowerCase()}-${model}.wav`); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, buf);
const secs = buf.length > 44 ? ((buf.length - 44) / (2 * 44100)).toFixed(1) : '?';
console.log(`ok: ${buf.length} bytes (~${secs}s at 16-bit 44.1k mono), first byte ${ttfb} ms, done ${total} ms -> ${out}`);
console.log('billing headers:', Object.fromEntries([...r.headers].filter(([k]) => /bill|credit|usage|cost|byte/i.test(k))));
