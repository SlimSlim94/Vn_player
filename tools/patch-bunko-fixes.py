r"""Night Bunko finish-review fixes (2026-11-06): the eight material items from the finish reviewer.
1 running head one line (app.js shortWhen/shortWhere + bunko.css), 2+3 margin tab + open note, 4 level-3 cut-in retranslated (overlay.mjs),
5 emoji icons dropped from badges (app.js), 6 obi flap anchored in #scrub-row (dock.mjs + body.dock-open), 7 read-mode scene card / kinetic text,
8 story-log rows. Exact-string swaps, each asserted.   python tools/patch-bunko-fixes.py"""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = lambda f: os.path.join(ROOT, 'public', f)

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if b and b in s and a not in s: print('already:', os.path.basename(path), a[:50]); continue
        assert s.count(a) == 1, (os.path.basename(path), a[:70], s.count(a)); s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

# ---- app.js
patch(P('app.js'), [
    # 1. running head: "Day 91 · Thu 14:22" and the place without its city prefix and time suffix
    ("    $('#day').textContent = h?.when || 'The episode';",
     "    $('#day').textContent = shortWhen(h?.when);"),
    ("    $('#where').textContent = lastCut && lastCut.at > S.page ? (S.scene.label || S.hud?.where || '') : (S.hud?.where || S.scene.label || '');",
     "    $('#where').textContent = shortWhere(lastCut && lastCut.at > S.page ? (S.scene.label || S.hud?.where || '') : (S.hud?.where || S.scene.label || ''));"),
    ("window.__vnp = S;",
     "window.__vnp = S;\n"
     "// the running head (Night Bunko, 2026-11-06): one line, the day and the clock with a three-letter weekday, the place without its city prefix or time suffix\n"
     "function shortWhen(w) { const m = String(w || '').match(/day\\s*(\\d+)\\s*[·,-]?\\s*(\\d{1,2}:\\d{2})?,?\\s*(mon|tue|wed|thu|fri|sat|sun)?/i); if (!m) return w || 'The episode'; const wd = m[3] ? m[3][0].toUpperCase() + m[3].slice(1, 3).toLowerCase() : ''; return `Day ${m[1]}${wd || m[2] ? ' · ' : ''}${wd}${wd && m[2] ? ' ' : ''}${m[2] || ''}`; }\n"
     "function shortWhere(w) { let s = String(w || '').split(' · ')[0].trim(); const dash = s.lastIndexOf(' — '); if (dash > 0 && s.length - dash > 8) s = s.slice(dash + 3); return s; }"),
    # 5. no emoji standing in for icons: the printed word carries the badge
    ("`<span class=\"s-badge ${b.cls || ''}\">${b.icon} ${esc(b.text)}</span>`", "`<span class=\"s-badge ${b.cls || ''}\">${esc(b.text)}</span>`"),
    ("`<i class=\"sc-pill ${b.cls || ''}\">${b.icon} ${esc(b.text)}</i>`", "`<i class=\"sc-pill ${b.cls || ''}\">${esc(b.text)}</i>`"),
    ("`<i class=\"sc-narr-pill\">${b.icon} ${esc(b.text)}</i>`", "`<i class=\"sc-narr-pill\">${esc(b.text)}</i>`"),
    ("<span class=\"ab-ic\">${st.icon}</span><span class=\"ab-who\">", "<span class=\"ab-who\">"),
    ("<span class=\"mind-tag\">✦ Telepathy</span>", "<span class=\"mind-tag\">Telepathy</span>"),
    ("<p class=\"mind-quote\">💭 “", "<p class=\"mind-quote\">“"),
    # 7. the scene card: no kicker; the time folds into the title
    ("<span class=\"sc-scene-ov\"><i class=\"sc-scene-kicker\">🎬 ${esc(idxLabel)}${time ? ' · ' + esc(time.toUpperCase()) : ''}</i><b>${esc(titleCase(slug))}</b></span>",
     "<span class=\"sc-scene-ov\"><b>${esc(titleCase(slug))}${time ? ' · ' + esc(time) : ''}</b></span>"),
])

