"""2026-10-26: the server's voice pick (voices.mjs) did not know the roster, so "Mina" (roster key ashido, on VN-FX's female
list) fell through to the male default clone while the phone's own pick said Narrator. cast.json now carries VN-FX's ROSTER
(pixel-stage.js) and voices.mjs resolves a speaker to a roster key first, exactly like VN-FX (VOICE_FEMALE.has(key)).
FX cards ("Broadcast") are read by the Narrator.   python tools/patch-voices.py && node tools/extract-cast.mjs"""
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
    ("const voices = literal('REAL_VOICES'), directions = literal('VOICE_DIRECTION');",
     "const voices = literal('REAL_VOICES'), directions = literal('VOICE_DIRECTION');\n"
     "// the stage roster (key -> [label, colour, names]) decides who is who, and the female list is keyed by it\n"
     "const stage = fs.readFileSync(SRC.replace(/index\\.js$/, 'pixel-stage.js'), 'utf8'); const rAt = stage.indexOf('const ROSTER = ');\n"
     "const roster = (() => { let i = stage.indexOf('{', rAt), depth = 0, j = i, quote = null; for (; j < stage.length; j++) { const c = stage[j]; if (quote) { if (c === '\\\\') j++; else if (c === quote) quote = null; continue; } if (c === '\"' || c === \"'\" || c === '`') { quote = c; continue; } if (c === '/' && stage[j + 1] === '/') { j = stage.indexOf('\\n', j); continue; } if (c === '{' || c === '[') depth++; else if (c === '}' || c === ']') { depth--; if (depth === 0) break; } } return new Function(`return (${stage.slice(i, j + 1)})`)(); })();"),
    ("    female: [...literal('VOICE_FEMALE')],",
     "    female: [...literal('VOICE_FEMALE')],\n    roster,"),
    ("console.log(`cast.json: ${Object.keys(voices).length} voices,",
     "console.log(`cast.json: ${Object.keys(roster).length} roster keys, ${Object.keys(voices).length} voices,"),
])

patch(os.path.join(ROOT, 'voices.mjs'), [
    ("""// the same voice choice as the phone made before: the cast's clone + direction, the Narrator's voice for an unknown woman, the male default otherwise
export function voiceFor(name) {
    const c = castData(); const raw = String(name || '').trim(); const l = raw.toLowerCase();
    const canon = c.aliases?.[l] || Object.keys(c.voices).find((k) => k.toLowerCase() === l) || Object.keys(c.directions).find((k) => k.toLowerCase() === l) || Object.keys(c.voices).find((k) => l.split(/\\s+/).includes(k.toLowerCase())) || raw;
    const find = (o) => o[canon] || o[raw] || o[Object.keys(o).find((k) => k.toLowerCase() === canon.toLowerCase()) || ''];
    let ref = find(c.voices); if (!ref) ref = (c.female || []).some((f) => l === f || l.split(/\\s+/).includes(f) || canon.toLowerCase() === f) ? c.voices.Narrator : c.male;
    return { ref: String(ref).replace(/^ref:/, ''), instruction: find(c.directions) || c.any, canon };
}""",
     """// VN-FX's own voice choice: the speaker resolves to a roster key (pixel-stage ROSTER, via cast.json), the cast's clone +
// direction when there is one, the Narrator's voice for a woman on the roster's female list, the male default otherwise.
// FX cards ("Broadcast") are read by the Narrator.
let keyByName = null;
export function keyOfName(name) {
    const c = castData(); if (!keyByName) { keyByName = new Map(); for (const [k, [label, , names]] of Object.entries(c.roster || {})) { keyByName.set(label.toLowerCase(), k); for (const n of names || []) keyByName.set(n.toLowerCase(), k); } }
    const l = String(name || '').trim().toLowerCase(); if (!l) return null;
    if (keyByName.has(l)) return keyByName.get(l);
    const a = c.aliases?.[l]; if (a && keyByName.has(String(a).toLowerCase())) return keyByName.get(String(a).toLowerCase());
    return [...keyByName.keys()].find((n) => n.length > 3 && l.split(/\\s+/).includes(n)) ? keyByName.get([...keyByName.keys()].find((n) => n.length > 3 && l.split(/\\s+/).includes(n))) : null;
}
export function voiceFor(name) {
    const c = castData(); const raw = /^broadcast$/i.test(String(name || '').trim()) ? 'Narrator' : String(name || '').trim(); const l = raw.toLowerCase(); const key = keyOfName(raw);
    const canon = c.aliases?.[l] || (key && c.roster[key][0]) || Object.keys(c.voices).find((k) => k.toLowerCase() === l) || Object.keys(c.directions).find((k) => k.toLowerCase() === l) || Object.keys(c.voices).find((k) => l.split(/\\s+/).includes(k.toLowerCase())) || raw;
    const find = (o) => o[canon] || o[raw] || o[Object.keys(o).find((k) => k.toLowerCase() === canon.toLowerCase()) || ''];
    let ref = find(c.voices);
    if (!ref) ref = (key ? (c.female || []).includes(key) : (c.female || []).some((f) => l === f || l.split(/\\s+/).includes(f) || canon.toLowerCase() === f)) ? c.voices.Narrator : c.male;
    return { ref: String(ref).replace(/^ref:/, ''), instruction: find(c.directions) || c.any, canon, key };
}"""),
])
print('patched tools/extract-cast.mjs, voices.mjs')
