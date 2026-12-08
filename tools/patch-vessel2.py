r"""2026-11-18 run 3: the SECOND VESSEL joins the stage and the voice cast (the patch-intl.py route). User: "create another being like origin
that is linked to someone a little older than Sean in a similar way" -> picks: host C = LEV SOKOLOV (Russian, ~26, voice A 'worn'),
beast A = HEARTH (deep-earth fire colossus, program codename; voice B 'furnace'); forced into him years ago to make a weapon, the beast never
chose him and fights back; no linked person.
- Art: vn-setup/art-tools/make_vessel2.py; sprite-originals/vessel2 (MASTER_host.png, MASTER_being.png, raw/grid_host|being.png -> cut/host,
  cut/being) -> ST characters/"Lev Sokolov" and "Hearth" (28 labels each, MAP below).
- Voices: D:/AI/breeze-tts/v2_samples.py (audition) + v2_refs.py = reference_audio/v2_lev_ref.wav, v2_hearth_ref.wav (+ refs/*.txt).
- No lore yet (sprite-not-lore).
   python tools/patch-vessel2.py ; then big-build.py lev / hearth ; eyes ; node tools/extract-cast.mjs ; restart the player"""
import os, json, ast, shutil

ST = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging"
FX = os.path.join(ST, r"public\scripts\extensions\third-party\VN-Reaction-FX")
PL = r"C:\Users\seanr\Documents\vn-player"
SRC = os.path.join(ST, r"vn-setup\sprite-originals\vessel2\cut")
OLD_V, NEW_V = '1.144.0', '1.144.1'
LABELS = ('admiration', 'amusement', 'anger', 'annoyance', 'approval', 'caring', 'confusion', 'curiosity', 'desire', 'disappointment',
          'disapproval', 'disgust', 'embarrassment', 'excitement', 'fear', 'gratitude', 'grief', 'joy', 'love', 'nervousness', 'neutral',
          'optimism', 'pride', 'realization', 'relief', 'remorse', 'sadness', 'surprise')
def m(groups): return {lab: f for f, labs in groups.items() for lab in labs.split()}
MAP = {
 'lev': ('host', m({'neutral': 'neutral joy amusement love gratitude relief caring curiosity',
                    'anger': 'anger annoyance disgust disapproval',
                    'struggle': 'fear nervousness embarrassment',
                    'surprise': 'surprise confusion realization',
                    'sadness': 'sadness grief remorse disappointment',
                    'cold_resolve': 'pride approval admiration optimism excitement desire'})),
 'hearth': ('being', m({'watching': 'neutral curiosity realization confusion surprise',
                        'dormant': 'sadness grief remorse disappointment relief caring',
                        'contempt': 'disapproval disgust annoyance amusement pride approval admiration',
                        'wrath': 'anger',
                        'straining': 'fear nervousness embarrassment',
                        'erupting': 'excitement desire joy love optimism gratitude'})),
}
# key: (display name, extra speaker names, color, special, fx, height, voice key)
H = {
 'lev': ('Lev Sokolov', ['lev', 'sokolov', 'subject 9', 'subject nine'], '#e8742a', 'Kiln Break', 'fire', 1.12, 'lev'),
 'hearth': ('Hearth', ['the hearth'], '#ff5a1f', 'Magma Rise', 'fire', 1.35, 'hearth'),
}
for node in ast.parse(open(r'D:\AI\breeze-tts\v2_refs.py', encoding='utf-8').read()).body:
    if isinstance(node, ast.Assign) and node.targets[0].id == 'PICKS': PICKS_SRC = node
for node in ast.parse(open(r'D:\AI\breeze-tts\v2_samples.py', encoding='utf-8').read()).body:
    if isinstance(node, ast.Assign) and node.targets[0].id == 'DIRS': DIRS = ast.literal_eval(node.value)
