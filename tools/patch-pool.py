"""2026-10-27: a rotating pool of generic voices for speakers without a cast voice. Before, every unassigned man was the
male default clip and every unassigned woman the Narrator's, so a scene with two walk-ons had them sound the same (and
like the Narrator). Now cast-pool.json lists generic male and female clips; the first time an unassigned speaker talks
they get the least-used clip of their pool, and pool-assigned.json remembers it so they keep that voice if they return.
   python tools/patch-pool.py"""
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

pool = {
    "_": "Generic voices for speakers without a cast voice (cast.json): the first time such a speaker talks the player gives them the least-used clip of their pool and remembers it in pool-assigned.json, so a walk-on who returns keeps the same voice. Clips live in the Breeze reference folder; a name's gender comes from the VN-FX female roster, then from words like she/woman/girl/lady in the name, else male. Edit pool-assigned.json to pin or change someone.",
    "male": ["cast_obito.wav", "generic_m1.wav", "generic_m2.wav", "generic_m3.wav", "mha_shoto.wav", "cast_reki.wav"],
    "female": ["cast_hinata.wav", "cast_tsunade.wav", "cast_nobara.wav", "cast_korra.wav", "cast_irina.wav", "cast_ryuko.wav", "cast_vi.wav", "cast_revy.wav", "cast_leone.wav", "cast_rangiku.wav", "cast_mereoleona.wav", "cast_yang.wav", "Gianna.wav"],
}
open(os.path.join(ROOT, 'cast-pool.json'), 'w', encoding='utf-8', newline='').write(json.dumps(pool, indent=2, ensure_ascii=False) + '\n')

patch(os.path.join(ROOT, 'voices.mjs'), [
    ("""export function voiceFor(name) {""",
     """// The generic pool: cast-pool.json lists male and female clips; pool-assigned.json remembers which unassigned speaker got
// which, so a walk-on keeps their voice when they come back. The least-used clip of the pool goes to each newcomer.
const POOL_FILE = path.join(HERE, 'cast-pool.json'), ASSIGNED_FILE = path.join(HERE, 'pool-assigned.json');
const FEMALE_WORDS = /\\b(?:she|her|woman|girl|lady|mother|mom|mum|nurse|queen|princess|miss|mrs|ms|madam|madame|aunt|grandma|granny|sister|daughter|wife|waitress|actress)\\b/i;
let poolData = null, assigned = null;
function poolClips(gender) { if (!poolData) { try { poolData = JSON.parse(fs.readFileSync(POOL_FILE, 'utf8')); } catch { poolData = {}; } } return (poolData[gender] || []).filter((f) => fs.existsSync(path.join(process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio', f))); }
function assignedMap() { if (!assigned) { try { assigned = JSON.parse(fs.readFileSync(ASSIGNED_FILE, 'utf8')); } catch { assigned = {}; } } return assigned; }
/** The pool clip for an unassigned speaker (assigning one on first sight), or '' when the pool is empty. */
export function poolVoice(name, gender) {
    const m = assignedMap(); const k = String(name).trim().toLowerCase(); if (m[k]?.ref) return m[k].ref;
    const clips = poolClips(gender); if (!clips.length) return '';
    const uses = new Map(clips.map((f) => [f, 0])); for (const v of Object.values(m)) if (uses.has(v.ref)) uses.set(v.ref, uses.get(v.ref) + 1);
    const pick = clips.reduce((best, f) => (uses.get(f) < uses.get(best) ? f : best), clips[0]);   // least used, pool order breaks ties
    m[k] = { ref: pick, gender, name: String(name).trim(), at: new Date().toISOString() };
    try { fs.writeFileSync(ASSIGNED_FILE, JSON.stringify(m, null, 2)); } catch { /* ignore */ }
    console.log(`[voices] pool: ${name} -> ${pick} (${gender})`);
    return pick;
}
export function voiceFor(name) {"""),
    ("""    let ref = find(c.voices);
    if (!ref) ref = (key ? (c.female || []).includes(key) : (c.female || []).some((f) => l === f || l.split(/\\s+/).includes(f) || canon.toLowerCase() === f)) ? c.voices.Narrator : c.male;
    return { ref: String(ref).replace(/^ref:/, ''), instruction: find(c.directions) || c.any, canon, key };""",
     """    let ref = find(c.voices);
    if (!ref) {   // no cast voice: a generic voice from the pool (remembered per speaker), the old defaults when the pool is empty
        const female = (key && (c.female || []).includes(key)) || (c.female || []).some((f) => l === f || l.split(/\\s+/).includes(f) || canon.toLowerCase() === f) || FEMALE_WORDS.test(raw);
        ref = poolVoice(canon, female ? 'female' : 'male') || (female ? c.voices.Narrator : c.male);
    }
    return { ref: String(ref).replace(/^ref:/, ''), instruction: find(c.directions) || c.any, canon, key };"""),
])

gi = os.path.join(ROOT, '.gitignore'); s = open(gi, encoding='utf-8').read() if os.path.exists(gi) else ''
if 'pool-assigned.json' not in s: open(gi, 'a', encoding='utf-8').write(('' if s.endswith('\n') or not s else '\n') + 'pool-assigned.json\n')
print('patched voices.mjs, wrote cast-pool.json, ignored pool-assigned.json')
