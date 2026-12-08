// VN Player extras: the VN-FX director tools, driven through the engine's bridge (/api/vnfx → window.vnfxApi in the
// SillyTavern tab): Plot Muse, Scene Moves, relationship meters + 3D Cast Nexus + codex, the injuries editor, replies and memory on
// Sean's phone. This module adds its own sheets and menu entries at runtime; app.js stays the player.
// ---- which story (2026-11-08): Run 2 / Run 3, from the server's runs.json; a switch restarts the player on that run ----
async function runsRow() {
    const seg = document.querySelector('#opt-run'); if (!seg || seg.dataset.ready) return; seg.dataset.ready = '1';
    let R; try { R = await (await fetch('/api/runs')).json(); } catch { seg.closest('.row').hidden = true; return; }
    const note = document.querySelector('#run-note');
    seg.innerHTML = Object.entries(R.runs || {}).map(([k, r]) => `<button type="button" data-run="${k}" class="${k === R.active ? 'on' : ''}" aria-pressed="${k === R.active}">${String(r.label || k).replace(/[<&]/g, '')}</button>`).join('');
    seg.addEventListener('click', (e) => {
        const b = e.target.closest('[data-run]'); if (!b || b.dataset.run === R.active) return;
        const c = document.querySelector('#confirm'); document.querySelector('#confirm-text').textContent = `Switch to ${b.textContent}? The player restarts on that story (about 30 seconds).`; c.hidden = false;
        document.querySelector('#confirm-no').onclick = () => { c.hidden = true; };
        document.querySelector('#confirm-yes').onclick = async () => {
            c.hidden = true; if (note) note.textContent = `Switching to ${b.textContent}…`;
            try { await fetch('/api/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.dataset.run }) }); } catch { /* the server exits right after answering */ }
            const t0 = Date.now(); const wait = async () => { try { const r = await (await fetch('/api/runs', { cache: 'no-store' })).json(); if (r.active === b.dataset.run) { setTimeout(() => location.reload(), 20000); return; } } catch { /* restarting */ } if (Date.now() - t0 < 120000) setTimeout(wait, 2000); };
            setTimeout(wait, 3000);
        };
    });
}
// ---- Run 4's "Sean is back" switch (2026-11-25): off = director mode, on = the user plays Sean; a change restarts the player ----
async function seanRow() {
    const row = document.querySelector('#row-sean'), sw = document.querySelector('#opt-sean'); if (!row || !sw) return;
    let R; try { R = await (await fetch('/api/runs', { cache: 'no-store' })).json(); } catch { return; }
    if (!R.sean) { row.hidden = true; return; }
    // 2026-11-26: a second switch, "Play as White Falcon"; the two are one three-way mode (director / falcon / sean)
    const rowF = document.querySelector('#row-falcon'), swF = document.querySelector('#opt-falcon');
    row.hidden = false; sw.setAttribute('aria-pressed', String(R.sean.on));
    if (rowF && swF) { rowF.hidden = !R.sean.canFalcon; swF.setAttribute('aria-pressed', String(!!R.sean.falcon)); }
    if (sw.dataset.ready) return; sw.dataset.ready = '1';
    const modeOf = (s) => (s.on ? 'sean' : s.falcon ? 'falcon' : 'director');
    const TEXT = {
        sean: ['Sean is back? You play Sean again: the writer switches to the Sean presets and your persona becomes Sean. The player restarts (about 30 seconds).', 'Bringing Sean back…'],
        falcon: ['Play as White Falcon? You write his words and actions; anything in [square brackets] is direction for everything else. Sean stays off the page. The player restarts (about 30 seconds).', 'Becoming White Falcon…'],
        director: ['Back to directing? You play nobody again and your persona becomes the Director. The player restarts (about 30 seconds).', 'Back to directing…'],
    };
    const ask = (mode) => {
        const note = document.querySelector('#run-note'); const c = document.querySelector('#confirm');
        document.querySelector('#confirm-text').textContent = TEXT[mode][0];
        c.hidden = false; document.querySelector('#confirm-no').onclick = () => { c.hidden = true; };
        document.querySelector('#confirm-yes').onclick = async () => {
            c.hidden = true; sw.setAttribute('aria-pressed', String(mode === 'sean')); swF?.setAttribute('aria-pressed', String(mode === 'falcon')); if (note) note.textContent = TEXT[mode][1];
            try { await fetch('/api/sean', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode }) }); } catch { /* the server exits right after answering */ }
            const t0 = Date.now(); const wait = async () => { try { const r = await (await fetch('/api/runs', { cache: 'no-store' })).json(); if (r.sean && modeOf(r.sean) === mode) { setTimeout(() => location.reload(), 20000); return; } } catch { /* restarting */ } if (Date.now() - t0 < 120000) setTimeout(wait, 2000); };
            setTimeout(wait, 3000);
        };
    };
    sw.addEventListener('click', () => ask(sw.getAttribute('aria-pressed') !== 'true' ? 'sean' : 'director'));
    swF?.addEventListener('click', () => ask(swF.getAttribute('aria-pressed') !== 'true' ? 'falcon' : 'director'));
}
document.addEventListener('click', (e) => { if (e.target.closest('#btn-menu')) { runsRow(); seanRow(); } }, true);
setTimeout(seanRow, 1600);
setTimeout(runsRow, 1500);

