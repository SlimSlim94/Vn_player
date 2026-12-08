r"""2026-11-06: ORIGIN (始まりの者), the originator of quirks, joins the stage and the voice cast.
- VN-FX index.js: REAL_VOICES.Origin = origin_ref.wav (a Breeze voice-design take, "cathedral", saved as a clone clip; transcript
  refs/origin_ref.txt), VOICE_DIRECTION.Origin = the same direction, aliases for the names the writer uses. Version 1.141.0.
- VN-FX pixel-stage.js: ROSTER.origin + HEIGHTS.origin (big set 'origin': nine painted stems + fills, a looming bust).
- player app.js: ROSTER.origin + the name colour map.
Then: node tools/extract-cast.mjs (cast.json) and restart the player.   python tools/patch-origin.py
"""
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VNFX = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging\public\scripts\extensions\third-party\VN-Reaction-FX"
IDX = os.path.join(VNFX, 'index.js'); STAGE = os.path.join(VNFX, 'pixel-stage.js'); MAN = os.path.join(VNFX, 'manifest.json'); APP = os.path.join(ROOT, 'public', 'app.js')

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

DIRECTION = ("Origin, the primordial originator of quirks, a god of creation addressing a mortal. A huge, deep, resonant male voice like a cathedral organ, "
             "slow, grave and ceremonial, long pauses, patient and curious about the mortal, immense power held perfectly still. General American accent.")
HATAKE_V = "    Hatake: 'ref:hatake_ref.wav'"
HATAKE_D = "    Hatake: 'General Hatake"
patch(IDX, [
    ("const VERSION = '1.140.1';", "const VERSION = '1.141.0';"),
    (HATAKE_V, "    Origin: 'ref:origin_ref.wav' /* 2026-11-06: Origin (始まりの者), the originator of quirks; Breeze voice-design take \"cathedral\" (user pick, raw) saved as a clone clip */,\n" + HATAKE_V),
    (HATAKE_D, "    Origin: " + json.dumps(DIRECTION).replace("'", "\\'").replace('"', "'") + ",\n" + HATAKE_D),
    ("'dr. kisaragi': 'Kisaragi',", "'dr. kisaragi': 'Kisaragi', 'the origin': 'Origin', '始まりの者': 'Origin', 'the one who began': 'Origin', 'the red eye': 'Origin', 'red eye': 'Origin', 'the eye': 'Origin',"),
])
patch(MAN, [('"version": "1.140.1"', '"version": "1.141.0"')])
patch(STAGE, [
    ("    hatake: { names: ['hatake', 'general hatake', 'gen. hatake'], special: 'Command', fx: 'dark', color: '#c9a24a' },",
     "    origin: { names: ['origin', 'the origin', '始まりの者', 'the one who began', 'the red eye', 'red eye', 'the eye'], special: 'Reset', fx: 'dark', color: '#ff3b2f' },   // 2026-11-06: Origin, the originator of quirks (big set only, nine painted stems; a looming bust)\n"
     "    hatake: { names: ['hatake', 'general hatake', 'gen. hatake'], special: 'Command', fx: 'dark', color: '#c9a24a' },"),
    ("ferryman: 1.02, hatake: 1.08,", "ferryman: 1.02, hatake: 1.08, origin: 1.35,"),
])
patch(APP, [
    ("    hatake: ['General Hatake', '#c9a24a', ['hatake', 'general hatake', 'gen. hatake']],",
     "    origin: ['Origin', '#ff3b2f', ['origin', 'the origin', '始まりの者', 'the one who began', 'the red eye', 'red eye', 'the eye']],\n"
     "    hatake: ['General Hatake', '#c9a24a', ['hatake', 'general hatake', 'gen. hatake']],"),
    ("hatake: '#c9a24a', 'general hatake': '#c9a24a',", "hatake: '#c9a24a', 'general hatake': '#c9a24a', origin: '#ff3b2f', 'the origin': '#ff3b2f',"),
])
ap = os.path.join(ROOT, 'pool-assigned.json'); m = json.load(open(ap, encoding='utf-8'))
for k in ('origin', 'the origin', 'the red eye'):
    if m.pop(k, None) is not None: print('pool: dropped', k)
open(ap, 'w', encoding='utf-8').write(json.dumps(m, indent=2))
sp = os.path.join(ROOT, 'sprite-assigned.json'); m = json.load(open(sp, encoding='utf-8'))
for k in ('origin', 'the origin', 'the red eye'):
    if m.pop(k, None) is not None: print('sprites: dropped', k)
open(sp, 'w', encoding='utf-8').write(json.dumps(m, indent=2))
print('patched VN-FX 1.141.0 + player')
