// Ultimate moves (2026-11-01): a named special on a page (the <fight> tag's name, its owner calling it out in their own line,
// or an <fx type="ultimate">) cuts the stage to that move's painted plate (public/ult/, ult.json) for the page and the next,
// with a charge-up dim, an impact frame, a tinted flash, shockwave rings, pops, a heavy shake and the move's name slammed
// on screen. Reduced motion keeps the plate swap and the title only.
let MOVES = [];
export const ready = fetch('/ult/ult.json').then((r) => (r.ok ? r.json() : null)).then((d) => { MOVES = d?.moves || []; }).catch(() => {});

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const said = (text, name) => (' ' + norm(text) + ' ').includes(' ' + norm(name) + ' ');

// { m: move, who, name: the move as called } or null; a fighter's own move wins when two share a name (Detroit Smash: Deku's or All Might's)
export function findUlt({ fight, fightWho, speaker, line, fx, onStage = [] }) {
    if (fight?.name) {
        const hits = MOVES.filter((m) => [...m.names, ...(m.fightNames || [])].some((n) => said(fight.name, n)));   // fightNames: too common to catch in a line (Momo's "Creation")
        const m = hits.find((x) => x.who === fightWho) || hits[0]; if (m) return { m, who: fightWho || m.who, name: fight.name };
    }
    if (speaker && line) { for (const m of MOVES) { const n = m.who === speaker && m.names.find((x) => said(line, x)); if (n) return { m, who: speaker, name: n }; } }
    if (fx?.type === 'ultimate') { const who = speaker || onStage[0]; const m = MOVES.find((x) => x.who === who); if (m) return { m, who }; }
    return null;
}
// the stadium plates repaint the festival arena; everywhere else gets the open plate
export function plateFor(m, { sceneFile = '', gold = false } = {}) {
    const p = m.plates || {}; const arena = /stadium|arena|festival/i.test(sceneFile);
    return (arena && gold && p.stadiumGold) || (arena && p.stadium) || p.open;
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function layer(cls, vars = {}) {
    const fx = document.getElementById('fx'); if (!fx) return null;
    const d = document.createElement('div'); d.className = cls; for (const [k, v] of Object.entries(vars)) d.style.setProperty(k, v); fx.appendChild(d); return d;
}
const drop = (d, ms) => d && setTimeout(() => d.remove(), ms);
function frameFx(cls, ms) { const f = document.getElementById('frame'); if (!f) return; f.classList.remove(cls); void f.offsetWidth; f.classList.add(cls); setTimeout(() => f.classList.remove(cls), ms); }

export function ring(color, n = 1) { if (reduced()) return; for (let i = 0; i < n; i++) setTimeout(() => drop(layer('ult-ring', { '--c': color }), 900), i * 140); }
export function pops(color, n = 6) {
    if (reduced()) return;
    for (let i = 0; i < n; i++) drop(layer('ult-pop', { '--c': color, left: `${14 + Math.random() * 72}%`, top: `${18 + Math.random() * 56}%`, '--d': `${i * 45}ms`, '--s': (.6 + Math.random() * .9).toFixed(2) }), 1000);
}
export function shake(heavy = false) { if (!reduced()) frameFx(heavy ? 'ult-shake' : 'shake', heavy ? 950 : 600); }

// the whole beat; onSwap runs on the impact frame (the plate change)
export function play({ title, color, onSwap }) {
    if (reduced()) { onSwap?.(); const t = layer('ult-title', { '--c': color }); if (t) t.textContent = title; drop(t, 2300); return; }
    const dim = layer('ult-dim', { '--c': color }), conv = layer('ult-converge', { '--c': color });
    setTimeout(() => {
        dim?.classList.add('out'); drop(dim, 450); drop(conv, 60);
        onSwap?.();
        frameFx('ult-impact', 260);
        drop(layer('ult-flash', { '--c': color }), 700);
        ring(color, 2); pops(color, 9); shake(true);
        const t = layer('ult-title', { '--c': color }); if (t) t.textContent = title; drop(t, 2300);
        // the cast and the thought panel step back for a beat so the move's plate fills the screen
        document.body.classList.remove('ult-on'); void document.body.offsetWidth; document.body.classList.add('ult-on'); setTimeout(() => document.body.classList.remove('ult-on'), 3000);
    }, 420);
}

// ---- Impact frames + hit-stop (2026-12-04, user) ----
// A landed hit: two impact frames (an inverted mono negative, then a hard black-and-white frame with a burst of speed lines),
// a short freeze where the whole stage holds still (CSS animations paused, and the rig/overlay clock stops via
// window.__vnClock), then the release: the caller plays its shake, rings and pops. Returns the ms until the release
// (0 = play now: reduced motion, or another hit started less than half a second ago).
let frozenAt = null, frozenTotal = 0, lastHit = 0;
window.__vnClock = () => ((frozenAt ?? performance.now()) - frozenTotal) / 1000;
function freeze(ms) {
    if (frozenAt != null) return; frozenAt = performance.now();
    setTimeout(() => { frozenTotal += performance.now() - frozenAt; frozenAt = null; }, ms);
}
export function hit({ heavy = false, color = '#ffffff', x = 50, y = 46 } = {}) {
    const t = performance.now(); if (reduced() || t - lastHit < 500) return 0; lastHit = t;
    const f = document.getElementById('frame'); if (!f) return 0;
    const F1 = 55, F2 = 60, HOLD = heavy ? 190 : 120;
    const a = layer('imp-neg'); drop(a, F1);
    setTimeout(() => { drop(layer('imp-burst', { '--x': `${x}%`, '--y': `${y}%`, '--c': color }), F2); }, F1);
    setTimeout(() => { f.classList.add('hitstop'); freeze(HOLD); setTimeout(() => f.classList.remove('hitstop'), HOLD); }, F1 + F2);
    return F1 + F2 + HOLD;
}