// ---- the add-ons' shared helpers (2026-11-10): dock.mjs imports these instead of keeping its own drifting copies. esc is not
// window.vnp.esc on purpose: that one (parse.mjs) leaves quotes alone, and these templates put names inside attributes.
const $ = (s) => document.querySelector(s);
const V = () => window.vnp;
export const esc = (t) => String(t ?? '').replace(/\{\{user\}\}/g, () => (window.vnp?.S?.user || 'Sean')).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const api = async (fn, ...args) => { const r = await (await fetch('/api/vnfx', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fn, args }) })).json(); if (r.error) throw new Error(r.error); return r.result; };
export const lastReply = () => { const M = V().S.messages; for (let k = M.length - 1; k >= 0; k--) if (!M[k].is_user) return k; return M.length - 1; };
const list = (v) => Array.isArray(v) ? v.filter(Boolean) : (v ? [v] : []);
export const note = (el, t) => { if (!el) return; el.textContent = t || ''; el.hidden = !t; };
// one tap, one request: a second tap while the first is still out is dropped and the control stays disabled until it lands (audit #25)
const inflight = new Set();
export async function once(key, el, fn) {
    if (inflight.has(key)) return; inflight.add(key); if (el) el.disabled = true;
    try { return await fn(); } finally { inflight.delete(key); if (el) el.disabled = false; }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="extras.css">');
document.body.insertAdjacentHTML('beforeend', `
<section id="sheet-muse" class="sheet" hidden aria-label="Plot Muse">
  <div class="head"><b>Plot Muse</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
  <p class="quiet">Private brainstorming. Nothing here happens unless you put it into the story.</p>
  <div class="row"><span>Horizon</span><div class="seg ex-seg" id="muse-hz"><button data-v="short">Short</button><button data-v="both" class="on">Both</button><button data-v="long">Long</button></div></div>
  <div class="row"><span>Ideas</span><div class="seg ex-seg" id="muse-n"><button data-v="3">3</button><button data-v="5" class="on">5</button><button data-v="8">8</button></div></div>
  <input id="muse-focus" placeholder="Focus (optional): a thread, a character, a problem…" aria-label="Focus">
  <div class="row"><button id="muse-go" class="wide ex-cta">✦ Brainstorm Plot Threads</button></div>
  <p class="quiet ex-note" id="muse-note" hidden></p>
  <div id="muse-ideas"></div>
  <h3>Pinned</h3><div id="muse-pinned"></div>
</section>
<section id="sheet-moves" class="sheet" hidden aria-label="Scene Moves">
  <div class="head"><b>Scene Moves</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
  <p class="quiet">A second brain plans one side's next move. Your line decides what happens; the move shapes how. The plan rides along hidden with your next send, once.</p>
  <div class="seg ex-seg ex-wide" id="moves-side"></div>
  <div id="moves-list"></div>
  <input id="moves-actor" placeholder="Who makes the move (blank = auto)" aria-label="Actor">
  <textarea id="moves-dir" rows="2" placeholder="Your direction for the move (optional)" aria-label="Direction"></textarea>
  <div class="row"><button id="moves-plan" class="wide ex-cta">🎭 Plan the Move</button></div>
  <p class="quiet ex-note" id="moves-note" hidden></p>
  <div id="moves-plan-box" hidden>
    <div class="ex-card"><b id="moves-actor-out"></b><ul id="moves-summary"></ul><p class="quiet" id="moves-opening"></p></div>
    <textarea id="moves-text" rows="5" aria-label="The move, editable"></textarea>
    <div class="row"><button id="moves-send" class="wide ex-cta">Send my line with this move</button></div>
    <div class="row"><button id="moves-drop" class="wide dk-danger">Drop the plan</button></div>
  </div>
</section>
<section id="sheet-rel" class="sheet" hidden aria-label="Relationships">
  <div class="head">
    <div class="nx-head-title"><b id="rel-title">Cast Nexus</b><span class="nx-sub-pill">Visual Telemetry</span></div>
    <button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button>
  </div>
  <div id="rel-main">
    <div class="nx-lenses" role="tablist" aria-label="Relationship view lenses">
      <button type="button" role="tab" aria-selected="true" class="nx-lens on" data-lens="all">✦ Orbit</button>
      <button type="button" role="tab" aria-selected="false" class="nx-lens" data-lens="affection">♥ Affection</button>
      <button type="button" role="tab" aria-selected="false" class="nx-lens" data-lens="trust">◆ Trust</button>
      <button type="button" role="tab" aria-selected="false" class="nx-lens" data-lens="tension">⚡ Tension</button>
      <button type="button" role="tab" aria-selected="false" class="nx-lens" data-lens="list">☰ List</button>
    </div>
    <p class="quiet nx-disclaimer">Visualizes how the cast feels about Sean and each other in the story &amp; scene so far (purely visual — does not steer the writer).</p>
    <p class="quiet ex-note" id="rel-note" hidden></p>
    <div id="rel-nexus" hidden>
      <div class="nx-stage" id="nx-stage">
        <canvas id="nx-canvas" aria-hidden="true"></canvas>
        <div class="nx-hud-hint">
          <span class="nx-ring-key">◎ Inner: Close · Outer: Peer / Scene</span>
          <button type="button" class="nx-rescore-chip" id="nx-rescore" title="Score latest reply with GLM Memory">↻ Update Scores</button>
        </div>
        <div id="nx-nodes"></div>
        <div class="nx-stage-foot">
          <span><i class="nx-dot" style="background:#fb7185;box-shadow:0 0 6px #fb7185"></i>Affection</span>
          <span><i class="nx-dot" style="background:#38bdf8;box-shadow:0 0 6px #38bdf8"></i>Trust</span>
          <span><i class="nx-dot" style="background:#fb923c;box-shadow:0 0 6px #fb923c"></i>Tension</span>
          <span><i class="nx-dot" style="background:#a78bfa;box-shadow:0 0 6px #a78bfa"></i>Peer / Scene</span>
        </div>
      </div>
      <div class="nx-inspect" id="nx-inspect"></div>
    </div>
    <div id="rel-list-wrap">
      <div class="row"><button id="rel-update" class="wide ex-cta">↻ Update from the latest reply</button></div>
      <div id="rel-list"></div>
      <h3>Between them</h3><div id="rel-links"></div>
    </div>
  </div>
  <div id="rel-codex" hidden></div>
</section>`);

// ---- menu entries ----
// anchored on the Writer heading's id (index.html), not its words: a renamed heading used to throw here and take every add-on down
const director = '<h3>Director</h3><div class="row"><button id="opt-muse" class="wide">Plot Muse</button></div><div class="row"><button id="opt-moves" class="wide">Scene Moves</button></div><div class="row"><button id="opt-rel" class="wide">Relationships &amp; codex</button></div>';
const writerH = $('#menu-writer'); if (writerH) writerH.insertAdjacentHTML('beforebegin', director); else $('#sheet-menu').insertAdjacentHTML('beforeend', director);
$('#opt-muse').onclick = () => { V().openSheet('#sheet-muse'); };
$('#opt-moves').onclick = () => { V().openSheet('#sheet-moves'); };
$('#opt-rel').onclick = () => { V().openSheet('#sheet-rel'); };
document.querySelectorAll('#sheet-muse [data-close], #sheet-moves [data-close], #sheet-rel [data-close]').forEach((b) => { b.onclick = () => { stopNexus(); V().closeSheets(); }; });
const segPress = (seg, b) => seg.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
document.querySelectorAll('.ex-seg').forEach((seg) => { seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) segPress(seg, b); }); const on = seg.querySelector('button.on'); if (on) segPress(seg, on); });
const segVal = (id) => $(id).querySelector('button.on')?.dataset.v;

