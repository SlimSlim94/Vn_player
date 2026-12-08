// Voices on the PC (2026-10-26): the server renders every line of a reply through Breeze the moment it lands, so the phone
// can be closed while the voices cook, and serves them from a disk cache afterwards. The page split and the voice rules
// are the player's own (public/parse.mjs, cast.json), so the keys match what the phone asks for.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse, plain, words, extractCues, voicePages, voiceText, DELIVERY_CUES } from './public/parse.mjs';
import { readState, writeState } from './state-file.mjs';
import { RUN } from './runs.mjs';
const PLAYER = RUN.player ?? 'Sean';   // '' = Run 4 director mode: the user's quoted words are not voiced as anyone's lines
import * as fish from './fish.mjs';
import * as sing from './sing.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));   // decodes %20 and the like (the old pathname regex did not)
const DIR = path.join(HERE, 'voices');
const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
// Prerender lanes (audit #32): Breeze pools the requests that are waiting when a batch starts into one call, and a batch costs
// about what its longest sentence costs, so more lines in flight mean bigger batches. Breeze's run log (1,313 batches to
// 2026-11-10): 1 sentence 9.3 s for 7.1 s of audio, 3 sentences 12.1 s for 18.1 s, 6 sentences 14.7 s for 37.6 s; 69 % of
// batches held one or two sentences, and reserved VRAM stayed 10.3-11.4 GB at every size. Six lanes should roughly double
// the audio per second, but it was not measured live (the user was playing), so this stays 3 until a timed A/B; the phone's
// own prefetch adds up to 3 more requests while it is open.
const LANES = 3;
// the provider: tts-provider.txt (fish|breeze; wins, so a running launcher can be switched by a restart), else VNP_TTS, else
// Breeze (the user's pick on 2026-10-27 after an A/B against Fish; back to Fish on 2026-10-31 once its directions were fixed)
const PROVIDER_FILE = (() => { try { return fs.readFileSync(path.join(HERE, 'tts-provider.txt'), 'utf8').trim(); } catch { return ''; } })();
export const PROVIDER = String(PROVIDER_FILE || process.env.VNP_TTS || 'breeze').toLowerCase() === 'fish' && fish.available() ? 'fish' : 'breeze';
// No volume rule on Breeze: a sentence about shouting/screaming in the instruction made undirected speakers (Sakuma, Lumen)
// shout every calm line on 2026-10-27; Breeze never had Drama 3's over-shouting, so its instruction is the direction + tone,
// plus one positive sentence of liveliness on spoken lines (2026-11-01, user: the expressions sound "a little muted" since
// Argon took over the writing; tools/ab-breeze-vivid.mjs: pitch movement +12% on charged lines and +29% on calm ones, same
// loudness, no general shouting). Narration keeps the plain direction.
const LIVELY = 'Expressive and animated, with natural rises and falls.';
// Heated lines (2026-11-01, user: "Everyone is too neutral and soft spoken even on intense scenes or arguments"; picked C on
// /samples/breeze/heat/ from tools/ab-breeze-heat*.mjs): Argon's tone notes are as heated as Opus's, but the standing direction
// came first and 34 of 52 lean calm (Bakugo and Mirko only got loud on "!" lines, ~3% of lines for any writer). On a line whose
// tone (or a "!" without a soft tone) is heated, the line's own voice words lead, a heat sentence follows, and the direction keeps
// only who the character is (its calm gates dropped). Calm lines and narration are unchanged.
// 2026-11-02, user: "tone down breeze just a bit without neutering it": the heat sentence fired on ~60% of a battle's lines, most of them
// "urgent", "commanding", "sharp", "rapid" or a bare "!". Those now get 'pressed': more energy and edge, no raised voice, and the
// character's usual manner kept (no calm gates dropped). Real anger, shouting and raw emotion keep C.
// 2026-11-10 (audit #20): the tier words are whole words now, read only from the part of the tone note about the voice
// (voicePhrases below). Argon folds stage business into its notes and the old open-ended prefixes heard it: "proud, adjusting
// his yellow lanyard" shouted ("yell"), "muttering against his wet collar" went sad, "hushed, lethal" warm. And "low, fierce"
// (17 Run 3 lines, mostly Momo) took the heated tier, which drops the calm gates and asks for force, on a line written quiet:
// a quiet word next to a heated one now leaves the tier off and the tone note leads as written. Hiss counts as quiet.
const SHOUT = /\b(?:shout(?:s|ed|ing)?|yell(?:s|ed|ing)?|scream(?:s|ed|ing)?|roar(?:s|ed|ing)?|bark(?:s|ed|ing)?|bellow(?:s|ed|ing)?|howl(?:s|ed|ing)?|explod(?:e|es|ed|ing)|explosive|bursting|at the top of)\b/i;
const HEATED = /\b(?:heated(?:ly)?|furious(?:ly)?|enrag(?:ed|ing)|rage|raging|angry|angrily|anger|snarl(?:s|ed|ing)?|growl(?:s|ed|ing)?|fierce(?:ly)?|feroci(?:ous|ously|ty)|savage(?:ly)?|fiery|outraged|livid|seething|vicious(?:ly)?|frantic(?:ally)?|panic(?:ked|king|ky)?)\b/i;
const PRESSED = /\b(?:urgent(?:ly)?|commanding|sharp(?:ly)?|harsh(?:ly)?|exasperat(?:ed|edly|ion)|rapid(?:ly)?|rapid-fire|intense(?:ly)?|fired|hot|tense(?:ly)?|forceful(?:ly)?)\b/i;
const RAW = /\b(?:desperate(?:ly)?|desperation|sobs?|sobb(?:ing|ed)|cracking|breaking|broken|choked|pleading|begging|raw|anguish(?:ed)?|tearful(?:ly)?|trembl(?:ing|ed|es|e))\b/i;
const QUIET = /\b(?:low|lower(?:ed|ing)?|quiet(?:ly|er)?|hushed|whisper\w*|stage-whisper\w*|murmur\w*|hiss(?:es|ed|ing)?|soft|softly|under (?:his|her|their) breath|barely audible)\b/i;   // quiet intensity: no heated tier
const CALMISH = /\b(?:quiet\w*|soft\w*|whisper\w*|low|lower\w*|calm\w*|gentl\w*|hushed|murmur\w*|hiss\w*)\b/i;   // a "!" on such a line is not pressed ("muffled" is how it is heard, not how loud)
// 2026-11-06, user: "the voice tones are too expressive now" (the awakening climax: 8 of 15 lines heated, the writer's own notes
// already "terrified shout" / "furious roar", plus the liveliness sentence on every spoken line). One notch down: each heat
// sentence asks for the level without the strain words, a raw line keeps the character's usual manner (like pressed), and the
// liveliness sentence only plays on a spoken line with no tone note at all (a tone note carries its own energy).
const HEAT = {
    shout: 'Raised: a loud voice that carries across a room, without screaming or theatrical strain.',
    heated: 'Heated: force and urgency in the voice, sharper than calm speech, not shouted.',
    raw: 'Emotional: real feeling in the voice, mostly held together; a tremor, not a performance.',
    pressed: 'Pressed and urgent: more energy and speed than calm speech, not shouting.',
};
const CALM_GATE = /\b(calm|quiet|quietly|soft|softly|low|unhurried|measured|steady|stays steady|even|understated|controlled|reserved|smooth|gentle|murmur|whisper|normal volume|not loud|rarely rises|rarely raises|never raises|never theatrical|only on lines|exclamation mark|low when angry|flat and clipped)\b/i;
export function heatOf(tone, text) {
    const v = voicePhrases(tone).join(', ');
    if (SHOUT.test(v)) return 'shout';
    if (HEATED.test(v) && !QUIET.test(v)) return 'heated';
    if (RAW.test(v)) return 'raw';
    if (PRESSED.test(v)) return 'pressed';
    if (/!/.test(spoken(text)) && !CALMISH.test(v) && !HEATED.test(v)) return 'pressed';
    return null;
}
const spoken = (text) => { const t = plain(text); const q = t.match(QUOTE); return q ? q.join(' ') : t; };   // a "!" in the speech, not in narration riding on the page
// the voice words of a tone note, without the stage directions Argon folds in ("barking, stepping up to the corner of the desk"):
// a phrase keeps its first word when that is a voice word ("sharp over comms" -> "sharp", "snarling over comms" -> "snarling");
// one that opens on an action is dropped ("adjusting his yellow lanyard"); one about the voice stays whole ("a rare warmth in
// his voice", which used to come out as "a"). Grinning, laughing and the like count as voice words (they block the soft tiers).
const VOCAL_ING = /^(?:stage-)?(snarl|cough|laugh|growl|hiss|shout|yell|scream|sob|whisper|bark|pant|gasp|chok|crack|break|plead|beg|mutter|murmur|grunt|roar|bellow|sigh|wheez|stammer|stutter|rasp|spit|grin|smil|smirk|purr|teas|chuckl|giggl|cackl|squeal|shriek|cheer|sing|hum|croon|whimper|sniffl|wail|drawl|mumbl|groan|moan|howl|trembl)/i;
const VOICE_NOUN = /\b(?:voice|tone|words?|breath|throat|whisper|undertone|register|pitch|volume|edge|rasp|smile|grin|laugh|joke|lump|pride|audible|top of|in it)\b/i;   // "no joke in it", "a stage whisper"
const STAGE_LINK = /\b(?:the|his|her|their|a|an|to|at|across|toward|towards|into|onto|over|from|with|on|through|against|off|in|under|behind|between|around|by|up|down)\b/i;
/** The phrases of a tone note about the voice ("proud, adjusting his yellow lanyard" -> ["proud"]); what every tier reads. */
export function voicePhrases(tone) {
    return String(tone || '').split(/[,;]/).map((x) => x.trim()).filter(Boolean).map((x) => {
        const w = x.split(/\s+/); if (w.length < 3 || !STAGE_LINK.test(x) || VOICE_NOUN.test(x)) return x;
        return /ing$/i.test(w[0]) && !VOCAL_ING.test(w[0]) ? '' : w[0];
    }).filter(Boolean);
}
const voiceWords = (tone) => voicePhrases(tone).slice(0, 4).join(', ');
const heatDirection = (d) => { const keep = String(d).split(/(?<=[.;])\s+|,\s+/).map((x) => x.replace(/[.;]$/, '').trim()).filter((x) => x && !CALM_GATE.test(x)); return keep.length ? keep.join(', ') + '.' : ''; };
/** The Breeze instruction for one page: heated speech gets the heat form, everything else the direction (+ tone) as before. */
export function breezeInstruction(v, page) {
    const tone = toneOf(page.text); const say = page.kind === 'say';
    const heat = say ? heatOf(tone, page.text) : null;
    const mood = say ? moodOf(tone, heat, moodTag(page.text)) : null;
    if (mood) return moodInstruction(v, mood, tone);   // a sad or tender line: its own tier (below)
    if (heat === 'pressed' || heat === 'raw') return `This line: ${voiceWords(tone) || heat}. ${HEAT[heat]} ${v.instruction}`.replace(/\s+/g, ' ').trim();   // the usual manner stays
    if (heat) return `This line: ${voiceWords(tone) || heat}. ${HEAT[heat]} ${heatDirection(v.instruction)}`.replace(/\s+/g, ' ').trim();
    return ((tone ? `${v.instruction} This line, whatever the usual manner: ${tone}.` : v.instruction) + (say && !tone ? ` ${LIVELY}` : '')).trim();
}
const MAX_FILES = 700;
fs.mkdirSync(DIR, { recursive: true });
// A take written to a temp name and renamed over the old one (2026-11-10, audit #35), so a crash or a reader mid-write never
// sees half of it. Windows refuses the rename while someone holds the old file open (the phone streaming a take): then it is
// written in place, as before. The JSON state files go through state-file.mjs (readState/writeState, audit #11) instead.
let tmpN = 0;
/** A JSON state file saved whole; a failed save is said loudly (the in-memory copy stays and the next save tries again). */
function saveState(file, obj, space = 2) { try { writeState(file, obj, space); } catch (e) { console.error(`\n[voices] !!! ${path.basename(file)} not saved (${e.code || e.message})\n`); } }
function writeAtomic(f, data) {
    const tmp = `${f}.${process.pid}.${++tmpN}.tmp`;
    try { fs.writeFileSync(tmp, data); fs.renameSync(tmp, f); }
    catch (e) { try { fs.unlinkSync(tmp); } catch { /* ignore */ } if (['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) fs.writeFileSync(f, data); else throw e; }
}
/** A JSON file held in memory and read again when it changes on disk (looked at every 2 s at most). A file caught mid-write
 *  keeps the last good copy; without a fallback the first read must succeed (cast.json). */
function watched(file, fallback, onChange) {
    let data = null, stamp = null, at = 0;
    return () => {
        const now = Date.now(); if (data !== null && now - at < 2000) return data; at = now;
        let s; try { const st = fs.statSync(file); s = `${st.mtimeMs}:${st.size}`; } catch { s = 'missing'; }
        if (s === stamp && data !== null) return data;
        try { data = JSON.parse(fs.readFileSync(file, 'utf8')); stamp = s; onChange?.(); }
        catch (e) { stamp = s; if (data === null) { if (!fallback) throw e; data = fallback(); } else if (s !== 'missing') console.warn(`[voices] ${path.basename(file)} unreadable, keeping the last good copy: ${e.message}`); }
        return data;
    };
}
// cast.json is read again when it changes (2026-11-10, audit #35: it was read once per process, so a voice change needed a restart)
const castBase = watched(path.join(HERE, 'cast.json'), null, () => { keyByName = null; });
// A run's own voices (2026-11-25): cast.<run id>.json {voices, directions} over cast.json (Run 4: Juri at 13, Lilly at 5). Watched too.
const castRun = RUN.id ? watched(path.join(HERE, `cast.${RUN.id}.json`), () => ({})) : () => ({});
let castMerged = null, castFrom = [null, null];
function castData() {
    const b = castBase(), o = castRun(); if (!o?.voices && !o?.directions) return b;
    if (castFrom[0] !== b || castFrom[1] !== o) { castMerged = { ...b, voices: { ...b.voices, ...(o.voices || {}) }, directions: { ...b.directions, ...(o.directions || {}) }, fx: { ...(b.fx || {}), ...(o.fx || {}) } }; castFrom = [b, o]; keyByName = null; }
    return castMerged;
}
const inflight = new Map();   // key -> Promise<file>

// VN-FX's own voice choice: the speaker resolves to a roster key (pixel-stage ROSTER, via cast.json), the cast's clone +
// direction when there is one, the Narrator's voice for a woman on the roster's female list, the male default otherwise.
// FX cards ("Broadcast") are read by the Narrator.
let keyByName = null;
// 2026-10-29: Mr./Mrs./Lady <surname> is a relative, so only an exact name or alias may make it a roster character
export const FAMILY_TITLE = /^(?:mr|mrs|ms|miss|madam|madame|lady|lord|sir|father|mother|grandma|grandpa|grandmother|grandfather|uncle|aunt|old man|old lady)\.?\s/i;
// 2026-11-10 (audit #21): a name is a roster character only as a whole name or alias, a rank or job title in front of one
// ("Pro Hero Mirko", "Captain Hatake"), or a name whose every word names the same character ("Mina Ashido"). Any single
// roster word inside it used to be enough, so "Officer Tanaka" became the generic police key (and so was never typed or
// gendered from the story), and voiceFor's word match voiced "Mrs. Midoriya" with Deku's clip.
const RANK_TITLE = /^(?:dr|doctor|nurse|officer|detective|det|sergeant|sgt|lieutenant|lt|captain|capt|general|gen|principal|professor|prof|agent|chief|commander|inspector|sensei|coach|pro hero|hero)\.?\s+/i;
export function keyOfName(name) {
    const c = castData(); if (!keyByName) { keyByName = new Map(); for (const [k, r] of Object.entries(c.roster || {})) { keyByName.set(k, k); for (const n of (Array.isArray(r) ? r : r?.names || [])) keyByName.set(String(n).toLowerCase(), k); } }
    const l = String(name || '').trim().toLowerCase().replace(/\s+/g, ' '); if (!l) return null;
    const whole = (s) => { if (keyByName.has(s)) return keyByName.get(s); const a = c.aliases?.[s]; return a && keyByName.has(String(a).toLowerCase()) ? keyByName.get(String(a).toLowerCase()) : null; };
    const k = whole(l); if (k) return k;
    if (FAMILY_TITLE.test(l)) return null;   // "Mrs. Yaoyorozu" is Momo's mother, not Momo: a titled surname never falls through to its namesake
    const t = l.replace(RANK_TITLE, ''); if (t !== l && whole(t)) return whole(t);
    const ks = l.split(' ').map(whole); return ks.length > 1 && ks.every((x) => x && x === ks[0]) ? ks[0] : null;
}
/** The roster key when it is a cast member (a voice or direction in cast.json), not one of VN-FX's generic sprite keys (police, hero, nurse...). */
function castKey(name) {
    const k = keyOfName(name); if (!k) return null; const c = castData();
    const canon = new Set([...Object.keys(c.voices || {}), ...Object.keys(c.directions || {})].map((n) => n.toLowerCase()));
    return [k, ...(c.roster?.[k] || [])].map((n) => String(n).toLowerCase()).some((n) => canon.has(n) || canon.has(String(c.aliases?.[n] || '').toLowerCase())) ? k : null;
}
// The generic pool: cast-pool.json lists male and female clips; pool-assigned.json remembers which unassigned speaker got
// which, so a walk-on keeps their voice when they come back. The least-used clip of the pool goes to each newcomer.
const POOL_FILE = path.join(HERE, 'cast-pool.json'), ASSIGNED_FILE = path.join(HERE, 'pool-assigned.json');
const FEMALE_WORDS = /\b(?:she|her|woman|girl|lady|mother|mom|mum|nurse|queen|princess|miss|mrs|ms|madam|madame|aunt|grandma|granny|sister|daughter|wife|waitress|actress)\b/i;
let assigned = null;
const pool = watched(POOL_FILE, () => ({}));
function poolClips(gender) { return (pool()[gender] || []).filter((f) => fs.existsSync(path.join(process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio', f))); }
function assignedMap() { if (!assigned) assigned = readState(ASSIGNED_FILE, () => ({})).data; return assigned; }   // a locked file throws (never read as empty, then saved over)
/** The pool clip for an unassigned speaker (assigning one on first sight), or '' when the pool is empty. Since 2026-11-09 the
 *  clips of the speaker's type (npc-types.json voices, then its fallback type, then the default type, then the whole gender
 *  pool); a speaker given a clip by default is re-picked once when a later reply types them. */
export function poolVoice(name, gender) {
    const m = assignedMap(); const k = String(name).trim().toLowerCase(); const { type, typed, sure } = typeOf(name);
    const exists = (f) => fs.existsSync(path.join(process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio', f));
    const clipsOf = (t) => (npcTypes().types[t]?.voices?.[gender] || []).filter(exists);
    let clips = clipsOf(type);
    // kept, unless the story has since typed them differently and the first pick was not settled (an untyped entry from before the types is left alone)
    // a pick of the other gender is redone whatever its type: the story's running she/he count has turned (2026-11-12: Ume kept a man's voice)
    if (m[k]?.ref && (!m[k].gender || m[k].gender === gender)) { if (!(typed && m[k].type !== undefined && m[k].type !== type && !m[k].sure && clips.length && !clips.includes(m[k].ref))) return m[k].ref; }
    if (!clips.length && npcTypes().types[type]?.fallback) clips = clipsOf(npcTypes().types[type].fallback);
    if (!clips.length) clips = clipsOf(npcTypes().default);
    if (!clips.length) clips = poolClips(gender); if (!clips.length) return '';
    const uses = new Map(clips.map((f) => [f, 0])); for (const v of Object.values(m)) if (uses.has(v.ref)) uses.set(v.ref, uses.get(v.ref) + 1);
    const pick = clips.reduce((best, f) => (uses.get(f) < uses.get(best) ? f : best), clips[0]);   // least used, list order breaks ties
    m[k] = { ref: pick, gender, type, sure: sure || !!m[k], name: String(name).trim(), at: new Date().toISOString() };   // a second pick is final
    saveState(ASSIGNED_FILE, m);
    console.log(`[voices] pool: ${name} -> ${pick} (${gender} ${type}${typed ? '' : ', default'})`);
    return pick;
}
export function voiceFor(name) {
    const c = castData(); const raw = /^broadcast$/i.test(String(name || '').trim()) ? 'Narrator' : String(name || '').trim(); const l = raw.toLowerCase(); const key = keyOfName(raw);
    const names = key ? [key, ...(c.roster[key] || [])].map((n) => String(n).toLowerCase()) : [l];   // every name that means this character, so "Mina" finds the Ashido voice or direction and vice versa
    const bare = FAMILY_TITLE.test(l) ? l : l.replace(RANK_TITLE, '');   // "Captain Tsukauchi" is Tsukauchi; "Mrs. Midoriya" is not Midoriya (audit #21: a single word used to be enough)
    const canon = c.aliases?.[l] || Object.keys(c.voices).find((k) => names.includes(k.toLowerCase())) || Object.keys(c.directions).find((k) => names.includes(k.toLowerCase())) || (bare !== l && (c.aliases?.[bare] || Object.keys(c.voices).find((k) => k.toLowerCase() === bare))) || raw;
    const find = (o) => o[canon] || o[raw] || o[Object.keys(o).find((k) => k.toLowerCase() === canon.toLowerCase()) || ''];
    let ref = find(c.voices), note = '';
    if (!ref) {   // no cast voice: a generic voice from the pool (remembered per speaker), the old defaults when the pool is empty
        const female = genderOf(raw, { key, canon }) === 'female';
        ref = poolVoice(canon, female ? 'female' : 'male') || (female ? c.voices.Narrator : c.male);
        note = pool().notes?.[String(ref).replace(/^ref:/, '')] || '';   // a pool clip's own note (cast-pool.json "notes"): the deep generic men keep their depth and accent
    }
    return { ref: String(ref).replace(/^ref:/, ''), instruction: `${find(c.directions) || c.any}${note ? ' ' + note : ''}`, canon, key };
}
/** 'female' | 'male' for a story name: the VN-FX female roster, then words like she/woman/nurse in the name, else male.
 *  Shared by the voice pool and the sprite pool (sprite-pool.mjs) so a walk-on gets a matching voice and look. */
export function genderOf(name, { key = keyOfName(String(name || '').trim()), canon = '' } = {}) {
    const c = castData(); const raw = String(name || '').trim(); const l = raw.toLowerCase();
    const female = (key && (c.female || []).includes(key)) || (c.female || []).some((f) => l === f || l.split(/\s+/).includes(f) || String(canon || '').toLowerCase() === f) || FEMALE_WORDS.test(raw);
    if (female) return 'female';
    const h = hintsMap()[l]; if (h?.gender && !(key && castKey(raw))) return h.gender;   // learned from the story's narration (learnSpeakers); a generic roster key ("Police") learns too
    return 'male';
}
// Speaker hints learned from the story text (2026-10-28: "Dr. Hayami ... she insists" was voiced and drawn as a man because
// only the name was checked). For every <say> speaker without a cast entry, the narration around their name is read for
// pronouns (she/her vs he/him/his, in the sentence with the name and the next one) and a role (Dr./doctor, officer...).
// Kept in speaker-hints.json; genderOf and the sprite pool read it.
const HINTS_FILE = path.join(HERE, 'speaker-hints.json'); let hints = null;
export function hintsMap() { if (!hints) hints = readState(HINTS_FILE, () => ({})).data; return hints; }
// Walk-on types (2026-11-09, user: Hebi "is a street thug yet the sprite randomly chosen is an old man"): npc-types.json names
// the words that make a speaker a thug, a cop, an elder... They are read around the name in narration AND dialogue (Hebi was
// only ever "the rat" in Mika's line), the name itself counting most; one type per speaker, which both pools then pick from.
// A speaker with no evidence gets the default type and is re-typed once if a later reply says what they are.
const TYPES_FILE = path.join(HERE, 'npc-types.json'); let typeRes = null;
export const npcTypes = watched(TYPES_FILE, () => ({ default: 'civilian', types: {} }), () => { typeRes = null; });
function typeRegexps() {   // one regexp per type: whole words, plurals allowed, a phrase's spaces and hyphens interchangeable
    if (!typeRes) typeRes = Object.entries(npcTypes().types).filter(([, d]) => d.words?.length).map(([t, d]) => [t, new RegExp('(?<![A-Za-z])(?:' + d.words.map((w) => String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[ -]+/g, '[ -]')).join('|') + ')(?:e?s)?(?![A-Za-z])', 'gi')]);
    return typeRes;
}
function scoreTypes(text, weight, scores) {   // a word right after a comma is someone being addressed ("Tell him, old man"), not described
    const s = String(text);
    for (const [t, re] of typeRegexps()) { let n = 0; for (const x of s.matchAll(re)) if (!/,\s*$/.test(s.slice(0, x.index))) n++; if (n) scores[t] = (scores[t] || 0) + n * weight; }
}
const SURE = 9;   // three words in the name's own sentences: the type is settled and the pools never move them again
/** The type the scores name (npc-types order wins a tie), or null under the type's floor (2: one word in the name's own sentence, or two nearby). */
function bestType(scores) { const T = npcTypes().types; let best = null; for (const t of Object.keys(T)) if ((scores[t] || 0) >= (T[t].floor || 2) && (best === null || scores[t] > scores[best])) best = t; return best; }
/** A speaker's type for the pools: { type, typed, sure } (typed false = the default, nothing in the story said what they are yet). */
export function typeOf(name) { const h = hintsMap()[String(name || '').trim().toLowerCase()]; const t = h?.type || h?.role; const T = npcTypes(); return { type: t && T.types[t] ? t : T.default, typed: !!(h?.typed || (h?.role && T.types[h.role])), sure: !!h?.sure }; }
const PROSE = (t) => String(t || '').replace(/<hud>[\s\S]*?<\/hud>/g, ' ').replace(/<peek>[\s\S]*?<\/peek>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const SPLIT = /(?<!\b(?:Dr|Mr|Mrs|Ms|Prof|St|Sgt|Det|Lt|Capt)\.)(?<=[.!?…])\s+/;   // "Dr. Hayami" is not two sentences
/** `before`: the replies just before this one; a newcomer's introduction is often there (Hebi was "the rat" a reply before he spoke). */
export function learnSpeakers(mes, { before = [] } = {}) {
    const text = String(mes || ''); const prose = PROSE(text);
    // pronouns come from narration only: dialogue is other people talking. A quote stands as a sentence of its own, so the "He"
    // after someone's line is not read as theirs (2026-11-12: "old Ume leans on her broom ... [her line] He steps out of them." was Sean)
    const narr = prose.replace(/["“][^"”]*["”]/g, ' ¶. ').replace(/\s+/g, ' ');
    const sentences = narr.split(SPLIT), all = prose.split(SPLIT);   // types come from everything said and told
    const earlier = before.map((b) => PROSE(b).split(SPLIT));
    const names = new Set([...text.matchAll(/<say who="([^"]+)"/g)].map((x) => x[1].trim()).filter(Boolean));
    const m = hintsMap(); let changed = false;
    const B = String.raw`\b`;
    const PREP = /^(?:at|on|over|under|beside|across|against|into|onto|to|from|behind|around|through|with|off|in|by|near|along|down|up|of)$/i;
    const others = [...names].map((n) => n.replace(/[^A-Za-z0-9 ]/g, '')).filter(Boolean);
    const castVoices = Object.keys(castData().voices || {}).map((v) => v.toLowerCase());
    const stamp = String(text.length) + ':' + text.slice(0, 60);
    for (const name of names) {
        const l = name.toLowerCase(); const esc = name.replace(/[^A-Za-z0-9 ]/g, '');
        if (!esc || castKey(name) || castVoices.includes(l)) continue;   // the cast have their own voices and sets (VN-FX's generic keys, "Police", are walk-ons and learn like one)
        const seen = m[l]?.seen || []; if (seen.includes(stamp)) continue;   // each reply counts once (prerender and the sprite pool both call this)
        const re = new RegExp(String.raw`\b(?:Dr\.?\s+|Doctor\s+|Officer\s+|Detective\s+)?` + esc + B, 'i');
        const stop = new RegExp(B + '(?:' + [...others.filter((o) => o !== esc), 'Sean', 'Boom', 'him'].join('|') + ')' + B, 'i');
        let f = 0, mm = 0; const prior = m[l] || {};
        const scores = { ...(prior.scores || {}) }; if (!prior.scores) scoreTypes(name, 5, scores);   // "Officer Tanaka", "Old Man Gonda": the name says it (once)
        const nameRe = new RegExp(B + esc + B, 'i');
        const scan = (sents) => sents.forEach((s, i) => { if (!nameRe.test(s)) return; scoreTypes(s, 3, scores); scoreTypes(sents[i - 1] || '', 1, scores); scoreTypes(sents[i + 1] || '', 1, scores); });
        if (!m[l]) for (const sents of earlier) scan(sents);   // a newcomer: their introduction in the replies before
        scan(all);
        // a type's "before" words right ahead of the name ("old Ume", npc-types.json) describe them and no one else: settled (2026-11-12)
        for (const [t, d] of Object.entries(npcTypes().types)) if (d.before?.length) { const n = (prose.match(new RegExp(B + '(?:' + d.before.join('|') + ')[ -]+' + esc + B, 'gi')) || []).length; if (n) scores[t] = (scores[t] || 0) + n * SURE; }
        const found = bestType(scores); const type = prior.sure ? prior.type : (found || prior.type || npcTypes().default); const typed = !!(prior.sure || found); const sure = !!(prior.sure || (found && scores[found] >= SURE));
        sentences.forEach((s, i) => {
            const at = s.search(re); if (at < 0) return;
            // a sentence whose subject comes before the name is about that someone ("He picks the rice ball off Ume's saucer ... and
            // his eyes burn"): it says nothing of them (2026-11-12)
            if (/\b(?:he|she)\b/i.test(s.slice(0, at))) return;
            // the rest of the sentence after the name, up to the next person ("him", another name): a subject pronoun counts 2,
            // a possessive 1 unless it follows a preposition ("at his back" is the patient's back); the next sentence counts
            // only when it opens on She/He
            let win = s.slice(at); win = win.slice(win.search(new RegExp(esc, 'i')) + esc.length);
            const cut = win.search(stop); if (cut >= 0) win = win.slice(0, cut);
            const words = win.split(/[^A-Za-z']+/).filter(Boolean);
            const anyF = words.some((w) => /^(?:she|her|herself)$/i.test(w)), anyM = words.some((w) => /^(?:he|his|himself)$/i.test(w));
            const mixed = anyF && anyM;   // "Ume has his boots in her fist": with both in the sentence a possessive could be anyone's (2026-11-12)
            words.forEach((w, j) => {
                const lw = w.toLowerCase(); const own = !mixed && !PREP.test(words[j - 1] || '');
                if (lw === 'she') f += 2; else if (lw === 'he') mm += 2;
                else if (own && (lw === 'her' || lw === 'herself')) f += 1; else if (own && (lw === 'his' || lw === 'himself')) mm += 1;
            });
            // ...and not when their own sentence points the other way; past a quote it must agree with that sentence (2026-11-12: "old
            // Ume leans on her broom ... [her line] He steps out of them" is Sean answering; "a paramedic ... on her shoulder [line] She" is hers)
            let j = i + 1; while (/¶\.$/.test(sentences[j] || '')) j++; const quoted = j > i + 1, next = sentences[j] || '';
            if (/^She\b/.test(next) && !anyM && (anyF || !quoted)) f += 2; else if (/^He\b/.test(next) && !anyF && (anyM || !quoted)) mm += 2;
        });
        // a noun that says it ("Ume, an old woman," / "a woman named Ume") counts 3 (2026-11-12)
        const nounRe = (nouns) => new RegExp(B + esc + String.raw`,\s+(?:an?|the)\s+(?:[\w-]+\s+){0,3}?(?:` + nouns + String.raw`)\b(?!['’])|\b(?:` + nouns + String.raw`)(?:,|\s+(?:named|called))\s+` + esc + B, 'gi');
        f += 3 * (prose.match(nounRe('woman|lady|girl|grandmother|grandma|granny|widow|mother|aunt|crone|matron|landlady|waitress|nun')) || []).length;
        mm += 3 * (prose.match(nounRe('man|boy|guy|grandfather|grandpa|widower|father|uncle|landlord|waiter|monk|gentleman')) || []).length;
        // someone naming them by type in dialogue ("the nice doctor wants your shirt off, and she insists") counts 2
        const typeRe = found && typeRegexps().find(([t]) => t === found)?.[1];
        if (typeRe) for (const x of prose.matchAll(new RegExp(typeRe.source + String.raw`[^.!?]{0,80}?\b(she|he)\b`, 'gi'))) { if (/^she$/i.test(x[1])) f += 2; else mm += 2; }
        if (!f && !mm && m[l] && type === prior.type && typed === !!prior.typed && sure === !!prior.sure && JSON.stringify(scores) === JSON.stringify(prior.scores || {})) continue;
        f += prior.she || 0; mm += prior.he || 0;   // running totals over the story, so one odd reply does not flip someone
        const gender = f > mm ? 'female' : mm > f ? 'male' : prior.gender || null;
        m[l] = { name, gender, type, typed, sure, scores, she: f, he: mm, seen: [...seen, stamp].slice(-40), at: new Date().toISOString() }; changed = true;
        console.log(`[voices] hint: ${name} -> ${gender || '?'} / ${type}${typed ? (sure ? '' : ' (so far)') : ' (default)'} (she ${f}, he ${mm}${found ? `, ${found} ${scores[found]}` : ''})`);
    }
    if (changed) saveState(HINTS_FILE, m);
    return m;
}
// The line's delivery for Breeze (2026-10-28): the writer's [tone: ...] note, else its one-word cues read as a note ([hot] is
// "loud, heated"); vocal events ([laugh], [sigh]) stay out of it. Without a cue the character's standing direction plays alone.
const CUE_WORDS = { hot: 'loud, heated, intense', soft: 'quiet, soft and close', loud: 'loud', quiet: 'quiet', whisper: 'whispered', tender: 'tender', angry: 'angry', sad: 'sad', gentle: 'gentle', broken: 'voice breaking', furious: 'furious', excited: 'excited', fired: 'fired up', shush: 'hushed' };
// the cue list itself lives in public/parse.mjs (DELIVERY_CUES, shared with the phone): a cue added there without words here is said aloud
for (const c of DELIVERY_CUES) if (!CUE_WORDS[c]) console.warn(`[voices] delivery cue [${c}] has no words in CUE_WORDS`);
export function toneOf(text) {
    const note = (String(text).match(/\[\s*tone\s*:\s*([^\]]{1,80})\]/i) || [])[1];
    if (note) return note.trim();
    return [...new Set(extractCues(text).map((c) => CUE_WORDS[c]).filter(Boolean))].join(', ');
}
// Soft lines (2026-11-09, user: Mirko and Mika "can still sound excited and happy like they usually do" on sad or sappy
// scenes; wanted a sad voice and an affectionate voice from each character's own base). A heated line had a tier of its own, a
// soft line had none: the instruction opened with the full bright direction ("bright, quick, teasing ... grin in it") and the
// writer's [tone: quiet, no joke in it] trailed it. Now a spoken line whose tone note reads sad or tender gets a mood tier: the
// tone first, a mood sentence, then the standing direction with its bright words scrubbed (Mirko keeps "loose, clipped,
// half-sentences ... everyday speaking voice", which the user liked). A fast talker loses too much in the scrub (Mika became
// "a young female voice" and Breeze played a dirge at half speed), so SOFT carries a soft-scene direction and held-in
// sentences written for her, and her sad takes are stretched to a target pace afterwards: Breeze reads pace words as a
// switch ("her own pace" ran faster than today, "a touch slower" too), so the words set the tone and ffmpeg sets the speed.
// Audition: tools/ab-breeze-mood.mjs + ab-breeze-mood2.mjs -> /samples/mood-voices/ (the user picked "held in" for Mika, the
// direction fix for Mirko). Heat words in the tone (shout, heated, pressed) win; a teasing or grinning tone is never soft;
// narration is untouched. Mood takes have their own cache keys (|sad, |warm) so a redo drops them.
const SAD_TONE = /\b(sad|sadly|sadness|sorrow\w*|grie\w+|mourn\w*|heavy|heavily|hollow|tired|weary|wearily|exhausted|numb|defeated|hoarse|wet|tearful|teary|crying|cries|sobbing|sobs?|choked|choking up|cracking|breaking|broken|resigned|bleak|empty|haunted|thick|dull|drained|no joke in it|dropping the grin|grin gone|smile gone|without the grin|not joking|solemn|grave|ache|aching|hurting|hurt|wounded|miserable|forlorn|melancholy|wistful|mournful|heartbroken|lump in)\b/i;
// "hushed" left WARM_TONE on 2026-11-10 (audit #20): it is volume, not feeling ("hushed, lethal", "hushed, urgent"; 14 of the 36
// warm Run 3 lines were "hushed, <something>"), and a cold or threatening word keeps a line out of the warm tier (COLD_TONE)
const WARM_TONE = /\b(tender\w*|gentle|gently|gentler|gentleness|warm|warmly|warmer|warmth|soft|softly|softer|softening|fond\w*|affection\w*|loving|lovingly|kindly|caring|close|closer|quiet pride|reassur\w*|murmur\w*|sweet|sweetly|grateful|gratitude|relieved|relief|intimate|half a smile|a smile in it|small smile|no grin|without the grin|proud, (?:soft|quiet|gentle)|gentle pride|motherly|maternal|comforting|soothing|earnest|sincere)\b/i;
const BRIGHT_TONE = /\b(teasing|tease|grin|grinning|smug|mocking|bright|brightly|laugh\w*|amused|playful|cocky|cheerful|chipper|singsong|sing-song|delighted|excited|gleeful|giddy|bubbly)\b/i;
const COLD_TONE = /\b(lethal|deadly|cold|coldly|icy|icily|menac\w*|threaten\w*|dangerous\w*|venom\w*|hostil\w*|warning|contempt\w*|sneer\w*)\b/i;
const MOOD = {
    sad: 'Sad: low, slow and heavy, quiet, with pauses and a tired weight in the voice; nothing bright or playful in it.',
    warm: 'Affectionate: warm, soft and close, unhurried and gentle, the teasing edge gone; a tenderness the character rarely lets show.',
};
// the standing direction without its bright words ("not loud" stays) and without its sentences about loudness rules or anti-sappiness
const BRIGHT_WORD = /(?<!\bnot\s)\b(grinning|grin|teasing|playful|fast-talking|fast talking|bright|cocky|brash|loud|quick|excited|bubbly|cheerful|smug|mocking|bouncy|energetic|peppy|chirpy|explosive|fiery|thrilled|sassy|boisterous|rowdy)\b(?!-),?\s*/gi;   // "quick-witted" stays
const RULE_SENTENCE = /(sappy|exclamation mark|real yell|raises it|only on lines)/i;
// per roster key: a soft-scene direction (dir), held-in mood sentences, and the target words per second a sad take is stretched down to
const SOFT = {
    mika: {
        dir: 'Mika, a street racer of twenty-one, a young female voice, quick and natural even now, dry and plain, the grin gone. General American accent.',
        sad: 'Sad, held in: a little lower and quieter than usual, the grin gone, the words still coming at her own pace; no slowing down into drama, no performance.',
        warm: 'Affectionate, understated: softer and closer than usual, the teasing edge gone but her own quick cadence kept; warmth, not a speech.',
        pace: { sad: 3.3 },
    },
};
// The writer's <mood> tag breaks the tie (2026-11-09, user: Mika's "rough, quiet" line under a gloom tag played normal while her
// face showed gloom; the face reads the tag, the voice read only the tone note, and "quiet" or "rough" alone can also be cold).
// parse.mjs rides the tag on the speaker's own page as a [mood: x] cue (voiceText); it counts only when the tone note is neither
// bright nor heated, and the tone note still leads the instruction ("This line: rough, quiet. Sad, held in: ...").
const TAG_MOOD = { gloom: 'sad', tear: 'sad', tears: 'sad', sigh: 'sad', grief: 'sad', hurt: 'sad', warm: 'warm', love: 'warm', cryjoy: 'warm', tender: 'warm', fond: 'warm' };
const moodTag = (text) => ((String(text).match(/\[\s*mood\s*:\s*([a-z]+)/i) || [])[1] || '').toLowerCase() || null;
const SOFT_GRIN = /\b(?:dropping|losing|no|without|minus) (?:the |her |his )?(?:grin|smile)\b|\b(?:grin|smile) (?:gone|fading|dropped|slipping)\b/gi;   // "dropping the grin" is not a grin
/** 'sad' | 'warm' | null for a spoken line: its tone note first, else the writer's mood tag; explicit heat words win, a "!" alone does not. */
export function moodOf(tone, heat = null, tag = null) {
    const t = voicePhrases(tone).join(', ');   // the voice part only: "looking at Sean's empty right hip" is not sad
    if (BRIGHT_TONE.test(t.replace(SOFT_GRIN, ''))) return null;
    if (heat === 'shout' || heat === 'heated' || (heat === 'pressed' && PRESSED.test(t))) return null;
    if (SAD_TONE.test(t)) return 'sad';
    if (COLD_TONE.test(t)) return TAG_MOOD[tag || ''] === 'sad' ? 'sad' : null;
    if (WARM_TONE.test(t)) return 'warm';
    return TAG_MOOD[tag || ''] || null;
}
export function moodDirection(d) {
    const kept = String(d).split(/(?<=[.;])\s+/).filter((s) => s.trim() && !RULE_SENTENCE.test(s));
    return kept.join(' ').replace(/\bwith a (laugh|grin) in it\b,?\s*/gi, '').replace(BRIGHT_WORD, '').replace(/\b(and|or)\s+(?=[.,;])/g, '').replace(/,\s*,/g, ',').replace(/\s+([.,;:])/g, '$1').replace(/:\s*([.,;])/g, '$1').replace(/\s{2,}/g, ' ').replace(/,\s*\./g, '.').replace(/;\s*$/, '.').replace(/;(?=\s+[A-Z])/g, '.').replace(/([.;,:])\s*(?:and|or)\s+/gi, '$1 ').replace(/(^|[.!?]\s+)([a-z])/g, (m, p, c) => p + c.toUpperCase()).trim();
}
export function moodInstruction(v, mood, tone) {
    const s = SOFT[v.key] || {};
    return `This line: ${tone || mood}. ${s[mood] || MOOD[mood]} ${s.dir || moodDirection(v.instruction)}`.replace(/\s+/g, ' ').trim();
}
const moodFor = (who, text) => { if (who === 'Narrator' || who === 'Broadcast') return null; const tone = toneOf(text), tag = moodTag(text); return tone || tag ? moodOf(tone, heatOf(tone, text), tag) : null; };
const fitOf = (who, mood) => (SOFT[keyOfName(who) || '']?.pace || {})[mood] || 0;   // target words/s for a stretched mood take; 0 = the speaker's usual pace
// Pace (2026-11-09, user: Mika "spoken a bit too fast ... without changing her tone"): Breeze has no speed control and a slower
// direction would change the take, so a fast talker's finished take is time-stretched (ffx(): atempo keeps pitch and
// timbre). Keyed by roster key; Mika ran ~234 words a minute against ~190 for the cast. A paced voice has its own cache keys
// (`|tempo`: the `|pace` files were rubberband's, which rang like a cathedral).
const PACE = { mika: 0.9 };
const paceOf = (who) => PACE[keyOfName(who) || ''] || 1;
const baseKey = (who, text) => `${PROVIDER === 'fish' ? 'fish|' : ''}${who}|${plain(text)}`;   // Breeze keys are the old ones, so a rollback finds its cache
// a mood take's key carries its mood; a mood with a target pace is stretched to fit (|fit) instead of the speaker's fixed tempo
export const keyOf = (who, text) => { const pace = paceOf(who), m = moodFor(who, text), fit = m ? fitOf(who, m) : 0, fx = fxOf(who); return baseKey(who, text) + (m ? `|${m}` : '') + (fit ? `|fit${fit}` : pace !== 1 ? `|tempo${pace}` : '') + (isDry(who) ? '|dry' : '') + (fx ? `|fx${hash(fx).slice(0, 8)}` : ''); };
// a character's own ffmpeg layer (cast.<run>.json "fx", 2026-11-28: White Falcon's ascended voice), by the speaker's canonical name
function fxOf(who) { const c = castData(); if (!c.fx || !Object.keys(c.fx).length) return ''; try { const v = voiceFor(who); return c.fx[v.canon] || ''; } catch { return ''; } }
const fullKey = (who, text) => { const m = moodFor(who, text); return baseKey(who, text) + (m ? `|${m}` : ''); };   // the full-speed take a stretched one is made from
const hash = (k) => crypto.createHash('sha1').update(k).digest('hex');
// Voice ids (2026-11-10, audit #35): the key is the speaker and the words (hundreds of takes are filed under it, so it stays),
// and a voice change (another clip for a speaker, a new dry clip, a walk-on's pool re-pick) replayed the old take until a redo.
// Every take now records the voice it was made with in voices/index.json (vidOf: 'breeze:<clip>', 'fish:<voice>', 'sing',
// 'join:<a>+<b>' for a split page); a take whose recorded voice is not the speaker's voice now is a miss and is made again.
// A take from before the index has no record and is adopted with the voice of its first lookup (right for nearly all of
// them), except a sung take on a line that is no longer sung (#22): ffmpeg's LIST chunk marks those, no spoken take has one.
// A take recorded as sung stays sung (the narration that made it sung, singContext, is not there when the phone asks later).
const INDEX_FILE = path.join(DIR, 'index.json');
let index = null, indexTimer = null;
function idx() { if (!index) { try { index = readState(INDEX_FILE, () => ({})).data; } catch { index = {}; } } return index; }   // unreadable: the takes are adopted again, nothing is lost
function saveIndex() { clearTimeout(indexTimer); indexTimer = setTimeout(() => saveState(INDEX_FILE, idx(), 0), 1500); indexTimer.unref?.(); }
function legacySung(f) { try { const fd = fs.openSync(f, 'r'); const b = Buffer.alloc(64); fs.readSync(fd, b, 0, 64, 0); fs.closeSync(fd); return b.includes('LIST') && b.includes('INFO'); } catch { return false; } }
/** The cached take for a key (made with voice `vid` when one is given), or null. An empty or header-only file is not a take. */
function cachedFile(key, vid = null) {
    const h = hash(key);
    for (const ext of ['wav', 'mp3', 'ogg', 'bin']) {
        const f = path.join(DIR, `${h}.${ext}`); let st; try { st = fs.statSync(f); } catch { continue; }   // a file stuck "delete pending" (EPERM) is not there
        if (!st.isFile() || st.size <= 64) continue;
        if (vid) {
            const rec = idx()[h];
            if (rec === undefined) { if ((vid === 'sing') !== legacySung(f)) return null; idx()[h] = vid; saveIndex(); }
            else if (rec !== vid && rec !== 'sing') return null;
        }
        try { const t = new Date(); fs.utimesSync(f, t, t); } catch { /* ignore */ }
        return f;
    }
    return null;
}
/** A finished take into the cache under its key, with the voice it was made with. Written whole (temp + rename). */
function store(key, vid, buf, ext) {
    const h = hash(key), f = path.join(DIR, `${h}.${ext}`);
    try { writeAtomic(f, buf); } catch (e) { console.warn(`[voices] take not cached (${e.code || e.message}): ${key.slice(0, 70)}`); return once(key, buf, ext); }
    idx()[h] = vid; saveIndex(); prune(); return f;
}
/** A take that plays once and is never a cache hit (ffmpeg failed on it, or its cache file is stuck): made again next time. */
function once(key, buf, ext) { const f = path.join(DIR, `${hash(key)}.${process.pid}.${++tmpN}.once.${ext}`); fs.writeFileSync(f, buf); return f; }
const extOf = (ct) => /wav/.test(ct) ? 'wav' : /mpeg|mp3/.test(ct) ? 'mp3' : /ogg/.test(ct) ? 'ogg' : 'bin';

// A say page with narration outside its quotes ("..." She cracks her neck. "...") is split: quoted runs are the speaker's,
// the beats between them the Narrator's. null when the page is pure speech (or pure narration).
const QUOTE = /[\u201c"][^\u201d"]*[\u201d"]/g;
const CUE_CARRY = new RegExp(String.raw`\[\s*(?:tone\s*:[^\]]*|mood\s*:[^\]]*|${Object.keys(CUE_WORDS).join('|')})\s*\]`, 'gi');   // the delivery cues (not the vocal events), from CUE_WORDS so the two lists cannot drift
export function beats(page) {
    if (page.kind !== 'say' || page.who === 'Narrator') return null;
    const t = plain(page.text); const segs = []; let last = 0, m; QUOTE.lastIndex = 0;
    // the writer's delivery cues ride with the spoken runs (2026-11-09; before this a split page lost its tone note, so neither the heat nor the mood tiers reached it)
    const cue = (String(page.text).match(CUE_CARRY) || []).join(' ');
    while ((m = QUOTE.exec(t))) { const before = t.slice(last, m.index).trim(); if (before) segs.push({ who: 'Narrator', text: before }); segs.push({ who: page.who, text: (cue ? cue + ' ' : '') + m[0] }); last = m.index + m[0].length; }
    const tail = t.slice(last).trim(); if (tail) segs.push({ who: 'Narrator', text: tail });
    if (!segs.some((s) => s.who === 'Narrator' && words(s.text) >= 2) || !segs.some((s) => s.who !== 'Narrator')) return null;
    return segs.map((s) => ({ who: s.who, kind: s.who === 'Narrator' ? 'narration' : 'say', text: s.text }));
}
function wavParts(buf) {   // { rate, channels, bits, pcm } from a RIFF wav, or null
    if (buf.length < 12 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
    let i = 12, fmt = null, pcm = null;
    while (i + 8 <= buf.length) { const id = buf.toString('ascii', i, i + 4); const n = buf.readUInt32LE(i + 4); const body = buf.subarray(i + 8, Math.min(buf.length, i + 8 + n)); if (id === 'fmt ') fmt = { channels: body.readUInt16LE(2), rate: body.readUInt32LE(4), bits: body.readUInt16LE(14) }; if (id === 'data') pcm = body; i += 8 + n + (n & 1); }
    return fmt && pcm ? { ...fmt, pcm } : null;
}
function wavJoin(parts, gapMs = 140) {   // same format only; null when the formats differ
    const ws = parts.map(wavParts); if (ws.some((w) => !w)) return null;
    const { rate, channels, bits } = ws[0]; if (ws.some((w) => w.rate !== rate || w.channels !== channels || w.bits !== bits)) return null;
    const gap = Buffer.alloc(Math.round(rate * gapMs / 1000) * channels * (bits / 8));
    const pcm = Buffer.concat(ws.flatMap((w, k) => k ? [gap, w.pcm] : [w.pcm]));
    return wavFrom(pcm, { rate, channels, bits });
}
function wavFrom(pcm, { rate, channels, bits }) {
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * channels * (bits / 8), 28); h.writeUInt16LE(channels * (bits / 8), 32); h.writeUInt16LE(bits, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    return Buffer.concat([h, pcm]);
}
// A clip with its room taken out (tools/dry-ref.py, 2026-11-09: Ferryman's Kakashi clip carried the show's room) is sent to
// Breeze when it exists. The model still rang on after his phrases, so a dry voice's takes also have their tails closed
// (DRY_TAIL: the ringing floor lowered, a gate shut in the pauses, the words untouched) and their own cache keys (`|dry`).
const DRY_TAIL = 'afftdn=nr=18:nf=-45:tn=1,agate=threshold=0.015:ratio=6:attack=3:release=80:range=0.03';
const isDry = (who) => { const r = voiceFor(who).ref; return dryRef(r) !== r; };
function dryRef(ref) { const d = String(ref || '').replace(/\.wav$/i, '_dry.wav'); return d !== ref && fs.existsSync(path.join(process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio', d)) ? d : ref; }
// the take through an ffmpeg filter chain (Breeze is 24 kHz mono 16-bit); null if ffmpeg fails. A slower take is atempo (pitch
// kept), not rubberband (2026-11-09): its phase vocoder blurred Mika's harmonics into a ring, "the cathedral effect".
// 2026-11-10 (audit #35): a failed run used to hand back the unprocessed take, which was then cached as the finished one for
// good; now the exit code, the output length against the input (atempo only lengthens, at most to 1/0.75) and a time limit
// are checked, and the caller plays the take once without caching it (once()), so the next request tries again.
const FFX_MS = 60000;
function ffx(buf, af) {
    return new Promise((resolve) => {
        let p, settled = false; const end = (v, why) => { if (settled) return; settled = true; clearTimeout(timer); if (why) console.warn(`[voices] ffmpeg ${why}: take kept unprocessed, not cached`); resolve(v); };
        const timer = setTimeout(() => { try { p?.kill('SIGKILL'); } catch { /* ignore */ } end(null, `timed out after ${FFX_MS / 1000} s`); }, FFX_MS);
        try { p = spawn('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-af', af, '-ac', '1', '-ar', '24000', '-f', 's16le', 'pipe:1']); } catch (e) { return end(null, 'failed: ' + e.message); }
        const out = [], err = []; p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => err.push(d)); p.stdin.on('error', () => {});
        p.on('error', (e) => end(null, 'failed: ' + e.message));
        p.on('close', (code) => {
            const pcm = Buffer.concat(out); const w = wavParts(buf); const inSec = w ? w.pcm.length / (w.rate * w.channels * (w.bits / 8)) : 0, outSec = pcm.length / 48000;
            if (code !== 0) return end(null, `exit ${code} (${String(Buffer.concat(err)).trim().slice(0, 160)})`);
            if (pcm.length <= 4800 || outSec < inSec * 0.9) return end(null, `gave ${outSec.toFixed(2)} s for ${inSec.toFixed(2)} s`);
            end(wavFrom(pcm, { rate: 24000, channels: 1, bits: 16 }));
        });
        p.stdin.end(buf);
    });
}
// Breeze takes vary in level, and the quiet ones read as "soft" under the music (2026-11-01: Sean's clips since the writer
// changed sat ~2 dB under his earlier ones). A take whose voiced part is under the cast's usual level is lifted toward it, by
// 4 dB at most and never past -1 dBFS, so a whisper stays a whisper; louder takes are left as they are.
const LEVEL_DB = -18, LIFT_MAX_DB = 4;
function level(buf) {
    const out = Buffer.from(buf); const w = wavParts(out); if (!w || w.bits !== 16) return buf;
    const n = w.pcm.length >> 1, F = 1024; if (n < F) return buf;
    const at = (i) => w.pcm.readInt16LE(i * 2) / 32768;
    const frames = []; let peak = 0;
    for (let s = 0; s + F <= n; s += F) { let e = 0; for (let i = s; i < s + F; i++) { const x = at(i); e += x * x; if (Math.abs(x) > peak) peak = Math.abs(x); } frames.push(e / F); }
    const top = Math.max(...frames); const voiced = frames.filter((e) => e > top * 0.01);   // frames above a tenth of the loudest frame's amplitude
    const loud = 10 * Math.log10(voiced.reduce((a, b) => a + b, 0) / voiced.length + 1e-12);
    const gainDb = Math.min(LIFT_MAX_DB, LEVEL_DB - loud, -1 - 20 * Math.log10(peak + 1e-9));
    if (gainDb < 0.5) return buf;
    const g = 10 ** (gainDb / 20);
    for (let i = 0; i < n; i++) w.pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(w.pcm.readInt16LE(i * 2) * g))), i * 2);
    return out;
}

// Sung lines (2026-11-10, audit #22): a lyric match alone made Sean's everyday lines songs ("I don't know." is a Breaking the
// Habit line, "How do you-" one of Guilty All the Same). A line of his is sung when the writer says he sings: a singing word
// in the line's tone note, or in the narration around it (singContext, read by prerender: "Then he sings." and "The verse
// turns" stood before Run 2's What I've Done lines, which had no tone note); with no such cue only a long lyric is sung
// (sing.mjs LONG). The phone asks for the same line later without the narration and gets the take recorded as sung (cachedFile).
const SING_WORD = /\b(?:sing|sings|singing|sang|sung|croon(?:s|ed|ing)?|hum(?:s|med|ming)?|belt(?:s|ed|ing)?|serenad\w*|verse|chorus|lyrics?|melody|a cappella|acapella)\b/i;
const singCtx = new Set();   // plain text of Sean lines a reply's narration says he sings (the last 500)
const isSean = (who) => keyOfName(who) === 'sean';
export function singContext(pages) {   // exported for tests
    pages.forEach((p, i) => {
        if (p.kind !== 'say' || !isSean(p.who)) return;
        const near = [pages[i - 2], pages[i - 1], pages[i + 1]].filter((x) => x?.kind === 'narration').map((x) => plain(x.text)).concat((beats(p) || []).filter((s) => s.who === 'Narrator').map((s) => s.text)).join(' ');
        if (!SING_WORD.test(near)) return;
        singCtx.add(plain(p.text)); if (singCtx.size > 500) singCtx.delete(singCtx.values().next().value);
    });
}
/** The library match when this page is a line Sean sings, else null. */
export function sungMatch(page) {
    if (page.kind !== 'say' || !isSean(page.who) || !sing.available()) return null;
    const text = plain(page.text); if (words(text) < 3) return null;
    return sing.match(text, { cue: SING_WORD.test(toneOf(page.text)) || singCtx.has(text) });
}
/** The voice a page is made with now (see cachedFile): 'sing', 'join:<a>+<b>' for a split page, else the provider's voice. */
function vidOf(page) {
    const segs = beats(page); if (segs) return 'join:' + segs.map(vidOf).join('+');
    return sungMatch(page) ? 'sing' : spokenVid(page.who);
}
function spokenVid(who) { const v = voiceFor(who); if (PROVIDER !== 'fish') return `breeze:${dryRef(v.ref)}`; const { ref, fv } = fishVoice(v, who); return `fish:${fv || ref}`; }
function fishVoice(v, who) {   // a library voice id for the character when cast-fish.json names one, else its clip as a private clone
    const c = castData(); const nref = String(c.voices.Narrator).replace(/^ref:/, ''), mref = String(c.male).replace(/^ref:/, '');
    const clip = fish.clipFor(v.canon, v.key, who); const ref = clip || v.ref;   // a clip named for the character beats the cast.json fallback
    return { ref, fv: fish.libraryVoice(v.canon, v.key, who, !clip && v.ref === nref ? 'Narrator' : !clip && v.ref === mref ? 'default' : '') };
}
// A line still being written ("[tone: lo", audit #37) is never a line: the phone's streaming prefetch asks for those while a
// reply streams (public/parse.mjs partial mode reads an unfinished <say> as narration), and each became a cached clip.
const FRAGMENT = /\[[^\]]{0,80}$/;

/** The audio file for one page ({ who, kind, text }); rendered through the provider when not cached. Throws when it cannot. */
export function render(page) {
    if (FRAGMENT.test(String(page.text || '').trim())) return Promise.reject(new Error('fragment'));
    const key = keyOf(page.who, page.text), vid = vidOf(page); const hit = cachedFile(key, vid); if (hit) return Promise.resolve(hit);
    if (inflight.has(key)) return inflight.get(key);
    const segs = beats(page);
    const job = segs ? (async () => {   // speech by the speaker, beats by the Narrator, joined into the page's one file
        const files = await Promise.all(segs.map((s) => render(s)));
        const joined = wavJoin(files.map((f) => fs.readFileSync(f)));
        if (!joined) { console.warn('[voices] beats: formats differ, speaker reads the whole page'); return renderWhole(page, key, vid); }
        return files.some((f) => f.includes('.once.')) ? once(key, joined, 'wav') : store(key, vid, joined, 'wav');   // a piece that could not be cached keeps the page out too
    })() : renderWhole(page, key);
    inflight.set(key, job); job.finally(() => inflight.delete(key)).catch(() => {});
    return job;
}
function renderWhole(page, key, asVid = null) {
    const job = (async () => {
        let text = plain(page.text); if (!text) throw new Error('empty');
        // Breeze answers 500 to a middle dot ("HERO COSTUME · FIRST FIELD USE"), and a card's row separators are read as sentence breaks
        text = text.replace(/\s*\|\|\s*/g, '. ').replace(/\s*[·•]\s*/g, ', ').replace(/([.!?])\s*\.\s/g, '$1 ').replace(/\s+/g, ' ').trim();
        // a "NOW PLAYING" radio card (an FX block: FM 89.4 · NOW PLAYING / WHAT I'VE DONE / LINKIN PARK) is read as a sentence, not a station number
        if (page.kind === 'callout' && /now\s+playing/i.test(text)) { const rows = String(page.text).split(' || ').map((r) => plain(r)).filter(Boolean); const k = rows.findIndex((r) => /now\s+playing/i.test(r)); const after = (rows[k].split(/now\s+playing/i)[1] || '').replace(/^[\s:·\-–—]+/, ''); const rest = [after, ...rows.slice(k + 1)].filter(Boolean); const tc = (t) => /[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s(\-/"“])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\bi\b/g, 'I'); if (rest[0]) text = `The radio plays ${tc(rest[0])}${rest[1] ? ' by ' + tc(rest[1]) : ''}.`; }
        const v = voiceFor(page.who), spokenId = asVid || spokenVid(page.who);
        const pace = paceOf(page.who), mood = moodFor(page.who, page.text), fit = mood ? fitOf(page.who, mood) : 0;
        // the stretch: the speaker's fixed tempo, or, for a mood take with a target pace, the factor that brings this take to it (never faster, .75 at most)
        const factor = (buf) => { if (!fit) return pace; const w = wavParts(buf); if (!w) return 1; const wps = words(text) / (w.pcm.length / (w.rate * w.channels * (w.bits / 8))); return Math.max(.75, Math.min(1, Math.round(fit / wps * 100) / 100)); };
        const fxFor = (buf) => [factor(buf) !== 1 && `atempo=${factor(buf)}`, isDry(page.who) && DRY_TAIL, fxOf(page.who)].filter(Boolean).join(',');   // slowed, tails closed, the character's own layer
        const stretched = fit || pace !== 1;
        const finish = async (buf, ext) => { const fx = fxFor(buf); if (!fx) return store(key, spokenId, buf, ext); const out = await ffx(buf, fx); return out ? store(key, spokenId, out, 'wav') : once(key, buf, ext); };
        const keep = (buf, ext) => {   // a paced voice keeps its full-speed take too, so a later pace change re-stretches the same take
            if (stretched && fxFor(buf)) store(fullKey(page.who, page.text), spokenId, buf, ext);
            return finish(buf, ext);
        };
        const full = stretched && cachedFile(fullKey(page.who, page.text), spokenId);   // a take already rendered at full speed is slowed, not rendered again
        if (full) return finish(fs.readFileSync(full), 'wav');
        const lyric = sungMatch(page), sung = lyric && sing.cut(lyric);   // Sean's sung lines: the recorded a cappella take of that moment (sing.mjs, no model)
        if (sung) { console.log(`[sing] ${sung.title} (${sung.seconds.toFixed(1)}s)`); return store(key, asVid || 'sing', sung.buf, 'wav'); }
        if (PROVIDER === 'fish') {   // Fish Audio: a library voice id for the character when cast-fish.json names one, else its clip as a private clone
            const { ref, fv } = fishVoice(v, page.who);
            const out = await fish.tts(page, { ref: fv ? null : ref, voice: fv, canon: v.canon, direction: page.kind === 'say' ? fish.directionFor(v.canon, v.key, page.who) : '', tone: page.kind === 'say' ? toneOf(page.text) : '' });
            if (!out.buf || out.buf.length < 1000) throw new Error(`fish: no audio (${out.buf?.length || 0} bytes)`);   // never cache an empty take
            return keep(out.buf, extOf(out.contentType));
        }
        const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice_mode: 'clone', reference_audio_filename: dryRef(v.ref), instruction: breezeInstruction(v, page), language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(180000) });
        if (!r.ok) throw new Error('tts ' + r.status);
        const raw = Buffer.from(await r.arrayBuffer()); if ((wavParts(raw)?.pcm.length || 0) < 2400) throw new Error(`tts: no audio (${raw.length} bytes)`);   // never cache an empty take
        return keep(level(raw), extOf(r.headers.get('content-type') || ''));
    })();
    return job;
}
// The cache stays small: the oldest takes go first (index.json and the like are not takes). 2026-11-10 (audit #26): every stat
// and unlink is on its own now. One take stuck "delete pending" (unlinked while a stream still held it open; stat says EPERM
// until the handle closes) threw out of the old single try/catch, and nothing was pruned from 2026-11-09 18:13 on (889 takes
// against 700 by the next morning). Leftover temp files and play-once takes go after ten minutes. `dir`/`max` are for tests.
const TAKE = /^[0-9a-f]{40}\.(?:wav|mp3|ogg|bin)$/;
let prunedAt = 0;
export function prune({ dir = DIR, max = MAX_FILES, force = false } = {}) {
    const now = Date.now(); if (!force && now - prunedAt < 5000) return 0; prunedAt = now;   // a reply's takes land in a burst
    let names = []; try { names = fs.readdirSync(dir); } catch { return 0; }
    const takes = [];
    for (const n of names) {
        const f = path.join(dir, n); let st; try { st = fs.statSync(f); } catch { continue; }
        if (!st.isFile()) continue;
        if (TAKE.test(n)) takes.push({ n, t: st.mtimeMs });
        else if ((n.endsWith('.tmp') || n.includes('.once.')) && now - st.mtimeMs > 600000) { try { fs.unlinkSync(f); } catch { /* still open: next time */ } }
    }
    takes.sort((a, b) => a.t - b.t); let gone = 0; const kept = new Set(takes.map((x) => x.n.slice(0, 40)));
    for (const { n } of takes.slice(0, Math.max(0, takes.length - max))) { try { fs.unlinkSync(path.join(dir, n)); gone++; kept.delete(n.slice(0, 40)); } catch { /* in use: next time */ } }
    if (dir === DIR) { const ix = idx(); let changed = false; for (const h of Object.keys(ix)) if (!kept.has(h)) { delete ix[h]; changed = true; } if (changed) saveIndex(); }   // records of takes that are gone
    if (gone) console.log(`[voices] pruned ${gone} old takes, ${takes.length - gone} kept`);
    return gone;
}
setTimeout(() => prune({ force: true }), 15000).unref?.();   // once after a start, not only after the first new take
/** Pre-render a whole message (LANES lanes); resolves with { done, failed, total } when every line is tried, or early with
 *  stale: true as soon as stale() says a newer take or reply took over (audit #31: an abandoned take rendered to the end).
 *  The lines already sent to Breeze finish and are cached; no new ones are started. */
export async function prerender(mes, { user = false, onProgress = null, before = [], stale = null } = {}) {
    if (!user) learnSpeakers(mes, { before });   // before any line is voiced, so a walk-on's gender and type come from the story (before: the replies just before)
    const { pages } = parse(mes, { user, player: PLAYER });
    if (!user) singContext(pages);   // and which of Sean's lines the narration says he sings
    const todo = voicePages(pages).map(vp).filter((p) => plain(p.text)); let i = 0, done = 0, failed = 0, quit = false;   // reactions included
    const gone = () => quit || (quit = (() => { try { return !!stale?.(); } catch { return false; } })());
    const lane = async () => { while (i < todo.length && !gone()) { const p = todo[i++]; try { await render(p); done++; } catch { failed++; } if (!gone()) onProgress?.({ done, failed, total: todo.length }); } };
    let timer = null; const lanes = Promise.all(Array.from({ length: LANES }, lane));
    const watch = stale && new Promise((res) => { timer = setInterval(() => { if (gone()) res(); }, 250); });
    try { await (watch ? Promise.race([lanes, watch]) : lanes); } finally { clearInterval(timer); }
    return { done, failed, total: todo.length, ...(quit ? { stale: true } : {}) };
}
const vp = (p) => ({ ...p, text: voiceText(p) });   // a page as the voice sees it: the mood tag riding in front (the phone sends the same text)
export function readyCount(mes, { user = false } = {}) { const { pages } = parse(mes, { user, player: PLAYER }); const todo = voicePages(pages).map(vp).filter((p) => plain(p.text)); return { ready: todo.filter((p) => cachedFile(keyOf(p.who, p.text), vidOf(p))).length, total: todo.length }; }
/** Forget the cached audio of a message's lines spoken by these names (after a voice change), so the next render redoes them.
 *  Returns how many lines were dropped. Names match the cast the way voiceFor does (canon or roster key). */
export function forget(mes, who = [], { user = false } = {}) {
    const all = who.includes('*'); const want = new Set(who.filter((n) => n !== '*').map((n) => voiceFor(n).canon.toLowerCase()));   // '*' is not a speaker: keep it out of the pool
    let n = 0;
    for (const p of voicePages(parse(mes, { user, player: PLAYER }).pages).map(vp)) {
        if (!plain(p.text) || !(all || want.has(voiceFor(p.who).canon.toLowerCase()))) continue;
        if (dropLine(p.who, p.text)) n++;
        // a split page (speech + narration beats) is joined from cached pieces: drop the speaker's pieces too, or the redo
        // would glue the old takes back together (2026-10-27: two Lumen lines kept shouting through three redos this way)
        for (const sgm of beats(p) || []) { if (!(all || want.has(voiceFor(sgm.who).canon.toLowerCase()))) continue; dropLine(sgm.who, sgm.text); }
    }
    return n;
}
function dropLine(who, text) {   // a paced line's full-speed take goes too, or a redo would only re-stretch it
    let n = 0; for (const k of new Set([keyOf(who, text), baseKey(who, text), fullKey(who, text)])) { const f = cachedFile(k); if (f) { try { fs.unlinkSync(f); delete idx()[hash(k)]; n = 1; } catch { /* ignore */ } } }
    if (n) saveIndex();
    return n;
}
/** For /api/voices/status: which provider voices the story, and (Fish) this month's bytes and estimated spend. */
export function providerInfo() { return PROVIDER === 'fish' ? { provider: 'fish', models: { say: fish.modelFor('say'), narration: fish.modelFor('narration') }, usage: fish.usageSummary() } : { provider: 'breeze' }; }
export const mimeOf = (f) => ({ wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg' })[path.extname(f).slice(1)] || 'application/octet-stream';
