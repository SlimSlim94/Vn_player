// VN Player — the story played as the episode it is. SillyTavern is the engine (server.js ↔ headless tab); this file
// owns the phone screen: the frame (background plate + cast + subtitle + effects), the script (the whole reply, rolling in
// while it streams, readable whole), the eyecatch between replies, the bars (HUD, transport, input) and the sheets over them.
import { outfitState } from './outfits.mjs';
import { createRig } from './rig.mjs';
import { createOverlay } from './overlay.mjs';

const $ = (s) => document.querySelector(s);
const BREEZE = `http://${location.hostname}:8004`;
const S = {
    messages: [], user: 'You', members: [], castInfo: [], profiles: [], profile: '', recall: '', story: {},
    cur: -1, pages: [], page: 0, meta: null, mode: 'play',          // play | read | stream | wait
    cast: null, assets: null, outfit: null, scene: { file: '', label: '' }, hud: null, lastAct: null,
    voice: true, auto: false, camera: true, generating: false, audio: null, playKey: 0, cache: new Map(), ready: new Set(), prefetching: null, played: new Set(),
    lastTouch: 0, autoTimer: 0, sceneCache: new Map(), attach: null, streamFetched: new Set(),
    mindWho: null, mindOpen: true, twEnd: 0,
    vnfx: null, lastStage: null, seedStage: [], stageOrder: [], outfitChanges: [], rig: null, rigDmg: {}, ov: null, portN: null, mix: true,   // VN-FX's settings (outfit pins); who was last on stage; outfits that changed this reply
};
window.__vnp = S;