// ---- Plot Muse ----
let ideas = [];
function ideaCard(i, pinned) {
    const pts = list(i.plot_points || i.escalation);
    return `<div class="ex-card"><div class="dk-head"><b>${esc(i.title)}</b><i class="ex-tag">${i.horizon === 'long' ? 'long arc' : 'short'}</i></div>
      <p>${esc(i.premise || i.hook || '')}</p>${pts.length ? `<ul>${pts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${i.why_hard ? `<p class="quiet"><b>⚡ Challenge:</b> ${esc(i.why_hard)}</p>` : ''}${i.first_beat ? `<p class="quiet"><b>🎬 Opening beat:</b> ${esc(i.first_beat)}</p>` : ''}
      <div class="ex-actions"><button type="button" data-use="${esc(i.title)}">▶ Use Beat</button><button type="button" data-pin="${esc(i.title)}" data-on="${pinned ? 0 : 1}">${pinned ? '★ Unpin' : '☆ Pin'}</button></div></div>`;
}
async function renderPinned() { try { const p = await api('musePinned'); $('#muse-pinned').innerHTML = (p || []).map((i) => ideaCard(i, true)).join('') || '<p class="quiet">Nothing pinned yet.</p>'; } catch (e) { $('#muse-pinned').innerHTML = `<p class="quiet">${esc(e.message)}</p>`; } }
// The brainstorm runs on the server as a job (2026-11-07): it reads the whole story and takes two to three minutes, and the
// phone's own request died when the screen locked. The sheet polls the job and shows the last result whenever it opens.
const museStatus = () => fetch('/api/muse/status', { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(`the server answered ${r.status}`); return r.json(); });
const fmtAge = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let musePoll = 0, museFails = 0;
const museOpen = () => !$('#sheet-muse').hidden;
function museShow(st) {
    const btn = $('#muse-go'); if (!btn) return; museFails = 0;
    if (st.running) {
        btn.disabled = true; note($('#muse-note'), `Thinking… ${fmtAge(Date.now() - st.started)}. The muse reads the whole story; two to three minutes is normal. You can leave this sheet and come back.`);
        clearTimeout(musePoll); if (museOpen()) musePoll = setTimeout(museWatch, 4000); return;   // a closed sheet stops asking; opening it again picks the job back up
    }
    btn.disabled = false; clearTimeout(musePoll);
    if (st.error) { note($('#muse-note'), 'Plot Muse failed: ' + st.error); return; }
    if (Array.isArray(st.ideas)) { ideas = st.ideas; $('#muse-ideas').innerHTML = ideas.map((i) => ideaCard(i, false)).join('') || '<p class="quiet">The muse came back empty. Try again, or give it a focus.</p>'; note($('#muse-note'), st.finished ? `${ideas.length} ideas, ${fmtAge(Date.now() - st.finished)} ago.` : ''); }
}
// One dropped poll (a locked phone, a server restart) used to end the watch with the button stuck disabled (audit #24): now the
// button comes back at once and the watch retries on a backoff (4, 8, 16, 30 s…) while the sheet is open. The server refuses a
// second job while one runs, so an early tap on the re-enabled button cannot start a duplicate.
async function museWatch() {
    clearTimeout(musePoll);
    try { museShow(await museStatus()); }
    catch (e) {
        museFails++; const btn = $('#muse-go'); if (btn) btn.disabled = false;
        if (!museOpen() || museFails > 8) { note($('#muse-note'), `Plot Muse: ${e.message}. Close and reopen this sheet to check again.`); return; }
        const wait = Math.min(30000, 2000 * 2 ** museFails); note($('#muse-note'), `Plot Muse: lost the server (${e.message}); checking again in ${Math.round(wait / 1000)} s…`);
        musePoll = setTimeout(museWatch, wait);
    }
}
$('#muse-go').onclick = async () => {
    const btn = $('#muse-go'); if (btn.disabled) return; btn.disabled = true; note($('#muse-note'), 'Thinking…');
    try { const r = await fetch('/api/muse/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ horizon: segVal('#muse-hz'), count: Number(segVal('#muse-n')), focus: $('#muse-focus').value }) }); if (!r.ok) throw new Error(`the server answered ${r.status}`); }
    catch (e) { note($('#muse-note'), 'Plot Muse failed: ' + e.message); btn.disabled = false; return; }
    museFails = 0; museWatch();
};
const museFind = async (title) => { let pinned = []; try { pinned = await api('musePinned'); } catch { /* the fresh ideas still count */ } return [...ideas, ...(pinned || [])].find((x) => x.title === title); };
$('#sheet-muse').addEventListener('click', async (e) => {
    const u = e.target.closest('[data-use]'); if (u) { const i = await museFind(u.dataset.use); if (i) { V().closeSheets(); V().useChoice(i.first_beat || i.hook || i.premise || i.title); } return; }
    const p = e.target.closest('[data-pin]'); if (p) await once('muse-pin', p, async () => { try { const i = await museFind(p.dataset.pin); if (i) { await api('musePin', i, p.dataset.on === '1'); await renderPinned(); } } catch (err) { note($('#muse-note'), 'Pin failed: ' + err.message); } });
});

// ---- Scene Moves ----
let sides = null, plan = null;
async function loadSides() {
    if (!sides) { try { sides = await api('sides'); } catch (e) { note($('#moves-note'), e.message); return; } }
    const cur = segVal('#moves-side');
    $('#moves-side').innerHTML = Object.entries(sides).map(([k, s], i) => `<button data-v="${k}" class="${(cur ? k === cur : i === 0) ? 'on' : ''}" aria-pressed="${cur ? k === cur : i === 0}">${esc(s.label)}</button>`).join('');
    renderMoves();
}
function renderMoves() {
    const s = sides?.[segVal('#moves-side') || 'opposition']; if (!s) return;
    $('#moves-actor').placeholder = s.auto || 'Who makes the move (blank = auto)';
    $('#moves-list').innerHTML = s.moves.map((m, i) => `<button type="button" class="ex-move ${i === 0 ? 'on' : ''}" data-move="${m.id}"><b>${esc(m.label)}</b><span>${esc(m.desc)}</span></button>`).join('');
}
$('#moves-side').addEventListener('click', () => setTimeout(renderMoves, 0));
$('#moves-list').addEventListener('click', (e) => { const b = e.target.closest('.ex-move'); if (!b) return; $('#moves-list').querySelectorAll('.ex-move').forEach((x) => x.classList.toggle('on', x === b)); });
$('#moves-plan').onclick = async () => {
    const btn = $('#moves-plan'); btn.disabled = true; note($('#moves-note'), 'Planning…'); $('#moves-plan-box').hidden = true;
    try {
        plan = await api('planMove', { draft: $('#input').value.trim(), direction: $('#moves-dir').value.trim(), actor: $('#moves-actor').value.trim(), side: segVal('#moves-side'), move: $('#moves-list .ex-move.on')?.dataset.move });
        $('#moves-actor-out').textContent = `${plan.actor || 'The move'} · ${plan.moveType?.label || ''}`;
        $('#moves-summary').innerHTML = list(plan.summary).map((x) => `<li>${esc(x)}</li>`).join('');
        $('#moves-opening').textContent = plan.opening ? `Opening for Sean: ${plan.opening}` : '';
        $('#moves-text').value = plan.move || ''; $('#moves-plan-box').hidden = false; note($('#moves-note'), '');
    } catch (e) { note($('#moves-note'), 'Scene Moves failed: ' + e.message); }
    btn.disabled = false;
};
// A double tap used to arm the move twice and send the line twice (audit #25): the button holds until the send is answered.
// A failed send puts the typed line back instead of losing it.
$('#moves-send').onclick = () => once('moves-send', $('#moves-send'), async () => {
    if (!plan) return; const text = $('#moves-text').value.trim(); if (!text) return;
    try { await api('armMove', plan, text); } catch (e) { note($('#moves-note'), 'Scene Moves failed: ' + e.message); return; }
    V().closeSheets(); plan = null; $('#moves-plan-box').hidden = true;
    const line = $('#input').value.trim();
    try {
        const r = line ? ($('#input').value = '', await V().post('/api/send', { text: line })) : await V().slash('/trigger');
        if (r?.ok === false) throw new Error(`the server answered ${r.status}`);   // a fetch Response today; anything else passes
    } catch (e) { if (line && !$('#input').value.trim()) $('#input').value = line; V().status('send failed: ' + e.message); setTimeout(() => V().status(''), 4000); }
});
$('#moves-drop').onclick = () => once('moves-drop', $('#moves-drop'), async () => { try { await api('disarmMove'); plan = null; $('#moves-plan-box').hidden = true; } catch (e) { note($('#moves-note'), 'Drop failed: ' + e.message); } });

// ---- Relationships, 3D Cast Nexus & Codex ----
export const CHAR_COLORS = {
    sean: '#facc15', momo: '#fb7185', mirko: '#fbbf24', midnight: '#c084fc', juri: '#facc15',
    bakugo: '#fb923c', midoriya: '#34d399', shoto: '#38bdf8', allmight: '#facc15', iida: '#38bdf8',
    jiro: '#a78bfa', uraraka: '#f472b6', kirishima: '#f87171', tsuyu: '#4ade80', kaminari: '#fde047',
    ashido: '#f472b6', aizawa: '#94a3b8', hawks: '#f87171', endeavor: '#fb923c', toga: '#fb7185',
};
const idOf = (name) => V()?.keyOf?.(name) || String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const shortOf = (name) => V()?.canon?.(name) || String(name || '').trim();
export const colorFor = (name) => CHAR_COLORS[idOf(name)] || '#7fb7ff';
const avaFor = (name, cls) => V()?.avatarHtml?.(shortOf(name), V()?.S?.page || 0, cls) || `<span class="${cls} nx-ava-fallback">${esc(shortOf(name)[0] || '?')}</span>`;

// Extract current turn's inner thoughts & moods from V().S.meta (or latest assistant reply when on a user beat)
function currentSceneRead() {
    const meta = V()?.S?.meta || {};
    const minds = new Map();
    let f = meta.hudFields || {};
    let peekRaw = meta.peek || '';
    if (!Object.keys(f).length) {   // on a user beat: read the latest reply's raw text (lastReply() is an index, so `.text` never ran this)
        const lr = String(V()?.S?.messages?.[lastReply()]?.mes || '');
        const hm = lr.match(/<hud\b[^>]*>([\s\S]*?)<\/hud>/i);
        if (hm) {
            const parsed = {};
            for (const line of hm[1].split('\n')) {
                const idx = line.indexOf(':');
                if (idx > 0) parsed[line.slice(0, idx).trim().toLowerCase()] = line.slice(idx + 1).trim();
            }
            f = parsed;
        }
        const pm = lr.match(/<peek\b[^>]*>([\s\S]*?)<\/peek>/i);
        if (pm) peekRaw = pm[1];
    }
    for (const [k, v] of Object.entries(f)) {
        const m = k.match(/^mind\s+(.+)$/i); if (!m || !v) continue;
        const id = idOf(m[1]); const parts = String(v).split(/\s*(?:→|->)\s*/);
        minds.set(id, { who: shortOf(m[1]), thought: parts[0].trim(), intent: parts.slice(1).join(' → ').trim() });
    }
    if (peekRaw?.trim()) {
        for (const raw of String(peekRaw).split('\n')) {
            const pm = raw.trim().match(/^(?:💭|\*|-|•)?\s*([A-Za-z][A-Za-z0-9 .'-]{1,20}?)\s*(?:—|--|–|:)\s*(.+)$/);
            if (pm) {
                const id = idOf(pm[1]); const prev = minds.get(id) || { who: shortOf(pm[1]), thought: '', intent: '' };
                prev.peek = pm[2].trim(); minds.set(id, prev);
            }
        }
    }
    const moods = new Map();
    for (const m of meta.moods || []) { const id = idOf(m.who); if (id) moods.set(id, m); }
    const moments = new Map();
    for (const mm of meta.moments || []) { const id = idOf(mm.who); if (id) moments.set(id, mm); }
    const onStage = new Set((V()?.stageCast?.() || []).map((c) => c.key));
    return { minds, moods, moments, onStage };
}

const NX = {
    lens: 'all',
    selected: null,
    folded: false,
    yaw: -0.18,
    pitch: 0.42,
    targetYaw: null,
    targetPitch: null,
    dragging: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    raf: 0,
    nodes: [],
    peerLinks: [],
    rawChars: {},
    rawLinks: {},
};

function buildNexusGraph(r) {
    const chars = r?.chars || {};
    const links = Object.values(r?.links || {});
    NX.rawChars = chars;
    NX.rawLinks = links;
    const scene = currentSceneRead();
    const map = new Map();

    const ensureNode = (rawName, defaults = {}) => {
        const id = idOf(rawName);
        if (!id || id === 'sean' || id === 'narrator') return null;
        if (!map.has(id)) {
            map.set(id, {
                id,
                rawName: String(rawName).trim(),
                name: shortOf(rawName),
                color: colorFor(rawName),
                trust: 0,
                affection: 0,
                tension: 0,
                scored: false,
                note: '',
                history: [],
                mind: scene.minds.get(id) || null,
                mood: scene.moods.get(id) || null,
                moment: scene.moments.get(id) || null,
                onStage: scene.onStage.has(id),
                peers: [],
                ...defaults,
            });
        }
        return map.get(id);
    };

    // 1. Scored characters from GLM Memory profile
    for (const [rawName, v] of Object.entries(chars)) {
        const n = ensureNode(rawName);
        if (!n) continue;
        n.rawName = rawName;
        n.trust = clamp(Number(v.trust) || 0, 0, 100);
        n.affection = clamp(Number(v.affection) || 0, 0, 100);
        n.tension = clamp(Number(v.tension) || 0, 0, 100);
        n.note = v.note || '';
        n.history = Array.isArray(v.history) ? v.history : [];
        n.scored = true;
    }

    // 2. Peer-to-peer links (e.g. Momo <-> Jiro, Mirko <-> Midnight)
    const peerLinks = [];
    for (const lk of links) {
        if (!lk?.a || !lk?.b) continue;
        const na = ensureNode(lk.a);
        const nb = ensureNode(lk.b);
        if (!na || !nb || na.id === nb.id) continue;
        const entry = {
            a: na.id,
            b: nb.id,
            nameA: na.name,
            nameB: nb.name,
            trust: clamp(Number(lk.trust) || 0, 0, 100),
            affection: clamp(Number(lk.affection) || 0, 0, 100),
            tension: clamp(Number(lk.tension) || 0, 0, 100),
            note: lk.note || '',
        };
        peerLinks.push(entry);
        na.peers.push({ peerId: nb.id, peerName: nb.name, ...entry });
        nb.peers.push({ peerId: na.id, peerName: na.name, ...entry });
    }

    // 3. Active characters in the current scene (onStage first; add minds if stage has fewer than 5 nodes)
    for (const k of scene.onStage) if (k !== 'sean') ensureNode(k);
    for (const [id, m] of scene.minds) {
        if (map.has(id)) map.get(id).mind = m;
        else if (map.size < 5) ensureNode(m.who);
    }

    const listNodes = [...map.values()];
    // Order angularly: alternate inner/outer or space evenly around the 360° ecliptic
    listNodes.sort((a, b) => {
        if (a.scored !== b.scored) return a.scored ? -1 : 1;
        return Math.max(b.trust, b.affection) - Math.max(a.trust, a.affection);
    });

    const N = Math.max(1, listNodes.length);
    listNodes.forEach((n, idx) => {
        const bond = n.scored ? Math.max(n.trust, n.affection) : 32;
        const u = clamp((bond - 30) / 60, 0, 1);
        // Inner ring (~0.62) for close bonds, outer ring (~0.90) for peers/scene actors
        n.radiusNorm = n.scored ? lerp(0.84, 0.62, u) : 0.92;
        n.angle = -Math.PI * 0.35 + (idx * 2 * Math.PI) / N;
        n.elevNorm = n.scored ? clamp((n.affection - n.tension) / 100, -0.7, 0.7) * 0.22 : (n.mood?.type === 'anger' ? -0.18 : 0.10);
    });

    NX.nodes = listNodes;
    NX.peerLinks = peerLinks;

    // Pick default selected character: current speaker / on-stage NPC with score or mind, else highest bond
    if (!NX.selected || !listNodes.some((n) => n.id === NX.selected)) {
        const onStageNode = listNodes.find((n) => n.onStage && n.scored) || listNodes.find((n) => n.onStage) || listNodes[0];
        NX.selected = onStageNode?.id || null;
    }
}

function projectNodes(W, H) {
    const cx = W * 0.5, cy = H * 0.48;
    const Rx = W * 0.39, Ry = H * 0.35;
    const Rmax = Math.min(Rx, Ry);
    const cosY = Math.cos(NX.yaw), sinY = Math.sin(NX.yaw);
    const cosP = Math.cos(NX.pitch), sinP = Math.sin(NX.pitch);
    const fov = 440;

    const projected = NX.nodes.map((n) => {
        const x3 = n.radiusNorm * Rx * Math.cos(n.angle);
        const z3 = n.radiusNorm * Rx * Math.sin(n.angle);
        const y3 = -n.elevNorm * Ry;
        // Rotate yaw around Y, then pitch around X
        const rx = x3 * cosY - z3 * sinY;
        const rz0 = x3 * sinY + z3 * cosY;
        const ry = (y3 * cosP - rz0 * sinP) * (Ry / Math.max(1, Rx)) * 1.35;
        const rz = y3 * sinP + rz0 * cosP;
        const scale = fov / Math.max(200, fov + rz);
        return {
            node: n,
            x: cx + rx * scale,
            y: cy + ry * scale,
            z: rz,
            scale,
        };
    });

    // 8-iteration 2D pill-box relaxation so medallions + bottom pills never overlap Sean or each other
    const cBoxX = 96, cBoxY = 72;
    const nBoxX = 94, nBoxY = 66;
    const keepOutCenter = (p) => {
        const dx = p.x - cx, dy = p.y - cy;
        const ax = Math.abs(dx), ay = Math.abs(dy);
        if (ax < cBoxX && ay < cBoxY) {
            const penX = (cBoxX - ax) / cBoxX;
            const penY = (cBoxY - ay) / cBoxY;
            if (penX < penY) p.x = cx + (dx >= 0 ? cBoxX : -cBoxX);
            else p.y = cy + (dy >= 0 ? cBoxY : -cBoxY);
        }
    };
    for (let iter = 0; iter < 8; iter++) {
        for (const p of projected) keepOutCenter(p);
        for (let i = 0; i < projected.length; i++) {
            for (let j = i + 1; j < projected.length; j++) {
                const a = projected[i], b = projected[j];
                const dx = b.x - a.x, dy = b.y - a.y;
                const ax = Math.abs(dx), ay = Math.abs(dy);
                if (ax < nBoxX && ay < nBoxY) {
                    const penX = (nBoxX - ax) / nBoxX;
                    const penY = (nBoxY - ay) / nBoxY;
                    if (penX < penY) {
                        const push = (nBoxX - ax) * 0.52 * (dx >= 0 ? 1 : -1);
                        a.x -= push; b.x += push;
                    } else {
                        const push = (nBoxY - ay) * 0.52 * (dy >= 0 ? 1 : -1);
                        a.y -= push; b.y += push;
                    }
                }
            }
        }
        for (const p of projected) {
            p.x = clamp(p.x, 52, W - 52);
            p.y = clamp(p.y, 40, H - 48);
            keepOutCenter(p);
            p.x = clamp(p.x, 52, W - 52);
            p.y = clamp(p.y, 40, H - 48);
        }
    }
    return { cx, cy, Rx, Ry, Rmax, projected };
}

function nodePillSub(n) {
    if (!n.scored) {
        if (n.mood) return `SCENE · ${n.mood.type.toUpperCase()}`;
        if (n.mind) return 'SCENE · 💭';
        if (n.peers.length) return `PEER · ↔ ${n.peers[0].peerName.toUpperCase()}`;
        return 'IN SCENE';
    }
    if (NX.lens === 'affection') return `♥ ${n.affection}`;
    if (NX.lens === 'trust') return `◆ ${n.trust}`;
    if (NX.lens === 'tension') return `⚡ ${n.tension}`;
    if (n.tension >= 45 && n.tension > n.affection) return `⚡ ${n.tension} · ◆ ${n.trust}`;
    return `♥ ${n.affection} · ◆ ${n.trust}`;
}

function isNodeDimmed(n) {
    if (NX.lens === 'affection') return !n.scored || n.affection < 25;
    if (NX.lens === 'trust') return !n.scored || n.trust < 30;
    if (NX.lens === 'tension') return (!n.scored || n.tension < 15) && !(n.mood && ['anger', 'menace', 'tense', 'fire'].includes(n.mood.type));
    return false;
}

function renderNexusDOM() {
    const host = $('#nx-nodes'); if (!host) return;
    const seanHtml = `
      <div class="nx-node nx-center" data-nx-center="sean" style="--sz:54px;--c:#facc15">
        <div class="nx-ring-wrap">
          ${avaFor('Sean', 'nx-ava')}
        </div>
        <div class="nx-pill">SEAN <i>CENTER</i></div>
      </div>`;

    const nodesHtml = NX.nodes.map((n) => {
        const sel = n.id === NX.selected;
        const dim = isNodeDimmed(n);
        const sz = sel ? 52 : (n.scored ? 46 : 42);
        const r = (sz + 8) / 2;
        const circ = 2 * Math.PI * r;
        const tLen = (n.trust / 100) * (circ * 0.31);
        const aLen = (n.affection / 100) * (circ * 0.31);
        const xLen = (n.tension / 100) * (circ * 0.31);
        return `
          <div class="nx-node${sel ? ' selected' : ''}${dim ? ' dim' : ''}${!n.scored ? ' unscored' : ''}"
               data-nx-id="${esc(n.id)}" style="--sz:${sz}px;--c:${n.color}">
            <div class="nx-ring-wrap">
              <svg class="nx-ring-svg" viewBox="0 0 ${sz + 10} ${sz + 10}">
                <circle cx="${(sz + 10) / 2}" cy="${(sz + 10) / 2}" r="${r}" fill="none"
                        stroke="rgba(148,163,184,${n.scored ? '0.18' : '0.28'})" stroke-width="2.4"
                        ${!n.scored ? 'stroke-dasharray="3 4"' : ''}/>
                ${n.scored ? `
                <circle cx="${(sz + 10) / 2}" cy="${(sz + 10) / 2}" r="${r}" fill="none" stroke="#38bdf8" stroke-width="2.5"
                        stroke-dasharray="${tLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="0" stroke-linecap="round"/>
                <circle cx="${(sz + 10) / 2}" cy="${(sz + 10) / 2}" r="${r}" fill="none" stroke="#fb7185" stroke-width="2.5"
                        stroke-dasharray="${aLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-circ * 0.33).toFixed(1)}" stroke-linecap="round"/>
                <circle cx="${(sz + 10) / 2}" cy="${(sz + 10) / 2}" r="${r}" fill="none" stroke="#fb923c" stroke-width="2.5"
                        stroke-dasharray="${xLen.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${(-circ * 0.66).toFixed(1)}" stroke-linecap="round"/>
                ` : ''}
              </svg>
              ${avaFor(n.name, 'nx-ava')}
            </div>
            <div class="nx-pill">${esc(n.name)} <i>${esc(nodePillSub(n))}</i></div>
          </div>`;
    }).join('');

    host.innerHTML = seanHtml + nodesHtml;
    renderInspector();
}

function renderInspector() {
    const box = $('#nx-inspect'); if (!box) return;
    const n = NX.nodes.find((x) => x.id === NX.selected) || NX.nodes[0];
    if (!n) {
        box.innerHTML = `<div class="nx-ins-empty">No cast relationships or scene actors yet. Tap <b>Update Scores</b> to analyze the latest reply.</div>`;
        return;
    }
    const statusTag = !n.scored
        ? (n.onStage ? '◎ ON STAGE NOW' : '◎ ACTIVE IN TURN')
        : (Math.max(n.trust, n.affection) >= 65
            ? (n.affection >= n.trust ? '♥ INNER ORBIT · CLOSE' : '◆ INNER ORBIT · TRUSTED')
            : (n.tension >= 30 ? '⚡ PLAYFUL / RIVAL TENSION' : '◆ STORY BOND'));

    const latestHist = n.history?.[n.history.length - 1];
    const deltaParts = [];
    if (latestHist) {
        if (latestHist.trust) deltaParts.push(`${latestHist.trust > 0 ? '+' : ''}${latestHist.trust} Trust`);
        if (latestHist.affection) deltaParts.push(`${latestHist.affection > 0 ? '+' : ''}${latestHist.affection} Affection`);
        if (latestHist.tension) deltaParts.push(`${latestHist.tension > 0 ? '+' : ''}${latestHist.tension} Tension`);
    }
    const subLine = n.note || (n.mind ? `In scene · thinking about ${n.mind.intent || 'the current beat'}` : 'Tap Full Codex for character profile & memories');
    const quoteText = n.mind ? (n.mind.peek || n.mind.thought) : '';

    box.style.setProperty('--sel-c', n.color);
    box.classList.toggle('folded', NX.folded);
    box.innerHTML = `
      <div class="nx-ins-head" data-nx-fold>
        ${avaFor(n.name, 'nx-ins-ava')}
        <div class="nx-ins-titles">
          <div class="nx-ins-toprow">
            <span class="nx-ins-name">${esc(n.rawName || n.name)}</span>
            <span class="nx-ins-tag">${esc(statusTag)}</span>
          </div>
          <div class="nx-ins-role">${esc(subLine)}</div>
        </div>
        <button type="button" class="nx-ins-fold" aria-label="${NX.folded ? 'Expand details' : 'Collapse details'}" title="Toggle inspector details">${NX.folded ? '▾' : '▴'}</button>
      </div>
      <div class="nx-ins-body"${NX.folded ? ' hidden' : ''}>
        ${n.scored ? `
        <div class="nx-meters">
          <div class="nx-m-box">
            <div class="nx-m-top"><span>◆ Trust</span><b>${n.trust}</b></div>
            <div class="nx-m-bar"><i style="width:${n.trust}%;background:linear-gradient(90deg,#38bdf8,#7fb7ff)"></i></div>
          </div>
          <div class="nx-m-box">
            <div class="nx-m-top"><span>♥ Affection</span><b>${n.affection}</b></div>
            <div class="nx-m-bar"><i style="width:${n.affection}%;background:linear-gradient(90deg,#f472b6,#fb7185)"></i></div>
          </div>
          <div class="nx-m-box">
            <div class="nx-m-top"><span>⚡ Tension</span><b>${n.tension}</b></div>
            <div class="nx-m-bar"><i style="width:${n.tension}%;background:linear-gradient(90deg,#f59e0b,#ef4444)"></i></div>
          </div>
        </div>
        ` : `
        <div class="nx-unscored-bar">
          <span>◎ Active in current turn (${n.onStage ? 'on stage' : 'inner monologue'}) — not yet scored in GLM Memory.</span>
          <button type="button" class="nx-inline-score" data-nx-score>↻ Score now</button>
        </div>
        `}
        ${quoteText ? `
        <div class="nx-ins-quote">
          💭 “${esc(quoteText.replace(/^["“]|["”]$/g, ''))}”
          ${n.mind?.intent ? `<span>→ Intent: ${esc(n.mind.intent)}</span>` : ''}
        </div>` : (n.note ? `<div class="nx-ins-quote">📖 ${esc(n.note)}${deltaParts.length ? `<span>Last shift: ${esc(deltaParts.join(' · '))}</span>` : ''}</div>` : '')}
        <div class="nx-ins-foot">
          <div class="nx-links-row">
            ${n.peers.length ? n.peers.map((p) => `<button type="button" class="nx-link-chip" data-nx-jump="${esc(p.peerId)}" title="${esc(p.note || '')}">↔ ${esc(p.peerName)} · ◆${p.trust} ♥${p.affection}${p.tension >= 10 ? ` ⚡${p.tension}` : ''}</button>`).join('') : `<span class="nx-link-chip quiet-chip">${deltaParts.length ? `Δ ${esc(deltaParts.join(' · '))}` : 'Direct bond with Sean'}</span>`}
          </div>
          <button type="button" class="nx-codex-btn" data-codex="${esc(n.rawName || n.name)}">Full Codex ▸</button>
        </div>
      </div>`;
}

function drawNexusFrame(ts = performance.now()) {
    const stage = $('#nx-stage'), cv = $('#nx-canvas');
    if (!stage || !cv) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2.1e6 / Math.max(1, W * H)));
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const ctx = cv.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    // Smooth camera interpolation when tapping a node
    if (NX.targetYaw !== null) {
        const dy = NX.targetYaw - NX.yaw;
        const dp = NX.targetPitch - NX.pitch;
        if (Math.abs(dy) < 0.005 && Math.abs(dp) < 0.005) {
            NX.yaw = NX.targetYaw; NX.pitch = NX.targetPitch;
            NX.targetYaw = null; NX.targetPitch = null;
        } else {
            NX.yaw += dy * 0.16;
            NX.pitch += dp * 0.16;
        }
    }

    const { cx, cy, Rx, Ry, Rmax, projected } = projectNodes(W, H);
    const byId = new Map(projected.map((p) => [p.node.id, p]));
    const tilt = clamp(Math.sin(NX.pitch), 0.36, 0.88);
    const tSec = ts / 1000;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    // 1. Draw tilted 3D ecliptic orbital rings
    ctx.save();
    ctx.strokeStyle = 'rgba(127, 183, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, Rx * 0.64, Ry * 0.64 * tilt, -NX.yaw * 0.12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, Rx * 0.92, Ry * 0.92 * tilt, -NX.yaw * 0.12, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(127, 183, 255, 0.06)';
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(cx - Rx * 0.96, cy); ctx.lineTo(cx + Rx * 0.96, cy);
    ctx.moveTo(cx, cy - Ry * 0.86); ctx.lineTo(cx, cy + Ry * 0.86);
    ctx.stroke();
    ctx.restore();

    // Helper for curved 3D filaments
    const drawFilament = (ax, ay, bx, by, color, width, kind, active) => {
        ctx.save();
        ctx.globalAlpha = active ? 0.94 : 0.24;
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5 - 16;
        if (kind === 'tension') {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.shadowColor = color;
            ctx.shadowBlur = active ? 11 : 3;
            ctx.beginPath();
            const steps = 10;
            const len = Math.hypot(bx - ax, by - ay) || 1;
            const nx = -(by - ay) / len, ny = (bx - ax) / len;
            for (let i = 0; i <= steps; i++) {
                const u = i / steps;
                const px = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * mx + u * u * bx;
                const py = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * my + u * u * by;
                const wave = reduced ? (i % 2 === 0 ? 1 : -1) : Math.sin(tSec * 14 + i * 2.4);
                const jitter = (i > 0 && i < steps) ? wave * (active ? 4.5 : 2.2) : 0;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px + nx * jitter, py + ny * jitter);
            }
            ctx.stroke();
        } else {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.shadowColor = color;
            ctx.shadowBlur = active ? 13 : 4;
            if (kind === 'peer' || kind === 'scene') ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.quadraticCurveTo(mx, my, bx, by);
            ctx.stroke();

            if (active && kind !== 'scene') {
                ctx.setLineDash([]);
                for (const offset of [0.15, 0.5, 0.82]) {
                    const u = reduced ? offset : ((tSec * 0.36 + offset) % 1);
                    const px = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * mx + u * u * bx;
                    const py = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * my + u * u * by;
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        ctx.restore();
    };

    // 2. Peer-to-peer inter-cast links (r.links)
    for (const lk of NX.peerLinks) {
        const pa = byId.get(lk.a), pb = byId.get(lk.b);
        if (!pa || !pb) continue;
        const active = NX.selected === lk.a || NX.selected === lk.b;
        const isTension = NX.lens === 'tension' || lk.tension > Math.max(lk.trust, lk.affection);
        const col = isTension ? '#fb923c' : '#a78bfa';
        drawFilament(pa.x, pa.y, pb.x, pb.y, col, active ? 2.2 : 1.4, isTension ? 'tension' : 'peer', active);
    }

    // 3. Primary bonds to Sean (cx, cy)
    for (const p of projected) {
        const n = p.node;
        const active = n.id === NX.selected && !isNodeDimmed(n);
        let col = '#38bdf8', kind = 'trust';
        if (!n.scored) {
            col = n.mood && ['anger', 'menace', 'fire'].includes(n.mood.type) ? '#fb923c' : '#94a3b8';
            kind = n.mood && ['anger', 'menace', 'fire'].includes(n.mood.type) ? 'tension' : 'scene';
        } else if (NX.lens === 'affection' || (NX.lens === 'all' && n.affection >= n.trust && n.affection >= n.tension)) {
            col = '#fb7185'; kind = 'affection';
        } else if (NX.lens === 'tension' || (NX.lens === 'all' && (n.tension >= 30 || n.tension > Math.max(n.trust, n.affection)))) {
            col = '#fb923c'; kind = 'tension';
        }
        drawFilament(cx, cy, p.x, p.y, col, active ? 3.2 : 1.9, kind, active);
    }

    ctx.restore();

    // 4. Position DOM medallions
    const centerEl = $('#nx-nodes [data-nx-center]');
    if (centerEl) { centerEl.style.left = `${cx}px`; centerEl.style.top = `${cy}px`; }
    for (const p of projected) {
        const el = $(`#nx-nodes [data-nx-id="${p.node.id}"]`);
        if (!el) continue;
        el.style.left = `${p.x.toFixed(1)}px`;
        el.style.top = `${p.y.toFixed(1)}px`;
        el.style.zIndex = String(Math.round(50 - p.z * 0.1) + (p.node.id === NX.selected ? 25 : 0));
    }
}

