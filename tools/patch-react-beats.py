# Reaction beats (2026-11-08, user: "update the way the beats work so that one beat can have a reaction or response in it ... Sean can
# say something jaw dropping and since we have to wait for the next beat usually it's a single person's response ... for 3 or more it
# can lose its impact"; design picked in review round 7: reaction burst + manga panels, short sentences, a longer response keeps its
# own beat). The writer may put ONE <react> block of 2-4 short <say> lines right after a line that lands; the parser hangs them on
# that line's page (page.react), so they share its beat. The stage shows them as face panels above the line once the line's voice
# ends, their voices staggered and overlapping; read mode lists them under the line; the voice pipeline renders them like any line.
#   python tools/patch-react-beats.py
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(rel, pairs):
    p = os.path.join(ROOT, rel); s = open(p, encoding='utf-8').read()
    for old, new in pairs:
        n = s.count(old)
        assert n == 1, f'{rel}: anchor x{n}: {old[:80]!r}'
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8', newline='\r\n').write(s); print('patched', rel)   # the repo's files are CRLF

patch('public/parse.mjs', [
 ("|<(scene|mood|moment|fx|sfx|music|phone|emote|fight|weather)\\b([^>]*)\\/?>(?:<\\/\\7>)?|",
  "|<(scene|mood|moment|fx|sfx|music|phone|emote|fight|weather|reactset)\\b([^>]*)\\/?>(?:<\\/\\7>)?|"),
 ("    }).replace(/<!--[\\s\\S]*?-->/g, '');   // the writer's memos are not for the reader\n",
  "    }).replace(/<!--[\\s\\S]*?-->/g, '');   // the writer's memos are not for the reader\n"
  "    // reaction beats (2026-11-08): a <react> block (2-4 short <say> lines) right after a line that lands rides on that line's beat\n"
  "    const reacts = [];\n"
  "    text = text.replace(/<react\\b[^>]*>([\\s\\S]*?)<\\/react>/gi, (_, inner) => {\n"
  "        reacts.push([...inner.matchAll(/<say\\b([^>]*)>([\\s\\S]*?)<\\/say>/gi)].map((s) => ({ kind: 'say', who: attr(s[1], 'who') || 'Narrator', text: s[2].replace(/\\s+/g, ' ').trim() })).filter((x) => plain(x.text)));\n"
  "        return `<reactset n=\"${reacts.length - 1}\"/>`;\n"
  "    });\n"
  "    if (partial) text = text.replace(/<react\\b[^>]*>[\\s\\S]*$/i, '');   // a block still being written appears when it closes\n"),
 ("            if (tag === 'weather') {",
  "            if (tag === 'reactset') { const items = reacts[Number(attr(a, 'n'))] || []; const host = pages[pages.length - 1]; if (host && host.kind !== 'callout') (host.react ||= []).push(...items); else pages.push(...items); }\n"
  "            if (tag === 'weather') {"),
 ("export function parse(mes, { partial = false, user = false, same = sameName } = {}) {",
  "/** Every voiced line of a reply: the pages, each followed by the reactions riding on its beat. */\n"
  "export const voicePages = (pages) => pages.flatMap((p) => [p, ...(p.react || [])]);\n"
  "export function parse(mes, { partial = false, user = false, same = sameName } = {}) {"),
])

patch('voices.mjs', [
 ("import { parse, plain, words, extractCues } from './public/parse.mjs';",
  "import { parse, plain, words, extractCues, voicePages } from './public/parse.mjs';"),
 ("    const { pages } = parse(mes, { user });\n    const todo = pages.filter((p) => plain(p.text)); let i = 0, done = 0, failed = 0;",
  "    const { pages } = parse(mes, { user });\n    const todo = voicePages(pages).filter((p) => plain(p.text)); let i = 0, done = 0, failed = 0;   // reactions included"),
 ("export function readyCount(mes, { user = false } = {}) { const { pages } = parse(mes, { user }); const todo = pages.filter((p) => plain(p.text));",
  "export function readyCount(mes, { user = false } = {}) { const { pages } = parse(mes, { user }); const todo = voicePages(pages).filter((p) => plain(p.text));"),
 ("    for (const p of parse(mes, { user }).pages) {\n        if (!plain(p.text) || !(all",
  "    for (const p of voicePages(parse(mes, { user }).pages)) {\n        if (!plain(p.text) || !(all"),
])

