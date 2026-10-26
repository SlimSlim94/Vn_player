"""2026-10-26: a reply no longer starts speaking on its own. After the eyecatch a START SCENE card stays up with a live
voices count (and a clear "all voices ready" state); the first line plays when you tap Start, then each beat on a tap as
before. The ▷ button now plays / stops the current line on a tap and toggles autoplay on a long press (550 ms). The voices
chip on the scrub row shows a green "ready" state instead of vanishing.   python tools/patch-start.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'public', 'index.html'), [
    ('<div id="eyecatch" hidden><div id="ec-title"></div><div class="rule"></div><div id="ec-sub"></div></div>',
     '<div id="eyecatch" hidden><div id="ec-title"></div><div class="rule"></div><div id="ec-sub"></div><div id="ec-start-wrap" hidden><p id="ec-voices"></p><button type="button" id="ec-start"><svg><use href="#i-play"/></svg><span>Start scene</span></button><p class="quiet">Then tap the stage for each beat. Long-press ▷ for autoplay.</p></div></div>'),
])

patch(os.path.join(ROOT, 'public', 'app.js'), [
    # the hand-off ends on a start card, not on an automatic first line
    ("""    await eyecatch(S.scene.label || S.hud?.where || 'Next', m?.swipes > 1 ? `Take ${m.swipe_id + 1}` : `Part ${S.cur + 1}`);
    setMode('play'); show(S.cur, 0, { push: false });
}""",
     """    await startCard(S.scene.label || S.hud?.where || 'Next', m?.swipes > 1 ? `Take ${m.swipe_id + 1}` : `Part ${S.cur + 1}`);
    setMode('play'); show(S.cur, 0, { push: false });   // the first line plays now, on your tap; the next beats on the next taps
}
// the eyecatch stays up as a START SCENE card with the voices count; it resolves when you tap Start (or the card)
function startCard(title, sub) {
    return new Promise((resolve) => {
        const el = $('#eyecatch'); $('#ec-title').textContent = title; $('#ec-sub').textContent = sub; el.classList.remove('out'); el.hidden = false; $('#ec-start-wrap').hidden = false;
        renderVoicesLine();
        const go = (e) => { e?.stopPropagation(); el.removeEventListener('click', go); $('#ec-start-wrap').hidden = true; el.classList.add('out'); setTimeout(() => { el.hidden = true; el.classList.remove('out'); resolve(); }, 300); };
        el.addEventListener('click', go);
    });
}
// the card's voices line: n / m while the PC voices the reply, a clear READY once every line is in
function renderVoicesLine() {
    const el = $('#ec-voices'); if (!el || $('#ec-start-wrap').hidden) return;
    const v = S.voicesProg; const last = S.messages.length - 1; const total = v && v.i === last && v.total ? v.total : S.pages.length; const have = Math.max(readyCount(), v && v.i === last ? v.done : 0);
    const ready = (v && v.i === last && v.state === 'ready') || have >= total;
    el.classList.toggle('ready', ready); el.classList.toggle('failed', !!(v && v.i === last && v.failed));
    el.textContent = ready ? `✓ all ${total} voices ready${v?.failed ? ` · ${v.failed} failed` : ''}` : `voices ${have} / ${total} loading…`;
}"""),
    # the scrub-row chip: a green READY state for a while instead of vanishing
    ("""    const v = S.voicesProg; const last = S.messages.length - 1;
    if (!v || v.i !== last || v.state === 'ready' || !v.total) { c.hidden = true; return; }
    const stalled = Date.now() - v.at > 75000; c.hidden = false; c.classList.toggle('stalled', stalled); if (stalled) c.dataset.stalled = '1'; else delete c.dataset.stalled;
    c.textContent = stalled ? `voices ${v.done} / ${v.total} · stalled, tap to retry` : `voices ${v.done}${v.failed ? ` (${v.failed} failed)` : ''} / ${v.total}`;
}""",
     """    const v = S.voicesProg; const last = S.messages.length - 1; renderVoicesLine();
    if (!v || v.i !== last || !v.total) { c.hidden = true; return; }
    if (v.state === 'ready') {   // READY stays up for half a minute of play (longer while the start card waits), then clears
        const old = Date.now() - v.at > 30000 && S.mode === 'play'; c.hidden = old; c.classList.remove('stalled'); c.classList.toggle('ready', !old); delete c.dataset.stalled;
        c.textContent = `✓ voices ready${v.failed ? ` · ${v.failed} failed` : ''}`; if (!old) setTimeout(renderVoicesChip, 31000); return;
    }
    c.classList.remove('ready');
    const stalled = Date.now() - v.at > 75000; c.hidden = false; c.classList.toggle('stalled', stalled); if (stalled) c.dataset.stalled = '1'; else delete c.dataset.stalled;
    c.textContent = stalled ? `voices ${v.done} / ${v.total} · stalled, tap to retry` : `voices ${v.done}${v.failed ? ` (${v.failed} failed)` : ''} / ${v.total}`;
}"""),
    # the ▷ button: tap = play / stop this line (or stop autoplay), long press = autoplay
    ("""$('#btn-auto').onclick = () => { S.auto = !S.auto; renderAuto(); if (S.auto) { if (S.mode !== 'play') { setMode('play'); show(S.cur, S.page, { push: false }); } else if (!S.audio) nextPage(); } else clearTimeout(S.autoTimer); };
