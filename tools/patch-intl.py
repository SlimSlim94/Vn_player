r"""2026-11-18 run 3: the TOP-10 INTERNATIONAL HEROES join the stage and the voice cast (the patch-pm.py route). User: "create a top 10
international hero sprite and list with quirks (do sprites first)", then "The sprites look good. Give them voices that fit" (+ Star and
Stripe redone as clearly a woman, take B).
- Art: vn-setup/art-tools/make_intl.py; masters sprite-originals/intl/master/<key>.png, grids raw/grid_<key>.png (CharSnap High) cut with
  cut_grid6.py into cut/<key>/ (neutral, joy, anger, surprise, sadness, pride) + intl_fill.json -> ST characters/<Name>.
- Voices: D:/AI/breeze-tts/intl_refs.py (voice design, one passage each) = reference_audio/intl_<key>_ref.wav + refs/intl_<key>_ref.txt;
  VOICE_DIRECTION = the design instruction verbatim. Samples /samples/intl/index.html.
- No lore yet (sprite-not-lore): ranks and quirks are proposals until the user signs off.
   python tools/patch-intl.py
   then per key: D:/AI/Hunyuan3D2_WinPortable/python_standalone/python.exe vn-setup/big-build.py <key> ; check the eyes ;
         node tools/extract-cast.mjs ; restart the player"""
import os, json, ast, shutil

ST = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging"
FX = os.path.join(ST, r"public\scripts\extensions\third-party\VN-Reaction-FX")
PL = r"C:\Users\seanr\Documents\vn-player"
SRC = os.path.join(ST, r"vn-setup\sprite-originals\intl")
OLD_V, NEW_V = '1.143.5', '1.144.0'
LABELS = ('admiration', 'amusement', 'anger', 'annoyance', 'approval', 'caring', 'confusion', 'curiosity', 'desire', 'disappointment',
          'disapproval', 'disgust', 'embarrassment', 'excitement', 'fear', 'gratitude', 'grief', 'joy', 'love', 'nervousness', 'neutral',
          'optimism', 'pride', 'realization', 'relief', 'remorse', 'sadness', 'surprise')
# key: (display name, extra speaker names, color, special, fx, height)
H = {
 'starstripe': ('Star and Stripe', ['stars and stripes', 'star & stripe', 'cathleen bate', 'cathleen'], '#d23b4a', 'New Order', 'gold', 1.08),
 'greenwich': ('Greenwich', [], '#b8913a', 'Zero Meridian', 'warp', 1.05),
 'monsoon': ('Monsoon', [], '#2f8f8a', 'Cloudburst', 'mist', 1.0),
 'taishan': ('Taishan', [], '#7d8a6e', 'Immovable Peak', 'steel', 1.12),
 'obsidiana': ('Obsidiana', [], '#e0632a', 'Glass Edge', 'slash', 0.98),
 'fimbul': ('Fimbul', [], '#9fd3f0', 'Long Winter', 'mist', 1.28),
 'okoro': ('Okoro', [], '#d9a520', 'Talking Drum', 'sonic', 1.1),
 'hwarang': ('Hwarang', [], '#c9c9d6', 'Afterimage', 'slash', 1.02),
 'aurora': ('Aurora', [], '#5be0a0', 'Northern Curtain', 'crescent', 0.98),
 'sabre': ('Sabre', [], '#e8e8f0', 'Long Edge', 'slash', 1.0),
}
for node in ast.parse(open(r'D:\AI\breeze-tts\intl_refs.py', encoding='utf-8').read()).body:
    if isinstance(node, ast.Assign) and node.targets[0].id == 'V': exec(compile(ast.Module([node], []), 'intl_refs.py', 'exec'), globals())
for k in H:
    assert os.path.isfile(rf'D:\AI\Chatterbox-TTS-Server\reference_audio\intl_{k}_ref.wav') and os.path.isfile(rf'D:\AI\breeze-tts\refs\intl_{k}_ref.txt'), k
    assert V[k][0] == H[k][0], k