patch('public/app.js', [
 ("import { esc, extractCues, inline, twWrap, plain, attr, words, titleCase, SONG, parse as parseText, parseUser, hudFields } from './parse.mjs';",
  "import { esc, extractCues, inline, twWrap, plain, attr, words, titleCase, SONG, parse as parseText, parseUser, hudFields, voicePages } from './parse.mjs';"),
 ("function prefetchAll(pages) {   // three lanes: Breeze batches requests that arrive together\n    if (!S.voice || !S.cast) return;\n",
  "function prefetchAll(pages) {   // three lanes: Breeze batches requests that arrive together\n    if (!S.voice || !S.cast) return;\n    pages = voicePages(pages);   // the reactions riding on a beat are voiced too\n"),
 ("    for (const p of pages) { if (p.open) continue; const k = pageKey(p);",
  "    for (const p of voicePages(pages)) { if (p.open) continue; const k = pageKey(p);"),
 ("function readyCount() { return S.pages.filter((p) => S.ready.has(pageKey(p))).length; }",
  "function readyCount() { return voicePages(S.pages).filter((p) => S.ready.has(pageKey(p))).length; }"),
 ("    if (!S.voice || !S.cast || silent(page)) { if (S.auto) S.autoTimer = setTimeout(nextPage, Math.min(9000, 1500 + plain(page.text).length * 45)); return; }",
  "    if (!S.voice || !S.cast || silent(page)) {\n"
  "        const read = Math.min(9000, 1500 + plain(page.text).length * 45);\n"
  "        if (page.react?.length) { setTimeout(async () => { if (my !== S.playKey) return; await playReact(page, my); if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 900); }, Math.min(read, 1600)); return; }\n"
  "        if (S.auto) S.autoTimer = setTimeout(nextPage, read); return;\n"
  "    }"),
 ("    const done = () => { $('#sub').classList.remove('voicing'); S.rig?.talking(false); if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 400); };",
  "    const done = async () => { $('#sub').classList.remove('voicing'); S.rig?.talking(false); if (page.react?.length && my === S.playKey) await playReact(page, my); if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 400); };"),
 ("function stopAudio() { $('#sub')?.classList.remove('voicing'); S.rig?.talking(false); if (S.audio) { S.audio.pause(); S.audio = null; } }",
  "function stopAudio() { $('#sub')?.classList.remove('voicing'); S.rig?.talking(false); if (S.audio) { S.audio.pause(); S.audio = null; } hideReact(); }\n"
  "// ---------- reaction beats (2026-11-08) ----------\n"
  "// A line that lands in a crowded scene gets the room's answer inside the same beat: the writer's <react> block (page.react) shows\n"
  "// as face panels above the line once the line has been spoken, each reactor's voice staggered so they overlap like a real room.\n"
  "function reactBox() {\n"
  "    let box = $('#react'); if (!box) { box = document.createElement('div'); box.id = 'react'; box.setAttribute('aria-live', 'polite'); box.hidden = true; $('#frame').appendChild(box); }\n"
  "    return box;\n"
  "}\n"
  "function hideReact() { const box = $('#react'); if (box) { box.classList.remove('on'); box.hidden = true; box.innerHTML = ''; } for (const a of S.reactAudio || []) { try { a.pause(); } catch { /* gone */ } } S.reactAudio = []; }\n"
  "async function playReact(page, my) {\n"
  "    const items = page.react || []; if (!items.length || my !== S.playKey) return;\n"
  "    const box = reactBox(), sub = $('#sub'), frame = $('#frame');\n"
  "    box.style.bottom = `${Math.max(0, frame.clientHeight - sub.offsetTop + 8)}px`;\n"
  "    box.dataset.n = String(items.length);\n"
  "    box.innerHTML = items.map((it, i) => `<div class=\"rx\" style=\"--rc:${charColor(it.who)};--i:${i}\">${avatarHtml(it.who, S.page, 'rx-ava') || `<span class=\"rx-ava rx-ava-txt\">${esc(canon(it.who)[0] || '?')}</span>`}<div class=\"rx-txt\"><b>${esc(canon(it.who))}</b><span>${inline(it.text)}</span></div></div>`).join('');\n"
  "    box.hidden = false; requestAnimationFrame(() => box.classList.add('on'));\n"
  "    if (!S.voice || !S.cast) { await new Promise((r) => setTimeout(r, 1200 + items.reduce((n, it) => n + plain(it.text).length * 40, 0))); return; }\n"
  "    const urls = await Promise.all(items.map((it) => fetchAudio(it).catch(() => null)));\n"
  "    if (my !== S.playKey) return;\n"
  "    S.reactAudio = [];\n"
  "    await Promise.all(urls.map((u, i) => new Promise((res) => {\n"
  "        if (!u) return setTimeout(res, 900);\n"
  "        setTimeout(() => { if (my !== S.playKey) return res(); const a = S.mix ? mixAudio() : new Audio(); a.src = u; a.onended = res; a.onerror = res; S.reactAudio.push(a); Promise.resolve(a.play()).catch(res); }, i * 650);\n"
  "    })));\n"
  "}"),
 ("                <span class=\"sc-line\">${inline(p.text)}${p.open ? '<span class=\"cursor\"></span>' : ''}</span>\n",
  "                <span class=\"sc-line\">${inline(p.text)}${p.open ? '<span class=\"cursor\"></span>' : ''}</span>\n"
  "                ${p.react?.length ? `<span class=\"sc-react\">${p.react.map((r) => `<span style=\"--rc:${charColor(r.who)}\"><b>${esc(canon(r.who))}</b> ${inline(r.text)}</span>`).join('')}</span>` : ''}\n"),
 ("function renderPage() {\n    ensureSubChrome();\n",
  "function renderPage() {\n    ensureSubChrome(); hideReact();\n"),
])

