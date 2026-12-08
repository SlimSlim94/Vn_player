// The generic sprite pool (2026-10-28): speakers without a cast sprite set get one of the generic big-stage sets
// (pixel/big/gen_<key>, made from vn-setup/art-tools/make_generics.py) picked by gender and role words, and keep it.
//   generics.json         the archetypes: { sets: { m_cop: { gender: 'm', words: [...] }, ... } }
//   sprite-assigned.json  who got which (gitignored): { "mibu": { set: "m_suit", name: "Mibu", at } }
// assets() aliases each assignment into the big index as 'npc:<name>' (same entry, dir = the real folder) so the player's
// stage code needs no special case beyond building the URL from entry.dir.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genderOf, typeOf, npcTypes } from './voices.mjs';
import { readState, writeState } from './state-file.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));   // fileURLToPath: the old pathname regex kept %20 for a space
const SETS_FILE = path.join(HERE, 'generics.json'), ASSIGNED_FILE = path.join(HERE, 'sprite-assigned.json');
let sets = null, assigned = null;
// generics.json is hand-made config, never written here: unreadable means no generic sets, said loudly, and the file stays as it is
const setsData = () => { if (!sets) { try { sets = readState(SETS_FILE, () => ({}), { aside: false }).data.sets || {}; } catch (e) { console.error(`[sprites] !!! ${e.message}: no generic sets`); sets = {}; } } return sets; };
// who got which set (2026-11-10 audit #11): a file that will not parse is moved aside instead of being taken for empty and
// written over; one that cannot be read at all (locked) throws, and the next call tries again
export function assignedMap() { if (!assigned) assigned = readState(ASSIGNED_FILE, () => ({})).data; return assigned; }
const save = () => { try { writeState(ASSIGNED_FILE, assigned, 2); } catch (e) { console.error(`[sprites] !!! sprite-assigned.json not saved: ${e.message}`); } };
export const npcKey = (name) => 'npc:' + String(name).trim().toLowerCase().replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim();

/** The generic set for a speaker (assigning one on first sight), given the big index (which sets exist). Null when
 *  no generic set of that gender is built yet; nothing is remembered in that case. Since 2026-11-09 the sets of the
 *  speaker's type (voices.mjs typeOf, from npc-types.json: a thug gets a thug set, and the same type picks their voice),
 *  then its fallback type's, then the default type's, then any of the gender; a speaker drawn by default is re-picked
 *  once when a later reply types them. */
export function assign(name, big) {
    const m = assignedMap(); const k = npcKey(name).slice(4); if (!k) return null;
    const gender = genderOf(name) === 'female' ? 'f' : 'm'; const { type, typed, sure } = typeOf(name); const types = npcTypes();
    const builtOf = (t) => Object.entries(setsData()).filter(([s, d]) => d.type === t && d.gender === gender && big[`gen_${s}`]).map(([s]) => s);
    let pool = builtOf(type);
    if (!pool.length && types.types[type]?.fallback) pool = builtOf(types.types[type].fallback);
    // kept, unless the story has since typed them differently and the first pick was not settled (an untyped entry from before the types is left alone)
    // ...and a set of the other gender is redone whatever its type (2026-11-12: Ume, an old woman, kept a man's set)
    if (m[k]?.set && big[`gen_${m[k].set}`] && (!m[k].gender || m[k].gender === gender)) { if (!(typed && m[k].type !== undefined && m[k].type !== type && !m[k].sure && pool.length && !pool.includes(m[k].set))) return m[k]; }
    if (!pool.length) pool = builtOf(types.default);
    if (!pool.length) pool = Object.entries(setsData()).filter(([s, d]) => d.gender === gender && big[`gen_${s}`]).map(([s]) => s);   // nothing of the kind built yet
    if (!pool.length) return null;
    const uses = new Map(pool.map((s) => [s, 0])); for (const v of Object.values(m)) if (uses.has(v.set)) uses.set(v.set, uses.get(v.set) + 1);
    const pick = pool.reduce((best, s) => (uses.get(s) < uses.get(best) ? s : best), pool[0]);
    m[k] = { set: pick, type, sure: sure || !!m[k], name: String(name).trim(), gender, at: new Date().toISOString() }; save();   // a second pick is final
    console.log(`[sprites] pool: ${name} -> gen_${pick} (${type}${typed ? '' : ', default'})`);
    return m[k];
}

/** Add 'npc:<name>' aliases for every remembered assignment whose set exists; returns the pool summary for the client.
 *  A speaker drawn by default whom the story has since typed is re-assigned here (the client never asks again). */
export function alias(big) {
    let m; try { m = assignedMap(); } catch (e) { console.warn('[sprites]', e.message); return { assigned: {}, sets: [] }; }   // the stage still loads; walk-ons get their sets back once the file reads
    const out = {};
    for (const v of Object.values(m)) {
        if (v.gender && (genderOf(v.name) === 'female' ? 'f' : 'm') !== v.gender) { assign(v.name, big); continue; }   // the story has since said she / he
        if (v.type === undefined || v.sure) continue; const h = typeOf(v.name); if (h.typed && h.type !== v.type) assign(v.name, big);
    }
    for (const [k, v] of Object.entries(m)) { const e = big[`gen_${v.set}`]; if (!e) continue; big[`npc:${k}`] = { ...e, dir: `gen_${v.set}` }; out[k] = { name: v.name, set: v.set, gender: v.gender, type: v.type }; }
    return { assigned: out, sets: Object.keys(setsData()).filter((s) => big[`gen_${s}`]) };
}
