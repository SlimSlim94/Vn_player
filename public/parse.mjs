// The reply's text pipeline (2026-10-26), shared by the player (app.js) and the server (voice pre-rendering): the same
// page split in both places means the server's voice cache keys match the phone's. No DOM here.
import { glossKanji } from './kanji.mjs';
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
// ---------- text ----------
export const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// for an attribute value (data-choice="…"): quotes too. esc() keeps them, because the typewriter's sentence pauses and the
// dialogue styling read the quote marks in the text (audit 2026-11-10: a choice with a " in it was cut short)
export const escAttr = (t) => esc(t).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
// the bracket cues the writer may put before a line, one list for the phone and the PC (voices.mjs gives each delivery cue its words
// and checks its table against this list at startup; audit 2026-11-10: the list lived in four places)
export const DELIVERY_CUES = ['hot', 'soft', 'loud', 'quiet', 'whisper', 'tender', 'angry', 'sad', 'gentle', 'broken', 'furious', 'excited', 'fired', 'shush'];
export const EVENT_CUES = ['laughs?', 'chuckles?', 'sighs?', 'gasps?', 'coughs?', 'sniffs?', 'groans?'];
const CUE_ALT = [...DELIVERY_CUES, ...EVENT_CUES].join('|');
export const CUES = new RegExp(String.raw`\[\s*(?:tone\s*:[^\]]*|mood\s*:[^\]]*|${CUE_ALT})\s*\]\s*`, 'gi');   // [mood: x] is the player's own cue (voiceText), never shown or spoken
export const INLINE_TAG = /<span\b[^>]*?class="([^"]*)"[^>]*>|<\/span>|<thought>|<\/thought>|<[^>]+>/gi;
export function extractCues(t) {
    const out = [];
    for (const m of String(t || '').matchAll(new RegExp(String.raw`\[\s*(tone\s*:[^\]]+|${CUE_ALT})\s*\]`, 'gi'))) {
        out.push(m[1].replace(/^tone\s*:\s*/i, '').trim().toLowerCase());
    }
    return out;
}
// the writer's inline marks survive (kinetic <span class="kt …">, <thought>); every other tag is dropped; text is escaped;
// a run of kanji gets its English in brackets after it (kanji.mjs, 2026-11-09: 雷 (thunder)); the voice text (plain) does not
export function inline(t) {
    let out = '', last = 0, m; const re = new RegExp(INLINE_TAG.source, 'gi');
    const txt = (s) => glossKanji(esc(s.replace(CUES, '')), (g) => ` <span class="gloss">(${g})</span>`).replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    while ((m = re.exec(t))) {
        out += txt(t.slice(last, m.index)); last = re.lastIndex; const tag = m[0].toLowerCase();
        if (m[1] !== undefined) { const cls = m[1].split(/\s+/).filter((c) => /^kt(-[a-z0-9]+)?$/i.test(c)); out += `<span class="${cls.join(' ')}">`; }
        else if (tag === '</span>') out += '</span>';
        else if (tag === '<thought>') out += '<em class="thought">';
        else if (tag === '</thought>') out += '</em>';
    }
    return out + txt(t.slice(last));
}
// every word of some inline html through fn, tags and whitespace left alone
const mapWords = (html, fn) => String(html).split(/((?:<[^>]+>)+)/g).map((tok) => (!tok || tok.startsWith('<') ? tok : tok.split(/(\s+)/g).map((w) => (!w || /^\s+$/.test(w) ? w : fn(w))).join(''))).join('');
// Bold word starts (2026-11-09, user: "make the text more readable ... My ADHD or something is making it harder to read it"):
// the first letters of each word in bold give the eye an anchor per word (the "bionic reading" idea; a Reading option, off by
// default). One letter for a short word, two or three for a middling one, two fifths of a long one; quotes and marks around
// the word are left alone, and an entity (&amp;) is not a word.
export function biWord(w) {
    const m = /^([^A-Za-z0-9&]*)([A-Za-z0-9][A-Za-z0-9'’]*)(.*)$/.exec(w); if (!m) return w;
    const [, pre, word, post] = m; const n = word.length <= 3 ? 1 : word.length <= 5 ? 2 : word.length <= 8 ? 3 : Math.ceil(word.length * 0.4);
    return `${pre}<b class="bi">${word.slice(0, n)}</b>${word.slice(n)}${post}`;
}
export const bionic = (html) => mapWords(html, biWord);
export function twWrap(html, { bionic: bi = false } = {}) {
    let wi = 0;
    const out = mapWords(html, (w) => {
        const d = Math.min(28, wi);
        wi += /[.!?;:—…]["”’)]*$/.test(w) ? 2 : 1;
        return `<span class="tw-w" style="--wi:${d}">${bi ? biWord(w) : w}</span>`;
    });
    return { html: out, ms: Math.min(620, wi * 16 + 180) };
}
export const plain = (t) => String(t).replace(CUES, '').replace(/<[^>]+>/g, ' ').replace(/[*_~`#]/g, '').replace(/\s+/g, ' ').trim();
export const attr = (s, n) => (String(s).match(new RegExp(`${n}="([^"]*)"`, 'i')) || [])[1] || '';
export const words = (t) => (plain(t).match(/[A-Za-z']+/g) || []).length;
export const titleCase = (s) => String(s).replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const SONG = /\[\[\s*([^\]\n]+?)\s*\]\]/;

// one reply → pages (what the subtitle shows one at a time) + meta (scene, scenes, moods, moments, effects, choices, hud, peek)
// a <say> the writer forgot to close ends where the next block begins, instead of swallowing the next speaker's line (audit 2026-11-10)
export const BLOCK = /<say\b([^>]*)>([\s\S]*?)(?:<\/say>|(?=<(?:say|hud|peek|choice|callout|reactset)\b))|<callout>([\s\S]*?)<\/callout>|<peek\b[^>]*>([\s\S]*?)<\/peek>|<hud\b[^>]*>([\s\S]*?)<\/hud>|<choice\b[^>]*>([\s\S]*?)<\/choice>|<(scene|mood|moment|fx|sfx|music|phone|emote|fight|weather|reactset|seed)\b([^>]*)\/?>(?:<\/\7>)?|<staging\b[^>]*>[\s\S]*?<\/staging>|<(?!\/?(?:span|thought|em|b|i)\b)[a-z/][^>]*>/gi;
/** Every voiced line of a reply: the pages, each followed by the reactions riding on its beat. */
export const voicePages = (pages) => pages.flatMap((p) => [p, ...(p.react || [])]);
/** The text a line is voiced from (2026-11-09): the writer's <mood> tag that landed on the page rides in front as a [mood: x] cue.
 *  voices.mjs reads it as a tiebreaker for a plain or subdued tone note; plain() drops it, so the spoken words and base key are unchanged. */
export const voiceText = (p) => (p.mood && !/\[\s*mood\s*:/i.test(p.text) ? `[mood: ${p.mood}] ` : '') + p.text;
export function parse(mes, { partial = false, user = false, same = sameName, player = 'Sean' } = {}) {
    if (user) return parseUser(mes, player ?? 'Sean');
    const pages = [], meta = { hud: '', peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], fights: [], weather: [], choices: [], song: null, seeds: [] };
    let last = 0, carry = '';   // carry: a bare vocal cue the writer left between lines ("</say> [laugh] <say>"), 2026-11-28
    const narr = (t) => {
        for (const para of t.split(/\n\s*\n/)) {
            const p = para.replace(/\s+/g, ' ').trim(); if (!p) continue;
            if (!p.includes('<') && !plain(p)) { carry += (carry ? ' ' : '') + p; continue; }   // it was a blank page: it rides on the next line instead
            carry = '';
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
    // reaction beats (2026-11-08): a <react> block (2-4 short <say> lines) right after a line that lands rides on that line's beat
    const reacts = [];
    text = text.replace(/<react\b[^>]*>([\s\S]*?)<\/react>/gi, (_, inner) => {
        reacts.push([...inner.matchAll(/<say\b([^>]*)>([\s\S]*?)<\/say>/gi)].map((s) => ({ kind: 'say', who: attr(s[1], 'who') || 'Narrator', text: s[2].replace(/\s+/g, ' ').trim() })).filter((x) => plain(x.text)));
        return `<reactset n="${reacts.length - 1}"/>`;
    });
    if (partial) text = text.replace(/<react\b[^>]*>[\s\S]*$/i, '');   // a block still being written appears when it closes
    if (partial) text = text.replace(/<hud[\s\S]*$/i, '').replace(/<[^>]*$/, '');   // a tag still being written
    if (partial) text = text.replace(/<(peek|choice|callout|staging)\b[^>]*>(?:(?!<\/\1>)[\s\S])*$/i, '');   // a block still being written: its inside is not narration
    // the line still being written is set aside BEFORE the blocks are read: the catch-all for unknown tags used to swallow its
    // opening tag, so the half-written line came out as narration and the phone voiced it as a fragment (audit 2026-11-10 #37)
    let openSay = null;
    if (partial) { const k = text.search(/<say\b[^>]*>(?:(?!<\/say>|<say\b)[\s\S])*$/i); if (k >= 0) { openSay = text.slice(k).match(/^<say\b([^>]*)>([\s\S]*)$/i); text = text.slice(0, k); } }
    else {   // a finished reply cut off mid-tag (the token limit): a trailing unclosed <hud> stays HUD (it was read aloud), a trailing unclosed <say> stays that speaker's line
        if (/<hud\b[^>]*>(?:(?!<\/hud>)[\s\S])*$/i.test(text)) text += '</hud>';
        else if (/<say\b[^>]*>(?:(?!<\/say>|<say\b)[\s\S])*$/i.test(text)) text += '</say>';
    }
    for (const m of text.matchAll(BLOCK)) {
        narr(text.slice(last, m.index)); last = m.index + m[0].length;
        if (m[1] !== undefined) { const t = m[2].replace(/\s+/g, ' ').trim(); if (t) pages.push({ kind: 'say', who: attr(m[1], 'who') || 'Narrator', text: carry && plain(t) ? `${carry} ${t}` : t }); carry = ''; }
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
            if (tag === 'seed') meta.seeds.push({ at: Math.max(0, pages.length - 1), current: attr(a, 'current') });   // an undercurrent's seed rides on the beat it follows
            if (tag === 'reactset') { const items = reacts[Number(attr(a, 'n'))] || []; const host = pages[pages.length - 1]; if (host && host.kind !== 'callout') (host.react ||= []).push(...items); else pages.push(...items); }
            if (tag === 'weather') { const type = attr(a, 'type').toLowerCase(); if (type) meta.weather.push({ at: pages.length, type }); }
        }
    }
    narr(text.slice(last));
    if (partial) {
        // narration still being written is open too, unless the writer has closed its paragraph or moved on to a line
        const end = pages[pages.length - 1];
        if (!openSay && end?.kind === 'narration' && text.slice(last).trim() && !/\n\s*\n\s*$/.test(text)) end.open = true;
        if (openSay) { const t = openSay[2].replace(/\s+/g, ' ').trim(); if (t) pages.push({ kind: 'say', who: attr(openSay[1], 'who') || 'Narrator', text: t, open: true }); }
    }
    for (const mo of meta.moods) { const p = pages[mo.at]; if (p && p.kind === 'say' && same(p.who, mo.who)) p.mood = mo.type; }   // the tag rides on the speaker's own page (voiceText)
    meta.hudFields = hudFields(meta.hud);
    return { pages, meta };
}
// the user's own message: what Sean says (in quotes) in his voice, the rest as action; [[Title - Artist]] names a song
export function parseUser(mes, player = 'Sean') {   // player '' (Run 4 director mode): quoted words are direction, nobody's voiced line
    const pages = [], meta = { hud: '', hudFields: {}, peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], fights: [], weather: [], choices: [], song: null };
    let text = String(mes); const song = text.match(SONG);
    if (song) { const [t, a] = song[1].split(/\s+-\s+|\s+by\s+/i); meta.song = { title: t.trim(), artist: (a || '').trim() }; text = text.replace(SONG, ' '); }
    if (!player) { const t = text.replace(/\s+/g, ' ').trim(); if (t) pages.push({ kind: 'action', who: 'Narrator', text: t }); return { pages, meta }; }
    // [square brackets] are direction (Run 4 White Falcon mode, 2026-11-26): one plain page, its quotes nobody's line
    const parts = player === 'Sean' ? [[text, false]] : text.split(/(\[[^\]]*\])/).map((t) => [t, /^\[/.test(t)]);
    for (const [part, dir] of parts) {
        if (dir) { const t = part.slice(1, -1).replace(/\s+/g, ' ').trim(); if (t) pages.push({ kind: 'action', who: 'Narrator', text: t }); continue; }
        let last = 0;
        for (const m of part.matchAll(/["“]([^"“”]{2,})["”]/g)) {
            const before = part.slice(last, m.index).replace(/\s+/g, ' ').trim(); if (before) pages.push({ kind: 'action', who: 'Narrator', text: before });
            pages.push({ kind: 'say', who: player, text: m[1].trim() }); last = m.index + m[0].length;
        }
        const tail = part.slice(last).replace(/\s+/g, ' ').trim(); if (tail) pages.push({ kind: 'action', who: 'Narrator', text: tail });
    }
    return { pages, meta };
}
export function hudFields(raw) {
    const f = {};
    for (const line of String(raw).split('\n')) { const m = line.match(/^\s*([a-z][\w ]{0,24}?)\s*:\s*(.+)$/i); if (m) f[m[1].trim().toLowerCase()] = m[2].trim(); }
    return f;
}