$('#opt-auto').onclick = () => $('#btn-auto').click();""",
     """function toggleAuto() {
    S.auto = !S.auto; renderAuto(); navigator.vibrate?.(S.auto ? [20, 40, 20] : 20);
    status(S.auto ? 'autoplay on · tap ▷ to stop' : 'autoplay off'); setTimeout(() => { if (/^autoplay/.test($('#status').textContent)) status(''); }, 2200);
    if (S.auto) { if (S.mode !== 'play') { setMode('play'); show(S.cur, S.page, { push: false }); } else if (!S.audio) nextPage(); } else clearTimeout(S.autoTimer);
}
// a tap plays this line again (or stops it while it speaks; or stops autoplay); a long press (550 ms) turns autoplay on or off
const LP = { t: 0, fired: false };
{
    const b = $('#btn-auto');
    b.addEventListener('pointerdown', () => { LP.fired = false; clearTimeout(LP.t); LP.t = setTimeout(() => { LP.fired = true; toggleAuto(); }, 550); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => clearTimeout(LP.t));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.onclick = () => {
        if (LP.fired) { LP.fired = false; return; }
        if (S.auto) { S.auto = false; clearTimeout(S.autoTimer); renderAuto(); return; }
        if (S.mode !== 'play') { setMode('play'); show(S.cur, S.page, { push: false }); return; }
        if (S.audio && !S.audio.paused && !S.audio.ended) { stopAudio(); return; }
        speak(S.pages[S.page]);
    };
}
$('#opt-auto').onclick = () => { closeSheets(); toggleAuto(); };"""),
    ("    else if (e.key === 'a' || e.key === 'A') { e.preventDefault(); $('#btn-auto').click(); }",
     "    else if (e.key === 'a' || e.key === 'A') { e.preventDefault(); toggleAuto(); }"),
    ("window.vnp = { S, setMode, renderScript, show, eyecatch, refresh,",
     "window.vnp = { S, setMode, renderScript, show, eyecatch, handoff, startCard, refresh,"),
])

patch(os.path.join(ROOT, 'public', 'style.css'), [
    ("#eyecatch.out { animation: fadeout .3s var(--ease) forwards; }",
     """#eyecatch.out { animation: fadeout .3s var(--ease) forwards; }
/* the START SCENE card (the eyecatch that waits for you) */
#ec-start-wrap { margin-top: 26px; display: grid; gap: 12px; justify-items: center; }
#ec-voices { margin: 0; font: 600 12px/1 var(--caps); letter-spacing: .2em; text-transform: uppercase; color: var(--mute); }
#ec-voices.ready { color: #34d399; text-shadow: 0 0 14px rgba(52, 211, 153, .45); }
#ec-voices.failed { color: #fbbf24; }
#ec-start { width: auto; height: 52px; padding: 0 26px 0 20px; border-radius: 26px; display: inline-flex; align-items: center; gap: 10px; background: var(--accent); color: #040b14; border: 0; font: 700 14px/1 var(--caps); letter-spacing: .22em; text-transform: uppercase; box-shadow: 0 0 28px rgba(127, 183, 255, .35), 0 8px 22px rgba(0, 0, 0, .5); }
#ec-start svg { width: 18px; height: 18px; fill: currentColor; }
#ec-start:active { transform: scale(.96); }
#ec-start-wrap .quiet { margin: 0; font-size: 12.5px; color: var(--mute); max-width: 260px; text-wrap: balance; }
#voices-pct.ready { color: #34d399; border-color: rgba(52, 211, 153, .5); background: rgba(52, 211, 153, .1); }
#btn-auto { -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; touch-action: manipulation; }"""),
])
print('patched index.html, app.js, style.css')
