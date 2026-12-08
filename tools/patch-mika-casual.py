"""Mika's casual look = her streetwear (user, 2026-11-08: "For Mika can we also have those sprites in her casual outfit").
- outfits.mjs: Mika is tracked (racing jacket = 'hero', streetwear = 'casual'): the same cues and place defaults as everyone
  (home or off-duty clothes -> casual).
- app.js duoSwap: a duo moment uses the partner's current look when a duo sheet exists for it (duo_mika@casual), else the base.
- big-build.py: "mika@casual" built from the Street folder too, so a rebuild keeps it.
Keeps line endings; backups *.pre-mikacasual.bak.   python -I tools/patch-mika-casual.py   (from vn-player)"""
import os, shutil, sys

def patch(p, edits, marker):
    raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
    if marker in s: print(p, 'already patched'); return
    for old, new in edits:
        if s.count(old) != 1: sys.exit(f'{p}: anchor found {s.count(old)}x: {old[:80]!r}')
        s = s.replace(old, new)
    if not os.path.exists(p + '.pre-mikacasual.bak'): shutil.copyfile(p, p + '.pre-mikacasual.bak')
    open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')

patch(os.path.join('public', 'outfits.mjs'), [
    ("const GENDER = { sean: 'm', juri: 'm', momo: 'f', mirko: 'f', midnight: 'f', allmight: 'm' };",
     "const GENDER = { sean: 'm', juri: 'm', momo: 'f', mirko: 'f', midnight: 'f', allmight: 'm', mika: 'f' };"),
    ("    allmight: { who: /\\b(?:All Might|Toshinori|Yagi)\\b/i, has: ['hero', 'gaunt'] },",
     "    allmight: { who: /\\b(?:All Might|Toshinori|Yagi)\\b/i, has: ['hero', 'gaunt'] },\n"
     "    mika: { who: /\\b(?:Mika|Sorano)\\b/i, has: ['hero', 'casual'] },   // 2026-11-08: racing jacket = hero, her streetwear = casual (mika@casual)"),
], "mika: { who:")

patch(os.path.join('public', 'app.js'), [
    ("    const p = keyOf(mm.who); const key = `duo_${p}`; const e = INDEX()[key]; const stem = e?.emos?.[String(mm.type || '').toLowerCase()];\n"
     "    if (!p || !stem || !list.some((w) => w.key === 'sean') || !list.some((w) => w.key === p)) return list;",
     "    const p = keyOf(mm.who); const key = `duo_${p}`; const type = String(mm.type || '').toLowerCase();\n"
     "    // the partner's current look picks the duo sheet when one exists for it (Mika's streetwear: duo_mika@casual)\n"
     "    const plook = list.find((w) => w.key === p)?.sprite?.look || null; const look = plook && INDEX()[`${key}@${plook}`]?.emos?.[type] ? plook : null;\n"
     "    const e = INDEX()[look ? `${key}@${look}` : key]; const stem = e?.emos?.[type];\n"
     "    if (!p || !stem || !list.some((w) => w.key === 'sean') || !list.some((w) => w.key === p)) return list;"),
    ("        sprite: { key, look: null, stem, src: bigUrl(key, null, stem), eyes: e.eyes?.[stem] || [], est: true } };",
     "        sprite: { key, look, stem, src: bigUrl(key, look, stem), eyes: e.eyes?.[stem] || [], est: true } };"),
], 'const plook = ')

BB = os.path.join('..', 'SillyTavern-staging', 'SillyTavern-staging', 'vn-setup', 'big-build.py')
patch(BB, [('"mika@street": "Mika Sorano/Street",', '"mika@street": "Mika Sorano/Street", "mika@casual": "Mika Sorano/Street",')], '"mika@casual"')

w = os.path.join('public', 'sw.js'); r = open(w, 'rb').read().decode('utf-8')
if "vnp-shell-v50'" in r: open(w, 'wb').write(r.replace("vnp-shell-v50'", "vnp-shell-v51'").encode('utf-8')); print('sw v51')
