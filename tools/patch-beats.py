"""2026-10-27: the writer sometimes puts an action beat inside a <say> block ("..." A swallow scrapes against the tape. "...").
The whole page was voiced by the speaker, beats included. Now a say page is split at its quotes: the quoted runs are the
character's, the unquoted beats the Narrator's, each rendered (and cached) as its own line and joined into one wav with a
short gap, so the page still plays as one audio file.   python tools/patch-beats.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'voices.mjs'), [
    ("""/** The audio file for one page ({ who, kind, text }); rendered through Breeze when not cached. Throws when Breeze cannot. */
export function render(page) {
    const key = keyOf(page.who, page.text); const hit = cachedFile(key); if (hit) return Promise.resolve(hit);
    if (inflight.has(key)) return inflight.get(key);
    const job = (async () => {
        let text = plain(page.text); if (!text) throw new Error('empty');""",
     """// A say page with narration outside its quotes ("..." She cracks her neck. "...") is split: quoted runs are the speaker's,
// the beats between them the Narrator's. null when the page is pure speech (or pure narration).
const QUOTE = /[\\u201c"][^\\u201d"]*[\\u201d"]/g;
export function beats(page) {
    if (page.kind !== 'say' || page.who === 'Narrator') return null;
    const t = plain(page.text); const segs = []; let last = 0, m; QUOTE.lastIndex = 0;
    while ((m = QUOTE.exec(t))) { const before = t.slice(last, m.index).trim(); if (before) segs.push({ who: 'Narrator', text: before }); segs.push({ who: page.who, text: m[0] }); last = m.index + m[0].length; }
    const tail = t.slice(last).trim(); if (tail) segs.push({ who: 'Narrator', text: tail });
    if (!segs.some((s) => s.who === 'Narrator' && words(s.text) >= 2) || !segs.some((s) => s.who !== 'Narrator')) return null;
    return segs.map((s) => ({ who: s.who, kind: s.who === 'Narrator' ? 'narration' : 'say', text: s.text }));
}
function wavParts(buf) {   // { rate, channels, bits, pcm } from a RIFF wav, or null
    if (buf.length < 12 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
    let i = 12, fmt = null, pcm = null;
    while (i + 8 <= buf.length) { const id = buf.toString('ascii', i, i + 4); const n = buf.readUInt32LE(i + 4); const body = buf.subarray(i + 8, Math.min(buf.length, i + 8 + n)); if (id === 'fmt ') fmt = { channels: body.readUInt16LE(2), rate: body.readUInt32LE(4), bits: body.readUInt16LE(14) }; if (id === 'data') pcm = body; i += 8 + n + (n & 1); }
    return fmt && pcm ? { ...fmt, pcm } : null;
}
function wavJoin(parts, gapMs = 140) {   // same format only; null when the formats differ
    const ws = parts.map(wavParts); if (ws.some((w) => !w)) return null;
    const { rate, channels, bits } = ws[0]; if (ws.some((w) => w.rate !== rate || w.channels !== channels || w.bits !== bits)) return null;
    const gap = Buffer.alloc(Math.round(rate * gapMs / 1000) * channels * (bits / 8));
    const pcm = Buffer.concat(ws.flatMap((w, k) => k ? [gap, w.pcm] : [w.pcm]));
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * channels * (bits / 8), 28); h.writeUInt16LE(channels * (bits / 8), 32); h.writeUInt16LE(bits, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    return Buffer.concat([h, pcm]);
}

/** The audio file for one page ({ who, kind, text }); rendered through the provider when not cached. Throws when it cannot. */
export function render(page) {
    const key = keyOf(page.who, page.text); const hit = cachedFile(key); if (hit) return Promise.resolve(hit);
    if (inflight.has(key)) return inflight.get(key);
    const segs = beats(page);
    if (segs) {   // speech by the speaker, beats by the Narrator, joined into the page's one file
        const job = (async () => {
            const files = await Promise.all(segs.map((s) => render(s)));
            const joined = wavJoin(files.map((f) => fs.readFileSync(f)));
            if (!joined) { console.warn('[voices] beats: formats differ, speaker reads the whole page'); return renderWhole(page, key); }
            const f = path.join(DIR, `${hash(key)}.wav`); fs.writeFileSync(f, joined); prune(); return f;
        })();
        inflight.set(key, job); job.finally(() => inflight.delete(key)).catch(() => {});
        return job;
    }
    const job = renderWhole(page, key);
    inflight.set(key, job); job.finally(() => inflight.delete(key)).catch(() => {});
    return job;
}
function renderWhole(page, key) {
    const job = (async () => {
        let text = plain(page.text); if (!text) throw new Error('empty');"""),
    ("""        fs.writeFileSync(f, buf); prune(); return f;
    })();
    inflight.set(key, job); job.finally(() => inflight.delete(key)).catch(() => {});
    return job;
}""",
     """        fs.writeFileSync(f, buf); prune(); return f;
    })();
    return job;
}"""),
])
print('patched voices.mjs')