function startNexus() {
    stopNexus();
    const sheet = $('#sheet-rel'), main = $('#rel-main'), nex = $('#rel-nexus');
    if (!sheet || sheet.hidden || main.hidden || nex.hidden || document.hidden) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced && NX.targetYaw === null) { drawNexusFrame(); return; }
    const loop = (ts) => {
        if (sheet.hidden || main.hidden || nex.hidden || document.hidden) { NX.raf = 0; return; }
        drawNexusFrame(ts);
        if (!reduced || NX.targetYaw !== null) NX.raf = requestAnimationFrame(loop);
        else NX.raf = 0;
    };
    NX.raf = requestAnimationFrame(loop);
}
function stopNexus() { if (NX.raf) { cancelAnimationFrame(NX.raf); NX.raf = 0; } }
document.addEventListener('visibilitychange', () => { if (document.hidden) stopNexus(); else startNexus(); });

function setLens(lens) {
    NX.lens = lens;
    document.querySelectorAll('#sheet-rel .nx-lens').forEach((b) => { b.classList.toggle('on', b.dataset.lens === lens); b.setAttribute('aria-selected', String(b.dataset.lens === lens)); });
    const isList = lens === 'list';
    $('#rel-nexus').hidden = isList;
    $('#rel-list-wrap').hidden = !isList;
    if (isList) stopNexus();
    else { renderNexusDOM(); startNexus(); }
}

