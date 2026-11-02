// Voices on the PC (2026-10-26): the server renders every line of a reply through Breeze the moment it lands, so the phone
// can be closed while the voices cook, and serves them from a disk cache afterwards. The page split and the voice rules
// are the player's own (public/parse.mjs, cast.json), so the keys match what the phone asks for.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse, plain, words, extractCues } from './public/parse.mjs';
import * as fish from './fish.mjs';
import * as sing from './sing.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const DIR = path.join(HERE, 'voices');
const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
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
const SHOUT = /\b(shout|yell|scream|roar|bark|bellow|howl|explod|bursting|at the top of)/i;
const HEATED = /\b(heated|furious|enrag|rage|raging|angry|anger|snarl|growl|hiss|fierce|feroc|savage|fiery|outrage|livid|seething|vicious|frantic|panic)/i;
const PRESSED = /\b(urgent|commanding|sharp|harsh|exasperat|rapid|intense|fired|hot\b|tense|clipped, urgent|forceful)/i;
const RAW = /\b(desperate|sobbing|sob\b|cracking|breaking|broken|choked|pleading|begging|raw|anguish|tearful|trembling)/i;
const HEAT = {
    shout: 'Shouting: a loud, raised, forceful voice that carries across a room, with strain and heat in it, even if the character is usually calm or quiet.',
    heated: 'Heated and intense: a raised voice with force and urgency, clearly louder and sharper than calm speech, even if the character is usually calm.',
    raw: 'Raw and emotional: the voice strains and cracks with real feeling, never flat or composed.',
    pressed: 'Pressed and urgent: more energy, speed and edge than calm speech, but not shouting.',
};
const CALM_GATE = /\b(calm|quiet|quietly|soft|softly|low|unhurried|measured|steady|stays steady|even|understated|controlled|reserved|smooth|gentle|murmur|whisper|normal volume|not loud|rarely rises|rarely raises|never raises|never theatrical|only on lines|exclamation mark|low when angry|flat and clipped)\b/i;
export function heatOf(tone, text) {
    if (SHOUT.test(tone)) return 'shout';
    if (HEATED.test(tone)) return 'heated';
    if (RAW.test(tone)) return 'raw';
    if (PRESSED.test(tone)) return 'pressed';
    if (/!/.test(plain(text)) && !/\b(quiet|soft|whisper|low|calm|gentle|hushed|murmur)/i.test(tone)) return 'pressed';
    return null;
}
// the voice words of a tone note, without the stage directions Argon folds in ("barking, stepping up to the corner of the desk"):
// a phrase keeps its first word when that is a voice word ("sharp over comms" -> "sharp", "snarling over comms" -> "snarling")
const VOCAL_ING = /^(snarl|cough|laugh|growl|hiss|shout|yell|scream|sob|whisper|bark|pant|gasp|chok|crack|break|plead|beg|mutter|murmur|grunt|roar|bellow|sigh|wheez|stammer|stutter|rasp|spit)/i;
const voiceWords = (tone) => String(tone).split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
    if (!(x.split(/\s+/).length >= 3 && /\b(the|his|her|their|a|to|at|across|toward|towards|into|over|from|with|on|through)\b/i.test(x))) return x;
    const w = x.split(/\s+/)[0]; return /ing$/i.test(w) && !VOCAL_ING.test(w) ? '' : w;
}).filter(Boolean).slice(0, 4).join(', ');
const heatDirection = (d) => { const keep = String(d).split(/(?<=[.;])\s+|,\s+/).map((x) => x.replace(/[.;]$/, '').trim()).filter((x) => x && !CALM_GATE.test(x)); return keep.length ? keep.join(', ') + '.' : ''; };
/** The Breeze instruction for one page: heated speech gets the heat form, everything else the direction (+ tone) as before. */
export function breezeInstruction(v, page) {
    const tone = toneOf(page.text); const say = page.kind === 'say';
    const heat = say ? heatOf(tone, page.text) : null;
    if (heat === 'pressed') return `This line: ${voiceWords(tone) || 'urgent'}. ${HEAT.pressed} ${v.instruction} ${LIVELY}`.replace(/\s+/g, ' ').trim();   // the usual manner stays
    if (heat) return `This line: ${voiceWords(tone) || heat}. ${HEAT[heat]} ${heatDirection(v.instruction)} ${LIVELY}`.replace(/\s+/g, ' ').trim();
    return ((tone ? `${v.instruction} This line, whatever the usual manner: ${tone}.` : v.instruction) + (say ? ` ${LIVELY}` : '')).trim();
}
const MAX_FILES = 700;
fs.mkdirSync(DIR, { recursive: true });
let cast = null; const castPath = path.join(HERE, 'cast.json');
function castData() { if (!cast) cast = JSON.parse(fs.readFileSync(castPath, 'utf8')); return cast; }
const inflight = new Map();   // key -> Promise<file>

