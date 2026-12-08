// Sound effects (2026-10-29): a fixed bank of short stingers (public/sfx, made by tools/make-sfx.py) played from what the
// writer ALREADY marks up: <fx type>, onomatopoeia in vb-sfx spans or an fx text, <weather> (a loop), <scene> cuts, a reply
// with phone texts, <fight>. No new tags are asked of the writer. Clips go through the same AudioContext as the voices
// (so Spotify keeps playing), under their own master gain; the toggle and volume live in localStorage.
let bank = null, getCtx = null, master = null, ambient = null, ambientName = null, wordIndex = null;
const buffers = new Map();
const st = { on: (() => { try { return localStorage.getItem('vnp_sfx') !== '0'; } catch { return true; } })(), vol: (() => { try { const v = Number(localStorage.getItem('vnp_sfx_vol')); return Number.isFinite(v) && localStorage.getItem('vnp_sfx_vol') != null ? v : 0.6; } catch { return 0.6; } })() };
export const state = st;
export async function init({ context }) {
    getCtx = context;
    try { bank = await (await fetch('/sfx/bank.json', { cache: 'no-cache' })).json(); } catch { bank = null; }
    return !!bank;
}
export const ready = () => !!bank;
function out() {   // the context and the bank's master gain (rebuilt if the context was replaced)
    const c = getCtx?.(); if (!c) return null;
    if (!master || master.context !== c) { master = c.createGain(); master.connect(c.destination); }
    master.gain.value = st.on ? st.vol : 0; return c;
}
async function buffer(name) {
    const c = out(); const meta = bank?.clips?.[name]; if (!c || !meta) return null;
    if (buffers.has(name)) return buffers.get(name);
    // a failed fetch or decode is forgotten after a minute so the sound can come back (it used to stay silent until a reload)
    const p = (async () => { try { const r = await fetch('/sfx/' + meta.file); if (!r.ok) throw new Error('sfx ' + r.status); return await c.decodeAudioData(await r.arrayBuffer()); } catch { setTimeout(() => { if (buffers.get(name) === p) buffers.delete(name); }, 60000); return null; } })();
    buffers.set(name, p); return p;
}
async function start(name, { gain = 1, loop = false } = {}) {
    const c = out(); if (!c) return null;
    if (c.state !== 'running') { try { await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 300))]); } catch { /* locked until a tap */ } }
    if (c.state !== 'running') return null;
    const b = await buffer(name); if (!b) return null;
    const src = c.createBufferSource(); src.buffer = b; src.loop = loop;
    const g = c.createGain(); g.gain.value = (bank.clips[name].gain ?? 1) * gain; src.connect(g); g.connect(master); src.start();
    return src;
}
/** Play one clip by bank name (silent when off or unknown). */
export function play(name, opts) { if (!st.on || !bank?.clips?.[name]) return; start(name, opts).catch(() => {}); }
/** An <fx type="…" text="…"/> cue: the type's clip, else the onomatopoeia in its text. */
export function fx(type, text) { const n = bank?.fx?.[String(type || '').toLowerCase()]; if (n) return play(n); if (text) return word(text); }
const normWord = (w) => String(w).toUpperCase().replace(/[^A-Z]/g, '').replace(/(.)\1+/g, '$1');
/** An onomatopoeia ("KRAK", "BZZZT"): the matching clip, else nothing. */
export function word(text) {
    if (!bank) return;
    if (!wordIndex) { wordIndex = new Map(); for (const [clip, ws] of Object.entries(bank.words || {})) for (const w of ws) wordIndex.set(normWord(w), clip); }
    const n = normWord(text); if (!n) return;
    const clip = wordIndex.get(n) || [...wordIndex].find(([k]) => k.length >= 3 && (n.startsWith(k) || k.startsWith(n) && n.length >= 3))?.[1] || [...wordIndex].find(([k]) => k.length >= 4 && n.includes(k))?.[1];   // VMKRAKOM has a KRAK in it
    if (clip) return play(clip);
}
/** The sound-effect words on a page: the writer's <span class="vb-sfx">KRAK</span> marks. */
export function wordsOn(pageText) { return [...String(pageText || '').matchAll(/<span\b[^>]*class="[^"]*\bvb-sfx\b[^"]*"[^>]*>([^<]{1,24})<\/span>/gi)].map((m) => m[1].trim()).filter(Boolean); }
/** A story event with a clip: scene (a cut), phone (texts landed), fight, milestone. */
export function event(kind) { const n = bank?.events?.[kind]; if (n) return play(n); }
/** The weather loop for a page (null stops it); the same type keeps playing across pages. */
export async function weather(type) {
    const n = type ? bank?.weather?.[type] || null : null;
    if (n === ambientName && (ambient || !n)) return;
    stopAmbient(); ambientName = n; if (!n || !st.on) return;
    const src = await start(n, { loop: true }).catch(() => null);
    if (ambientName !== n) { try { src?.stop(); } catch { /* gone */ } return; }
    ambient = src;
}
function stopAmbient() { try { ambient?.stop(); } catch { /* already */ } ambient = null; }
/** Settings: on/off and volume (0–1), remembered on this device. */
export function set({ on, vol } = {}) {
    if (on != null) { st.on = !!on; try { localStorage.setItem('vnp_sfx', st.on ? '1' : '0'); } catch { /* private mode */ } }
    if (vol != null) { st.vol = Math.max(0, Math.min(1, Number(vol) || 0)); try { localStorage.setItem('vnp_sfx_vol', String(st.vol)); } catch { /* private mode */ } }
    if (master) master.gain.value = st.on ? st.vol : 0;
    if (!st.on) { stopAmbient(); ambientName = null; }
}