const bar = (label, v) => `<div class="ex-bar"><span>${label}</span><i><b style="width:${Math.max(0, Math.min(100, Number(v) || 0))}%"></b></i><em>${Number(v) || 0}</em></div>`;
async function showRelList() {
    $('#rel-codex').hidden = true; $('#rel-main').hidden = false; $('#rel-title').textContent = 'Cast Nexus';
    try {
        const r = await api('relations'); const chars = Object.entries(r?.chars || {}); const links = Object.values(r?.links || {});
        $('#rel-list').innerHTML = chars.length ? chars.map(([n, v]) => `<button type="button" class="ex-rel" data-codex="${esc(n)}"><div class="ex-rel-head">${avaFor(n, 'ex-rel-ava')}<b>${esc(n)}</b></div>${bar('Trust', v.trust)}${bar('Affection', v.affection)}${bar('Tension', v.tension)}${v.note ? `<span class="quiet">${esc(v.note)}</span>` : ''}</button>`).join('') : '<p class="quiet">No meters yet. Update from the latest reply to score them.</p>';
        $('#rel-links').innerHTML = links.length ? links.map((v) => `<div class="ex-card"><b>${esc(v.a)} &amp; ${esc(v.b)}</b>${bar('Trust', v.trust)}${bar('Affection', v.affection)}${bar('Tension', v.tension)}${v.note ? `<p class="quiet">${esc(v.note)}</p>` : ''}</div>`).join('') : '<p class="quiet">—</p>';
        const cast = (V().S.castInfo || []).map((c) => c.name).filter((n) => !/narrator/i.test(n) && !chars.some(([k]) => k.toLowerCase() === n.toLowerCase()));
        if (cast.length) $('#rel-list').insertAdjacentHTML('beforeend', `<h3>Codex</h3><div class="ex-codex-pills">${['Sean', ...cast].map((n) => `<button type="button" class="ex-rel small" data-codex="${esc(n)}"><b>${esc(n)}</b></button>`).join('')}</div>`);

        buildNexusGraph(r);
        // Constraint 3b: open in List lens when chars is empty; switch to orbital view once scores exist
        if (!chars.length) setLens('list');
        else setLens(NX.lens === 'list' ? 'all' : NX.lens);
    } catch (e) { note($('#rel-note'), e.message); }
}

