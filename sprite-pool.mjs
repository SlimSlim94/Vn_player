// The generic sprite pool (2026-10-28): speakers without a cast sprite set get one of the generic big-stage sets
// (pixel/big/gen_<key>, made from vn-setup/art-tools/make_generics.py) picked by gender and role words, and keep it.
//   generics.json         the archetypes: { sets: { m_cop: { gender: 'm', words: [...] }, ... } }
//   sprite-assigned.json  who got which (gitignored): { "mibu": { set: "m_suit", name: "Mibu", at } }
// assets() aliases each assignment into the big index as 'npc:<name>' (same entry, dir = the real folder) so the player's
// stage code needs no special case beyond building the URL from entry.dir.
import fs from 'node:fs';
import path from 'node:path';
import { genderOf, hintsMap } from './voices.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SETS_FILE = path.join(HERE, 'generics.json'), ASSIGNED_FILE = path.join(HERE, 'sprite-assigned.json');
let sets = null, assigned = null;
const setsData = () => { if (!sets) { try { sets = JSON.parse(fs.readFileSync(SETS_FILE, 'utf8')).sets || {}; } catch { sets = {}; } } return sets; };
export function assignedMap() { if (!assigned) { try { assigned = JSON.parse(fs.readFileSync(ASSIGNED_FILE, 'utf8')); } catch { assigned = {}; } } return assigned; }
const save = () => { try { fs.writeFileSync(ASSIGNED_FILE, JSON.stringify(assigned, null, 2)); } catch { /* ignore */ } };
export const npcKey = (name) => 'npc:' + String(name).trim().toLowerCase().replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim();

/** The generic set for a speaker (assigning one on first sight), given the big index (which sets exist). Null when
 *  no generic set of that gender is built yet; nothing is remembered in that case. */
export function assign(name, big) {
    const m = assignedMap(); const k = npcKey(name).slice(4); if (!k) return null;
    if (m[k]?.set && big[`gen_${m[k].set}`]) return m[k];
    const gender = genderOf(name) === 'female' ? 'f' : 'm';
    const built = Object.entries(setsData()).filter(([s, d]) => d.gender === gender && big[`gen_${s}`]);
    if (!built.length) return null;
    const role = hintsMap()[k]?.role; const kr = role ? `${k} ${role}` : k;   // the role the narration gave them (Dr. Hayami -> doctor)
    const words = kr.split(/[ -]/);
    const byRole = built.filter(([, d]) => (d.words || []).some((w) => new RegExp('(^|[ -])' + String(w).replace(/[^a-z0-9 -]/gi, '') + '($|[ -])').test(kr)));   // whole words only ('commander' is not a 'man')
    const pool = byRole.length ? byRole : built;
    const uses = new Map(pool.map(([s]) => [s, 0])); for (const v of Object.values(m)) if (uses.has(v.set)) uses.set(v.set, uses.get(v.set) + 1);
    const pick = pool.reduce((best, [s]) => (uses.get(s) < uses.get(best) ? s : best), pool[0][0]);
    m[k] = { set: pick, name: String(name).trim(), gender, at: new Date().toISOString() }; save();
    console.log(`[sprites] pool: ${name} -> gen_${pick}`);
    return m[k];
}

/** Add 'npc:<name>' aliases for every remembered assignment whose set exists; returns the pool summary for the client. */
export function alias(big) {
    const m = assignedMap(); const out = {};
    for (const [k, v] of Object.entries(m)) { const e = big[`gen_${v.set}`]; if (!e) continue; big[`npc:${k}`] = { ...e, dir: `gen_${v.set}` }; out[k] = { name: v.name, set: v.set, gender: v.gender }; }
    return { assigned: out, sets: Object.keys(setsData()).filter((s) => big[`gen_${s}`]) };
}