import { esc, extractCues, inline, twWrap, plain, attr, words, titleCase, SONG, parse as parseText, parseUser, hudFields } from './parse.mjs';
import * as sfx from './sfx.mjs';
import * as ult from './ult.mjs';
const parse = (mes, o = {}) => parseText(mes, { ...o, same: (x, y) => { const kx = keyOf(x), ky = keyOf(y); return kx || ky ? kx === ky : canon(x) === canon(y); } });
function extractMinds(meta) {
    const out = []; const byWho = new Map();
    const f = meta?.hudFields || {};
    for (const [k, v] of Object.entries(f)) {
        const m = k.match(/^mind\s+(.+)$/i); if (!m || !v) continue;
        const who = canon(m[1].trim()); if (byWho.has(who)) continue;
        const parts = String(v).split(/\s*(?:→|->)\s*/);
        const item = { who, thought: parts[0].trim(), intent: parts.slice(1).join(' → ').trim(), peek: '', color: charColor(who) };
        byWho.set(who, item); out.push(item);
    }
    if (meta?.peek?.trim()) {
        const extra = [];
        for (const rawLine of String(meta.peek).split('\n')) {
            const line = rawLine.trim(); if (!line) continue;
            const pm = line.match(/^(?:💭|\*|-|•)?\s*([A-Za-z][A-Za-z0-9 .'-]{1,20}?)\s*(?:—|--|–|:)\s*(.+)$/);
            if (pm) {
                const who = canon(pm[1].trim()), quote = pm[2].trim();
                if (byWho.has(who)) byWho.get(who).peek = quote;
                else { const item = { who, thought: quote, intent: '', peek: quote, color: charColor(who) }; byWho.set(who, item); out.push(item); }
            } else extra.push(line.replace(/^💭\s*/, ''));
        }
        if (extra.length) out.push({ who: 'Peek', thought: extra.join(' · '), intent: '', peek: '', color: '#7fb7ff' });
    }
    return out;
}
const actOf = (fields) => (String(fields?.arc || '').match(/Act\s*\d+[^·→]*/i) || [''])[0].trim();

// ---------- scene & cast ----------
const norm = (s) => String(s).toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
function resolveBg(slug) {
    const A = S.assets; if (!A || !slug) return null;
    const files = A.backgrounds, byNorm = (t) => files.find((f) => norm(f) === norm(t));
    let f = A.bgMap[slug] && files.includes(A.bgMap[slug]) ? A.bgMap[slug] : null;
    if (!f) for (const line of String(A.bgAliases).split('\n')) {
        const [p, t] = line.split('=>').map((x) => x?.trim()); if (!p || !t) continue;
        try { if (new RegExp(p, 'i').test(slug)) { f = byNorm(t); if (f) break; } } catch { /* bad alias */ }
    }
    if (!f) f = byNorm(slug) || byNorm('vn ' + slug.replace(/_/g, ' '));
    if (!f) { const n = norm(slug); f = files.find((x) => norm(x).includes(n)) || null; }
    return f;
}
function sceneFor(i) {   // the latest <scene bg> at or before message i
    for (let k = i; k >= Math.max(0, i - 25); k--) {
        if (S.sceneCache.has(k)) { const c = S.sceneCache.get(k); if (c) return c; continue; }
        const ms = [...String(S.messages[k]?.mes || '').matchAll(/<scene\s+bg="([^"]+)"(?:\s+time="([^"]*)")?/gi)];
        const sc = ms.length ? { slug: ms[ms.length - 1][1].trim(), time: ms[ms.length - 1][2] || '' } : null;
        S.sceneCache.set(k, sc); if (sc) return sc;
    }
    return null;
}
// the scene on a page of reply i: the reply's latest <scene> cut at or before the page, else the scene it opened in
function sceneAt(i, page, meta = S.meta) {
    const cuts = (meta?.scenes || []).filter((s) => s.bg && s.at <= page);
    if (cuts.length) { const s = cuts[cuts.length - 1]; return { slug: s.bg, time: s.time || '' }; }
    return sceneFor(i - 1);
}

// VN-FX's roster (pixel-stage.js): key = the big-sprite set in pixel/big, the names the story uses, the colour that is theirs
const ROSTER = {
    sean: ['Sean', '#ffd23f', ['sean', 'boom', 'kasura', 'sean kasura', 'raijin']], mirko: ['Mirko', '#f2ecff', ['mirko', 'rumi', 'usagiyama']],
    midnight: ['Midnight', '#ff7ac8', ['midnight', 'nemuri', 'kayama']], juri: ['Juri', '#ffd23f', ['juri', 'ren', 'violet-two', 'juri ren']],
    momo: ['Momo', '#ff6b6b', ['momo', 'yaoyorozu', 'creati', 'momo yaoyorozu']], allmight: ['All Might', '#ffd34d', ['all might', 'toshinori', 'yagi', 'allmight']],
    endeavor: ['Endeavor', '#ff7a1a', ['endeavor', 'enji']], midoriya: ['Midoriya', '#7dff9a', ['midoriya', 'deku', 'izuku']],
    bakugo: ['Bakugo', '#ff9a2e', ['bakugo', 'katsuki', 'dynamight', 'kacchan', 'katsuki bakugo']], shoto: ['Todoroki', '#9fe7ff', ['shoto', 'todoroki', 'shoto todoroki']],
    uraraka: ['Uraraka', '#ff8ccf', ['uraraka', 'ochaco', 'uravity']], iida: ['Iida', '#6ab7ff', ['iida', 'tenya', 'ingenium']],
    kirishima: ['Kirishima', '#ff4d4d', ['kirishima', 'eijiro', 'red riot']], tsuyu: ['Tsuyu', '#5dd68a', ['tsuyu', 'asui', 'froppy']],
    jiro: ['Jiro', '#c58bff', ['jiro', 'kyoka', 'earphone jack']], kaminari: ['Kaminari', '#ffe94d', ['kaminari', 'denki', 'chargebolt']],
    tokoyami: ['Tokoyami', '#7a5cff', ['tokoyami', 'fumikage']], ashido: ['Mina', '#ff8fd0', ['ashido', 'mina', 'pinky', 'mina ashido']],
    ojiro: ['Ojiro', '#ffe0a0', ['ojiro', 'mashirao']], sato: ['Sato', '#ffcf9a', ['sato', 'rikido']], shoji: ['Shoji', '#f3c9a8', ['shoji', 'mezo', 'tentacole']],
    koda: ['Koda', '#c9a46b', ['koda', 'koji']], aoyama: ['Aoyama', '#fff0a0', ['aoyama', 'yuga']], hagakure: ['Hagakure', '#ffffff', ['hagakure', 'toru']],
    mineta: ['Mineta', '#c03ad8', ['mineta', 'minoru']], sero: ['Sero', '#e8e8e8', ['sero', 'hanta']], shigaraki: ['Shigaraki', '#d8d8d8', ['shigaraki', 'tomura']],
    dabi: ['Dabi', '#4aa8ff', ['dabi', 'touya']], toga: ['Toga', '#ff3355', ['toga', 'himiko']], twice: ['Twice', '#dddddd', ['twice', 'jin', 'bubaigawara']],
    spinner: ['Spinner', '#c0c8d0', ['spinner', 'shuichi']], compress: ['Mr. Compress', '#7ae8ff', ['compress', 'mr compress', 'atsuhiro']],
    kurogiri: ['Kurogiri', '#a050ff', ['kurogiri']], afo: ['All For One', '#c02040', ['all for one', 'afo']], hawks: ['Hawks', '#ff4040', ['hawks', 'keigo']],
    aizawa: ['Aizawa', '#cfcfcf', ['aizawa', 'eraserhead', 'eraser head', 'shota']], orca: ['Gang Orca', '#6ac8ff', ['gang orca', 'orca']],
    mic: ['Present Mic', '#ffe34d', ['present mic', 'mic', 'hizashi', 'yamada']], cementoss: ['Cementoss', '#b8b0a4', ['cementoss', 'cement', 'ishiyama']],
    ectoplasm: ['Ectoplasm', '#7fd8c8', ['ectoplasm']], hounddog: ['Hound Dog', '#c89a62', ['hound dog', 'hounddog', 'inui']],
    powerloader: ['Power Loader', '#ffb347', ['power loader', 'powerloader', 'maijima']], snipe: ['Snipe', '#9a6a4a', ['snipe']], thirteen: ['Thirteen', '#e8e8f0', ['thirteen']],
    vladking: ['Vlad King', '#c03030', ['vlad king', 'vladking', 'vlad', 'kan']], recoverygirl: ['Recovery Girl', '#f0b0c8', ['recovery girl', 'recoverygirl', 'chiyo', 'shuzenji']],
    mori: ['Mori', '#d8c3a5', ['mori', 'dr. mori', 'dr mori', 'doctor mori', 'counsellor', 'counselor']],
    nezu: ['Nezu', '#f4f4f4', ['nezu', 'principal', 'principal nezu']], tsukauchi: ['Tsukauchi', '#5a6a88', ['tsukauchi', 'naomasa', 'detective tsukauchi']],
    hatake: ['General Hatake', '#c9a24a', ['hatake', 'general hatake', 'gen. hatake']],
    jeanist: ['Best Jeanist', '#5b7fb5', ['best jeanist', 'jeanist', 'tsunagu', 'hakamata', 'tsunagu hakamata']], edgeshot: ['Edgeshot', '#9aa3b5', ['edgeshot', 'kamihara', 'shinya kamihara']],
    lumen: ['Lumen', '#ffe27a', ['lumen']], ferryman: ['Ferryman', '#8aa0b8', ['ferryman', 'the ferryman']],
};
const KEY_BY_NAME = new Map(); for (const [k, [label, , names]] of Object.entries(ROSTER)) for (const n of [label.toLowerCase(), ...names]) KEY_BY_NAME.set(n, k);
function keyOf(name) {   // a story name → roster key (null for the Narrator and people without a set)
    if (!name) return null; const l = String(name).toLowerCase().replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim(); if (!l || l === 'narrator' || l === 'broadcast') return null;
    if (KEY_BY_NAME.has(l)) return KEY_BY_NAME.get(l);
    const a = S.cast?.aliases?.[l] || S.cast?.aliases?.[String(name).trim().toLowerCase()]; if (a && KEY_BY_NAME.has(String(a).toLowerCase())) return KEY_BY_NAME.get(String(a).toLowerCase());
    // an alias to someone without a roster set ("Reika Yaoyorozu" -> "Mrs. Yaoyorozu") resolves under that name, never by a stray word of this one
    if (a && String(a).toLowerCase().replace(/[^a-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim() !== l) return keyOf(a);
    // "Mrs. Yaoyorozu" is Momo's mother, not Momo: a titled surname never falls through to its namesake (2026-10-29)
    if (!/^(?:mr|mrs|ms|miss|madam|madame|lady|lord|sir|father|mother|grandma|grandpa|grandmother|grandfather|uncle|aunt|old man|old lady) /.test(l)) for (const w of l.split(/[ -]/)) if (w.length > 2 && KEY_BY_NAME.has(w)) return KEY_BY_NAME.get(w);
    poolAsk(name, l); return null;
}
// the generic sprite pool (2026-10-28): a speaker with no set asks the PC once for a generic set (picked by gender and role
// words, remembered in sprite-assigned.json); the answer becomes a roster entry 'npc:<name>' aliased to that set
const NPC_COLORS = ['#9fb3c8', '#c8b49f', '#a9c8a0', '#c89fb0', '#9fc0c8', '#c8c09f'];
const poolAsked = new Set();
function poolRegister(key, name, entry) {
    if (!key || ROSTER[key]) return; const l = key.slice(4);
    ROSTER[key] = [name, NPC_COLORS[[...l].reduce((a, ch) => a + ch.charCodeAt(0), 0) % NPC_COLORS.length], [l]]; KEY_BY_NAME.set(l, key);
    if (entry && S.assets?.big) S.assets.big[key] = entry;
}
function poolAsk(name, l) {
    if (!S.assets?.pool || !S.assets.pool.sets?.length || poolAsked.has(l) || /^(you|sean|narrator|\*|everyone|all|both)$/.test(l)) return;
    poolAsked.add(l);
    post('/api/sprite-pool', { name }).then((r) => r.json()).then((r) => { if (r.key) { poolRegister(r.key, r.name, r.entry); if (S.cur >= 0) { S.sceneCache?.clear?.(); renderScene(); } } }).catch(() => { /* no pool */ });
}
function canon(name) { const k = keyOf(name); if (k) return ROSTER[k][0]; const c = S.cast; const l = String(name).trim().toLowerCase(); if (!c) return String(name).trim(); return c.aliases[l] || Object.keys(c.voices).find((x) => x.toLowerCase() === l) || Object.keys(c.directions).find((x) => x.toLowerCase() === l) || String(name).trim(); }
const charColor = (who) => { const k = keyOf(who); return k ? ROSTER[k][1] : '#7fb7ff'; };

// the sprites: VN-FX's run-2 big sets (pixel/big/<key>[_look]/<stem>.webp, index.json = emotion → stem, eye positions), with
// the same rules as the SillyTavern stage (bigstage.js): the outfit tracker picks the look, battle wear swaps in the painted
// damaged sets over the hero look, Sean only smiles openly on a smile beat, a hot "!" line stands in the shout pose
const INDEX = () => S.assets?.big || {};
const hasSet = (k) => !!(k && INDEX()[k]);
function damageOf(key, i = S.cur) { const d = S.story?.damage?.[key]; if (!d) return 0; if (d.user) return d.lvl | 0; return Math.max(0, (d.lvl | 0) - Math.floor(Math.max(0, i - (d.at | 0)) / 4)); }
function lookOf(key) {
    const o = S.outfit?.[key]; let look = o && o !== 'hero' && hasSet(`${key}@${o}`) ? o : null;
    const own = look === 'classic' || look === 'hero2' || look === 'kayama' || look === 'ember';   // looks with their own act / damage sets (Momo's classic and hero2, Sean's kayama)
    const lv = damageOf(key); const pre = own ? `${look}_` : '';
    if (lv && (!look || own) && hasSet(`${key}@${pre}dmg${lv}`)) look = `${pre}dmg${lv}`;
    return look;
}
const entryOf = (key, look) => (look && INDEX()[`${key}@${look}`]) || INDEX()[key];
const stemOf = (entry, emo) => { const e = entry?.emos || {}; return e[emo] || e.neutral || Object.values(e)[0] || null; };
const bigUrl = (key, look, stem) => { const dir = INDEX()[key]?.dir || key; const v = INDEX()[look ? `${key}@${look}` : key]?.v; return `/st/big/${look ? `${dir}_${look}` : dir}/${encodeURIComponent(stem)}.webp${v ? `?v=${v}` : ''}`; };   // dir: a pooled 'npc:<name>' entry points at its generic folder; v: the set's build (server.js)
const MOOD_EXPR = { anger: 'anger', menace: 'anger', fire: 'excitement', love: 'love', blush: 'embarrassment', tear: 'sadness', gloom: 'sadness', laugh: 'amusement',
    shock: 'surprise', smug: 'pride', warm: 'caring', proud: 'pride', cryjoy: 'gratitude', awe: 'admiration', sweat: 'nervousness', fear: 'fear', dread: 'fear',
    sigh: 'disappointment', think: 'curiosity', tense: 'annoyance', joy: 'joy', sad: 'sadness', confused: 'confusion' };
const BOOM_SERIOUS = { joy: 'amusement', love: 'caring' };   // Boom is reserved: open smiles only on a smile beat
const REACT = { anger: ['sweat', 2], love: ['blush', 2], tear: ['sweat', 1], laugh: ['laugh', 1], shock: ['shock', 1], menace: ['dread', 1], fire: ['fire', 1], blush: ['love', 1], gloom: ['sweat', 1], smug: ['anger', 1], warm: ['warm', 1], proud: ['blush', 1], cryjoy: ['warm', 2] };
const REACT_BY = { mirko: { love: ['smug', 1], blush: ['smug', 2], warm: ['smug', 1], proud: ['smug', 1], laugh: ['smug', 1], cryjoy: ['smug', 1] } };   // Mirko is cocky
const endsBang = (t) => /!["”’]?\s*$/.test(plain(t)), endsQ = (t) => /\?["”’]?\s*$/.test(plain(t));
const smileBeat = (idx, pages) => /\b(?:smil|grin|laugh|beam|chuckl)/i.test(plain(pages[idx]?.text || ''));
const moodsAt = (meta, j, key) => (meta?.moods || []).filter((m) => m.at === j && keyOf(m.who) === key).sort((p, q) => q.level - p.level);
function exprAt(key, idx, pages = S.pages, meta = S.meta) {   // what this face shows on a page: the latest feeling, else how their last line ended
    let e = null;
    for (let j = idx; j >= 0 && !e; j--) {
        const ms = moodsAt(meta, j, key); if (ms.length) { e = MOOD_EXPR[ms[0].type] || 'neutral'; break; }
        const p = pages[j]; if (p?.kind !== 'say') continue;
        const sk = keyOf(p.who);
        if (sk === key) { e = endsBang(p.text) ? 'excitement' : endsQ(p.text) ? 'curiosity' : 'neutral'; break; }
        if (j === idx) { const sm = moodsAt(meta, j, sk)[0]; const r = sm && (REACT_BY[key]?.[sm.type] || REACT[sm.type]); if (r) { e = MOOD_EXPR[r[0]] || 'neutral'; break; } }   // spoken to with feeling: the listener reacts
    }
    e = e || 'neutral';
    if (key === 'sean' && BOOM_SERIOUS[e] && !smileBeat(idx, pages)) e = BOOM_SERIOUS[e];
    return e;
}
function actPoseFor(key, idx, pages = S.pages, meta = S.meta) {
    const p = pages[idx]; if (!p || p.kind !== 'say' || keyOf(p.who) !== key) return null;
    if (endsBang(p.text) && moodsAt(meta, idx, key).some((m) => ['anger', 'fire', 'menace'].includes(m.type) && m.level >= 2)) return 'shout';
    const fx = (meta?.fx || []).find((f) => f.at === idx); if (fx && ['lightning', 'fire', 'impact'].includes(fx.type)) return 'charge';
    return null;
}
function spriteFor(key, idx = S.page, pages = S.pages, meta = S.meta) {   // one character's picture for a page
    if (!hasSet(key)) return null;
    const look = lookOf(key); const act = actPoseFor(key, idx, pages, meta); const actLook = /^(classic|hero2|kayama|ember)(?:_dmg\d)?$/.test(look || '') ? `${look.replace(/_dmg\d$/, '')}_act` : look === 'casual' && INDEX()[`${key}@casual_act`] ? 'casual_act' : look === 'gaunt' ? 'gaunt_act' : 'act';   // gaunt_act does not exist: gaunt All Might never swaps into his muscle-form poses   // casual_act: Sean's 2026-11-01 casual action set; anyone else in casual keeps the old fallback
    if (act && INDEX()[`${key}@${actLook}`]?.emos?.[act]) { const e = INDEX()[`${key}@${actLook}`]; const stem = e.emos[act]; return { key, look: actLook, stem, src: bigUrl(key, actLook, stem), eyes: e.eyes?.[stem] || [], est: !!e.est?.[stem] }; }
    const entry = entryOf(key, look); const stem = stemOf(entry, exprAt(key, idx, pages, meta)); if (!stem) return null;
    const used = entry === INDEX()[key] ? null : look;
    return { key, look: used, stem, src: bigUrl(key, used, stem), eyes: entry.eyes?.[stem] || [], est: !!entry.est?.[stem] };
}
const eyeMid = (v) => ({ x: (v[0][0] + v[1][0]) / 2, y: (v[0][1] + v[1][1]) / 2, fd: Math.max(.04, Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1])) });
function medFace(entries) {   // the median face over some sets' stems (the estimated sets hold a few wild pairs)
    const pairs = entries.flatMap((e) => Object.values(e?.eyes || {})).filter((v) => v && v.length >= 2).map(eyeMid).filter((f) => f.fd > .05 && f.fd < .16 && f.y > .05 && f.y < .6);
    const med = (arr) => { const a = [...arr].sort((p, q) => p - q); return a[Math.floor(a.length / 2)]; };
    return pairs.length ? { x: med(pairs.map((f) => f.x)), y: med(pairs.map((f) => f.y)), fd: med(pairs.map((f) => f.fd)) } : null;
}
function faceOf(sp) {   // where the face is on the sheet: the eye pair, else this set's median, else the character's over all its sets
    const e = sp?.eyes || []; const own = medFace([entryOf(sp.key, sp.look)]);
    // an estimated pair far off its own set's median is the detector on a button or a fold (2026-10-31: Momo's grief sheet at y .59)
    if (e.length >= 2) { const f = eyeMid(e); if (!sp.est || !own || (Math.abs(f.y - own.y) < .1 && f.fd > own.fd * .6 && f.fd < own.fd * 1.6)) return f; }
    return own || medFace(Object.entries(INDEX()).filter(([k]) => k === sp.key || k.startsWith(sp.key + '@')).map(([, x]) => x)) || { x: .5, y: .2, fd: .08 };
}
// a face crop for the avatars (the script, the telepathy banner, the cut-in): the sheet zoomed so the eyes sit in the box
function avatarHtml(name, idx, cls, zoomMul = 1, pages = S.pages, meta = S.meta) {
    const key = keyOf(name); const sp = key ? spriteFor(key, idx, pages, meta) : null;
    if (!sp) { const src = legacySprite(name); return src ? `<span class="${cls}"><img src="${src}" alt=""></span>` : ''; }
    const f = faceOf(sp); const z = Math.max(2.2, Math.min(4.8, .3 / f.fd)) * zoomMul; const cy = f.y + .045 / zoomMul;
    // the sheet keeps its aspect (height only) and is pulled so the face sits at the box's centre whatever the box's shape (the eye stripe is 68×28)
    return `<span class="${cls} face"><img src="${sp.src}" alt="" style="height:${(z * 100).toFixed(0)}%;--ax:${(-f.x * 100).toFixed(1)}%;--ay:${(-cy * 100).toFixed(1)}%"></span>`;
}
// how big a character's head is on its sheets (median eye spacing over every stem and look): sheets are not shot at one scale
const FD = new Map();
function charFd(key) {
    if (FD.has(key)) return FD.get(key);
    const all = Object.entries(INDEX()).filter(([k]) => k === key || k.startsWith(key + '@') || k.startsWith(key + '_')).flatMap(([, e]) => Object.values(e?.eyes || {}));
    const v = all.filter((p) => p && p.length >= 2).map((p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1])).filter((d) => d > .05 && d < .16).sort((a, b) => a - b);
    const fd = v.length ? v[Math.floor(v.length / 2)] : .082; FD.set(key, fd); return fd;
}
// people without a big set (guests from other stories): SillyTavern's own sprite folders
function legacySprite(name) {
    const sp = S.assets?.sprites; if (!sp) return null; const l = canon(name).toLowerCase();
    const folder = Object.keys(sp).find((k) => k.toLowerCase() === l) || Object.keys(sp).find((k) => k.toLowerCase().startsWith(l) || l.startsWith(k.toLowerCase())); if (!folder) return null;
    const files = sp[folder]; const f = files.find((x) => /^neutral\./i.test(x)) || files[0]; return f ? `/st/characters/${encodeURIComponent(folder)}/${encodeURIComponent(f)}` : null;
}
const folderFor = (name) => { const k = keyOf(name); return k ? `big/${k}` : null; };   // kept for the probe
const spriteSrc = (folder, emotion) => { const k = String(folder).replace(/^big\//, ''); const e = entryOf(k, lookOf(k)); const stem = stemOf(e, emotion); return stem ? bigUrl(k, e === INDEX()[k] ? null : lookOf(k), stem) : null; };

// badges: everything the writer marked up, named (no guessing from the prose)
const MOOD_BADGE = {
    warm: ['☀', 'WARM', 'warm'], blush: ['😳', 'BLUSH', 'blush'], anger: ['💢', 'ANGER', 'fire'], dread: ['😨', 'DREAD', 'sweat'], fire: ['🔥', 'FIRED UP', 'fire'],
    smug: ['😏', 'SMUG', 'proud'], shock: ['⚡', 'SHOCK', 'shock'], sweat: ['💧', 'SWEAT', 'sweat'], laugh: ['😆', 'LAUGH', 'proud'], tear: ['💧', 'TEARS', 'sweat'],
    awe: ['✦', 'AWE', 'shock'], sigh: ['💨', 'SIGH', 'idle'], gloom: ['🌧', 'GLOOM', 'sweat'], proud: ['🦁', 'PROUD', 'proud'], menace: ['👁', 'MENACE', 'fire'],
    love: ['💗', 'LOVE', 'blush'], cryjoy: ['🥹', 'HAPPY TEARS', 'warm'], fear: ['😱', 'FEAR', 'sweat'], think: ['🤔', 'THINKING', 'idle'], tense: ['😬', 'TENSE', 'sweat'],
    joy: ['✨', 'JOY', 'warm'], sad: ['😢', 'SAD', 'sweat'], confused: ['❓', 'CONFUSED', 'idle'],
};
const MOMENT_BADGE = { handhold: ['🤝', 'HAND HELD'], hand: ['🤝', 'HAND HELD'], comfort: ['🫂', 'COMFORT'], gaze: ['👁', 'GAZE'], bedside: ['🛏', 'BEDSIDE'], lean: ['↘', 'LEAN IN'], headlock: ['💪', 'HEADLOCK'], embarrassed: ['😳', 'FLUSTERED'], hug: ['🫂', 'HUG'], embrace: ['🫂', 'EMBRACE'], kiss: ['💋', 'KISS'], forehead: ['💞', 'FOREHEAD'], cheek: ['💞', 'CHEEK'], chin: ['💞', 'CHIN'], cuddle: ['🫂', 'CUDDLE'], carry: ['🏋', 'CARRIED'], piggyback: ['🏋', 'PIGGYBACK'], touch: ['✋', 'TOUCH'], fistbump: ['👊', 'FIST BUMP'], shoulder: ['🤝', 'SHOULDER'], cling: ['🫂', 'CLING'], lift: ['🏋', 'LIFTED'] };
const FX_BADGE = { impact: ['💥', 'IMPACT'], shock: ['⚡', 'SHOCK'], lightning: ['⚡', 'LIGHTNING'], record_scratch: ['💿', 'RECORD SCRATCH'], menacing: ['👁', 'MENACING'], glitch: ['📶', 'GLITCH'], deadpan: ['😑', 'DEADPAN'], speed_lines: ['💨', 'SPEED LINES'], tears: ['💧', 'TEARS'], heart_eyes: ['😍', 'HEART EYES'], fire: ['🔥', 'FIRE'], anger: ['💢', 'ANGER'], gloom: ['🌧', 'GLOOM'], sparkle: ['✨', 'SPARKLE'], blush: ['😳', 'BLUSH'], sweat_drop: ['💧', 'SWEAT DROP'], dizzy: ['💫', 'DIZZY'] };
const KT_BADGE = { 'kt-slam': ['💥', 'SLAM'], 'kt-electric': ['⚡', 'ELECTRIC'], 'kt-fire': ['🔥', 'BLAZING'], 'kt-gold': ['✦', 'RAIJIN GOLD'], 'kt-horror': ['🩸', 'HORROR'], 'kt-blood': ['🩸', 'BLOOD'], 'kt-ice': ['❄', 'ICE'], 'kt-glitch': ['📶', 'GLITCH'], 'kt-epic': ['🌟', 'EPIC'], 'kt-whisper': ['🤫', 'WHISPER'], 'kt-tremble': ['〰', 'TREMBLE'], 'kt-shake': ['💢', 'SHAKE'], 'kt-typed': ['⌨', 'TYPED'], 'kt-tech': ['📡', 'TECH'], 'kt-marker': ['🖊', 'MARKER'], 'kt-script': ['✒', 'HANDWRITTEN'], 'kt-strike': ['✖', 'STRUCK OUT'], 'kt-scatter': ['✴', 'SCATTER'], 'kt-huge': ['📢', 'HUGE'], 'kt-xxl': ['📢', 'HUGE'] };
const WEATHER_BADGE = { rain: ['🌧', 'RAIN'], storm: ['⛈', 'STORM'], snow: ['❄', 'SNOW'], fog: ['🌫', 'FOG'], wind: ['🌬', 'WIND'], clear: ['☀', 'CLEAR SKIES'], night: ['🌙', 'NIGHT'] };
// what the story's state adds on a page: scene cuts, fights, weather, the milestone, outfit changes, the song, the phone, memories
function storyBadgesAt(idx, pages = S.pages, meta = S.meta) {
    const out = []; const m = S.messages[S.cur]; const last = idx === pages.length - 1;
    const cut = (meta?.scenes || []).find((s) => s.bg && s.at === idx && idx > 0); if (cut) out.push({ icon: '🎬', text: `SCENE · ${titleCase(cut.bg).toUpperCase()}`, cls: 'b-scene' });
    for (const f of (meta?.fights || []).filter((f) => f.at === idx)) out.push({ icon: '⚔', text: `${f.name ? f.name.toUpperCase() : 'FIGHT'}${f.vs ? ` · ${canon(f.who).toUpperCase()} VS ${canon(f.vs).toUpperCase()}` : ''}${f.outcome && f.outcome !== 'none' ? ` · ${f.outcome.toUpperCase()}` : ''}`, cls: 'b-fight' });
    for (const w of (meta?.weather || []).filter((w) => w.at === idx)) { const b = WEATHER_BADGE[w.type] || ['🌦', w.type.toUpperCase()]; out.push({ icon: b[0], text: b[1], cls: 'b-scene' }); }
    if (idx === 0 && m?.is_user && meta?.song) out.push({ icon: '🎵', text: `${meta.song.title}${meta.song.artist ? ' · ' + meta.song.artist : ''}`.toUpperCase(), cls: 'b-gold' });
    if (idx === 0 && !m?.is_user && S.cur === S.messages.length - 1 && recallItems().length) out.push({ icon: '🧠', text: `${recallItems().length} MEMORIES RECALLED`, cls: 'b-thought' });
    if (idx === 0 && S.outfitChanges?.length && pages === S.pages) for (const c of S.outfitChanges) out.push({ icon: '👔', text: `${c.name.toUpperCase()} · ${c.outfit.toUpperCase()}`, cls: 'b-scene' });
    if (last && meta?.hudFields?.milestone) out.push({ icon: '★', text: `MILESTONE · ${meta.hudFields.milestone}`.toUpperCase().slice(0, 48), cls: 'b-gold' });
    if (last && m?.phone?.feed && pages === S.pages) { const t = hashTag(String(m.phone.feed.tag || '')); out.push({ icon: '📱', text: `HERONET${t ? ' · ' + t : ''}`.toUpperCase().slice(0, 48), cls: 'b-thought' }); }
    return out;
}
function analyzeBeat(idx = S.page, pages = S.pages, meta = S.meta) {
    const p = pages?.[idx]; if (!p) return { delivery: 'normal', badges: [], cutin: null };
    const raw = p.text || '', txt = plain(raw);
    const cues = extractCues(raw);
    const kts = [...new Set([...raw.matchAll(/kt-[a-z0-9-]+/gi)].map((m) => m[0].toLowerCase()))];
    const speaker = p.kind === 'say' ? keyOf(p.who) : null;
    const moodHere = (meta?.moods || []).filter((m) => m.at === idx).sort((a, b) => (keyOf(a.who) === speaker ? -1 : 1) || b.level - a.level)[0] || null;
    const mood = moodHere || (speaker ? [...(meta?.moods || [])].reverse().find((m) => m.at <= idx && m.at >= idx - 1 && keyOf(m.who) === speaker) : null) || null;
    const moment = (meta?.moments || []).find((m) => m.at === idx) || null;
    const fx = (meta?.fx || []).find((f) => f.at === idx) || null;
    let delivery = 'normal';
    if (p.kind === 'callout') delivery = 'callout';
    else if (cues.some((c) => /whisper|soft|quiet|gentle|shush/.test(c)) || kts.includes('kt-whisper')) delivery = 'whisper';
    else if (cues.some((c) => /hot|loud|angry|furious|shout|fired/.test(c)) || kts.some((k) => /kt-shout|kt-fire|kt-shake|kt-slam|kt-xl|kt-xxl|kt-huge/.test(k)) || (mood && ['anger', 'fire', 'menace', 'shock'].includes(mood.type) && mood.level >= 2) || (p.kind === 'say' && /\b[A-Z]{3,}\b/.test(txt) && txt.includes('!'))) delivery = 'shout';
    else if (p.kind !== 'say' && /<thought>|\*[^*]+\*/.test(raw)) delivery = 'thought';

    const badges = [];
    if (delivery === 'shout') badges.push({ icon: '💥', text: 'HIGH IMPACT', cls: 'b-shout' });
    else if (delivery === 'whisper') badges.push({ icon: '🤫', text: 'WHISPER', cls: 'b-whisper' });
    else if (delivery === 'thought') badges.push({ icon: '💭', text: 'INNER VOICE', cls: 'b-thought' });
    else if (delivery === 'callout') badges.push({ icon: '📡', text: 'TACTICAL FEED', cls: 'b-gold' });
    if (mood) { const b = MOOD_BADGE[mood.type] || ['✦', mood.type.toUpperCase(), 'warm']; badges.push({ icon: b[0], text: `${keyOf(mood.who) === speaker ? '' : canon(mood.who).toUpperCase() + ' · '}${b[1]}${mood.level > 1 ? ` LV.${mood.level}` : ''}`, cls: `b-${b[2]}` }); }
    if (moment) { const b = MOMENT_BADGE[moment.type] || ['⚡', moment.type.replace(/_/g, ' ').toUpperCase()]; badges.push({ icon: b[0], text: `${b[1]}${moment.who && keyOf(moment.who) !== speaker ? ' · ' + canon(moment.who).toUpperCase() : ''}`, cls: 'b-moment' }); }
    if (fx) { const b = FX_BADGE[fx.type] || ['✦', fx.type.replace(/_/g, ' ').toUpperCase()]; badges.push({ icon: b[0], text: `${b[1]}${fx.text ? ' · ' + fx.text.toUpperCase().slice(0, 18) : ''}`, cls: 'b-gold' }); }
    for (const k of kts) if (KT_BADGE[k] && !badges.some((b) => b.text === KT_BADGE[k][1])) { badges.push({ icon: KT_BADGE[k][0], text: KT_BADGE[k][1], cls: 'b-kinetic' }); break; }
    badges.push(...storyBadgesAt(idx, pages, meta));
    if (!badges.length && raw.includes('<thought>')) badges.push({ icon: '💭', text: 'THOUGHT', cls: 'b-thought' });

    const focusKey = speaker || (moment?.who && keyOf(moment.who)) || (mood?.who && keyOf(mood.who)) || stageCast(idx, pages, meta)[0]?.key || null;
    const focusWho = focusKey ? ROSTER[focusKey][0] : (p.kind === 'say' ? canon(p.who) : 'Narrator');
    const focusTag = badges[0] ? `${badges[0].icon} ${badges[0].text}` : (p.kind === 'say' ? 'VOICE' : 'STAGE BEAT');
    const focusSub = badges[1] ? `${badges[1].icon} ${badges[1].text}` : (speaker ? 'DIRECT DELIVERY' : 'SCENE FOCUS');
    const cutin = { who: focusWho, color: focusKey ? ROSTER[focusKey][1] : '#7fb7ff', ava: focusKey ? avatarHtml(focusWho, idx, 'ci-eyes', 1.3, pages, meta) : '', tag: focusTag, sub: focusSub, delivery };
    return { delivery, badges: badges.slice(0, 4), cutin, mood, moment, fx };
}
function actorStageState(w, idx = S.page) {   // the floating badge on each actor: their feeling, their moment, their wounds, their turn
    const key = w.key;
    const m = [...(S.meta?.moods || [])].reverse().find((x) => x.at <= idx && x.at >= idx - 1 && keyOf(x.who) === key);
    if (m) { const b = MOOD_BADGE[m.type] || ['✦', m.type.toUpperCase(), 'warm']; return { icon: b[0], label: `${b[1]}${m.level > 1 ? ` LV.${m.level}` : ''}`, react: w.speaking && b[2] === 'fire' ? 'shout' : b[2] }; }
    const mom = (S.meta?.moments || []).find((x) => Math.abs(x.at - idx) <= 1 && keyOf(x.who) === key);
    if (mom) { const b = MOMENT_BADGE[mom.type] || ['⚡', mom.type.toUpperCase()]; return { icon: b[0], label: b[1], react: 'blush' }; }
    const lv = damageOf(key); if (lv) return { icon: '🩹', label: `HURT LV.${lv}`, react: 'sweat' };
    if (w.speaking) {
        const b = analyzeBeat(idx);
        if (b.delivery === 'shout') return { icon: '💥', label: 'FIRED UP', react: 'shout' };
        if (b.delivery === 'whisper') return { icon: '🤫', label: 'WHISPER', react: 'whisper' };
        return { icon: '◆', label: 'SPEAKING', react: 'speaking' };
    }
    if (extractMinds(S.meta).some((x) => keyOf(x.who) === key)) return { icon: '💭', label: 'THINKING', react: 'idle' };
    return { icon: '◇', label: 'LISTENING', react: 'idle' };
}
// who stands in the frame on a page (VN-FX 1.126): the speaker, whoever the page names, a moment's partner, then only people
// seen in the last two beats; nobody is added to make up the numbers, and an empty page keeps whoever was up
// names are matched as the story writes them, capitalised ("Twice" the villain, not "knocked twice"); short tags also in caps (AFO)
const NAME_RE = new Map(); for (const [k, [label, , names]] of Object.entries(ROSTER)) { const forms = new Set(); for (const n of [label, ...names]) { if (n.length < 3) continue; forms.add(n.replace(/(^|[\s-])([a-z])/g, (m, pre, c) => pre + c.toUpperCase())); if (n.length <= 4) forms.add(n.toUpperCase()); } NAME_RE.set(k, new RegExp(`\\b(?:${[...forms].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`)); }
function namedOn(text) { const t = plain(text || ''); if (!t) return []; const hits = []; for (const [k, re] of NAME_RE) { if (!hasSet(k)) continue; const m = t.match(re); if (m) hits.push([m.index, k]); } return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]); }
const SLOTS = { 1: [50], 2: [28, 72], 3: [22, 50, 78] };
function stageCast(idx = S.page, pages = S.pages, meta = S.meta) {
    const p = pages[idx]; const speaker = p?.kind === 'say' ? keyOf(p.who) : null;
    const out = []; const add = (k) => { if (k && hasSet(k) && !out.includes(k) && out.length < 3) out.push(k); };
    add(speaker); namedOn(p?.text).forEach(add);
    const mm = (meta?.moments || []).find((m) => m.at === idx); if (mm) add(keyOf(mm.who));
    // people seen in the last two beats stay while there is room: whoever stood on those pages (remembered per page, computed on demand)
    const live = pages === S.pages && idx === S.page; const hist = pages === S.pages ? (S.stageHist ||= {}) : null;
    for (let j = idx - 1; j >= Math.max(0, idx - 2) && out.length < 3; j--) { const q = pages[j]; if (q?.kind === 'say') add(keyOf(q.who)); namedOn(q?.text).forEach(add); (hist && (hist[j] || (hist[j] = stageCast(j, pages, meta).map((c) => c.key))) || []).forEach(add); }
    // a pronoun on the page is whoever of that kind was last on stage ("takes her hand" with Momo up keeps Momo up)
    const recent = [...(live ? S.lastStage || [] : []), ...(S.seedStage || [])]; const fem = new Set(S.cast?.female || []);
    const t = plain(p?.text || ''); if (/(?:she|her|hers)/i.test(t)) add(recent.find((k) => fem.has(k))); if (/(?:he|him|his)/i.test(t)) add(recent.find((k) => !fem.has(k)));   // the writer narrates Sean in the third person too
    if (idx <= 1) (S.seedStage || []).forEach(add);   // the reply opens with whoever ended the last one
    let list = out.length ? out : (live ? S.lastStage || [] : []);
    const order = S.stageOrder || [];
    list = [...list].sort((a, b) => (a === 'sean' ? -1 : b === 'sean' ? 1 : ((order.indexOf(a) + 1) || 99) - ((order.indexOf(b) + 1) || 99)));
    if (hist) hist[idx] = list; if (live) { S.lastStage = list; S.stageOrder = [...new Set([...order, ...list])]; }
    let xs = SLOTS[list.length] || [50]; if (mm && list.length === 2) xs = [38, 62];   // a moment between two: they close the distance
    return list.map((k, i) => ({ key: k, name: ROSTER[k][0], speaking: k === speaker, x: xs[i], sprite: spriteFor(k, idx, pages, meta) })).filter((c) => c.sprite);
}
function seedStage(i) {   // who stood on the stage when the previous reply ended
    for (let k = i - 1; k >= Math.max(0, i - 3); k--) {
        const m = S.messages[k]; if (!m || m.is_user) continue; const { pages } = parse(m.mes); const out = [];
        for (let j = pages.length - 1; j >= 0 && out.length < 3; j--) { const q = pages[j]; for (const kk of [q.kind === 'say' ? keyOf(q.who) : null, ...namedOn(q.text)]) if (kk && hasSet(kk) && !out.includes(kk) && out.length < 3) out.push(kk); }
        if (out.length) return out;
    }
    return [];
}
// where the sheet's drawing starts (the top of the hair), measured once per image on a small canvas: the badges hang just above it
const HEAD = new Map();
function headOf(src, cb) {
    if (HEAD.has(src)) { const v = HEAD.get(src); if (v != null) cb(v); return; }
    HEAD.set(src, null); const im = new Image(); im.decoding = 'async';
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data; let row = 64; for (let y = 0; y < 64 && row === 64; y++) for (let xx = 0; xx < 64; xx++) if (d[(y * 64 + xx) * 4 + 3] > 40) { row = y; break; } const v = row / 64; HEAD.set(src, v); cb(v); } catch { HEAD.set(src, .05); cb(.05); } };
    im.onerror = () => { HEAD.set(src, .05); cb(.05); }; im.src = src;
}
function setFace(holder, src) {   // crossfade the expression: the new face loads under, then swaps on top
    const [top, under] = [holder.querySelector('img:not(.under)'), holder.querySelector('img.under')];
    if (!top) { const img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; img.src = src; holder.appendChild(img); const u = document.createElement('img'); u.className = 'under'; u.alt = ''; holder.appendChild(u); return; }
    if (top.getAttribute('src') === src) return;
    under.onload = () => { under.classList.remove('under'); top.classList.add('under'); under.onload = null; };
    under.src = src;
}
// the eye glow the SillyTavern stage shades in WebGL: Sean's and Juri's gold at full, the main cast's catchlight softer
const RED = ['255,98,40', .8];   // Sean in his redesigned costume (the Kayama set, 2026-11-01): red-orange eyes and sparks
const GLOW = { sean: ['255,210,63', .75], juri: ['255,210,63', .75], mirko: ['255,107,122', .28], momo: ['255,133,199', .22], midnight: ['235,122,245', .32] };
function setEyes(holder, w) {
    holder.querySelectorAll('.eye').forEach((e) => e.remove()); const g = w.key === 'sean' && /sean_(kayama|casual)/.test(w.sprite?.src || '') ? RED : GLOW[w.key]; if (!g) return;   // sean_casual: the 2026-11-01 set has the Kayama eyes
    for (const [x, y, ew] of w.sprite.eyes || []) { const e = document.createElement('i'); e.className = 'eye'; e.style.left = `${(x * 100).toFixed(2)}%`; e.style.top = `${(y * 100).toFixed(2)}%`; e.style.setProperty('--w', `${(Math.max(ew || .02, .015) * 220).toFixed(1)}%`); e.style.setProperty('--c', g[0]); e.style.setProperty('--k', g[1]); holder.appendChild(e); }
}
function renderCast() {
    const want = stageCast();
    const el = $('#cast'); el.dataset.n = String(want.length);
    for (const a of [...el.children]) if (!want.some((w) => w.key === a.dataset.key)) { a.classList.add('leave'); setTimeout(() => a.remove(), 420); }
    want.forEach((w) => {
        let a = [...el.children].find((x) => x.dataset.key === w.key && !x.classList.contains('leave'));
        if (!a) { a = document.createElement('div'); a.className = 'actor enter'; a.dataset.key = w.key; a.dataset.name = w.name; a.style.setProperty('--x', `${w.x}%`); a.innerHTML = '<div class="sprite"></div>'; el.appendChild(a); requestAnimationFrame(() => requestAnimationFrame(() => a.classList.remove('enter'))); }
        a.style.setProperty('--x', `${w.x}%`); a.style.setProperty('--actor-c', ROSTER[w.key][1]);
        const holder = a.querySelector('.sprite'); setFace(holder, w.sprite.src); setEyes(holder, w);
        a.dataset.look = w.sprite.look || 'hero'; a.classList.toggle('hurt', damageOf(w.key) > 0);
        a.classList.toggle('speaking', w.speaking);
        a.classList.toggle('dimmed', !w.speaking && want.length > 1 && want.some((x) => x.speaking));
        const st = actorStageState(w, S.page); a.dataset.react = st.react;
        let badge = a.querySelector('.actor-badge');
        if (!badge) { badge = document.createElement('div'); badge.className = 'actor-badge'; a.appendChild(badge); }
        badge.innerHTML = `<span class="ab-ic">${st.icon}</span><span class="ab-who">${esc(w.name)}</span><span class="ab-lbl">${esc(st.label)}</span>`;
    });
    // the sheets are placed by the face, not the feet: the eye line sits at the same height whatever the dialogue deck does
    // below it, and the sheet is zoomed so a character fills the frame (lower body behind the deck, as a VN stages it)
    const fw = $('#frame').clientWidth, fh = $('#frame').clientHeight; const z = { 1: 1.14, 2: .94, 3: .8 }[want.length] || .8;
    const sw = Math.round(Math.min(fw * z, fh * 1.08)); const eyeAt = fh * (want.length === 1 ? .40 : .42);
    for (const w of want) { const a = [...el.children].find((x) => x.dataset.key === w.key); if (!a) continue; const f = faceOf(w.sprite);
        const swi = Math.min(Math.round(fw * 1.35), Math.round(sw * Math.max(.8, Math.min(1.45, .082 / charFd(w.key)))));   // heads the same size: a full-body sheet (Sean) is enlarged to match a close crop (Momo)
        a.style.setProperty('--sw', `${swi}px`); a.style.setProperty('--fy', String(f.y)); a.style.setProperty('--top', `${Math.round(eyeAt - f.y * swi)}px`); if (!a.style.getPropertyValue('--head')) a.style.setProperty('--head', String(Math.max(0, f.y - .2))); headOf(w.sprite.src, (h) => a.style.setProperty('--head', String(h))); }
    // the camera leans toward the speaker's side
    const sp = want.find((w) => w.speaking); $('#frame').dataset.cam = sp ? (sp.x < 45 ? 'left' : sp.x > 55 ? 'right' : 'center') : 'center';
    $('#sub').style.bottom = '';
    if (S.rig) S.rig.update(want.map((w) => ({ key: w.key, sprite: w.sprite, speaking: w.speaking, react: [...$('#cast').children].find((a) => a.dataset.key === w.key)?.dataset.react, flash: damageOf(w.key) > (S.rigDmg?.[w.key] || 0) })));
    S.rigDmg = Object.fromEntries(want.map((w) => [w.key, damageOf(w.key)]));
    if (S.ov) S.ov.update(want.map((w) => ({ key: w.key, speaking: w.speaking, react: [...$('#cast').children].find((a) => a.dataset.key === w.key)?.dataset.react, expr: exprAt(w.key, S.page), src: w.sprite.src, face: faceOf(w.sprite) })));
}
function syncOverlayScene() {
    if (!S.ov?.setScene) return;
    const w = $('#fx .weather')?.dataset?.type || null;
    const where = ($('#where')?.textContent || S.scene?.label || S.hud?.where || '').trim();
    const time = $('#frame')?.dataset?.time || 'day';
    S.ov.setScene({ where, time, weather: w });
}
// the weather the writer sets (<weather type="rain"/>) stays over the frame for the rest of the reply
function renderWeather() {
    const w = [...(S.meta?.weather || [])].reverse().find((x) => x.at <= S.page); const fx = $('#fx');
    const cur = fx.querySelector('.weather'); const type = w && ['rain', 'storm', 'snow', 'fog'].includes(w.type) ? w.type : null;
    sfx.weather(type);
    if (cur && cur.dataset.type === type) { syncOverlayScene(); return; }
    if (cur) cur.remove();
    if (type) { const d = document.createElement('div'); d.className = `weather ${type}`; d.dataset.type = type; fx.appendChild(d); }
    syncOverlayScene();
}
function updateTimeGrade(hint) {
    const t = String(hint || '').toLowerCase();
    const g = /night|midnight|late|2[1-3]:|0[0-4]:/.test(t) ? 'night' : /dusk|sunset|evening|twilight|1[7-9]:|20:/.test(t) ? 'dusk' : /morning|dawn|sunrise/.test(t) ? 'morning' : 'day';
    $('#frame').dataset.time = g;
}
function renderScene() {   // the plate for this page: the reply's <scene> cuts land where the writer put them
    const sc = sceneAt(S.cur, S.page); const file = sc ? resolveBg(sc.slug) : null; const label = sc ? titleCase(sc.slug) + (sc.time ? ` · ${sc.time}` : '') : '';
    // an ultimate move's plate (ult.mjs) holds for its page and the next, then the scene comes back
    const u = S.ult && S.ult.cur === S.cur && S.page >= S.ult.at && S.page <= S.ult.at + 1 ? S.ult : null;
    const src = u ? `/ult/${encodeURIComponent(u.plate)}` : file ? `/st/backgrounds/${encodeURIComponent(file)}` : (S.scene.src || null);
    if (src && src !== S.scene.src) {
        const [a, b] = [$('#plate-a'), $('#plate-b')]; const on = a.classList.contains('on') ? b : a, off = on === a ? b : a;
        on.style.backgroundImage = `url("${src}")`; on.classList.add('on'); off.classList.remove('on');
        S.scene.src = src;
    }
    if (file && file !== S.scene.file) {
        if (S.scene.file) S.lastStage = null;   // a cut empties the stage until the page names someone
        S.scene.file = file;
    }
    S.scene.label = label || S.scene.label;
    const cuts = (S.meta?.scenes || []).filter((x) => x.bg); const lastCut = cuts[cuts.length - 1];
    $('#where').textContent = lastCut && lastCut.at > S.page ? (S.scene.label || S.hud?.where || '') : (S.hud?.where || S.scene.label || '');
    updateTimeGrade((sc?.time || '') + ' ' + (S.hud?.when || ''));
    syncOverlayScene();
}
function renderBar() {   // day · time and the place come from the latest HUD; the scene label stands in until one exists
    let h = null; for (let k = S.cur; k >= 0 && !h; k--) { const m = S.messages[k]; if (m && !m.is_user) { const f = hudFields((m.mes.match(/<hud\b[^>]*>([\s\S]*?)<\/hud>/i) || [])[1] || ''); if (f.when || f.where) h = f; } }
    S.hud = h;
    $('#day').textContent = h?.when || 'The episode';
    updateTimeGrade((h?.when || '') + ' ' + (S.scene.label || ''));
    syncOverlayScene();
    const m = S.messages[S.cur]; $('#take').textContent = m && !m.is_user ? (m.swipes > 1 ? `Take ${m.swipe_id + 1} / ${m.swipes}` : 'Take 1') : '';
    let latest = $('#btn-latest'); if (!latest) { latest = document.createElement('button'); latest.id = 'btn-latest'; latest.className = 'chip'; latest.type = 'button'; latest.textContent = 'Latest ›'; latest.onclick = () => { setMode('play'); show(S.messages.length - 1, 0); }; $('#scrub-row').appendChild(latest); }
    latest.hidden = S.cur >= S.messages.length - 1;
    document.dispatchEvent(new CustomEvent('vnp:bar'));   // extras.mjs corrects the day from the story clock
    const n = recallItems().length; const chip = $('#btn-recall'); chip.hidden = !n; chip.textContent = `${n} recalled`;
    const posts = Array.isArray(m?.phone?.feed) ? m.phone.feed : m?.phone?.feed?.posts; const pc = $('#btn-phone'); pc.hidden = !posts?.length; if (posts?.length) pc.querySelector('span').textContent = String(posts.length);   // this message moved HeroNet: its post count
    // the song named in the user's latest line stays "now playing" on the frame until the next one
    let song = null; for (let k = S.cur; k >= Math.max(0, S.cur - 3) && !song; k--) { const mm = S.messages[k]; if (mm?.is_user) { const s = mm.mes.match(SONG); if (s) song = s[1]; } }
    const np = $('#nowplaying'); np.hidden = !song; if (song) np.querySelector('span').textContent = song;
}
const recallItems = () => String(S.recall || '').split('\n').map((l) => l.replace(/^[\s*•\-\d.)]+/, '').trim()).filter((l) => l.length > 12);

