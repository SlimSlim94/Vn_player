// VN Player extras: the VN-FX director tools, driven through the engine's bridge (/api/vnfx → window.vnfxApi in the
// SillyTavern tab): Plot Muse, Scene Moves, relationship meters + codex, the injuries editor, replies and memory on
// Sean's phone. This module adds its own sheets and menu entries at runtime; app.js stays the player.
const $ = (s) => document.querySelector(s);
const V = () => window.vnp;
const esc = (t) => String(t ?? '').replace(/\{\{user\}\}/g, () => (window.vnp?.S?.user || 'Sean')).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const api = async (fn, ...args) => { const r = await (await fetch('/api/vnfx', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fn, args }) })).json(); if (r.error) throw new Error(r.error); return r.result; };
const lastReply = () => { const M = V().S.messages; for (let k = M.length - 1; k >= 0; k--) if (!M[k].is_user) return k; return M.length - 1; };
const list = (v) => Array.isArray(v) ? v.filter(Boolean) : (v ? [v] : []);
const note = (el, t) => { el.textContent = t || ''; el.hidden = !t; };

document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="extras.css">');
document.body.insertAdjacentHTML('beforeend', `
<section id="sheet-muse" class="sheet" hidden aria-label="Plot Muse">
  <div class="head"><b>Plot Muse</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
  <p class="quiet">Private brainstorming. Nothing here happens unless you put it into the story.</p>
  <div class="row"><span>Horizon</span><div class="seg ex-seg" id="muse-hz"><button data-v="short">Short</button><button data-v="both" class="on">Both</button><button data-v="long">Long</button></div></div>
  <div class="row"><span>Ideas</span><div class="seg ex-seg" id="muse-n"><button data-v="3">3</button><button data-v="5" class="on">5</button><button data-v="8">8</button></div></div>
  <input id="muse-focus" placeholder="Focus (optional): a thread, a character, a problem…" aria-label="Focus">
  <div class="row"><button id="muse-go" class="wide">Brainstorm</button></div>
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
  <div class="row"><button id="moves-plan" class="wide">Plan the move</button></div>
  <p class="quiet ex-note" id="moves-note" hidden></p>
  <div id="moves-plan-box" hidden>
    <div class="ex-card"><b id="moves-actor-out"></b><ul id="moves-summary"></ul><p class="quiet" id="moves-opening"></p></div>
    <textarea id="moves-text" rows="5" aria-label="The move, editable"></textarea>
    <div class="row"><button id="moves-send" class="wide">Send my line with this move</button></div>
    <div class="row"><button id="moves-drop" class="wide">Drop the plan</button></div>
  </div>
</section>
<section id="sheet-rel" class="sheet" hidden aria-label="Relationships">
  <div class="head"><b id="rel-title">Relationships</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
  <div id="rel-main">
    <p class="quiet">How the cast feels about Sean, and about each other. Scored by the GLM Memory profile from the story so far.</p>
    <div class="row"><button id="rel-update" class="wide">Update from the latest reply</button></div>
    <p class="quiet ex-note" id="rel-note" hidden></p>
    <div id="rel-list"></div>
    <h3>Between them</h3><div id="rel-links"></div>
  </div>
  <div id="rel-codex" hidden></div>
</section>`);

// ---- menu entries ----
const menu = $('#sheet-menu'); const writerH = [...menu.querySelectorAll('h3')].find((h) => h.textContent.trim() === 'Writer');
writerH.insertAdjacentHTML('beforebegin', '<h3>Director</h3><div class="row"><button id="opt-muse" class="wide">Plot Muse</button></div><div class="row"><button id="opt-moves" class="wide">Scene Moves</button></div><div class="row"><button id="opt-rel" class="wide">Relationships &amp; codex</button></div>');
$('#opt-muse').onclick = () => { V().openSheet('#sheet-muse'); renderPinned(); };
$('#opt-moves').onclick = () => { V().openSheet('#sheet-moves'); loadSides(); };
$('#opt-rel').onclick = () => { V().openSheet('#sheet-rel'); showRelList(); };
document.querySelectorAll('#sheet-muse [data-close], #sheet-moves [data-close], #sheet-rel [data-close]').forEach((b) => { b.onclick = () => V().closeSheets(); });
document.querySelectorAll('.ex-seg').forEach((seg) => seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }));
const segVal = (id) => $(id).querySelector('button.on')?.dataset.v;

