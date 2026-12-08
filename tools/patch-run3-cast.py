r"""2026-11-08: Run 3's seven new characters join the stage and the voice cast (the patch-hatake / patch-origin route).
  kaito   Kaito Kasura (Sean's father)          kasura-family/scut/kaito          six generals + family_fill.json["kaito"]
  nagisa  Nagisa Kasura (his mother, memories)  kasura-family/scut/nagisa_choir   six generals + family_fill.json["nagisa_choir"]
          look 'home' (ST "Nagisa Kasura/Home") kasura-family/scut/nagisa_home    six generals + family_fill.json["nagisa_home"]
  cantor  Cantor (masked cult priest)           cantor/cut/cantor                 six generals + choir_fill.json
  lantern The Lantern (masked cult priestess)   cantor/cut/lantern                six generals + choir_fill.json
  tetsu   Tetsu "Anchor" Gonda                  oars/cut/tetsu                    six generals + oars_fill.json["tetsu"]
  mika    Mika "Slip" Sorano (racing jacket)    oars/cut/mika + oars/cut/mika_set2  TWELVE generals, fill recomputed (NEAR below)
          look 'street' (ST "Mika Sorano/Street") oars/cut/mika_street            six generals, fill computed the same way
  doc     Kazuo "Doc" Ishimura                  oars/cut/doc                      six generals + oars_fill.json["doc"]
Cantor's surprise + pride come from cantor/cut/cantor_recut/ when it is there: the first cut kept a block of the grey background /
censer fog at the left edge; re-cut from raw/cantor_grid.png with
   D:/AI/Hunyuan3D2_WinPortable/python_standalone/python.exe vn-setup/art-tools/cut_grid6.py vn-setup/sprite-originals/cantor/raw/cantor_grid.png
       <tmp> neutral,amusement,disapproval,anger,surprise,pride --cols 3 --rows 2 --tol 40 --no-pockets     (only surprise + pride kept)
His anger panel is drawn on a dark storm, which no flood-fill tolerance separates from the dark robes: installed as cut.
- VN-FX index.js: REAL_VOICES (ref:<name>_ref.wav, the user's run-3 picks; transcripts D:/AI/breeze-tts/refs/<name>_ref.txt),
  VOICE_DIRECTION (copied verbatim from D:/AI/breeze-tts/run3_refs.py PICKS[name][0] and run3_ref_nagisa.py DIR), VOICE_ALIASES,
  NPC_COLORS, VOICE_FEMALE (nagisa, lantern, mika). Version 1.143.0 (+ manifest.json).
- VN-FX pixel-stage.js: ROSTER + HEIGHTS; keyFor() tries an exact name before a shared word ("Kaito Kasura" is Kaito, not Sean
  by the shared surname).
- vn-setup/big-build.py FOLDERS (incl. nagisa@home, mika@street); the player's app.js ROSTER; sw.js shell v46.
- ST sprite folders data/default-user/characters/<Display Name>/ (+ /Home, /Street): one PNG per ST label (28), FILL copies.
The looks are stored like allmight@gaunt (a subfolder + a '<key>@<look>' big set); outfits.js does not track these two yet.
Re-runnable: a file that already carries its change is skipped; the sprite folders are rewritten.
   python tools/patch-run3-cast.py
   then: D:/AI/Hunyuan3D2_WinPortable/python_standalone/python.exe vn-setup/big-build.py kaito nagisa nagisa@home cantor lantern tetsu mika mika@street doc
         python vn-setup/sprite-originals/run3_eyes.py ; node tools/extract-cast.mjs ; restart the player"""
import os, json, ast, shutil

ST = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging"
FX = os.path.join(ST, r"public\scripts\extensions\third-party\VN-Reaction-FX")
PL = r"C:\Users\seanr\Documents\vn-player"
CH = os.path.join(ST, r"data\default-user\characters")
SO = os.path.join(ST, r"vn-setup\sprite-originals")
REFS = r"D:\AI\Chatterbox-TTS-Server\reference_audio"
BREEZE = r"D:\AI\breeze-tts"
OLD_V, NEW_V = '1.142.0', '1.143.0'

