// VN Player — the story played as the episode it is. SillyTavern is the engine (server.js ↔ headless tab); this file
// owns the phone screen: the frame (background plate + cast + subtitle + effects), the script (the whole reply, rolling in
// while it streams, readable whole), the eyecatch between replies, the bars (HUD, transport, input) and the sheets over them.
import { outfitState } from './outfits.mjs';

const $ = (s) => document.querySelector(s);
const BREEZE = `http://${location.hostname}:8004`;
const S = {
    messages: [], user: 'You', members: [], castInfo: [], profiles: [], profile: '', recall: '', story: {},
    cur: -1, pages: [], page: 0, meta: null, mode: 'play',          // play | read | stream | wait
    cast: null, assets: null, outfit: null, scene: { file: '', label: '' }, hud: null, lastAct: null,
    voice: true, auto: false, camera: true, generating: false, audio: null, playKey: 0, cache: new Map(), ready: new Set(), prefetching: null, played: new Set(),
    lastTouch: 0, autoTimer: 0, sceneCache: new Map(), attach: null, streamFetched: new Set(),
    mindWho: null, mindOpen: true,
};

// ---------- text ----------
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const CUES = /\[\s*(?:tone\s*:[^\]]*|hot|soft|loud|quiet|whisper|tender|angry|sad|gentle|broken|furious|excited|fired|laughs?|chuckles?|sighs?|gasps?|coughs?|sniffs?|groans?|shush)\s*\]\s*/gi;
const INLINE_TAG = /<span\b[^>]*?class="([^"]*)"[^>]*>|<\/span>|<thought>|<\/thought>|<[^>]+>/gi;
// the writer's inline marks survive (kinetic <span class="kt …">, <thought>); every other tag is dropped; text is escaped
function inline(t) {
    let out = '', last = 0, m; const re = new RegExp(INLINE_TAG.source, 'gi');
    const txt = (s) => esc(s.replace(CUES, '')).replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    while ((m = re.exec(t))) {
        out += txt(t.slice(last, m.index)); last = re.lastIndex; const tag = m[0].toLowerCase();
        if (m[1] !== undefined) { const cls = m[1].split(/\s+/).filter((c) => /^kt(-[a-z0-9]+)?$/i.test(c)); out += `<span class="${cls.join(' ')}">`; }
        else if (tag === '</span>') out += '</span>';
        else if (tag === '<thought>') out += '<em class="thought">';
        else if (tag === '</thought>') out += '</em>';
    }
    return out + txt(t.slice(last));
}
const plain = (t) => String(t).replace(CUES, '').replace(/<[^>]+>/g, ' ').replace(/[*_~`#]/g, '').replace(/\s+/g, ' ').trim();
const attr = (s, n) => (String(s).match(new RegExp(`${n}="([^"]*)"`, 'i')) || [])[1] || '';
const words = (t) => (plain(t).match(/[A-Za-z']+/g) || []).length;
const titleCase = (s) => String(s).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const SONG = /\[\[\s*([^\]\n]+?)\s*\]\]/;

// one reply → pages (what the subtitle shows one at a time) + meta (scene, moods, moments, effects, choices, hud, peek)
const BLOCK = /<say\b([^>]*)>([\s\S]*?)<\/say>|<peek\b[^>]*>([\s\S]*?)<\/peek>|<hud\b[^>]*>([\s\S]*?)<\/hud>|<choice\b[^>]*>([\s\S]*?)<\/choice>|<(scene|mood|moment|fx|sfx|music|phone|emote|fight)\b([^>]*)\/?>(?:<\/\6>)?|<staging\b[^>]*>[\s\S]*?<\/staging>|<(?!\/?(?:span|thought|em|b|i)\b)[a-z/][^>]*>/gi;
function parse(mes, { partial = false, user = false } = {}) {
    if (user) return parseUser(mes);
    const pages = [], meta = { hud: '', peek: '', scene: null, moods: [], moments: [], fx: [], choices: [], song: null };
    let last = 0;
    const narr = (t) => {
        for (const para of t.split(/\n\s*\n/)) {
            const p = para.replace(/\s+/g, ' ').trim(); if (!p) continue;
            if (p.includes('<') || p.length <= 240) { pages.push({ kind: 'narration', who: 'Narrator', text: p }); continue; }
            let buf = '';
            for (const s of p.match(/[^.!?…]+[.!?…]+["”’)]*\s*|[^.!?…]+$/g) || [p]) {
                if (buf && (buf + s).length > 240) { pages.push({ kind: 'narration', who: 'Narrator', text: buf.trim() }); buf = ''; }
                buf += s;
            }
            if (buf.trim()) pages.push({ kind: 'narration', who: 'Narrator', text: buf.trim() });
        }
    };
    let text = String(mes).replace(/<!--[\s\S]*?-->/g, '');   // the writer's memos are not for the reader
    if (partial) text = text.replace(/<hud[\s\S]*$/i, '').replace(/<[^>]*$/, '');   // a tag still being written
    for (const m of text.matchAll(BLOCK)) {
        narr(text.slice(last, m.index)); last = m.index + m[0].length;
        if (m[1] !== undefined) { const t = m[2].replace(/\s+/g, ' ').trim(); if (t) pages.push({ kind: 'say', who: attr(m[1], 'who') || 'Narrator', text: t }); }
        else if (m[3] !== undefined) meta.peek += m[3].trim() + '\n';
        else if (m[4] !== undefined) meta.hud += m[4].trim() + '\n';
        else if (m[5] !== undefined) { const c = plain(m[5]); if (c) meta.choices.push(c); }
        else if (m[6]) {
            const tag = m[6].toLowerCase(), a = m[7];
            if (tag === 'scene') meta.scene = { bg: attr(a, 'bg'), time: attr(a, 'time') };
            if (tag === 'mood') meta.moods.push({ at: pages.length, who: attr(a, 'who'), type: attr(a, 'type').toLowerCase(), level: Number(attr(a, 'level') || 1) });
            if (tag === 'moment') meta.moments.push({ at: pages.length, who: attr(a, 'who'), type: attr(a, 'type').toLowerCase() });
            if (tag === 'fx') { const type = attr(a, 'type').toLowerCase(); if (type) meta.fx.push({ at: pages.length, type, text: attr(a, 'text'), color: attr(a, 'color') }); }
        }
    }
    if (partial) { const open = text.slice(last).match(/<say\b([^>]*)>([\s\S]*)$/i); if (open) { narr(text.slice(last, last + open.index)); const t = open[2].replace(/\s+/g, ' ').trim(); if (t) pages.push({ kind: 'say', who: attr(open[1], 'who') || 'Narrator', text: t, open: true }); last = text.length; } }
    narr(text.slice(last));
    meta.hudFields = hudFields(meta.hud);
    return { pages, meta };
}
// the user's own message: what Sean says (in quotes) in his voice, the rest as action; [[Title - Artist]] names a song
function parseUser(mes) {
    const pages = [], meta = { hud: '', hudFields: {}, peek: '', scene: null, moods: [], moments: [], fx: [], choices: [], song: null };
    let text = String(mes); const song = text.match(SONG);
    if (song) { const [t, a] = song[1].split(/\s+-\s+|\s+by\s+/i); meta.song = { title: t.trim(), artist: (a || '').trim() }; text = text.replace(SONG, ' '); }
    let last = 0;
    for (const m of text.matchAll(/["“]([^"“”]{2,})["”]/g)) {
        const before = text.slice(last, m.index).replace(/\s+/g, ' ').trim(); if (before) pages.push({ kind: 'action', who: 'Narrator', text: before });
        pages.push({ kind: 'say', who: 'Sean', text: m[1].trim() }); last = m.index + m[0].length;
    }
    const tail = text.slice(last).replace(/\s+/g, ' ').trim(); if (tail) pages.push({ kind: 'action', who: 'Narrator', text: tail });
    return { pages, meta };
}
function hudFields(raw) {
    const f = {};
    for (const line of String(raw).split('\n')) { const m = line.match(/^\s*([a-z][\w ]{0,24}?)\s*:\s*(.+)$/i); if (m) f[m[1].trim().toLowerCase()] = m[2].trim(); }
    return f;
}
function extractMinds(meta) {
    const out = []; const seen = new Set();
    const f = meta?.hudFields || {};
    for (const [k, v] of Object.entries(f)) {
        const m = k.match(/^mind\s+(.+)$/i); if (!m || !v) continue;
        const who = canon(m[1].trim()); if (seen.has(who)) continue; seen.add(who);
        const parts = String(v).split(/\s*(?:→|->)\s*/);
        out.push({ who, thought: parts[0].trim(), intent: parts.slice(1).join(' → ').trim(), color: charColor(who) });
    }
    if (meta?.peek?.trim()) {
        out.push({ who: 'Peek', thought: meta.peek.trim(), intent: '', color: '#7fb7ff' });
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
const FOLDER_ALIAS = { deku: 'Midoriya', izuku: 'Midoriya', ochaco: 'Uraraka', uravity: 'Uraraka', tenya: 'Iida', ingenium: 'Iida', eijiro: 'Kirishima', 'red riot': 'Kirishima', denki: 'Kaminari', chargebolt: 'Kaminari', kyoka: 'Jiro', ashido: 'Mina', pinky: 'Mina', asui: 'Tsuyu', froppy: 'Tsuyu', fumikage: 'Tokoyami', hanta: 'Sero', mashirao: 'Ojiro', rikido: 'Sato', mezo: 'Shoji', koji: 'Koda', yuga: 'Aoyama', toru: 'Hagakure', minoru: 'Mineta', nezu: 'Nezu', mic: 'Present Mic', yamada: 'Present Mic', hizashi: 'Present Mic', shuzenji: 'Recovery Girl', naomasa: 'Tsukauchi', detective: 'Tsukauchi', kugo: 'Gang Orca', enji: 'Endeavor', keigo: 'Hawks', tomura: 'Shigaraki', tenko: 'Shigaraki', toya: 'Dabi', himiko: 'Toga', jin: 'Twice', shuichi: 'Spinner', atsuhiro: 'Mr. Compress', compress: 'Mr. Compress', afo: 'All For One', ren: 'Juri', shoto: 'Shoto Todoroki', todoroki: 'Shoto Todoroki', momo: 'Momo Yaoyorozu', yaoyorozu: 'Momo Yaoyorozu', bakugo: 'Katsuki Bakugo', katsuki: 'Katsuki Bakugo' };
const MOOD = { warm: 'caring', tear: 'sadness', tears: 'sadness', cry: 'sadness', laugh: 'amusement', blush: 'embarrassment', anger: 'anger', angry: 'anger', surprise: 'surprise', shock: 'surprise', dread: 'fear', fear: 'fear', love: 'love', heart: 'love', fire: 'excitement', sweat: 'nervousness', nervous: 'nervousness', sleep: 'neutral', zzz: 'neutral', sigh: 'disappointment', dots: 'confusion', awe: 'realization', idea: 'realization', proud: 'pride', smug: 'amusement', gloom: 'grief', menace: 'disgust', cryjoy: 'relief', happy: 'joy', joy: 'joy', sad: 'sadness', calm: 'neutral', soft: 'caring', hot: 'anger', tender: 'caring', hurt: 'sadness', shy: 'embarrassment', worry: 'nervousness', relief: 'relief', curious: 'curiosity', confused: 'confusion', grateful: 'gratitude', hope: 'optimism', deadpan: 'neutral', dizzy: 'confusion' };
function canon(name) { const c = S.cast; const l = String(name).trim().toLowerCase(); if (!c) return name; return c.aliases[l] || Object.keys(c.voices).find((k) => k.toLowerCase() === l) || Object.keys(c.directions).find((k) => k.toLowerCase() === l) || String(name).trim(); }
function folderFor(name) {
    const sp = S.assets?.sprites; if (!sp) return null; const keys = Object.keys(sp); const find = (n) => n && keys.find((k) => k.toLowerCase() === String(n).toLowerCase());
    const c = canon(name);
    if (c === 'Sean') { const o = S.outfit?.sean || 'casual'; return find(`Boom ${o[0].toUpperCase()}${o.slice(1)}`) || find('Boom Casual') || find('Boom'); }
    const l = c.toLowerCase();
    const tries = [S.members.find((m) => m.toLowerCase().startsWith(l) || l.startsWith(m.toLowerCase())), FOLDER_ALIAS[l], c, name, ...l.split(/[\s-]+/).map((w) => FOLDER_ALIAS[w] || (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : null))];
    for (const t of tries) { const k = find(t); if (k) return k; }
    return null;
}
function spriteSrc(folder, emotion) {
    const files = S.assets.sprites[folder] || []; const pick = (e) => files.find((f) => f.toLowerCase().startsWith(e + '.'));
    const f = pick(emotion) || pick('neutral') || pick('joy') || files[0]; if (!f) return null;
    return `/st/characters/${encodeURIComponent(folder)}/${encodeURIComponent(f)}`;
}
function emotionFor(who, upto) {   // the latest mood for this character at or before the page
    let e = 'neutral';
    for (const m of S.meta?.moods || []) if (m.at <= upto && canon(m.who) === canon(who)) e = MOOD[m.type] || m.type;
    return e;
}
const SLOTS = { 1: [50], 2: [28, 72], 3: [19, 50, 81] };
const CHAR_ACCENT = {
    Sean: '#a78bfa', Momo: '#fb7185', Mirko: '#fbbf24', Midnight: '#c084fc',
    Bakugo: '#fb923c', Midoriya: '#34d399', Todoroki: '#38bdf8', 'All Might': '#facc15',
    Aizawa: '#94a3b8', Kirishima: '#f87171', Kaminari: '#fde047', Mina: '#f472b6',
    Jiro: '#a855f7', Uraraka: '#f9a8d4', Iida: '#60a5fa', Tsuyu: '#4ade80',
    Hawks: '#fcd34d', Endeavor: '#f97316', Shigaraki: '#ef4444', Dabi: '#22d3ee',
    Toga: '#f43f5e', 'All For One': '#dc2626', Juri: '#c4b5fd',
};
const charColor = (who) => CHAR_ACCENT[canon(who)] || '#7fb7ff';
function stageCast() {   // who stands in the frame for this reply: speakers in order of appearance, at most three, the Narrator never
    const seen = []; for (const p of S.pages) if (p.kind === 'say' && canon(p.who) !== 'Narrator' && !seen.includes(canon(p.who))) seen.push(canon(p.who));
    const cur = S.pages[S.page]; const now = cur?.kind === 'say' ? canon(cur.who) : null;
    let list = seen.slice(0, 3); if (now && !list.includes(now)) list = [...seen.slice(0, 2), now];
    const moment = (S.meta?.moments || []).find((m) => m.at === S.page || m.at === S.page + 1);
    let xs = SLOTS[Math.min(3, Math.max(1, list.length))] || [50];
    if (moment && list.length === 2) xs = [39, 61];   // a moment between two: they close the distance
    return list.map((n, i) => ({ name: n, folder: folderFor(n), speaking: n === now, x: xs[i] })).filter((x) => x.folder);
}
function setFace(actor, src) {   // crossfade the expression: the new face loads under, then swaps on top
    const [top, under] = [actor.querySelector('img:not(.under)'), actor.querySelector('img.under')];
    if (!top) { const img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; img.src = src; actor.appendChild(img); const u = document.createElement('img'); u.className = 'under'; u.alt = ''; actor.appendChild(u); return; }
    if (top.getAttribute('src') === src) return;
    under.onload = () => { under.classList.remove('under'); top.classList.add('under'); under.onload = null; };
    under.src = src;
}
function renderCast() {
    const want = stageCast().map((c) => ({ ...c, src: spriteSrc(c.folder, emotionFor(c.name, S.page)) })).filter((c) => c.src);
    const el = $('#cast'); el.dataset.n = String(want.length);
    for (const a of [...el.children]) if (!want.some((w) => w.name === a.dataset.name)) { a.classList.add('leave'); setTimeout(() => a.remove(), 420); }
    want.forEach((w) => {
        let a = [...el.children].find((x) => x.dataset.name === w.name && !x.classList.contains('leave'));
        if (!a) { a = document.createElement('div'); a.className = 'actor enter'; a.dataset.name = w.name; a.style.setProperty('--x', `${w.x}%`); el.appendChild(a); requestAnimationFrame(() => requestAnimationFrame(() => a.classList.remove('enter'))); }
        a.style.setProperty('--x', `${w.x}%`); setFace(a, w.src);
        a.classList.toggle('speaking', w.speaking); a.classList.toggle('dimmed', !w.speaking && want.length > 1 && want.some((x) => x.speaking));
    });
    // the camera leans toward the speaker's side
    const sp = want.find((w) => w.speaking); $('#frame').dataset.cam = sp ? (sp.x < 45 ? 'left' : sp.x > 55 ? 'right' : 'center') : 'center';
    $('#sub').style.bottom = '';
}
function updateTimeGrade(hint) {
    const t = String(hint || '').toLowerCase();
    const g = /night|midnight|late|2[1-3]:|0[0-4]:/.test(t) ? 'night' : /dusk|sunset|evening|twilight|1[7-9]:|20:/.test(t) ? 'dusk' : /morning|dawn|sunrise/.test(t) ? 'morning' : 'day';
    $('#frame').dataset.time = g;
}
function renderScene() {
    const sc = sceneFor(S.cur); const file = sc ? resolveBg(sc.slug) : null; const label = sc ? titleCase(sc.slug) + (sc.time ? ` · ${sc.time}` : '') : '';
    if (file && file !== S.scene.file) {
        const [a, b] = [$('#plate-a'), $('#plate-b')]; const on = a.classList.contains('on') ? b : a, off = on === a ? b : a;
        on.style.backgroundImage = `url("/st/backgrounds/${encodeURIComponent(file)}")`; on.classList.add('on'); off.classList.remove('on');
        S.scene.file = file;
    }
    S.scene.label = label || S.scene.label;
    updateTimeGrade((sc?.time || '') + ' ' + (S.hud?.when || ''));
}
function renderBar() {   // day · time and the place come from the latest HUD; the scene label stands in until one exists
    let h = null; for (let k = S.cur; k >= 0 && !h; k--) { const m = S.messages[k]; if (m && !m.is_user) { const f = hudFields((m.mes.match(/<hud\b[^>]*>([\s\S]*?)<\/hud>/i) || [])[1] || ''); if (f.when || f.where) h = f; } }
    S.hud = h;
    $('#day').textContent = h?.when || 'The episode';
    $('#where').textContent = h?.where || S.scene.label || '';
    updateTimeGrade((h?.when || '') + ' ' + (S.scene.label || ''));
    const m = S.messages[S.cur]; $('#take').textContent = m && !m.is_user ? (m.swipes > 1 ? `Take ${m.swipe_id + 1} / ${m.swipes}` : 'Take 1') : '';
    const n = recallItems().length; const chip = $('#btn-recall'); chip.hidden = !n; chip.textContent = `${n} recalled`;
    const ph = m?.phone; const pc = $('#btn-phone'); pc.hidden = !ph; if (ph) pc.querySelector('span').textContent = String((ph.texts || []).filter((t) => !t.me).length || (ph.feed?.length || 0));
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
};
function playFx(cue) {
    const e = EFFECT[cue.type] || { color: 'rgba(255,255,255,.25)' }; const fx = $('#fx'); const frame = $('#frame');
    const add = (cls, c) => { const d = document.createElement('div'); d.className = cls; if (c) d.style.setProperty('--c', c); fx.appendChild(d); setTimeout(() => d.remove(), 2000); };
    if (e.flash) add('flash'); if (e.lines) add('lines'); if (e.sparks) add('sparks'); if (e.color || cue.color) add('vig', cue.color || e.color);
    if (cue.text) { const t = document.createElement('div'); t.className = 'text'; t.textContent = cue.text; if (cue.color) t.style.setProperty('--c', cue.color); fx.appendChild(t); setTimeout(() => t.remove(), 2000); }
    for (const k of ['shake', 'zoom', 'wobble']) if (e[k]) { frame.classList.remove(k); void frame.offsetWidth; frame.classList.add(k); setTimeout(() => frame.classList.remove(k), k === 'wobble' ? 1300 : 600); }
}
function fxForPage(replay = false) {
    const m = S.messages[S.cur]; if (!m) return;
    const fresh = replay || (m.i === S.messages.length - 1 && Date.now() - Date.parse(m.date || 0) < 180000);
    for (const cue of (S.meta?.fx || []).filter((f) => f.at === S.page)) { const key = `${S.cur}:${S.page}:${cue.type}`; if (!fresh && S.played.has(key)) continue; if (!fresh && !replay) continue; S.played.add(key); playFx(cue); }
}

// ---------- voices ----------
function voiceFor(name) {
    const c = S.cast; const n = canon(name);
    let ref = c.voices[n]; if (!ref) ref = c.female.includes(n.toLowerCase()) ? c.voices.Narrator : c.male;
    return { ref: ref.replace(/^ref:/, ''), instruction: c.directions[n] || c.any };
}
const pageKey = (p) => p.who + '|' + plain(p.text);
function fetchAudio(page) {
    const key = pageKey(page); if (S.cache.has(key)) return S.cache.get(key);
    const job = (async () => {
        const text = plain(page.text); if (!text) throw new Error('empty');
        if (canon(page.who) === 'Sean' && page.kind === 'say' && words(text) >= 3) {
            try { const r = await fetch(`${BREEZE}/sing`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(6000) }); if (r.ok) return URL.createObjectURL(await r.blob()); } catch { /* spoken instead */ }
        }
        const v = voiceFor(page.who); const tone = (page.text.match(/\[\s*tone\s*:\s*([^\]]{1,80})\]/i) || [])[1];
        const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction: tone ? `${v.instruction} This line: ${tone}.` : v.instruction, language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(120000) });
        if (!r.ok) throw new Error('tts ' + r.status);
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
    if (!S.voice || !S.cast) { if (S.auto) S.autoTimer = setTimeout(nextPage, Math.min(9000, 1500 + plain(page.text).length * 45)); return; }
    const next = S.pages[S.page + 1]; if (next) fetchAudio(next).catch(() => {});
    let url; try { url = await fetchAudio(page); } catch { if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 1500 + plain(page.text).length * 45); return; }
    if (my !== S.playKey) return;
    const a = new Audio(url); S.audio = a;
    $('#sub').classList.add('voicing');
    a.onended = () => { $('#sub').classList.remove('voicing'); if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 400); };
    a.play().catch(() => { $('#sub').classList.remove('voicing'); });
}
function stopAudio() { $('#sub')?.classList.remove('voicing'); if (S.audio) { S.audio.pause(); S.audio = null; } }

// ---------- modes & rendering ----------
function setMode(mode) {
    S.mode = mode;
    $('#script').hidden = mode === 'play';
    $('#frame').classList.toggle('dim', mode !== 'play');
    $('#btn-read').setAttribute('aria-pressed', String(mode === 'read'));
    $('#btn-resume').hidden = mode !== 'read';
    if (mode !== 'play') { stopAudio(); clearTimeout(S.autoTimer); }
}
function show(i, page = 0, { push = true } = {}) {
    const m = S.messages[i]; if (!m) return;
    const changed = i !== S.cur;
    if (changed) S.mindWho = null;
    S.cur = i; const { pages, meta } = parse(m.mes, { user: m.is_user }); S.pages = pages; S.meta = meta;
    S.page = Math.max(0, Math.min(page, Math.max(0, pages.length - 1)));
    try { S.outfit = outfitState({ chat: S.messages, upto: i, place: S.scene.label, settings: null })?.state || null; } catch { S.outfit = null; }
    if (changed) { renderScene(); renderBar(); renderHud(); renderScript(); }
    renderPage();
    if (push) history.pushState({ cur: i, page: S.page }, '');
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
    const topOffset = (!$('#nowplaying').hidden || !$('#status').hidden) ? '38px' : '10px';
    bar.style.top = topOffset;
    bar.style.setProperty('--mind-color', active.color);
    bar.classList.toggle('collapsed', !S.mindOpen);
    bar.hidden = false;
    bar.innerHTML = `
      <div class="mind-head">
        <span class="mind-tag">✦ Inner thought</span>
        <div class="mind-pills">
          ${minds.map((m) => `<button type="button" class="mind-pill${m.who === active.who ? ' on' : ''}" data-mind="${esc(m.who)}" style="--pill-c:${m.color}">${esc(m.who)}</button>`).join('')}
        </div>
        <button type="button" class="mind-toggle" data-mind-toggle aria-label="${S.mindOpen ? 'Collapse thought' : 'Expand thought'}">${S.mindOpen ? '▴' : '▾'}</button>
      </div>
      ${S.mindOpen ? `<div class="mind-body"><p class="mind-quote">“${inline(active.thought.replace(/^["“]|["”]$/g, ''))}”</p>${active.intent ? `<p class="mind-intent"><span>→</span> ${inline(active.intent)}</p>` : ''}</div>` : ''}
    `;
}
function renderPage() {
    const p = S.pages[S.page], m = S.messages[S.cur];
    const sub = $('#sub'); sub.classList.add('swap');
    const accent = p?.kind === 'say' ? charColor(p.who) : (m?.is_user ? charColor('Sean') : '#7fb7ff');
    $('#frame').style.setProperty('--speaker-accent', accent);
    setTimeout(() => {
        if (!p) { $('#sub-who').textContent = m?.is_user ? S.user : ''; $('#sub-line').className = ''; $('#sub-line').innerHTML = inline(m?.mes || ''); }
        else { $('#sub-who').textContent = p.kind === 'say' ? (p.who === 'Sean' && m?.is_user ? S.user : p.who) : ''; $('#sub-line').className = p.kind; $('#sub-line').innerHTML = inline(p.text); }
        sub.classList.remove('swap');
    }, 120);
    $('#pageno').textContent = S.pages.length ? `${S.page + 1} / ${S.pages.length}` : '';
    $('#scrub-fill').style.width = S.pages.length > 1 ? `${(100 * (S.page + 1)) / S.pages.length}%` : (S.pages.length ? '100%' : '0');
    renderCast(); renderChoices(); renderMindBanner();
    document.querySelectorAll('#script-text p.cur').forEach((el) => el.classList.remove('cur'));
    const cur = document.querySelector(`#script-text p[data-page="${S.page}"]`); if (cur) cur.classList.add('cur');
    if (S.mode === 'play') { fxForPage(); speak(p); }
}
function renderChoices() {   // the writer's choices show on the last line of the reply (and at the end of the script)
    const list = S.meta?.choices || []; const last = S.page === S.pages.length - 1;
    for (const [id, on] of [['#choices', last], ['#script-choices', true]]) {
        const el = $(id); el.hidden = !(on && list.length);
        el.innerHTML = list.map((c) => `<button type="button" data-choice="${esc(c)}">${esc(c)}</button>`).join('');
    }
}
function nextPage() { if (S.page < S.pages.length - 1) show(S.cur, S.page + 1); else if (S.auto) { S.auto = false; renderAuto(); } }
function prevPage() { if (S.page > 0) show(S.cur, S.page - 1); else if (S.cur > 0) show(S.cur - 1, 9999); }
function renderScript(partial = null) {   // the whole reply as prose; in play mode the voiced line is lit
    const m = S.messages[S.cur]; const src = partial ?? m?.mes ?? '';
    const { pages, meta } = partial !== null ? parse(src, { partial: true }) : { pages: S.pages, meta: S.meta };
    let html = '';
    if (meta.scene?.bg) html += `<p class="meta">${esc(titleCase(meta.scene.bg))}${meta.scene.time ? ' · ' + esc(meta.scene.time) : ''}</p>`;
    if (m?.image && partial === null) html += `<img class="shot" src="/st/${esc(String(m.image).replace(/^\/+/, ''))}" alt="attached image">`;
    const fxAt = new Map(); for (const f of meta.fx || []) fxAt.set(f.at, [...(fxAt.get(f.at) || []), f]);
    pages.forEach((p, i) => {
        for (const f of fxAt.get(i) || []) html += `<p class="fxcue" data-fx="${i}">✦ ${esc(f.type.replace(/_/g, ' '))}${f.text ? ' · ' + esc(f.text) : ''}</p>`;
        html += p.kind === 'say' ? `<p class="say" data-page="${i}" style="--char-color:${charColor(p.who)}"><b>${esc(p.who === 'Sean' && m?.is_user ? S.user : p.who)}</b>${inline(p.text)}${p.open ? '<span class="cursor"></span>' : ''}</p>` : `<p data-page="${i}">${inline(p.text)}</p>`;
    });
    if (partial !== null && !pages.some((p) => p.open)) html += '<p><span class="cursor"></span></p>';
    if (meta.peek?.trim()) html += `<p class="meta">peek</p><p><em>${inline(meta.peek.trim())}</em></p>`;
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
    section('Injuries', st.injuries, (x) => `<b>${esc(x.who || x.key || '')}</b>${esc([x.part, x.side, x.lvl != null ? 'level ' + x.lvl : '', x.note].filter(Boolean).join(' · '))}${x.day ? ` <i>day ${esc(x.day)}</i>` : ''}`);
    section('Inner thoughts queued', (st.inner || []).filter((x) => !x.used), (x) => `<b>${esc(x.who || '')}</b>${esc(x.text || x.raw || '')}`);
    section('Minds', st.minds, (x) => typeof x === 'string' ? esc(x) : `<b>${esc(x.who || x.name || '')}</b>${esc(x.text || x.note || x.mind || JSON.stringify(x))}`);
    section('Milestones', st.milestones, (x) => typeof x === 'string' ? esc(x) : `<b>${esc(x.who || x.pair || '')}</b>${esc(x.text || x.title || x.note || JSON.stringify(x))}`);
    section('Offscreen', st.offscreen, (x) => typeof x === 'string' ? esc(x) : `<b>${esc(x.who || '')}</b>${esc(x.text || x.move || x.note || JSON.stringify(x))}`);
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
function status(t) { const el = $('#status'); el.hidden = !t; el.textContent = t || ''; }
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
    await eyecatch(S.scene.label || S.hud?.where || 'Next', m?.swipes > 1 ? `Take ${m.swipe_id + 1}` : `Part ${S.cur + 1}`);
    setMode('play'); show(S.cur, 0, { push: false });
}

// ---------- engine ----------
async function refresh({ goto = null, page = 0, push = false } = {}) {
    const s = await (await fetch('/api/state')).json();
    S.messages = s.messages; S.user = s.user; S.members = s.members || []; S.castInfo = s.cast || []; S.profiles = s.profiles || []; S.profile = s.profile || ''; S.recall = s.recall || ''; S.story = s.story || {};
    S.sceneCache.clear();
    if (goto === 'last') show(S.messages.length - 1, page, { push }); else if (typeof goto === 'number') show(goto, page, { push });
    else if (S.cur >= 0) { renderBar(); renderLog(); }
    renderProfiles(); renderCastControls();
    if (!$('#sheet-log').hidden) renderLog();
}
function listen() {
    const es = new EventSource('/api/events');
    es.onmessage = async (e) => {
        const ev = JSON.parse(e.data);
        switch (ev.type) {
            case 'hello': if (ev.ready) refresh({ goto: 'last' }); else status('engine starting'); break;
            case 'engine': if (ev.state === 'ready') { status(''); refresh({ goto: 'last' }); } else if (ev.state === 'failed') status('engine failed'); break;
            case 'generation':
                if (ev.state === 'started') { S.generating = true; handoffDone = false; S.streamFetched.clear(); $('#btn-send').disabled = true; $('#btn-stop').hidden = false; setMode('stream'); $('#script-text').innerHTML = '<p><span class="cursor"></span></p>'; status('writing'); clearAttach(); }
                if (ev.state === 'ended' || ev.state === 'stopped') { S.generating = false; $('#btn-send').disabled = false; $('#btn-stop').hidden = true; if (S.mode === 'stream') { status(''); setMode('play'); } }
                break;
            case 'stream': if (S.mode === 'stream') renderScript(ev.text); break;
            case 'message':
                if (ev.state === 'rendered' || ev.state === 'swiped') {
                    S.generating = false; $('#btn-send').disabled = false; $('#btn-stop').hidden = true;
                    await refresh({ goto: Number(ev.id), push: true });
                    handoffDone = false; setMode('wait'); renderScript(); prefetchAll(S.pages); onReady();
                }
                if (ev.state === 'user' || ev.state === 'deleted') await refresh(ev.state === 'deleted' ? { goto: 'last' } : {});
                break;
            case 'chat': if (ev.state === 'changed') refresh({ goto: 'last' }); break;
            default: break;
        }
    };
    es.onerror = () => status('reconnecting');
}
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
    if (S.mode === 'play') nextPage();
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
        if (dt > 700 || Math.abs(dx) < 70 || Math.abs(dy) > 50 || S.generating) return;
        post('/api/swipe', { dir: dx < 0 ? 'right' : 'left' });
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
    else if (e.key === 'a' || e.key === 'A') { e.preventDefault(); $('#btn-auto').click(); }
    else if (e.key === 'h' || e.key === 'H') { e.preventDefault(); $('#btn-hud').click(); }
    else if (e.key === 'l' || e.key === 'L') { e.preventDefault(); $('#btn-log').click(); }
});
$('#btn-auto').onclick = () => { S.auto = !S.auto; renderAuto(); if (S.auto) { if (S.mode !== 'play') { setMode('play'); show(S.cur, S.page, { push: false }); } else if (!S.audio) nextPage(); } else clearTimeout(S.autoTimer); };
$('#opt-auto').onclick = () => $('#btn-auto').click();
$('#btn-take-prev').onclick = () => post('/api/swipe', { dir: 'left' });
$('#btn-take-next').onclick = () => post('/api/swipe', { dir: 'right' });
$('#btn-regen').onclick = () => confirmBar('Regenerate the last reply?', () => post('/api/regenerate'));
$('#btn-del').onclick = () => {
    const last = S.messages[S.messages.length - 1], prev = S.messages[S.messages.length - 2];
    const n = last && !last.is_user && prev?.is_user ? 2 : 1;
    confirmBar(n === 2 ? 'Delete the last exchange (your line and the reply)?' : 'Delete the last message?', async () => { await slash(`/del ${n}`); setTimeout(() => refresh({ goto: 'last' }), 1200); });
};
$('#btn-stop').onclick = () => post('/api/stop');
$('#btn-send').onclick = async () => {
    const t = $('#input').value.trim(); if ((!t && !S.attach) || S.generating) return;
    $('#input').value = ''; $('#input').style.height = ''; await post('/api/send', { text: t || '(image)' });
};
$('#input').addEventListener('input', function () { this.style.height = 'auto'; this.style.height = Math.min(120, this.scrollHeight) + 'px'; });
$('#input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#btn-send').click(); });
$('#opt-voice').onclick = () => { S.voice = !S.voice; $('#opt-voice').setAttribute('aria-pressed', String(S.voice)); $('#opt-voice svg use').setAttribute('href', S.voice ? '#i-voice' : '#i-mute'); if (!S.voice) stopAudio(); try { localStorage.setItem('vnp_voice', S.voice ? '1' : '0'); } catch { /* ignore */ } };
$('#opt-camera').onclick = () => { S.camera = !S.camera; $('#opt-camera').setAttribute('aria-pressed', String(S.camera)); $('#frame').dataset.camera = S.camera ? 'on' : 'off'; try { localStorage.setItem('vnp_camera', S.camera ? '1' : '0'); } catch { /* ignore */ } };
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
$('#btn-menu').onclick = () => { renderProfiles(); renderCastControls(); $('#menu-note').textContent = S.profile ? `Writer: ${S.profile}` : ''; openSheet('#sheet-menu'); };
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
// Sean's phone (VN-FX's side model writes it after a reply; the engine hands it over per message)
function openPhone() {
    let ph = null; for (let k = S.cur; k >= 0 && !ph; k--) ph = S.messages[k]?.phone || null;
    const body = $('#phone-body'); if (!ph) { body.innerHTML = '<p class="quiet">Nothing on the phone yet.</p>'; openSheet('#sheet-phone'); return; }
    const threads = new Map(); for (const t of ph.texts || []) { const k = t.thread || t.from || 'Unknown'; threads.set(k, [...(threads.get(k) || []), t]); }
    let html = '';
    for (const [name, msgs] of threads) html += `<div class="thread"><b>${esc(name)}</b>${msgs.map((t) => `<div class="msg${t.me ? ' me' : ''}">${esc(t.text)}${t.t ? `<small>${esc(t.t)}</small>` : ''}</div>`).join('')}</div>`;
    if (Array.isArray(ph.feed) && ph.feed.length) html += '<h3>HeroNet</h3>' + ph.feed.map((p) => `<div class="post"><b>${esc(p.name || p.handle || '')}</b>${p.handle ? `<i>@${esc(p.handle)}</i>` : ''}${p.t ? `<i>${esc(p.t)}</i>` : ''}<div>${esc(p.text || '')}</div>${p.hearts != null || p.reposts != null ? `<i>♥ ${esc(p.hearts ?? p.likes ?? 0)} · ↻ ${esc(p.reposts ?? 0)}</i>` : ''}</div>`).join('');
    body.innerHTML = html || '<p class="quiet">Nothing on the phone yet.</p>'; openSheet('#sheet-phone');
}
// quick inputs: a sheet of moves, each explained, inserted into the line (or run) on tap
const QUICK = [
    { id: 'say', label: 'Say', desc: 'A line Sean speaks, in quotes. The narrator voices it and plays it through.', ex: '"Yeah. I could go for food."', insert: '"|"' },
    { id: 'do', label: 'Do', desc: 'An action or a beat in plain words; the writer reproses and plays it out.', ex: 'I sit down next to her and start eating.', insert: '|' },
    { id: 'whisper', label: 'Whisper', desc: 'A quiet line: the voice plays it soft.', ex: '"Don\'t go." [soft]', insert: '"|" [soft]' },
    { id: 'shout', label: 'Shout', desc: 'A raised line: the voice plays it hot.', ex: '"MOVE!" [hot]', insert: '"|" [hot]' },
    { id: 'think', label: 'Inner thought', desc: 'A private direction for what one character is quietly thinking next (VN-FX /think).', ex: 'Momo: she liked that he said partner', form: 'think' },
    { id: 'scene', label: 'Scene direction', desc: 'Tell the writer where the scene goes, without Sean saying it.', ex: '[Scene: cut to the next morning at the gate]', insert: '[Scene: |]' },
    { id: 'song', label: 'Song', desc: 'Name a song; its lyrics reach the writer for this turn and it shows as now playing.', ex: '[[Numb - Linkin Park]]', insert: '[[| - ]]' },
    { id: 'ooc', label: 'Out of character', desc: 'A note to the writer, not to the story.', ex: '[OOC: keep Mirko out of this scene]', insert: '[OOC: |]' },
    { id: 'impersonate', label: 'Draft my line', desc: 'The writer drafts Sean\'s next line from the scene; you can edit it before sending.', ex: '', run: 'impersonate' },
    { id: 'image', label: 'Attach an image', desc: 'Send a picture with your line (the writer sees it).', ex: '', run: 'image' },
    { id: 'continue', label: 'Continue the reply', desc: 'Let the writer keep going from where the last reply stopped.', ex: '', run: 'continue' },
];
$('#quick-list').innerHTML = QUICK.map((q) => `<button type="button" data-quick="${q.id}"><b>${q.label}</b><span>${esc(q.desc)}</span>${q.ex ? `<i>${esc(q.ex)}</i>` : ''}</button>`).join('');
$('#btn-quick').onclick = () => { $('#think-form').hidden = true; openSheet('#sheet-quick'); };
$('#quick-list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-quick]'); if (!b) return; const q = QUICK.find((x) => x.id === b.dataset.quick); if (!q) return;
    if (q.form === 'think') { $('#think-form').hidden = false; $('#think-who').focus(); return; }
    if (q.run === 'impersonate') { closeSheets(); status('drafting'); const r = await (await post('/api/impersonate', { hint: $('#input').value.trim() })).json(); status(''); if (r.text) useChoice(r.text); return; }
    if (q.run === 'image') { closeSheets(); $('#file-pick').click(); return; }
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
window.addEventListener('popstate', (e) => { const st = e.state; if (st && typeof st.cur === 'number' && S.messages[st.cur]) { if (S.mode !== 'play') setMode('play'); show(st.cur, st.page, { push: false }); } });
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#opt-install').hidden = false; });
$('#opt-install').onclick = async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#opt-install').hidden = true; };

