"""2026-10-26 (user feedback): milestones shown as who / text / story day (the HUD had been listing the journal's internal
keys); injuries show the CURRENT state with Heal a bit / Healed, and the add form is who + what happened + severity (part
and side read from the words); the story day on the top bar is editable (VN-FX clock: setToday) and corrected from the
clock when the writer's HUD disagrees.   python tools/patch-hud-fixes.py"""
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

# ---- the bridge: clock + milestones ----
patch(os.path.join(VNFX, 'engine-api.js'), [
    ("import { checkPhone } from './phone.js';\n", "import { checkPhone } from './phone.js';\nimport { clock, setToday, setNextDay } from './clock.js';\nimport { milestones } from './chronicle.js';\n"),
    ("        phoneCheck: async (mesId) =>", "        clock: () => clock(), clockSetToday: (d) => { setToday(Number(d)); return clock(); }, clockSetNext: (d) => { setNextDay(Number(d)); return clock(); },\n        milestones: () => milestones(),\n        phoneCheck: async (mesId) =>"),
])

# ---- app.js: milestones from the journal list; injuries left to extras; the bar announces itself ----
patch(os.path.join(ROOT, 'public', 'app.js'), [
    ("    section('Injuries', st.injuries, (x) => `<b>${esc(x.who || x.key || '')}</b>${esc([x.part, x.side, x.lvl != null ? 'level ' + x.lvl : '', x.note].filter(Boolean).join(' · '))}${x.day ? ` <i>day ${esc(x.day)}</i>` : ''}`);\n",
     "    // injuries: the current state is drawn by extras.mjs (with heal controls), not the sentry's history\n"),
    ("    section('Milestones', st.milestones, (x) => typeof x === 'string' ? esc(x) : `<b>${esc(x.who || x.pair || '')}</b>${esc(x.text || x.title || x.note || JSON.stringify(x))}`);",
     "    section('Milestones', (st.milestones?.list || []).filter((x) => x && typeof x === 'object'), (x) => `<b>${esc(x.who || '—')}</b>${esc(x.text || '')}${x.day ? ` <i>day ${esc(x.day)}${x.flashback ? ' · flashback' : ''}</i>` : ''}`);"),
    ("    const n = recallItems().length; const chip = $('#btn-recall');", "    document.dispatchEvent(new CustomEvent('vnp:bar'));   // extras.mjs corrects the day from the story clock\n    const n = recallItems().length; const chip = $('#btn-recall');"),
])

# ---- extras.mjs: the injuries panel and the editable clock ----
NEW = r"""let parts = null;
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
"""
patch(os.path.join(ROOT, 'public', 'extras.mjs'), [
    ("    if (e.detail === '#sheet-hud') await injuryForm();", "    if (e.detail === '#sheet-hud') await injuriesPanel();"),
])
s = open(os.path.join(ROOT, 'public', 'extras.mjs'), encoding='utf-8').read(); crlf = '\r\n' in s
a = s.index('let parts = null;'); b = s.index('function augmentPhone() {')
block = NEW.replace('\n', '\r\n') if crlf else NEW
s = s[:a] + block + s[b:]
open(os.path.join(ROOT, 'public', 'extras.mjs'), 'w', encoding='utf-8', newline='').write(s)

css = ("\n/* injuries: the current state as cards with heal controls */\n"
       ".ex-inj { padding: 10px 14px; margin: 6px 0; border-radius: 14px; background: rgba(14, 19, 30, .65); border: 1px solid var(--seam); }\n"
       ".ex-inj b { font-family: var(--caps); font-size: 14px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--fg); margin-right: 8px; }\n"
       ".ex-inj span { color: var(--accent); font-size: 13px; }\n"
       ".ex-inj em { display: block; font-style: normal; color: var(--fg2); font-size: 13.5px; margin-top: 3px; }\n"
       "#inj-sev { height: 40px; } #inj-sev button { flex: 1; }\n"
       "#day[role=\"button\"] { cursor: pointer; }\n")
with open(os.path.join(ROOT, 'public', 'extras.css'), 'a', encoding='utf-8', newline='') as f: f.write(css)
print('patched engine-api.js, app.js, extras.mjs, extras.css')
