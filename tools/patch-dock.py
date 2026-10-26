"""2026-10-26: the dock of add-on launchers (public/dock.mjs + dock.css), the bridge functions it needs (offscreen moves,
inner thoughts, milestones), the HUD sheet slimmed to the writer's HUD + peek + recall, the injuries panel moved out of
extras.mjs.   python tools/patch-dock.py"""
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
    ("import { milestones } from './chronicle.js';\n", "import { milestones } from './chronicle.js';\nimport { proposeOffscreen, offInject } from './plot-muse.js';\nimport { dayAt } from './clock.js';\n"),
    ("        milestones: () => milestones(),\n",
     "        milestones: () => milestones(),\n"
     "        milestoneAdd: (who, text) => { const m = ctx().chatMetadata; m.vnfx_milestones ||= { list: [], scanned: false }; m.vnfx_milestones.list ||= []; const chat = ctx().chat || []; let at = chat.length - 1; while (at > 0 && chat[at]?.is_user) at--; m.vnfx_milestones.list.push({ id: Math.random().toString(36).slice(2, 10), who: String(who || '—').trim(), text: String(text || '').trim(), mesId: at, day: Math.max(1, dayAt(at)), src: 'user' }); ctx().saveMetadata(); return milestones(); },\n"
     "        milestoneRemove: (id) => { const j = ctx().chatMetadata?.vnfx_milestones; if (j?.list) { j.list = j.list.filter((x) => x.id !== id); ctx().saveMetadata(); } return milestones(); },\n"
     "        // the world moving off-screen (plot-muse.js): proposals wait for the player; approved moves ride in the writer's notes until they surface\n"
     "        offscreen: () => { const o = ctx().chatMetadata?.vnfx_offscreen || { pending: [], approved: [] }; return { pending: o.pending || [], approved: (o.approved || []).filter((a) => !a.surfaced) }; },\n"
     "        offscreenSeen: () => { const o = ctx().chatMetadata?.vnfx_offscreen; if (o?.pending) { o.pending.forEach((m) => { m.seen = true; }); ctx().saveMetadata(); } return 'ok'; },\n"
     "        offscreenPropose: async (actor) => { await proposeOffscreen({ reason: 'asked by the player', actor: actor || null, quiet: true }); return window.vnfxApi.offscreen(); },\n"
     "        offscreenAct: (id, act) => { const o = ctx().chatMetadata?.vnfx_offscreen; if (!o) return null; o.pending ||= []; o.approved ||= []; const pi = o.pending.findIndex((m) => m.id === id); const m = o.pending[pi];\n"
     "            if (act === 'approve' && m) { o.pending.splice(pi, 1); o.approved.push({ ...m, approvedAt: (ctx().chat || []).length - 1, surfaced: false }); }\n"
     "            else if (act === 'veto' && m) o.pending.splice(pi, 1);\n"
     "            else if (act === 'surfaced' || act === 'drop') { const ai = o.approved.findIndex((a) => a.id === id); if (ai >= 0) o.approved.splice(ai, 1); }\n"
     "            ctx().saveMetadata(); try { offInject(); } catch { /* no prompt yet */ } return window.vnfxApi.offscreen(); },\n"
     "        // inner thoughts (inner.js): the queue, and removing one before it is used\n"
     "        innerRemove: (id) => { const s = ctx().chatMetadata?.vnfx_inner; if (s?.list) { s.list = s.list.filter((n) => n.id !== id); ctx().saveMetadata(); } return (ctx().chatMetadata?.vnfx_inner?.list || []); },\n"),
])

patch(os.path.join(ROOT, 'public', 'app.js'), [
    ("    section('Inner thoughts queued', (st.inner || []).filter((x) => !x.used), (x) => `<b>${esc(x.who || '')}</b>${esc(x.text || x.raw || '')}`);\n", ""),
    ("    section('Minds', st.minds, (x) => typeof x === 'string' ? esc(x) : `<b>${esc(x.who || x.name || '')}</b>${esc(x.text || x.note || x.mind || JSON.stringify(x))}`);\n", ""),
    ("    section('Milestones', (st.milestones?.list || []).filter((x) => x && typeof x === 'object'), (x) => `<b>${esc(x.who || '—')}</b>${esc(x.text || '')}${x.day ? ` <i>day ${esc(x.day)}${x.flashback ? ' · flashback' : ''}</i>` : ''}`);\n", ""),
    ("    section('Offscreen', st.offscreen, (x) => typeof x === 'string' ? esc(x) : `<b>${esc(x.who || '')}</b>${esc(x.text || x.move || x.note || JSON.stringify(x))}`);\n", "    // milestones, inner thoughts and offscreen moves have their own sheets on the dock (dock.mjs)\n"),
])
patch(os.path.join(ROOT, 'public', 'extras.mjs'), [
    ("    if (e.detail === '#sheet-hud') await injuriesPanel();\n", "    // injuries live on the dock now (dock.mjs → #sheet-injuries)\n"),
])
patch(os.path.join(ROOT, 'public', 'index.html'), [
    ("<link rel=\"stylesheet\" href=\"style.css\">", "<link rel=\"stylesheet\" href=\"style.css\">\n<link rel=\"stylesheet\" href=\"dock.css\">"),
    ("<script type=\"module\" src=\"extras.mjs\"></script>", "<script type=\"module\" src=\"extras.mjs\"></script>\n<script type=\"module\" src=\"dock.mjs\"></script>"),
])
patch(os.path.join(ROOT, 'public', 'sw.js'), [("'/overlay.mjs', '/extras.mjs', '/extras.css'", "'/overlay.mjs', '/extras.mjs', '/extras.css', '/dock.mjs', '/dock.css'"), ('vnp-shell-v8', 'vnp-shell-v9')])
print('patched engine-api.js, app.js, extras.mjs, index.html, sw.js')
