# Thought strip + wrench (2026-11-08, user: "Right now the thought HUD is only on a tab can I make it always there on the top. When the
# tool HUD comes from being toggled on via menu click it can be behind it. Also I noticed the tool menu is on the right side can we make
# it a wrench symbol and on the left and easily clickable"). The collapsed #mind-bar becomes a one-line strip pinned to the top of the
# stage (who + the thought, tap to open the note downward); the rail (#dock, z 6) covers it when open; the obi's THOUGHT mark retires.
# The rail's launcher (#dock-tab) becomes a 44px wrench at the far left of the running head, spanning both rows.
#   python tools/patch-strip-wrench.py
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(rel, pairs):
    p = os.path.join(ROOT, rel); s = open(p, encoding='utf-8').read()
    for old, new in pairs:
        n = s.count(old)
        assert n == 1, f'{rel}: anchor x{n}: {old[:80]!r}'
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8', newline='\r\n').write(s); print('patched', rel)   # the repo's files are CRLF

patch('public/app.js', [
 ("    const dockUp = !!$('#dock');   // the dock row sits above the banner; its idle capsule stays at the top-left, so the banner keeps the offset while idle too (it overlapped the capsule)\n"
  "    const topOffset = `${(dockUp ? 44 : 0) + ((!$('#nowplaying').hidden || !$('#status').hidden) ? 38 : 10)}px`;\n",
  "    // the thought strip is pinned to the top of the stage (2026-11-08); the tool rail covers it while it is open\n"
  "    const topOffset = `${(!$('#nowplaying').hidden || !$('#status').hidden) ? 38 : 0}px`;\n"),
 ("    mark.hidden = false; mark.textContent = 'Thought';",
  "    mark.hidden = true; mark.textContent = 'Thought';   // retired 2026-11-08: the strip at the top is always visible"),
 ("        <span class=\"mind-tag\">Telepathy</span>\n",
  "        <span class=\"mind-tag\">Telepathy</span>\n"
  "        ${S.mindOpen ? '' : `<span class=\"mind-line\"><b>${esc(active.who)}</b>${inline(quoteText.replace(/^[\"“]|[\"”]$/g, ''))}</span>`}\n"),
])

patch('public/dock.mjs', [
 ("<button type=\"button\" id=\"dock-tab\" aria-label=\"Show the add-ons\">⋯</button>",
  "<button type=\"button\" id=\"dock-tab\" aria-label=\"Tools\" title=\"Tools\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M14.7 6.3a4 4 0 0 0-5.2 5.2L3.6 17.4a1.6 1.6 0 0 0 2.3 2.3l5.9-5.9a4 4 0 0 0 5.2-5.2l-2.5 2.5-2.3-.6-.6-2.3 2.5-2.5z\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\"/></svg></button>"),
 ("$('#topbtns').appendChild(tab);", "$('#bar-top').prepend(tab);"),
 ("    $('#frame').addEventListener('pointerdown', wake, { passive: true });
",
  "    // (2026-11-08) no longer woken by a tap on the stage: the rail is a toggle on the wrench only (a stage tap opened it under the thought strip)
"),
])

css = """
/* ---- the thought strip (2026-11-08): pinned to the top of the stage, always visible; the tool rail may cover it ---- */
#mind-bar { z-index: 4; }
#mind-bar.collapsed { display: flex !important; align-items: center; top: 0 !important; bottom: auto; left: 0; right: 0; width: auto; height: 34px; padding: 0 8px 0 12px; background: rgba(7, 7, 11, 0.86); border: 0; border-bottom: 1px solid var(--mind-color, var(--vermilion)); border-radius: 0; box-shadow: none; }
#mind-bar.collapsed .mind-head { position: static; display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; }
#mind-bar.collapsed .mind-tag { position: static; writing-mode: horizontal-tb; transform: none; flex: none; font-size: 10.5px; letter-spacing: .22em; color: var(--mind-color, var(--vermilion)); }
#mind-bar.collapsed .mind-line { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font: italic 13.5px/1.2 var(--serif); color: var(--paper); }
#mind-bar.collapsed .mind-line b { font: 700 10.5px/1 var(--caps); letter-spacing: .14em; text-transform: uppercase; color: var(--mind-color, var(--vermilion)); margin-right: 8px; }
#mind-bar.collapsed .mind-toggle { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; }
#mind-bar:not(.collapsed) { top: 0 !important; bottom: auto; max-height: 58%; border-top: 0; border-bottom: 1px solid var(--vermilion); }
body.dock-open #mind-bar.collapsed { visibility: visible; }   /* the rail simply covers it */
#frame:has(#mind-bar.collapsed) #sub { left: 20px; }
#mind-mark { display: none !important; }
/* ---- the wrench (2026-11-08): the rail's launcher, far left of the running head, both rows tall ---- */
#bar-top { grid-template-columns: 44px minmax(0, 1fr) auto; grid-template-areas: "tool day btns" "tool where where"; }
#dock-tab { grid-area: tool; align-self: stretch; width: 44px !important; height: auto !important; min-height: 44px; margin-left: -6px; display: grid; place-items: center; color: var(--vermilion) !important; }
#dock-tab svg { width: 22px; height: 22px; }
@media (min-width: 900px) { #bar-top { grid-template-columns: 44px auto minmax(0, 1fr) auto; grid-template-areas: "tool day where btns"; } }
"""
p = os.path.join(ROOT, 'public', 'bunko.css'); s = open(p, encoding='utf-8').read()
if 'the thought strip (2026-11-08)' not in s:
    open(p, 'a', encoding='utf-8', newline='\r\n').write(css); print('patched public/bunko.css')

p = os.path.join(ROOT, 'public', 'sw.js'); s = open(p, encoding='utf-8').read()
assert "vnp-shell-v41" in s; open(p, 'w', encoding='utf-8', newline='\r\n').write(s.replace("vnp-shell-v41", "vnp-shell-v42")); print('sw shell v42')
