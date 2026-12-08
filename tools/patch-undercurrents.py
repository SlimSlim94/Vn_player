# Undercurrents (2026-11-08, user: "the writer tries to steer the story in general directions but doesn't force me to follow it ... not
# big arc or scene changes. Maybe subtle direction that can be big"; picked: tiny seeds in most replies, a small marker on the beat,
# now and into Run 3). The writer marks a seed with <seed current="..."/> right after the line that carries it; the parser keeps it in
# meta.seeds; the obi shows a printed THREAD mark on that beat (tap: which current) and the ribbon tick gets a vermilion ring.
#   python tools/patch-undercurrents.py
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
 ("|weather|reactset)\\b([^>]*)", "|weather|reactset|seed)\\b([^>]*)"),
 ("    const pages = [], meta = { hud: '', peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], fights: [], weather: [], choices: [], song: null };",
  "    const pages = [], meta = { hud: '', peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], fights: [], weather: [], choices: [], song: null, seeds: [] };"),
 ("            if (tag === 'reactset') {",
  "            if (tag === 'seed') meta.seeds.push({ at: Math.max(0, pages.length - 1), current: attr(a, 'current') });   // an undercurrent's seed rides on the beat it follows\n"
  "            if (tag === 'reactset') {"),
])

patch('public/app.js', [
 ("        if (p.kind !== 'say' && !hasFx && p.kind !== 'callout') return;\n        const tick = document.createElement('span');\n        tick.className = `scrub-tick${hasFx ? ' fx' : ''}`;",
  "        const hasSeed = (S.meta?.seeds || []).some((s) => s.at === idx);\n"
  "        if (p.kind !== 'say' && !hasFx && p.kind !== 'callout' && !hasSeed) return;\n        const tick = document.createElement('span');\n        tick.className = `scrub-tick${hasFx ? ' fx' : ''}${hasSeed ? ' seed' : ''}`;"),
 ("    renderCast(); renderChoices(); renderMindBanner();",
  "    renderCast(); renderChoices(); renderMindBanner(); renderSeedMark();"),
 ("function renderMindBanner() {",
  "// ---------- undercurrents (2026-11-08): the beat that carries the writer's seed gets a small printed mark on the obi ----------\n"
  "function renderSeedMark() {\n"
  "    const seed = (S.meta?.seeds || []).find((s) => s.at === S.page);\n"
  "    let mark = $('#seed-mark');\n"
  "    if (!mark) { mark = document.createElement('button'); mark.id = 'seed-mark'; mark.type = 'button'; mark.onclick = () => mark.classList.toggle('open'); ($('#mind-mark') || $('#pageno'))?.after(mark); }\n"
  "    if (!seed || S.mode !== 'play') { mark.hidden = true; mark.classList.remove('open'); return; }\n"
  "    mark.hidden = false; mark.classList.remove('open');\n"
  "    mark.setAttribute('aria-label', `A thread opens: ${seed.current || 'unnamed'}`);\n"
  "    mark.innerHTML = `<span>Thread</span>${seed.current ? `<em>${esc(seed.current)}</em>` : ''}`;\n"
  "}\n"
  "function renderMindBanner() {"),
])

css = """
/* ---- undercurrents (2026-11-08): a printed THREAD mark on the beat that carries a seed; tap shows which current ---- */
#seed-mark { height: 24px; width: auto; max-width: 62%; padding: 0 2px; margin-left: 14px; display: inline-flex; align-items: center; gap: 8px; overflow: hidden; font-family: var(--caps); font-size: 11px; font-weight: 700; letter-spacing: .22em; text-transform: uppercase; color: var(--paper); border: 0; border-bottom: 1px dotted var(--vermilion); border-radius: 0; background: transparent; }
#seed-mark em { display: none; font-style: normal; letter-spacing: .08em; color: var(--mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#seed-mark.open em { display: inline; }
#scrub .scrub-tick.seed { width: 5px; height: 5px; background: transparent; box-shadow: 0 0 0 1.5px var(--vermilion); }
/* the current's name opens ABOVE the mark, so the obi row never changes width (the beat counter wrapped, 2026-11-08) */
#seed-mark { position: relative; overflow: visible; }
#seed-mark.open em { display: block; position: absolute; left: 0; bottom: calc(100% + 6px); z-index: 7; max-width: 240px; padding: 5px 8px; background: var(--ink); border-top: 1px solid var(--vermilion); color: var(--paper); font-size: 11px; letter-spacing: .1em; }
#pageno, #scrub-row #take { white-space: nowrap; }
"""
p = os.path.join(ROOT, 'public', 'bunko.css'); s = open(p, encoding='utf-8').read()
if 'undercurrents (2026-11-08)' not in s:
    open(p, 'a', encoding='utf-8', newline='\r\n').write(css); print('patched public/bunko.css')

p = os.path.join(ROOT, 'public', 'sw.js'); s = open(p, encoding='utf-8').read()
assert "vnp-shell-v40" in s; open(p, 'w', encoding='utf-8', newline='\r\n').write(s.replace("vnp-shell-v40", "vnp-shell-v41")); print('sw shell v41')
