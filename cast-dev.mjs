// Dynamic character cards (2026-10-29): every character who has been around keeps a BASE card that never changes (their
// ST character card, else their lorebook profile, else the cast sheet's voice note) and a DEVELOPMENT NOTE that holds only
// what the story has changed since. Notes are drafted by the writer's model from the base, the previous note, the memory
// chapters and the recent messages the character appears in; a draft is a PROPOSAL until the user approves it in the
// player's Cast sheet, and only an approved note reaches the writer, as a lorebook entry "🧬 Development: <Name>" keyed
// by the character's names. Every version is kept (cast-dev.json) so any note can be reverted or all of them switched off
// for a new story, and the base cards are never touched.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyOfName } from './voices.mjs';
import { RUN, RUNS_ERROR } from './runs.mjs';
import { readState, writeState } from './state-file.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));   // fileURLToPath: the old pathname regex kept %20 for a space
// one notes file per run (2026-11-08): Run 2 keeps cast-dev.json; another run gets cast-dev.<run>.json and writes to its own books
const FILE = path.join(HERE, RUN.id && RUN.id !== 'run2' ? `cast-dev.${RUN.id}.json` : 'cast-dev.json');
const DEFAULTS = { settings: { inject: true, auto: true, interval: 50, minLines: 8, window: 60, book: RUN.book || 'MHA - U.A. University', memoryBook: RUN.memoryBook || 'MHA - Run 2 Memories', template: 5 }, lastAutoAt: 0, chars: {} };
let db = null, cast = null, baseCache = new Map(), rosterCache = null;
// a notes file that will not parse is moved aside and the sheet starts empty (2026-11-10 audit #11: it was taken for empty and
// the next save wrote over every note's history); one that cannot be read at all (locked) fails this call and is tried again
function load() {
    if (db) return db;
    if (RUNS_ERROR) throw new Error(RUNS_ERROR);
    const fresh = () => JSON.parse(JSON.stringify(DEFAULTS));
    const r = readState(FILE, fresh);
    db = { ...fresh(), ...r.data }; db.settings = { ...DEFAULTS.settings, ...(db.settings || {}) }; if (!db.chars || typeof db.chars !== 'object') db.chars = {};
    return db;
}
function save() { try { writeState(FILE, db, 2); } catch (e) { console.error(`[cast] !!! ${path.basename(FILE)} not saved: ${e.message}`); throw new Error(`${path.basename(FILE)} not saved (${e.code || e.message})`); } }
const castData = () => { if (!cast) cast = JSON.parse(fs.readFileSync(path.join(HERE, 'cast.json'), 'utf8')); return cast; };
const titleCase = (s) => String(s).replace(/(^|[\s-])([a-z])/g, (_, p, c) => p + c.toUpperCase());   // "momo's mother" -> "Momo's Mother"

/** The display name a story name means ("Yaoyorozu" -> "Momo", "Rumi" -> "Mirko"); never assigns anything. */
export function canon(raw) {
    const c = castData(); const l = String(raw || '').trim().toLowerCase(); if (!l) return '';
    if (c.aliases?.[l]) return c.aliases[l];
    const key = keyOfName(raw); const names = key ? [key, ...(c.roster[key] || [])].map((n) => String(n).toLowerCase()) : [l];
    return Object.keys(c.voices || {}).find((k) => names.includes(k.toLowerCase())) || Object.keys(c.directions || {}).find((k) => names.includes(k.toLowerCase())) || String(raw).trim();
}
/** Every name that means this character (the lorebook keys and the text match). */
export function aliasesOf(name) {
    const c = castData(); const out = new Set([name]); const key = keyOfName(name);
    for (const n of key ? c.roster[key] || [] : []) out.add(titleCase(n));
    for (const [a, to] of Object.entries(c.aliases || {})) if (to === name) out.add(titleCase(a));
    return [...out].filter((n) => n.length > 1);
}
const GENERIC = /^(?:student|guard|friend|paramedic|technician|custodian|vendor|heckler|orderly|gate guard|sergeant|officer|cop|nurse|reporter|man|woman|boy|girl|voice|crowd|everyone|all|both|narrator|broadcast)(?: \d+)?$/i;
const rx = (names) => new RegExp('\\b(?:' + names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'i');

