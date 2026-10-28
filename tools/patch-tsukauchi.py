"""2026-10-28: Tsukauchi gets the Fish library "Kakashi" voice (8c702cea, the one Hawks had on Fish) rendered as a Breeze
clip (tsukauchi_fish.wav, tools/render-fish-clip.mjs), plus his own direction. Before he drew generic_m2 from the pool.
Also: forget('*') no longer hands the pool a speaker called "*".
   python tools/patch-tsukauchi.py"""
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging\public\scripts\extensions\third-party\VN-Reaction-FX\index.js"

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(F, [
    ("    Sakuma: 'ref:Robert.wav' /* 2026-10-27: tired old cop; the stock Robert clip instead of the shared male default */,\n",
     "    Sakuma: 'ref:Robert.wav' /* 2026-10-27: tired old cop; the stock Robert clip instead of the shared male default */,\n"
     "    Tsukauchi: 'ref:tsukauchi_fish.wav' /* 2026-10-28: user pick, the Fish library Kakashi voice 8c702cea (calm, authoritative, middle-aged) rendered as a clip; he drew generic_m2 from the pool before */,\n"),
    ("    Hawks: 'Laid-back, charming and quick-witted, an easy smile in the voice.',\n",
     "    Hawks: 'Laid-back, charming and quick-witted, an easy smile in the voice.',\n"
     "    Tsukauchi: 'Calm, steady police detective in his thirties, All Might\\'s trusted friend. Level, even and patient, a plain-spoken professional who listens more than he talks; quietly firm when he presses a point, never raises his voice.',\n"),
])

patch(os.path.join(ROOT, 'voices.mjs'), [
    ("    const all = who.includes('*'); const want = new Set(who.map((n) => voiceFor(n).canon.toLowerCase()));",
     "    const all = who.includes('*'); const want = new Set(who.filter((n) => n !== '*').map((n) => voiceFor(n).canon.toLowerCase()));   // '*' is not a speaker: keep it out of the pool"),
])

ap = os.path.join(ROOT, 'pool-assigned.json')
if os.path.exists(ap):
    m = json.load(open(ap, encoding='utf-8'))
    for k in ('*', 'tsukauchi'):
        if m.pop(k, None) is not None: print('pool: dropped', k)
    open(ap, 'w', encoding='utf-8').write(json.dumps(m, indent=2))
print('patched VN-FX index.js, voices.mjs')