# ---- dock.mjs: the flap lives on the obi (#scrub-row); the body carries the open state for the tab
patch(P('dock.mjs'), [
    ("    $('#frame').appendChild(nav);\n",
     "    $('#frame').appendChild(nav);\n"
     "    const tab = nav.querySelector('#dock-tab'); $('#scrub-row').appendChild(tab); tab.addEventListener('click', wake);   // Night Bunko: the flap sits at the obi's right end\n"),
    ("    nav.classList.remove('idle');\n    if (was) document.dispatchEvent(new CustomEvent('vnp:dock'));",
     "    nav.classList.remove('idle'); document.body.classList.add('dock-open');\n    if (was) document.dispatchEvent(new CustomEvent('vnp:dock'));"),
    ("        nav.classList.add('idle');\n        document.dispatchEvent(new CustomEvent('vnp:dock'));\n    }, 8000);",
     "        nav.classList.add('idle'); document.body.classList.remove('dock-open');\n        document.dispatchEvent(new CustomEvent('vnp:dock'));\n    }, 8000);"),
])

# ---- overlay.mjs: the level-3 cut-in in the bunko's material (ink field, one vermilion rule, Gothic caps nameplate, Mincho quote)
patch(P('overlay.mjs'), [
    ("const accA = isRom ? '#ff7eb6' : isAwk ? '#ffe875' : (isRed(c) ? '#ff5a1f' : colorOf(sc.who) || '#ffd23f'); const accB = pChar ? (isRed(pChar) ? '#ff5a1f' : colorOf(sc.partner) || '#ff5268') : accA;",
     "const accA = '#c8322a', accB = '#c8322a';   // Night Bunko (2026-11-06): one accent, the vermilion seal"),
    ("            const bg = ox.createLinearGradient(-W * .6, 0, W * .6, 0);\n            if (isRom) { bg.addColorStop(0, 'rgba(42,10,32,.94)'); bg.addColorStop(.5, 'rgba(95,22,68,.92)'); bg.addColorStop(1, 'rgba(38,8,28,.94)'); }\n            else if (isAwk) { bg.addColorStop(0, 'rgba(28,18,6,.96)'); bg.addColorStop(.5, 'rgba(85,55,12,.94)'); bg.addColorStop(1, 'rgba(22,12,4,.96)'); }\n            else { bg.addColorStop(0, 'rgba(10,8,20,.96)'); bg.addColorStop(.5, 'rgba(32,18,52,.94)'); bg.addColorStop(1, 'rgba(10,8,20,.96)'); }\n            ox.fillStyle = bg; ox.fillRect(-W * .65, -bandH * .5, W * 1.3, bandH);\n            ox.save(); ox.globalCompositeOperation = 'lighter'; ox.strokeStyle = isRom ? 'rgba(255,190,225,.32)' : 'rgba(255,225,135,.32)';\n            for (let i = 0; i < 18; i++) { const ly = ((i / 18) - .5) * bandH * .92, lx = -W * .6 + ((age * 900 + i * 170) % (W * 1.2)); ox.lineWidth = 1.5 + (i % 3); ox.beginPath(); ox.moveTo(lx, ly); ox.lineTo(lx + 180 + (i % 4) * 65, ly); ox.stroke(); }\n            ox.restore();\n",
     "            ox.fillStyle = 'rgba(7,7,11,.94)'; ox.fillRect(-W * .65, -bandH * .5, W * 1.3, bandH);   // the ink field; no speed lines, no gradient\n"),
    ("            ox.strokeStyle = accent; ox.lineWidth = Math.max(3, H * .0055); ox.shadowColor = accent; ox.shadowBlur = 18;",
     "            ox.strokeStyle = accent; ox.lineWidth = Math.max(1.5, H * .002); ox.shadowBlur = 0;"),
    ("            ox.font = `700 ${tagFont}px \"Barlow Condensed\", \"Arial Narrow\", sans-serif`; ox.fillStyle = '#ffffff'; ox.textAlign = labelSide > 0 ? 'right' : 'left';",
     "            ox.font = `700 ${Math.round(tagFont * .78)}px \"BIZ UDPGothic\", sans-serif`; ox.letterSpacing = '0.22em'; ox.fillStyle = '#f2ead8'; ox.textAlign = labelSide > 0 ? 'right' : 'left';"),
    ("ox.globalCompositeOperation = 'lighter'; ox.strokeStyle = '#ffffff'; ox.lineWidth = 3; ox.shadowColor = accA; ox.shadowBlur = 20;\n            ox.beginPath(); ox.moveTo(-W * .48, 0); ox.lineTo(W * .48, 0); ox.stroke(); ox.fillStyle = '#fff'; star(Math.sin(age * 8) * W * .15, 0, bandH * .18, age * 6); ox.restore();",
     "ox.strokeStyle = accA; ox.lineWidth = 1.5; ox.shadowBlur = 0;\n            ox.beginPath(); ox.moveTo(-W * .48, 0); ox.lineTo(W * .48, 0); ox.stroke(); ox.restore();"),
    ("        ox.fillStyle = 'rgba(8,5,16,.88)'; ox.strokeStyle = accA; ox.lineWidth = 2; ox.beginPath(); ox.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 8); ox.fill(); ox.stroke();\n        ox.font = `700 ${Math.max(12, Math.round(H * .019))}px \"Barlow Condensed\", \"Arial Narrow\", sans-serif`; ox.fillStyle = accA; ox.textAlign = 'center';",
     "        ox.fillStyle = 'rgba(7,7,11,.94)'; ox.strokeStyle = accA; ox.lineWidth = 1; ox.beginPath(); ox.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 2); ox.fill(); ox.stroke();\n        ox.font = `700 ${Math.max(11, Math.round(H * .015))}px \"BIZ UDPGothic\", sans-serif`; ox.letterSpacing = '0.22em'; ox.fillStyle = accA; ox.textAlign = 'center';"),
    ("ox.font = `italic 600 ${Math.max(13, Math.round(H * .02))}px Literata, Georgia, serif`; ox.fillStyle = '#fff7fb';",
     "ox.font = `italic 400 ${Math.max(14, Math.round(H * .021))}px \"BIZ UDPMincho\", Literata, serif`; ox.letterSpacing = '0'; ox.fillStyle = '#f2ead8';"),
])

