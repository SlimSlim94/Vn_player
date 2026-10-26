"""2026-10-26: Momo stood in casual while the prose had her "in red, her utility belt already heavy": the outfit detector
(VN-FX outfits.js, copied verbatim into the player) had no cue for a utility belt / a red hero costume. Also a WARDROBE block
on the Injuries sheet: Auto (what the story says) or a pick per character; a pick made in the player holds from this reply
until the story next dresses that character ({ look, at } pins), VN-FX's own drawer pins stay sticky strings.
   python tools/patch-wardrobe.py && node tools/extract-cast.mjs   (then restart the player: engine-api.js changed)"""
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

# ---- the detector (source of truth; the player copies it) ----
patch(os.path.join(VNFX, 'outfits.js'), [
    ("    ['hero', /\\b(?:hero (?:costume|gear|suit|outfit)|(?:his|her) costume|",
     "    ['hero', /\\b(?:hero (?:costume|gear|suit|outfit)|utility belt|support (?:belt|pouches)|in (?:his|her) (?:red|hero) (?:costume|suit|gear)|(?:his|her) (?:red|hero) costume|(?:his|her) costume|"),
    ("""export function pinOf(key, settings) {
    const s = settings || {};
    const pins = s.outfitPins || {};
    let v = pins[key] || 'auto';
    if (key === 'sean' && (!pins.sean || pins.sean === 'auto')) v = s.userOutfit || 'auto';
    if (key === 'momo' && (!pins.momo || pins.momo === 'auto')) v = s.momoOutfit === 'normal' ? 'hero' : (s.momoOutfit === 'vigilante' ? 'vigilante' : 'auto');
    return OUTFITS.includes(v) ? v : 'auto';
}""",
     """// a pin is a string (sticky: VN-FX's drawer / 👥 panel) or { look, at } from the player: it holds from reply `at` until the
// story next dresses that character (a cue on a later reply), then the detector takes over again
export function pinOf(key, settings) {
    const s = settings || {};
    const pins = s.outfitPins || {};
    const raw = pins[key]; const look = raw && typeof raw === 'object' ? raw.look : raw; const at = raw && typeof raw === 'object' ? Number(raw.at) : null;
    let v = look || 'auto';
    if (key === 'sean' && (!look || look === 'auto')) v = s.userOutfit || 'auto';
    if (key === 'momo' && (!look || look === 'auto')) v = s.momoOutfit === 'normal' ? 'hero' : (s.momoOutfit === 'vigilante' ? 'vigilante' : 'auto');
    return OUTFITS.includes(v) ? v : 'auto';
}
export const pinAt = (key, settings) => { const raw = settings?.outfitPins?.[key]; return raw && typeof raw === 'object' && Number.isFinite(Number(raw.at)) ? Number(raw.at) : null; };"""),
    ("""        const pin = pinOf(k, settings);
        if (pin !== 'auto') { state[k] = pin; why[k] = 'pinned'; continue; }
        const c = cues[k];""",
     """        const pin = pinOf(k, settings); const at = pinAt(k, settings);
        const c = cues[k];
        if (pin !== 'auto' && !(at != null && c && c.at > at)) { state[k] = pin; why[k] = at != null ? `pinned (#${at})` : 'pinned'; continue; }"""),
])

# VN-FX's settings drawer shows a player pin as its look
patch(os.path.join(VNFX, 'index.js'), [
    ("        sel.val(s.outfitPins?.[k] || 'auto').on('change', function () { castPin(k, this.value); });",
     "        sel.val((s.outfitPins?.[k]?.look ?? s.outfitPins?.[k]) || 'auto').on('change', function () { castPin(k, this.value); });   // a player pin is { look, at }"),
])

# ---- the bridge ----
patch(os.path.join(VNFX, 'engine-api.js'), [
    ("        clock: () => clock(),",
     "        // outfit pins (outfits.js): 'auto', or { look, at } = hold this look from reply `at` until the story dresses them again\n"
     "        outfitPins: () => (ctx().extensionSettings?.vn_reaction_fx?.outfitPins || {}),\n"
     "        outfitPin: (key, look, at) => { const s = ctx().extensionSettings.vn_reaction_fx ||= {}; const k = String(key); const v = !look || look === 'auto' ? 'auto' : { look: String(look), at: Number(at) || 0 }; s.outfitPins = { ...(s.outfitPins || {}), [k]: v };\n"
     "            if (k === 'sean') s.userOutfit = v === 'auto' || v.look === 'shirtless' ? 'auto' : v.look;   // the drawer's older fields follow, as castPin does\n"
     "            if (k === 'momo') s.momoOutfit = v === 'auto' ? 'auto' : v.look === 'hero' || v.look === 'classic' ? 'normal' : v.look === 'vigilante' ? 'vigilante' : 'auto';\n"
     "            ctx().saveSettingsDebounced(); return s.outfitPins; },\n"
     "        clock: () => clock(),"),
])

