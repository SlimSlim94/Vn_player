"""Voice pace (user, 2026-11-09: "Mikas last line was spoken a bit too fast. Can we slow her voice down just a bit without
changing her tone"). Breeze has no speed control and a slower direction would change the take, so a fast talker's finished
take is time-stretched by ffmpeg's rubberband filter (pitch and timbre kept). PACE in voices.mjs, keyed by roster key (not
cast.json: tools/extract-cast.mjs rebuilds that from VN-FX). Mika 0.9: her lines ran ~234 words a minute against ~190 for the
cast, her last one 271.
- A paced voice's lines get their own cache keys (`|pace0.9`). An existing full-speed take is stretched, not rendered again
  (same take, same tone); a new line keeps its full-speed take beside the stretched one, so a later pace change re-stretches it.
- forget() (voice redo) drops both files, so a redo still renders a new take.
Keeps line endings; backup voices.mjs.pre-pace.bak.   python -I tools/patch-voice-pace.py   (from vn-player)"""
import os, shutil, sys

p = 'voices.mjs'
raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
if 'const PACE = ' in s: sys.exit('voices.mjs already patched')
edits = [
    ("import crypto from 'node:crypto';\n", "import crypto from 'node:crypto';\nimport { spawn } from 'node:child_process';\n"),
    ("export const keyOf = (who, text) => `${PROVIDER === 'fish' ? 'fish|' : ''}${who}|${plain(text)}`;   // Breeze keys are the old ones, so a rollback finds its cache",
     """// Pace (2026-11-09, user: Mika "spoken a bit too fast ... without changing her tone"): Breeze has no speed control and a slower
// direction would change the take, so a fast talker's finished take is time-stretched (stretch(): rubberband keeps pitch and
// timbre). Keyed by roster key; Mika ran ~234 words a minute against ~190 for the cast. A paced voice has its own cache keys.
const PACE = { mika: 0.9 };
const paceOf = (who) => PACE[keyOfName(who) || ''] || 1;
const baseKey = (who, text) => `${PROVIDER === 'fish' ? 'fish|' : ''}${who}|${plain(text)}`;   // Breeze keys are the old ones, so a rollback finds its cache
export const keyOf = (who, text) => { const pace = paceOf(who); return baseKey(who, text) + (pace !== 1 ? `|pace${pace}` : ''); };"""),
    ("""    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4);""",
     """    return wavFrom(pcm, { rate, channels, bits });
}
function wavFrom(pcm, { rate, channels, bits }) {
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4);"""),
    ("""// Breeze takes vary in level,""",
     """// a slower take of the same voice: ffmpeg's rubberband stretch, pitch kept (Breeze is 24 kHz mono 16-bit); the take as it was if ffmpeg fails
function stretch(buf, tempo) {
    return new Promise((resolve) => {
        const p = spawn('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-af', `rubberband=tempo=${tempo}`, '-ac', '1', '-ar', '24000', '-f', 's16le', 'pipe:1']);
        const out = []; p.stdout.on('data', (d) => out.push(d)); p.stdin.on('error', () => {});
        p.on('error', (e) => { console.warn('[voices] pace: ffmpeg failed:', e.message); resolve(buf); });
        p.on('close', (code) => { const pcm = Buffer.concat(out); resolve(code === 0 && pcm.length > 4800 ? wavFrom(pcm, { rate: 24000, channels: 1, bits: 16 }) : buf); });
        p.stdin.end(buf);
    });
}
// Breeze takes vary in level,"""),
    ("""        const v = voiceFor(page.who);\n""",
     """        const v = voiceFor(page.who);
        const pace = paceOf(page.who);
        const keep = async (buf, ext) => {   // a paced voice keeps its full-speed take too, so a later pace change re-stretches the same take
            if (pace === 1) { const f = path.join(DIR, `${hash(key)}.${ext}`); fs.writeFileSync(f, buf); prune(); return f; }
            fs.writeFileSync(path.join(DIR, `${hash(baseKey(page.who, page.text))}.${ext}`), buf);
            const f = path.join(DIR, `${hash(key)}.wav`); fs.writeFileSync(f, await stretch(buf, pace)); prune(); return f;
        };
        const full = pace !== 1 && cachedFile(baseKey(page.who, page.text));   // a take already rendered at full speed is slowed, not rendered again
        if (full) { const f = path.join(DIR, `${hash(key)}.wav`); fs.writeFileSync(f, await stretch(fs.readFileSync(full), pace)); prune(); return f; }
"""),
    ("""            const f = path.join(DIR, `${hash(key)}.${extOf(out.contentType)}`); fs.writeFileSync(f, out.buf); prune(); return f;""",
     """            return keep(out.buf, extOf(out.contentType));"""),
    ("""        const buf = level(Buffer.from(await r.arrayBuffer())); const f = path.join(DIR, `${hash(key)}.${extOf(r.headers.get('content-type') || '')}`);
        fs.writeFileSync(f, buf); prune(); return f;""",
     """        return keep(level(Buffer.from(await r.arrayBuffer())), extOf(r.headers.get('content-type') || ''));"""),
    ("""        const f = cachedFile(keyOf(p.who, p.text)); if (f) { try { fs.unlinkSync(f); n++; } catch { /* ignore */ } }""",
     """        if (dropLine(p.who, p.text)) n++;"""),
    ("""const sf = cachedFile(keyOf(sgm.who, sgm.text)); if (sf) { try { fs.unlinkSync(sf); } catch { /* ignore */ } } }""",
     """dropLine(sgm.who, sgm.text); }"""),
    ("""/** For /api/voices/status:""",
     """function dropLine(who, text) {   // a paced line's full-speed take goes too, or a redo would only re-stretch it
    let n = 0; for (const k of new Set([keyOf(who, text), baseKey(who, text)])) { const f = cachedFile(k); if (f) { try { fs.unlinkSync(f); n = 1; } catch { /* ignore */ } } }
    return n;
}
/** For /api/voices/status:"""),
]
for old, new in edits:
    if s.count(old) != 1: sys.exit(f'anchor found {s.count(old)}x: {old[:90]!r}')
    s = s.replace(old, new)
if not os.path.exists(p + '.pre-pace.bak'): shutil.copyfile(p, p + '.pre-pace.bak')
open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')
