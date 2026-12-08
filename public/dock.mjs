// The dock (2026-10-26): a row of translucent launchers at the top of the frame, one per add-on, each
// opening its own sheet with real controls (approve, veto, remove, heal, add) instead of static text. The sheets talk to
// VN-FX through the engine bridge (/api/vnfx), so what you do here is what the writer is told. Design notes: DESIGN.md "check1".
import { outfitState } from './outfits.mjs';
import { esc, api, lastReply, note, colorFor as dkColor, once } from './extras.mjs';   // one copy of the add-on helpers and the cast colour table (the two copies had started to differ)
const $ = (s) => document.querySelector(s);
const V = () => window.vnp;
const castNames = () => ['Sean', ...(V().S.castInfo || []).map((c) => c.name).filter((n) => !/narrator/i.test(n))];
function dkAva(name) {
    const cName = V()?.canon?.(name) || String(name || '').trim();
    const html = V()?.avatarHtml?.(cName, V()?.S?.page || 0, 'dk-ava');
    if (html) return html;
    const initials = String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '?';
    return `<span class="dk-ava dk-mono">${esc(initials)}</span>`;
}

// ---- the launchers ----
const TOOLS = [
    { id: 'muse', icon: '💡', label: 'Plot Muse', sheet: '#sheet-muse' },
    { id: 'offscreen', icon: '🕵', label: 'Offscreen moves', sheet: '#sheet-offscreen', badge: () => (D.off?.pending || []).filter((m) => !m.seen).length },
    { id: 'moves', icon: '🎭', label: 'Scene Moves', sheet: '#sheet-moves' },
    { id: 'rel', icon: '💞', label: 'Bonds', sheet: '#sheet-rel' },
    { id: 'injuries', icon: '👗', label: 'Outfits', sheet: '#sheet-injuries' },   // 2026-11-26, user: the injury tab removed, the sheet is the outfit changer only
    { id: 'chronicle', icon: '📜', label: 'Chronicle', sheet: '#sheet-chronicle' },
    { id: 'inner', icon: '💭', label: 'Inner thoughts', sheet: '#sheet-inner', badge: () => (V().S.story?.inner || []).filter((n) => n.used == null).length },
    { id: 'clock', icon: '🕒', label: 'Story clock', sheet: '#sheet-clock' },
    { id: 'phone', icon: '📱', label: 'HeroNet', sheet: '#sheet-phone' },
    { id: 'cast', icon: '🎴', label: 'Cast', sheet: '#sheet-cast', badge: () => D.castPending || 0 },
    { id: 'hud', icon: '🧠', label: 'HUD & memories', sheet: '#sheet-hud', badge: () => String(V().S.recall || '').split('\n').filter((l) => l.trim().length > 12).length },
];
const D = { off: null, injN: 0, hideT: 0, castPending: 0 };
function syncActiveDock(sheetId = '') {
    document.querySelectorAll('#dock .dock-btn').forEach((b) => {
        const t = TOOLS.find((x) => x.id === b.dataset.tool);
        b.classList.toggle('on', !!(t && t.sheet === sheetId && !$(t.sheet)?.hidden));
    });
}
function buildDock() {
    const nav = document.createElement('nav'); nav.id = 'dock'; nav.setAttribute('aria-label', 'Add-ons');
    nav.innerHTML = `<button type="button" id="dock-tab" aria-label="Tools" title="Tools"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L3.6 17.4a1.6 1.6 0 0 0 2.3 2.3l5.9-5.9a4 4 0 0 0 5.2-5.2l-2.5 2.5-2.3-.6-.6-2.3 2.5-2.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg></button>` + TOOLS.map((t) => `<button type="button" class="dock-btn" data-tool="${t.id}" aria-label="${esc(t.label)}" title="${esc(t.label)}"><span>${t.icon}</span><i class="dock-badge" hidden></i></button>`).join('');
    $('#frame').appendChild(nav);
    const tab = nav.querySelector('#dock-tab'); $('#bar-top').prepend(tab); tab.addEventListener('click', toggle);   // Night Bunko: the flap is the fifth glyph in the running head (it sat on the obi row and caught ribbon scrubs)
    nav.addEventListener('click', (e) => {
        if (e.target.closest('#dock-tab')) { toggle(); return; }
        const b = e.target.closest('[data-tool]'); if (!b) return; const t = TOOLS.find((x) => x.id === b.dataset.tool);
        setDock(false);
        if (t.id === 'hud') { $('#btn-hud').click(); syncActiveDock('#sheet-hud'); return; }
        if (t.id === 'phone') { $('#opt-phone').click(); syncActiveDock('#sheet-phone'); return; }
        if (!$(t.sheet)) return;
        V().openSheet(t.sheet);
        syncActiveDock(t.sheet);
        if (t.id === 'offscreen') renderOffscreen();
        if (t.id === 'chronicle') renderChronicle();
        if (t.id === 'inner') renderInner();
        if (t.id === 'clock') renderClock();
        if (t.id === 'injuries') renderInjuries();
        if (t.id === 'cast') renderCast();
    });
    document.addEventListener('vnp:sheet', (e) => { syncActiveDock(e.detail || ''); });
    nav.classList.add('idle');   // Night Bunko (2026-11-06): the flap starts folded; one pull on the tab unfolds the tools
}
// The rail is a plain toggle (user, 2026-11-06): the ⋯ glyph opens it and closes it, and nothing hides it on a timer
function setDock(open) {
    const nav = $('#dock'); if (!nav) return;
    const was = !nav.classList.contains('idle');
    nav.classList.toggle('idle', !open); document.body.classList.toggle('dock-open', open);
    if (was !== open) document.dispatchEvent(new CustomEvent('vnp:dock'));
}
function wake() { setDock(true); }
function toggle() { setDock(!document.body.classList.contains('dock-open')); }
function badges() {
    for (const t of TOOLS) { const b = $(`#dock [data-tool="${t.id}"] .dock-badge`); if (!b) continue; const n = t.badge ? t.badge() : 0; b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n); }
}
async function pollOff() { try { D.off = await api('offscreen'); } catch { /* engine busy */ } badges(); }

