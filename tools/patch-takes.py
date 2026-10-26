"""2026-10-26 (user feedback while playing): switching takes is instant (no voice hand-off); a new take is an explicit confirm,
never a flick; the voices counter stays on the scrub row with a stall check and tap-to-retry; delete removes only the last
message; the send button spins while the writer works and stops it on a second tap; 3-actor slots a touch inward.
   python tools/patch-takes.py"""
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
    ("const SLOTS = { 1: [50], 2: [28, 72], 3: [19, 50, 81] };", "const SLOTS = { 1: [50], 2: [28, 72], 3: [22, 50, 78] };"),
    # a swiped take shows at once; only a freshly written reply waits for its voices
    ("                if (ev.state === 'rendered' || ev.state === 'swiped') {\n                    S.generating = false; $('#btn-send').disabled = false; $('#btn-stop').hidden = true;\n                    await refresh({ goto: Number(ev.id), push: true });\n                    handoffDone = false; setMode('wait'); renderScript(); prefetchAll(S.pages); onReady();\n                }",
     "                if (ev.state === 'swiped' && !S.generating) {   // another take of the same reply: show it now, voices load as the pages play\n                    await refresh({ goto: Number(ev.id), push: true }); setMode('play'); show(Number(ev.id), 0, { push: false }); prefetchAll(S.pages);\n                } else if (ev.state === 'rendered' || ev.state === 'swiped') {\n                    S.generating = false; setBusy(false);\n                    await refresh({ goto: Number(ev.id), push: true });\n                    handoffDone = false; setMode('wait'); renderScript(); prefetchAll(S.pages); onReady();\n                }"),
    ("                if (ev.state === 'started') { S.generating = true; handoffDone = false; S.streamFetched.clear(); $('#btn-send').disabled = true; $('#btn-stop').hidden = false; setMode('stream'); $('#script-text').innerHTML = '<p><span class=\"cursor\"></span></p>'; status('writing'); clearAttach(); }\n                if (ev.state === 'ended' || ev.state === 'stopped') { S.generating = false; $('#btn-send').disabled = false; $('#btn-stop').hidden = true; if (S.mode === 'stream') { status(''); setMode('play'); } }",
     "                if (ev.state === 'started') { S.generating = true; handoffDone = false; S.streamFetched.clear(); setBusy(true); setMode('stream'); $('#script-text').innerHTML = '<p><span class=\"cursor\"></span></p>'; status('writing'); clearAttach(); }\n                if (ev.state === 'ended' || ev.state === 'stopped') { S.generating = false; setBusy(false); if (S.mode === 'stream') { status(''); setMode('play'); } }"),
    # the voices counter: the PC's progress for the latest reply, with a stall check
    ("            case 'voices': if (ev.state === 'progress' && S.mode === 'wait') status(`voices ${Math.max(readyCount(), ev.done)} / ${ev.total}`); if (ev.state === 'ready' && S.mode === 'wait') { prefetchAll(S.pages); onReady(); } break;",
     "            case 'voices': S.voicesProg = { i: ev.i, state: ev.state, done: ev.done || 0, failed: ev.failed || 0, total: ev.total || 0, at: Date.now() }; renderVoicesChip(); if (ev.state === 'progress' && S.mode === 'wait') status(`voices ${Math.max(readyCount(), ev.done)} / ${ev.total}`); if (ev.state === 'ready' && S.mode === 'wait') { prefetchAll(S.pages); onReady(); } break;"),
    ("const post = (p, b) => fetch(p,",
     "// the send button spins while the writer works and becomes Stop\n"
     "function setBusy(on) { const b = $('#btn-send'); b.classList.toggle('busy', on); b.setAttribute('aria-label', on ? 'Stop the writer' : 'Send'); b.disabled = false; $('#btn-stop').hidden = !on; }\n"
     "// voices n / m on the scrub row while the PC renders the latest reply; a long silence is called out with a retry\n"
     "function renderVoicesChip() {\n"
     "    let c = $('#voices-pct'); if (!c) { c = document.createElement('button'); c.id = 'voices-pct'; c.type = 'button'; c.className = 'chip'; c.onclick = () => { if (c.dataset.stalled) { post('/api/voices/prerender'); c.textContent = 'voices · retrying'; delete c.dataset.stalled; } }; $('#scrub-row').insertBefore(c, $('#take')); }\n"
     "    const v = S.voicesProg; const last = S.messages.length - 1;\n"
     "    if (!v || v.i !== last || v.state === 'ready' || !v.total) { c.hidden = true; return; }\n"
     "    const stalled = Date.now() - v.at > 75000; c.hidden = false; c.classList.toggle('stalled', stalled); if (stalled) c.dataset.stalled = '1'; else delete c.dataset.stalled;\n"
     "    c.textContent = stalled ? `voices ${v.done} / ${v.total} · stalled, tap to retry` : `voices ${v.done}${v.failed ? ` (${v.failed} failed)` : ''} / ${v.total}`;\n"
     "}\n"
     "setInterval(renderVoicesChip, 15000);\n"
     "const post = (p, b) => fetch(p,"),
    # takes: flicks only move between existing takes; the ›› button on the last take asks before writing a new one
    ("        if (dt > 700 || Math.abs(dx) < 70 || Math.abs(dy) > 50 || S.generating) return;\n        post('/api/swipe', { dir: dx < 0 ? 'right' : 'left' });",
     "        if (dt > 700 || Math.abs(dx) < 100 || Math.abs(dy) > 50 || S.generating) return;\n        takeStep(dx < 0 ? 'right' : 'left', { gesture: true });"),
    ("$('#btn-take-prev').onclick = () => post('/api/swipe', { dir: 'left' });\n$('#btn-take-next').onclick = () => post('/api/swipe', { dir: 'right' });",
     "function takeStep(dir, { gesture = false } = {}) {\n"
     "    const last = S.messages.length - 1, m = S.messages[last]; if (!m || m.is_user) { status('no reply to swipe'); setTimeout(() => status(''), 1800); return; }\n"
     "    if (S.cur !== last) { status('takes are on the latest reply'); setTimeout(() => status(''), 1800); return; }\n"
     "    const cur = m.swipe_id ?? 0, n = m.swipes || 1;\n"
     "    if (dir === 'left') { if (cur <= 0) { status('first take'); setTimeout(() => status(''), 1500); return; } post('/api/swipe', { dir: 'left' }); return; }\n"
     "    if (cur < n - 1) { post('/api/swipe', { dir: 'right' }); return; }\n"
     "    if (gesture) { status(`last take (${n}); use ›› for a new one`); setTimeout(() => status(''), 2200); return; }\n"
     "    confirmBar(`Write a new take? (${n} so far)`, () => post('/api/swipe', { dir: 'right' }));\n"
     "}\n"
     "$('#btn-take-prev').onclick = () => takeStep('left');\n$('#btn-take-next').onclick = () => takeStep('right');"),
    # delete: only the last message
    ("    const last = S.messages[S.messages.length - 1], prev = S.messages[S.messages.length - 2];\n    const n = last && !last.is_user && prev?.is_user ? 2 : 1;\n    confirmBar(n === 2 ? 'Delete the last exchange (your line and the reply)?' : 'Delete the last message?', async () => { await slash(`/del ${n}`); setTimeout(() => refresh({ goto: 'last' }), 1200); });",
     "    const last = S.messages[S.messages.length - 1]; if (!last) return;\n    confirmBar(last.is_user ? 'Delete your last line?' : `Delete the last reply (${last.name || 'the writer'})? Your line before it stays.`, async () => { await slash('/del 1'); setTimeout(() => refresh({ goto: 'last' }), 1200); });"),
    # send doubles as stop while the writer works
    ("$('#btn-send').onclick = async () => {\n    const t = $('#input').value.trim(); if ((!t && !S.attach) || S.generating) return;",
     "$('#btn-send').onclick = async () => {\n    if (S.generating) { post('/api/stop'); status('stopping'); return; }\n    const t = $('#input').value.trim(); if (!t && !S.attach) return;"),
])
css = ("\n/* send spins and becomes Stop while the writer works */\n"
       "#btn-send.busy { position: relative; color: transparent; }\n"
       "#btn-send.busy svg { opacity: 0; }\n"
       "#btn-send.busy::before { content: ''; position: absolute; inset: 7px; border-radius: 50%; border: 2.5px solid rgba(4, 11, 20, .25); border-top-color: #040b14; animation: vnp-spin .9s linear infinite; }\n"
       "#btn-send.busy::after { content: ''; position: absolute; left: 50%; top: 50%; width: 10px; height: 10px; transform: translate(-50%, -50%); background: #040b14; border-radius: 2px; }\n"
       "@keyframes vnp-spin { to { transform: rotate(360deg); } }\n"
       "/* voices n / m on the scrub row */\n"
       "#voices-pct { height: 22px; padding: 0 9px; margin-right: 8px; border-radius: 11px; font: 600 11px/1 var(--caps); letter-spacing: .12em; text-transform: uppercase; color: var(--accent); background: rgba(127, 183, 255, .1); border: 1px solid rgba(127, 183, 255, .3); }\n"
       "#voices-pct.stalled { color: #fbbf24; border-color: rgba(251, 191, 36, .5); background: rgba(251, 191, 36, .1); }\n")
with open(os.path.join(ROOT, 'public', 'style.css'), 'a', encoding='utf-8', newline='') as f: f.write(css)
print('patched app.js, style.css')
