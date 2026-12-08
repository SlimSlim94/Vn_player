"""Two-person moment art on the stage (user, 2026-11-08: "two person sprites for Sean and his main cast"). On a <moment> beat
between Sean and a partner who has a duo sheet for that moment (VN-FX pixel/big/duo_<partner>/<type>.webp, installed by
vn-setup/sprite-originals/duo-r3/install_duo_r3.py), the pair is drawn as ONE illustration in place of the two singles; anyone
else on stage stays at the sides. Display only: stageCast (who is present, the stage memory) is unchanged.
Keeps line endings; backup app.js.pre-duo.bak.   python -I tools/patch-duo-stage.py   (from vn-player)"""
import os, shutil, sys
p = os.path.join('public', 'app.js'); raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
if 'function duoSwap' in s: sys.exit('already patched')
E = [
 ("function renderCast() {\n    const want = stageCast();",
  "// two-person moment art (2026-11-08): on a <moment> beat between Sean and a partner with a duo sheet for that moment\n"
  "// (pixel/big/duo_<partner>), the pair is ONE illustration instead of two singles; anyone else stays at the sides\n"
  "function duoSwap(list) {\n"
  "    const mm = (S.meta?.moments || []).find((m) => m.at === S.page); if (!mm) return list;\n"
  "    const p = keyOf(mm.who); const key = `duo_${p}`; const e = INDEX()[key]; const stem = e?.emos?.[String(mm.type || '').toLowerCase()];\n"
  "    if (!p || !stem || !list.some((w) => w.key === 'sean') || !list.some((w) => w.key === p)) return list;\n"
  "    const pair = list.filter((w) => w.key === 'sean' || w.key === p); const rest = list.filter((w) => w.key !== 'sean' && w.key !== p);\n"
  "    const duo = { key, color: p, name: `${ROSTER.sean[0]} & ${ROSTER[p]?.[0] || p}`, speaking: pair.some((w) => w.speaking), x: 50,\n"
  "        sprite: { key, look: null, stem, src: bigUrl(key, null, stem), eyes: e.eyes?.[stem] || [], est: true } };\n"
  "    const xs = rest.length === 1 ? [86] : rest.map((_, i) => 8 + i * 84 / Math.max(1, rest.length - 1));\n"
  "    return [...rest.map((w, i) => ({ ...w, x: xs[i] })), duo];\n"
  "}\n"
  "function renderCast() {\n    const want = duoSwap(stageCast());"),
 ("a.style.setProperty('--actor-c', ROSTER[w.key][1]);",
  "a.style.setProperty('--actor-c', (ROSTER[w.key] || ROSTER[w.color] || ['', '#e8e0d0'])[1]);"),
]
for old, new in E:
    if s.count(old) != 1: sys.exit(f'anchor found {s.count(old)}x: {old[:70]!r}')
    s = s.replace(old, new)
shutil.copyfile(p, p + '.pre-duo.bak')
open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print('app.js patched', 'CRLF' if crlf else 'LF')
w = os.path.join('public', 'sw.js'); r = open(w, 'rb').read().decode('utf-8')
if "vnp-shell-v49'" in r: open(w, 'wb').write(r.replace("vnp-shell-v49'", "vnp-shell-v50'").encode('utf-8')); print('sw v50')
