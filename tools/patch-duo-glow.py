"""Eye glow on the two-person sheets (user, 2026-11-08: "make sure for the new sprites Sean's eyes glow" / "Same with Juri").
The duo index entries carry glow points (Sean's and Juri's open eyes, set by hand: vn-setup/sprite-originals/duo-r3/eye_review.py
-> eyes_glow.json). setEyes draws them in Sean's red-orange; a duo keeps its DOM glow even when the rig paints the sheet (the rig
has one eye pair and duos have up to two faces). Juri's own glow moves from run 2's gold to Sean's red-orange (his eyes were
recoloured to Sean's on 2026-11-08), in the DOM glow and the rig.
Keeps line endings; backups *.pre-duoglow.bak.   python -I tools/patch-duo-glow.py   (from vn-player)"""
import os, shutil, sys

def patch(p, edits, marker):
    raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
    if marker in s: print(p, 'already patched'); return
    for old, new in edits:
        if old is None: s = s.rstrip('\n') + '\n' + new; continue
        if s.count(old) != 1: sys.exit(f'{p}: anchor found {s.count(old)}x: {old[:80]!r}')
        s = s.replace(old, new)
    if not os.path.exists(p + '.pre-duoglow.bak'): shutil.copyfile(p, p + '.pre-duoglow.bak')
    open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')

patch(os.path.join('public', 'app.js'), [
    ("        sprite: { key, look, stem, src: bigUrl(key, look, stem), eyes: e.eyes?.[stem] || [], est: true } };",
     "        sprite: { key, look, stem, src: bigUrl(key, look, stem), eyes: e.eyes?.[stem] || [], glow: e.glow?.[stem] || [], est: true } };"),
    ("const GLOW = { sean: ['255,210,63', .75], juri: ['255,210,63', .75],",
     "const GLOW = { sean: ['255,210,63', .75], juri: ['255,98,40', .8],"),
    ("const g = w.key === 'sean' && /sean_(kayama|casual)/.test(w.sprite?.src || '') ? RED : GLOW[w.key]; if (!g) return;",
     "const g = (w.key === 'sean' && /sean_(kayama|casual)/.test(w.sprite?.src || '')) || String(w.key).startsWith('duo_') ? RED : GLOW[w.key]; if (!g) return;   // a duo sheet: Sean's (and Juri's) red-orange"),
    ("    for (const [x, y, ew] of w.sprite.eyes || []) {",
     "    for (const [x, y, ew] of w.sprite.glow || w.sprite.eyes || []) {"),
], "glow: e.glow?.[stem]")

patch(os.path.join('public', 'rig.mjs'), [
    ("const GLOW_RGB = { sean: [1, .82, .25], juri: [1, .82, .25],", "const GLOW_RGB = { sean: [1, .82, .25], juri: [1, .38, .15],"),
], "juri: [1, .38, .15]")

patch(os.path.join('public', 'bunko.css'), [(None, """
/* ---- duo eye glow (2026-11-08): a two-person sheet keeps its DOM eye glow even when the rig paints it ---- */
#frame.rig .actor.rigdrawn[data-key^="duo_"] .eye { visibility: visible; }
""")], 'duo eye glow')

w = os.path.join('public', 'sw.js'); r = open(w, 'rb').read().decode('utf-8')
if "vnp-shell-v52'" in r: open(w, 'wb').write(r.replace("vnp-shell-v52'", "vnp-shell-v53'").encode('utf-8')); print('sw v53')
