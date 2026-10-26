// The reply's text pipeline (2026-10-26), shared by the player (app.js) and the server (voice pre-rendering): the same
// page split in both places means the server's voice cache keys match the phone's. No DOM here.
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
// ---------- text ----------
export const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const CUES = /\[\s*(?:tone\s*:[^\]]*|hot|soft|loud|quiet|whisper|tender|angry|sad|gentle|broken|furious|excited|fired|laughs?|chuckles?|sighs?|gasps?|coughs?|sniffs?|groans?|shush)\s*\]\s*/gi;
export const INLINE_TAG = /<span\b[^>]*?class="([^"]*)"[^>]*>|<\/span>|<thought>|<\/thought>|<[^>]+>/gi;
export function extractCues(t) {
    const out = [];
    for (const m of String(t || '').matchAll(/\[\s*(tone\s*:[^\]]+|hot|soft|loud|quiet|whisper|tender|angry|sad|gentle|broken|furious|excited|fired|laughs?|chuckles?|sighs?|gasps?|coughs?|sniffs?|groans?|shush)\s*\]/gi)) {
        out.push(m[1].replace(/^tone\s*:\s*/i, '').trim().toLowerCase());
    }
    return out;
}
// the writer's inline marks survive (kinetic <span class="kt …">, <thought>); every other tag is dropped; text is escaped
export function inline(t) {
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
export function twWrap(html) {
    let wi = 0;
    const parts = String(html).split(/((?:<[^>]+>)+)/g);
    const out = parts.map((tok) => {
        if (!tok || tok.startsWith('<')) return tok;
        return tok.split(/(\s+)/g).map((w) => {
            if (!w || /^\s+$/.test(w)) return w;
            const d = Math.min(28, wi);
            wi += /[.!?;:—…]["”’)]*$/.test(w) ? 2 : 1;
            return `<span class="tw-w" style="--wi:${d}">${w}</span>`;
        }).join('');
    }).join('');
    return { html: out, ms: Math.min(620, wi * 16 + 180) };
}
export const plain = (t) => String(t).replace(CUES, '').replace(/<[^>]+>/g, ' ').replace(/[*_~`#]/g, '').replace(/\s+/g, ' ').trim();
export const attr = (s, n) => (String(s).match(new RegExp(`${n}="([^"]*)"`, 'i')) || [])[1] || '';
export const words = (t) => (plain(t).match(/[A-Za-z']+/g) || []).length;
export const titleCase = (s) => String(s).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const SONG = /\[\[\s*([^\]\n]+?)\s*\]\]/;

// one reply → pages (what the subtitle shows one at a time) + meta (scene, scenes, moods, moments, effects, choices, hud, peek)
export const BLOCK = /<say\b([^>]*)>([\s\S]*?)<\/say>|<callout>([\s\S]*?)<\/callout>|<peek\b[^>]*>([\s\S]*?)<\/peek>|<hud\b[^>]*>([\s\S]*?)<\/hud>|<choice\b[^>]*>([\s\S]*?)<\/choice>|<(scene|mood|moment|fx|sfx|music|phone|emote|fight|weather)\b([^>]*)\/?>(?:<\/\7>)?|<staging\b[^>]*>[\s\S]*?<\/staging>|<(?!\/?(?:span|thought|em|b|i)\b)[a-z/][^>]*>/gi;
export function parse(mes, { partial = false, user = false, same = sameName } = {}) {
    if (user) return parseUser(mes);
    const pages = [], meta = { hud: '', peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], fights: [], weather: [], choices: [], song: null };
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
    let text = String(mes).replace(/<!--\s*FX\b[^>]*-->([\s\S]*?)<!--\s*\/FX\s*-->/gi, (_, inner) => {
        const rows = [...inner.matchAll(/<div[^>]*>([^<]+)<\/div>/gi)].map((d) => plain(d[1])).filter(Boolean);
        return rows.length ? `\n\n<callout>${rows.join(' || ')}</callout>\n\n` : '';
    }).replace(/<!--[\s\S]*?-->/g, '');   // the writer's memos are not for the reader
    if (partial) text = text.replace(/<hud[\s\S]*$/i, '').replace(/<[^>]*$/, '');   // a tag still being written
    for (const m of text.matchAll(BLOCK)) {
        narr(text.slice(last, m.index)); last = m.index + m[0].length;
        if (m[1] !== undefined) { const t = m[2].replace(/\s+/g, ' ').trim(); if (t) pages.push({ kind: 'say', who: attr(m[1], 'who') || 'Narrator', text: t }); }
        else if (m[3] !== undefined) { const t = m[3].trim(); if (t) pages.push({ kind: 'callout', who: 'Broadcast', text: t }); }
        else if (m[4] !== undefined) meta.peek += m[4].trim() + '\n';
        else if (m[5] !== undefined) meta.hud += m[5].trim() + '\n';
        else if (m[6] !== undefined) { const c = plain(m[6]); if (c) meta.choices.push(c); }
        else if (m[7]) {
            const tag = m[7].toLowerCase(), a = m[8];
            const prevSay = pages.length > 0 && pages[pages.length - 1].kind === 'say' ? pages[pages.length - 1] : null;
            if (tag === 'scene') { const sc = { at: pages.length, bg: attr(a, 'bg'), time: attr(a, 'time') }; meta.scene = sc; meta.scenes.push(sc); }
            if (tag === 'mood') {
                const who = attr(a, 'who');
                const at = prevSay && same(prevSay.who, who) ? pages.length - 1 : pages.length;
                meta.moods.push({ at, who, type: attr(a, 'type').toLowerCase(), level: Number(attr(a, 'level') || 1) });
            }
            if (tag === 'moment') {
                const who = attr(a, 'who');
                const at = prevSay && same(prevSay.who, who) ? pages.length - 1 : pages.length;
                meta.moments.push({ at, who, type: attr(a, 'type').toLowerCase() });
            }
            if (tag === 'fx') { const type = attr(a, 'type').toLowerCase(); if (type) meta.fx.push({ at: Math.max(0, pages.length - 1), type, text: attr(a, 'text'), color: attr(a, 'color') }); }
            if (tag === 'fight') { const who = attr(a, 'who'); if (who) meta.fights.push({ at: Math.max(0, pages.length - 1), who, vs: attr(a, 'vs'), name: attr(a, 'name'), outcome: attr(a, 'outcome').toLowerCase() }); }
            if (tag === 'weather') { const type = attr(a, 'type').toLowerCase(); if (type) meta.weather.push({ at: pages.length, type }); }
        }
    }
    if (partial) { const open = text.slice(last).match(/<say\b([^>]*)>([\s\S]*)$/i); if (open) { narr(text.slice(last, last + open.index)); const t = open[2].replace(/\s+/g, ' ').trim(); if (t) pages.push({ kind: 'say', who: attr(open[1], 'who') || 'Narrator', text: t, open: true }); last = text.length; } }
    narr(text.slice(last));
    meta.hudFields = hudFields(meta.hud);
    return { pages, meta };
}
// the user's own message: what Sean says (in quotes) in his voice, the rest as action; [[Title - Artist]] names a song
export function parseUser(mes) {
    const pages = [], meta = { hud: '', hudFields: {}, peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], fights: [], weather: [], choices: [], song: null };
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
export function hudFields(raw) {
    const f = {};
    for (const line of String(raw).split('\n')) { const m = line.match(/^\s*([a-z][\w ]{0,24}?)\s*:\s*(.+)$/i); if (m) f[m[1].trim().toLowerCase()] = m[2].trim(); }
    return f;
}