// 3D stage drag & node selection interactions
const nxStage = $('#nx-stage');
nxStage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#nx-rescore')) return;
    NX.dragging = true; NX.dragMoved = false;
    NX.lastX = e.clientX; NX.lastY = e.clientY;
    NX.targetYaw = null; NX.targetPitch = null;
});
window.addEventListener('pointermove', (e) => {
    if (!NX.dragging) return;
    const dx = e.clientX - NX.lastX, dy = e.clientY - NX.lastY;
    if (Math.hypot(dx, dy) > 4) NX.dragMoved = true;
    NX.lastX = e.clientX; NX.lastY = e.clientY;
    NX.yaw += dx * 0.0075;
    NX.pitch = clamp(NX.pitch + dy * 0.0055, 0.22, 0.72);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) drawNexusFrame();
});
window.addEventListener('pointerup', () => { NX.dragging = false; });

$('#rel-update').onclick = async () => {
    const b = $('#rel-update'), chip = $('#nx-rescore');
    b.disabled = true; if (chip) chip.disabled = true;
    note($('#rel-note'), 'Scoring relationships from the latest reply…');
    try { await api('relationsUpdate', lastReply()); note($('#rel-note'), ''); await showRelList(); }
    catch (e) { note($('#rel-note'), 'Update failed: ' + e.message); }
    b.disabled = false; if (chip) chip.disabled = false;
};
$('#nx-rescore').onclick = () => $('#rel-update').click();