// ---------- effects (<fx type="…"/>) ----------
const EFFECT = {
    impact: { shake: true, flash: true, lines: true }, shock: { flash: true, zoom: true, color: 'rgba(255,255,255,.35)' }, speed_lines: { lines: true },
    anger: { color: 'rgba(255,60,60,.55)', shake: true }, fire: { color: 'rgba(255,120,30,.55)', sparks: true }, heart_eyes: { color: 'rgba(255,40,140,.45)', sparks: true },
    blush: { color: 'rgba(255,120,170,.35)' }, tears: { color: 'rgba(80,140,255,.4)' }, gloom: { color: 'rgba(0,0,0,.65)' }, sparkle: { sparks: true, color: 'rgba(200,220,255,.25)' },
    sweat_drop: { color: 'rgba(120,180,255,.25)' }, dizzy: { wobble: true, color: 'rgba(200,120,255,.3)' }, deadpan: { color: 'rgba(0,0,0,.35)' },
    // 2026-11-01: these used to fall through to a faint white vignette
    lightning: { flash: true, shake: true, lines: true, ring: '#ffe27a', pops: 4 }, thunder: { flash: true, shake: true, ring: '#dfe8ff' },
    explosion: { flash: true, heavy: true, ring: '#ff8a1f', pops: 8, color: 'rgba(255,120,30,.45)' }, awakening: { sparks: true, ring: '#ffd23f', color: 'rgba(255,210,63,.35)' },
    menacing: { zoom: true, color: 'rgba(40,0,60,.55)' }, ultimate: {},
};
function playFx(cue) {
    const e = EFFECT[cue.type] || { color: 'rgba(255,255,255,.25)' }; const fx = $('#fx'); const frame = $('#frame');
    const add = (cls, c) => { const d = document.createElement('div'); d.className = cls; if (c) d.style.setProperty('--c', c); fx.appendChild(d); setTimeout(() => d.remove(), 2000); };
    const red = /^(kayama|casual)/.test(lookOf('sean') || '') && (cue.type === 'lightning' || cue.type === 'awakening');   // his lightning is red-orange in the new costume
    if (e.ring) ult.ring(red ? '#ff5a1f' : e.ring); if (e.pops) ult.pops(red ? '#ff5a1f' : e.ring || '#ffffff', e.pops); if (e.heavy) ult.shake(true);
    if (e.flash) add('flash'); if (e.lines) add('lines'); if (e.sparks) add('sparks'); if (e.color || cue.color) add('vig', cue.color || e.color);
    if (cue.text) { const t = document.createElement('div'); t.className = 'text'; t.textContent = cue.text; if (cue.color) t.style.setProperty('--c', cue.color); fx.appendChild(t); setTimeout(() => t.remove(), 2000); }
    for (const k of ['shake', 'zoom', 'wobble']) if (e[k]) { frame.classList.remove(k); void frame.offsetWidth; frame.classList.add(k); setTimeout(() => frame.classList.remove(k), k === 'wobble' ? 1300 : 600); }
    if (S.ov?.moodScene) {
        if (cue.type === 'heart_eyes' || cue.type === 'blush') S.ov.moodScene('romance', { ms: 4600 });
        else if (cue.type === 'sweat_drop' || cue.type === 'dizzy' || cue.type === 'deadpan') S.ov.moodScene('fluster', { ms: 4200, deadpan: cue.type !== 'dizzy' });
        else if (cue.type === 'gloom' || cue.type === 'tears') S.ov.moodScene('dread', { ms: 4600 });
        else if (cue.type === 'anger' || cue.type === 'fire' || cue.type === 'impact' || cue.type === 'shock') S.ov.moodScene('tension', { ms: 4200 });
        else if (cue.type === 'sparkle') S.ov.moodScene('epiphany', { ms: 4400 });
    }
}
function fxForPage() {
    const key = (t) => `${S.cur}:${S.messages[S.cur]?.swipe_id ?? 0}:${S.page}:${t}`;
    for (const cue of (S.meta?.fx || []).filter((f) => f.at === S.page)) { if (S.played.has(key(cue.type))) continue; S.played.add(key(cue.type)); playFx(cue); sfx.fx(cue.type, cue.text); }
    if (analyzeBeat(S.page).delivery === 'shout' && !S.played.has(key('shout'))) { S.played.add(key('shout')); playFx({ type: 'speed_lines', color: 'rgba(255, 210, 63, .22)' }); }
    // sound effects from the page's own marks (once per take, like the visual fx): the writer's vb-sfx onomatopoeia, a scene cut, a fight beat, texts on the phone
    if (!S.played.has(key('sfx'))) {
        S.played.add(key('sfx')); const pg = S.pages[S.page]; const fxHere = (S.meta?.fx || []).some((f) => f.at === S.page);
        for (const w of sfx.wordsOn(pg?.text).slice(0, 2)) sfx.word(w);
        if (S.page > 0 && (S.meta?.scenes || []).some((s) => s.at === S.page)) sfx.event('scene');
        if (!fxHere && (S.meta?.fights || []).some((f) => f.at === S.page)) sfx.event('fight');
        if (S.page === 0 && S.messages[S.cur]?.phone && !S.messages[S.cur]?.is_user) sfx.event('phone');
    }
    renderWeather();
}

