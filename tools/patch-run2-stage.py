"""2026-10-26: the run-2 big-sprite stage (VN-FX pixel/big sets, outfits, battle wear, eye glow, act poses), markup-only
badges, mid-reply scene cuts, weather, fx-once gating, VN-FX settings passthrough. Idempotent-ish: asserts each anchor.
   python tools/patch-run2-stage.py <path-to-stage-block.js>"""
import os, sys, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLOCK = open(sys.argv[1], encoding='utf-8').read()

def patch(path, pairs, must=True):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s:
            if must: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
            continue
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

# ---------------- app.js ----------------
APP = os.path.join(ROOT, 'public', 'app.js')
s = open(APP, encoding='utf-8').read()
a, b = s.index('// ---------- scene & cast ----------'), s.index('function updateTimeGrade(hint) {')
s = s[:a] + BLOCK.replace('\r\n', '\n') + s[b:]
open(APP, 'w', encoding='utf-8', newline='').write(s)

patch(APP, [
    ("    mindWho: null, mindOpen: true, twEnd: 0,\n};",
     "    mindWho: null, mindOpen: true, twEnd: 0,\n    vnfx: null, lastStage: null, stageOrder: [], outfitChanges: [],   // VN-FX's settings (outfit pins); who was last on stage; outfits that changed this reply\n};"),
    ("|<(scene|mood|moment|fx|sfx|music|phone|emote|fight)\\b([^>]*)\\/?>(?:<\\/\\7>)?|",
     "|<(scene|mood|moment|fx|sfx|music|phone|emote|fight|weather)\\b([^>]*)\\/?>(?:<\\/\\7>)?|"),
    ("    const pages = [], meta = { hud: '', peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], choices: [], song: null };\n    let last = 0;",
     "    const pages = [], meta = { hud: '', peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], fights: [], weather: [], choices: [], song: null };\n    let last = 0;"),
    ("    const pages = [], meta = { hud: '', hudFields: {}, peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], choices: [], song: null };",
     "    const pages = [], meta = { hud: '', hudFields: {}, peek: '', scene: null, scenes: [], moods: [], moments: [], fx: [], fights: [], weather: [], choices: [], song: null };"),
    ("            if (tag === 'fx') { const type = attr(a, 'type').toLowerCase(); if (type) meta.fx.push({ at: Math.max(0, pages.length - 1), type, text: attr(a, 'text'), color: attr(a, 'color') }); }\n",
     "            if (tag === 'fx') { const type = attr(a, 'type').toLowerCase(); if (type) meta.fx.push({ at: Math.max(0, pages.length - 1), type, text: attr(a, 'text'), color: attr(a, 'color') }); }\n"
     "            if (tag === 'fight') { const who = attr(a, 'who'); if (who) meta.fights.push({ at: Math.max(0, pages.length - 1), who, vs: attr(a, 'vs'), name: attr(a, 'name'), outcome: attr(a, 'outcome').toLowerCase() }); }\n"
     "            if (tag === 'weather') { const type = attr(a, 'type').toLowerCase(); if (type) meta.weather.push({ at: pages.length, type }); }\n"),
    # the stage follows the page's scene (mid-reply cuts), and the top bar names the scene on screen until the last cut
    ("function renderScene() {\n    const sc = sceneFor(S.cur); const file = sc ? resolveBg(sc.slug) : null; const label = sc ? titleCase(sc.slug) + (sc.time ? ` · ${sc.time}` : '') : '';\n    if (file && file !== S.scene.file) {\n        const [a, b] = [$('#plate-a'), $('#plate-b')]; const on = a.classList.contains('on') ? b : a, off = on === a ? b : a;\n        on.style.backgroundImage = `url(\"/st/backgrounds/${encodeURIComponent(file)}\")`; on.classList.add('on'); off.classList.remove('on');\n        S.scene.file = file;\n    }\n    S.scene.label = label || S.scene.label;\n    updateTimeGrade((sc?.time || '') + ' ' + (S.hud?.when || ''));\n}",
     "function renderScene() {   // the plate for this page: the reply's <scene> cuts land where the writer put them\n    const sc = sceneAt(S.cur, S.page); const file = sc ? resolveBg(sc.slug) : null; const label = sc ? titleCase(sc.slug) + (sc.time ? ` · ${sc.time}` : '') : '';\n    if (file && file !== S.scene.file) {\n        const [a, b] = [$('#plate-a'), $('#plate-b')]; const on = a.classList.contains('on') ? b : a, off = on === a ? b : a;\n        on.style.backgroundImage = `url(\"/st/backgrounds/${encodeURIComponent(file)}\")`; on.classList.add('on'); off.classList.remove('on');\n        if (S.scene.file) S.lastStage = null;   // a cut empties the stage until the page names someone\n        S.scene.file = file;\n    }\n    S.scene.label = label || S.scene.label;\n    const cuts = (S.meta?.scenes || []).filter((x) => x.bg); const lastCut = cuts[cuts.length - 1];\n    $('#where').textContent = lastCut && lastCut.at > S.page ? (S.scene.label || S.hud?.where || '') : (S.hud?.where || S.scene.label || '');\n    updateTimeGrade((sc?.time || '') + ' ' + (S.hud?.when || ''));\n}"),
    ("    $('#day').textContent = h?.when || 'The episode';\n    $('#where').textContent = h?.where || S.scene.label || '';\n",
     "    $('#day').textContent = h?.when || 'The episode';\n"),
    # effects fire once per page per take (scrubbing back does not re-flash); a tap on the script's cue replays it
    ("function fxForPage() {\n    for (const cue of (S.meta?.fx || []).filter((f) => f.at === S.page)) playFx(cue);\n    const beat = analyzeBeat(S.page);\n    if (beat.delivery === 'shout') playFx({ type: 'speed_lines', color: 'rgba(251, 146, 60, .28)' });\n}",
     "function fxForPage() {\n    const key = (t) => `${S.cur}:${S.messages[S.cur]?.swipe_id ?? 0}:${S.page}:${t}`;\n    for (const cue of (S.meta?.fx || []).filter((f) => f.at === S.page)) { if (S.played.has(key(cue.type))) continue; S.played.add(key(cue.type)); playFx(cue); }\n    if (analyzeBeat(S.page).delivery === 'shout' && !S.played.has(key('shout'))) { S.played.add(key('shout')); playFx({ type: 'speed_lines', color: 'rgba(255, 210, 63, .22)' }); }\n    renderWeather();\n}"),
    ("    try { S.outfit = outfitState({ chat: S.messages, upto: i, place: S.scene.label, settings: null })?.state || null; } catch { S.outfit = null; }\n    if (changed) { renderScene(); renderBar(); renderHud(); renderScript(); renderScrubTicks(); }\n    renderPage();",
     "    try {   // the outfit tracker with VN-FX's own pins; what changed since the previous reply becomes a badge on its first page\n        S.outfit = outfitState({ chat: S.messages, upto: i, place: S.scene.label, settings: S.vnfx })?.state || null;\n        if (changed) { const prev = i > 0 ? outfitState({ chat: S.messages, upto: i - 1, place: S.scene.label, settings: S.vnfx })?.state || {} : {}; S.outfitChanges = Object.entries(S.outfit || {}).filter(([k, v]) => prev[k] && prev[k] !== v && ROSTER[k]).map(([k, v]) => ({ key: k, name: ROSTER[k][0], outfit: v })); }\n    } catch { S.outfit = null; }\n    if (changed) { renderBar(); renderHud(); renderScript(); renderScrubTicks(); }\n    renderScene(); renderPage();"),
    ("    S.messages = s.messages; S.user = s.user; S.members = s.members || []; S.castInfo = s.cast || []; S.profiles = s.profiles || []; S.profile = s.profile || ''; S.recall = s.recall || ''; S.story = s.story || {};",
     "    S.messages = s.messages; S.user = s.user; S.members = s.members || []; S.castInfo = s.cast || []; S.profiles = s.profiles || []; S.profile = s.profile || ''; S.recall = s.recall || ''; S.story = s.story || {}; S.vnfx = s.vnfx || null;"),
    ("    const ava = charSprite(active.who, S.page);\n", "    const ava = avatarHtml(active.who, S.page, 'mind-ava');\n"),
    ("        ${ava ? `<span class=\"mind-ava\"><img src=\"${ava}\" alt=\"\"></span>` : ''}\n", "        ${ava}\n"),
    ("          ${beat.cutin.src ? `<span class=\"ci-eyes\"><img src=\"${beat.cutin.src}\" alt=\"\"></span>` : ''}\n", "          ${beat.cutin.ava || ''}\n"),
    ("            const ava = charSprite(p.who, i);\n", "            const ava = avatarHtml(p.who, i, 'sc-ava', 1, pages, meta);\n"),
    ("              ${ava ? `<span class=\"sc-ava\"><img src=\"${ava}\" alt=\"\"></span>` : `<span class=\"sc-ava sc-ava-txt\">${esc(whoName[0] || '?')}</span>`}\n",
     "              ${ava || `<span class=\"sc-ava sc-ava-txt\">${esc(whoName[0] || '?')}</span>`}\n"),
    ("            const ava = charSprite(md.who, pages.length);\n", "            const ava = avatarHtml(md.who, Math.max(0, pages.length - 1), 'sc-ava', 1, pages, meta);\n"),
    ("              <div class=\"sc-mc-top\">${ava ? `<img src=\"${ava}\" alt=\"\">` : ''}<b>${esc(md.who)}</b></div>\n", "              <div class=\"sc-mc-top\">${ava}<b>${esc(md.who)}</b></div>\n"),
    # voices: cast.json keys are the roster's display names; fall back by prefix
    ("    const c = S.cast; const n = canon(name);\n    let ref = c.voices[n]; if (!ref) ref = c.female.includes(n.toLowerCase()) ? c.voices.Narrator : c.male;\n    return { ref: ref.replace(/^ref:/, ''), instruction: c.directions[n] || c.any };",
     "    const c = S.cast; const n = canon(name); const l = n.toLowerCase(); const k = keyOf(name);\n    const find = (o) => o[n] || o[name] || o[Object.keys(o).find((x) => x.toLowerCase() === l || x.toLowerCase() === String(name).toLowerCase()) || ''];\n    let ref = find(c.voices); if (!ref) ref = (k && c.female.includes(k)) || c.female.includes(l) ? c.voices.Narrator : c.male;\n    return { ref: ref.replace(/^ref:/, ''), instruction: find(c.directions) || c.any };"),
    ("window.vnp = { S, setMode, renderScript, show, eyecatch, refresh, playFx, openSheet, closeSheets, post, slash, useChoice, status, esc, canon, spriteSrc, folderFor };",
     "window.vnp = { S, setMode, renderScript, show, eyecatch, refresh, playFx, openSheet, closeSheets, post, slash, useChoice, status, esc, canon, spriteSrc, folderFor, keyOf, spriteFor, stageCast, avatarHtml, analyzeBeat };"),
])