# ---- the player: a WARDROBE block on the Injuries sheet ----
D = os.path.join(ROOT, 'public', 'dock.mjs')
patch(D, [
    ("const $ = (s) => document.querySelector(s);",
     "import { outfitState } from './outfits.mjs';\nconst $ = (s) => document.querySelector(s);"),
    ('<section id="sheet-injuries" class="sheet" hidden aria-label="Injuries"><div class="head"><b>Injuries</b>',
     '<section id="sheet-injuries" class="sheet" hidden aria-label="Injuries and outfits"><div class="head"><b>Injuries &amp; outfits</b>'),
    ("""      <input id="inj-note" placeholder="What happened (e.g. twisted his left ankle on the drop)" aria-label="What happened"><div class="row"><button type="submit" class="wide ex-cta">🩹 Record Injury</button></div><p class="quiet ex-note" id="inj-note-out" hidden></p></form>`;""",
     """      <input id="inj-note" placeholder="What happened (e.g. twisted his left ankle on the drop)" aria-label="What happened"><div class="row"><button type="submit" class="wide ex-cta">🩹 Record Injury</button></div><p class="quiet ex-note" id="inj-note-out" hidden></p></form>
      <h3>Wardrobe</h3><p class="quiet">What everyone wears on stage. Auto follows the story; a pick holds from this reply until the story next dresses them.</p><div id="wardrobe">${wardrobeHtml()}</div>`;
    $('#wardrobe').onchange = async (ev) => { const sel = ev.target.closest('select[data-outfit]'); if (!sel) return; sel.disabled = true;
        try { await api('outfitPin', sel.dataset.outfit, sel.value, V().S.cur); await V().refresh(); V().show(V().S.cur, V().S.page, { push: false }); $('#wardrobe').innerHTML = wardrobeHtml(); V().status(sel.value === 'auto' ? 'outfit: back to the story' : 'outfit pinned'); setTimeout(() => V().status(''), 2000); }
        catch (err) { sel.disabled = false; V().status('outfit: ' + err.message); } };"""),
    ("function buildInjuries() {",
     """// ---- Wardrobe: the looks each character has sheets for (VN-FX pixel/big index: key@look), Auto or a pin ----
const LOOK_LABEL = { hero: 'Hero gear', classic: 'Original hero costume (red)', casual: 'Casual', vigilante: 'Vigilante', shirtless: 'Shirtless', sleep: 'Sleepwear', gown: 'Hospital gown' };
const looksOf = (key) => { const big = V().S.assets?.big || {}; if (!big[key]) return []; const looks = ['hero']; for (const k of Object.keys(big)) { const [c, l] = k.split('@'); if (c === key && l && !/^(?:classic_)?(?:act|dmg\\d)$/.test(l)) looks.push(l); } return looks; };
function wardrobeHtml() {
    const S = V().S; let o = { state: {}, why: {} }; try { o = outfitState({ chat: S.messages, upto: S.cur, place: S.scene?.label || '', settings: S.vnfx }) || o; } catch { /* none */ }
    const auto = (() => { try { return outfitState({ chat: S.messages, upto: S.cur, place: S.scene?.label || '', settings: { ...(S.vnfx || {}), outfitPins: {}, userOutfit: 'auto', momoOutfit: 'auto' } })?.state || {}; } catch { return {}; } })();
    const keys = Object.keys(o.state || {}).filter((k) => looksOf(k).length > 1);
    if (!keys.length) return '<p class="quiet dk-empty">No outfit sets on this stage.</p>';
    return keys.map((k) => { const name = V().canon(k); const cur = o.state[k]; const pinned = /^pinned/.test(o.why?.[k] || ''); const looks = looksOf(k).filter((l) => !(k === 'momo' && l === 'hero' && S.vnfx?.momoHeroLook !== 'partner'));
        const label = (l) => k === 'momo' && l === 'hero' ? 'Partner gear' : k === 'momo' && l === 'vigilante' ? 'Partner gear (black & purple)' : LOOK_LABEL[l] || l;
        return `<div class="dk-card dk-wear" style="--dk-c:${dkColor(name)}"><div class="dk-head">${dkAva(name)}<b>${esc(name)}</b><i class="dk-tag${pinned ? ' hot' : ''}">${pinned ? 'pinned' : 'auto'}</i></div>
          <p class="quiet">${pinned ? `Held as ${esc(label(cur))} until the story dresses ${esc(name)} again.` : `The story says ${esc(label(cur))}${o.why?.[k] && o.why[k] !== 'default' ? ` (${esc(o.why[k])})` : ''}.`}</p>
          <select data-outfit="${k}" aria-label="${esc(name)}'s outfit"><option value="auto"${pinned ? '' : ' selected'}>Auto · ${esc(label(auto[k] || cur))}</option>${looks.map((l) => `<option value="${l}"${pinned && cur === l ? ' selected' : ''}>${esc(label(l))}</option>`).join('')}</select></div>`; }).join('');
}
function buildInjuries() {"""),
])

patch(os.path.join(ROOT, 'DESIGN.md'), [
    ("### The dock (`#dock`)",
     """### Wardrobe (on `#sheet-injuries`, 2026-10-26)
- Below the injury form: `#wardrobe` with one `.dk-card.dk-wear` per tracked character that has more than one sheet set (from the big index `key@look`, act/dmg variants excluded): face avatar, name, an `auto` / `pinned` tag, a sentence saying what the story says (the detector's cue) and a `select[data-outfit="<key>"]` whose first option is `auto` ("Auto · what the story says") followed by the looks with art. Changing it calls the bridge `outfitPin(key, look, replyIndex)`; the stage re-renders at once. A pin holds from that reply until the story next dresses the character (VN-FX `outfits.js` `{ look, at }` pins), so Auto resumes by itself; `auto` clears it. Keep `#wardrobe`, `.dk-wear`, `select[data-outfit]`.

### The dock (`#dock`)"""),
])
print('patched VN-FX outfits.js / index.js / engine-api.js, dock.mjs, DESIGN.md')
