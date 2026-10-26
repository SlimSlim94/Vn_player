"""2026-10-26 follow-up: VN-FX's ROSTER entries are objects ({ names, color, ... }), not the player's [label, colour, names]
triples; cast.json keeps only key -> names and voices.mjs resolves through that.   python tools/patch-voices2.py && node tools/extract-cast.mjs"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'tools', 'extract-cast.mjs'), [
    ("    female: [...literal('VOICE_FEMALE')],\n    roster,",
     "    female: [...literal('VOICE_FEMALE')],\n    roster: Object.fromEntries(Object.entries(roster).map(([k, r]) => [k, Array.isArray(r) ? r[2] : (r.names || [])])),   // key -> the names that mean this character"),
])

patch(os.path.join(ROOT, 'voices.mjs'), [
    ("    const c = castData(); if (!keyByName) { keyByName = new Map(); for (const [k, [label, , names]] of Object.entries(c.roster || {})) { keyByName.set(label.toLowerCase(), k); for (const n of names || []) keyByName.set(n.toLowerCase(), k); } }",
     "    const c = castData(); if (!keyByName) { keyByName = new Map(); for (const [k, r] of Object.entries(c.roster || {})) { keyByName.set(k, k); for (const n of (Array.isArray(r) ? r : r?.names || [])) keyByName.set(String(n).toLowerCase(), k); } }"),
    ("    const canon = c.aliases?.[l] || (key && c.roster[key][0]) || Object.keys(c.voices).find((k) => k.toLowerCase() === l) || Object.keys(c.directions).find((k) => k.toLowerCase() === l) || Object.keys(c.voices).find((k) => l.split(/\\s+/).includes(k.toLowerCase())) || raw;",
     "    const names = key ? [key, ...(c.roster[key] || [])].map((n) => String(n).toLowerCase()) : [l];   // every name that means this character, so \"Mina\" finds the Ashido voice or direction and vice versa\n"
     "    const canon = c.aliases?.[l] || Object.keys(c.voices).find((k) => names.includes(k.toLowerCase())) || Object.keys(c.directions).find((k) => names.includes(k.toLowerCase())) || Object.keys(c.voices).find((k) => l.split(/\\s+/).includes(k.toLowerCase())) || raw;"),
])
print('patched tools/extract-cast.mjs, voices.mjs')