DIRECTION = {'lev': DIRS['host_a_worn'][1], 'hearth': DIRS['beast_b_furnace'][1]}
for k in H:
    assert os.path.isfile(rf'D:\AI\Chatterbox-TTS-Server\reference_audio\v2_{k}_ref.wav') and os.path.isfile(rf'D:\AI\breeze-tts\refs\v2_{k}_ref.txt'), k
    assert set(MAP[k][1]) == set(LABELS), (k, set(LABELS) - set(MAP[k][1]))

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
plan(os.path.join(FX, 'index.js'), "'ref:v2_lev_ref.wav'", [
    (f"const VERSION = '{OLD_V}';", f"const VERSION = '{NEW_V}';"),
    ("'pm': '#5b8fd6',", "'pm': '#5b8fd6', " + ' '.join(f"{js(n)}: '{H[k][2]}'," for k in H for n in names(k))),
    ("'the prime minister': 'Prime Minister', pm: 'Prime Minister',", "'the prime minister': 'Prime Minister', pm: 'Prime Minister', " + ' '.join(f"{js(n)}: {js(H[k][0])}," for k in H for n in names(k)[1:])),
    ("    'Prime Minister': 'ref:pm_ref.wav'", ''.join(f"    {js(H[k][0])}: 'ref:v2_{k}_ref.wav' /* {DATE}: second vessel; Breeze voice design (v2_samples.py pick, v2_refs.py) */,\n" for k in H) + "    'Prime Minister': 'ref:pm_ref.wav'"),
    ("const VOICE_DIRECTION = {\n", "const VOICE_DIRECTION = {\n" + ''.join(f"    {js(H[k][0])}: {js(DIRECTION[k])},   // {DATE}: verbatim from D:/AI/breeze-tts/v2_samples.py\n" for k in H)),
])
plan(os.path.join(FX, 'manifest.json'), f'"version": "{NEW_V}"', [(f'"version": "{OLD_V}"', f'"version": "{NEW_V}"')])
plan(os.path.join(FX, 'pixel-stage.js'), "    lev: { names:", [
    ("    primeminister: { names:", ''.join(f"    {k}: {{ names: [{', '.join(js(n) for n in names(k))}], special: {js(H[k][3])}, fx: '{H[k][4]}', color: '{H[k][2]}' }},   // {DATE}: second vessel (big set only)\n" for k in H) + "    primeminister: { names:"),
    ("primeminister: 1.08,", "primeminister: 1.08, " + ' '.join(f'{k}: {H[k][5]},' for k in H)),
])
plan(os.path.join(ST, r'vn-setup\big-build.py'), '"lev": "Lev Sokolov"', [
    ('    "primeminister": "Prime Minister",', ''.join(f'    "{k}": "{H[k][0]}",   # {DATE}: second vessel (sprite-originals/vessel2; make_vessel2.py)\n' for k in H) + '    "primeminister": "Prime Minister",'),
])
plan(os.path.join(PL, r'public\app.js'), "    lev: ['Lev Sokolov'", [
    ("    primeminister: ['Prime Minister',", ''.join(f"    {k}: [{js(H[k][0])}, '{H[k][2]}', [{', '.join(js(n) for n in names(k))}]],\n" for k in H) + "    primeminister: ['Prime Minister',"),
])
for k in H:
    folder, mp = MAP[k]; dst = os.path.join(ST, r'data\default-user\characters', H[k][0]); os.makedirs(dst, exist_ok=True)
    for lab in LABELS: shutil.copyfile(os.path.join(SRC, folder, mp[lab] + '.png'), os.path.join(dst, lab + '.png'))
    print('sprites:', H[k][0])
for path, s in plans:
    open(path, 'w', encoding='utf-8', newline='').write(s); print('patched', path)
for fn in ('pool-assigned.json', 'sprite-assigned.json'):
    p = os.path.join(PL, fn)
    if not os.path.isfile(p): continue
    j = json.load(open(p, encoding='utf-8')); alln = {n for k in H for n in names(k)}
    gone = [x for x in list(j) if x.lower() in alln]
    for x in gone: j.pop(x); print(fn, 'dropped', x)
    if gone: open(p, 'w', encoding='utf-8').write(json.dumps(j, indent=2))
print(f'second vessel: VN-FX {NEW_V}')
