r"""2026-10-29: voices for Momo's parents and a deeper Hayami.
- Dr. Hayami: Tsunade's clip (median pitch 216 Hz; Ryuko's was 296 Hz and read young) with a mature, low direction; "Dr. Hayami"
  was a separate speaker that drew generic_m1 (a man) from the pool, so it is now an alias of Hayami.
- Mrs. Yaoyorozu (already in the story, #401): Lust's clip, a sultry, unhurried billionaire matriarch. Mr. Yaoyorozu: Madara's
  clip (83 Hz), a deep, distinguished industrialist. Both used to resolve to MOMO through the bare-surname alias; the
  family-title rule in voices.mjs / app.js keeps "Mr./Mrs. <surname>" off the character who shares the surname.
Then run node tools/extract-cast.mjs (cast.json) and restart the player.
   python tools/patch-yaoyorozu-parents.py"""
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

MORI_V = "    Mori: 'ref:mori_ref.wav' /* 2026-10-28: Dr. Mori, the counsellor with the missing fingertip; a Breeze voice-design take (female clinical psychologist) */,\n"
MORI_D = "    Mori: 'Dr. Mori, a clinical psychologist"
patch(F, [
    (MORI_V, MORI_V +
     "    Hayami: 'ref:cast_tsunade.wav' /* 2026-10-29: user asked for more mature and deep (was the pool's cast_ryuko) */,\n"
     "    'Mrs. Yaoyorozu': 'ref:cast_lust.wav' /* 2026-10-29: Momo's mother, mature and sultry */, 'Mr. Yaoyorozu': 'ref:cast_madara.wav' /* 2026-10-29: Momo's father, deep and distinguished */,\n"),
    (MORI_D,
     "    Hayami: 'Dr. Hayami, a senior physician in her late forties. Mature, low and resonant, unhurried; dry clinical authority, the calm of someone who has delivered bad news a thousand times. Never girlish, never bright.',\n"
     "    'Mrs. Yaoyorozu': 'Momo\\'s mother, the matriarch of a billionaire family, late forties. Mature, low and sultry, silk over steel; slow, perfectly enunciated, every word priced. Amused, cool, never raises her voice, because she never has to.',\n"
     "    'Mr. Yaoyorozu': 'Momo\\'s father, a billionaire industrialist in his fifties. Deep, rich, resonant baritone; distinguished and warm-mannered, unhurried, the easy courtesy of old money with command underneath. Never gruff, never loud.',\n"
     + MORI_D),
    ("'dr. kisaragi': 'Kisaragi',",
     "'dr. kisaragi': 'Kisaragi', 'dr. hayami': 'Hayami', 'doctor hayami': 'Hayami', 'mrs yaoyorozu': 'Mrs. Yaoyorozu', 'mr yaoyorozu': 'Mr. Yaoyorozu', 'lady yaoyorozu': 'Mrs. Yaoyorozu', 'momo\\'s mother': 'Mrs. Yaoyorozu', 'momo\\'s father': 'Mr. Yaoyorozu',"),
    ("'nurse', 'lilly', 'mori']);", "'nurse', 'lilly', 'mori', 'hayami']);"),
])

ap = os.path.join(ROOT, 'pool-assigned.json')
m = json.load(open(ap, encoding='utf-8'))
for k in ('hayami', 'dr. hayami', 'mrs. yaoyorozu', 'mr. yaoyorozu'):
    if m.pop(k, None) is not None: print('pool: dropped', k)
open(ap, 'w', encoding='utf-8').write(json.dumps(m, indent=2))
print('patched VN-FX index.js')
