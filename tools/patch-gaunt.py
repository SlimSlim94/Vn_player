"""2026-11-02: All Might's gaunt true form as a switchable outfit, and outfit locks. User: "Generate the basic sprites with it and have
it as an outfit we can switch to as he will be in that form now. Please add his name to the toggle outfit list on the menu in the
injury tab. Also make it so when I switch an outfit it keeps it until the next reference they changes the outfit or I can choose to
lock it as the chosen one."
- outfits.js (VN-FX) + outfits.mjs (player, the same file): look 'gaunt'; All Might tracked (hero / gaunt); story cues both ways
  ("true form", "deflates", "muscle form gives out" -> gaunt; "muscle form", "bulks up" -> hero).
- A pick already held "until the story next dresses them" ({ look, at }); a LOCK is the plain-string pin the VN-FX drawer always used,
  which no cue overrides. engine-api outfitPin(key, look, 'lock') stores one; the Wardrobe (injuries sheet) gets a lock button.
- Gaunt All Might never swaps into his muscle-form action poses (no gaunt act set).
Applied by hand after this script (same day): outfits OFF_WORD test strips "All Might" first (its "Might" read as a hypothetical
"might", so no cue about him ever registered), and dock.mjs's `locked` line keeps `const looks` outside its comment.
   python tools/patch-gaunt.py"""
import os
ST = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging"
FX = os.path.join(ST, r"public\scripts\extensions\third-party\VN-Reaction-FX")
PL = r"C:\Users\seanr\Documents\vn-player"

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)
    print('patched', path)

GONE = r"(?:gives? out|gave out|fades?|faded|collapses?|collapsed|ends?|ended|runs? out|ran out|fails?|failed|is gone|vanishes|vanished)"
GAUNT_CUE = (r"/\b(?:true form|skinny form|gaunt form|(?:his|the) (?:skeletal|emaciated|gaunt|withered) (?:form|frame|body)|deflat(?:es|ed|ing)|"
             r"(?:shrinks?|shrank|shrinking|collapses?|collapsed) (?:back )?(?:down )?(?:in)?to (?:his )?(?:true|skinny|real|gaunt|weakened) (?:form|self|state)|"
             r"muscle form " + GONE + r"|steam (?:pours?|poured|billows?|billowed|hiss(?:es)?|hissed) off (?:him|his body))\b/i")
MUSCLE_CUE = (r"/\b(?:(?:his |the )?muscle form(?! " + GONE + r")|bulks? up|bulked up|buffs? up|buffed up|swells? (?:back )?(?:in)?to (?:his )?(?:muscle|hero|full|mighty) form)\b/i")
OUTFIT_PAIRS = [
    ("export const OUTFITS = ['hero', 'casual', 'vigilante', 'gown', 'sleep', 'shirtless', 'classic', 'hero2', 'kayama', 'ember'];",
     "export const OUTFITS = ['hero', 'casual', 'vigilante', 'gown', 'sleep', 'shirtless', 'classic', 'hero2', 'kayama', 'ember', 'gaunt'];   // gaunt: All Might's true form (2026-11-02)\n//"),
    ("const GENDER = { sean: 'm', juri: 'm', momo: 'f', mirko: 'f', midnight: 'f' };", "const GENDER = { sean: 'm', juri: 'm', momo: 'f', mirko: 'f', midnight: 'f', allmight: 'm' };"),
    ("    juri: { who: /\\b(?:Juri|Violet-Two|Violet Two)\\b/i, has: ['hero', 'casual', 'gown', 'sleep'] },\n",
     "    juri: { who: /\\b(?:Juri|Violet-Two|Violet Two)\\b/i, has: ['hero', 'casual', 'gown', 'sleep'] },\n"
     "    allmight: { who: /\\b(?:All Might|Toshinori|Yagi)\\b/i, has: ['hero', 'gaunt'] },   // 2026-11-02: his gaunt true form after Kamino (allmight@gaunt)\n"),
    ("const CUES = [\n",
     "const CUES = [\n"
     f"    ['gaunt', {GAUNT_CUE}],   // All Might's true form (only he owns 'gaunt')\n"
     f"    ['hero', {MUSCLE_CUE}],   // ...and back to the muscle form\n"),
    ("// a pin is a string (sticky: VN-FX's drawer / 👥 panel) or { look, at } from the player:",
     "// a pin is a string (a LOCK: VN-FX's drawer / 👥 panel, the player's 🔒) or { look, at } from the player:"),
]
patch(os.path.join(FX, 'outfits.js'), OUTFIT_PAIRS)
patch(os.path.join(PL, r'public\outfits.mjs'), OUTFIT_PAIRS)

