"""Never an invisible character (2026-11-08). With the WebGL rig on, every DOM sprite image was hidden whether or not the rig
had actually drawn that person, so a sheet still loading, or a lost WebGL context (phones drop it under memory pressure),
left an empty stage. Now:
- rig.mjs marks each actor it really painted this frame with .rigdrawn (class changes only when the state flips) and,
  on webglcontextlost, stops drawing and clears the marks.
- style.css hides the DOM image only for .rigdrawn actors, so anyone the rig isn't painting shows as the plain sprite.
- sw.js: shell v47 so phones pick this up (also carries the "Which run" row).
Keeps line endings; backups *.pre-rigfallback.bak.   python -I tools/patch-rig-fallback.py   (from vn-player)"""
import os, shutil, sys

def patch(p, edits, marker):
    raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
    if marker in s: print(p, 'already patched'); return
    for old, new in edits:
        if s.count(old) != 1: sys.exit(f'{p}: anchor found {s.count(old)}x: {old[:80]!r}')
        s = s.replace(old, new)
    if not os.path.exists(p + '.pre-rigfallback.bak'): shutil.copyfile(p, p + '.pre-rigfallback.bak')
    open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')

R = os.path.join('public', 'rig.mjs')
patch(R, [
    ("    if (!gl) { cv.remove(); return null; }",
     "    if (!gl) { cv.remove(); return null; }\n"
     "    // a lost context (phones drop WebGL under memory pressure) draws nothing: stop, and let the DOM sprites show (2026-11-08)\n"
     "    let lost = false;\n"
     "    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; for (const a of castEl.querySelectorAll('.actor.rigdrawn')) a.classList.remove('rigdrawn'); });"),
    ("        if (!rig.on || document.hidden) return;",
     "        if (!rig.on || document.hidden || lost) return;"),
    ("        for (const a of actors) {\n            const c = CH.get(a.dataset.key); if (!c?.cur) continue;",
     "        // .rigdrawn = this actor was really painted this frame; only those hide their DOM image (style.css)\n"
     "        const painted = new Set();\n"
     "        for (const a of actors) {\n            const c = CH.get(a.dataset.key); if (!c?.cur) continue;"),
    ("            gl.drawArrays(gl.TRIANGLES, 0, 6);\n        }\n    }",
     "            gl.drawArrays(gl.TRIANGLES, 0, 6); painted.add(a);\n        }\n"
     "        for (const a of actors) { const on = painted.has(a); if (a.classList.contains('rigdrawn') !== on) a.classList.toggle('rigdrawn', on); }\n    }"),
], 'rigdrawn')
S = os.path.join('public', 'style.css')
patch(S, [
    ("#frame.rig .actor .sprite img, #frame.rig .actor .eye { visibility: hidden; }",
     "#frame.rig .actor.rigdrawn .sprite img, #frame.rig .actor.rigdrawn .eye { visibility: hidden; }   /* only where the rig really painted (2026-11-08) */"),
], 'rigdrawn')
W = os.path.join('public', 'sw.js')
patch(W, [("const SHELL = 'vnp-shell-v46'", "const SHELL = 'vnp-shell-v47'")], "vnp-shell-v47")