// ---------- voices ----------
function voiceFor(name) {
    const c = S.cast; const n = canon(name); const l = n.toLowerCase(); const k = keyOf(name);
    const find = (o) => o[n] || o[name] || o[Object.keys(o).find((x) => x.toLowerCase() === l || x.toLowerCase() === String(name).toLowerCase()) || ''];
    let ref = find(c.voices); if (!ref) ref = (k && c.female.includes(k)) || c.female.includes(l) ? c.voices.Narrator : c.male;
    return { ref: ref.replace(/^ref:/, ''), instruction: find(c.directions) || c.any };
}
const pageKey = (p) => p.who + '|' + plain(p.text);
function fetchAudio(page) {
    const key = pageKey(page); if (S.cache.has(key)) return S.cache.get(key);
    const job = (async () => {
        const text = plain(page.text); if (!text) throw new Error('empty');
        // the PC renders and keeps every line (voices.mjs: Sean's lines sung when known, else the cast clone + direction); the phone only fetches
        const r = await fetch('/api/voice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ who: page.who, kind: page.kind, text: page.text }), signal: AbortSignal.timeout(180000) });
        if (!r.ok) throw new Error('voice ' + r.status);
        return URL.createObjectURL(await r.blob());
    })();
    job.then(() => { S.ready.add(key); onReady(); }).catch(() => S.cache.delete(key));
    S.cache.set(key, job); return job;
}
function prefetchAll(pages) {   // three lanes: Breeze batches requests that arrive together
    if (!S.voice || !S.cast) return;
    let i = 0; const lane = async () => { while (i < pages.length) { const p = pages[i++]; try { await fetchAudio(p); } catch { /* the line is shown, not spoken */ } } };
    S.prefetching = Promise.all([lane(), lane(), lane()]);
}
function prefetchStream(pages) {   // while the reply streams: every finished line goes to Breeze at once, two at a time
    if (!S.voice || !S.cast) return;
    for (const p of pages) { if (p.open) continue; const k = pageKey(p); if (S.streamFetched.has(k) || S.cache.has(k)) continue; if ([...S.streamFetched].filter((x) => !S.ready.has(x)).length >= 2) break; S.streamFetched.add(k); fetchAudio(p).catch(() => {}); }
}
function readyCount() { return S.pages.filter((p) => S.ready.has(pageKey(p))).length; }
async function speak(page) {
    const my = ++S.playKey; stopAudio(); clearTimeout(S.autoTimer);
    if (!page) return;
    // your own message: only what Sean says (in quotes) is voiced; the action around it is read, not narrated (VN-FX never read the user's input aloud)
    const silent = (pg) => S.messages[S.cur]?.is_user && pg.kind !== 'say';
    if (!S.voice || !S.cast || silent(page)) { if (S.auto) S.autoTimer = setTimeout(nextPage, Math.min(9000, 1500 + plain(page.text).length * 45)); return; }
    const next = S.pages[S.page + 1]; if (next && !silent(next)) fetchAudio(next).catch(() => {});
    let url; try { url = await fetchAudio(page); } catch { if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 1500 + plain(page.text).length * 45); return; }
    if (my !== S.playKey) return;
    const a = S.mix ? mixAudio() : new Audio(); a.src = url; S.audio = a;
    $('#sub').classList.add('voicing'); S.rig?.talking(true);
    const done = () => { $('#sub').classList.remove('voicing'); S.rig?.talking(false); if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 400); };
    a.onended = done; a.onerror = done;
    Promise.resolve(a.play()).catch(() => { $('#sub').classList.remove('voicing'); S.rig?.talking(false); });
}
let mixCtx = null;
function mixContext() {
    if (mixCtx) return mixCtx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not supported */ }
    mixCtx = new AC(); const unlock = () => { if (mixCtx.state !== 'running') mixCtx.resume().catch(() => {}); };
    document.addEventListener('pointerdown', unlock, { capture: true, passive: true }); return mixCtx;
}
function mixAudio() {   // a drop-in for the <audio> calls below: src, play, pause, onended, onerror
    const a = { src: '', onended: null, onerror: null, node: null, el: null, gen: 0 };
    a.pause = () => { a.gen++; try { a.node?.stop(); } catch { /* already stopped */ } a.node = null; a.el?.pause(); };
    a.play = async () => {
        a.pause(); const g = a.gen, ctx = mixContext();
        try {
            if (!ctx) throw new Error('no Web Audio');
            if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
            if (ctx.state !== 'running') throw new Error('Web Audio locked');
            const buf = await ctx.decodeAudioData(await (await fetch(a.src)).arrayBuffer()); if (g !== a.gen) return;
            const n = ctx.createBufferSource(); n.buffer = buf; n.connect(ctx.destination); n.onended = () => { if (a.node === n) { a.node = null; a.onended?.(); } }; a.node = n; n.start();
        } catch {
            if (g !== a.gen) return;
            a.el ||= new Audio(); a.el.onended = () => a.onended?.(); a.el.onerror = () => a.onerror?.(); a.el.src = a.src; return a.el.play();
        }
    };
    return a;
}
function stopAudio() { $('#sub')?.classList.remove('voicing'); S.rig?.talking(false); if (S.audio) { S.audio.pause(); S.audio = null; } }