$('#sheet-rel').addEventListener('click', async (e) => {
    const lensBtn = e.target.closest('[data-lens]');
    if (lensBtn) { setLens(lensBtn.dataset.lens); return; }

    if (e.target.closest('[data-nx-score]')) { $('#rel-update').click(); return; }
    if (e.target.closest('[data-nx-fold]') && !e.target.closest('[data-codex]')) {
        NX.folded = !NX.folded; renderInspector(); setTimeout(() => drawNexusFrame(), 20); return;
    }

    const jump = e.target.closest('[data-nx-jump]');
    if (jump) {
        const id = jump.dataset.nxJump;
        const n = NX.nodes.find((x) => x.id === id);
        if (n) { NX.selected = n.id; NX.targetYaw = -Math.PI * 0.22 - n.angle; NX.targetPitch = 0.44; renderNexusDOM(); startNexus(); }
        return;
    }

    const nodeEl = e.target.closest('[data-nx-id]');
    if (nodeEl && !NX.dragMoved) {
        const id = nodeEl.dataset.nxId;
        const n = NX.nodes.find((x) => x.id === id);
        if (n) {
            NX.selected = n.id;
            NX.targetYaw = -Math.PI * 0.22 - n.angle;
            NX.targetPitch = 0.44;
            renderNexusDOM();
            startNexus();
        }
        return;
    }
    if (e.target.closest('[data-nx-center]') && !NX.dragMoved) {
        stopNexus(); await showCodex('Sean'); return;
    }

    const back = e.target.closest('#rel-back');
    if (back) { showRelList(); return; }
    const c = e.target.closest('[data-codex]');
    if (!c || !c.dataset.codex) return;
    stopNexus();
    await showCodex(c.dataset.codex);
});