// VN-FX's own voice choice: the speaker resolves to a roster key (pixel-stage ROSTER, via cast.json), the cast's clone +
// direction when there is one, the Narrator's voice for a woman on the roster's female list, the male default otherwise.
// FX cards ("Broadcast") are read by the Narrator.
let keyByName = null;
// 2026-10-29: Mr./Mrs./Lady <surname> is a relative, so only an exact name or alias may make it a roster character
export const FAMILY_TITLE = /^(?:mr|mrs|ms|miss|madam|madame|lady|lord|sir|father|mother|grandma|grandpa|grandmother|grandfather|uncle|aunt|old man|old lady)\.?\s/i;
export function keyOfName(name) {
    const c = castData(); if (!keyByName) { keyByName = new Map(); for (const [k, r] of Object.entries(c.roster || {})) { keyByName.set(k, k); for (const n of (Array.isArray(r) ? r : r?.names || [])) keyByName.set(String(n).toLowerCase(), k); } }
    const l = String(name || '').trim().toLowerCase(); if (!l) return null;
    if (keyByName.has(l)) return keyByName.get(l);
    const a = c.aliases?.[l]; if (a && keyByName.has(String(a).toLowerCase())) return keyByName.get(String(a).toLowerCase());
    if (FAMILY_TITLE.test(l)) return null;   // "Mrs. Yaoyorozu" is Momo's mother, not Momo: a titled surname never falls through to its namesake
    return [...keyByName.keys()].find((n) => n.length > 3 && l.split(/\s+/).includes(n)) ? keyByName.get([...keyByName.keys()].find((n) => n.length > 3 && l.split(/\s+/).includes(n))) : null;
}
// The generic pool: cast-pool.json lists male and female clips; pool-assigned.json remembers which unassigned speaker got
// which, so a walk-on keeps their voice when they come back. The least-used clip of the pool goes to each newcomer.
const POOL_FILE = path.join(HERE, 'cast-pool.json'), ASSIGNED_FILE = path.join(HERE, 'pool-assigned.json');
const FEMALE_WORDS = /\b(?:she|her|woman|girl|lady|mother|mom|mum|nurse|queen|princess|miss|mrs|ms|madam|madame|aunt|grandma|granny|sister|daughter|wife|waitress|actress)\b/i;
let poolData = null, assigned = null;
function pool() { if (!poolData) { try { poolData = JSON.parse(fs.readFileSync(POOL_FILE, 'utf8')); } catch { poolData = {}; } } return poolData; }
function poolClips(gender) { return (pool()[gender] || []).filter((f) => fs.existsSync(path.join(process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio', f))); }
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
export function voiceFor(name) {
    const c = castData(); const raw = /^broadcast$/i.test(String(name || '').trim()) ? 'Narrator' : String(name || '').trim(); const l = raw.toLowerCase(); const key = keyOfName(raw);
    const names = key ? [key, ...(c.roster[key] || [])].map((n) => String(n).toLowerCase()) : [l];   // every name that means this character, so "Mina" finds the Ashido voice or direction and vice versa
    const canon = c.aliases?.[l] || Object.keys(c.voices).find((k) => names.includes(k.toLowerCase())) || Object.keys(c.directions).find((k) => names.includes(k.toLowerCase())) || Object.keys(c.voices).find((k) => l.split(/\s+/).includes(k.toLowerCase())) || raw;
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
    const h = hintsMap()[l]; if (!key && h?.gender) return h.gender;   // learned from the story's narration (learnSpeakers)
    return 'male';
}
// Speaker hints learned from the story text (2026-10-28: "Dr. Hayami ... she insists" was voiced and drawn as a man because
// only the name was checked). For every <say> speaker without a cast entry, the narration around their name is read for
// pronouns (she/her vs he/him/his, in the sentence with the name and the next one) and a role (Dr./doctor, officer...).
// Kept in speaker-hints.json; genderOf and the sprite pool read it.
const HINTS_FILE = path.join(HERE, 'speaker-hints.json'); let hints = null;
export function hintsMap() { if (!hints) { try { hints = JSON.parse(fs.readFileSync(HINTS_FILE, 'utf8')); } catch { hints = {}; } } return hints; }
const ROLE_WORDS = ['doctor', 'nurse', 'officer', 'detective', 'paramedic', 'medic', 'reporter', 'student', 'commissioner', 'chairman', 'chairwoman', 'judge', 'lawyer', 'guard', 'thug', 'counsellor', 'counselor', 'principal', 'teacher', 'agent', 'commander', 'captain', 'surgeon', 'physician', 'clerk', 'driver', 'worker', 'technician', 'orderly'];
export function learnSpeakers(mes) {
    const text = String(mes || ''); const prose = text.replace(/<hud>[\s\S]*?<\/hud>/g, ' ').replace(/<peek>[\s\S]*?<\/peek>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const narr = prose.replace(/["“][^"”]*["”]/g, ' ').replace(/\s+/g, ' ');   // pronouns come from narration only: dialogue is other people talking
    const sentences = narr.split(/(?<!\b(?:Dr|Mr|Mrs|Ms|Prof|St|Sgt|Det|Lt|Capt)\.)(?<=[.!?…])\s+/);   // "Dr. Hayami" is not two sentences
    const names = new Set([...text.matchAll(/<say who="([^"]+)"/g)].map((x) => x[1].trim()).filter(Boolean));
    const m = hintsMap(); let changed = false;
    const B = String.raw`\b`;
    const PREP = /^(?:at|on|over|under|beside|across|against|into|onto|to|from|behind|around|through|with|off|in|by|near|along|down|up|of)$/i;
    const others = [...names].map((n) => n.replace(/[^A-Za-z0-9 ]/g, '')).filter(Boolean);
    const castVoices = Object.keys(castData().voices || {}).map((v) => v.toLowerCase());
    const stamp = String(text.length) + ':' + text.slice(0, 60);
    for (const name of names) {
        const l = name.toLowerCase(); const esc = name.replace(/[^A-Za-z0-9 ]/g, '');
        if (!esc || keyOfName(name) || castVoices.includes(l)) continue;   // the cast have their own voices and sets
        const seen = m[l]?.seen || []; if (seen.includes(stamp)) continue;   // each reply counts once (prerender and the sprite pool both call this)
        const re = new RegExp(String.raw`\b(?:Dr\.?\s+|Doctor\s+|Officer\s+|Detective\s+)?` + esc + B, 'i');
        const stop = new RegExp(B + '(?:' + [...others.filter((o) => o !== esc), 'Sean', 'Boom', 'him'].join('|') + ')' + B, 'i');
        let f = 0, mm = 0, role = m[l]?.role || null;
        if (!role) { if (new RegExp(String.raw`\b(?:Dr\.?|Doctor)\s+` + esc + B, 'i').test(prose)) role = 'doctor'; }
        sentences.forEach((s, i) => {
            const at = s.search(re); if (at < 0) return;
            // the rest of the sentence after the name, up to the next person ("him", another name): a subject pronoun counts 2,
            // a possessive 1 unless it follows a preposition ("at his back" is the patient's back); the next sentence counts
            // only when it opens on She/He
            let win = s.slice(at); win = win.slice(win.search(new RegExp(esc, 'i')) + esc.length);
            const cut = win.search(stop); if (cut >= 0) win = win.slice(0, cut);
            const words = win.split(/[^A-Za-z']+/).filter(Boolean);
            words.forEach((w, j) => {
                const lw = w.toLowerCase(); const prep = PREP.test(words[j - 1] || '');
                if (lw === 'she') f += 2; else if (lw === 'he') mm += 2;
                else if (!prep && (lw === 'her' || lw === 'herself')) f += 1; else if (!prep && (lw === 'his' || lw === 'himself')) mm += 1;
            });
            const next = sentences[i + 1] || ''; if (/^She\b/.test(next)) f += 2; else if (/^He\b/.test(next)) mm += 2;
            if (!role) { const w = ROLE_WORDS.find((r) => new RegExp(B + r + B, 'i').test(s)); if (w) role = w; }
        });
        // someone naming them by role in dialogue ("the nice doctor wants your shirt off, and she insists") counts 2
        if (role) for (const x of prose.matchAll(new RegExp(B + role + String.raw`\b[^.!?]{0,80}?\b(she|he)\b`, 'gi'))) { if (/^she$/i.test(x[1])) f += 2; else mm += 2; }
        if (!f && !mm && role === (m[l]?.role || null)) continue;
        f += m[l]?.she || 0; mm += m[l]?.he || 0;   // running totals over the story, so one odd reply does not flip someone
        const gender = f > mm ? 'female' : mm > f ? 'male' : m[l]?.gender || null;
        m[l] = { name, gender, role, she: f, he: mm, seen: [...seen, stamp].slice(-40), at: new Date().toISOString() }; changed = true;
        console.log(`[voices] hint: ${name} -> ${gender || '?'}${role ? ' / ' + role : ''} (she ${f}, he ${mm})`);
    }
    if (changed) { try { fs.writeFileSync(HINTS_FILE, JSON.stringify(m, null, 2)); } catch { /* ignore */ } }
    return m;
}
// The line's delivery for Breeze (2026-10-28): the writer's [tone: ...] note, else its one-word cues read as a note ([hot] is
// "loud, heated"); vocal events ([laugh], [sigh]) stay out of it. Without a cue the character's standing direction plays alone.
const CUE_WORDS = { hot: 'loud, heated, intense', soft: 'quiet, soft and close', loud: 'loud', quiet: 'quiet', whisper: 'whispered', tender: 'tender', angry: 'angry', sad: 'sad', gentle: 'gentle', broken: 'voice breaking', furious: 'furious', excited: 'excited', fired: 'fired up', shush: 'hushed' };
export function toneOf(text) {
    const note = (String(text).match(/\[\s*tone\s*:\s*([^\]]{1,80})\]/i) || [])[1];
    if (note) return note.trim();
    return [...new Set(extractCues(text).map((c) => CUE_WORDS[c]).filter(Boolean))].join(', ');
}
export const keyOf = (who, text) => `${PROVIDER === 'fish' ? 'fish|' : ''}${who}|${plain(text)}`;   // Breeze keys are the old ones, so a rollback finds its cache
const hash = (k) => crypto.createHash('sha1').update(k).digest('hex');
function cachedFile(key) { const h = hash(key); for (const ext of ['wav', 'mp3', 'ogg', 'bin']) { const f = path.join(DIR, `${h}.${ext}`); if (fs.existsSync(f)) { try { const t = new Date(); fs.utimesSync(f, t, t); } catch { /* ignore */ } return f; } } return null; }
const extOf = (ct) => /wav/.test(ct) ? 'wav' : /mpeg|mp3/.test(ct) ? 'mp3' : /ogg/.test(ct) ? 'ogg' : 'bin';

// A say page with narration outside its quotes ("..." She cracks her neck. "...") is split: quoted runs are the speaker's,
// the beats between them the Narrator's. null when the page is pure speech (or pure narration).
const QUOTE = /[\u201c"][^\u201d"]*[\u201d"]/g;
export function beats(page) {
    if (page.kind !== 'say' || page.who === 'Narrator') return null;
    const t = plain(page.text); const segs = []; let last = 0, m; QUOTE.lastIndex = 0;
    while ((m = QUOTE.exec(t))) { const before = t.slice(last, m.index).trim(); if (before) segs.push({ who: 'Narrator', text: before }); segs.push({ who: page.who, text: m[0] }); last = m.index + m[0].length; }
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
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * channels * (bits / 8), 28); h.writeUInt16LE(channels * (bits / 8), 32); h.writeUInt16LE(bits, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    return Buffer.concat([h, pcm]);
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

/** The audio file for one page ({ who, kind, text }); rendered through the provider when not cached. Throws when it cannot. */
export function render(page) {
    const key = keyOf(page.who, page.text); const hit = cachedFile(key); if (hit) return Promise.resolve(hit);
    if (inflight.has(key)) return inflight.get(key);
    const segs = beats(page);
    if (segs) {   // speech by the speaker, beats by the Narrator, joined into the page's one file
        const job = (async () => {
            const files = await Promise.all(segs.map((s) => render(s)));
            const joined = wavJoin(files.map((f) => fs.readFileSync(f)));
            if (!joined) { console.warn('[voices] beats: formats differ, speaker reads the whole page'); return renderWhole(page, key); }
            const f = path.join(DIR, `${hash(key)}.wav`); fs.writeFileSync(f, joined); prune(); return f;
        })();
        inflight.set(key, job); job.finally(() => inflight.delete(key)).catch(() => {});
        return job;
    }
    const job = renderWhole(page, key);
    inflight.set(key, job); job.finally(() => inflight.delete(key)).catch(() => {});
    return job;
}
function renderWhole(page, key) {
    const job = (async () => {
        let text = plain(page.text); if (!text) throw new Error('empty');
        // Breeze answers 500 to a middle dot ("HERO COSTUME · FIRST FIELD USE"), and a card's row separators are read as sentence breaks
        text = text.replace(/\s*\|\|\s*/g, '. ').replace(/\s*[·•]\s*/g, ', ').replace(/([.!?])\s*\.\s/g, '$1 ').replace(/\s+/g, ' ').trim();
        // a "NOW PLAYING" radio card (an FX block: FM 89.4 · NOW PLAYING / WHAT I'VE DONE / LINKIN PARK) is read as a sentence, not a station number
        if (page.kind === 'callout' && /now\s+playing/i.test(text)) { const rows = String(page.text).split(' || ').map((r) => plain(r)).filter(Boolean); const k = rows.findIndex((r) => /now\s+playing/i.test(r)); const after = (rows[k].split(/now\s+playing/i)[1] || '').replace(/^[\s:·\-–—]+/, ''); const rest = [after, ...rows.slice(k + 1)].filter(Boolean); const tc = (t) => /[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\s(\-/"“])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\bi\b/g, 'I'); if (rest[0]) text = `The radio plays ${tc(rest[0])}${rest[1] ? ' by ' + tc(rest[1]) : ''}.`; }
        const v = voiceFor(page.who);
        if (v.canon === 'Sean' && page.kind === 'say' && words(text) >= 3) {   // Sean's lines are sung when the library knows the lyric (sing.mjs: recorded a cappella takes, no model)
            const sung = sing.render(text);
            if (sung) { const f = path.join(DIR, `${hash(key)}.wav`); fs.writeFileSync(f, sung.buf); prune(); console.log(`[sing] ${sung.title} (${sung.seconds.toFixed(1)}s)`); return f; }
        }
        if (PROVIDER === 'fish') {   // Fish Audio: a library voice id for the character when cast-fish.json names one, else its clip as a private clone
            const c = castData(); const nref = String(c.voices.Narrator).replace(/^ref:/, ''), mref = String(c.male).replace(/^ref:/, '');
            const clip = fish.clipFor(v.canon, v.key, page.who); const ref = clip || v.ref;   // a clip named for the character beats the cast.json fallback
            const fv = fish.libraryVoice(v.canon, v.key, page.who, !clip && v.ref === nref ? 'Narrator' : !clip && v.ref === mref ? 'default' : '');
            const out = await fish.tts(page, { ref: fv ? null : ref, voice: fv, canon: v.canon, direction: page.kind === 'say' ? fish.directionFor(v.canon, v.key, page.who) : '', tone: page.kind === 'say' ? toneOf(page.text) : '' });
            const f = path.join(DIR, `${hash(key)}.${extOf(out.contentType)}`); fs.writeFileSync(f, out.buf); prune(); return f;
        }
        let r = null;
        {
            r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction: breezeInstruction(v, page), language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(180000) });
            if (!r.ok) throw new Error('tts ' + r.status);
        }
        const buf = level(Buffer.from(await r.arrayBuffer())); const f = path.join(DIR, `${hash(key)}.${extOf(r.headers.get('content-type') || '')}`);
        fs.writeFileSync(f, buf); prune(); return f;
    })();
    return job;
}
function prune() {   // the cache stays small: the oldest files go first
    try {
        const files = fs.readdirSync(DIR).map((n) => ({ n, t: fs.statSync(path.join(DIR, n)).mtimeMs })).sort((a, b) => a.t - b.t);
        for (const f of files.slice(0, Math.max(0, files.length - MAX_FILES))) fs.unlinkSync(path.join(DIR, f.n));
    } catch { /* ignore */ }
}
/** Pre-render a whole message (three lanes, like the phone did); resolves with { done, failed, total } when every line is tried. */
export async function prerender(mes, { user = false, onProgress = null } = {}) {
    if (!user) learnSpeakers(mes);   // before any line is voiced, so a walk-on's gender comes from the narration
    const { pages } = parse(mes, { user });
    const todo = pages.filter((p) => plain(p.text)); let i = 0, done = 0, failed = 0;
    const lane = async () => { while (i < todo.length) { const p = todo[i++]; try { await render(p); done++; } catch { failed++; } onProgress?.({ done, failed, total: todo.length }); } };
    await Promise.all([lane(), lane(), lane()]);
    return { done, failed, total: todo.length };
}
export function readyCount(mes, { user = false } = {}) { const { pages } = parse(mes, { user }); const todo = pages.filter((p) => plain(p.text)); return { ready: todo.filter((p) => cachedFile(keyOf(p.who, p.text))).length, total: todo.length }; }
/** Forget the cached audio of a message's lines spoken by these names (after a voice change), so the next render redoes them.
 *  Returns how many lines were dropped. Names match the cast the way voiceFor does (canon or roster key). */
export function forget(mes, who = [], { user = false } = {}) {
    const all = who.includes('*'); const want = new Set(who.filter((n) => n !== '*').map((n) => voiceFor(n).canon.toLowerCase()));   // '*' is not a speaker: keep it out of the pool
    let n = 0;
    for (const p of parse(mes, { user }).pages) {
        if (!plain(p.text) || !(all || want.has(voiceFor(p.who).canon.toLowerCase()))) continue;
        const f = cachedFile(keyOf(p.who, p.text)); if (f) { try { fs.unlinkSync(f); n++; } catch { /* ignore */ } }
        // a split page (speech + narration beats) is joined from cached pieces: drop the speaker's pieces too, or the redo
        // would glue the old takes back together (2026-10-27: two Lumen lines kept shouting through three redos this way)
        for (const sgm of beats(p) || []) { if (!(all || want.has(voiceFor(sgm.who).canon.toLowerCase()))) continue; const sf = cachedFile(keyOf(sgm.who, sgm.text)); if (sf) { try { fs.unlinkSync(sf); } catch { /* ignore */ } } }
    }
    return n;
}
/** For /api/voices/status: which provider voices the story, and (Fish) this month's bytes and estimated spend. */
export function providerInfo() { return PROVIDER === 'fish' ? { provider: 'fish', models: { say: fish.modelFor('say'), narration: fish.modelFor('narration') }, usage: fish.usageSummary() } : { provider: 'breeze' }; }
export const mimeOf = (f) => ({ wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg' })[path.extname(f).slice(1)] || 'application/octet-stream';
