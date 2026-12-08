# Even sprite cut (2026-11-08, user: "the sprites are all cut on different parts. Some people are cut by the waist and some lower. Can we
# standardize that and make everyone even"). The stage sizes every sheet so the faces match and puts every eye line at the same
# height, but each set was drawn with its own crop: measured in eye-widths below the eyes the art runs from ~6 (close crops) to 25
# (full bodies), so each set ended at its own line. Now every sprite fades out at the SAME body line, CUT_D eye-widths below the eyes
# (about the waist, where the line block begins), over FADE_D; a set whose art ends sooner fades softly at its own edge instead of
# stopping hard. The rig's shader applies it (uniform cut, in sheet coordinates); the DOM sprite gets the same as a CSS mask.
#   python tools/patch-even-cut.py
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
 ("        a.style.setProperty('--sw', `${swi}px`); a.style.setProperty('--fy', String(f.y)); a.style.setProperty('--top', `${Math.round(eyeAt - f.y * swi)}px`);",
  "        a.style.setProperty('--sw', `${swi}px`); a.style.setProperty('--fy', String(f.y)); a.style.setProperty('--top', `${Math.round(eyeAt - f.y * swi)}px`);\n"
  "        // everyone ends at the same body line (2026-11-08): CUT_D eye-widths below the eyes, faded over FADE_D; a shorter crop fades at its own edge\n"
  "        { const fd = f.fd || .08, cb = Math.min(1, f.y + CUT_D * fd), ca = Math.max(f.y + 2 * fd, cb - FADE_D * fd); a.style.setProperty('--cut-a', ca.toFixed(4)); a.style.setProperty('--cut-b', cb.toFixed(4)); }"),
 ("function renderCast() {",
  "const CUT_D = 7.0, FADE_D = 1.2;   // the even cut, in eye-widths below the eyes (renderCast)\nfunction renderCast() {"),
])
# the backdrop (Origin) is never cut
s = open(os.path.join(ROOT, 'public', 'app.js'), encoding='utf-8').read()
old = "a.classList.add('backdrop');"
assert s.count(old) == 1
s = s.replace(old, "a.classList.add('backdrop'); a.style.setProperty('--cut-a', '2'); a.style.setProperty('--cut-b', '3');")
open(os.path.join(ROOT, 'public', 'app.js'), 'w', encoding='utf-8', newline='\r\n').write(s); print('patched public/app.js (backdrop)')

patch('public/rig.mjs', [
 ("uniform vec4 eA0, eA1, eB0, eB1; uniform float blink,",
  "uniform vec4 eA0, eA1, eB0, eB1; uniform vec2 cut; uniform float blink,"),
 ("  gl_FragColor=c*alpha; }`;",
  "  gl_FragColor=c*alpha*(1.-smoothstep(cut.x, cut.y, v.y)); }`;   // the even cut (2026-11-08): every sprite fades out at the same body line"),
 ("            gl.uniform4f(P.U.rect, cx - s * (.5 + pad), top - s * pad, s * (1 + 2 * pad), s * (1 + 2 * pad)); gl.uniform1f(P.U.pad, pad);",
  "            gl.uniform4f(P.U.rect, cx - s * (.5 + pad), top - s * pad, s * (1 + 2 * pad), s * (1 + 2 * pad)); gl.uniform1f(P.U.pad, pad);\n"
  "            { const ca = parseFloat(a.style.getPropertyValue('--cut-a')), cb = parseFloat(a.style.getPropertyValue('--cut-b')); gl.uniform2f(P.U.cut, Number.isFinite(ca) ? ca : 2, Number.isFinite(cb) ? cb : 3); }"),
])

css = """
/* ---- the even cut (2026-11-08): the DOM sprite (no WebGL) fades at the same body line as the rig's shader ---- */
.actor .sprite img { -webkit-mask-image: linear-gradient(to bottom, #000 calc(var(--cut-a, 2) * 100%), transparent calc(var(--cut-b, 3) * 100%)); mask-image: linear-gradient(to bottom, #000 calc(var(--cut-a, 2) * 100%), transparent calc(var(--cut-b, 3) * 100%)); }
"""
p = os.path.join(ROOT, 'public', 'bunko.css'); s = open(p, encoding='utf-8').read()
if 'the even cut (2026-11-08)' not in s:
    open(p, 'a', encoding='utf-8', newline='\r\n').write(css); print('patched public/bunko.css')

p = os.path.join(ROOT, 'public', 'sw.js'); s = open(p, encoding='utf-8').read()
assert "vnp-shell-v44" in s; open(p, 'w', encoding='utf-8', newline='\r\n').write(s.replace("vnp-shell-v44", "vnp-shell-v45")); print('sw shell v45')
