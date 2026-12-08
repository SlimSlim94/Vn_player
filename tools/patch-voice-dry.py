"""Cathedral voices (user, 2026-11-09: "Ferryman, Mika and some others have an echoing voice now ... I just want the cathedral
effect or whatever it is to go away").
- Mika: the pace stretch moves from rubberband (a phase vocoder: on speech it blurred her harmonics into a hall-like ring that
  carried through her pauses) to ffmpeg's atempo (time-domain, her take's shape kept). New cache keys (`|tempo0.9`), so the
  rubberband files are never served again; her full-speed takes are still the source (Breeze's own cache keeps the rest).
- Ferryman (and Hawks): their Kakashi clip carries the show's room, and the clone copied it (his first tea-house line rang for
  0.6 s after a phrase). tools/dry-ref.py writes <clip>_dry.wav beside a clip; Breeze is now sent the _dry clip when one exists.
Keeps line endings; backup voices.mjs.pre-dry.bak.   python -I tools/patch-voice-dry.py   (from vn-player)"""
import os, shutil, sys

p = 'voices.mjs'
raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
if 'function dryRef(' in s: sys.exit('voices.mjs already patched')
edits = [
    ("""// direction would change the take, so a fast talker's finished take is time-stretched (stretch(): rubberband keeps pitch and
// timbre). Keyed by roster key; Mika ran ~234 words a minute against ~190 for the cast. A paced voice has its own cache keys.""",
     """// direction would change the take, so a fast talker's finished take is time-stretched (stretch(): atempo keeps pitch and
// timbre). Keyed by roster key; Mika ran ~234 words a minute against ~190 for the cast. A paced voice has its own cache keys
// (`|tempo`: the `|pace` files were rubberband's, which rang like a cathedral)."""),
    ("""return baseKey(who, text) + (pace !== 1 ? `|pace${pace}` : ''); };""",
     """return baseKey(who, text) + (pace !== 1 ? `|tempo${pace}` : ''); };"""),
    ("""// a slower take of the same voice: ffmpeg's rubberband stretch, pitch kept (Breeze is 24 kHz mono 16-bit); the take as it was if ffmpeg fails""",
     """// a slower take of the same voice: ffmpeg's atempo, pitch kept (Breeze is 24 kHz mono 16-bit); the take as it was if ffmpeg fails.
// Not rubberband (2026-11-09): its phase vocoder blurred Mika's harmonics into a ring through her pauses, "the cathedral effect"
// A clip with its room taken out (tools/dry-ref.py: Ferryman's Kakashi clip carried the show's room) is used when it exists
function dryRef(ref) { const d = String(ref || '').replace(/\\.wav$/i, '_dry.wav'); return d !== ref && fs.existsSync(path.join(process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio', d)) ? d : ref; }"""),
    ("""'-af', `rubberband=tempo=${tempo}`,""", """'-af', `atempo=${tempo}`,"""),
    ("""reference_audio_filename: v.ref, instruction: breezeInstruction(v, page)""",
     """reference_audio_filename: dryRef(v.ref), instruction: breezeInstruction(v, page)"""),
]
for old, new in edits:
    if s.count(old) != 1: sys.exit(f'anchor found {s.count(old)}x: {old[:90]!r}')
    s = s.replace(old, new)
if not os.path.exists(p + '.pre-dry.bak'): shutil.copyfile(p, p + '.pre-dry.bak')
open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')
