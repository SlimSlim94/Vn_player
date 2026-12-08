"""Stage revamp B + E (user, 2026-11-08: "let's do option b and e").
B, behind the deck: the line sits on a solid ink panel whose top edge is everyone's body line; the bodies run on behind it
   instead of fading out above the floor (they floated). Each sheet only fades at its own bottom edge, for the moments the
   deck is hidden. app.js STAGE_DECK = false brings back the old even cut.
E, the crowd steps back: with three or more on stage, everyone but the speaker is smaller and darker, scaled about their
   eye line so faces stay level (the rig darkens them too).
Keeps line endings; backups *.pre-stage-be.bak.   python -I tools/patch-stage-b-e.py   (from vn-player)"""
import os, shutil, sys

def patch(p, edits, marker):
    raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
    if marker in s: print(p, 'already patched'); return
    for old, new in edits:
        if old is None: s = s.rstrip('\n') + '\n' + new; continue
        if s.count(old) != 1: sys.exit(f'{p}: anchor found {s.count(old)}x: {old[:80]!r}')
        s = s.replace(old, new)
    if not os.path.exists(p + '.pre-stage-be.bak'): shutil.copyfile(p, p + '.pre-stage-be.bak')
    open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')

patch(os.path.join('public', 'app.js'), [
    ("const CUT_D = 7.0, FADE_D = 1.2;",
     "const STAGE_DECK = true;   // stage B (2026-11-08): bodies run on behind the deck panel; false = the old even cut below\nconst CUT_D = 7.0, FADE_D = 1.2;"),
    ("        { const fd = f.fd || .08, cb = Math.min(1, f.y + CUT_D * fd), ca = Math.max(f.y + 2 * fd, cb - FADE_D * fd); a.style.setProperty('--cut-a', ca.toFixed(4)); a.style.setProperty('--cut-b', cb.toFixed(4)); }",
     "        if (STAGE_DECK) { a.style.setProperty('--cut-a', '0.93'); a.style.setProperty('--cut-b', '1'); }   // only the sheet's own bottom edge fades; the deck hides the rest\n"
     "        else { const fd = f.fd || .08, cb = Math.min(1, f.y + CUT_D * fd), ca = Math.max(f.y + 2 * fd, cb - FADE_D * fd); a.style.setProperty('--cut-a', ca.toFixed(4)); a.style.setProperty('--cut-b', cb.toFixed(4)); }"),
], 'STAGE_DECK')

patch(os.path.join('public', 'rig.mjs'), [
    ("const lit = !anySpeaking ? .9 : speaking ? 1 : dimmed ? .66 : .85;",
     "const lit = !anySpeaking ? .9 : speaking ? 1 : dimmed ? (actors.length >= 3 ? .5 : .66) : .85;   // E: a crowd steps back further"),
], 'actors.length >= 3')

CROWD = ', '.join(f'#cast[data-n="{n}"] .actor' for n in (3, 4, 5, 6))
DIM = ', '.join(f'#cast[data-n="{n}"] .actor.dimmed' for n in (3, 4, 5, 6))
RIGDIM = ', '.join(f'#frame.rig #cast[data-n="{n}"] .actor.dimmed' for n in (3, 4, 5, 6))
patch(os.path.join('public', 'bunko.css'), [(None, f"""
/* ---- B, behind the deck (2026-11-08): the line sits on a solid ink panel; its top edge is everyone's body line, and the
   bodies run on behind it instead of fading out above the floor ---- */
#sub::before {{
  content: ''; position: absolute; z-index: -1; pointer-events: none;
  left: -20px; right: -20px; top: -24px; bottom: -16px;
  background: linear-gradient(180deg, rgba(9, 8, 13, 0.95) 0%, var(--ink) 44px);
  border-top: 1px solid rgba(242, 234, 216, 0.2);
  box-shadow: 0 -26px 38px -10px rgba(0, 0, 0, 0.6);
}}
/* ---- E, the crowd steps back (2026-11-08): three or more on stage, everyone but the speaker smaller and darker, scaled
   about their own eye line so the faces stay level ---- */
{CROWD} {{ transform-origin: 50% calc(var(--top, 200px) + var(--fy, 0.2) * var(--sw, 300px)); }}
{DIM} {{ transform: translateX(-50%) translateY(0) scale(0.86); filter: saturate(0.6) brightness(0.46) contrast(0.95) blur(0.6px); }}
{RIGDIM} {{ filter: none; }}
""")], 'B, behind the deck')

patch(os.path.join('public', 'sw.js'), [("const SHELL = 'vnp-shell-v47'", "const SHELL = 'vnp-shell-v48'")], 'vnp-shell-v48')