LABELS = ('admiration', 'amusement', 'anger', 'annoyance', 'approval', 'caring', 'confusion', 'curiosity', 'desire', 'disappointment',
          'disapproval', 'disgust', 'embarrassment', 'excitement', 'fear', 'gratitude', 'grief', 'joy', 'love', 'nervousness', 'neutral',
          'optimism', 'pride', 'realization', 'relief', 'remorse', 'sadness', 'surprise')

# key, voice name, display name (ST folder + stage plate), colour, names, special, fx, height, female, note
CAST = [
    ('kaito', 'Kaito', 'Kaito Kasura', '#8496a3', ['kaito', 'kaito kasura'], 'Amplifier', 'spark', 1.1, False, "Sean's father, the fugitive; Breeze voice-design pick B (husky, close to a whisper)"),
    ('nagisa', 'Nagisa', 'Nagisa Kasura', '#2f7a6a', ['nagisa', 'nagisa kasura'], 'Binding Script', 'dark', 1.0, True, "Sean and Juri's mother, in memories (Choir scribe; look 'home'); Breeze voice design D \"hymn alto\" (run3_ref_nagisa.py)"),
    ('cantor', 'Cantor', 'Cantor', '#d9d3c4', ['cantor'], 'Drowning Hymn', 'dark', 1.12, False, "masked high priest of the Drowned Choir; Breeze voice-design pick B (velvety bass)"),
    ('lantern', 'Lantern', 'The Lantern', '#c42a3a', ['lantern', 'the lantern'], 'Lure Light', 'dark', 1.1, True, "masked high priestess of the Drowned Choir; Breeze voice-design pick B (low velvety alto)"),
    ('tetsu', 'Tetsu', 'Tetsu Gonda', '#7f8c96', ['tetsu', 'tetsu gonda', 'anchor'], 'Ballast', 'steel', 1.2, False, "\"Anchor\", the Oars' brawler; Breeze voice-design pick B (rough, gravelly)"),
    ('mika', 'Mika', 'Mika Sorano', '#e2483a', ['mika', 'mika sorano', 'slip'], 'Slipstream', 'crescent', .98, True, "\"Slip\", the Oars' driver (look 'street'); Breeze voice-design pick A (bright, teasing)"),
    ('doc', 'Doc', 'Doc', '#7fa6c8', ['doc', 'kazuo ishimura', 'ishimura'], 'Suture', 'spark', 1.04, False, "Kazuo Ishimura, the Oars' struck-off doctor; Breeze voice-design pick B (soft, precise)"),
]
ALIASES = {'kaito kasura': 'Kaito', 'nagisa kasura': 'Nagisa', 'the lantern': 'Lantern', 'tetsu gonda': 'Tetsu', 'anchor': 'Tetsu',
           'mika sorano': 'Mika', 'slip': 'Mika', 'kazuo ishimura': 'Doc', 'ishimura': 'Doc'}

# ---- voice directions, verbatim from the scripts that made the reference clips ----
def run3_directions():
    ns = {}
    for node in ast.parse(open(os.path.join(BREEZE, 'run3_refs.py'), encoding='utf-8').read()).body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id in ('GA', 'PICKS') for t in node.targets):
            exec(compile(ast.Module([node], []), 'run3_refs.py', 'exec'), ns)
    d = {k: v[0] for k, v in ns['PICKS'].items()}
    for node in ast.parse(open(os.path.join(BREEZE, 'run3_ref_nagisa.py'), encoding='utf-8').read()).body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'DIR' for t in node.targets): d['nagisa'] = ast.literal_eval(node.value)
    return d
DIRS = run3_directions()
for key, voice, *_ in CAST:
    assert key in DIRS, f'no direction for {key}'
    assert os.path.isfile(os.path.join(REFS, f'{key}_ref.wav')), f'missing {key}_ref.wav'
    assert os.path.isfile(os.path.join(BREEZE, 'refs', f'{key}_ref.txt')), f'missing refs/{key}_ref.txt'

