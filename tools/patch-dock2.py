"""2026-10-26: the dock becomes a row under the scene line (still fades after six seconds), the telepathy banner slides
below it while it is awake, and the screens that pile up get clear-alls (offscreen, inner thoughts, injuries, the phone).
   python tools/patch-dock2.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VNFX = r'C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging\public\scripts\extensions\third-party\VN-Reaction-FX'

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(VNFX, 'engine-api.js'), [
    ("            else if (act === 'veto' && m) o.pending.splice(pi, 1);\n",
     "            else if (act === 'veto' && m) o.pending.splice(pi, 1);\n            else if (act === 'veto-all') o.pending = [];\n            else if (act === 'drop-all') o.approved = [];\n"),
    ("        innerRemove: (id) =>",
     "        innerClear: (usedOnly) => { const s = ctx().chatMetadata?.vnfx_inner; if (s?.list) { s.list = usedOnly ? s.list.filter((n) => n.used == null) : []; ctx().saveMetadata(); } return (ctx().chatMetadata?.vnfx_inner?.list || []); },\n"
     "        phoneClear: async (mesId) => { const m = ctx().chat?.[Number(mesId)]; if (!m?.extra?.vnfx_phone) return 'nothing'; m.extra.vnfx_phone = { texts: [], feed: null, at: m.extra.vnfx_phone.at || '', cleared: true }; await ctx().saveChat(); return 'cleared'; },\n"
     "        innerRemove: (id) =>"),
])

D = os.path.join(ROOT, 'public', 'dock.mjs')
patch(D, [
    ("    body.innerHTML = `<h3>Proposed · waiting for you</h3>",
     "    body.innerHTML = `<h3>Proposed · waiting for you${o.pending.length ? ` <button type=\"button\" class=\"dk-clear dk-danger\" data-off-all=\"veto-all\">Clear all (${o.pending.length})</button>` : ''}</h3>"),
    ("      <h3>Approved · waiting to surface</h3>",
     "      <h3>Approved · waiting to surface${o.approved.length ? ` <button type=\"button\" class=\"dk-clear dk-danger\" data-off-all=\"drop-all\">Drop all (${o.approved.length})</button>` : ''}</h3>"),
    ("        const b = e.target.closest('[data-off]'); if (!b) return; const id = b.closest('.dk-off')?.dataset.id; if (!id) return;",
     "        const all = e.target.closest('[data-off-all]'); if (all) { try { D.off = await api('offscreenAct', '', all.dataset.offAll); } catch (err) { note($('#off-note'), 'Failed: ' + err.message); } await renderOffscreen(); return; }\n        const b = e.target.closest('[data-off]'); if (!b) return; const id = b.closest('.dk-off')?.dataset.id; if (!id) return;"),
    ("      ${list.length ? list.map((n) => `<div class=\"dk-card dk-inner",
     "      ${list.length ? `<div class=\"dk-tools\"><button type=\"button\" data-inner-clear=\"used\">Clear used</button><button type=\"button\" class=\"dk-danger\" data-inner-clear=\"all\">Clear all</button></div>` : ''}\n      ${list.length ? list.map((n) => `<div class=\"dk-card dk-inner"),
    ("    $('#sheet-inner').addEventListener('click', async (e) => { const d = e.target.closest('[data-inner-del]'); if (!d) return;",
     "    $('#sheet-inner').addEventListener('click', async (e) => { const c = e.target.closest('[data-inner-clear]'); if (c) { try { await api('innerClear', c.dataset.innerClear === 'used'); await V().refresh(); renderInner(); badges(); } catch (err) { V().status('thoughts: ' + err.message); } return; } const d = e.target.closest('[data-inner-del]'); if (!d) return;"),
    ("until it heals.</p>${cards || '<p class=\"quiet\">Nobody is hurt.</p>'}",
     "until it heals.</p>${cards ? `<div class=\"dk-tools\"><button type=\"button\" class=\"dk-danger\" data-heal-all>Heal everyone</button></div>` : ''}${cards || '<p class=\"quiet\">Nobody is hurt.</p>'}"),
    ("    $('#sheet-injuries').addEventListener('click', async (e) => { const b = e.target.closest('[data-heal]'); if (!b) return;",
     "    $('#sheet-injuries').addEventListener('click', async (e) => {\n        if (e.target.closest('[data-heal-all]')) { try { const cur = await api('injuries', lastReply()) || {}; const entries = []; for (const [key, byPart] of Object.entries(cur)) for (const part of Object.keys(byPart)) entries.push({ key, part, lvl: 0, note: 'healed (player)' }); if (entries.length) await api('injuryRecord', entries, lastReply()); await V().refresh(); await renderInjuries(); } catch (err) { V().status('injury: ' + err.message); } return; }\n        const b = e.target.closest('[data-heal]'); if (!b) return;"),
    ("function wake() { const nav = $('#dock'); nav.classList.remove('idle'); clearTimeout(D.hideT); D.hideT = setTimeout(() => nav.classList.add('idle'), 6000); }",
     "function wake() { const nav = $('#dock'); const was = nav.classList.contains('idle'); nav.classList.remove('idle'); if (was) document.dispatchEvent(new CustomEvent('vnp:dock')); clearTimeout(D.hideT); D.hideT = setTimeout(() => { nav.classList.add('idle'); document.dispatchEvent(new CustomEvent('vnp:dock')); }, 6000); }"),
    ("aria-label=\"Show the add-ons\">›</button>", "aria-label=\"Show the add-ons\">⋯</button>"),
])

patch(os.path.join(ROOT, 'public', 'extras.mjs'), [
    ("<button type=\"button\" id=\"phone-remember\">Remember this update</button>` : ''}<p class=\"quiet ex-note\" id=\"phone-note\" hidden></p></div>`);",
     "<button type=\"button\" id=\"phone-remember\">Remember this update</button><button type=\"button\" id=\"phone-clear\" class=\"dk-danger\">Clear the phone</button>` : ''}<p class=\"quiet ex-note\" id=\"phone-note\" hidden></p></div>`);\n    const clr = $('#phone-clear'); if (clr) clr.onclick = async () => { try { await api('phoneClear', at); await V().refresh(); V().closeSheets(); V().status('phone cleared'); setTimeout(() => V().status(''), 2000); } catch (e) { note($('#phone-note'), e.message); } };"),
])

patch(os.path.join(ROOT, 'public', 'app.js'), [
    ("    const topOffset = (!$('#nowplaying').hidden || !$('#status').hidden) ? '38px' : '10px';",
     "    const dockUp = $('#dock') && !$('#dock').classList.contains('idle');   // the dock row sits above the banner while it is awake\n    const topOffset = `${(dockUp ? 44 : 0) + ((!$('#nowplaying').hidden || !$('#status').hidden) ? 38 : 10)}px`;"),
    ("window.addEventListener('resize', () => { if (S.cur >= 0) renderCast(); });",
     "window.addEventListener('resize', () => { if (S.cur >= 0) renderCast(); });\ndocument.addEventListener('vnp:dock', () => { if (S.cur >= 0) renderMindBanner(); });"),
])

C = os.path.join(ROOT, 'public', 'dock.css')
s = open(C, encoding='utf-8').read()
a = s.index('#dock {'); b = s.index('/* the add-on sheets */')
row = """#dock { position: absolute; left: 8px; right: 8px; top: 8px; z-index: 6; display: flex; flex-direction: row; flex-wrap: wrap; gap: 6px; align-items: center; }
#dock .dock-btn { position: relative; width: 34px; height: 34px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, .14); background: rgba(8, 11, 18, .42); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); color: #fff; opacity: .78; display: grid; place-items: center; padding: 0; transition: opacity .35s, transform .2s; }
#dock .dock-btn span { font-size: 17px; line-height: 1; filter: drop-shadow(0 1px 2px rgba(0, 0, 0, .8)); }
#dock .dock-btn:active { transform: scale(.92); opacity: 1; }
#dock .dock-badge { position: absolute; top: -3px; right: -3px; min-width: 15px; height: 15px; padding: 0 4px; border-radius: 8px; background: var(--accent); color: #040b14; font: 700 9.5px/15px var(--caps); letter-spacing: .04em; text-align: center; box-shadow: 0 0 0 2px rgba(8, 11, 18, .9); }
#dock-tab { position: absolute; left: 0; top: 0; width: 34px; height: 34px; border: 0; border-radius: 17px; background: rgba(8, 11, 18, .32); color: rgba(255, 255, 255, .8); font: 700 16px/1 var(--caps); padding: 0; opacity: 0; pointer-events: none; transition: opacity .35s; }
#dock.idle .dock-btn { opacity: 0; pointer-events: none; }
#dock.idle #dock-tab { opacity: .5; pointer-events: auto; }
#frame.dim #dock, #script:not([hidden]) ~ #dock { opacity: 0; pointer-events: none; }
#mind-bar { transition: top .3s var(--ease); }
@media (min-width: 600px) { #dock { left: 12px; top: 12px; } #dock .dock-btn { width: 38px; height: 38px; } }

.dk-tools { display: flex; gap: 8px; margin: 4px 0 8px; }
.dk-tools button, .dk-clear { width: auto; height: 30px; padding: 0 12px; border-radius: 15px; font-size: 12.5px; font-weight: 600; }
h3 .dk-clear { float: right; margin-top: -4px; }

"""
s = s[:a] + row + s[b:]
open(C, 'w', encoding='utf-8', newline='').write(s)
print('patched engine-api.js, dock.mjs, dock.css, extras.mjs, app.js')