// ---- 🕵 Offscreen: the world moving where Sean can't see, with the player's approval ----
function offCard(m, kind) {
    const col = dkColor(m.actor);
    return `<div class="dk-card dk-off" data-id="${esc(m.id)}" style="--dk-c:${col}"><div class="dk-head">${dkAva(m.actor)}<b>${esc(m.actor)}</b><i class="dk-tag${m.timing === 'later' ? '' : ' hot'}">${m.timing === 'later' ? 'later' : 'soon'}</i>${kind === 'approved' ? '<i class="dk-tag ok">approved</i>' : ''}</div>
      <p class="dk-move">${esc(m.move)}</p>${m.why ? `<p class="dk-row"><b>🎯</b><span>${esc(m.why)}</span></p>` : ''}${m.visible_sign ? `<p class="dk-row"><b>👁</b><span>${esc(m.visible_sign)}</span></p>` : ''}
      <div class="ex-actions">${kind === 'pending' ? `<button type="button" data-off="approve">✔ Approve</button><button type="button" data-off="reroll">↻ Reroll</button><button type="button" data-off="veto" class="dk-danger">✕ Veto</button>` : `<button type="button" data-off="surfaced">✔ It surfaced</button><button type="button" data-off="drop" class="dk-danger">✕ Drop</button>`}</div></div>`;
}
async function renderOffscreen() {
    const body = $('#off-body'); body.innerHTML = '<p class="quiet">Loading…</p>';
    try { D.off = await api('offscreen'); } catch (e) { body.innerHTML = `<p class="quiet">${esc(e.message)}</p>`; return; }
    const o = D.off || { pending: [], approved: [] };
    body.innerHTML = `<h3>Proposed · waiting for you${o.pending.length ? ` <button type="button" class="dk-clear dk-danger" data-off-all="veto-all">Clear all (${o.pending.length})</button>` : ''}</h3>${o.pending.length ? o.pending.map((m) => offCard(m, 'pending')).join('') : '<p class="quiet dk-empty">Nothing proposed right now. Ask for moves above, or wait: the muse proposes some every few replies.</p>'}
      <h3>Approved · waiting to surface${o.approved.length ? ` <button type="button" class="dk-clear dk-danger" data-off-all="drop-all">Drop all (${o.approved.length})</button>` : ''}</h3>${o.approved.length ? o.approved.map((m) => offCard(m, 'approved')).join('') : '<p class="quiet dk-empty">Nothing queued in the writer\'s offscreen notes right now.</p>'}`;
    if (o.pending.some((m) => !m.seen)) { try { await api('offscreenSeen'); } catch { /* ignore */ } }
    badges();
}
function buildOffscreen() {
    document.body.insertAdjacentHTML('beforeend', `<section id="sheet-offscreen" class="sheet" hidden aria-label="Offscreen moves">
      <div class="head"><b>Offscreen</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
      <p class="quiet">The world keeps moving where Sean can't see it. The muse proposes moves for off-screen people; what you approve goes into the writer's notes until it surfaces in a scene.</p>
      <div class="ex-reply"><input id="off-actor" placeholder="A particular person (optional)" aria-label="Actor"><button type="button" id="off-go" aria-label="Propose moves" title="Propose moves now">🕵</button></div>
      <p class="quiet ex-note" id="off-note" hidden></p>
      <div id="off-body"></div></section>`);
    // one offscreen write at a time (audit #25): a double tap on Reroll vetoed and re-asked the planner twice
    $('#off-go').onclick = () => once('offscreen', $('#off-go'), async () => { note($('#off-note'), 'Asking the planner… this takes a moment.'); try { D.off = await api('offscreenPropose', $('#off-actor').value.trim()); note($('#off-note'), ''); await renderOffscreen(); } catch (e) { note($('#off-note'), 'Failed: ' + e.message); } });
    $('#sheet-offscreen').addEventListener('click', (e) => {
        const all = e.target.closest('[data-off-all]'); if (all) { once('offscreen', all, async () => { try { D.off = await api('offscreenAct', '', all.dataset.offAll); } catch (err) { note($('#off-note'), 'Failed: ' + err.message); } await renderOffscreen(); }); return; }
        const b = e.target.closest('[data-off]'); if (!b) return; const id = b.closest('.dk-off')?.dataset.id; if (!id) return;
        once('offscreen', b, async () => {
            if (b.dataset.off === 'reroll') { const actor = b.closest('.dk-off').querySelector('b').textContent; note($('#off-note'), `Rerolling ${actor}…`); try { await api('offscreenAct', id, 'veto'); D.off = await api('offscreenPropose', actor); note($('#off-note'), ''); } catch (err) { note($('#off-note'), 'Failed: ' + err.message); } await renderOffscreen(); return; }
            try { D.off = await api('offscreenAct', id, b.dataset.off); } catch (err) { note($('#off-note'), 'Failed: ' + err.message); } await renderOffscreen();
        });
    });
}