// ---------- modes & rendering ----------
function setMode(mode) {
    S.mode = mode;
    $('#script').hidden = mode === 'play';
    $('#frame').classList.toggle('dim', mode !== 'play');
    $('#btn-read').setAttribute('aria-pressed', String(mode === 'read'));
    $('#btn-resume').hidden = mode !== 'read';
    if (mode !== 'play') { stopAudio(); clearTimeout(S.autoTimer); sfx.weather(null); }
}
function show(i, page = 0, { push = true } = {}) {
    const m = S.messages[i]; if (!m) return;
    // a new take (or an edit) lands in the same slot: a different reply for the bar, HUD and ticks (2026-10-29: the counter
    // stayed on "Take 1" after a regenerate until the app was reopened)
    const shownKey = `${i}:${m.swipe_id ?? 0}:${m.swipes ?? 1}:${String(m.mes || '').length}`;
    const changed = i !== S.cur || shownKey !== S.shownKey; S.shownKey = shownKey;
    if (changed || S.stageHistKey !== `${i}:${m.swipe_id ?? 0}`) { S.stageHist = {}; S.stageHistKey = `${i}:${m.swipe_id ?? 0}`; }
    if (changed) { S.mindWho = null; S.seedStage = seedStage(i); S.lastStage = null; S.ult = null; }
    S.cur = i; const { pages, meta } = parse(m.mes, { user: m.is_user }); S.pages = pages; S.meta = meta;
    S.page = Math.max(0, Math.min(page, Math.max(0, pages.length - 1)));
    try {   // the outfit tracker with VN-FX's own pins; what changed since the previous reply becomes a badge on its first page
        S.outfit = outfitState({ chat: S.messages, upto: i, place: S.scene.label, settings: S.vnfx })?.state || null;
        if (changed) { const prev = i > 0 ? outfitState({ chat: S.messages, upto: i - 1, place: S.scene.label, settings: S.vnfx })?.state || {} : {}; S.outfitChanges = Object.entries(S.outfit || {}).filter(([k, v]) => prev[k] && prev[k] !== v && ROSTER[k]).map(([k, v]) => ({ key: k, name: ROSTER[k][0], outfit: v })); }
    } catch { S.outfit = null; }
    if (changed) { renderBar(); renderHud(); renderScript(); renderScrubTicks(); }
    renderScene(); renderPage();
    if (push) history.pushState({ cur: i, page: S.page }, '');
}
function renderScrubTicks() {
    const scrub = $('#scrub'); if (!scrub) return;
    scrub.querySelectorAll('.scrub-tick').forEach((t) => t.remove());
    const n = S.pages.length; if (n <= 1) return;
    S.pages.forEach((p, idx) => {
        const hasFx = (S.meta?.fx || []).some((f) => f.at === idx) || (S.meta?.moments || []).some((m) => m.at === idx);
        if (p.kind !== 'say' && !hasFx && p.kind !== 'callout') return;
        const tick = document.createElement('span');
        tick.className = `scrub-tick${hasFx ? ' fx' : ''}`;
        tick.style.left = `${((idx + 0.5) / n) * 100}%`;
        if (p.kind === 'say') tick.style.setProperty('--tc', charColor(p.who));
        scrub.appendChild(tick);
    });
}
function renderMindBanner() {
    let bar = $('#mind-bar');
    if (!bar) {
        bar = document.createElement('aside');
        bar.id = 'mind-bar';
        bar.setAttribute('aria-label', 'Inner thought peek');
        $('#frame').insertBefore(bar, $('#sub'));
    }
    const minds = extractMinds(S.meta);
    if (!minds.length || S.mode !== 'play') { bar.hidden = true; return; }
    const p = S.pages[S.page];
    const speaker = p?.kind === 'say' ? canon(p.who) : null;
    const speakerMind = speaker && minds.find((m) => m.who === speaker);
    const castNames = stageCast().map((c) => c.name);
    const stageMind = minds.find((m) => castNames.includes(m.who));
    const active = speakerMind || minds.find((m) => m.who === S.mindWho) || stageMind || minds[0];
    const dockUp = !!$('#dock');   // the dock row sits above the banner; its idle capsule stays at the top-left, so the banner keeps the offset while idle too (it overlapped the capsule)
    const topOffset = `${(dockUp ? 44 : 0) + ((!$('#nowplaying').hidden || !$('#status').hidden) ? 38 : 10)}px`;
    bar.style.top = topOffset;
    bar.style.setProperty('--mind-color', active.color);
    bar.classList.toggle('collapsed', !S.mindOpen);
    bar.hidden = false;
    const ava = avatarHtml(active.who, S.page, 'mind-ava');
    const quoteText = active.peek || active.thought;
    bar.innerHTML = `
      <div class="mind-head">
        <span class="mind-tag">✦ Telepathy</span>
        <div class="mind-pills">
          ${minds.map((m) => `<button type="button" class="mind-pill${m.who === active.who ? ' on' : ''}" data-mind="${esc(m.who)}" style="--pill-c:${m.color}">${esc(m.who)}</button>`).join('')}
        </div>
        <button type="button" class="mind-toggle" data-mind-toggle aria-label="${S.mindOpen ? 'Collapse thought' : 'Expand thought'}">${S.mindOpen ? '▴' : '▾'}</button>
      </div>
      ${S.mindOpen ? `<div class="mind-body">
        ${ava}
        <div class="mind-col">
          <p class="mind-quote">💭 “${inline(quoteText.replace(/^["“]|["”]$/g, ''))}”</p>
          ${active.intent ? `<p class="mind-intent"><span>→</span> ${inline(active.intent)}</p>` : ''}
        </div>
      </div>` : ''}
    `;
}
function ensureSubChrome() {
    const sub = $('#sub');
    if (!sub.querySelector('#sub-head')) {
        const head = document.createElement('div'); head.id = 'sub-head';
        const meta = document.createElement('div'); meta.id = 'sub-meta';
        const cutin = document.createElement('div'); cutin.id = 'sub-cutin';
        const who = $('#sub-who');
        sub.insertBefore(cutin, who);
        sub.insertBefore(head, who);
        head.append(who, meta);
    }
}
function renderPage() {
    ensureSubChrome();
    const p = S.pages[S.page], m = S.messages[S.cur];
    const sub = $('#sub');
    sub.classList.remove('tw-done');
    sub.classList.add('swap');
    const beat = analyzeBeat(S.page);
    const accent = p?.kind === 'say' ? charColor(p.who) : (beat.cutin?.color || (m?.is_user ? charColor('Sean') : '#7fb7ff'));
    $('#frame').style.setProperty('--speaker-accent', accent);
    sub.dataset.delivery = beat.delivery;
    const cutinEl = $('#sub-cutin');
    if (beat.cutin) {
        cutinEl.hidden = false;
        cutinEl.style.setProperty('--cutin-c', beat.cutin.color);
        cutinEl.innerHTML = `
          ${beat.cutin.ava || ''}
          <span class="ci-info">
            <b>${esc(beat.cutin.who)} <i>// ${esc(beat.cutin.tag)}</i></b>
          </span>
          <span class="ci-beat">BEAT ${S.page + 1}/${Math.max(1, S.pages.length)}</span>
        `;
    } else cutinEl.hidden = true;
    const extraBadges = beat.badges.slice(1);
    $('#sub-meta').innerHTML = extraBadges.map((b) => `<span class="s-badge ${b.cls || ''}">${b.icon} ${esc(b.text)}</span>`).join('');
    setTimeout(() => {
        if (!p) {
            $('#sub-who').textContent = m?.is_user ? S.user : '';
            $('#sub-line').className = '';
            const tw = twWrap(inline(m?.mes || ''));
            $('#sub-line').innerHTML = tw.html;
            S.twEnd = Date.now() + tw.ms;
        } else if (p.kind === 'callout') {
            $('#sub-who').textContent = '';
            $('#sub-line').className = 'callout';
            const rows = p.text.split(' || ');
            $('#sub-line').innerHTML = rows.map((r, idx) => `<div class="co-row co-r${idx}">${esc(r)}</div>`).join(' ');
            S.twEnd = 0;
        } else {
            $('#sub-who').textContent = p.kind === 'say' ? (p.who === 'Sean' && m?.is_user ? S.user : p.who) : '';
            $('#sub-line').className = p.kind;
            const tw = twWrap(inline(p.text));
            $('#sub-line').innerHTML = tw.html;
            S.twEnd = Date.now() + tw.ms;
        }
        sub.classList.remove('swap');
    }, 65);
    $('#pageno').textContent = S.pages.length ? `${S.page + 1} / ${S.pages.length}` : '';
    $('#scrub-fill').style.width = S.pages.length > 1 ? `${(100 * (S.page + 1)) / S.pages.length}%` : (S.pages.length ? '100%' : '0');
    renderCast(); renderChoices(); renderMindBanner();
    document.querySelectorAll('#script-text p.cur').forEach((el) => el.classList.remove('cur'));
    const cur = document.querySelector(`#script-text p[data-page="${S.page}"]`); if (cur) cur.classList.add('cur');
    if (S.mode === 'play') { fxForPage(); stageBeats(); speak(p); }
}
// VN-FX's cut-ins, from the markup: the pixel-art portrait cards on a strong mood (pixel-stage PORT_RULES: at most five a reply,
// not on two pages running unless level 3) and the eye-stripe story cut-in on a climactic beat (ST fires these from its lab;
// here a tender moment, a locked gaze, Sean's lightning or a named special, a level-3 rage). Auras surge with them.
const PORT_RULES = [['cryjoy', 2, ['cryjoy', 'love']], ['tear', 3, ['cry']], ['gloom', 3, ['gloom', 'cry']], ['love', 2, ['love']], ['shock', 2, ['shock']], ['anger', 3, ['anger', 'stern']], ['menace', 2, ['menace', 'stern', 'anger']], ['proud', 3, ['proud']], ['sweat', 3, ['worry']], ['dread', 3, ['worry']], ['blush', 3, ['blush', 'shy']], ['fire', 3, ['fire', 'stern']], ['smug', 2, ['smug']], ['warm', 2, ['smile', 'happy']], ['laugh', 2, ['laugh', 'smile', 'happy']]];
const ROMANCE_MOMENTS = new Set(['kiss', 'forehead', 'handhold', 'hand', 'cuddle', 'hug', 'embrace', 'comfort', 'cheek', 'chin']);
const NO_ROMANCE = (a, b) => !a || !b || a === 'juri' || b === 'juri' || (a === 'midnight' && b === 'sean') || (a === 'sean' && b === 'midnight');
const LOCAL_PORT_KEYS = new Set(['sean', 'sean_kayama', 'sean_casual', 'momo', 'momo_ember', 'mirko', 'midnight']);   // sean_kayama / sean_casual: his cards in the redesigned costume and the casual set (2026-11-01)
const LOCAL_PORT_EYES = {};
for (const k of LOCAL_PORT_KEYS) fetch(`/pixel/portrait/${k}/eyes.json`).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) LOCAL_PORT_EYES[k] = d; }).catch(() => {});
function portraitFor(key, mood) {
    const have = LOCAL_PORT_KEYS.has(key)
        ? (LOCAL_PORT_EYES[key] ? Object.keys(LOCAL_PORT_EYES[key]) : ['anger', 'blush', 'cry', 'cryjoy', 'love', 'proud', 'shock', 'smile'])
        : S.assets?.portraits?.[key]?.types;
    if (!have) return null;
    for (const [m, min, types] of PORT_RULES) { if (mood.type !== m || mood.level < min) continue; const t = types.find((x) => have.includes(x)); if (t) return { type: t, lvl: m === 'tear' ? Math.min(3, mood.level - 1) : mood.level }; }
    return null;
}
function stageBeats() {
    if (!S.ov) return; const idx = S.page, m = S.messages[S.cur], p = S.pages[idx]; if (!p) return;
    const key = (t) => `${S.cur}:${m?.swipe_id ?? 0}:${idx}:${t}`; const once = (t) => { const k = key(t); if (S.played.has(k)) return false; S.played.add(k); return true; };
    const onStage = stageCast(idx).map((c) => c.key); const speaker = p.kind === 'say' ? keyOf(p.who) : null; const line = p.kind === 'say' ? plain(p.text) : '';
    const moods = (S.meta?.moods || []).filter((x) => x.at === idx); const moment = (S.meta?.moments || []).find((x) => x.at === idx); const fx = (S.meta?.fx || []).find((f) => f.at === idx); const fight = (S.meta?.fights || []).find((f) => f.at === idx);
    const u = ult.findUlt({ fight, fightWho: fight ? keyOf(fight.who) : null, speaker, line, fx, onStage }); let ultFired = false;
    if (u && once('ult')) {
        ultFired = true; const gold = u.m.who === 'sean' && !/^(kayama|casual)/.test(lookOf('sean') || ''); const color = gold ? '#ffd23f' : u.m.color;
        const plate = ult.plateFor(u.m, { sceneFile: S.scene.file || '', gold });
        ult.play({ title: String(u.name || u.m.title).toUpperCase(), color, onSwap: () => { S.ult = { cur: S.cur, at: idx, plate }; renderScene(); } });
        sfx.play('powerup'); setTimeout(() => { sfx.play('boom'); sfx.play('crack'); }, 420);
        if (onStage.includes(u.who)) S.ov.surge?.(u.who, 1.6);
    } else if (fight && once('hit')) {
        const c = (ROSTER[keyOf(fight.who)] || [])[1] || '#ffffff'; ult.pops(c, 5); ult.ring(c, 1); ult.shake(false);   // fxForPage plays the fight sound
    }
    let cut = null;
    if (moment && ROMANCE_MOMENTS.has(moment.type)) { const who = keyOf(moment.who); const partner = onStage.find((k) => k !== who); if (who && partner && !NO_ROMANCE(who, partner)) cut = { mode: 'romance', who, partner, quote: line }; }
    else if (moment?.type === 'gaze' && onStage.length >= 2) { const who = keyOf(moment.who) || speaker || onStage[0]; cut = { mode: 'dualgaze', who, partner: onStage.find((k) => k !== who), quote: line }; }
    if (!cut && ((fight?.name && keyOf(fight.who) === 'sean') || (fx && fx.type === 'lightning' && (speaker === 'sean' || onStage.includes('sean'))) || moods.some((x) => keyOf(x.who) === 'sean' && x.type === 'fire' && x.level >= 3))) cut = { mode: 'awakening', who: 'sean', quote: fight?.name || line };
    if (!cut && fight?.name && keyOf(fight.who)) cut = { mode: 'drama', who: keyOf(fight.who), quote: fight.name, sub: `⚔ ${fight.name.toUpperCase()}` };
    if (!cut) { const rage = moods.find((x) => ['anger', 'menace'].includes(x.type) && x.level >= 3 && keyOf(x.who)); if (rage) cut = { mode: 'drama', who: keyOf(rage.who), quote: line }; }
    if (cut && onStage.includes(cut.who) && once('cutin')) {
        if (ultFired) { const at = `${S.cur}:${idx}`; setTimeout(() => { if (`${S.cur}:${S.page}` === at) S.ov.cutin({ ...cut, ms: 2900 }); }, 3000); } else S.ov.cutin({ ...cut, ms: 2900 });
        if (cut.mode === 'awakening') { S.ov.awaken('sean', 6); S.ov.moodScene?.('epiphany', { who: 'sean', ms: 5400 }); }
        else { S.ov.surge(cut.who, 1.2); if (cut.mode === 'drama') S.ov.moodScene?.('tension', { who: cut.who, ms: 4800 }); }
        if (cut.mode === 'romance' && cut.partner) { S.ov.duo([cut.who, cut.partner], 3.2); S.ov.moodScene?.('romance', { who: cut.who, ms: 5200 }); }
        return;
    }
    if (moment && ROMANCE_MOMENTS.has(moment.type) && onStage.length === 2 && once('duo')) { S.ov.duo(onStage, 3); S.ov.moodScene?.('romance', { who: keyOf(moment.who) || onStage[0], ms: 4800 }); }
    for (const mo of moods) {
        const k = keyOf(mo.who); if (!k || !onStage.includes(k)) continue;
        if (mo.level >= 2 && once('emote:' + k + ':' + mo.type)) {
            S.ov.emote?.(k, mo.type);
            if (['love', 'blush', 'warm', 'cryjoy'].includes(mo.type)) S.ov.moodScene?.('romance', { who: k, ms: 4500 });
            else if (['sweat', 'shy'].includes(mo.type)) S.ov.moodScene?.('fluster', { who: k, ms: 4200, deadpan: mo.type === 'sweat' });
            else if (['dread', 'gloom', 'tear'].includes(mo.type)) S.ov.moodScene?.('dread', { who: k, ms: 4500 });
            else if (['anger', 'menace', 'fire'].includes(mo.type)) S.ov.moodScene?.('tension', { who: k, ms: 4400 });
            else if (['proud', 'awe', 'shock'].includes(mo.type)) S.ov.moodScene?.('epiphany', { who: k, ms: 4400 });
        }
        const pt = portraitFor(k, mo); if (!pt) continue;
        const n = S.portN?.cur === S.cur && S.portN?.take === (m?.swipe_id ?? 0) ? S.portN : { cur: S.cur, take: m?.swipe_id ?? 0, n: 0, at: -9 };
        if (n.n >= 5 || (idx - n.at < 2 && pt.lvl < 3) || !once('port:' + k)) continue;
        S.portN = { ...n, n: n.n + 1, at: idx }; const box = [...$('#cast').children].find((a) => a.dataset.key === k); const side = box ? (parseFloat(box.style.getPropertyValue('--x')) < 50 ? 1 : -1) : (k === 'sean' ? -1 : 1);
        const isLocal = LOCAL_PORT_KEYS.has(k); const sl = k === 'sean' ? /^(kayama|casual)/.exec(lookOf('sean') || '')?.[1] : null; const pk = sl ? `sean_${sl}` : k === 'momo' && /^ember/.test(lookOf('momo') || '') ? 'momo_ember' : k;   // momo_ember: her partner costume's cards
        const src = isLocal ? `/pixel/portrait/${pk}/${pt.type}.png` : `/st/pixel/portrait/${k}/${pt.type}.png`;
        const stripSrc = isLocal ? `/pixel/portrait/${pk}/${pt.type}_strip.png` : null;
        const eyes = (isLocal && LOCAL_PORT_EYES[pk]?.[pt.type]) || S.assets?.portraits?.[k]?.eyes?.[pt.type] || null;
        S.ov.portrait({ key: k, type: pt.type, lvl: pt.lvl, side, ms: Math.min(2800, Math.max(1600, 900 + plain(p.text).length * 40)), src, stripSrc, color: ROSTER[k][1], name: ROSTER[k][0], eyes, glow: GLOW[k] ? (sl ? '255,98,40' : k === 'sean' || k === 'juri' ? '255,188,40' : GLOW[k][0]) : null });   // warmer than the stage glow: it sits over an amber iris
        if (pt.lvl >= 3) S.ov.surge(k, 1); break;
    }
}
function renderChoices() {   // the writer's choices show on the last line of the reply (and at the end of the script)
    const list = S.meta?.choices || []; const last = S.page === S.pages.length - 1;
    for (const [id, on] of [['#choices', last], ['#script-choices', true]]) {
        const el = $(id); el.hidden = !(on && list.length);
        el.innerHTML = list.map((c) => `<button type="button" data-choice="${esc(c)}">${esc(c)}</button>`).join('');
    }
}
function nextPage() { if (S.page < S.pages.length - 1) show(S.cur, S.page + 1); else if (S.cur < S.messages.length - 1) show(S.cur + 1, 0); else if (S.auto) { S.auto = false; renderAuto(); } }
function prevPage() { if (S.page > 0) show(S.cur, S.page - 1); else if (S.cur > 0) show(S.cur - 1, 9999); }
function sceneBannerHtml(slug, time, idxLabel = 'SCENE') {
    if (!slug) return '';
    const bgFile = resolveBg(slug);
    const bgStyle = bgFile ? ` style="background-image:url('/st/backgrounds/${encodeURIComponent(bgFile)}')"` : '';
    return `<div class="sc-scene"${bgStyle}><span class="sc-scene-ov"><i class="sc-scene-kicker">🎬 ${esc(idxLabel)}${time ? ' · ' + esc(time.toUpperCase()) : ''}</i><b>${esc(titleCase(slug))}</b></span></div>`;
}
function renderScript(partial = null) {   // the whole reply as an illustrated graphic-novel scroll; in play mode the voiced line is lit
    const m = S.messages[S.cur]; const src = partial ?? m?.mes ?? '';
    const { pages, meta } = partial !== null ? parse(src, { partial: true }) : { pages: S.pages, meta: S.meta };
    let html = '';
    const scAt = new Map(); for (const s of meta.scenes || []) scAt.set(s.at, s);
    const openSc = scAt.get(0) || (S.cur > 0 ? sceneFor(S.cur - 1) : null) || meta.scene;
    if (openSc?.bg || openSc?.slug) html += sceneBannerHtml(openSc.bg || openSc.slug, openSc.time, 'OPENING SCENE');
    if (m?.image && partial === null) html += `<img class="shot" src="/st/${esc(String(m.image).replace(/^\/+/, ''))}" alt="attached image">`;
    const fxAt = new Map();
    for (const f of meta.fx || []) fxAt.set(f.at, [...(fxAt.get(f.at) || []), { icon: '✦', label: `FX · ${f.type.replace(/_/g, ' ')}${f.text ? ' · ' + f.text : ''}` }]);
    for (const mm of meta.moments || []) fxAt.set(mm.at, [...(fxAt.get(mm.at) || []), { icon: '⚡', label: `MOMENT · ${mm.who ? mm.who + ' — ' : ''}${mm.type.replace(/_/g, ' ')}` }]);
    pages.forEach((p, i) => {
        if (i > 0 && scAt.has(i)) {
            const s = scAt.get(i);
            html += sceneBannerHtml(s.bg, s.time, 'SCENE CUT');
        }
        for (const f of fxAt.get(i) || []) html += `<p class="fxcue" data-fx="${i}">${f.icon} ${esc(f.label)}</p>`;
        const beat = analyzeBeat(i, pages, meta);
        if (p.kind === 'callout') {
            const rows = p.text.split(' || ');
            html += `<p class="callout" data-page="${i}">${rows.map((r, idx) => `<span class="co-row co-r${idx}">${esc(r)}</span>`).join('')}</p>`;
        } else if (p.kind === 'say') {
            const whoName = p.who === 'Sean' && m?.is_user ? S.user : p.who;
            const cColor = charColor(p.who);
            const ava = avatarHtml(p.who, i, 'sc-ava', 1, pages, meta);
            const pills = beat.badges.slice(0, 2).map((b) => `<i class="sc-pill ${b.cls || ''}">${b.icon} ${esc(b.text)}</i>`).join('');
            html += `<p class="say" data-page="${i}" data-delivery="${beat.delivery}" style="--char-color:${cColor}">
              ${ava || `<span class="sc-ava sc-ava-txt">${esc(whoName[0] || '?')}</span>`}
              <span class="sc-body">
                <span class="sc-head"><b>${esc(whoName)}</b>${pills}<em class="sc-play">▶ #${i + 1}</em></span>
                <span class="sc-line">${inline(p.text)}${p.open ? '<span class="cursor"></span>' : ''}</span>
              </span>
            </p>`;
        } else {
            const pills = beat.badges.filter((b) => b.cls === 'b-moment' || b.cls === 'b-gold').slice(0, 1).map((b) => `<i class="sc-narr-pill">${b.icon} ${esc(b.text)}</i>`).join('');
            html += `<p class="narr-p" data-page="${i}" data-delivery="${beat.delivery}">${pills}${inline(p.text)}</p>`;
        }
    });
    if (partial !== null && !pages.some((p) => p.open)) html += '<p><span class="cursor"></span></p>';
    const minds = extractMinds(meta);
    if (minds.length) {
        html += `<div class="sc-minds"><div class="sc-minds-hd">✦ TELEPATHY &amp; TACTICAL MINDS</div><div class="sc-minds-grid">${minds.map((md) => {
            const ava = avatarHtml(md.who, Math.max(0, pages.length - 1), 'sc-ava', 1, pages, meta);
            const q = md.peek || md.thought;
            return `<div class="sc-mind-card" style="--mc:${md.color}">
              <div class="sc-mc-top">${ava}<b>${esc(md.who)}</b></div>
              <div class="sc-mc-q">💭 “${inline(q.replace(/^["“]|["”]$/g, ''))}”</div>
              ${md.intent ? `<div class="sc-mc-in"><span>→</span> ${inline(md.intent)}</div>` : ''}
            </div>`;
        }).join('')}</div></div>`;
    }
    $('#script-text').innerHTML = html;
    if (partial === null) { const cur = document.querySelector(`#script-text p[data-page="${S.page}"]`); if (cur) cur.classList.add('cur'); }
    if (partial !== null) { prefetchStream(pages); const el = $('#script'); if (el.scrollHeight - el.scrollTop - el.clientHeight < 160 || Date.now() - S.lastTouch > 4000) el.scrollTop = el.scrollHeight; }
}
function renderHud() {
    const f = S.meta?.hudFields || {}; const dl = $('#hud-list'); dl.innerHTML = '';
    for (const [k, v] of Object.entries(f)) {
        const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd');
        if (/threads?/.test(k) && v.includes('|')) { dd.className = 'list'; v.split('|').forEach((t) => { const s = document.createElement('span'); s.textContent = t.trim(); dd.appendChild(s); }); } else dd.textContent = v;
        dl.append(dt, dd);
    }
    if (!dl.children.length) dl.innerHTML = '<dt>hud</dt><dd>No HUD in this reply.</dd>';
    $('#peek-text').textContent = (S.meta?.peek || '').trim() || '—';
    const items = recallItems(); $('#recall-text').innerHTML = items.length ? items.map((t) => `<p class="quiet">${esc(t)}</p>`).join('') : '<p class="quiet">Nothing recalled for this turn.</p>';
    // VN-FX's bookkeeping, read from the engine: injuries, inner-thought notes, minds, milestones, offscreen moves
    const st = S.story || {}; let extra = '';
    const section = (title, arr, fmt) => { const list = (Array.isArray(arr) ? arr : (arr && typeof arr === 'object' ? Object.values(arr).flat() : [])).filter((x) => x && (typeof x === 'object' || (typeof x === 'string' && x.length > 3))); if (!list.length) return; extra += `<h3>${title}</h3>` + list.slice(-12).map((x) => `<div class="item">${fmt(x)}</div>`).join(''); };
    // injuries: the current state is drawn by extras.mjs (with heal controls), not the sentry's history
    // milestones, inner thoughts and offscreen moves have their own sheets on the dock (dock.mjs)
    $('#story-extra').innerHTML = extra;
}
function renderLog() {
    const eps = S.story?.episodes || [];
    $('#episodes').innerHTML = eps.length ? '<h3>Episodes</h3>' + eps.map((e) => `<button type="button" data-i="${e.mesId}"><b>${esc(e.n != null ? 'Ep ' + e.n : e.act || '')}</b><span>${esc(e.title || e.beat || e.act || '')}</span></button>`).join('') : '';
    $('#log-list').innerHTML = S.messages.map((m) => `<div class="mes${m.is_user ? ' user' : ''}${m.i === S.cur ? ' cur' : ''}" data-i="${m.i}"><b>${esc(m.is_user ? S.user : m.name || '')}</b>${inline(m.mes.replace(/<hud[\s\S]*?<\/hud>|<peek[\s\S]*?<\/peek>|<(?!\/?(?:span|thought|em)\b)[^>]+>/gi, ' ')).slice(0, 700)}<button type="button" class="edit" data-edit="${m.i}" aria-label="Edit"><svg><use href="#i-edit"/></svg></button></div>`).join('');
    const cur = document.querySelector('#log-list .mes.cur'); if (cur) cur.scrollIntoView({ block: 'center' });
}
function renderAuto() { $('#btn-auto').setAttribute('aria-pressed', String(S.auto)); $('#btn-auto svg use').setAttribute('href', S.auto ? '#i-pause' : '#i-play'); $('#opt-auto').setAttribute('aria-pressed', String(S.auto)); }
function renderProfiles() { $('#profiles').innerHTML = S.profiles.map((p) => `<button type="button" class="${p === S.profile ? 'on' : ''}" data-profile="${esc(p)}">${esc(p)}</button>`).join(''); }
function renderCastControls() {
    $('#cast-list').innerHTML = (S.castInfo || []).map((c) => `<div class="member"><span class="${c.muted ? 'muted' : ''}">${esc(c.name)}</span><button type="button" data-mute="${esc(c.name)}" data-on="${c.muted ? 0 : 1}">${c.muted ? 'Unmute' : 'Mute'}</button><button type="button" data-trigger="${esc(c.name)}">Speak</button></div>`).join('');
}
// Voices of the last reply: the speakers of the latest reply as toggles (or Everyone); the PC re-voices the picked ones
const REDO = { picked: new Set() };
function lastReplyIndex() { for (let i = S.messages.length - 1; i >= 0; i--) if (!S.messages[i].is_user) return i; return -1; }
function renderRedo() {
    const i = lastReplyIndex(); const list = $('#redo-list'); const btn = $('#opt-redo'); if (!list || !btn) return;
    if (i < 0) { list.innerHTML = ''; btn.disabled = true; btn.textContent = 'Redo voices'; return; }
    const counts = new Map(); for (const p of parseText(S.messages[i].mes).pages) { if (!plain(p.text)) continue; counts.set(p.who, (counts.get(p.who) || 0) + 1); }
    for (const n of [...REDO.picked]) if (n !== '*' && !counts.has(n)) REDO.picked.delete(n);
    const names = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a)); const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const chip = (key, label, n) => `<button type="button" class="${REDO.picked.has(key) ? 'on' : ''}" data-redo="${esc(key)}" aria-pressed="${REDO.picked.has(key)}">${esc(label)} <small>${n} line${n === 1 ? '' : 's'}</small></button>`;
    list.innerHTML = [chip('*', 'Everyone', total), ...names.map((n) => chip(n, n, counts.get(n)))].join('');
    const n = REDO.picked.has('*') ? total : names.filter((x) => REDO.picked.has(x)).reduce((a, x) => a + counts.get(x), 0);
    btn.disabled = !n; btn.textContent = n ? `Redo ${n} line${n === 1 ? '' : 's'}` : 'Redo voices';
}
$('#redo-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-redo]'); if (!b) return; const n = b.dataset.redo;
    if (n === '*') { const on = REDO.picked.has('*'); REDO.picked.clear(); if (!on) REDO.picked.add('*'); }
    else { REDO.picked.delete('*'); if (REDO.picked.has(n)) REDO.picked.delete(n); else REDO.picked.add(n); }
    renderRedo();
});
$('#opt-redo').onclick = async () => {
    const i = lastReplyIndex(); if (i < 0 || !REDO.picked.size) return; const who = [...REDO.picked];
    $('#opt-redo').disabled = true; $('#redo-note').textContent = 'Asking the PC…';
    let r; try { r = await (await post('/api/voices/redo', { who })).json(); } catch (e) { r = { error: e.message }; }
    if (!r.error) {   // forget this phone's own copies of those lines, so they are fetched again as the PC finishes them
        const all = who.includes('*');
        for (const p of parseText(S.messages[i].mes).pages) { if (!(all || who.includes(p.who))) continue; const k = pageKey(p); S.cache.delete(k); S.ready.delete(k); S.streamFetched.delete(k); }
        REDO.picked.clear();
    }
    renderRedo();
    $('#redo-note').textContent = r.error ? `Could not redo the voices: ${r.error}` : r.dropped ? `${r.dropped} line${r.dropped === 1 ? '' : 's'} being re-voiced on the PC. They play in the new voices as they finish.` : 'Nothing to redo: those lines had no cached voices.';
    if (!r.error && S.cur === i) prefetchAll(S.pages);
};
function status(t) { const el = $('#status'); el.hidden = !t; el.textContent = t || ''; }
// a reply that failed, or an error from ST, said here instead of nothing (2026-11-01). The server sends 'alert'; the latest
// one also rides on 'hello' for ten minutes, so a phone that was asleep still hears about it, once.
let alertSeen = 0;
function showAlert(a) {
    if (!a || (a.t || 0) <= alertSeen) return; alertSeen = a.t || Date.now();
    const el = $('#alert'); el.dataset.level = a.level === 'warning' ? 'warning' : 'error';
    $('#alert-title').textContent = a.title || 'Error'; $('#alert-text').textContent = a.text || '';
    $('#alert-retry').hidden = !a.retry; el.hidden = false;
}
function hideAlert() { $('#alert').hidden = true; }
$('#alert-close').onclick = hideAlert;
$('#alert-retry').onclick = () => { hideAlert(); post('/api/regenerate'); };
function eyecatch(title, sub, ms = 1100) {
    return new Promise((resolve) => {
        const el = $('#eyecatch'); $('#ec-title').textContent = title; $('#ec-sub').textContent = sub; el.classList.remove('out'); el.hidden = false;
        setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.hidden = true; resolve(); }, 300); }, ms);
    });
}