async function showCodex(name) {
    stopNexus();
    $('#rel-main').hidden = true; const box = $('#rel-codex'); box.hidden = false; $('#rel-title').textContent = name; box.innerHTML = '<p class="quiet">Loading…</p>';
    try {
        const d = await api('codex', name); const inj = await api('injuries', lastReply()).catch(() => ({}));
        const key = await api('injuryKey', name).catch(() => null); const mine = key ? inj?.[key] || {} : {};
        const folder = V().folderFor(name); const src = folder ? V().spriteSrc(folder, 'neutral') : null;
        const f = d.facts || {};
        box.innerHTML = `<div class="row"><button type="button" id="rel-back" data-codex="" class="wide">← Back to Cast Nexus</button></div>
          <div class="ex-codex">${src ? `<img src="${src}" alt="">` : ''}<div>
          ${f.hero ? `<p><b>Hero name</b> ${esc(f.hero)}</p>` : ''}${f.quirk ? `<p><b>Quirk</b> ${esc(f.quirk)}</p>` : ''}${f.role ? `<p><b>Role</b> ${esc(f.role)}</p>` : ''}
          ${V().S.outfit && shortOf(name) === 'Sean' ? `<p><b>Wearing</b> ${esc(V().S.outfit.sean || 'casual')}</p>` : ''}
          ${Object.keys(mine).length ? `<p><b>Injuries</b> ${esc(Object.entries(mine).map(([p, v]) => `${p} ${v.lvl ?? v}`).join(', '))}</p>` : ''}</div></div>
          ${d.rel ? `<h3>With Sean</h3>${bar('Trust', d.rel.trust)}${bar('Affection', d.rel.affection)}${bar('Tension', d.rel.tension)}${d.rel.note ? `<p class="quiet">${esc(d.rel.note)}</p>` : ''}` : ''}
          ${(d.links || []).length ? `<h3>With others</h3>${d.links.map((v) => `<div class="ex-card"><b>${esc(v.a.toLowerCase() === d.name.toLowerCase() ? v.b : v.a)}</b>${bar('Trust', v.trust)}${bar('Affection', v.affection)}${bar('Tension', v.tension)}</div>`).join('')}` : ''}
          ${f.personality ? `<h3>Personality</h3><p class="quiet">${esc(String(f.personality).slice(0, 600))}</p>` : ''}
          ${(d.memories || []).length ? `<h3>Story so far</h3>${d.memories.map((m) => `<div class="ex-card"><b>${esc(m.title)}</b><p class="quiet">${esc(m.line)}</p></div>`).join('')}` : ''}`;
    } catch (e) { box.innerHTML = `<div class="row"><button type="button" id="rel-back" data-codex="" class="wide">← Back</button></div><p class="quiet">${esc(e.message)}</p>`; }
}

// ---- Sheet lifecycle hooks (so both #dock and #sheet-menu initialize every Director tool) ----
// app.js sends detail: <sheet id> on open and detail: null when sheets close (a close button, Android back), so a closed sheet
// stops the Nexus loop and the muse poll instead of leaving them running behind the stage
document.addEventListener('vnp:sheet', async (e) => {
    if (e.detail !== '#sheet-rel') stopNexus();
    if (e.detail !== '#sheet-muse') clearTimeout(musePoll);
    if (!e.detail) return;
    if (e.detail === '#sheet-rel') await showRelList();
    if (e.detail === '#sheet-muse') { museFails = 0; museWatch(); await renderPinned(); }
    if (e.detail === '#sheet-moves') await loadSides();
    if (e.detail === '#sheet-phone') augmentPhone();
});

// the story day: VN-FX's clock outranks the writer's HUD when they disagree, and a tap on the day corrects it.
// app.js writes the fresh HUD text into #day's data-raw every time it renders the bar; this only reads it. Keeping its own copy
// of the first text it saw froze the header at the page-load time (audit #12: "Day 4 · 09:25" while the HUD said 15:10).
let clockAt = 0, clockNow = null, clockReq = null;
const clockFresh = () => clockReq || (clockReq = api('clock').then((c) => { clockNow = c; clockAt = Date.now(); return c; }).finally(() => { clockReq = null; }));   // one request however many bars render meanwhile
async function dayBar() {
    const el = $('#day'); if (!el) return;
    if (Date.now() - clockAt > 8000) { try { await clockFresh(); } catch { return; } }
    if (!clockNow?.today) return;
    const raw = el.dataset.raw ?? el.textContent.replace(/ → day \d+ next$/, '');   // read after the await: a newer HUD may have landed meanwhile
    const m = raw.match(/\bday\s+(\d+)/i);
    el.textContent = (m && Number(m[1]) !== clockNow.today ? raw.replace(/\bday\s+\d+/i, `Day ${clockNow.today}`) : (!m && raw && raw !== 'The episode' ? `Day ${clockNow.today} · ${raw}` : raw)) + (clockNow.pending ? ` → day ${clockNow.next} next` : '');
    if (!el.dataset.clock) { el.dataset.clock = '1'; el.setAttribute('role', 'button'); el.tabIndex = 0; el.title = 'Tap to correct the story day';
        el.onkeydown = (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); el.click(); } };
        el.onclick = async () => {
            const v = prompt(`Story day for the current scene (the writer is told the clock before every reply)`, String(clockNow?.today || 1)); if (v == null) return;
            const d = Number(v); if (!(d >= 1)) return;
            try { clockNow = await api('clockSetToday', d); clockAt = Date.now(); await V().refresh(); dayBar(); }   // the refresh re-renders the HUD text into data-raw; this redraws from it
            catch (e) { V().status('clock: ' + e.message); setTimeout(() => V().status(''), 2500); }
        }; }
}
document.addEventListener('vnp:bar', () => { dayBar().catch(() => {}); });
// the dock's Story clock sheet changed the day: show it now rather than after the 8 s cache runs out
document.addEventListener('vnp:clock', (e) => { if (e.detail?.today) { clockNow = e.detail; clockAt = Date.now(); } else clockAt = 0; dayBar().catch(() => {}); });
function augmentPhone() {
    // HeroNet only (2026-11-01): Refresh asks the side model for the latest reply (a public scene: its reaction; otherwise
    // the world's news and politics); Remember and Clear act on the feed on show (app.js keeps #phone-body's data-at)
    const sheet = $('#sheet-phone'); const body = $('#phone-body'); if (body.querySelector('.ex-phone-tools')) return;
    const at = () => Number(body.dataset.at ?? -1);
    body.insertAdjacentHTML('afterbegin', `<div class="ex-phone-tools"><button type="button" id="phone-check">Refresh HeroNet</button>${at() >= 0 ? `<button type="button" id="phone-remember">Remember this feed</button><button type="button" id="phone-clear" class="dk-danger">Clear this feed</button>` : ''}<p class="quiet ex-note" id="phone-note" hidden></p></div>`);
    // each button holds until its request is answered: a second tap on Refresh asked the side model twice (audit #25)
    const clr = $('#phone-clear'); if (clr) clr.onclick = () => once('phone-clear', clr, async () => { try { await api('phoneClear', at()); await V().refresh(); V().closeSheets(); V().status('feed cleared'); setTimeout(() => V().status(''), 2000); } catch (e) { note($('#phone-note'), e.message); } });
    const chk = $('#phone-check'); chk.disabled = inflight.has('phone-check');   // reopened while a refresh is still out
    chk.onclick = () => once('phone-check', chk, async () => {
        note($('#phone-note'), 'Asking the side model (about half a minute)…');
        try {
            const r = await api('phoneCheck', lastReply());
            if (r?.error || r?.none) { note($('#phone-note'), r.error ? `It failed: ${r.error}` : r.none); return; }
            await V().refresh();
            if (!r?.feed) { note($('#phone-note'), 'HeroNet had nothing new to say.'); return; }
            $('#opt-phone').click();
        } catch (e) { note($('#phone-note'), e.message); }
    });
    const rem = $('#phone-remember'); if (rem) rem.onclick = () => once('phone-remember', rem, async () => { try { const on = await api('phoneRemember', at(), true); note($('#phone-note'), on ? 'Remembered: the writer will know what was trending.' : 'Not saved.'); } catch (e) { note($('#phone-note'), e.message); } });
    sheet.scrollTop = 0;
}
