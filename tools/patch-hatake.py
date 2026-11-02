"""2026-11-02: General Hatake, a featured villain (user: "a character sprite set for general Hatake and a voice of an old power hungry
general ... a fitting look ... the basic set for now"). Art: CharSnap master (style ref = Hawks' neutral) in a black dress uniform with
gold braid and a greatcoat worn as a cape (the field-greatcoat take was dropped: it read too close to a real-world fascist officer's
uniform), one 2x3 grid of a villain's six generals (neutral, amusement = cold smile, disapproval = contempt, anger, surprise, pride)
cut with art-tools/cut_grid6.py into data/default-user/characters/General Hatake (+ make_hatake.py's FILL map). Voice: Breeze
voice-design take "iron" (deep gravelly baritone, 88 Hz, CommonAccent US) = hatake_ref.wav; "velvet" = hatake_ref_b.wav spare.
He had only the old VOICE_DEFAULTS clip (Leonardo.wav) and the 'general hatake' alias before.
   python tools/patch-hatake.py      (then big-build.py hatake, extract-cast, clear any pool pins)"""
import os
ST = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging"
FX = os.path.join(ST, r"public\scripts\extensions\third-party\VN-Reaction-FX")
APP = r"C:\Users\seanr\Documents\vn-player\public\app.js"

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)
    print('patched', path)

NAMES = "['hatake', 'general hatake', 'gen. hatake']"
COLOR = '#c9a24a'   # the gold braid on black
DIRECTION = ("General Hatake, an old general in his sixties, power-hungry and cold. A deep, gravelly baritone worn rough by decades of command; "
             "slow, clipped, absolute authority, every sentence an order; quiet contempt that hardens into steel. General American accent, no British accent.")

patch(os.path.join(FX, 'index.js'), [
    ("const VERSION = '1.139.7';", "const VERSION = '1.139.8';"),
    ("    tsukauchi: '#d9c29a', mori: '#d8c3a5',", f"    tsukauchi: '#d9c29a', mori: '#d8c3a5', hatake: '{COLOR}', 'general hatake': '{COLOR}',"),
    ("    Juri: 'ref:juri_ref.wav'",
     "    Hatake: 'ref:hatake_ref.wav' /* 2026-11-02: General Hatake, featured villain; user: \"a voice of an old power hungry general\". Breeze voice-design take \"iron\" (deep gravelly baritone, CommonAccent US); hatake_ref_b.wav (\"velvet\") spare; Leonardo.wav was his old default */,\n"
     "    Juri: 'ref:juri_ref.wav'"),
    ("const VOICE_DIRECTION = {\n", "const VOICE_DIRECTION = {\n" f"    Hatake: '{DIRECTION}',\n"),
])
patch(os.path.join(FX, 'manifest.json'), [('"version": "1.139.7"', '"version": "1.139.8"')])
patch(os.path.join(FX, 'pixel-stage.js'), [
    ("    jeanist: { names:",
     f"    hatake: {{ names: {NAMES}, special: 'Command', fx: 'dark', color: '{COLOR}' }},   // 2026-11-02: General Hatake, featured villain (big set only, six generals)\n"
     "    jeanist: { names:"),
    ("ferryman: 1.02,", "ferryman: 1.02, hatake: 1.08,"),
])
patch(os.path.join(ST, r'vn-setup\big-build.py'), [
    ('    "jeanist": "Best Jeanist", "edgeshot": "Edgeshot",',
     '    "hatake": "General Hatake",   # 2026-11-02: featured villain (CharSnap, six generals + fills; make_hatake.py)\n'
     '    "jeanist": "Best Jeanist", "edgeshot": "Edgeshot",'),
])
patch(APP, [
    ("    jeanist: ['Best Jeanist',", f"    hatake: ['General Hatake', '{COLOR}', {NAMES}],\n    jeanist: ['Best Jeanist',"),
])