// the hand-off: the reply has landed and enough voices are ready → eyecatch → the subtitled frame
let handoffDone = false;
function onReady() {
    if (S.mode !== 'wait') return;
    const need = Math.min(2, S.pages.length);
    if (readyCount() < need) { status(`voices ${readyCount()} / ${S.pages.length}`); return; }
    status('');
    if (Date.now() - S.lastTouch < 2500) { setMode('read'); return; }   // you're reading: stay, offer Play
    handoff();
}
async function handoff() {
    if (handoffDone) return; handoffDone = true;
    const m = S.messages[S.cur];
    // a new act gets its own card first (the chronicle's chapter cards)
    const act = actOf(S.meta?.hudFields); let prevAct = ''; for (let k = S.cur - 1; k >= 0 && !prevAct; k--) { const mm = S.messages[k]; if (mm && !mm.is_user) prevAct = actOf(hudFields((mm.mes.match(/<hud\b[^>]*>([\s\S]*?)<\/hud>/i) || [])[1] || '')); }
    if (act && prevAct && act !== prevAct) await eyecatch(act, (S.meta.hudFields.arc || '').split(/→|->/)[0].replace(/Act\s*\d+\s*[·:-]?\s*/i, '').trim() || 'New act', 1800);
    await startCard(S.scene.label || S.hud?.where || 'Next', m?.swipes > 1 ? `Take ${m.swipe_id + 1}` : `Part ${S.cur + 1}`);
    setMode('play'); show(S.cur, 0, { push: false });   // the first line plays now, on your tap; the next beats on the next taps
}
// the eyecatch stays up as a START SCENE card with the voices count; it resolves when you tap Start (or the card)
function startCard(title, sub) {
    return new Promise((resolve) => {
        const el = $('#eyecatch'); $('#ec-title').textContent = title; $('#ec-sub').textContent = sub; el.classList.remove('out'); el.hidden = false; $('#ec-start-wrap').hidden = false;
        renderVoicesLine();
        const go = (e) => { e?.stopPropagation(); el.removeEventListener('click', go); $('#ec-start-wrap').hidden = true; el.classList.add('out'); setTimeout(() => { el.hidden = true; el.classList.remove('out'); resolve(); }, 300); };
        el.addEventListener('click', go);
    });
}
// the card's voices line: n / m while the PC voices the reply, a clear READY once every line is in
function renderVoicesLine() {
    const el = $('#ec-voices'); if (!el || $('#ec-start-wrap').hidden) return;
    const v = S.voicesProg; const last = S.messages.length - 1; const total = v && v.i === last && v.total ? v.total : S.pages.length; const have = Math.max(readyCount(), v && v.i === last ? v.done : 0);
    const ready = (v && v.i === last && v.state === 'ready') || have >= total;
    el.classList.toggle('ready', ready); el.classList.toggle('failed', !!(v && v.i === last && v.failed));
    el.textContent = ready ? `✓ all ${total} voices ready${v?.failed ? ` · ${v.failed} failed` : ''}` : `voices ${have} / ${total} loading…`;
}

// ---------- engine ----------
async function refresh({ goto = null, page = 0, push = false } = {}) {
    const s = await (await fetch('/api/state')).json();
    if (!Array.isArray(s?.messages)) return;   // the engine is reopening the story (503): its 'ready' event refreshes again
    S.messages = s.messages; S.user = s.user; S.members = s.members || []; S.castInfo = s.cast || []; S.profiles = s.profiles || []; S.profile = s.profile || ''; S.recall = s.recall || ''; S.story = s.story || {}; S.vnfx = s.vnfx || null;
    S.sceneCache.clear();
    if (goto === 'last') show(S.messages.length - 1, page, { push }); else if (typeof goto === 'number') show(goto, page, { push });
    else if (S.cur >= 0) { renderBar(); renderLog(); }
    renderProfiles(); renderCastControls();
    if (!$('#sheet-log').hidden) renderLog();
}
// The live connection (2026-10-29). A phone put away while the writer thinks loses it without an error, so the reply
// never arrived until the app was reopened. The server pings every 15 s; no event for 40 s (or the app coming back after
// 20 s away) opens a fresh connection, and every hello after the first catches up from /api/state instead of the event
// history: a reply that landed while away is shown like one that just arrived, otherwise the reading place is kept.
let es = null, lastEv = 0, helloSeen = false;
const lastKey = (msgs) => { const m = msgs?.[msgs.length - 1]; return m ? `${msgs.length}:${m.swipe_id ?? 0}:${m.swipes ?? 1}:${String(m.mes || '').length}` : ''; };
async function catchUp(ev) {
    if (!helloSeen) { helloSeen = true; return refresh({ goto: 'last' }); }
    if (ev.writing) return;   // the server follows the hello with the reply so far
    const before = lastKey(S.messages), was = S.generating || S.mode === 'stream';
    const s = await (await fetch('/api/state')).json().catch(() => null); if (!s?.messages) return;
    const landed = lastKey(s.messages) !== before;
    if (was || (landed && !s.messages[s.messages.length - 1]?.is_user)) {
        S.generating = false; setBusy(false); status('');
        await refresh({ goto: 'last', push: true });
        handoffDone = false; setMode('wait'); renderScript(); prefetchAll(S.pages); onReady();
    } else await refresh(landed ? { goto: 'last' } : {});
}
function reconnect() { try { es?.close(); } catch { /* gone */ } listen(); }
setInterval(() => { if (document.visibilityState === 'visible' && lastEv && Date.now() - lastEv > 40000) reconnect(); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - lastEv > 20000) reconnect(); });
function listen() {
    es = new EventSource('/api/events'); lastEv = Date.now();
    es.onmessage = async (e) => {
        lastEv = Date.now();
        const ev = JSON.parse(e.data);
        switch (ev.type) {
            case 'ping': break;
            case 'hello': if (ev.ready) { status(''); catchUp(ev); } else status('engine starting'); showAlert(ev.alert); break;
            case 'alert': showAlert(ev); break;
            case 'engine': if (ev.state === 'ready') { status(''); refresh({ goto: 'last' }); } else if (ev.state === 'reloading') status('reopening the story…'); else if (ev.state === 'failed') status('engine failed'); break;
            case 'generation':
                if (ev.state === 'started' && ['normal', 'swipe', 'regenerate', 'continue'].includes(ev.kind)) hideAlert();
                if (ev.state === 'started') { S.generating = true; handoffDone = false; S.streamFetched.clear(); setBusy(true); setMode('stream'); $('#script-text').innerHTML = '<p><span class="cursor"></span></p>'; status('writing'); clearAttach(); }
                if (ev.state === 'ended' || ev.state === 'stopped') { S.generating = false; setBusy(false); if (S.mode === 'stream') { status(''); setMode('play'); refresh({}); } }
                break;
            case 'stream': if (S.mode === 'stream') renderScript(ev.text); break;
            case 'message':
                if (ev.state === 'swiped' && !S.generating) {   // another take of the same reply: show it now, voices load as the pages play
                    await refresh({ goto: Number(ev.id), push: true }); setMode('play'); show(Number(ev.id), 0, { push: false }); prefetchAll(S.pages);
                } else if ((ev.state === 'rendered' || ev.state === 'swiped') && Number(ev.id) < S.messages.length - 1) {
                    await refresh({});   // ST re-rendered an older message (it does after a delete): the story did not move, stay where you are
                } else if (ev.state === 'rendered' || ev.state === 'swiped') {
                    S.generating = false; setBusy(false);
                    await refresh({ goto: Number(ev.id), push: true });
                    handoffDone = false; setMode('wait'); renderScript(); prefetchAll(S.pages); onReady();
                }
                if (ev.state === 'user' || ev.state === 'deleted') await refresh(ev.state === 'deleted' ? { goto: 'last' } : {});
                break;
            case 'chat': if (ev.state === 'changed') refresh({ goto: 'last' }); break;
            case 'cast': document.dispatchEvent(new CustomEvent('vnp:cast', { detail: ev })); break;   // the dock's Cast sheet: a development note was proposed or applied
            case 'voices': S.voicesProg = { i: ev.i, state: ev.state, done: ev.done || 0, failed: ev.failed || 0, total: ev.total || 0, at: Date.now() }; renderVoicesChip(); if (ev.state === 'progress' && S.mode === 'wait') status(`voices ${Math.max(readyCount(), ev.done)} / ${ev.total}`); if (ev.state === 'ready' && S.mode === 'wait') { prefetchAll(S.pages); onReady(); } break;
            default: break;
        }
    };
    es.onerror = () => status('reconnecting');
}
// the send button spins while the writer works and becomes Stop
function setBusy(on) { const b = $('#btn-send'); b.classList.toggle('busy', on); b.setAttribute('aria-label', on ? 'Stop the writer' : 'Send'); b.disabled = false; $('#btn-stop').hidden = !on; }
// voices n / m on the scrub row while the PC renders the latest reply; a long silence is called out with a retry
function renderVoicesChip() {
    let c = $('#voices-pct'); if (!c) { c = document.createElement('button'); c.id = 'voices-pct'; c.type = 'button'; c.className = 'chip'; c.onclick = () => { if (c.dataset.stalled) { post('/api/voices/prerender'); c.textContent = 'voices · retrying'; delete c.dataset.stalled; } }; $('#scrub-row').insertBefore(c, $('#take')); }
    const v = S.voicesProg; const last = S.messages.length - 1; renderVoicesLine();
    if (!v || v.i !== last || !v.total) { c.hidden = true; return; }
    if (v.state === 'ready') {   // READY stays up for half a minute of play (longer while the start card waits), then clears
        const old = Date.now() - v.at > 30000 && S.mode === 'play'; c.hidden = old; c.classList.remove('stalled'); c.classList.toggle('ready', !old); delete c.dataset.stalled;
        c.textContent = `✓ voices ready${v.failed ? ` · ${v.failed} failed` : ''}`; if (!old) setTimeout(renderVoicesChip, 31000); return;
    }
    c.classList.remove('ready');
    const stalled = Date.now() - v.at > 75000; c.hidden = false; c.classList.toggle('stalled', stalled); if (stalled) c.dataset.stalled = '1'; else delete c.dataset.stalled;
    c.textContent = stalled ? `voices ${v.done} / ${v.total} · stalled, tap to retry` : `voices ${v.done}${v.failed ? ` (${v.failed} failed)` : ''} / ${v.total}`;
}
setInterval(renderVoicesChip, 15000);
const post = (p, b) => fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) });
const slash = (cmd) => post('/api/slash', { cmd });

