"""2026-10-27: "Voices of the last reply" in the player menu. After a voice change you pick who to re-voice in the latest
reply (speakers as toggles with their line counts, or Everyone); the PC drops those cached lines and renders them again
(POST /api/voices/redo), the phone forgets its own copies, and the lines play in the new voices as they finish.
   python tools/patch-redo.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'public', 'index.html'), [
    ("""  <div class="row"><button id="opt-phone" class="wide">Sean's phone</button></div>
""",
     """  <div class="row"><button id="opt-phone" class="wide">Sean's phone</button></div>
  <h3>Voices of the last reply</h3>
  <p class="quiet">After a voice change, pick who to hear again. The PC redoes their lines and they replace the old ones.</p>
  <div id="redo-list" role="group" aria-label="Speakers to re-voice"></div>
  <div class="row"><button id="opt-redo" class="wide" disabled>Redo voices</button></div>
  <p class="quiet" id="redo-note"></p>
"""),
])

patch(os.path.join(ROOT, 'public', 'style.css'), [
    ("""#cast-list .member {""",
     """#redo-list { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
#redo-list button { width: auto; height: 34px; border-radius: 17px; padding: 0 12px; font-size: 13.5px; display: inline-flex; align-items: center; gap: 6px; background: rgba(14, 19, 30, 0.65); }
#redo-list button small { font-size: 11.5px; color: var(--fg2); font-weight: 400; letter-spacing: 0; }
#redo-list button.on { border-color: var(--accent); background: rgba(127, 183, 255, 0.1); color: var(--accent); }
#redo-list button.on small { color: inherit; opacity: .8; }
#opt-redo:disabled { opacity: .45; }

#cast-list .member {"""),
])

patch(os.path.join(ROOT, 'public', 'app.js'), [
    ("""function status(t) { const el = $('#status'); el.hidden = !t; el.textContent = t || ''; }""",
     """// Voices of the last reply: the speakers of the latest reply as toggles (or Everyone); the PC re-voices the picked ones
const REDO = { picked: new Set() };
function lastReplyIndex() { for (let i = S.messages.length - 1; i >= 0; i--) if (!S.messages[i].is_user) return i; return -1; }
function renderRedo() {
    const i = lastReplyIndex(); const list = $('#redo-list'); const btn = $('#opt-redo'); if (!list || !btn) return;
    if (i < 0) { list.innerHTML = ''; btn.disabled = true; btn.textContent = 'Redo voices'; return; }
    const counts = new Map(); for (const p of parseText(S.messages[i].mes).pages) { if (!plain(p.text)) continue; counts.set(p.who, (counts.get(p.who) || 0) + 1); }
    for (const n of [...REDO.picked]) if (n !== '*' && !counts.has(n)) REDO.picked.delete(n);
    const names = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a)); const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const chip = (key, label, n) => `<button type="button" class="${REDO.picked.has(key) ? 'on' : ''}" data-redo="${esc(key)}" aria-pressed="${REDO.picked.has(key)}">${esc(label)} <small>${n} line${n === 1 ? '' : 's'}</small></button>`;
    list.innerHTML = [chip('*', 'Everyone', total), ...names.map((n) => chip(n, n, counts.get(n)))].join('');
    const n = REDO.picked.has('*') ? total : names.filter((x) => REDO.picked.has(x)).reduce((a, x) => a + counts.get(x), 0);
    btn.disabled = !n; btn.textContent = n ? `Redo ${n} line${n === 1 ? '' : 's'}` : 'Redo voices';
}
$('#redo-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-redo]'); if (!b) return; const n = b.dataset.redo;
    if (n === '*') { const on = REDO.picked.has('*'); REDO.picked.clear(); if (!on) REDO.picked.add('*'); }
    else { REDO.picked.delete('*'); if (REDO.picked.has(n)) REDO.picked.delete(n); else REDO.picked.add(n); }
    renderRedo();
});
$('#opt-redo').onclick = async () => {
    const i = lastReplyIndex(); if (i < 0 || !REDO.picked.size) return; const who = [...REDO.picked];
    $('#opt-redo').disabled = true; $('#redo-note').textContent = 'Asking the PC…';
    let r; try { r = await (await post('/api/voices/redo', { who })).json(); } catch (e) { r = { error: e.message }; }
    if (!r.error) {   // forget this phone's own copies of those lines, so they are fetched again as the PC finishes them
        const all = who.includes('*');
        for (const p of parseText(S.messages[i].mes).pages) { if (!(all || who.includes(p.who))) continue; const k = pageKey(p); S.cache.delete(k); S.ready.delete(k); S.streamFetched.delete(k); }
        REDO.picked.clear();
    }
    renderRedo();
    $('#redo-note').textContent = r.error ? `Could not redo the voices: ${r.error}` : r.dropped ? `${r.dropped} line${r.dropped === 1 ? '' : 's'} being re-voiced on the PC. They play in the new voices as they finish.` : 'Nothing to redo: those lines had no cached voices.';
    if (!r.error && S.cur === i) prefetchAll(S.pages);
};
function status(t) { const el = $('#status'); el.hidden = !t; el.textContent = t || ''; }"""),
    ("""$('#btn-menu').onclick = () => { renderProfiles(); renderCastControls(); $('#menu-note')""",
     """$('#btn-menu').onclick = () => { renderProfiles(); renderCastControls(); renderRedo(); $('#redo-note').textContent = ''; $('#menu-note')"""),
])
print('patched index.html, style.css, app.js')