// ---- 📜 Chronicle: episodes and the milestone journal ----
async function renderChronicle() {
    const body = $('#chron-body'); const st = V().S.story || {};
    let ms = []; try { ms = await api('milestones'); } catch { ms = st.milestones?.list || []; }
    const eps = st.episodes || [];
    const byDay = new Map(); for (const m of ms) { const d = m.day || 0; byDay.set(d, [...(byDay.get(d) || []), m]); }
    const days = [...byDay.keys()].sort((a, b) => b - a);
    body.innerHTML = `${eps.length ? `<h3>Episodes</h3><div class="dk-eps">${eps.map((e) => `<button type="button" class="dk-ep" data-i="${e.mesId}"><b>${esc(e.n != null ? 'Ep ' + e.n : e.act || '')}</b><span>${esc(e.title || e.beat || e.act || '')}</span></button>`).join('')}</div>` : ''}
      <h3>Milestones</h3><p class="quiet">Firsts the story reached, by story day. The latest few ride with the writer so it remembers them.</p>
      ${days.length ? days.map((d) => `<div class="dk-day"><i>Day ${d}</i>${byDay.get(d).slice().reverse().map((m) => `<div class="dk-ms" data-id="${esc(m.id)}" style="--dk-c:${dkColor(m.who)}"><b>${esc(m.who)}</b><span>${esc(m.text)}${m.flashback ? ' <em>flashback</em>' : ''}${m.src === 'user' ? ' <em>yours</em>' : ''}</span><button type="button" data-ms-del aria-label="Remove">✕</button></div>`).join('')}</div>`).join('') : '<p class="quiet dk-empty">No milestones recorded yet.</p>'}
      <h3>Add a milestone</h3><form id="ms-form"><div class="ex-grid dk-who-grid"><select id="ms-who" aria-label="Who">${castNames().map((n) => `<option>${esc(n)}</option>`).join('')}<option>Class 1-A</option></select><input id="ms-text" placeholder="first time …" aria-label="Milestone"></div><div class="row"><button type="submit" class="wide ex-cta">★ Record Milestone</button></div></form>`;
    $('#ms-form').onsubmit = (e) => { e.preventDefault(); const t = $('#ms-text').value.trim(); if (!t) return; once('chronicle', $('#ms-form [type=submit]'), async () => { try { await api('milestoneAdd', $('#ms-who').value, t); await V().refresh(); await renderChronicle(); } catch (err) { V().status('milestone: ' + err.message); } }); };
}
function buildChronicle() {
    document.body.insertAdjacentHTML('beforeend', `<section id="sheet-chronicle" class="sheet" hidden aria-label="Chronicle"><div class="head"><b>Chronicle</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div><div id="chron-body"></div></section>`);
    $('#sheet-chronicle').addEventListener('click', async (e) => {
        const ep = e.target.closest('.dk-ep'); if (ep) { V().closeSheets(); V().setMode('play'); V().show(Number(ep.dataset.i)); return; }
        const del = e.target.closest('[data-ms-del]'); if (del) { const id = del.closest('.dk-ms').dataset.id; await once('chronicle', del, async () => { try { await api('milestoneRemove', id); await V().refresh(); await renderChronicle(); } catch (err) { V().status('milestone: ' + err.message); } }); }
    });
}

// ---- 💭 Inner thoughts: private directions for one character's next thoughts ----
function renderInner() {
    const list = (V().S.story?.inner || []).slice().reverse(); const body = $('#inner-body');
    body.innerHTML = `<p class="quiet">A note the writer sees once, for the next reply: what someone is quietly thinking. The side model sharpens your wording.</p>
      ${list.length ? `<div class="dk-tools"><button type="button" data-inner-clear="used">Clear used</button><button type="button" class="dk-danger" data-inner-clear="all">Clear all</button></div>` : ''}
      ${list.length ? list.map((n) => `<div class="dk-card dk-inner${n.used == null ? ' live' : ''}" data-id="${esc(n.id)}" style="--dk-c:${dkColor(n.who)}"><div class="dk-head">${dkAva(n.who)}<b>${esc(n.who)}</b><i class="dk-tag${n.used == null ? ' hot' : ''}">${n.used == null ? 'next reply' : 'used in #' + n.used}</i><button type="button" data-inner-del aria-label="Remove">✕</button></div><p>${esc(n.text || n.raw)}</p>${n.raw && n.text && n.raw !== n.text ? `<p class="quiet dk-raw-note"><b>You wrote:</b> ${esc(n.raw)}</p>` : ''}</div>`).join('') : '<p class="quiet dk-empty">No thoughts queued for the next reply.</p>'}
      <form id="inner-form"><div class="ex-grid dk-who-grid"><select id="inner-who" aria-label="Who">${castNames().filter((n) => n !== 'Sean').map((n) => `<option>${esc(n)}</option>`).join('')}</select><input id="inner-text" placeholder="what they're quietly thinking…" aria-label="Thought"></div><div class="row"><button type="submit" class="wide ex-cta">💭 Queue Inner Thought</button></div></form>`;
    $('#inner-form').onsubmit = (e) => { e.preventDefault(); const t = $('#inner-text').value.trim(); if (!t) return; once('inner', $('#inner-form [type=submit]'), async () => { await V().slash(`/think ${$('#inner-who').value}: ${t}`); setTimeout(async () => { await V().refresh(); renderInner(); badges(); }, 2500); $('#inner-text').value = ''; V().status('thought queued'); setTimeout(() => V().status(''), 2000); }); };
}
function buildInner() {
    document.body.insertAdjacentHTML('beforeend', `<section id="sheet-inner" class="sheet" hidden aria-label="Inner thoughts"><div class="head"><b>Inner thoughts</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div><div id="inner-body"></div></section>`);
    $('#sheet-inner').addEventListener('click', (e) => { const c = e.target.closest('[data-inner-clear]'); if (c) { once('inner', c, async () => { try { await api('innerClear', c.dataset.innerClear === 'used'); await V().refresh(); renderInner(); badges(); } catch (err) { V().status('thoughts: ' + err.message); } }); return; } const d = e.target.closest('[data-inner-del]'); if (!d) return; once('inner', d, async () => { try { await api('innerRemove', d.closest('.dk-inner').dataset.id); await V().refresh(); renderInner(); badges(); } catch (err) { V().status('thought: ' + err.message); } }); });
}