def js(s): return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"
def jkey(s): return s if s.isidentifier() else js(s)
def jlist(xs): return '[' + ', '.join(js(x) for x in xs) + ']'

# ---- the fills: make_oars.py's NEAR table, plus the labels Mika's second grid added (annoyance, embarrassment, nervousness)
NEAR = {'admiration': ['joy', 'amusement', 'desire', 'caring'], 'amusement': ['amusement', 'joy'], 'anger': ['anger', 'disapproval'],
        'annoyance': ['disapproval', 'anger'], 'approval': ['amusement', 'joy', 'caring'], 'caring': ['caring', 'amusement', 'sadness'],
        'confusion': ['surprise', 'curiosity'], 'curiosity': ['curiosity', 'surprise'], 'desire': ['desire', 'joy', 'amusement'],
        'disappointment': ['disapproval', 'sadness'], 'disapproval': ['disapproval', 'anger'], 'disgust': ['disapproval', 'anger'],
        'embarrassment': ['surprise', 'sadness', 'fear'], 'excitement': ['joy', 'amusement', 'surprise'], 'fear': ['fear', 'surprise', 'sadness'],
        'gratitude': ['caring', 'joy', 'amusement', 'sadness'], 'grief': ['sadness', 'fear'], 'joy': ['joy', 'amusement', 'caring'],
        'love': ['caring', 'desire', 'joy', 'amusement'], 'nervousness': ['fear', 'surprise', 'sadness'], 'optimism': ['joy', 'amusement'],
        'pride': ['amusement', 'joy'], 'realization': ['surprise', 'curiosity'], 'relief': ['amusement', 'caring'], 'remorse': ['sadness', 'fear'],
        'sadness': ['sadness', 'fear'], 'surprise': ['surprise', 'fear'], 'neutral': ['neutral']}
for lab in ('anger', 'disapproval', 'disgust', 'disappointment'): NEAR[lab] = NEAR[lab] + ['annoyance']
NEAR['embarrassment'] = ['embarrassment'] + NEAR['embarrassment'] + ['nervousness']
NEAR['nervousness'] = ['nervousness'] + NEAR['nervousness']
def near_fill(generals): return {lab: next((g for g in NEAR[lab] if g in generals), 'neutral') for lab in LABELS if lab not in generals}

def gen(folder, names, override=None):
    out = {n: os.path.join(folder, n + '.png') for n in names}
    for n, p in (override or {}).items():
        if os.path.isfile(p): out[n] = p
    return out

FAM, CHOIR, OARS = os.path.join(SO, 'kasura-family'), os.path.join(SO, 'cantor'), os.path.join(SO, 'oars')
ffam = json.load(open(os.path.join(FAM, 'family_fill.json'), encoding='utf-8'))
fchoir = json.load(open(os.path.join(CHOIR, 'choir_fill.json'), encoding='utf-8'))
foars = json.load(open(os.path.join(OARS, 'oars_fill.json'), encoding='utf-8'))
mika12 = {**gen(os.path.join(OARS, r'cut\mika'), ['neutral', 'joy', 'amusement', 'disapproval', 'fear', 'desire']),
          **gen(os.path.join(OARS, r'cut\mika_set2'), ['annoyance', 'sadness', 'caring', 'embarrassment', 'anger', 'nervousness'])}