css = """
/* ---- reaction beats (2026-11-08): the room answers a line that lands, inside the same beat, as face panels over the plate ---- */
#react { position: absolute; left: 12px; right: 12px; z-index: 5; display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); gap: 6px; pointer-events: none; }
#react[data-n="2"] { --n: 2; } #react[data-n="3"] { --n: 3; } #react[data-n="4"] { --n: 4; }
#react .rx { display: flex; flex-direction: column; background: var(--ink); border: 1px solid var(--line); border-top: 2px solid var(--rc, var(--vermilion)); border-radius: 2px; overflow: hidden; opacity: 0; transform: translateY(8px); transition: opacity .18s ease-out, transform .24s cubic-bezier(.16, 1, .3, 1); transition-delay: calc(var(--i) * 650ms); }
#react.on .rx { opacity: 1; transform: none; }
#react .rx-ava { display: block; width: 100%; aspect-ratio: 4 / 3; background: var(--well); }
#react .rx-ava-txt { display: grid; place-items: center; font: 700 22px/1 var(--caps); color: var(--rc, var(--paper)); }
#react .rx-txt { padding: 6px 8px 8px; display: grid; gap: 3px; }
#react .rx-txt b { font: 700 11px/1 var(--caps); letter-spacing: .14em; text-transform: uppercase; color: var(--rc, var(--paper)); }
#react .rx-txt span { font: 14px/1.4 var(--serif); color: var(--paper); }
@media (prefers-reduced-motion: reduce) { #react .rx { transition: none; } }
.sc-react { display: grid; gap: 4px; margin-top: 6px; padding-left: 10px; border-left: 1px solid var(--line); }
.sc-react span { font-size: .92em; color: var(--fg2); }
.sc-react b { font: 700 11px/1 var(--caps); letter-spacing: .12em; text-transform: uppercase; color: var(--rc, var(--paper)); margin-right: 6px; }
"""
p = os.path.join(ROOT, 'public', 'bunko.css'); s = open(p, encoding='utf-8').read()
if 'reaction beats (2026-11-08)' not in s:
    open(p, 'a', encoding='utf-8', newline='\r\n').write(css); print('patched public/bunko.css')

p = os.path.join(ROOT, 'public', 'sw.js'); s = open(p, encoding='utf-8').read()
assert "vnp-shell-v39" in s; open(p, 'w', encoding='utf-8', newline='\r\n').write(s.replace("vnp-shell-v39", "vnp-shell-v40")); print('sw shell v40')