# ---------------- server.js: the big sets' index in /api/assets, their files through /st/big/* ----------------
SRV = os.path.join(ROOT, 'server.js')
patch(SRV, [
    ("const DATA = `${ST}/data/default-user`;\n", "const DATA = `${ST}/data/default-user`;\nconst VNFX = `${ST}/public/scripts/extensions/third-party/VN-Reaction-FX`;   // the run-2 big-sprite sets live in the extension (pixel/big)\n"),
    ("    const data = { backgrounds, bgMap: bg.generated || {}, bgAliases: bg.aliases || '', sprites };",
     "    let big = {}; try { big = JSON.parse(fs.readFileSync(`${VNFX}/pixel/big/index.json`, 'utf8')); } catch { /* no big sets */ }\n    const data = { backgrounds, bgMap: bg.generated || {}, bgAliases: bg.aliases || '', sprites, big };"),
    ("    if (!/^\\/(backgrounds|characters|user)\\//.test(p) || p.includes('..')) { res.writeHead(404); return res.end(); }\n    const u = new URL(p, ST_URL);",
     "    if (!/^\\/(backgrounds|characters|user|big)\\//.test(p) || p.includes('..')) { res.writeHead(404); return res.end(); }\n    const u = new URL(p.startsWith('/big/') ? '/scripts/extensions/third-party/VN-Reaction-FX/pixel' + p : p, ST_URL);"),
])

