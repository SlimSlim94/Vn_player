"""Reaction chains on the stage (2026-11-08, follows the writer test tools/test-react-chain.mjs). When a <react> block is a chain
(a reaction's tone note aims it at another reactor: "[tone: snapping at Mina]"), the panels play IN ORDER: each panel lights
as its voice starts and the next waits for it to finish, so a reaction to a reaction lands after the one it answers. A plain
burst (everyone reacting to the line) keeps the overlapping 650 ms stagger. Up to 5 panels (3 + 2 rows on a phone).
Keeps line endings; backups *.pre-reactchain.bak.   python -I tools/patch-react-chain.py   (from vn-player)"""
import os, shutil, sys

def patch(p, edits, marker):
    raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
    if marker in s: print(p, 'already patched'); return
    for old, new in edits:
        if old is None: s = s.rstrip('\n') + '\n' + new; continue
        if s.count(old) != 1: sys.exit(f'{p}: anchor found {s.count(old)}x: {old[:80]!r}')
        s = s.replace(old, new)
    if not os.path.exists(p + '.pre-reactchain.bak'): shutil.copyfile(p, p + '.pre-reactchain.bak')
    open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')

patch(os.path.join('public', 'app.js'), [
    ("    box.dataset.n = String(items.length);",
     "    box.dataset.n = String(items.length);\n"
     "    // a chain (2026-11-08): a reaction aimed at another reactor (\"[tone: snapping at Mina]\") plays in order, one panel per voice\n"
     "    const names = items.map((it) => String(canon(it.who) || it.who).toLowerCase());\n"
     "    const aimed = (it) => { const m = String(it.text).match(/\\[tone:([^\\]]*)\\]/i); if (!m) return false; const t = m[1].toLowerCase(); return names.some((n) => n && new RegExp(`\\\\b(?:at|to|back at|answering|over)\\\\s+${n.split(' ')[0].replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}\\\\b`).test(t)); };\n"
     "    const chain = items.some(aimed); box.classList.toggle('chain', chain);"),
    ("    if (!S.voice || !S.cast) { await new Promise((r) => setTimeout(r, 1200 + items.reduce((n, it) => n + plain(it.text).length * 40, 0))); return; }",
     "    const light = (i) => box.querySelectorAll('.rx')[i]?.classList.add('lit');\n"
     "    if (!S.voice || !S.cast) {\n"
     "        if (chain) { for (let i = 0; i < items.length; i++) { if (my !== S.playKey) return; light(i); await new Promise((r) => setTimeout(r, 700 + plain(items[i].text).length * 45)); } return; }\n"
     "        await new Promise((r) => setTimeout(r, 1200 + items.reduce((n, it) => n + plain(it.text).length * 40, 0))); return;\n"
     "    }"),
    ("    S.reactAudio = [];\n    await Promise.all(urls.map((u, i) => new Promise((res) => {",
     "    S.reactAudio = [];\n"
     "    if (chain) {   // in order: each voice waits for the one it answers\n"
     "        for (let i = 0; i < items.length; i++) {\n"
     "            if (my !== S.playKey) return; light(i); const u = urls[i];\n"
     "            await new Promise((res) => { if (!u) return setTimeout(res, 700 + plain(items[i].text).length * 45); const a = S.mix ? mixAudio() : new Audio(); a.src = u; a.onended = () => setTimeout(res, 120); a.onerror = res; S.reactAudio.push(a); Promise.resolve(a.play()).catch(res); });\n"
     "        }\n"
     "        return;\n"
     "    }\n"
     "    await Promise.all(urls.map((u, i) => new Promise((res) => {"),
], 'const chain = items.some(aimed)')

patch(os.path.join('public', 'bunko.css'), [(None, """
/* ---- reaction chains (2026-11-08): a chain lights its panels one by one, in the order the voices answer each other; up to 5 ---- */
#react[data-n="5"] { --n: 3; }
#react.chain .rx { transition-delay: 0s; }
#react.chain.on .rx:not(.lit) { opacity: 0; transform: translateY(8px); }
#react.chain.on .rx.lit { opacity: 1; transform: none; }
""")], 'reaction chains (2026-11-08)')