street = gen(os.path.join(OARS, r'cut\mika_street'), ['neutral', 'amusement', 'desire', 'annoyance', 'sadness', 'caring'])
recut = os.path.join(CHOIR, r'cut\cantor_recut')
SETS = [   # ST folder, {general: png}, {label: general}
    ('Kaito Kasura', gen(os.path.join(FAM, r'scut\kaito'), ffam['kaito']['general']), ffam['kaito']['fill']),
    ('Nagisa Kasura', gen(os.path.join(FAM, r'scut\nagisa_choir'), ffam['nagisa_choir']['general']), ffam['nagisa_choir']['fill']),
    ('Nagisa Kasura/Home', gen(os.path.join(FAM, r'scut\nagisa_home'), ffam['nagisa_home']['general']), ffam['nagisa_home']['fill']),
    ('Cantor', gen(os.path.join(CHOIR, r'cut\cantor'), fchoir['general'], {n: os.path.join(recut, n + '.png') for n in ('surprise', 'pride')}), fchoir['fill']),
    ('The Lantern', gen(os.path.join(CHOIR, r'cut\lantern'), fchoir['general']), fchoir['fill']),
    ('Tetsu Gonda', gen(os.path.join(OARS, r'cut\tetsu'), foars['tetsu']['general']), foars['tetsu']['fill']),
    ('Mika Sorano', mika12, near_fill(mika12)),
    ('Mika Sorano/Street', street, near_fill(street)),
    ('Doc', gen(os.path.join(OARS, r'cut\doc'), foars['doc']['general']), foars['doc']['fill']),
]
for folder, g, f in SETS:   # every label exactly once, every source on disk, every fill onto a general of this set
    assert set(g) | set(f) == set(LABELS) and not set(g) & set(f) and len(g) + len(f) == 28, (folder, sorted(set(LABELS) - set(g) - set(f)), sorted(set(g) & set(f)))
    assert all(os.path.isfile(p) for p in g.values()), (folder, [p for p in g.values() if not os.path.isfile(p)])
    assert all(v in g for v in f.values()), (folder, f)

# ---- the text edits: all planned (anchors checked) before anything is written ----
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

DATE = '2026-11-08 run 3'
colors = ' '.join(f"{jkey(n)}: '{col}'," for key, voice, label, col, names, *_ in CAST for n in names)
aliases = ' '.join(f"{jkey(k)}: {js(v)}," for k, v in ALIASES.items())
real = ''.join(f"    {voice}: 'ref:{key}_ref.wav' /* {DATE}: {label}, {note}; transcript refs/{key}_ref.txt */,\n" for key, voice, label, col, names, sp, fx, h, fem, note in CAST)
direction = ''.join(f"    {voice}: {js(DIRS[key])},   // {DATE}: verbatim from D:/AI/breeze-tts/{'run3_ref_nagisa.py DIR' if key == 'nagisa' else 'run3_refs.py PICKS'}\n" for key, voice, *_ in CAST)
fem = ''.join(f", '{key}'" for key, voice, label, col, names, sp, fx, h, f, note in CAST if f)
plan(os.path.join(FX, 'index.js'), "Kaito: 'ref:kaito_ref.wav'", [
    (f"const VERSION = '{OLD_V}';", f"const VERSION = '{NEW_V}';"),
    ("origin: '#ff3b2f', 'the origin': '#ff3b2f',", "origin: '#ff3b2f', 'the origin': '#ff3b2f', " + colors),
    ("'the eye': 'Origin',", "'the eye': 'Origin', " + aliases),
    ("    Origin: 'ref:origin_ref.wav'", real + "    Origin: 'ref:origin_ref.wav'"),
    ("const VOICE_DIRECTION = {\n", "const VOICE_DIRECTION = {\n" + direction),
    ("'mori', 'hayami']);", "'mori', 'hayami'" + fem + "]);"),
])
plan(os.path.join(FX, 'manifest.json'), f'"version": "{NEW_V}"', [(f'"version": "{OLD_V}"', f'"version": "{NEW_V}"')])
LOOKS = {'nagisa': "; look 'home'", 'mika': "; look 'street'"}
roster = ''.join(f"    {key}: {{ names: {jlist(names)}, special: {js(sp)}, fx: '{fx}', color: '{col}' }},   // {DATE}: {label} (big set only, "
                 f"{'twelve' if key == 'mika' else 'six'} generals + fills{LOOKS.get(key, '')})\n"
                 for key, voice, label, col, names, sp, fx, h, f, note in CAST)