// ---- 🕒 Story clock: which day the scene is on, and the day the next scene starts ----
async function renderClock() {
    const body = $('#clock-body'); let c; try { c = await api('clock'); } catch (e) { body.innerHTML = `<p class="quiet">${esc(e.message)}</p>`; return; }
    const when = V().S.hud?.when || '';
    body.innerHTML = `<p class="quiet">The writer is told the story clock before every reply. Correct it here when the HUD drifts.</p>
      <div class="dk-clock"><span>This scene is</span><div class="dk-step"><button type="button" data-clock="today" data-d="-1">−</button><b>Day ${c.today}</b><button type="button" data-clock="today" data-d="1">+</button></div></div>
      <div class="dk-clock"><span>The next scene starts</span><div class="dk-step"><button type="button" data-clock="next" data-d="-1">−</button><b>Day ${c.next}</b><button type="button" data-clock="next" data-d="1">+</button></div></div>
      ${c.pending ? '<p class="quiet dk-clock-meta hot">⏱ Time skip armed: the next reply opens on Day ' + c.next + '.</p>' : ''}
      ${when ? `<p class="quiet dk-clock-meta">📡 Writer's HUD says: <b>${esc(when)}</b></p>` : ''}${c.flashLast ? '<p class="quiet dk-clock-meta">🎞 The last reply is a flashback; it does not advance the clock.</p>' : ''}`;
}
function buildClock() {
    document.body.insertAdjacentHTML('beforeend', `<section id="sheet-clock" class="sheet" hidden aria-label="Story clock"><div class="head"><b>Story clock</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div><div id="clock-body"></div></section>`);
    // one step at a time: two quick taps both read the same day before either wrote. The new clock goes to the header (extras.mjs
    // dayBar) at once through vnp:clock, instead of after its 8 s cache.
    $('#sheet-clock').addEventListener('click', (e) => {
        const b = e.target.closest('[data-clock]'); if (!b) return; const d = Number(b.dataset.d);
        once('clock', b, async () => {
            try { const c = await api('clock'); const now = b.dataset.clock === 'today' ? await api('clockSetToday', Math.max(1, c.today + d)) : await api('clockSetNext', Math.max(1, c.next + d)); document.dispatchEvent(new CustomEvent('vnp:clock', { detail: now })); await V().refresh(); await renderClock(); } catch (err) { V().status('clock: ' + err.message); }
        });
    });
}

