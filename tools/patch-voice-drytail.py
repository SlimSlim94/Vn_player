"""Cathedral voices, part 2 (user, 2026-11-09: "I just want the cathedral effect or whatever it is to go away"). With the dry
Kakashi clip (tools/dry-ref.py, patch-voice-dry.py) Breeze still rang on for ~0.4 s after Ferryman's phrases: the ring comes
from the model, not only the clip. A voice whose clip has a _dry version now also has its takes' tails closed (DRY_TAIL: afftdn
lowers the ringing floor, a gate shuts in the pauses; the words are untouched, and the pauses come out as the clean silence the
other voices already have) and its own cache keys (`|dry`), so a ringing take is never served again. stretch() becomes ffx(),
any ffmpeg chain: a paced and dry voice gets both in one pass.
Keeps line endings; backup voices.mjs.pre-drytail.bak.   python -I tools/patch-voice-drytail.py   (from vn-player)"""
import os, shutil, sys

p = 'voices.mjs'
raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
if 'const DRY_TAIL' in s: sys.exit('voices.mjs already patched')
edits = [
    ("(stretch(): atempo keeps pitch and", "(ffx(): atempo keeps pitch and"),
    ("""return baseKey(who, text) + (pace !== 1 ? `|tempo${pace}` : ''); };""",
     """return baseKey(who, text) + (pace !== 1 ? `|tempo${pace}` : '') + (isDry(who) ? '|dry' : ''); };"""),
    ("""// a slower take of the same voice: ffmpeg's atempo, pitch kept (Breeze is 24 kHz mono 16-bit); the take as it was if ffmpeg fails.
// Not rubberband (2026-11-09): its phase vocoder blurred Mika's harmonics into a ring through her pauses, "the cathedral effect"
// A clip with its room taken out (tools/dry-ref.py: Ferryman's Kakashi clip carried the show's room) is used when it exists
function dryRef(ref) {""",
     """// A clip with its room taken out (tools/dry-ref.py, 2026-11-09: Ferryman's Kakashi clip carried the show's room) is sent to
// Breeze when it exists. The model still rang on after his phrases, so a dry voice's takes also have their tails closed
// (DRY_TAIL: the ringing floor lowered, a gate shut in the pauses, the words untouched) and their own cache keys (`|dry`).
const DRY_TAIL = 'afftdn=nr=18:nf=-45:tn=1,agate=threshold=0.015:ratio=6:attack=3:release=80:range=0.03';
const isDry = (who) => { const r = voiceFor(who).ref; return dryRef(r) !== r; };
function dryRef(ref) {"""),
    ("""function stretch(buf, tempo) {
    return new Promise((resolve) => {
        const p = spawn('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-af', `atempo=${tempo}`, '-ac', '1', '-ar', '24000', '-f', 's16le', 'pipe:1']);
        const out = []; p.stdout.on('data', (d) => out.push(d)); p.stdin.on('error', () => {});
        p.on('error', (e) => { console.warn('[voices] pace: ffmpeg failed:', e.message); resolve(buf); });""",
     """// the take through an ffmpeg filter chain (Breeze is 24 kHz mono 16-bit); the take as it was if ffmpeg fails. A slower take is
// atempo (pitch kept), not rubberband (2026-11-09): its phase vocoder blurred Mika's harmonics into a ring, "the cathedral effect"
function ffx(buf, af) {
    return new Promise((resolve) => {
        const p = spawn('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-af', af, '-ac', '1', '-ar', '24000', '-f', 's16le', 'pipe:1']);
        const out = []; p.stdout.on('data', (d) => out.push(d)); p.stdin.on('error', () => {});
        p.on('error', (e) => { console.warn('[voices] ffmpeg failed:', e.message); resolve(buf); });"""),
    ("""        const pace = paceOf(page.who);
        const keep = async (buf, ext) => {   // a paced voice keeps its full-speed take too, so a later pace change re-stretches the same take
            if (pace === 1) { const f = path.join(DIR, `${hash(key)}.${ext}`); fs.writeFileSync(f, buf); prune(); return f; }
            fs.writeFileSync(path.join(DIR, `${hash(baseKey(page.who, page.text))}.${ext}`), buf);
            const f = path.join(DIR, `${hash(key)}.wav`); fs.writeFileSync(f, await stretch(buf, pace)); prune(); return f;
        };""",
     """        const pace = paceOf(page.who);
        const fx = [pace !== 1 && `atempo=${pace}`, isDry(page.who) && DRY_TAIL].filter(Boolean).join(',');   // slowed, tails closed, or both
        const keep = async (buf, ext) => {   // a paced voice keeps its full-speed take too, so a later pace change re-stretches the same take
            if (!fx) { const f = path.join(DIR, `${hash(key)}.${ext}`); fs.writeFileSync(f, buf); prune(); return f; }
            if (pace !== 1) fs.writeFileSync(path.join(DIR, `${hash(baseKey(page.who, page.text))}.${ext}`), buf);
            const f = path.join(DIR, `${hash(key)}.wav`); fs.writeFileSync(f, await ffx(buf, fx)); prune(); return f;
        };"""),
    ("""fs.writeFileSync(f, await stretch(fs.readFileSync(full), pace)); prune(); return f; }""",
     """fs.writeFileSync(f, await ffx(fs.readFileSync(full), fx)); prune(); return f; }"""),
]
for old, new in edits:
    if s.count(old) != 1: sys.exit(f'anchor found {s.count(old)}x: {old[:90]!r}')
    s = s.replace(old, new)
if 'stretch(' in s: sys.exit('a stretch() call is left')
if not os.path.exists(p + '.pre-drytail.bak'): shutil.copyfile(p, p + '.pre-drytail.bak')
open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')