patch(os.path.join(FX, 'engine-api.js'), [
    ("        outfitPin: (key, look, at) => { const s = ctx().extensionSettings.vn_reaction_fx ||= {}; const k = String(key); const v = !look || look === 'auto' ? 'auto' : { look: String(look), at: Number(at) || 0 }; s.outfitPins = { ...(s.outfitPins || {}), [k]: v };\n"
     "            if (k === 'sean') s.userOutfit = v === 'auto' || v.look === 'shirtless' ? 'auto' : v.look;   // the drawer's older fields follow, as castPin does\n"
     "            if (k === 'momo') s.momoOutfit = v === 'auto' ? 'auto' : v.look === 'hero' || v.look === 'classic' ? 'normal' : v.look === 'vigilante' ? 'vigilante' : 'auto';",
     "        // at = 'lock' stores a plain string: a lock no story cue overrides (2026-11-02, the Wardrobe's 🔒)\n"
     "        outfitPin: (key, look, at) => { const s = ctx().extensionSettings.vn_reaction_fx ||= {}; const k = String(key); const v = !look || look === 'auto' ? 'auto' : at === 'lock' ? String(look) : { look: String(look), at: Number(at) || 0 }; s.outfitPins = { ...(s.outfitPins || {}), [k]: v };\n"
     "            const lk = typeof v === 'string' ? v : v.look;\n"
     "            if (k === 'sean') s.userOutfit = v === 'auto' || lk === 'shirtless' ? 'auto' : at === 'lock' ? lk : 'auto';   // the drawer's older field is a lock: only a lock follows it\n"
     "            if (k === 'momo') s.momoOutfit = v === 'auto' || at !== 'lock' ? 'auto' : lk === 'hero' || lk === 'classic' ? 'normal' : lk === 'vigilante' ? 'vigilante' : 'auto';"),
])
patch(os.path.join(FX, 'index.js'), [
    ("const OUTFIT_LABEL = { auto: 'Auto (story)', hero: 'Hero gear',", "const OUTFIT_LABEL = { auto: 'Auto (story)', gaunt: 'Gaunt (true form)', hero: 'Hero gear',"),
    ("const VERSION = '1.139.9';", "const VERSION = '1.140.0';"),
])
patch(os.path.join(FX, 'manifest.json'), [('"version": "1.139.9"', '"version": "1.140.0"')])

patch(os.path.join(PL, r'public\dock.mjs'), [
    ("Auto follows the story; a pick holds from this reply until the story next dresses them.</p>",
     "Auto follows the story; a pick holds from this reply until the story next dresses them; 🔒 keeps it until you unlock it.</p>"),
    ("        try { await api('outfitPin', sel.dataset.outfit, sel.value, V().S.cur);",
     "        const locked = sel.closest('.dk-wear')?.dataset.locked === '1';   // a new pick on a locked card stays locked\n"
     "        try { await api('outfitPin', sel.dataset.outfit, sel.value, locked && sel.value !== 'auto' ? 'lock' : V().S.cur);"),
    ("    $('#inj-sev').onclick = (ev) =>",
     "    $('#wardrobe').onclick = async (ev) => { const b = ev.target.closest('[data-lock]'); if (!b) return; const card = b.closest('.dk-wear'); b.disabled = true;\n"
     "        const k = b.dataset.lock, look = card.dataset.cur, locked = card.dataset.locked === '1';\n"
     "        try { await api('outfitPin', k, look, locked ? V().S.cur : 'lock'); await V().refresh(); V().show(V().S.cur, V().S.page, { push: false }); $('#wardrobe').innerHTML = wardrobeHtml(); V().status(locked ? 'outfit unlocked: the story can change it again' : 'outfit locked'); setTimeout(() => V().status(''), 2000); }\n"
     "        catch (err) { b.disabled = false; V().status('outfit: ' + err.message); } };\n"
     "    $('#inj-sev').onclick = (ev) =>"),
    ("shirtless: 'Shirtless', sleep: 'Sleepwear', gown: 'Hospital gown' };", "shirtless: 'Shirtless', sleep: 'Sleepwear', gown: 'Hospital gown', gaunt: 'Gaunt (true form)' };"),
    ("const cur = o.state[k]; const pinned = /^pinned/.test(o.why?.[k] || '');",
     "const cur = o.state[k]; const pinned = /^pinned/.test(o.why?.[k] || ''); const locked = o.why?.[k] === 'pinned';   // a plain-string pin = a lock"),
    ("        return `<div class=\"dk-card dk-wear\" style=\"--dk-c:${dkColor(name)}\"><div class=\"dk-head\">${dkAva(name)}<b>${esc(name)}</b><i class=\"dk-tag${pinned ? ' hot' : ''}\">${pinned ? 'pinned' : 'auto'}</i></div>\n"
     "          <p class=\"quiet\">${pinned ? `Held as ${esc(label(cur))} until the story dresses ${esc(name)} again.`",
     "        return `<div class=\"dk-card dk-wear\" data-cur=\"${esc(cur)}\" data-locked=\"${locked ? 1 : 0}\" style=\"--dk-c:${dkColor(name)}\"><div class=\"dk-head\">${dkAva(name)}<b>${esc(name)}</b><i class=\"dk-tag${pinned ? ' hot' : ''}\">${locked ? 'locked' : pinned ? 'pinned' : 'auto'}</i></div>\n"
     "          <p class=\"quiet\">${locked ? `Locked as ${esc(label(cur))}: the story won't change it until you unlock it.` : pinned ? `Held as ${esc(label(cur))} until the story dresses ${esc(name)} again.`"),
    ("${esc(label(l))}</option>`).join('')}</select></div>`; }).join('');",
     "${esc(label(l))}</option>`).join('')}</select><div class=\"dk-tools\"><button type=\"button\" data-lock=\"${k}\" aria-pressed=\"${locked}\">${locked ? '🔒 Locked · tap to unlock' : '🔓 Lock this outfit'}</button></div></div>`; }).join('');"),
])
patch(os.path.join(PL, r'public\app.js'), [
    (": look === 'casual' && INDEX()[`${key}@casual_act`] ? 'casual_act' : 'act';",
     ": look === 'casual' && INDEX()[`${key}@casual_act`] ? 'casual_act' : look === 'gaunt' ? 'gaunt_act' : 'act';   // gaunt_act does not exist: gaunt All Might never swaps into his muscle-form poses"),
])