// ---- 🩹 Injuries: the current state, heal controls, a plain-words record ----
let parts = null;
const PART_WORDS = [['arm', /\b(?:arm|wrist|hand|elbow|shoulder|finger|knuckle)s?\b/i], ['ribs', /\b(?:rib|ribs|chest|side|torso|stomach|gut)\b/i], ['leg', /\b(?:leg|knee|ankle|foot|feet|thigh|shin|hip)s?\b/i], ['nose', /\bnose\b|nosebleed/i], ['mouth', /\b(?:lip|mouth|jaw|teeth|tooth)\b/i], ['face', /\b(?:eye|cheek|face|brow|forehead|temple|head)\b/i]];
const partOf = (t) => (PART_WORDS.find(([, re]) => re.test(t)) || ['dust'])[0];
const sideOf = (t) => /\bleft\b/i.test(t) ? 'left' : /\bright\b/i.test(t) ? 'right' : '';
async function renderInjuries() {
    const body = $('#inj-body'); try { parts = parts || await api('injuryParts'); } catch { /* the outfit changer works without the injury data */ }
    const id = lastReply(); let cur = {}; try { cur = await api('injuries', id) || {}; } catch { /* none */ }
    let cards = '', n = 0;
    for (const [key, byPart] of Object.entries(cur)) { let name = key; try { name = await api('injuryName', key); } catch { /* key */ }
        for (const [part, x] of Object.entries(byPart)) { n++; cards += `<div class="dk-card dk-inj" data-key="${esc(key)}" data-part="${esc(part)}" style="--dk-c:${dkColor(name)}"><div class="dk-head">${dkAva(name)}<b>${esc(name)}</b><i class="dk-tag${x.lvl >= 3 ? ' hot' : ''}">${esc([x.side, part].filter(Boolean).join(' '))} · ${['', 'light', 'real', 'serious'][x.lvl] || x.lvl}</i></div><p>${esc(parts.desc?.[part]?.[x.lvl] || '')}${x.note && !/^(?:set in the panel|heal)/i.test(x.note) ? ` — ${esc(x.note)}` : ''}</p><div class="ex-actions"><button type="button" data-heal="${Math.max(0, x.lvl - 1)}">🩹 Heal a bit</button><button type="button" data-heal="0" class="dk-danger">✔ Healed</button></div></div>`; } }
    D.injN = n; badges();
    body.innerHTML = `<p class="quiet">What everyone wears on stage. Auto follows the story; a pick holds from this reply until the story next dresses them; 🔒 keeps it until you unlock it.</p><div id="wardrobe">${wardrobeHtml()}</div>`;
    // Outfit writes go one at a time and hold the whole wardrobe while they run (audit #25): a 🔒 tapped while a pick was still in
    // flight read the card's old look and locked that, so pick and lock raced. Every write ends with the cards redrawn from the
    // story, success or not, so a failed pick never leaves a select showing a look that isn't on.
    const wear = (write, done) => once('wardrobe', null, async () => {
        const box = $('#wardrobe'); box.querySelectorAll('select, button').forEach((x) => { x.disabled = true; }); box.setAttribute('aria-busy', 'true');
        try { await write(); await V().refresh(); V().show(V().S.cur, V().S.page, { push: false }); V().status(done); setTimeout(() => V().status(''), 2000); }
        catch (err) { V().status('outfit: ' + err.message); }
        finally { const w = $('#wardrobe'); if (w) { w.innerHTML = wardrobeHtml(); w.removeAttribute('aria-busy'); } }
    });
    $('#wardrobe').onchange = (ev) => { const sel = ev.target.closest('select[data-outfit]'); if (!sel) return;
        const locked = sel.closest('.dk-wear')?.dataset.locked === '1';   // a new pick on a locked card stays locked
        wear(() => api('outfitPin', sel.dataset.outfit, sel.value, locked && sel.value !== 'auto' ? 'lock' : V().S.cur), sel.value === 'auto' ? 'outfit: back to the story' : 'outfit pinned'); };
    $('#wardrobe').onclick = (ev) => { const b = ev.target.closest('[data-lock]'); if (!b) return; const card = b.closest('.dk-wear');
        const sv = card.querySelector('select[data-outfit]')?.value; const look = sv && sv !== 'auto' ? sv : card.dataset.cur, locked = card.dataset.locked === '1';   // the look the card shows is the one that locks
        wear(() => api('outfitPin', b.dataset.lock, look, locked ? V().S.cur : 'lock'), locked ? 'outfit unlocked: the story can change it again' : 'outfit locked'); };
    if ($('#inj-sev')) $('#inj-sev').onclick = (ev) => { const b = ev.target.closest('[data-lvl]'); if (!b) return; $('#inj-sev').querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); };
    if ($('#injury-form')) $('#injury-form').onsubmit = (ev) => { ev.preventDefault(); const text = $('#inj-note').value.trim(); if (!text) { $('#inj-note').focus(); return; } const lvl = Number($('#inj-sev .on')?.dataset.lvl || 2);
        once('injury', $('#injury-form [type=submit]'), async () => { try { const key = await api('injuryKey', $('#inj-who').value); if (!key) throw new Error('unknown character'); await api('injuryRecord', [{ key, part: partOf(text), lvl, side: sideOf(text), note: text }], id); await V().refresh(); await renderInjuries(); } catch (err) { note($('#inj-note-out'), 'Failed: ' + err.message); } }); };
}
// ---- Wardrobe: the looks each character has sheets for (VN-FX pixel/big index: key@look), Auto or a pin ----
const LOOK_LABEL = { wave: 'Hero outfit (wave coat)', hero: 'Hero gear', kayama: 'Hero gear (redesign)', ember: 'Partner costume (black)', classic: 'Original hero costume (red)', casual: 'Casual', vigilante: 'Vigilante', shirtless: 'Shirtless', sleep: 'Sleepwear', gown: 'Hospital gown', gaunt: 'Gaunt (true form)' };
const looksOf = (key) => { const big = V().S.assets?.big || {}; if (!big[key]) return []; const looks = ['hero']; for (const k of Object.keys(big)) { const [c, l] = k.split('@'); if (c === key && l && !/^(?:(?:classic|hero2|kayama|ember|wave)_)?(?:act|dmg\d)$/.test(l)) looks.push(l); } return looks; };
function wardrobeHtml() {
    const S = V().S; let o = { state: {}, why: {} }; try { o = outfitState({ chat: S.messages, upto: S.cur, place: S.scene?.label || '', settings: S.vnfx }) || o; } catch { /* none */ }
    const auto = (() => { try { return outfitState({ chat: S.messages, upto: S.cur, place: S.scene?.label || '', settings: { ...(S.vnfx || {}), outfitPins: {}, userOutfit: 'auto', momoOutfit: 'auto' } })?.state || {}; } catch { return {}; } })();
    const keys = Object.keys(o.state || {}).filter((k) => looksOf(k).length > 1);
    if (!keys.length) return '<p class="quiet dk-empty">No outfit sets on this stage.</p>';
    return keys.map((k) => { const name = V().canon(k); const cur = o.state[k]; const pinned = /^pinned/.test(o.why?.[k] || ''); const locked = o.why?.[k] === 'pinned'; /* a plain-string pin = a lock */ const r4 = /_r4$/.test(S.assets?.big?.[k]?.dir || '');   // Run 4's own sets (2026-11-26): every look listed, 'hero' is the Run 4 hero costume
        const looks = looksOf(k).filter((l) => r4 || !(k === 'momo' && l === 'hero' && S.vnfx?.momoHeroLook !== 'partner'));
        const label = (l) => r4 && (l === 'hero' || !looks.includes(l)) ? (k === 'sean' || k === 'mika' ? 'Everyday look' : 'Hero costume') : k === 'sean' && l === 'hero' ? 'First hero costume (gold)' : k === 'momo' && l === 'hero' ? 'Partner gear' : k === 'momo' && l === 'vigilante' ? 'Partner gear (black & purple)' : LOOK_LABEL[l] || l;
        return `<div class="dk-card dk-wear" data-cur="${esc(cur)}" data-locked="${locked ? 1 : 0}" style="--dk-c:${dkColor(name)}"><div class="dk-head">${dkAva(name)}<b>${esc(name)}</b><i class="dk-tag${pinned ? ' hot' : ''}">${locked ? 'locked' : pinned ? 'pinned' : 'auto'}</i></div>
          <p class="quiet">${locked ? `Locked as ${esc(label(cur))}: the story won't change it until you unlock it.` : pinned ? `Held as ${esc(label(cur))} until the story dresses ${esc(name)} again.` : `The story says ${esc(label(cur))}${o.why?.[k] && o.why[k] !== 'default' ? ` (${esc(o.why[k])})` : ''}.`}</p>
          <select data-outfit="${k}" aria-label="${esc(name)}'s outfit"><option value="auto"${pinned ? '' : ' selected'}>Auto · ${esc(label(auto[k] || cur))}</option>${looks.map((l) => `<option value="${l}"${pinned && cur === l ? ' selected' : ''}>${esc(label(l))}</option>`).join('')}</select><div class="dk-tools"><button type="button" data-lock="${k}" aria-pressed="${locked}">${locked ? '🔒 Locked · tap to unlock' : '🔓 Lock this outfit'}</button></div></div>`; }).join('');
}
function buildInjuries() {
    document.body.insertAdjacentHTML('beforeend', `<section id="sheet-injuries" class="sheet" hidden aria-label="Outfits"><div class="head"><b>Outfits</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div><div id="inj-body"></div></section>`);
    $('#sheet-injuries').addEventListener('click', (e) => {
        const all = e.target.closest('[data-heal-all]'); if (all) { once('injury', all, async () => { try { const cur = await api('injuries', lastReply()) || {}; const entries = []; for (const [key, byPart] of Object.entries(cur)) for (const part of Object.keys(byPart)) entries.push({ key, part, lvl: 0, note: 'healed (player)' }); if (entries.length) await api('injuryRecord', entries, lastReply()); await V().refresh(); await renderInjuries(); } catch (err) { V().status('injury: ' + err.message); } }); return; }
        const b = e.target.closest('[data-heal]'); if (!b) return; const card = b.closest('.dk-inj'); once('injury', b, async () => { try { await api('injuryRecord', [{ key: card.dataset.key, part: card.dataset.part, lvl: Number(b.dataset.heal), note: Number(b.dataset.heal) ? 'healing (player)' : 'healed (player)' }], lastReply()); await V().refresh(); await renderInjuries(); } catch (err) { V().status('injury: ' + err.message); } }); });
}

// ---- boot ----
// ---- 🎴 Cast: base cards (never change) + development notes (what the story changed; drafted, then approved here) ----
const CS = { data: null, q: '', open: null, busy: new Set(), dir: {} };   // dir: the direction typed per character, kept across re-renders until a draft uses it
async function loadCast(fresh = false) {
    try { CS.data = await (await fetch('/api/cast' + (fresh ? '?fresh=1' : ''))).json(); } catch (e) { CS.data = { roster: [], error: e.message }; }
    D.castPending = (CS.data.roster || []).filter((c) => c.dev?.proposed).length; badges(); return CS.data;
}
const csMatch = (c, q) => !q || [c.name, ...(c.aliases || [])].some((n) => String(n).toLowerCase().includes(q));
function csStatus(c) { const d = c.dev || {}; if (d.proposed) return '<i class="dk-tag hot">proposal</i>'; if (d.live) return `<i class="dk-tag ok">note · #${d.liveMsg}</i>`; return '<i class="dk-tag">base only</i>'; }
function renderCastList() {
    const list = $('#cs-list'); const d = CS.data; if (!d) { list.innerHTML = '<p class="quiet">Reading the chat…</p>'; return; }
    const q = CS.q.trim().toLowerCase(); const rows = (d.roster || []).filter((c) => csMatch(c, q)); const st = d.settings || {};
    $('#cs-tools').innerHTML = `<button type="button" data-cs-inject aria-pressed="${!!st.inject}">${st.inject ? '✓' : '✕'} Notes reach the writer</button><button type="button" data-cs-auto aria-pressed="${!!st.auto}">${st.auto ? '✓' : '✕'} Draft at chapter breaks (every ${st.interval || 50})</button><button type="button" class="dk-danger" data-cs-reset>Reset all (new story)</button>`;
    list.innerHTML = rows.length ? rows.map((c) => `<button type="button" class="cs-item" data-who="${esc(c.name)}" style="--dk-c:${dkColor(c.name)}">${dkAva(c.name)}<span class="cs-name"><b>${esc(c.name)}</b><small>${c.lines} line${c.lines === 1 ? '' : 's'}${c.last >= 0 ? ' · last #' + c.last : ''}${c.member ? ' · card' : ''}${(d.drafting || []).includes(c.name) ? ' · drafting…' : ''}</small></span>${csStatus(c)}</button>`).join('') : `<p class="dk-empty">${d.error ? esc(d.error) : 'Nobody matches.'}</p>`;
    // someone the sheet doesn't list yet (fewer lines than the cut-off): add them by name and write their note by hand
    const typed = CS.q.trim(); if (typed && !d.error && !rows.some((c) => [c.name, ...(c.aliases || [])].some((n) => String(n).toLowerCase() === q))) list.insertAdjacentHTML('beforeend', `<button type="button" class="cs-item" data-cs-new="${esc(typed)}"><span class="cs-name"><b>＋ ${esc(typed)}</b><small>Add to the cast sheet and write their note yourself</small></span></button>`);
}
function renderCastDetail(name) {
    const c = (CS.data?.roster || []).find((x) => x.name === name); const box = $('#cs-detail'); if (!c) { box.hidden = true; $('#cs-list').hidden = false; return; }
    const d = c.dev || { versions: [] }; const live = d.versions.find((v) => v.id === d.live); const prop = d.versions.find((v) => v.id === d.proposed);
    const hist = d.versions.filter((v) => v !== prop).slice().reverse(); const when = (v) => new Date(v.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const drafting = (CS.data.drafting || []).includes(name) || CS.busy.has(name);
    box.innerHTML = `<div class="dk-tools cs-nav"><button type="button" data-cs-back>‹ All cast</button></div>
      <div class="dk-card cs-who" style="--dk-c:${dkColor(name)}"><div class="dk-head">${dkAva(name)}<b>${esc(name)}</b><i class="dk-tag">${c.lines} lines</i>${c.member ? '<i class="dk-tag">group card</i>' : ''}</div>
        ${c.aliases?.length > 1 ? `<p class="quiet">Also: ${esc(c.aliases.filter((n) => n !== name).join(', '))}</p>` : ''}
        <details class="cs-base"><summary>Base card <small>· ${esc(c.base?.source || '')} · never changes</small></summary><pre>${esc(c.base?.text || '')}</pre></details></div>
      <h3>Development</h3>
      <p class="quiet">What the story has changed since the base card; where they differ, the note wins. The writer drafts it at chapter breaks or when you ask; nothing reaches the writer until you approve it here.</p>
      ${prop ? `<div class="dk-card cs-prop" style="--dk-c:#fbbf24"><div class="dk-head"><b>Proposed</b><i class="dk-tag hot">${prop.source?.startsWith('added') ? 'with your addition' : `from #${prop.from}–#${prop.to}`}</i><small>${when(prop)}</small></div><textarea id="cs-prop-text" rows="9" aria-label="Proposed note">${esc(prop.text)}</textarea><div class="dk-tools"><button type="button" data-cs-apply="${prop.id}">✓ Approve${live ? ' (replaces the live note)' : ''}</button><button type="button" class="dk-danger" data-cs-reject="${prop.id}">✕ Reject</button></div></div>` : ''}
      <div class="dk-card"><div class="dk-head"><b>Live note</b>${live ? `<i class="dk-tag ok">as of #${live.msg}</i><small>${when(live)}${live.source === 'edit' ? ' · edited' : live.source?.startsWith('added') ? ' · your addition' : ''}</small>` : '<i class="dk-tag">none</i>'}</div>${live ? `<p class="cs-note">${esc(live.text)}</p><div class="dk-tools"><button type="button" data-cs-revert="">Hide from the writer</button></div>` : '<p class="quiet">The writer sees the base card only.</p>'}</div>
      <label class="cs-dir"><span>Add something yourself <small>· a fact, a change, a direction</small></span><textarea id="cs-dir" rows="3" placeholder="e.g. She calls him “kid” now when they’re alone">${esc(CS.dir[name] || '')}</textarea></label>
      <div class="dk-tools"><button type="button" data-cs-add ${drafting ? 'disabled' : ''}>${drafting ? '✎ Writing… (the writer’s model is at work)' : '✎ Fold it into the note'}</button><button type="button" data-cs-add-raw ${drafting ? 'disabled' : ''}>Add as written</button><button type="button" data-cs-draft ${drafting ? 'disabled' : ''}>↻ Redraft from the story</button></div>
      <p class="quiet">Fold it in: your words go under the note’s headings and nothing else changes. Redraft: the writer re-reads the recent story too, with your words (if any) as its direction; about a minute. Either way the result waits above for your approval.</p>
      ${hist.length ? '<h3>History</h3>' + hist.map((v) => `<div class="dk-card cs-ver"><div class="dk-head"><b>#${v.msg}</b><i class="dk-tag${v.status === 'live' ? ' ok' : ''}">${esc(v.status)}</i><small>${when(v)}</small>${v.status !== 'live' ? `<button type="button" class="cs-use" data-cs-revert="${v.id}" aria-label="Use this version" title="Use this version">↶</button>` : ''}</div><p class="cs-note">${esc(v.text)}</p></div>`).join('') : ''}`;
    $('#cs-list').hidden = true; $('#cs-tools').hidden = true; $('#cs-search').hidden = true; box.hidden = false;
}
async function renderCast() {
    CS.open = null; $('#cs-detail').hidden = true; $('#cs-list').hidden = false; $('#cs-tools').hidden = false; $('#cs-search').hidden = false;
    renderCastList(); await loadCast(); if ($('#sheet-cast').hidden) return; if (CS.open) renderCastDetail(CS.open); else renderCastList();
}
function buildCast() {
    document.body.insertAdjacentHTML('beforeend', `<section id="sheet-cast" class="sheet" hidden aria-label="Cast"><div class="head"><b>Cast</b><button data-close aria-label="Close"><svg><use href="#i-close"/></svg></button></div>
      <input id="cs-search" type="search" placeholder="Find someone…" aria-label="Find a character" autocomplete="off">
      <div id="cs-tools" class="dk-tools"></div><div id="cs-list"></div><div id="cs-detail" hidden></div></section>`);
    $('#cs-search').addEventListener('input', (e) => { CS.q = e.target.value; renderCastList(); });
    $('#sheet-cast').addEventListener('input', (e) => { if (e.target.id === 'cs-dir' && CS.open) CS.dir[CS.open] = e.target.value; });
    const post = async (op, b) => { const r = await (await fetch('/api/cast/' + op, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })).json(); if (r.error) throw new Error(r.error); return r; };
    $('#sheet-cast').addEventListener('click', async (e) => {
        const nw = e.target.closest('[data-cs-new]');
        if (nw) { await once('cast:new', nw, async () => { try { const r = await post('person', { who: nw.dataset.csNew }); CS.q = ''; $('#cs-search').value = ''; await loadCast(true); CS.open = r.who; renderCastDetail(r.who); } catch (err) { V().status('cast: ' + err.message); setTimeout(() => V().status(''), 4000); } }); return; }
        const item = e.target.closest('.cs-item'); if (item) { CS.open = item.dataset.who; renderCastDetail(CS.open); return; }
        if (e.target.closest('[data-cs-back]')) { renderCast(); return; }
        const who = CS.open; const btn = e.target.closest('button'); if (!btn || ![...btn.attributes].some((a) => a.name.startsWith('data-cs-'))) return;
        // one cast write per character at a time (a double tap on Approve or a toggle sent it twice); drafts keep their own CS.busy
        await once(`cast:${who || ''}`, btn, async () => { try {
            if (btn.hasAttribute('data-cs-inject')) { await post('settings', { inject: btn.getAttribute('aria-pressed') !== 'true' }); await loadCast(true); renderCastList(); return; }
            if (btn.hasAttribute('data-cs-auto')) { await post('settings', { auto: btn.getAttribute('aria-pressed') !== 'true' }); await loadCast(true); renderCastList(); return; }
            if (btn.hasAttribute('data-cs-reset')) { if (!confirm('Switch every development note off and start the chapter clock over? The history and the base cards stay.')) return; await post('reset'); await loadCast(true); renderCastList(); return; }
            if ((btn.hasAttribute('data-cs-add') || btn.hasAttribute('data-cs-add-raw')) && who) {
                const text = (CS.dir[who] || '').trim(); if (!text) { $('#cs-dir')?.focus(); return; } const raw = btn.hasAttribute('data-cs-add-raw');
                CS.busy.add(who); renderCastDetail(who); V().status(raw ? 'adding…' : `folding it into ${who}’s note…`);
                try { await post('add', { who, text, raw }); delete CS.dir[who]; } finally { CS.busy.delete(who); }
                V().status(''); await loadCast(true); renderCastDetail(who); return;
            }
            if (btn.hasAttribute('data-cs-draft') && who) { const direction = (CS.dir[who] || '').trim(); CS.busy.add(who); renderCastDetail(who); V().status(`drafting ${who}…`); try { await post('draft', { who, direction }); delete CS.dir[who]; } finally { CS.busy.delete(who); } V().status(''); await loadCast(true); renderCastDetail(who); return; }
            if (btn.hasAttribute('data-cs-apply') && who) { await post('apply', { who, id: Number(btn.dataset.csApply), text: $('#cs-prop-text')?.value }); await loadCast(true); renderCastDetail(who); V().status('note approved'); setTimeout(() => V().status(''), 1800); return; }
            if (btn.hasAttribute('data-cs-reject') && who) { await post('reject', { who, id: Number(btn.dataset.csReject) }); await loadCast(true); renderCastDetail(who); return; }
            if (btn.hasAttribute('data-cs-revert') && who) { const id = btn.dataset.csRevert; await post('revert', { who, id: id === '' ? null : Number(id) }); await loadCast(true); renderCastDetail(who); return; }
        } catch (err) { V().status('cast: ' + err.message); setTimeout(() => V().status(''), 4000); if (who) { CS.busy.delete(who); renderCastDetail(who); } } });
    });
    document.addEventListener('vnp:cast', async () => { await loadCast(true); if ($('#sheet-cast').hidden) return; if (CS.open) renderCastDetail(CS.open); else renderCastList(); });
    loadCast().catch(() => {});
}

function boot() {
    if (!window.vnp || !$('#frame')) { setTimeout(boot, 200); return; }
    buildOffscreen(); buildChronicle(); buildInner(); buildClock(); buildInjuries(); buildCast(); buildDock();
    document.querySelectorAll('#sheet-offscreen [data-close], #sheet-chronicle [data-close], #sheet-inner [data-close], #sheet-clock [data-close], #sheet-injuries [data-close], #sheet-cast [data-close]').forEach((b) => { b.onclick = () => { V().closeSheets(); syncActiveDock(''); }; });
    // (2026-11-08) no longer woken by a tap on the stage: the rail is a toggle on the wrench only (a stage tap opened it under the thought strip)
    document.addEventListener('vnp:bar', () => { badges(); });
    pollOff(); setInterval(pollOff, 45000);
    api('injuries', lastReply()).then((cur) => { D.injN = Object.values(cur || {}).reduce((s, v) => s + Object.keys(v).length, 0); badges(); }).catch(() => {});
}
boot();
