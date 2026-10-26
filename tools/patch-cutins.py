"""2026-10-26: cut-ins and auras. Wires public/overlay.mjs (auras, duo vignette, eye-stripe story cut-ins, portrait cards) into
app.js, serves the pixel-art portraits (/st/pixel/*, portraits in /api/assets), bumps the service worker.  python tools/patch-cutins.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'server.js'), [
    ("    let big = {}; try { big = JSON.parse(fs.readFileSync(`${VNFX}/pixel/big/index.json`, 'utf8')); } catch { /* no big sets */ }\n    const data = { backgrounds, bgMap: bg.generated || {}, bgAliases: bg.aliases || '', sprites, big };",
     "    let big = {}; try { big = JSON.parse(fs.readFileSync(`${VNFX}/pixel/big/index.json`, 'utf8')); } catch { /* no big sets */ }\n"
     "    const portraits = {};   // the pixel-art cut-in cards: key -> { types, eyes }\n"
     "    try { for (const d of fs.readdirSync(`${VNFX}/pixel/portrait`, { withFileTypes: true })) { if (!d.isDirectory()) continue; try { const sheet = JSON.parse(fs.readFileSync(`${VNFX}/pixel/portrait/${d.name}/sheet.json`, 'utf8')); let eyes = null; try { eyes = JSON.parse(fs.readFileSync(`${VNFX}/pixel/portrait/${d.name}/eyes.json`, 'utf8')); } catch { /* none */ } portraits[d.name] = { types: Object.keys(sheet.poses || {}), eyes }; } catch { /* no sheet */ } } } catch { /* no portraits */ }\n"
     "    const data = { backgrounds, bgMap: bg.generated || {}, bgAliases: bg.aliases || '', sprites, big, portraits };"),
    ("    if (!/^\\/(backgrounds|characters|user|big)\\//.test(p) || p.includes('..')) { res.writeHead(404); return res.end(); }\n    const u = new URL(p.startsWith('/big/') ? '/scripts/extensions/third-party/VN-Reaction-FX/pixel' + p : p, ST_URL);",
     "    if (!/^\\/(backgrounds|characters|user|big|pixel)\\//.test(p) || p.includes('..')) { res.writeHead(404); return res.end(); }\n    const u = new URL(p.startsWith('/big/') ? '/scripts/extensions/third-party/VN-Reaction-FX/pixel' + p : p.startsWith('/pixel/') ? '/scripts/extensions/third-party/VN-Reaction-FX' + p : p, ST_URL);"),
])

STAGE_BEATS = r"""    if (S.mode === 'play') { fxForPage(); stageBeats(); speak(p); }
}
// VN-FX's cut-ins, from the markup: the pixel-art portrait cards on a strong mood (pixel-stage PORT_RULES: at most five a reply,
// not on two pages running unless level 3) and the eye-stripe story cut-in on a climactic beat (ST fires these from its lab;
// here a tender moment, a locked gaze, Sean's lightning or a named special, a level-3 rage). Auras surge with them.
const PORT_RULES = [['cryjoy', 2, ['cryjoy', 'love']], ['tear', 3, ['cry']], ['gloom', 3, ['gloom', 'cry']], ['love', 2, ['love']], ['shock', 2, ['shock']], ['anger', 3, ['anger', 'stern']], ['menace', 2, ['menace', 'stern', 'anger']], ['proud', 3, ['proud']], ['sweat', 3, ['worry']], ['dread', 3, ['worry']], ['blush', 3, ['blush', 'shy']], ['fire', 3, ['fire', 'stern']], ['smug', 2, ['smug']], ['warm', 2, ['smile', 'happy']], ['laugh', 2, ['laugh', 'smile', 'happy']]];
const ROMANCE_MOMENTS = new Set(['kiss', 'forehead', 'handhold', 'hand', 'cuddle', 'hug', 'embrace', 'comfort', 'cheek', 'chin']);
const NO_ROMANCE = (a, b) => !a || !b || a === 'juri' || b === 'juri' || (a === 'midnight' && b === 'sean') || (a === 'sean' && b === 'midnight');
function portraitFor(key, mood) { const have = S.assets?.portraits?.[key]?.types; if (!have) return null; for (const [m, min, types] of PORT_RULES) { if (mood.type !== m || mood.level < min) continue; const t = types.find((x) => have.includes(x)); if (t) return { type: t, lvl: m === 'tear' ? Math.min(3, mood.level - 1) : mood.level }; } return null; }
function stageBeats() {
    if (!S.ov) return; const idx = S.page, m = S.messages[S.cur], p = S.pages[idx]; if (!p) return;
    const key = (t) => `${S.cur}:${m?.swipe_id ?? 0}:${idx}:${t}`; const once = (t) => { const k = key(t); if (S.played.has(k)) return false; S.played.add(k); return true; };
    const onStage = stageCast(idx).map((c) => c.key); const speaker = p.kind === 'say' ? keyOf(p.who) : null; const line = p.kind === 'say' ? plain(p.text) : '';
    const moods = (S.meta?.moods || []).filter((x) => x.at === idx); const moment = (S.meta?.moments || []).find((x) => x.at === idx); const fx = (S.meta?.fx || []).find((f) => f.at === idx); const fight = (S.meta?.fights || []).find((f) => f.at === idx);
    let cut = null;
    if (moment && ROMANCE_MOMENTS.has(moment.type)) { const who = keyOf(moment.who); const partner = onStage.find((k) => k !== who); if (who && partner && !NO_ROMANCE(who, partner)) cut = { mode: 'romance', who, partner, quote: line }; }
    else if (moment?.type === 'gaze' && onStage.length >= 2) { const who = keyOf(moment.who) || speaker || onStage[0]; cut = { mode: 'dualgaze', who, partner: onStage.find((k) => k !== who), quote: line }; }
    if (!cut && ((fight?.name && keyOf(fight.who) === 'sean') || (fx && fx.type === 'lightning' && (speaker === 'sean' || onStage.includes('sean'))) || moods.some((x) => keyOf(x.who) === 'sean' && x.type === 'fire' && x.level >= 3))) cut = { mode: 'awakening', who: 'sean', quote: fight?.name || line };
    if (!cut && fight?.name && keyOf(fight.who)) cut = { mode: 'drama', who: keyOf(fight.who), quote: fight.name, sub: `⚔ ${fight.name.toUpperCase()}` };
    if (!cut) { const rage = moods.find((x) => ['anger', 'menace'].includes(x.type) && x.level >= 3 && keyOf(x.who)); if (rage) cut = { mode: 'drama', who: keyOf(rage.who), quote: line }; }
    if (cut && onStage.includes(cut.who) && once('cutin')) { S.ov.cutin({ ...cut, ms: 2900 }); if (cut.mode === 'awakening') S.ov.awaken('sean', 6); else S.ov.surge(cut.who, 1.2); if (cut.mode === 'romance' && cut.partner) S.ov.duo([cut.who, cut.partner], 3.2); return; }
    if (moment && ROMANCE_MOMENTS.has(moment.type) && onStage.length === 2 && once('duo')) S.ov.duo(onStage, 3);
    for (const mo of moods) {
        const k = keyOf(mo.who); if (!k || !onStage.includes(k)) continue; const pt = portraitFor(k, mo); if (!pt) continue;
        const n = S.portN?.cur === S.cur && S.portN?.take === (m?.swipe_id ?? 0) ? S.portN : { cur: S.cur, take: m?.swipe_id ?? 0, n: 0, at: -9 };
        if (n.n >= 5 || (idx - n.at < 2 && pt.lvl < 3) || !once('port:' + k)) continue;
        S.portN = { ...n, n: n.n + 1, at: idx }; const box = [...$('#cast').children].find((a) => a.dataset.key === k); const side = box ? (parseFloat(box.style.getPropertyValue('--x')) < 50 ? 1 : -1) : (k === 'sean' ? -1 : 1);
        S.ov.portrait({ key: k, type: pt.type, lvl: pt.lvl, side, ms: Math.min(2800, Math.max(1600, 900 + plain(p.text).length * 40)), src: `/st/pixel/portrait/${k}/${pt.type}.png`, color: ROSTER[k][1], name: ROSTER[k][0], eyes: S.assets?.portraits?.[k]?.eyes?.[pt.type] || null, glow: GLOW[k]?.[0] || null });
        if (pt.lvl >= 3) S.ov.surge(k, 1); break;
    }
}"""

patch(os.path.join(ROOT, 'public', 'app.js'), [
    ("import { createRig } from './rig.mjs';\n", "import { createRig } from './rig.mjs';\nimport { createOverlay } from './overlay.mjs';\n"),
    ("    vnfx: null, lastStage: null, seedStage: [], stageOrder: [], outfitChanges: [], rig: null, rigDmg: {},",
     "    vnfx: null, lastStage: null, seedStage: [], stageOrder: [], outfitChanges: [], rig: null, rigDmg: {}, ov: null, portN: null,"),
    ("    S.rigDmg = Object.fromEntries(want.map((w) => [w.key, damageOf(w.key)]));\n}",
     "    S.rigDmg = Object.fromEntries(want.map((w) => [w.key, damageOf(w.key)]));\n    if (S.ov) S.ov.update(want.map((w) => ({ key: w.key, speaking: w.speaking, react: [...$('#cast').children].find((a) => a.dataset.key === w.key)?.dataset.react, expr: exprAt(w.key, S.page), src: w.sprite.src, face: faceOf(w.sprite) })));\n}"),
    ("    if (S.mode === 'play') { fxForPage(); speak(p); }\n}", STAGE_BEATS),
    ("try { S.rig = localStorage.getItem('vnp_rig') === '0' ? null : createRig($('#frame'), $('#cast')); } catch { S.rig = null; }\n",
     "try { S.rig = localStorage.getItem('vnp_rig') === '0' ? null : createRig($('#frame'), $('#cast')); } catch { S.rig = null; }\ntry { S.ov = createOverlay($('#frame'), $('#cast'), { colorOf: (k) => ROSTER[k]?.[1], labelOf: (k) => ROSTER[k]?.[0] }); } catch { S.ov = null; }\n"),
    ("keyOf, spriteFor, stageCast, avatarHtml, analyzeBeat };", "keyOf, spriteFor, stageCast, avatarHtml, analyzeBeat, stageBeats };"),
])
patch(os.path.join(ROOT, 'public', 'sw.js'), [("'/rig.mjs', '/extras.mjs'", "'/rig.mjs', '/overlay.mjs', '/extras.mjs'"), ('vnp-shell-v6', 'vnp-shell-v7')])
css = open(os.path.join(ROOT, 'tools', 'cutins.css'), encoding='utf-8').read()
with open(os.path.join(ROOT, 'public', 'style.css'), 'a', encoding='utf-8', newline='') as f: f.write('\n' + css)
print('patched server.js, app.js, sw.js, style.css')