/** Who has been around: group members plus anyone with enough spoken lines, with their base card and note state. */
export async function roster(engine, { fresh = false } = {}) {
    load();
    if (rosterCache && !fresh && Date.now() - rosterCache.at < 20000) return rosterCache.data;
    const s = await engine.state(); const msgs = s.messages || [];
    const lines = new Map(), last = new Map();
    msgs.forEach((m) => { if (m.is_user) return; for (const x of String(m.mes || '').matchAll(/<say who="([^"]+)"/g)) { const n = canon(x[1]); if (!n || GENERIC.test(n)) continue; lines.set(n, (lines.get(n) || 0) + 1); last.set(n, m.i); } });
    const members = new Map((s.members || []).filter((n) => !/^narrator$/i.test(n)).map((n) => [canon(n), n]));
    const names = [...new Set([...members.keys(), ...[...lines].filter(([, v]) => v >= db.settings.minLines).map(([k]) => k), ...Object.keys(db.chars)])];   // + anyone given a note or added by hand
    const cards = await engine.cards().catch(() => []);
    const out = [];
    for (const name of names) {
        const base = await baseCard(engine, name, cards, members.get(name));
        const ch = db.chars[name] || { versions: [], live: null, proposed: null };
        const v = (id) => ch.versions.find((x) => x.id === id) || null;
        out.push({ name, aliases: aliasesOf(name), lines: lines.get(name) || 0, last: last.get(name) ?? -1, member: members.has(name), base,
            dev: { live: ch.live, liveMsg: v(ch.live)?.msg ?? null, proposed: ch.proposed, versions: ch.versions.map((x) => ({ id: x.id, at: x.at, msg: x.msg, from: x.from, to: x.to, status: x.status, source: x.source, text: x.text })) } });
    }
    out.sort((a, b) => (b.member - a.member) || (b.lines - a.lines));
    const data = { roster: out, settings: db.settings, lastAutoAt: db.lastAutoAt, chat: msgs.length, drafting: drafting ? [...drafting] : [] };
    rosterCache = { at: Date.now(), data }; return data;
}

/** The base card: the ST card for a group member, else the lorebook's profile / appearance entries, else the cast sheet's voice note. */
async function baseCard(engine, name, cards, memberName) {
    const hit = baseCache.get(name); if (hit && Date.now() - hit.at < 600000) return hit.data;
    const al = aliasesOf(name); const re = rx(al); let data = null;
    const card = cards.find((c) => c.name === memberName || canon(c.name) === name);
    if (card && (card.description || card.personality)) data = { source: 'character card', text: [card.description, card.personality && `Personality: ${card.personality}`, card.scenario && `Scenario: ${card.scenario}`].filter(Boolean).join('\n\n').slice(0, 6000) };
    if (!data) {
        try {
            const list = await engine.lore('list', { book: db.settings.book }); const parts = [];
            for (const e of list?.result?.entries || []) {
                if (e.disable || /^🧬|author.?s secrets|run 1\]/i.test(e.comment || '')) continue;
                const named = re.test(e.comment || '') || (e.keys || []).some((k) => al.some((n) => n.toLowerCase() === String(k).toLowerCase()));
                if (!named || !/profile|appearance|villain|—|officer|parents/i.test(e.comment || '')) continue;
                const g = await engine.lore('get', { book: db.settings.book, uid: e.uid }); if (g?.result?.content) parts.push(`${e.comment}\n${g.result.content}`);
            }
            if (parts.length) data = { source: 'lorebook', text: parts.join('\n\n').slice(0, 6000) };
        } catch { /* no lorebook */ }
    }
    if (!data) { const d = castData().directions?.[name]; data = d ? { source: 'cast sheet (voice and manner)', text: d } : { source: 'none', text: '(No base card: the story alone has shown who they are.)' }; }
    baseCache.set(name, { at: Date.now(), data }); return data;
}

// ---- drafting ----
const SYSTEM = `You maintain character development notes for a long-running roleplay story. You are given one character's BASE PROFILE (fixed; it is never rewritten), their PREVIOUS NOTE (may be empty), chapter summaries of the earlier story, and the recent STORY EXCERPTS they appear in. Write the character's updated development note.
Rules:
- The base profile describes the character when the story began; it is never rewritten. Never restate it. The note holds what the story has CHANGED or ADDED since then, and where the story has moved them past the base's starting point (a bond that has deepened, a stance that has turned, a stage the base saves for later), the note says so plainly: the note is current where the two differ. Anything the base marks as never (never romantic, never cruel) still holds.
- When THE AUTHOR'S DIRECTION is given, it is true: build the note around it, ground it in the story where the material allows, and say concretely how it shows now (what they say and do).
- Keep everything in the previous note that the new material does not change; update what changed; drop only what the story has resolved.
- Only what the material shows. No predictions, no invented history, no reading beyond what a careful reader would conclude.
- Sean is the user's own character: never write his thoughts, choices or plans. Other characters' view of him appears only as the story has shown it.
- At most 160 words, present tense, concrete (names, places, promises, injuries, debts). Plain prose under exactly these four headings, one or two sentences each:
Standing with Sean:
What has changed:
Current goal:
Open threads:
- Output only the note.`;
let drafting = new Set();
function cleanNote(r) {
    if (r?.error) throw new Error(r.error);
    const text = String(r?.result || '').replace(/```[a-z]*\n?|```/g, '').replace(/\*\*/g, '').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); if (!text) throw new Error('empty draft');
    return text.slice(0, /Standing with Sean:/i.test(text) ? 2000 : 1600);
}
function excerpt(m, al, re, name) {
    let t = String(m.mes || '').replace(/<!--[\s\S]*?-->/g, '');
    const peeks = [...t.matchAll(/<peek\b[^>]*>([\s\S]*?)<\/peek>/gi)].map((x) => x[1]).join('\n').split('\n').filter((l) => re.test(l)).map((l) => `(inner) ${l.replace(/<[^>]+>/g, '').trim()}`);
    const hud = [...t.matchAll(/<hud\b[^>]*>([\s\S]*?)<\/hud>/gi)].map((x) => x[1]).join('\n').split('\n').filter((l) => re.test(l) && /mind|wants|→/i.test(l)).map((l) => `(HUD) ${l.replace(/<[^>]+>/g, '').trim()}`);
    t = t.replace(/<peek\b[^>]*>[\s\S]*?<\/peek>/gi, '').replace(/<hud\b[^>]*>[\s\S]*?<\/hud>/gi, '').replace(/<choice\b[^>]*>[\s\S]*?<\/choice>/gi, '')
        .replace(/<say who="([^"]+)">([\s\S]*?)<\/say>/gi, (_, w, q) => `\n${canon(w)}: ${q.replace(/\[[^\]]{1,80}\]\s*/g, '')}\n`)
        .replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
    const body = (t + (peeks.length || hud.length ? '\n' + [...peeks, ...hud].join('\n') : '')).slice(0, 2200);
    return `#${m.i} ${m.is_user ? '[Sean, the user] ' : ''}${body}`;
}
export async function draft(engine, who, broadcast, direction = '') {
    load(); const name = canon(who); if (!name) throw new Error('who'); direction = String(direction || '').trim().slice(0, 1500);
    if (drafting.has(name)) throw new Error(`already drafting ${name}`);
    if (await engine.busy().catch(() => false)) throw new Error('the writer is busy with a reply; try again when it lands');
    drafting.add(name); broadcast?.({ type: 'cast', state: 'drafting', who: name });
    try {
        const s = await engine.state(); const msgs = s.messages || []; const now = msgs.length - 1;
        const ch = db.chars[name] || (db.chars[name] = { versions: [], live: null, proposed: null });
        const live = ch.versions.find((v) => v.id === ch.live) || null;
        const al = aliasesOf(name); const re = rx(al);
        const from = live ? Math.min(live.msg + 1, now) : Math.max(0, now - db.settings.window + 1);
        const picked = msgs.slice(from, now + 1).filter((m) => re.test(String(m.mes || '')) || (name === 'Sean' && m.is_user));
        let ex = picked.map((m) => excerpt(m, al, re, name)); let total = ex.reduce((n, x) => n + x.length, 0);
        while (total > 60000 && ex.length > 8) { total -= ex[0].length; ex = ex.slice(1); }   // the oldest go first when the window is too long
        let chapters = '';
        try {
            const list = await engine.lore('list', { book: db.settings.memoryBook }); const bits = [];
            for (const e of list?.result?.entries || []) { if (e.disable) continue; const g = await engine.lore('get', { book: db.settings.memoryBook, uid: e.uid }); const sents = (String(g?.result?.content || '').match(/[^.!?]+[.!?]+/g) || []).filter((x) => re.test(x)); if (sents.length) bits.push(`[${e.comment}] ${sents.join(' ').trim()}`); }
            chapters = bits.join('\n').slice(0, 9000);
        } catch { /* no memory book */ }
        const cards = await engine.cards().catch(() => []); const base = await baseCard(engine, name, cards, (s.members || []).find((n) => canon(n) === name));
        const prompt = `CHARACTER: ${name}${al.length > 1 ? ` (also called ${al.filter((n) => n !== name).join(', ')})` : ''}\n\nBASE PROFILE (${base.source}):\n${base.text}\n\nPREVIOUS NOTE${live ? ` (approved as of message #${live.msg})` : ''}:\n${live ? live.text : '(none yet)'}\n\nEARLIER STORY (chapter summaries, the lines about ${name}):\n${chapters || '(none)'}\n\nSTORY EXCERPTS (messages #${from}–#${now}; spoken lines are "Name: words"; "Sean" is the user's character):\n${ex.join('\n\n') || '(the character does not appear in this stretch)'}${direction ? `\n\nTHE AUTHOR'S DIRECTION (the user wrote this about where ${name} stands now; it is true):\n${direction}` : ''}`;
        const text = cleanNote(await engine.generate({ system: SYSTEM, prompt, length: 12000 }));
        for (const v of ch.versions) if (v.status === 'proposed') v.status = 'superseded';
        const id = (ch.versions.reduce((m, v) => Math.max(m, v.id), 0) || 0) + 1;
        ch.versions.push({ id, at: new Date().toISOString(), msg: now, from, to: now, text, source: 'draft', status: 'proposed', excerpts: picked.length, ...(direction ? { direction } : {}) });
        ch.proposed = id; rosterCache = null; save();
        broadcast?.({ type: 'cast', state: 'proposed', who: name, id });
        return { who: name, id, text, from, to: now, excerpts: picked.length };
    } finally { drafting.delete(name); }
}

// ---- the author's own additions (2026-10-31): a fact typed in the Cast sheet goes into the pending proposal, else the live
// note, either folded in by the writer's model (no story reading, a few seconds) or as written; the result is a proposal ----
const ADD_SYSTEM = `You maintain character development notes for a long-running roleplay story. The author (the user) is adding something to one character's note by hand. You are given the character's BASE PROFILE (who they were when the story began), their CURRENT NOTE (may be empty) and THE AUTHOR'S ADDITION. Rewrite the note with the addition folded in.
Rules:
- The addition is true: it comes from the author. Put it under the heading where it belongs, in the note's plain present-tense prose; where it changes something the note or the base profile says, the note now says the new thing plainly.
- Keep everything else in the current note as it is. Add nothing that neither the addition nor the current note says: no new events, quotes or reasons.
- Sean is the user's own character: never write his thoughts, choices or plans.
- At most 190 words, under exactly these four headings, one to three sentences each (a heading with nothing to say yet reads "None yet."):
Standing with Sean:
What has changed:
Current goal:
Open threads:
- Output only the note.`;
async function add(engine, name, text, raw, broadcast) {
    load(); text = String(text || '').trim().slice(0, 1500); if (!name) throw new Error('who'); if (!text) throw new Error('nothing to add');
    if (drafting.has(name)) throw new Error(`already drafting ${name}`);
    const ch = db.chars[name] || (db.chars[name] = { versions: [], live: null, proposed: null });
    const cur = ch.versions.find((v) => v.id === ch.proposed) || ch.versions.find((v) => v.id === ch.live) || null;
    const s = await engine.state(); const now = (s.messages || []).length - 1;
    let out;
    if (raw) out = cur ? `${cur.text}\n\nFrom the author: ${text}` : text;
    else {
        if (await engine.busy().catch(() => false)) throw new Error('the writer is busy with a reply; try again when it lands');
        drafting.add(name); broadcast?.({ type: 'cast', state: 'drafting', who: name });
        try {
            const cards = await engine.cards().catch(() => []); const base = await baseCard(engine, name, cards, (s.members || []).find((n) => canon(n) === name));
            const al = aliasesOf(name);
            const prompt = `CHARACTER: ${name}${al.length > 1 ? ` (also called ${al.filter((n) => n !== name).join(', ')})` : ''}\n\nBASE PROFILE (${base.source}):\n${base.text}\n\nCURRENT NOTE:\n${cur ? cur.text : '(none yet)'}\n\nTHE AUTHOR'S ADDITION:\n${text}`;
            out = cleanNote(await engine.generate({ system: ADD_SYSTEM, prompt, length: 4000 }));
        } finally { drafting.delete(name); }
    }
    for (const v of ch.versions) if (v.status === 'proposed') v.status = 'superseded';
    const id = (ch.versions.reduce((m, v) => Math.max(m, v.id), 0) || 0) + 1;
    // the note still covers the story only as far as the version it grew from: the next draft reads on from there
    ch.versions.push({ id, at: new Date().toISOString(), msg: cur ? cur.msg : now, from: cur ? cur.from : now, to: cur ? cur.to : now, text: out, source: raw ? 'added' : 'added+folded', status: 'proposed', addition: text });
    ch.proposed = id; rosterCache = null; save();
    broadcast?.({ type: 'cast', state: 'proposed', who: name, id });
    return { who: name, id, text: out };
}

// ---- approval, history, the lorebook entry ----
// the base card is who they were when the story began: a note that says they have moved past it must win (2026-10-31: Midnight's card
// said "not his mother, no mothering speeches early" and the old header, "the base profile stays true", let it overrule her note)
const header = (name, v) => `[${name} — how the story has changed them, as of message #${v.msg}. The base card is who they were when the story began; where this note differs, this note is current.]`;
// live: the version the entry should carry (null: no note). The lorebook is written FIRST and the notes file only marks a version
// live once the book, read back, holds it (2026-11-10 audit #6: a note showed as live while the writer never saw it)
const liveOf = (name) => { const ch = db.chars[name]; return (ch && ch.versions.find((v) => v.id === ch.live)) || null; };
async function writeEntry(engine, name, live) {
    load();
    const r = await engine.lore('upsert', { book: db.settings.book, template: db.settings.template, comment: `🧬 Development: ${name}`, keys: aliasesOf(name), content: live ? `${header(name, live)}\n${live.text}` : `[${name}: no development note is active.]`, disable: !live || !db.settings.inject, order: 160 });
    if (r?.error) throw new Error(r.error); return r.result;
}
export async function op(engine, what, b = {}, broadcast) {
    load(); const name = b.who ? canon(b.who) : '';
    const ch = () => db.chars[name] || (db.chars[name] = { versions: [], live: null, proposed: null });
    if (what === 'draft') return draft(engine, name, broadcast, b.direction);
    if (what === 'add') return add(engine, name, b.text, !!b.raw, broadcast);
    if (what === 'person') { if (!name) throw new Error('who'); if (!db.chars[name]) { db.chars[name] = { versions: [], live: null, proposed: null }; save(); } rosterCache = null; return { ok: true, who: name }; }   // someone the sheet doesn't list yet (too few lines)
    if (what === 'apply') {
        const c = ch(); const v = c.versions.find((x) => x.id === Number(b.id)); if (!v) throw new Error('no such version');
        const edited = b.text != null && String(b.text).trim() && String(b.text).trim() !== v.text ? String(b.text).trim().slice(0, 2000) : null;
        await writeEntry(engine, name, edited ? { ...v, text: edited } : v);   // throws when the book did not take it: nothing changes here
        if (edited) { v.text = edited; v.source = 'edit'; }
        for (const x of c.versions) if (x.status === 'live') x.status = 'old';
        v.status = 'live'; c.live = v.id; if (c.proposed === v.id) c.proposed = null; rosterCache = null; save();
        broadcast?.({ type: 'cast', state: 'applied', who: name, id: v.id });
        return { ok: true, who: name, live: v.id };
    }
    if (what === 'reject') { const c = ch(); const v = c.versions.find((x) => x.id === Number(b.id)); if (v) v.status = 'rejected'; if (c.proposed === Number(b.id)) c.proposed = null; rosterCache = null; save(); broadcast?.({ type: 'cast', state: 'rejected', who: name }); return { ok: true }; }
    if (what === 'revert') {   // id = an older version to make live again; no id = no note (the writer sees the base card only)
        const c = ch(); const id = b.id == null ? null : Number(b.id); const v = id == null ? null : c.versions.find((x) => x.id === id); if (id != null && !v) throw new Error('no such version');
        await writeEntry(engine, name, v);   // the book first, as in apply
        for (const x of c.versions) if (x.status === 'live') x.status = 'old';
        if (v) { v.status = 'live'; c.live = v.id; } else c.live = null;
        rosterCache = null; save(); broadcast?.({ type: 'cast', state: 'applied', who: name, id: c.live });
        return { ok: true, live: c.live };
    }
    // a book write that fails is named in the answer (failed: [names]) instead of being swallowed
    if (what === 'settings') {
        const was = db.settings.inject; if (b.inject != null) db.settings.inject = !!b.inject; if (b.auto != null) db.settings.auto = !!b.auto; rosterCache = null; save();
        const failed = [];
        if (b.inject != null && !!b.inject !== was) for (const n of Object.keys(db.chars)) if (db.chars[n].live) await writeEntry(engine, n, liveOf(n)).catch((e) => { failed.push(n); console.warn(`[cast] ${n}: ${e.message}`); });
        return { ok: !failed.length, settings: db.settings, ...(failed.length ? { failed } : {}) };
    }
    if (what === 'reset') {   // a new story: every note off and its entry disabled; the history stays, the base cards were never touched
        const failed = [];
        for (const n of Object.keys(db.chars)) {
            try { await writeEntry(engine, n, null); } catch (e) { failed.push(n); console.warn(`[cast] ${n}: ${e.message}`); continue; }   // still live in the book: still live here
            const c = db.chars[n]; for (const x of c.versions) if (x.status === 'live' || x.status === 'proposed') x.status = 'old'; c.live = null; c.proposed = null;
        }
        db.lastAutoAt = 0; rosterCache = null; save();
        broadcast?.({ type: 'cast', state: 'reset' }); return { ok: !failed.length, ...(failed.length ? { failed } : {}) };
    }
    throw new Error(`no op ${what}`);
}

// ---- chapter breaks: every <interval> messages the characters who spoke get a proposal drafted in the background ----
let autoRun = null;
export async function maybeAuto(engine, broadcast, i) {
    load(); if (!db.settings.auto) return;
    if (!db.lastAutoAt) { db.lastAutoAt = i; save(); return; }   // first sight anchors the chapter clock; nothing is drafted for the past
    if (i - db.lastAutoAt < db.settings.interval || autoRun) return;
    const from = db.lastAutoAt + 1; db.lastAutoAt = i; save();
    autoRun = (async () => {
        try {
            const r = await roster(engine, { fresh: true }); const s = await engine.state(); const spoke = new Map();
            for (const m of (s.messages || []).slice(from, i + 1)) { if (m.is_user) continue; for (const x of String(m.mes || '').matchAll(/<say who="([^"]+)"/g)) { const n = canon(x[1]); spoke.set(n, (spoke.get(n) || 0) + 1); } }
            const who = r.roster.filter((c) => (spoke.get(c.name) || 0) >= 2).map((c) => c.name);
            console.log(`[cast] chapter break at #${i}: drafting ${who.length} notes (${who.join(', ')})`);
            for (const n of who) {
                for (let k = 0; k < 120 && await engine.busy().catch(() => false); k++) await new Promise((r) => setTimeout(r, 10000));   // never overlap a reply
                try { await draft(engine, n, broadcast); } catch (e) { console.warn(`[cast] ${n}: ${e.message}`); }
            }
        } finally { autoRun = null; }
    })().catch((e) => console.warn(`[cast] chapter break at #${i}: ${e.message}`));   // the roster or chat read failed: nothing drafted, the server stays up (audit #29)
}
