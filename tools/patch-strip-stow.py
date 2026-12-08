# The thought strip can be stowed (2026-11-08, user: "For the thoughts tab let's make it toggleable from where it is so it doesn't take
# up so much of the screen all the time"). A small hide button at the strip's right end tucks it into a tiny TELEPATHY tab in the
# top-left corner; a tap on the tab brings the strip back. Remembered per phone (localStorage 'vnp-mind-stowed').
#   python tools/patch-strip-stow.py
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
 ("    mindWho: null, mindOpen: false, twEnd: 0,",
  "    mindWho: null, mindOpen: false, mindStowed: (() => { try { return localStorage.getItem('vnp-mind-stowed') === '1'; } catch { return false; } })(), twEnd: 0,"),
 ("    bar.classList.toggle('collapsed', !S.mindOpen);\n",
  "    bar.classList.toggle('collapsed', !S.mindOpen);\n    bar.classList.toggle('stowed', S.mindStowed && !S.mindOpen);   // tucked into a corner tab (2026-11-08)\n"),
 ("        <button type=\"button\" class=\"mind-toggle\" data-mind-toggle aria-label=\"${S.mindOpen ? 'Collapse thought' : 'Expand thought'}\">${S.mindOpen ? '▴' : '▾'}</button>\n",
  "        <button type=\"button\" class=\"mind-toggle\" data-mind-toggle aria-label=\"${S.mindStowed && !S.mindOpen ? 'Show the thought strip' : S.mindOpen ? 'Collapse thought' : 'Expand thought'}\">${S.mindOpen ? '▴' : '▾'}</button>\n"
  "        ${S.mindOpen ? '' : `<button type=\"button\" class=\"mind-stow\" data-mind-stow aria-label=\"Hide the thought strip\" title=\"Hide\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M6 15l6-6 6 6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></button>`}\n"),
 ("    if (e.target.closest('[data-mind-toggle]')) { S.mindOpen = !S.mindOpen; renderMindBanner(); return; }",
  "    if (e.target.closest('[data-mind-stow]')) { S.mindStowed = true; try { localStorage.setItem('vnp-mind-stowed', '1'); } catch { /* private mode */ } renderMindBanner(); return; }\n"
  "    if (e.target.closest('[data-mind-toggle]')) {\n"
  "        if (S.mindStowed && !S.mindOpen) { S.mindStowed = false; try { localStorage.setItem('vnp-mind-stowed', '0'); } catch { /* private mode */ } renderMindBanner(); return; }   // the corner tab brings the strip back\n"
  "        S.mindOpen = !S.mindOpen; renderMindBanner(); return;\n"
  "    }"),
])

css = """
/* ---- the thought strip can be stowed (2026-11-08): a hide button at its right end, a small corner tab brings it back ---- */
#mind-bar .mind-stow { position: relative; z-index: 2; flex: none; width: 34px; height: 34px; margin-right: -6px; display: grid; place-items: center; background: transparent; border: 0; color: var(--mute); }
#mind-bar .mind-stow svg { width: 16px; height: 16px; }
#mind-bar.collapsed.stowed { right: auto; width: auto; height: 24px; padding: 0 10px; border-bottom: 0; border-right: 1px solid var(--mind-color, var(--vermilion)); border-bottom-right-radius: 2px; }
#mind-bar.stowed .mind-line, #mind-bar.stowed .mind-stow { display: none; }
#mind-bar.stowed .mind-tag { font-size: 10px; }
"""
p = os.path.join(ROOT, 'public', 'bunko.css'); s = open(p, encoding='utf-8').read()
if 'the thought strip can be stowed' not in s:
    open(p, 'a', encoding='utf-8', newline='\r\n').write(css); print('patched public/bunko.css')

p = os.path.join(ROOT, 'public', 'sw.js'); s = open(p, encoding='utf-8').read()
assert "vnp-shell-v43" in s; open(p, 'w', encoding='utf-8', newline='\r\n').write(s.replace("vnp-shell-v43", "vnp-shell-v44")); print('sw shell v44')