# ---- bunko.css
patch(P('bunko.css'), [
    # 1. running head on one line
    ("  grid-template-columns: minmax(0, 1fr) auto;\n  grid-template-areas: \"where btns\" \"day day\";",
     "  grid-template-columns: auto minmax(0, 1fr) auto;\n  grid-template-areas: \"day where btns\";"),
    ("#day {\n  grid-area: day;\n  min-width: 0;\n  margin-top: 1px;", "#day {\n  grid-area: day;\n  flex-shrink: 0;\n  margin-top: 0;"),
    ("#where {\n  grid-area: where;\n  min-width: 0;\n  margin: 0;", "#where {\n  grid-area: where;\n  min-width: 0;\n  margin: 0 0 0 2px;"),
    # 6. the flap tab, anchored in #scrub-row
    ("#dock-tab {\n  position: fixed;\n  left: auto;\n  right: 0;\n  top: auto;\n  bottom: calc(env(safe-area-inset-bottom) + 10px + 44px + 8px + 46px + 12px);\n  width: 40px !important;\n  height: 26px !important;\n  padding: 0 !important;\n  border-radius: 3px 0 0 3px !important;\n  border: 0 !important;\n  background: var(--vermilion) !important;\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n  color: var(--paper) !important;\n  font: 700 15px/1 var(--caps) !important;\n  letter-spacing: 0;\n  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);\n  z-index: 13;\n}",
     "#scrub-row { position: relative; }\n#dock-tab {\n  position: absolute;\n  left: auto;\n  right: 0;\n  top: -2px;\n  bottom: auto;\n  width: 44px !important;\n  height: 26px !important;\n  padding: 0 !important;\n  border-radius: 2px !important;\n  border: 1px solid var(--vermilion) !important;\n  background: var(--ink) !important;\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n  color: var(--vermilion) !important;\n  font: 700 15px/1 var(--caps) !important;\n  letter-spacing: 0;\n  box-shadow: none;\n  opacity: 1;\n  pointer-events: auto;\n  z-index: 2;\n}\nbody.dock-open #dock-tab { opacity: 0; pointer-events: none; }"),
])
s = open(P('bunko.css'), encoding='utf-8').read()
s += """
/* ---- finish-review fixes (2026-11-06) ---- */
/* 2. the thought is a tab in the margin: 44px wide, vermilion rule, inside the plate's lower third */
#mind-bar.collapsed {
  top: auto !important;
  bottom: 160px;
  left: 0;
  width: 44px;
  height: 104px;
  max-width: none;
  padding: 0;
  background: var(--ink);
  border: 0;
  border-top: 1px solid var(--vermilion);
  border-right: 1px solid var(--vermilion);
  border-radius: 0 2px 2px 0;
  box-shadow: none;
}
#mind-bar.collapsed .mind-head { position: absolute; inset: 0; display: block; }
#mind-bar.collapsed .mind-tag {
  position: absolute;
  left: 14px;
  top: 12px;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  font-size: 11px;
  letter-spacing: .24em;
  color: var(--vermilion);
}
#mind-bar.collapsed .mind-toggle { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 0; opacity: 0; }
/* 3. the open note grows downward over the line block, never up into the art */
#mind-bar:not(.collapsed) {
  top: 64% !important;
  bottom: 0;
  left: 0;
  right: 0;
  max-width: none;
  overflow-y: auto;
  padding: 12px 20px 16px;
  border: 0;
  border-top: 1px solid var(--vermilion);
  border-radius: 0;
  background: var(--ink);
  box-shadow: none;
}
#mind-bar:not(.collapsed) .mind-tag { color: var(--vermilion); }
#mind-bar .mind-pill { height: 24px; padding: 0 4px; border: 0; border-bottom: 1px solid transparent; border-radius: 0; color: var(--mute); background: transparent; }
#mind-bar .mind-pill.on { color: var(--paper); border-bottom-color: var(--vermilion); box-shadow: none; }
#mind-bar .mind-toggle { color: var(--vermilion); }
#mind-bar .mind-ava { border-color: var(--line); }
#mind-bar .mind-intent span { color: var(--vermilion); }
#mind-bar .mind-mile { border-color: var(--line); }
/* the seal is a stamp, not a dot */
#sub-who::before { width: 14px; height: 14px; border-radius: 2px; background: var(--vermilion); box-shadow: inset 0 0 0 2px var(--vermilion), inset 0 0 0 3px var(--ink); transform: rotate(-6deg); opacity: .8; }
#sub.voicing #sub-who::before { opacity: 1; }
@keyframes seal-breathe { 0%, 100% { transform: rotate(-6deg) scale(1); opacity: .8; } 50% { transform: rotate(-6deg) scale(1.18); opacity: 1; } }
/* the page corner is a dog-ear, still */
#sub::after { width: 0; height: 0; border: 0; border-left: 11px solid transparent; border-bottom: 11px solid var(--mute); opacity: .75; transform: none; animation: none; }
/* 7. read mode: the scene card in the world's rule, kinetic text set in the Mincho without gradient fill, room above the sticky button */
.sc-scene { border: 1px solid var(--seam); box-shadow: none; }
.sc-scene b { font-family: var(--caps); font-size: 12px; letter-spacing: .18em; text-transform: uppercase; color: var(--paper); }
#script-text .kt, #script-text [class*="kt-"] { font-family: var(--serif); background: none; -webkit-background-clip: initial; -webkit-text-fill-color: currentColor; text-shadow: none; }
#script-text .kt-manga, #script-text .kt-epic { font-family: var(--serif); letter-spacing: .02em; }
#script-text .kt-gold, #script-text .kt-red, #script-text .kt-blue, #script-text .kt-purple, #script-text .kt-green, #script-text .kt-pink { color: var(--paper); text-shadow: none; }
#script-text { padding-bottom: 120px; }
/* 8. the story log as printed lines */
#episodes h3, #log-list h3 { margin-top: 18px; }
#episodes button, #log-list button, #log-list > div {
  width: 100%;
  height: auto;
  display: flex;
  gap: 14px;
  align-items: baseline;
  text-align: left;
  padding: 12px 0;
  margin: 0;
  border: 0;
  border-bottom: 1px solid var(--seam);
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: var(--fg);
  font-family: var(--serif);
}
#episodes button b, #log-list b { font-family: var(--caps); font-size: 11px; letter-spacing: .22em; text-transform: uppercase; color: var(--vermilion); flex-shrink: 0; }
#episodes button span, #log-list span { font-family: var(--serif); font-size: 15.5px; line-height: 1.5; color: var(--fg); }
#episodes button:hover { background: transparent; color: var(--paper); }
"""
open(P('bunko.css'), 'w', encoding='utf-8', newline='').write(s)
print('patched: app.js, dock.mjs, overlay.mjs, bunko.css')