// ---------- controls ----------
function confirmBar(text, onYes) {
    const c = $('#confirm'); $('#confirm-text').textContent = text; c.hidden = false;
    $('#confirm-yes').onclick = () => { c.hidden = true; onYes(); }; $('#confirm-no').onclick = () => { c.hidden = true; };
}
const closeSheets = () => document.querySelectorAll('.sheet').forEach((s) => { s.hidden = true; });
function openSheet(id) { closeSheets(); $(id).hidden = false; document.dispatchEvent(new CustomEvent('vnp:sheet', { detail: id })); }
$('#frame').addEventListener('click', (e) => {
    const mp = e.target.closest('[data-mind]');
    if (mp) {
        const w = mp.dataset.mind;
        if (S.mindOpen && S.mindWho === w) S.mindOpen = false;
        else { S.mindWho = w; S.mindOpen = true; }
        renderMindBanner();
        return;
    }
    if (e.target.closest('[data-mind-toggle]')) { S.mindOpen = !S.mindOpen; renderMindBanner(); return; }
    const ch = e.target.closest('[data-choice]'); if (ch) { useChoice(ch.dataset.choice); return; }
    if (e.target.closest('button, #script, #eyecatch, #mind-bar')) return;
    if (S.mode === 'play') {
        const sub = $('#sub');
        if (S.twEnd && Date.now() < S.twEnd && !sub.classList.contains('tw-done')) {
            sub.classList.add('tw-done');
            S.twEnd = 0;
            return;
        }
        nextPage();
    }
});
$('#script').addEventListener('click', (e) => {
    const ch = e.target.closest('[data-choice]'); if (ch) { useChoice(ch.dataset.choice); return; }
    const fx = e.target.closest('p.fxcue'); if (fx) { const at = Number(fx.dataset.fx); for (const f of (S.meta?.fx || []).filter((x) => x.at === at)) playFx(f); return; }
    const p = e.target.closest('p[data-page]'); if (!p || S.mode === 'stream' || S.mode === 'wait') return;
    setMode('play'); show(S.cur, Number(p.dataset.page));
});
function useChoice(text) { const inp = $('#input'); inp.value = text; inp.dispatchEvent(new Event('input')); inp.focus(); }
['touchstart', 'scroll', 'wheel'].forEach((ev) => $('#script').addEventListener(ev, () => { S.lastTouch = Date.now(); }, { passive: true }));
$('#btn-resume').onclick = () => { setMode('play'); show(S.cur, 0); };
// a take is swiped like a different cut: a horizontal swipe on the frame or the script; vertical stays with scrolling
for (const el of [$('#frame'), $('#script')]) {
    let t0 = null;
    el.addEventListener('touchstart', (e) => { const t = e.touches[0]; t0 = { x: t.clientX, y: t.clientY, at: Date.now() }; }, { passive: true });
    el.addEventListener('touchend', (e) => {
        if (!t0) return; const t = e.changedTouches[0]; const dx = t.clientX - t0.x, dy = t.clientY - t0.y; const dt = Date.now() - t0.at; t0 = null;
        if (dt > 700 || Math.abs(dx) < 100 || Math.abs(dy) > 50 || S.generating) return;
        takeStep(dx < 0 ? 'right' : 'left', { gesture: true });
    }, { passive: true });
}
$('#btn-read').onclick = () => { if (S.mode === 'read') { setMode('play'); show(S.cur, S.page, { push: false }); } else if (S.mode === 'play') { renderScript(); setMode('read'); } };
$('#btn-next').onclick = nextPage; $('#btn-prev').onclick = prevPage;
// interactive scrubber: tap or drag along #scrub to jump to any page in the reply
const scrubTo = (clientX) => {
    if (!S.pages.length) return;
    const r = $('#scrub').getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.999, (clientX - r.left) / Math.max(1, r.width)));
    const idx = Math.floor(ratio * S.pages.length);
    if (idx !== S.page) show(S.cur, idx);
};
let scrubbing = false;
$('#scrub').addEventListener('pointerdown', (e) => { scrubbing = true; $('#scrub').setPointerCapture(e.pointerId); scrubTo(e.clientX); });
$('#scrub').addEventListener('pointermove', (e) => { if (scrubbing) scrubTo(e.clientX); });
$('#scrub').addEventListener('pointerup', () => { scrubbing = false; });
$('#scrub').addEventListener('pointercancel', () => { scrubbing = false; });
// keyboard shortcuts for desktop/tablet play when not typing in a field
window.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
        const anySheet = [...document.querySelectorAll('.sheet')].some((s) => !s.hidden);
        if (anySheet) { closeSheets(); e.preventDefault(); }
        else if (S.mode === 'read') { setMode('play'); show(S.cur, S.page, { push: false }); e.preventDefault(); }
        return;
    }
    if ([...document.querySelectorAll('.sheet')].some((s) => !s.hidden)) return;
    if (e.key === 'ArrowRight' || e.key === ' ') { if (S.mode === 'play') { e.preventDefault(); nextPage(); } }
    else if (e.key === 'ArrowLeft') { if (S.mode === 'play') { e.preventDefault(); prevPage(); } }
    else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); $('#btn-read').click(); }
    else if (e.key === 'a' || e.key === 'A') { e.preventDefault(); toggleAuto(); }
    else if (e.key === 'h' || e.key === 'H') { e.preventDefault(); $('#btn-hud').click(); }
    else if (e.key === 'l' || e.key === 'L') { e.preventDefault(); $('#btn-log').click(); }
});
function toggleAuto() {
    S.auto = !S.auto; renderAuto(); navigator.vibrate?.(S.auto ? [20, 40, 20] : 20);
    status(S.auto ? 'autoplay on · tap ▷ to stop' : 'autoplay off'); setTimeout(() => { if (/^autoplay/.test($('#status').textContent)) status(''); }, 2200);
    if (S.auto) { if (S.mode !== 'play') { setMode('play'); show(S.cur, S.page, { push: false }); } else if (!S.audio) nextPage(); } else clearTimeout(S.autoTimer);
}
// a tap plays this line again (or stops it while it speaks; or stops autoplay); a long press (550 ms) turns autoplay on or off
const LP = { t: 0, fired: false };
{
    const b = $('#btn-auto');
    b.addEventListener('pointerdown', () => { LP.fired = false; clearTimeout(LP.t); LP.t = setTimeout(() => { LP.fired = true; toggleAuto(); }, 550); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => clearTimeout(LP.t));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.onclick = () => {
        if (LP.fired) { LP.fired = false; return; }
        if (S.auto) { S.auto = false; clearTimeout(S.autoTimer); renderAuto(); return; }
        if (S.mode !== 'play') { setMode('play'); show(S.cur, S.page, { push: false }); return; }
        if (S.audio && !S.audio.paused && !S.audio.ended) { stopAudio(); return; }
        speak(S.pages[S.page]);
    };
}
$('#opt-auto').onclick = () => { closeSheets(); toggleAuto(); };
function takeStep(dir, { gesture = false } = {}) {
    const last = S.messages.length - 1, m = S.messages[last]; if (!m || m.is_user) { status('no reply to swipe'); setTimeout(() => status(''), 1800); return; }
    if (S.cur !== last) { status('takes are on the latest reply'); setTimeout(() => status(''), 1800); return; }
    const cur = m.swipe_id ?? 0, n = m.swipes || 1;
    if (dir === 'left') { if (cur <= 0) { status('first take'); setTimeout(() => status(''), 1500); return; } post('/api/swipe', { dir: 'left' }); return; }
    if (cur < n - 1) { post('/api/swipe', { dir: 'right' }); return; }
    if (gesture) { status(`last take (${n}); use ›› for a new one`); setTimeout(() => status(''), 2200); return; }
    confirmBar(`Write a new take? (${n} so far)`, () => post('/api/swipe', { dir: 'right' }));
}
$('#btn-take-prev').onclick = () => takeStep('left');
$('#btn-take-next').onclick = () => takeStep('right');
$('#btn-regen').onclick = () => confirmBar('Write a new take of the last reply? The current one stays (swipe back to it).', () => post('/api/regenerate'));
$('#btn-del').onclick = () => {
    const last = S.messages[S.messages.length - 1]; if (!last) return;
    confirmBar(last.is_user ? 'Delete your last line?' : `Delete the last reply (${last.name || 'the writer'})? Your line before it stays.`, async () => { await slash('/del 1'); setTimeout(() => refresh({ goto: 'last' }), 1200); });
};
$('#btn-stop').onclick = () => post('/api/stop');
$('#btn-send').onclick = async () => {
    if (S.generating) { post('/api/stop'); status('stopping'); return; }
    const t = $('#input').value.trim(); if (!t && !S.attach) return;
    $('#input').value = ''; $('#input').style.height = ''; await post('/api/send', { text: t || '(image)' });
};
$('#input').addEventListener('input', function () { this.style.height = 'auto'; this.style.height = Math.min(120, this.scrollHeight) + 'px'; });
$('#input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#btn-send').click(); });
$('#opt-voice').onclick = () => { S.voice = !S.voice; $('#opt-voice').setAttribute('aria-pressed', String(S.voice)); $('#opt-voice svg use').setAttribute('href', S.voice ? '#i-voice' : '#i-mute'); if (!S.voice) stopAudio(); try { localStorage.setItem('vnp_voice', S.voice ? '1' : '0'); } catch { /* ignore */ } };
$('#opt-mix').onclick = () => { S.mix = !S.mix; $('#opt-mix').setAttribute('aria-pressed', String(S.mix)); try { localStorage.setItem('vnp_mix', S.mix ? '1' : '0'); } catch { /* ignore */ } };
$('#opt-camera').onclick = () => { S.camera = !S.camera; $('#opt-camera').setAttribute('aria-pressed', String(S.camera)); $('#frame').dataset.camera = S.camera ? 'on' : 'off'; try { localStorage.setItem('vnp_camera', S.camera ? '1' : '0'); } catch { /* ignore */ } };
$('#opt-sfx').onclick = () => { sfx.set({ on: !sfx.state.on }); $('#opt-sfx').setAttribute('aria-pressed', String(sfx.state.on)); if (sfx.state.on) sfx.play('click'); };
$('#opt-sfx-vol').oninput = (e) => { sfx.set({ vol: e.target.value }); };
$('#opt-sfx-vol').onchange = () => { sfx.play('impact'); };
$('#opt-rig').onclick = () => { const on = !(S.rig?.on); if (!S.rig) { try { S.rig = createRig($('#frame'), $('#cast')); } catch { S.rig = null; } if (!S.rig) { $('#menu-note').textContent = 'WebGL is not available on this device.'; return; } renderCast(); }
    S.rig.on = on; S.rig.canvas.hidden = !on; $('#frame').classList.toggle('rig', on); $('#opt-rig').setAttribute('aria-pressed', String(on)); try { localStorage.setItem('vnp_rig', on ? '1' : '0'); } catch { /* ignore */ } };
