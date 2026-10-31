"""2026-10-31: Best Jeanist and Edgeshot (top-five pros, in the story since the Sports Festival VIP box, #516) get their own
sprites and voices. Before this the player drew them from the generic pools: sprites m_worker / m_medic, voices generic_m1 /
generic_m4. Art: CharSnap master (style ref = Hawks' neutral on grey) + one 2x3 grid, cut with art-tools/cut_grid6.py into
data/default-user/characters/{Best Jeanist,Edgeshot} (six generals + the Mori fill map). Voices: Breeze voice-design takes
(user asked for OLDER voices): jeanist_ref.wav (crisp baritone, early forties) and edgeshot_ref.wav (low quiet murmur, mid
forties); the _b takes are spares.
   python tools/patch-top-heroes.py      (then big-build.py jeanist edgeshot, extract-cast, clear the pool pins)"""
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

J_NAMES = "['best jeanist', 'jeanist', 'tsunagu', 'hakamata', 'tsunagu hakamata']"
E_NAMES = "['edgeshot', 'kamihara', 'shinya kamihara']"

patch(os.path.join(FX, 'index.js'), [
    ("const VERSION = '1.135.0';", "const VERSION = '1.135.1';"),
    ("    tsukauchi: '#d9c29a', mori: '#d8c3a5', thirteen:",
     "    tsukauchi: '#d9c29a', mori: '#d8c3a5', 'best jeanist': '#5b7fb5', jeanist: '#5b7fb5', edgeshot: '#9aa3b5', thirteen:"),
    ("    Mori: 'ref:mori_ref.wav' /* 2026-10-28: Dr. Mori, the counsellor with the missing fingertip; a Breeze voice-design take (female clinical psychologist) */,\n",
     "    Mori: 'ref:mori_ref.wav' /* 2026-10-28: Dr. Mori, the counsellor with the missing fingertip; a Breeze voice-design take (female clinical psychologist) */,\n"
     "    'Best Jeanist': 'ref:jeanist_ref.wav' /* 2026-10-31: user asked for an older voice; a Breeze voice-design take (crisp baritone, early forties; jeanist_ref_b.wav spare). He drew generic_m1 from the pool before */,\n"
     "    Edgeshot: 'ref:edgeshot_ref.wav' /* 2026-10-31: user asked for an older voice; a Breeze voice-design take (low quiet murmur, mid forties; edgeshot_ref_b.wav spare). He drew generic_m4 from the pool before */,\n"),
    ("const VOICE_ALIASES = { boom: 'Sean',",
     "const VOICE_ALIASES = { jeanist: 'Best Jeanist', tsunagu: 'Best Jeanist', hakamata: 'Best Jeanist', 'tsunagu hakamata': 'Best Jeanist', kamihara: 'Edgeshot', 'shinya kamihara': 'Edgeshot', boom: 'Sean',"),
    ("const VOICE_DIRECTION = {\n",
     "const VOICE_DIRECTION = {\n"
     "    'Best Jeanist': 'Best Jeanist, a top-ranked pro hero in his early forties. Smooth, low baritone with a crisp, precise delivery; every word deliberate and neatly finished. Strict and exacting, a stickler for discipline and appearances, quietly disapproving rather than loud. Mature, steady and controlled. General American accent.',\n"
     "    Edgeshot: 'Edgeshot, a top-ranked ninja pro hero in his mid-forties. Low, quiet, very calm voice, almost a murmur but clear; few words, measured pauses, grave and serious, no warmth on the surface. Mature and steady; he never raises his voice. General American accent.',\n"),
])
patch(os.path.join(FX, 'manifest.json'), [('"version": "1.135.0"', '"version": "1.135.1"')])
patch(os.path.join(FX, 'pixel-stage.js'), [
    ("    ferryman: { names: ['ferryman', 'the ferryman'], special: 'Quirk Broker', fx: 'dark', color: '#8aa0b8' },\n",
     f"    jeanist: {{ names: {J_NAMES}, special: 'Fiber Master', fx: 'steel', color: '#5b7fb5' }},   // 2026-10-31: top-five pro (big set only, six generals)\n"
     f"    edgeshot: {{ names: {E_NAMES}, special: 'Foldabody', fx: 'slash', color: '#9aa3b5' }},   // 2026-10-31: top-five ninja pro (big set only, six generals)\n"
     "    ferryman: { names: ['ferryman', 'the ferryman'], special: 'Quirk Broker', fx: 'dark', color: '#8aa0b8' },\n"),
    ("lumen: 1, mori: 1,", "lumen: 1, mori: 1, jeanist: 1.1, edgeshot: 1.02,"),
])
patch(os.path.join(ST, r'vn-setup\big-build.py'), [
    ('    "mori": "Mori",   # 2026-10-28: Dr. Mori (CharSnap, six generals + fills)\n',
     '    "mori": "Mori",   # 2026-10-28: Dr. Mori (CharSnap, six generals + fills)\n'
     '    "jeanist": "Best Jeanist", "edgeshot": "Edgeshot",   # 2026-10-31: top-five pros (CharSnap, six generals + fills)\n'),
])
patch(APP, [
    ("    lumen: ['Lumen', '#ffe27a', ['lumen']], ferryman: ['Ferryman', '#8aa0b8', ['ferryman', 'the ferryman']],\n",
     f"    jeanist: ['Best Jeanist', '#5b7fb5', {J_NAMES}], edgeshot: ['Edgeshot', '#9aa3b5', {E_NAMES}],\n"
     "    lumen: ['Lumen', '#ffe27a', ['lumen']], ferryman: ['Ferryman', '#8aa0b8', ['ferryman', 'the ferryman']],\n"),
])