// ---- Plot Muse ----
let ideas = [];
function ideaCard(i, pinned) {
    const pts = list(i.plot_points || i.escalation);
    return `<div class="ex-card"><b>${esc(i.title)}</b><i class="ex-tag">${i.horizon === 'long' ? 'long arc' : 'short'}</i>
      <p>${esc(i.premise || i.hook || '')}</p>${pts.length ? `<ul>${pts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
      ${i.why_hard ? `<p class="quiet">Why it's hard: ${esc(i.why_hard)}</p>` : ''}${i.first_beat ? `<p class="quiet">First beat: ${esc(i.first_beat)}</p>` : ''}
      <div class="ex-actions"><button type="button" data-use="${esc(i.title)}">Use</button><button type="button" data-pin="${esc(i.title)}" data-on="${pinned ? 0 : 1}">${pinned ? 'Unpin' : 'Pin'}</button></div></div>`;
}
async function renderPinned() { try { const p = await api('musePinned'); $('#muse-pinned').innerHTML = (p || []).map((i) => ideaCard(i, true)).join('') || '<p class="quiet">Nothing pinned yet.</p>'; } catch (e) { $('#muse-pinned').innerHTML = `<p class="quiet">${esc(e.message)}</p>`; } }
$('#muse-go').onclick = async () => {
    const btn = $('#muse-go'); btn.disabled = true; note($('#muse-note'), 'Thinking… this can take a minute.');
    try { ideas = await api('museIdeas', { horizon: segVal('#muse-hz'), count: Number(segVal('#muse-n')), focus: $('#muse-focus').value }); $('#muse-ideas').innerHTML = ideas.map((i) => ideaCard(i, false)).join(''); note($('#muse-note'), ''); }
    catch (e) { note($('#muse-note'), 'Plot Muse failed: ' + e.message); }
    btn.disabled = false;
};
$('#sheet-muse').addEventListener('click', async (e) => {
    const u = e.target.closest('[data-use]'); if (u) { const i = [...ideas, ...(await api('musePinned'))].find((x) => x.title === u.dataset.use); if (i) { V().closeSheets(); V().useChoice(i.first_beat || i.hook || i.premise || i.title); } return; }
    const p = e.target.closest('[data-pin]'); if (p) { const i = [...ideas, ...(await api('musePinned'))].find((x) => x.title === p.dataset.pin); if (i) { await api('musePin', i, p.dataset.on === '1'); renderPinned(); } }
});

// ---- Scene Moves ----
let sides = null, plan = null;
async function loadSides() {
    if (!sides) { try { sides = await api('sides'); } catch (e) { note($('#moves-note'), e.message); return; } }
    $('#moves-side').innerHTML = Object.entries(sides).map(([k, s], i) => `<button data-v="${k}" class="${i === 0 ? 'on' : ''}">${esc(s.label)}</button>`).join('');
    renderMoves();
}
function renderMoves() {
    const s = sides?.[segVal('#moves-side') || 'opposition']; if (!s) return;
    $('#moves-actor').placeholder = s.auto || 'Who makes the move';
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
$('#moves-send').onclick = async () => {
    if (!plan) return; const text = $('#moves-text').value.trim(); if (!text) return;
    await api('armMove', plan, text); V().closeSheets();
    const line = $('#input').value.trim();
    if (line) { $('#input').value = ''; await V().post('/api/send', { text: line }); } else await V().slash('/trigger');
    plan = null;
};
$('#moves-drop').onclick = async () => { await api('disarmMove'); plan = null; $('#moves-plan-box').hidden = true; };

// ---- Relationships & codex ----
const bar = (label, v) => `<div class="ex-bar"><span>${label}</span><i><b style="width:${Math.max(0, Math.min(100, Number(v) || 0))}%"></b></i><em>${Number(v) || 0}</em></div>`;
async function showRelList() {
    $('#rel-codex').hidden = true; $('#rel-main').hidden = false; $('#rel-title').textContent = 'Relationships';
    try {
        const r = await api('relations'); const chars = Object.entries(r?.chars || {}); const links = Object.values(r?.links || {});
        $('#rel-list').innerHTML = chars.length ? chars.map(([n, v]) => `<button type="button" class="ex-rel" data-codex="${esc(n)}"><b>${esc(n)}</b>${bar('Trust', v.trust)}${bar('Affection', v.affection)}${bar('Tension', v.tension)}${v.note ? `<span class="quiet">${esc(v.note)}</span>` : ''}</button>`).join('') : '<p class="quiet">No meters yet. Update from the latest reply to score them.</p>';
        $('#rel-links').innerHTML = links.length ? links.map((v) => `<div class="ex-card"><b>${esc(v.a)} &amp; ${esc(v.b)}</b>${bar('Trust', v.trust)}${bar('Affection', v.affection)}${bar('Tension', v.tension)}</div>`).join('') : '<p class="quiet">—</p>';
        const cast = (V().S.castInfo || []).map((c) => c.name).filter((n) => !/narrator/i.test(n) && !chars.some(([k]) => k.toLowerCase() === n.toLowerCase()));
        if (cast.length) $('#rel-list').insertAdjacentHTML('beforeend', `<h3>Codex</h3>${['Sean', ...cast].map((n) => `<button type="button" class="ex-rel small" data-codex="${esc(n)}"><b>${esc(n)}</b></button>`).join('')}`);
    } catch (e) { note($('#rel-note'), e.message); }
}
$('#rel-update').onclick = async () => { const b = $('#rel-update'); b.disabled = true; note($('#rel-note'), 'Scoring…'); try { await api('relationsUpdate', lastReply()); note($('#rel-note'), ''); await showRelList(); } catch (e) { note($('#rel-note'), 'Update failed: ' + e.message); } b.disabled = false; };
$('#sheet-rel').addEventListener('click', async (e) => {
    const c = e.target.closest('[data-codex]'); if (!c) return;
    const back = e.target.closest('#rel-back'); if (back) { showRelList(); return; }
    await showCodex(c.dataset.codex);
});
async function showCodex(name) {
    $('#rel-main').hidden = true; const box = $('#rel-codex'); box.hidden = false; $('#rel-title').textContent = name; box.innerHTML = '<p class="quiet">Loading…</p>';
    try {
        const d = await api('codex', name); const inj = await api('injuries', lastReply()).catch(() => ({}));
        const key = await api('injuryKey', name).catch(() => null); const mine = key ? inj?.[key] || {} : {};
        const folder = V().folderFor(name); const src = folder ? V().spriteSrc(folder, 'neutral') : null;
        const f = d.facts || {};
        box.innerHTML = `<div class="row"><button type="button" id="rel-back" data-codex="" class="wide">Back to the cast</button></div>
          <div class="ex-codex">${src ? `<img src="${src}" alt="">` : ''}<div>
          ${f.hero ? `<p><b>Hero name</b> ${esc(f.hero)}</p>` : ''}${f.quirk ? `<p><b>Quirk</b> ${esc(f.quirk)}</p>` : ''}${f.role ? `<p><b>Role</b> ${esc(f.role)}</p>` : ''}
          ${V().S.outfit && name === 'Sean' ? `<p><b>Wearing</b> ${esc(V().S.outfit.sean || 'casual')}</p>` : ''}
          ${Object.keys(mine).length ? `<p><b>Injuries</b> ${esc(Object.entries(mine).map(([p, v]) => `${p} ${v.lvl ?? v}`).join(', '))}</p>` : ''}</div></div>
          ${d.rel ? `<h3>With Sean</h3>${bar('Trust', d.rel.trust)}${bar('Affection', d.rel.affection)}${bar('Tension', d.rel.tension)}${d.rel.note ? `<p class="quiet">${esc(d.rel.note)}</p>` : ''}` : ''}
          ${(d.links || []).length ? `<h3>With others</h3>${d.links.map((v) => `<div class="ex-card"><b>${esc(v.a.toLowerCase() === d.name.toLowerCase() ? v.b : v.a)}</b>${bar('Trust', v.trust)}${bar('Affection', v.affection)}${bar('Tension', v.tension)}</div>`).join('')}` : ''}
          ${f.personality ? `<h3>Personality</h3><p class="quiet">${esc(String(f.personality).slice(0, 600))}</p>` : ''}
          ${(d.memories || []).length ? `<h3>Story so far</h3>${d.memories.map((m) => `<div class="ex-card"><b>${esc(m.title)}</b><p class="quiet">${esc(m.line)}</p></div>`).join('')}` : ''}`;
    } catch (e) { box.innerHTML = `<div class="row"><button type="button" id="rel-back" data-codex="" class="wide">Back</button></div><p class="quiet">${esc(e.message)}</p>`; }
}

// ---- injuries editor (in the HUD sheet) and the phone's replies / memory ----
document.addEventListener('vnp:sheet', async (e) => {
    // injuries live on the dock now (dock.mjs → #sheet-injuries)
    if (e.detail === '#sheet-phone') augmentPhone();
});
let parts = null;
// where on the body a plain description lands (the sentry's parts), and which side the words name
const PART_WORDS = [['arm', /\b(?:arm|wrist|hand|elbow|shoulder|finger|knuckle)s?\b/i], ['ribs', /\b(?:rib|ribs|chest|side|torso|stomach|gut)\b/i], ['leg', /\b(?:leg|knee|ankle|foot|feet|thigh|shin|hip)s?\b/i], ['nose', /\bnose\b|nosebleed/i], ['mouth', /\b(?:lip|mouth|jaw|teeth|tooth)\b/i], ['face', /\b(?:eye|cheek|face|brow|forehead|temple|head)\b/i]];
const partOf = (t) => (PART_WORDS.find(([, re]) => re.test(t)) || ['dust'])[0];
const sideOf = (t) => /\bleft\b/i.test(t) ? 'left' : /\bright\b/i.test(t) ? 'right' : '';
async function injuriesPanel() {
    const sheet = $('#sheet-hud'); sheet.querySelector('#injury-panel')?.remove();
    try { parts = parts || await api('injuryParts'); } catch { return; }
    const id = lastReply(); let cur = {}; try { cur = await api('injuries', id) || {}; } catch { /* none */ }
    const who = ['Sean', ...(V().S.castInfo || []).map((c) => c.name).filter((n) => !/narrator/i.test(n))];
    let cards = '';
    for (const [key, byPart] of Object.entries(cur)) {
        let name = key; try { name = await api('injuryName', key); } catch { /* key */ }
        for (const [part, x] of Object.entries(byPart)) {
            cards += `<div class="ex-inj" data-key="${esc(key)}" data-part="${esc(part)}"><b>${esc(name)}</b><span>${esc([x.side, part].filter(Boolean).join(' '))} · level ${x.lvl}</span><em>${esc(parts.desc?.[part]?.[x.lvl] || '')}${x.note && !/^(?:set in the panel|healed)/i.test(x.note) ? ' — ' + esc(x.note) : ''}</em>
              <div class="ex-actions"><button type="button" data-heal="${Math.max(0, x.lvl - 1)}">Heal a bit</button><button type="button" data-heal="0">Healed</button></div></div>`;
        }
    }
    sheet.insertAdjacentHTML('beforeend', `<div id="injury-panel"><h3>Injuries</h3><p class="quiet">Only what you record here counts; the writer is told this list before every reply until it heals.</p>
      ${cards || '<p class="quiet">Nobody is hurt.</p>'}
      <h3>Record an injury</h3>
      <form id="injury-form"><div class="ex-grid"><select id="inj-who" aria-label="Who">${who.map((n) => `<option>${esc(n)}</option>`).join('')}</select>
      <div class="seg ex-seg" id="inj-sev"><button type="button" data-lvl="1">light</button><button type="button" data-lvl="2" class="on">real</button><button type="button" data-lvl="3">serious</button></div></div>
      <input id="inj-note" placeholder="What happened (e.g. twisted his left ankle on the drop)" aria-label="What happened">
      <div class="row"><button type="submit" class="wide">Record</button></div><p class="quiet ex-note" id="inj-note-out" hidden></p></form></div>`);
    $('#inj-sev').onclick = (ev) => { const b = ev.target.closest('[data-lvl]'); if (!b) return; $('#inj-sev').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
    $('#injury-panel').addEventListener('click', async (ev) => {
        const b = ev.target.closest('[data-heal]'); if (!b) return; const card = b.closest('.ex-inj');
        try { await api('injuryRecord', [{ key: card.dataset.key, part: card.dataset.part, lvl: Number(b.dataset.heal), note: Number(b.dataset.heal) ? 'healing (player)' : 'healed (player)' }], id); await V().refresh(); await injuriesPanel(); }
        catch (err) { note($('#inj-note-out'), 'Failed: ' + err.message); }
    });
    $('#injury-form').onsubmit = async (ev) => {
        ev.preventDefault(); const text = $('#inj-note').value.trim(); if (!text) { $('#inj-note').focus(); return; }
        const lvl = Number($('#inj-sev .on')?.dataset.lvl || 2);
        try { const key = await api('injuryKey', $('#inj-who').value); if (!key) throw new Error('unknown character'); await api('injuryRecord', [{ key, part: partOf(text), lvl, side: sideOf(text), note: text }], id); $('#inj-note').value = ''; await V().refresh(); await injuriesPanel(); }
        catch (err) { note($('#inj-note-out'), 'Failed: ' + err.message); }
    };
}
// the story day: VN-FX's clock outranks the writer's HUD when they disagree, and a tap on the day corrects it
let clockAt = 0, clockNow = null;
async function dayBar() {
    const el = $('#day'); if (!el) return;
    if (Date.now() - clockAt > 8000) { try { clockNow = await api('clock'); clockAt = Date.now(); } catch { return; } }
    if (!clockNow?.today) return;
    const raw = el.dataset.raw ?? el.textContent; el.dataset.raw = raw;
    const m = raw.match(/\bday\s+(\d+)/i);
    el.textContent = m && Number(m[1]) !== clockNow.today ? raw.replace(/\bday\s+\d+/i, `Day ${clockNow.today}`) : (!m && raw && raw !== 'The episode' ? `Day ${clockNow.today} · ${raw}` : raw);
    if (clockNow.pending) el.textContent += ` → day ${clockNow.next} next`;
    if (!el.dataset.clock) { el.dataset.clock = '1'; el.setAttribute('role', 'button'); el.title = 'Tap to correct the story day'; el.onclick = async () => {
        const v = prompt(`Story day for the current scene (the writer is told the clock before every reply)`, String(clockNow?.today || 1)); if (v == null) return;
        const d = Number(v); if (!(d >= 1)) return; try { clockNow = await api('clockSetToday', d); clockAt = Date.now(); delete el.dataset.raw; await V().refresh(); dayBar(); } catch (e) { V().status('clock: ' + e.message); setTimeout(() => V().status(''), 2500); }
    }; }
}
document.addEventListener('vnp:bar', () => { dayBar().catch(() => {}); });
function augmentPhone() {
    const sheet = $('#sheet-phone'); const body = $('#phone-body'); if (body.querySelector('.ex-phone-tools')) return;
    let at = -1; for (let k = V().S.cur; k >= 0 && at < 0; k--) if (V().S.messages[k]?.phone) at = k;
    body.insertAdjacentHTML('afterbegin', `<div class="ex-phone-tools"><button type="button" id="phone-check">Check the phone now</button>${at >= 0 ? `<button type="button" id="phone-remember">Remember this update</button><button type="button" id="phone-clear" class="dk-danger">Clear the phone</button>` : ''}<p class="quiet ex-note" id="phone-note" hidden></p></div>`);
    const clr = $('#phone-clear'); if (clr) clr.onclick = async () => { try { await api('phoneClear', at); await V().refresh(); V().closeSheets(); V().status('phone cleared'); setTimeout(() => V().status(''), 2000); } catch (e) { note($('#phone-note'), e.message); } };
    $('#phone-check').onclick = async () => { note($('#phone-note'), 'Asking the side model…'); try { await api('phoneCheck', lastReply()); await V().refresh(); note($('#phone-note'), 'Updated.'); $('#opt-phone').click(); } catch (e) { note($('#phone-note'), e.message); } };
    const rem = $('#phone-remember'); if (rem) rem.onclick = async () => { try { const on = await api('phoneRemember', at, true); note($('#phone-note'), on ? 'Remembered: the writer will know.' : 'Not saved.'); } catch (e) { note($('#phone-note'), e.message); } };
    for (const th of body.querySelectorAll('.thread')) {
        const name = th.querySelector('b')?.textContent?.trim(); if (!name) continue;
        th.insertAdjacentHTML('beforeend', `<div class="ex-reply"><input placeholder="Text ${esc(name)}…" aria-label="Reply to ${esc(name)}"><button type="button" aria-label="Send"><svg><use href="#i-send"/></svg></button></div>`);
        const row = th.lastElementChild; row.querySelector('button').onclick = async () => { const t = row.querySelector('input').value.trim(); if (!t) return; V().closeSheets(); await V().post('/api/send', { text: `Sean texts ${name}: "${t.replace(/"/g, '’')}"` }); };
    }
    sheet.scrollTop = 0;
}
