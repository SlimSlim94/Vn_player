r"""2026-10-29: the dock's 🎴 Cast sheet (public/dock.mjs): everyone who has been around, found as you type, each opening a card
with the BASE card (never changes) and the DEVELOPMENT note (proposed by the writer's model, approved here, with history and
revert). Talks to /api/cast (server.js -> cast-dev.mjs).      python tools/patch-cast-sheet.py
"""
import os
P = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'dock.mjs')
s = open(P, encoding='utf-8', newline='').read(); nl = '\r\n' if '\r\n' in s else '\n'
def sub(a, b):
    global s
    if s.count(a) != 1: raise SystemExit(f'anchor not unique: {a[:60]!r} ({s.count(a)})')
    s = s.replace(a, b, 1)
sub("    { id: 'phone', icon: '📱', label: \"Sean's phone\", sheet: '#sheet-phone' },",
    "    { id: 'phone', icon: '📱', label: \"Sean's phone\", sheet: '#sheet-phone' },\n    { id: 'cast', icon: '🎴', label: 'Cast', sheet: '#sheet-cast', badge: () => D.castPending || 0 },".replace('\n', nl))
sub("        if (t.id === 'injuries') renderInjuries();", "        if (t.id === 'injuries') renderInjuries();" + nl + "        if (t.id === 'cast') renderCast();")
sub("const D = { off: null, injN: 0, hideT: 0 };", "const D = { off: null, injN: 0, hideT: 0, castPending: 0 };")
sub("    buildOffscreen(); buildChronicle(); buildInner(); buildClock(); buildInjuries(); buildDock();", "    buildOffscreen(); buildChronicle(); buildInner(); buildClock(); buildInjuries(); buildCast(); buildDock();")
sub("#sheet-injuries [data-close]'", "#sheet-injuries [data-close], #sheet-cast [data-close]'")
CAST = r"""// ---- 🎴 Cast: base cards (never change) + development notes (what the story changed; drafted, then approved here) ----
const CS = { data: null, q: '', open: null, busy: new Set() };
async function loadCast(fresh = false) {
    try { CS.data = await (await fetch('/api/cast' + (fresh ? '?fresh=1' : ''))).json(); } catch (e) { CS.data = { roster: [], error: e.message }; }
    D.castPending = (CS.data.roster || []).filter((c) => c.dev?.proposed).length; badges(); return CS.data;
}
const csMatch = (c, q) => !q || [c.name, ...(c.aliases || [])].some((n) => String(n).toLowerCase().includes(q));
function csStatus(c) { const d = c.dev || {}; if (d.proposed) return '<i class="dk-tag hot">proposal</i>'; if (d.live) return `<i class="dk-tag ok">note · #${d.liveMsg}</i>`; return '<i class="dk-tag">base only</i>'; }
function renderCastList() {
    const list = $('#cast-list'); const d = CS.data; if (!d) { list.innerHTML = '<p class="quiet">Reading the chat…</p>'; return; }
    const q = CS.q.trim().toLowerCase(); const rows = (d.roster || []).filter((c) => csMatch(c, q)); const st = d.settings || {};
    $('#cast-tools').innerHTML = `<button type="button" data-cs-inject aria-pressed="${!!st.inject}">${st.inject ? '✓' : '✕'} Notes reach the writer</button><button type="button" data-cs-auto aria-pressed="${!!st.auto}">${st.auto ? '✓' : '✕'} Draft at chapter breaks (every ${st.interval || 50})</button><button type="button" class="dk-danger" data-cs-reset>Reset all (new story)</button>`;
    list.innerHTML = rows.length ? rows.map((c) => `<button type="button" class="cs-item" data-who="${esc(c.name)}" style="--dk-c:${dkColor(c.name)}">${dkAva(c.name)}<span class="cs-name"><b>${esc(c.name)}</b><small>${c.lines} line${c.lines === 1 ? '' : 's'}${c.last >= 0 ? ' · last #' + c.last : ''}${c.member ? ' · card' : ''}${(d.drafting || []).includes(c.name) ? ' · drafting…' : ''}</small></span>${csStatus(c)}</button>`).join('') : `<p class="dk-empty">${d.error ? esc(d.error) : 'Nobody matches.'}</p>`;
}
function renderCastDetail(name) {
    const c = (CS.data?.roster || []).find((x) => x.name === name); const box = $('#cast-detail'); if (!c) { box.hidden = true; $('#cast-list').hidden = false; return; }
    const d = c.dev || { versions: [] }; const live = d.versions.find((v) => v.id === d.live); const prop = d.versions.find((v) => v.id === d.proposed);
    const hist = d.versions.filter((v) => v !== prop).slice().reverse(); const when = (v) => new Date(v.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const drafting = (CS.data.drafting || []).includes(name) || CS.busy.has(name);
    box.innerHTML = `<div class="dk-tools cs-nav"><button type="button" data-cs-back>‹ All cast</button></div>
      <div class="dk-card cs-who" style="--dk-c:${dkColor(name)}"><div class="dk-head">${dkAva(name)}<b>${esc(name)}</b><i class="dk-tag">${c.lines} lines</i>${c.member ? '<i class="dk-tag">group card</i>' : ''}</div>
        ${c.aliases?.length > 1 ? `<p class="quiet">Also: ${esc(c.aliases.filter((n) => n !== name).join(', '))}</p>` : ''}
        <details class="cs-base"><summary>Base card <small>· ${esc(c.base?.source || '')} · never changes</small></summary><pre>${esc(c.base?.text || '')}</pre></details></div>
      <h3>Development</h3>
      <p class="quiet">Only what the story has changed since the base card. The writer drafts it at chapter breaks or when you ask; nothing reaches the writer until you approve it here.</p>
      ${prop ? `<div class="dk-card cs-prop" style="--dk-c:#fbbf24"><div class="dk-head"><b>Proposed</b><i class="dk-tag hot">from #${prop.from}–#${prop.to}</i><small>${when(prop)}</small></div><textarea id="cs-prop-text" rows="9" aria-label="Proposed note">${esc(prop.text)}</textarea><div class="dk-tools"><button type="button" data-cs-apply="${prop.id}">✓ Approve${live ? ' (replaces the live note)' : ''}</button><button type="button" class="dk-danger" data-cs-reject="${prop.id}">✕ Reject</button></div></div>` : ''}
      <div class="dk-card"><div class="dk-head"><b>Live note</b>${live ? `<i class="dk-tag ok">as of #${live.msg}</i><small>${when(live)}${live.source === 'edit' ? ' · edited' : ''}</small>` : '<i class="dk-tag">none</i>'}</div>${live ? `<p class="cs-note">${esc(live.text)}</p><div class="dk-tools"><button type="button" data-cs-revert="">Hide from the writer</button></div>` : '<p class="quiet">The writer sees the base card only.</p>'}</div>
      <div class="dk-tools"><button type="button" data-cs-draft ${drafting ? 'disabled' : ''}>${drafting ? '✎ Drafting… (the writer’s model is at work)' : '✎ Draft an update now'}</button></div>
      ${hist.length ? '<h3>History</h3>' + hist.map((v) => `<div class="dk-card cs-ver"><div class="dk-head"><b>#${v.msg}</b><i class="dk-tag${v.status === 'live' ? ' ok' : ''}">${esc(v.status)}</i><small>${when(v)}</small>${v.status !== 'live' ? `<button type="button" class="cs-use" data-cs-revert="${v.id}" aria-label="Use this version" title="Use this version">↶</button>` : ''}</div><p class="cs-note">${esc(v.text)}</p></div>`).join('') : ''}`;
    $('#cast-list').hidden = true; $('#cast-tools').hidden = true; $('#cast-search').hidden = true; box.hidden = false;
}
async function renderCast() {
    CS.open = null; $('#cast-detail').hidden = true; $('#cast-list').hidden = false; $('#cast-tools').hidden = false; $('#cast-search').hidden = false;
    renderCastList(); await loadCast(); if ($('#sheet-cast').hidden) return; if (CS.open) renderCastDetail(CS.open); else renderCastList();
}
function buildCast() {
    document.body.insertAdjacentHTML('beforeend', `<section id="sheet-cast" class="sheet" hidden aria-label="Cast"><div class="head"><b>Cast</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
      <input id="cast-search" type="search" placeholder="Find someone…" aria-label="Find a character" autocomplete="off">
      <div id="cast-tools" class="dk-tools"></div><div id="cast-list"></div><div id="cast-detail" hidden></div></section>`);
    $('#cast-search').addEventListener('input', (e) => { CS.q = e.target.value; renderCastList(); });
    const post = async (op, b) => { const r = await (await fetch('/api/cast/' + op, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })).json(); if (r.error) throw new Error(r.error); return r; };
    $('#sheet-cast').addEventListener('click', async (e) => {
        const item = e.target.closest('.cs-item'); if (item) { CS.open = item.dataset.who; renderCastDetail(CS.open); return; }
        if (e.target.closest('[data-cs-back]')) { renderCast(); return; }
        const who = CS.open; const btn = e.target.closest('button'); if (!btn) return;
        try {
            if (btn.hasAttribute('data-cs-inject')) { await post('settings', { inject: btn.getAttribute('aria-pressed') !== 'true' }); await loadCast(true); renderCastList(); return; }
            if (btn.hasAttribute('data-cs-auto')) { await post('settings', { auto: btn.getAttribute('aria-pressed') !== 'true' }); await loadCast(true); renderCastList(); return; }
            if (btn.hasAttribute('data-cs-reset')) { if (!confirm('Switch every development note off and start the chapter clock over? The history and the base cards stay.')) return; await post('reset'); await loadCast(true); renderCastList(); return; }
            if (btn.hasAttribute('data-cs-draft') && who) { CS.busy.add(who); renderCastDetail(who); V().status(`drafting ${who}…`); try { await post('draft', { who }); } finally { CS.busy.delete(who); } V().status(''); await loadCast(true); renderCastDetail(who); return; }
            if (btn.hasAttribute('data-cs-apply') && who) { await post('apply', { who, id: Number(btn.dataset.csApply), text: $('#cs-prop-text')?.value }); await loadCast(true); renderCastDetail(who); V().status('note approved'); setTimeout(() => V().status(''), 1800); return; }
            if (btn.hasAttribute('data-cs-reject') && who) { await post('reject', { who, id: Number(btn.dataset.csReject) }); await loadCast(true); renderCastDetail(who); return; }
            if (btn.hasAttribute('data-cs-revert') && who) { const id = btn.dataset.csRevert; await post('revert', { who, id: id === '' ? null : Number(id) }); await loadCast(true); renderCastDetail(who); return; }
        } catch (err) { V().status('cast: ' + err.message); setTimeout(() => V().status(''), 4000); if (who) { CS.busy.delete(who); renderCastDetail(who); } }
    });
    document.addEventListener('vnp:cast', async () => { await loadCast(true); if ($('#sheet-cast').hidden) return; if (CS.open) renderCastDetail(CS.open); else renderCastList(); });
    loadCast().catch(() => {});
}

"""
sub("function boot() {", CAST.replace('\n', nl) + "function boot() {")
open(P, 'w', encoding='utf-8', newline='').write(s)
print('patched dock.mjs')