heights = ' '.join(f"{key}: {h:g}," for key, voice, label, col, names, sp, fx, h, *_ in CAST)
KEYFOR = "    for (const [key, r] of Object.entries(ROSTER)) if (r.names.some(n => n === k || k.split(/\\s+/).includes(n) || n.split(/\\s+/).includes(k))) return key;"
plan(os.path.join(FX, 'pixel-stage.js'), "    kaito: { names:", [
    ("    ferryman: { names: ['ferryman', 'the ferryman'], special: 'Quirk Broker', fx: 'dark', color: '#8aa0b8' },\n",
     "    ferryman: { names: ['ferryman', 'the ferryman'], special: 'Quirk Broker', fx: 'dark', color: '#8aa0b8' },\n" + roster),
    ("hatake: 1.08, origin: 1.35,", "hatake: 1.08, origin: 1.35, " + heights),
    (KEYFOR, "    for (const [key, r] of Object.entries(ROSTER)) if (r.names.includes(k)) return key;   // an exact name first (2026-11-08): \"Kaito Kasura\" is Kaito, not Sean by the shared surname\n" + KEYFOR),
])
plan(os.path.join(ST, r'vn-setup\big-build.py'), '"kaito": "Kaito Kasura"', [
    ('    "hatake": "General Hatake",',
     f'    "kaito": "Kaito Kasura", "nagisa": "Nagisa Kasura", "nagisa@home": "Nagisa Kasura/Home",   # {DATE}: Sean\'s parents (kasura-family/scut, six generals + fills each)\n'
     f'    "cantor": "Cantor", "lantern": "The Lantern",   # {DATE}: the Drowned Choir\'s masked heads (cantor/cut, six generals + fills; eyes by hand, run3_eyes.py)\n'
     f'    "tetsu": "Tetsu Gonda", "mika": "Mika Sorano", "mika@street": "Mika Sorano/Street", "doc": "Doc",   # {DATE}: the Oars (oars/cut; Mika twelve generals)\n'
     '    "hatake": "General Hatake",'),
])
app_roster = ''.join(f"    {key}: [{js(label)}, '{col}', {jlist(names)}],\n" for key, voice, label, col, names, *_ in CAST)
plan(os.path.join(PL, r'public\app.js'), "    kaito: ['Kaito Kasura'", [
    ("    hatake: ['General Hatake', '#c9a24a', ['hatake', 'general hatake', 'gen. hatake']],\n",
     "    hatake: ['General Hatake', '#c9a24a', ['hatake', 'general hatake', 'gen. hatake']],\n" + app_roster),
])
plan(os.path.join(PL, r'public\sw.js'), "const SHELL = 'vnp-shell-v46'", [("const SHELL = 'vnp-shell-v45'", "const SHELL = 'vnp-shell-v46'")])

# ---- the ST sprite folders ----
for folder, g, f in SETS:
    dst = os.path.join(CH, folder); os.makedirs(dst, exist_ok=True)
    for lab in LABELS: shutil.copyfile(g[lab] if lab in g else g[f[lab]], os.path.join(dst, lab + '.png'))
    print(f'sprites: {folder}: {len(g)} generals + {len(f)} fills = {len(g) + len(f)}')

for path, s in plans:
    open(path, 'w', encoding='utf-8', newline='').write(s); print('patched', path)

# a speaker who drew a pool voice or a generic sprite before they had their own keeps it until the pin is dropped
for fn in ('pool-assigned.json', 'sprite-assigned.json'):
    p = os.path.join(PL, fn); m = json.load(open(p, encoding='utf-8'))
    gone = [k for k in list(m) if k in {n for c in CAST for n in c[4]} | set(ALIASES) | {c[2].lower() for c in CAST}]
    for k in gone: m.pop(k); print(fn, 'dropped', k)
    if gone: open(p, 'w', encoding='utf-8').write(json.dumps(m, indent=2))
print(f'run 3 cast: VN-FX {NEW_V}, player shell v46')
