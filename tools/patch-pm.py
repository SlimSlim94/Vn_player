r"""2026-11-17 run 3: the Prime Minister joins the stage and the voice cast (the patch-hatake / patch-run3-cast route). User: "Can you make
a sprite and voice for the prime minister", then "Statesman is good for the voice and B for the sprite".
- Art: vn-setup/art-tools/make_pm.py; look B (TV-friendly, early fifties, black hair greying at the temples, slim navy suit, sky-blue tie)
  = sprite-originals/primeminister/MASTER.png; one 2x3 grid (raw/pm_grid_b.png, CharSnap High) cut with cut_grid6.py --tol 14
  --pocket-min 12 --fringe 6 into cut/ (neutral, joy, disapproval, anger, nervousness, pride) + pm_fill.json -> ST "Prime Minister".
- Voice: Breeze voice-design take "statesman" (D:/AI/breeze-tts/pm_samples.py): the two lines the user heard, joined, are the clone clip
  reference_audio/pm_ref.wav (transcript refs/pm_ref.txt); VOICE_DIRECTION = that design's instruction, verbatim.
- He has no name in the story yet: speaker names "Prime Minister" / "The Prime Minister" / "PM".
   python tools/patch-pm.py
   then: D:/AI/Hunyuan3D2_WinPortable/python_standalone/python.exe vn-setup/big-build.py primeminister ; check the eyes ;
         node tools/extract-cast.mjs ; restart the player"""
import os, json, ast, shutil

ST = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging"
FX = os.path.join(ST, r"public\scripts\extensions\third-party\VN-Reaction-FX")
PL = r"C:\Users\seanr\Documents\vn-player"
PM = os.path.join(ST, r"vn-setup\sprite-originals\primeminister")
OLD_V, NEW_V = '1.143.4', '1.143.5'
LABELS = ('admiration', 'amusement', 'anger', 'annoyance', 'approval', 'caring', 'confusion', 'curiosity', 'desire', 'disappointment',
          'disapproval', 'disgust', 'embarrassment', 'excitement', 'fear', 'gratitude', 'grief', 'joy', 'love', 'nervousness', 'neutral',
          'optimism', 'pride', 'realization', 'relief', 'remorse', 'sadness', 'surprise')
NAMES = ['prime minister', 'the prime minister', 'pm']
COLOR = '#5b8fd6'   # his sky-blue tie
for node in ast.parse(open(r'D:\AI\breeze-tts\pm_samples.py', encoding='utf-8').read()).body:
    if isinstance(node, ast.Assign) and node.targets[0].id in ('GA', 'DIRS'): exec(compile(ast.Module([node], []), 'pm_samples.py', 'exec'), globals())
DIRECTION = DIRS['a_statesman']
assert os.path.isfile(r'D:\AI\Chatterbox-TTS-Server\reference_audio\pm_ref.wav') and os.path.isfile(r'D:\AI\breeze-tts\refs\pm_ref.txt')

fill = json.load(open(os.path.join(PM, 'pm_fill.json'), encoding='utf-8')); gen = fill['general']
assert set(gen) | set(fill['fill']) == set(LABELS) and len(gen) + len(fill['fill']) == 28 and all(v in gen for v in fill['fill'].values())
src = {lab: os.path.join(PM, 'cut', (lab if lab in gen else fill['fill'][lab]) + '.png') for lab in LABELS}
assert all(os.path.isfile(p) for p in src.values())

def js(s): return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
plans = []
def plan(path, marker, pairs):
    raw = open(path, encoding='utf-8', newline='').read(); crlf = '\r\n' in raw
    if marker in raw: print('already patched', path); return
    s = raw
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    plans.append((path, s))

DATE = '2026-11-17 run 3'
plan(os.path.join(FX, 'index.js'), "'Prime Minister': 'ref:pm_ref.wav'", [
    (f"const VERSION = '{OLD_V}';", f"const VERSION = '{NEW_V}';"),
    ("hatake: '#c9a24a', 'general hatake': '#c9a24a',", "hatake: '#c9a24a', 'general hatake': '#c9a24a', " + ' '.join(f"{js(n)}: '{COLOR}'," for n in NAMES)),
    ("'general hatake': 'Hatake',", "'general hatake': 'Hatake', 'the prime minister': 'Prime Minister', pm: 'Prime Minister',"),
    ("    Hatake: 'ref:hatake_ref.wav'",
     f"    'Prime Minister': 'ref:pm_ref.wav' /* {DATE}: the Prime Minister (unnamed); Breeze voice-design take \"statesman\" (user pick), the two sample lines joined as the clip; transcript refs/pm_ref.txt */,\n"
     "    Hatake: 'ref:hatake_ref.wav'"),
    ("const VOICE_DIRECTION = {\n", "const VOICE_DIRECTION = {\n" f"    'Prime Minister': {js(DIRECTION)},   // {DATE}: verbatim from D:/AI/breeze-tts/pm_samples.py DIRS['a_statesman']\n"),
])
plan(os.path.join(FX, 'manifest.json'), f'"version": "{NEW_V}"', [(f'"version": "{OLD_V}"', f'"version": "{NEW_V}"')])
plan(os.path.join(FX, 'pixel-stage.js'), "    primeminister: { names:", [
    ("    hatake: { names:",
     f"    primeminister: {{ names: {'[' + ', '.join(js(n) for n in NAMES) + ']'}, special: 'Mandate', fx: 'spark', color: '{COLOR}' }},   // {DATE}: the Prime Minister (big set only, six generals + fills)\n"
     "    hatake: { names:"),
    ("hatake: 1.08,", "hatake: 1.08, primeminister: 1.08,"),
])
plan(os.path.join(ST, r'vn-setup\big-build.py'), '"primeminister": "Prime Minister"', [
    ('    "hatake": "General Hatake",',
     f'    "primeminister": "Prime Minister",   # {DATE}: the Prime Minister (sprite-originals/primeminister, six generals + fills; make_pm.py)\n'
     '    "hatake": "General Hatake",'),
])
plan(os.path.join(PL, r'public\app.js'), "    primeminister: ['Prime Minister'", [
    ("    hatake: ['General Hatake', '#c9a24a', ['hatake', 'general hatake', 'gen. hatake']],\n",
     "    hatake: ['General Hatake', '#c9a24a', ['hatake', 'general hatake', 'gen. hatake']],\n"
     f"    primeminister: ['Prime Minister', '{COLOR}', {'[' + ', '.join(js(n) for n in NAMES) + ']'}],\n"),
])

dst = os.path.join(ST, r'data\default-user\characters\Prime Minister'); os.makedirs(dst, exist_ok=True)
for lab, p in src.items(): shutil.copyfile(p, os.path.join(dst, lab + '.png'))
print(f'sprites: Prime Minister: {len(gen)} generals + {len(fill["fill"])} fills')
for path, s in plans:
    open(path, 'w', encoding='utf-8', newline='').write(s); print('patched', path)

# a pool voice or generic sprite pinned to him before he had his own is dropped
for fn in ('pool-assigned.json', 'sprite-assigned.json'):
    p = os.path.join(PL, fn); m = json.load(open(p, encoding='utf-8'))
    gone = [k for k in list(m) if k.lower() in NAMES]
    for k in gone: m.pop(k); print(fn, 'dropped', k)
    if gone: open(p, 'w', encoding='utf-8').write(json.dumps(m, indent=2))
print(f'Prime Minister: VN-FX {NEW_V}')