# ---------------- engine.mjs: VN-FX's outfit settings and battle-wear store ride along with the state ----------------
ENG = os.path.join(ROOT, 'engine.mjs')
patch(ENG, [
    ("                recall: String(ctx.extensionPrompts?.['3_vectfox']?.value || ''),   // what VectFox recalled for the latest turn\n",
     "                recall: String(ctx.extensionPrompts?.['3_vectfox']?.value || ''),   // what VectFox recalled for the latest turn\n"
     "                vnfx: (() => { const v = ctx.extensionSettings?.vn_reaction_fx || {}; return { userOutfit: v.userOutfit || 'auto', userHood: v.userHood || 'auto', momoOutfit: v.momoOutfit || 'auto', outfitPins: v.outfitPins || {}, momoHeroLook: v.momoHeroLook || '' }; })(),   // the outfit pins the ST stage honours\n"),
    ("injuries: pick('vnfx_injuries')?.hist ?? null, minds:", "injuries: pick('vnfx_injuries')?.hist ?? null, damage: pick('vnfx_pix_dmg'), minds:"),
])

# ---------------- sw.js: new shell ----------------
patch(os.path.join(ROOT, 'public', 'sw.js'), [("const SHELL = 'vnp-shell-v3'", "const SHELL = 'vnp-shell-v4'")])
print('patched app.js, server.js, engine.mjs, sw.js')