fill = json.load(open(os.path.join(SRC, 'intl_fill.json'), encoding='utf-8')); gen = fill['general']
assert set(gen) | set(fill['fill']) == set(LABELS) and len(gen) + len(fill['fill']) == 28

def js(s): return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
def names(k): return [H[k][0].lower()] + H[k][1]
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

DATE = '2026-11-18 run 3'
colors = ' '.join(f"{js(n)}: '{H[k][2]}'," for k in H for n in names(k))
aliases = ' '.join(f"{js(n)}: {js(H[k][0])}," for k in H for n in names(k)[1:])
voices = ''.join(f"    {js(H[k][0])}: 'ref:intl_{k}_ref.wav' /* {DATE}: international hero; Breeze voice design (intl_refs.py) */,\n" for k in H)
dirs = ''.join(f"    {js(H[k][0])}: {js(V[k][1])},   // {DATE}: verbatim from D:/AI/breeze-tts/intl_refs.py\n" for k in H)
plan(os.path.join(FX, 'index.js'), "'ref:intl_starstripe_ref.wav'", [
    (f"const VERSION = '{OLD_V}';", f"const VERSION = '{NEW_V}';"),
    ("'pm': '#5b8fd6',", "'pm': '#5b8fd6', " + colors),
    ("'the prime minister': 'Prime Minister', pm: 'Prime Minister',", "'the prime minister': 'Prime Minister', pm: 'Prime Minister', " + aliases),
    ("    'Prime Minister': 'ref:pm_ref.wav'", voices + "    'Prime Minister': 'ref:pm_ref.wav'"),
    ("const VOICE_DIRECTION = {\n", "const VOICE_DIRECTION = {\n" + dirs),
])
plan(os.path.join(FX, 'manifest.json'), f'"version": "{NEW_V}"', [(f'"version": "{OLD_V}"', f'"version": "{NEW_V}"')])
roster = ''.join(f"    {k}: {{ names: [{', '.join(js(n) for n in names(k))}], special: {js(H[k][3])}, fx: '{H[k][4]}', color: '{H[k][2]}' }},   // {DATE}: international hero (big set only)\n" for k in H)
plan(os.path.join(FX, 'pixel-stage.js'), "    starstripe: { names:", [
    ("    primeminister: { names:", roster + "    primeminister: { names:"),
    ("primeminister: 1.08,", "primeminister: 1.08, " + ' '.join(f'{k}: {H[k][5]},' for k in H)),
])
plan(os.path.join(ST, r'vn-setup\big-build.py'), '"starstripe": "Star and Stripe"', [
    ('    "primeminister": "Prime Minister",', ''.join(f'    "{k}": "{H[k][0]}",   # {DATE}: international hero (sprite-originals/intl; make_intl.py)\n' for k in H) + '    "primeminister": "Prime Minister",'),
])
plan(os.path.join(PL, r'public\app.js'), "    starstripe: ['Star and Stripe'", [
    ("    primeminister: ['Prime Minister',", ''.join(f"    {k}: [{js(H[k][0])}, '{H[k][2]}', [{', '.join(js(n) for n in names(k))}]],\n" for k in H) + "    primeminister: ['Prime Minister',"),
])

for k in H:
    dst = os.path.join(ST, r'data\default-user\characters', H[k][0]); os.makedirs(dst, exist_ok=True)
    for lab in LABELS:
        shutil.copyfile(os.path.join(SRC, 'cut', k, (lab if lab in gen else fill['fill'][lab]) + '.png'), os.path.join(dst, lab + '.png'))
    print('sprites:', H[k][0])
for path, s in plans:
    open(path, 'w', encoding='utf-8', newline='').write(s); print('patched', path)
for fn in ('pool-assigned.json', 'sprite-assigned.json'):
    p = os.path.join(PL, fn)
    if not os.path.isfile(p): continue
    m = json.load(open(p, encoding='utf-8')); alln = {n for k in H for n in names(k)}
    gone = [x for x in list(m) if x.lower() in alln]
    for x in gone: m.pop(x); print(fn, 'dropped', x)
    if gone: open(p, 'w', encoding='utf-8').write(json.dumps(m, indent=2))
print(f'international heroes: VN-FX {NEW_V}')