// ---------- boot ----------
try { S.voice = localStorage.getItem('vnp_voice') !== '0'; S.camera = localStorage.getItem('vnp_camera') !== '0'; const sz = localStorage.getItem('vnp_size'); if (sz) { document.documentElement.dataset.size = sz; document.querySelectorAll('.seg [data-size]').forEach((x) => x.classList.toggle('on', x.dataset.size === sz)); } } catch { /* ignore */ }
$('#opt-voice').setAttribute('aria-pressed', String(S.voice)); $('#opt-voice svg use').setAttribute('href', S.voice ? '#i-voice' : '#i-mute');
$('#opt-camera').setAttribute('aria-pressed', String(S.camera)); $('#frame').dataset.camera = S.camera ? 'on' : 'off';
history.replaceState({ cur: -1, page: 0 }, '');
Promise.all([fetch('/cast.json').then((r) => r.json()), fetch('/api/assets').then((r) => r.json())]).then(([c, a]) => { S.cast = c; S.assets = a; if (S.cur >= 0) { renderScene(); renderCast(); } }).catch(() => status('assets unavailable'));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
window.vnp = { S, setMode, renderScript, show, eyecatch, refresh, playFx, openSheet, closeSheets, post, slash, useChoice, status, esc, canon, spriteSrc, folderFor };   // extras.mjs and the phone-emulation probe drive the player through this
listen();