// away from the phone: Web Push needs the https address and a granted permission; the prefs ride with the subscription
const NOTIFY = { reply: false, voices: false };
try { Object.assign(NOTIFY, JSON.parse(localStorage.getItem('vnp_notify') || '{}')); } catch { /* ignore */ }
function notifyNote(t) { $('#notify-note').textContent = t; }
function renderNotify() { $('#opt-notify').setAttribute('aria-pressed', String(NOTIFY.reply)); $('#opt-notify-voices').setAttribute('aria-pressed', String(NOTIFY.voices)); }
async function pushSync() {
    try { localStorage.setItem('vnp_notify', JSON.stringify(NOTIFY)); } catch { /* ignore */ }
    renderNotify();
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.isSecureContext) {
        const k = await fetch('/api/push/key').then((r) => r.json()).catch(() => null);
        notifyNote(k?.https ? `Notifications need the secure address: open https://${k.host}:${k.port}/ and install from there.` : 'Notifications need the https address; the PC has no certificate yet (see DESIGN.md: tailscale cert).');
        return;
    }
    const reg = await navigator.serviceWorker.ready;
    if (!NOTIFY.reply && !NOTIFY.voices) { const sub = await reg.pushManager.getSubscription(); if (sub) { await post('/api/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe(); } notifyNote('Notifications off.'); return; }
    if (Notification.permission === 'denied') { notifyNote('Notifications are blocked for this site in the phone settings.'); return; }
    const perm = await Notification.requestPermission(); if (perm !== 'granted') { NOTIFY.reply = NOTIFY.voices = false; renderNotify(); notifyNote('Permission not granted.'); return; }
    const { key } = await fetch('/api/push/key').then((r) => r.json());
    const b64 = key.replace(/-/g, '+').replace(/_/g, '/'); const raw = atob(b64 + '='.repeat((4 - b64.length % 4) % 4)); const appKey = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: appKey }));
    const r = await (await post('/api/push/subscribe', { subscription: sub.toJSON(), prefs: NOTIFY })).json();
    notifyNote(r.result === 'subscribed' ? `This phone will be told ${NOTIFY.reply && NOTIFY.voices ? 'when the reply lands and when its voices are ready' : NOTIFY.reply ? 'when the reply lands' : 'when the voices are ready'}.` : 'Could not subscribe: ' + r.result);
}
$('#opt-notify').onclick = () => { NOTIFY.reply = !NOTIFY.reply; pushSync().catch((e) => notifyNote('Notifications failed: ' + e.message)); };
$('#opt-notify-voices').onclick = () => { NOTIFY.voices = !NOTIFY.voices; pushSync().catch((e) => notifyNote('Notifications failed: ' + e.message)); };
$('#opt-notify-test').onclick = async () => { const r = await (await post('/api/push/test')).json(); notifyNote(r.sent ? `Sent to ${r.sent} phone${r.sent === 1 ? '' : 's'}.` : 'No phone is subscribed yet: turn a notice on first.'); };
renderNotify();
$('#opt-continue').onclick = () => { closeSheets(); slash('/continue'); };
$('#opt-edit-last').onclick = () => { for (let k = S.messages.length - 1; k >= 0; k--) if (!S.messages[k].is_user) { openEdit(k); return; } };
$('#opt-phone').onclick = () => openPhone();
$('#btn-phone').onclick = () => openPhone();
$('#profiles').addEventListener('click', async (e) => { const b = e.target.closest('[data-profile]'); if (!b) return; $('#menu-note').textContent = `Switching to ${b.dataset.profile}…`; await slash(`/profile ${b.dataset.profile}`); setTimeout(async () => { await refresh(); $('#menu-note').textContent = `Writer: ${S.profile}`; }, 4000); });
$('#cast-list').addEventListener('click', async (e) => {
    const mu = e.target.closest('[data-mute]'); if (mu) { await post('/api/mute', { name: mu.dataset.mute, on: mu.dataset.on === '1' }); await refresh(); return; }
    const tr = e.target.closest('[data-trigger]'); if (tr) { closeSheets(); await slash(`/trigger ${tr.dataset.trigger}`); }
});
document.querySelectorAll('.seg [data-size]').forEach((b) => { b.onclick = () => { document.querySelectorAll('.seg [data-size]').forEach((x) => x.classList.toggle('on', x === b)); document.documentElement.dataset.size = b.dataset.size; try { localStorage.setItem('vnp_size', b.dataset.size); } catch { /* ignore */ } }; });
$('#btn-hud').onclick = () => { renderHud(); openSheet('#sheet-hud'); };
$('#btn-recall').onclick = () => $('#btn-hud').click();
$('#btn-log').onclick = () => { renderLog(); openSheet('#sheet-log'); };
$('#opt-reload').onclick = () => { try { stopAudio(); } catch { /* ignore */ } location.reload(); };   // an installed app has no address bar and pull-to-refresh is off (the stage swallows overscroll)
$('#btn-menu').onclick = () => { renderProfiles(); renderCastControls(); renderRedo(); $('#redo-note').textContent = ''; $('#menu-note').textContent = S.profile ? `Writer: ${S.profile}` : ''; openSheet('#sheet-menu'); };
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = closeSheets; });
$('#sheet-log').addEventListener('click', (e) => {
    const ed = e.target.closest('[data-edit]'); if (ed) { e.stopPropagation(); openEdit(Number(ed.dataset.edit)); return; }
    const ep = e.target.closest('#episodes [data-i]'); if (ep) { closeSheets(); setMode('play'); show(Number(ep.dataset.i)); return; }
    const el = e.target.closest('.mes'); if (!el) return; closeSheets(); setMode('play'); show(Number(el.dataset.i));
});
// editing: the raw text of any message, saved straight into the story through the engine
let editing = null;
function openEdit(i) { const m = S.messages[i]; if (!m) return; editing = i; $('#edit-title').textContent = `Edit ${m.is_user ? 'your line' : m.name || 'the reply'} (${i + 1})`; $('#edit-text').value = m.mes; openSheet('#sheet-edit'); }
$('#edit-save').onclick = async () => { if (editing == null) return; const i = editing; await post('/api/edit', { i, text: $('#edit-text').value }); closeSheets(); await refresh({ goto: i, page: S.cur === i ? S.page : 0 }); };
// HeroNet (VN-FX's side model writes it after every public scene, and with the world's own news and politics on a new
// story day or a quiet stretch; the engine hands it over per message). 2026-11-01: the texts are gone (user: "remove the
// text part since I haven't really used it"). The sheet shows the latest feed up to the message on screen; the earlier
// ones are a tap away in the strip of tags. VN-FX stores a feed as { tag, trends, posts } (very old ones: a plain list).
function feedsUpTo(i) {
    const out = [];
    for (let k = 0; k <= i && k < S.messages.length; k++) {
        const ph = S.messages[k]?.phone; const f = ph?.feed; const posts = Array.isArray(f) ? f : f?.posts;
        if (Array.isArray(posts) && posts.length) out.push({ i: k, at: String(ph.at || ''), tag: Array.isArray(f) ? '' : String(f.tag || ''), trends: Array.isArray(f?.trends) ? f.trends : [], posts });
    }
    return out;
}
const hashTag = (t) => (t ? (t.startsWith('#') ? t : '#' + t) : '');
function feedHtml(feed) {
    const who = (p) => { const raw = String(p.name || p.handle || ''); const v = p.v || raw.includes('✔'); return `<b>${esc(raw.replace(/\s*✔\s*/g, ' ').trim())}</b>${v ? '<span class="v" aria-label="verified">✔</span>' : ''}${p.handle ? `<i>@${esc(String(p.handle))}</i>` : ''}${p.t ? `<i>· ${esc(String(p.t))}</i>` : ''}`; };
    const has = (v) => v != null && v !== '' && String(v) !== 'undefined';
    const post = (p, cls = 'post') => `<div class="${cls}"><div class="who">${who(p)}</div>${p.text ? `<div class="txt">${esc(String(p.text))}</div>` : ''}`
        + (p.img ? `<div class="img"><svg aria-hidden="true"><use href="#i-image"/></svg><span>${esc(String(p.img))}</span></div>` : '')
        + (p.quote?.text ? `<div class="quote"><div class="who">${who(p.quote)}</div><div class="txt">${esc(String(p.quote.text))}</div></div>` : '')
        + (p.poll?.options?.length ? `<div class="poll"><b>${esc(String(p.poll.q || ''))}</b>${p.poll.options.map((o) => { const pct = Math.max(0, Math.min(100, Math.round(Number(o.pct) || 0))); return `<div class="opt" style="--pct:${pct}%"><span>${esc(String(o.t ?? o))}</span><i>${pct}%</i></div>`; }).join('')}${p.poll.votes ? `<small>${esc(String(p.poll.votes))} votes</small>` : ''}</div>` : '')
        + ((st) => (st ? `<i class="stats">${st}</i>` : ''))([has(p.likes ?? p.hearts) ? `♥ ${esc(String(p.likes ?? p.hearts))}` : '', has(p.rt ?? p.reposts) ? `↻ ${esc(String(p.rt ?? p.reposts))}` : ''].filter(Boolean).join(' · '))
        + (Array.isArray(p.replies) && p.replies.length ? `<div class="replies">${p.replies.map((r) => post(r, 'reply')).join('')}</div>` : '') + '</div>';
    const tag = hashTag(feed.tag);
    return `<h3 class="feed-head">HeroNet${tag ? ` <span class="tag">${esc(tag)}</span>` : ''}${feed.at ? `<small>${esc(feed.at)}</small>` : ''}</h3>`
        + ((tr) => (tr.length ? `<div class="trends" aria-label="Trending">${tr.map((t) => `<span>${esc(String(t))}</span>`).join('')}</div>` : ''))(feed.trends.filter((t) => String(t).toLowerCase() !== tag.toLowerCase()))
        + feed.posts.map((p) => post(p)).join('');
}
function openPhone() {
    const body = $('#phone-body'); const feeds = feedsUpTo(S.cur);
    if (!feeds.length) { delete body.dataset.at; body.innerHTML = '<p class="quiet">HeroNet is quiet so far. It moves after a public scene, and with the world\'s news on a new story day.</p>'; openSheet('#sheet-phone'); return; }
    const recent = feeds.slice(-12).reverse();
    const show = (f) => { body.dataset.at = String(f.i); $('#feed-view').innerHTML = feedHtml(f); for (const b of body.querySelectorAll('#feed-picks button')) b.setAttribute('aria-pressed', String(Number(b.dataset.i) === f.i)); };
    body.innerHTML = (recent.length > 1 ? `<div id="feed-picks" role="group" aria-label="Earlier feeds">${recent.map((f) => `<button type="button" data-i="${f.i}" aria-pressed="false">${esc(hashTag(f.tag) || f.at || `#${f.i + 1}`)}</button>`).join('')}</div>` : '') + '<div id="feed-view"></div>';
    for (const b of body.querySelectorAll('#feed-picks button')) b.onclick = () => show(feeds.find((f) => f.i === Number(b.dataset.i)));
    show(feeds[feeds.length - 1]);
    openSheet('#sheet-phone');
}
// Author's secrets (2026-10-28): the lorebook entry of Narrator-only truths, read and extended from the phone (/api/lore)
function renderSecrets(content) {
    const list = $('#secrets-list'); const parts = String(content || '').replace(/\r\n/g, '\n').replace(/\n*\(Add your own[^\n]*\)\s*$/, '').split(/\n(?=• )/);   // the entry's "(Add your own the same way…)" footer is for the lorebook editor, not the list
    const rule = parts.shift() || ''; const items = parts.map((p) => p.trim()).filter((p) => p.startsWith('• ') && !p.startsWith('• ('));
    const block = (p) => {
        const [title, ...rest] = p.replace(/^• /, '').split('\n');
        const lines = rest.filter(Boolean).map((l) => { const m = l.match(/^([A-Z][^:]{2,40}):\s*(.*)$/); return m ? `<div><b>${esc(m[1])}</b>${esc(m[2])}</div>` : `<div>${esc(l)}</div>`; }).join('');
        return `<article class="secret"><h4>${esc(title)}</h4>${lines}</article>`;
    };
    list.innerHTML = (items.length ? items.map(block).join('') : '<p class="quiet">No secrets filed yet.</p>') + (rule.trim() ? `<p class="quiet secret-rule">${esc(rule.replace(/^\[|\]$/g, '').trim())}</p>` : '');
}
async function openSecrets() {
    openSheet('#sheet-secrets'); $('#secret-note').textContent = '';
    try { const r = await (await post('/api/lore', { op: 'secrets' })).json(); if (r.error) throw new Error(r.error); renderSecrets(r.result.content); S.secretsLen = r.result.length; }
    catch (e) { $('#secrets-list').innerHTML = `<p class="quiet">Could not read the lorebook: ${esc(e.message)}</p>`; }
}
$('#opt-secrets').onclick = openSecrets;
$('#secret-form').onsubmit = async (e) => {
    e.preventDefault(); const text = $('#secret-text').value.trim(); if (!text) { $('#secret-text').focus(); return; }
    const note = $('#secret-note'); note.textContent = 'saving…';
    try {
        const r = await (await post('/api/lore', { op: 'secret', args: { text: text.startsWith('•') ? text : `• ${text}` } })).json(); if (r.error) throw new Error(r.error);
        renderSecrets(r.content); $('#secret-text').value = ''; note.textContent = r.result === 'already there' ? 'That one is already in the book.' : 'Saved. The writer has it from the next reply on.';
    } catch (err) { note.textContent = 'Not saved: ' + err.message; }
};
// quick inputs: a sheet of moves, each explained, inserted into the line (or run) on tap
const QUICK = [
    { id: 'say', label: 'Say', desc: 'A line Sean speaks, in quotes. The narrator voices it and plays it through.', ex: '"Yeah. I could go for food."', insert: '"|"' },
    { id: 'do', label: 'Do', desc: 'An action or a beat in plain words; the writer reproses and plays it out.', ex: 'I sit down next to her and start eating.', insert: '|' },
    { id: 'whisper', label: 'Whisper', desc: 'A quiet line: the voice plays it soft.', ex: '"Don\'t go." [soft]', insert: '"|" [soft]' },
    { id: 'shout', label: 'Shout', desc: 'A raised line: the voice plays it hot.', ex: '"MOVE!" [hot]', insert: '"|" [hot]' },
    { id: 'guided', label: 'Guide the writer', desc: 'Direction for the next reply, a redo of the last one, or a continuation (Guided Generations). Not sent as a line.', ex: 'Have Mirko interrupt before Momo answers', form: 'guided' },
    { id: 'think', label: 'Inner thought', desc: 'A private direction for what one character is quietly thinking next (VN-FX /think).', ex: 'Momo: she liked that he said partner', form: 'think' },
    { id: 'scene', label: 'Scene direction', desc: 'Tell the writer where the scene goes, without Sean saying it.', ex: '[Scene: cut to the next morning at the gate]', insert: '[Scene: |]' },
    { id: 'song', label: 'Song', desc: 'Name a song; its lyrics reach the writer for this turn and it shows as now playing.', ex: '[[Numb - Linkin Park]]', insert: '[[| - ]]' },
    { id: 'ooc', label: 'Out of character', desc: 'A note to the writer, not to the story.', ex: '[OOC: keep Mirko out of this scene]', insert: '[OOC: |]' },
    { id: 'secret', label: 'Author\'s secret', desc: 'A truth only the writer knows, kept in the lorebook for the whole story: a hidden identity, a quirk nobody has named yet, a reveal to save.', ex: 'Truth / Public face / Known by', run: 'secrets' },
    { id: 'impersonate', label: 'Draft my line', desc: 'The writer drafts Sean\'s next line from the scene; you can edit it before sending.', ex: '', run: 'impersonate' },
    { id: 'image', label: 'Attach an image', desc: 'Send a picture with your line (the writer sees it).', ex: '', run: 'image' },
    { id: 'continue', label: 'Continue the reply', desc: 'Let the writer keep going from where the last reply stopped.', ex: '', run: 'continue' },
];
$('#quick-list').innerHTML = QUICK.map((q) => `<button type="button" data-quick="${q.id}"><b>${q.label}</b><span>${esc(q.desc)}</span>${q.ex ? `<i>${esc(q.ex)}</i>` : ''}</button>`).join('');
// the message on screen: edit or delete it from the same sheet (user 2026-10-28)
function renderQuickMsg() {
    const i = S.cur; const m = S.messages[i]; const box = $('#quick-msg'); if (!m) { box.innerHTML = '<p class="quiet">Nothing on screen.</p>'; return; }
    const what = m.is_user ? 'your line' : `${m.name || 'the reply'}'s reply`; const last = i === S.messages.length - 1;
    box.innerHTML = `<button type="button" data-msg="edit"><b>Edit</b><span>Open ${esc(what)} (${i + 1}) as raw text, tags included, and save it back into the story.</span></button>` +
        `<button type="button" data-msg="delete"><b>Delete</b><span>Remove ${esc(what)} (${i + 1}) from the story.${last ? '' : ' Later messages stay and move up one.'}</span></button>`;
}
$('#quick-msg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-msg]'); if (!b) return; const i = S.cur; const m = S.messages[i]; if (!m) return;
    if (b.dataset.msg === 'edit') { openEdit(i); return; }
    if (S.generating) { status('the writer is busy'); setTimeout(() => status(''), 2000); return; }
    closeSheets();
    confirmBar(`Delete ${m.is_user ? 'your line' : `${m.name || 'the'} reply`} (${i + 1})? This cannot be undone.`, async () => {
        status('deleting'); const r = await (await post('/api/delete', { i })).json(); status('');
        if (r.result !== 'ok') { status('delete failed: ' + r.result); setTimeout(() => status(''), 3000); return; }
        await refresh({ goto: Math.max(0, Math.min(i, S.messages.length - 2)) });
    });
});
$('#btn-quick').onclick = () => { $('#think-form').hidden = true; $('#guide-form').hidden = true; renderQuickMsg(); openSheet('#sheet-quick'); };
$('#guide-form').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-guided]'); if (!b) return; const text = $('#guide-text').value.trim(); if (!text) { $('#guide-text').focus(); return; }
    if (S.generating) { status('the writer is busy'); setTimeout(() => status(''), 2000); return; }
    closeSheets(); status(b.dataset.guided === 'regen' ? 'redoing with your direction' : b.dataset.guided === 'continue' ? 'continuing with your direction' : 'writing with your direction');
    const r = await (await post('/api/guided', { kind: b.dataset.guided, text, member: $('#guide-who').value })).json();
    if (/^no |empty/.test(String(r.result))) status('guided move failed: ' + r.result); else $('#guide-text').value = '';
});
$('#quick-list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-quick]'); if (!b) return; const q = QUICK.find((x) => x.id === b.dataset.quick); if (!q) return;
    if (q.form === 'think') { $('#think-form').hidden = false; $('#think-who').focus(); return; }
    if (q.form === 'guided') { const f = $('#guide-form'); f.hidden = false; if (!$('#guide-text').value) $('#guide-text').value = $('#input').value.trim(); const sel = $('#guide-who'); const live = (S.castInfo || []).filter((c) => !c.muted).map((c) => c.name); sel.innerHTML = ['<option value="">Whoever the story picks</option>', ...(S.members || []).map((n) => `<option value="${esc(n)}"${live.length === 1 && live[0] === n ? ' selected' : ''}>${esc(n)}</option>`)].join(''); $('#guide-text').focus(); return; }
    if (q.run === 'impersonate') { closeSheets(); status('drafting'); const r = await (await post('/api/impersonate', { hint: $('#input').value.trim() })).json(); status(''); if (r.text) useChoice(r.text); return; }
    if (q.run === 'image') { closeSheets(); $('#file-pick').click(); return; }
    if (q.run === 'secrets') { openSecrets(); return; }
    if (q.run === 'continue') { closeSheets(); slash('/continue'); return; }
    closeSheets(); const inp = $('#input'); const [before, after] = q.insert.split('|'); const cur = inp.value.trim(); const pos = (cur ? cur + ' ' : '').length + before.length;
    inp.value = (cur ? cur + ' ' : '') + before + (after || ''); inp.dispatchEvent(new Event('input')); inp.focus(); inp.setSelectionRange(pos, pos);
});
$('#think-form').onsubmit = async (e) => { e.preventDefault(); const who = $('#think-who').value.trim(), note = $('#think-note').value.trim(); if (!who || !note) return; closeSheets(); await slash(`/think ${who}: ${note}`); $('#think-note').value = ''; status('thought queued'); setTimeout(() => status(''), 2500); };
// image attachments: picked here, shrunk, handed to the engine so ST sends it with the next line
$('#file-pick').onchange = async function () {
    const f = this.files?.[0]; this.value = ''; if (!f) return;
    const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
    const img = new Image(); await new Promise((res) => { img.onload = res; img.src = url; });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', .86);
    const r = await (await post('/api/attach', { dataUrl, name: f.name.replace(/\.[^.]+$/, '') + '.jpg' })).json();
    if (r.result === 'attached') { S.attach = f.name; $('#attach-thumb').src = dataUrl; $('#attach-name').textContent = f.name; $('#attach-row').hidden = false; } else status('attach failed');
};
function clearAttach() { S.attach = null; $('#attach-row').hidden = true; $('#attach-thumb').removeAttribute('src'); }
$('#attach-clear').onclick = clearAttach;
window.addEventListener('resize', () => { if (S.cur >= 0) renderCast(); });
document.addEventListener('vnp:dock', () => { if (S.cur >= 0) renderMindBanner(); });
window.addEventListener('popstate', (e) => { const st = e.state; if (st && typeof st.cur === 'number' && S.messages[st.cur]) { if (S.mode !== 'play') setMode('play'); show(st.cur, st.page, { push: false }); } });
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#opt-install').hidden = false; });
$('#opt-install').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#opt-install').hidden = true; };

// ---------- boot ----------
try { S.voice = localStorage.getItem('vnp_voice') !== '0'; S.camera = localStorage.getItem('vnp_camera') !== '0'; S.mix = localStorage.getItem('vnp_mix') !== '0'; $('#opt-mix').setAttribute('aria-pressed', String(S.mix)); const sz = localStorage.getItem('vnp_size'); if (sz) { document.documentElement.dataset.size = sz; document.querySelectorAll('.seg [data-size]').forEach((x) => x.classList.toggle('on', x.dataset.size === sz)); } } catch { /* ignore */ }
$('#opt-voice').setAttribute('aria-pressed', String(S.voice)); $('#opt-voice svg use').setAttribute('href', S.voice ? '#i-voice' : '#i-mute');
$('#opt-camera').setAttribute('aria-pressed', String(S.camera)); $('#frame').dataset.camera = S.camera ? 'on' : 'off';
history.replaceState({ cur: -1, page: 0 }, '');
try { S.rig = localStorage.getItem('vnp_rig') === '0' ? null : createRig($('#frame'), $('#cast')); } catch { S.rig = null; }
try { S.ov = createOverlay($('#frame'), $('#cast'), { colorOf: (k) => ROSTER[k]?.[1], labelOf: (k) => ROSTER[k]?.[0] }); } catch { S.ov = null; }
sfx.init({ context: mixContext }).then(() => { $('#opt-sfx').setAttribute('aria-pressed', String(sfx.state.on)); $('#opt-sfx-vol').value = String(sfx.state.vol); });
if (S.rig) $('#frame').classList.add('rig'); $('#opt-rig').setAttribute('aria-pressed', String(!!S.rig));
Promise.all([fetch('/cast.json').then((r) => r.json()), fetch('/api/assets').then((r) => r.json())]).then(([c, a]) => { S.cast = c; S.assets = a; for (const [l, v] of Object.entries(a.pool?.assigned || {})) poolRegister(`npc:${l}`, v.name, a.big[`npc:${l}`]); if (S.cur >= 0) { renderScene(); renderPage(); renderScript(); renderScrubTicks(); } }).catch(() => status('assets unavailable'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
window.vnp = { S, setMode, renderScript, show, eyecatch, handoff, startCard, renderVoicesChip, refresh, playFx, openSheet, closeSheets, post, slash, useChoice, status, esc, canon, spriteSrc, folderFor, keyOf, spriteFor, stageCast, avatarHtml, analyzeBeat, stageBeats };   // extras.mjs and the phone-emulation probe drive the player through this
// the page is sized to the window, re-measured when the keyboard closes, the window resizes or the app comes back (2026-10-29:
// on the phone the input row could end up below the screen after reading until the app was reopened); any scroll the
// keyboard left on the page is cleared
function fitApp() { document.documentElement.style.setProperty('--app-h', `${window.innerHeight}px`); if (document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement?.tagName !== 'INPUT') { window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; } }
for (const ev of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(ev, fitApp);
window.visualViewport?.addEventListener('resize', fitApp);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { fitApp(); setTimeout(fitApp, 400); } });
document.addEventListener('focusout', () => setTimeout(fitApp, 300));
fitApp();
listen();
