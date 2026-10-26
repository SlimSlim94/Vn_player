"""2026-10-26: (1) every sheet got the same width, but Sean's sheets are full-body (eyes at y≈.15, eye spacing ≈.066 of the
sheet) while Momo's and Bakugo's are closer crops (eyes at ≈.35, spacing ≈.08-.09), so Sean stood a head smaller; each actor
is now scaled by its character's median eye spacing so heads match. (2) Face crops (.face img) were sized width% × height%
of their box, which stretched them in any non-square box (the cut-in eye stripe: 440×162 from a 640×640 sheet); the image
now keeps its aspect (height only) and is centred on the face with a translate.   python tools/patch-scale.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'public', 'app.js'), [
    ("""    return `<span class="${cls} face"><img src="${sp.src}" alt="" style="width:${(z * 100).toFixed(0)}%;height:${(z * 100).toFixed(0)}%;left:${(50 - f.x * z * 100).toFixed(1)}%;top:${(50 - cy * z * 100).toFixed(1)}%"></span>`;
}""",
     """    // the sheet keeps its aspect (height only) and is pulled so the face sits at the box's centre whatever the box's shape (the eye stripe is 68×28)
    return `<span class="${cls} face"><img src="${sp.src}" alt="" style="height:${(z * 100).toFixed(0)}%;--ax:${(-f.x * 100).toFixed(1)}%;--ay:${(-cy * 100).toFixed(1)}%"></span>`;
}
// how big a character's head is on its sheets (median eye spacing over every stem and look): sheets are not shot at one scale
const FD = new Map();
function charFd(key) {
    if (FD.has(key)) return FD.get(key);
    const all = Object.entries(INDEX()).filter(([k]) => k === key || k.startsWith(key + '@') || k.startsWith(key + '_')).flatMap(([, e]) => Object.values(e?.eyes || {}));
    const v = all.filter((p) => p && p.length >= 2).map((p) => Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1])).filter((d) => d > .05 && d < .16).sort((a, b) => a - b);
    const fd = v.length ? v[Math.floor(v.length / 2)] : .082; FD.set(key, fd); return fd;
}"""),
    ("""    for (const w of want) { const a = [...el.children].find((x) => x.dataset.key === w.key); if (!a) continue; const f = faceOf(w.sprite); a.style.setProperty('--sw', `${sw}px`); a.style.setProperty('--fy', String(f.y)); a.style.setProperty('--top', `${Math.round(eyeAt - f.y * sw)}px`);""",
     """    for (const w of want) { const a = [...el.children].find((x) => x.dataset.key === w.key); if (!a) continue; const f = faceOf(w.sprite);
        const swi = Math.min(Math.round(fw * 1.35), Math.round(sw * Math.max(.8, Math.min(1.45, .082 / charFd(w.key)))));   // heads the same size: a full-body sheet (Sean) is enlarged to match a close crop (Momo)
        a.style.setProperty('--sw', `${swi}px`); a.style.setProperty('--fy', String(f.y)); a.style.setProperty('--top', `${Math.round(eyeAt - f.y * swi)}px`);"""),
])

patch(os.path.join(ROOT, 'public', 'style.css'), [
    (""".face img { position: absolute; max-width: none; max-height: none; object-fit: fill !important; object-position: 0 0 !important; transform: none !important; }""",
     """.face img { position: absolute; left: 50% !important; top: 50% !important; width: auto !important; max-width: none; max-height: none; object-fit: unset !important; object-position: 0 0 !important; transform: translate(var(--ax, -50%), var(--ay, -50%)) !important; }
#sub-cutin .ci-eyes.face img { transform: translate(var(--ax, -50%), var(--ay, -50%)) skewX(10deg) !important; }   /* the stripe is skewed; the face is not */"""),
])
print('patched app.js, style.css')
