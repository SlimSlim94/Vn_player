"""Telepathy tabs (user, 2026-11-08: "working but a little clunky. I also can't click between the character thoughts once it's open").
- The speaker's thought used to win over the tapped tab, so the tabs did nothing while that character spoke. A tapped name now holds
  while the note is open; closing it hands the strip back to whoever is speaking. A tab always selects (it used to close the note).
- Open note: tabs are full-height (44px) touch targets with the character's colour underline; a real close button; a horizontal
  swipe on the thought steps to the next one (a short slide), and the frame's take-swipe ignores touches that start in the strip.
- Closed strip: "+N" when others have a thought too.
Keeps line endings; backups *.pre-mindtabs.bak.   python -I tools/patch-mind-tabs.py   (from vn-player)"""
import os, shutil, sys

def patch(p, edits, marker):
    raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
    if marker in s: print(p, 'already patched'); return
    for old, new in edits:
        if old is None: s = s.rstrip('\n') + '\n' + new; continue
        if callable(old): s = old(s); continue
        if s.count(old) != 1: sys.exit(f'{p}: anchor found {s.count(old)}x: {old[:80]!r}')
        s = s.replace(old, new)
    if not os.path.exists(p + '.pre-mindtabs.bak'): shutil.copyfile(p, p + '.pre-mindtabs.bak')
    open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')

NEW_HTML = r'''    S.mindActive = active.who; const more = minds.length - 1; const dir = S.mindDir; S.mindDir = null;
    const chev = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const quote = inline(quoteText.replace(/^["“]|["”]$/g, ''));
    bar.innerHTML = S.mindOpen ? `
      <div class="mind-head">
        <span class="mind-tag">Telepathy</span>
        <div class="mind-pills" role="tablist">
          ${minds.map((m) => `<button type="button" role="tab" aria-selected="${m.who === active.who}" class="mind-pill${m.who === active.who ? ' on' : ''}" data-mind="${esc(m.who)}" style="--pill-c:${m.color}">${esc(m.who)}</button>`).join('')}
        </div>
        <button type="button" class="mind-toggle mind-close" data-mind-toggle aria-label="Close the thoughts">${chev}</button>
      </div>
      <div class="mind-body" data-mind-swipe>
        ${ava}
        <div class="mind-col${dir ? ` from-${dir}` : ''}">
          <p class="mind-quote">“${quote}”</p>
          ${active.intent ? `<p class="mind-intent"><span>→</span> ${inline(active.intent)}</p>` : ''}
        </div>
      </div>` : `
      <div class="mind-head">
        <span class="mind-tag">Telepathy</span>
        <span class="mind-line"><b>${esc(active.who)}</b>${quote}</span>
        ${more && !S.mindStowed ? `<span class="mind-more" aria-label="${more} more ${more > 1 ? 'thoughts' : 'thought'}">+${more}</span>` : ''}
        <button type="button" class="mind-toggle" data-mind-toggle aria-label="${S.mindStowed ? 'Show the thought strip' : 'Open the thoughts'}"></button>
        <button type="button" class="mind-stow" data-mind-stow aria-label="Hide the thought strip" title="Hide">${chev}</button>
      </div>`;
    if (S.mindOpen) bar.querySelector('.mind-pill.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// step to the next / previous character's thought (a swipe on the open note)
function stepMind(d) {
    const minds = extractMinds(S.meta); if (minds.length < 2) return;
    const i = Math.max(0, minds.findIndex((m) => m.who === S.mindActive));
    S.mindWho = minds[(i + d + minds.length) % minds.length].who; S.mindDir = d > 0 ? 'r' : 'l'; S.mindOpen = true; renderMindBanner();
}
function ensureSubChrome() {'''

def swap_html(s):
    a = s.index('    bar.innerHTML = `\n      <div class="mind-head">\n        <span class="mind-tag">Telepathy</span>')
    b = s.index('function ensureSubChrome() {', a) + len('function ensureSubChrome() {')
    return s[:a] + NEW_HTML + s[b:]

SWIPE = '''        $('#frame').insertBefore(bar, $('#sub'));
        // a horizontal swipe on the open thought steps to the next character's (the frame's take-swipe ignores the strip)
        bar.addEventListener('touchstart', (e) => { const t = e.touches[0]; bar._t0 = { x: t.clientX, y: t.clientY }; }, { passive: true });
        bar.addEventListener('touchend', (e) => {
            const t0 = bar._t0; bar._t0 = null; if (!t0 || !S.mindOpen || !e.target.closest?.('[data-mind-swipe]')) return;
            const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y;
            if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) stepMind(dx < 0 ? 1 : -1);
        }, { passive: true });
    }'''

patch(os.path.join('public', 'app.js'), [
    ("    const active = speakerMind || minds.find((m) => m.who === S.mindWho) || stageMind || minds[0];",
     "    // a tapped name holds while the note is open (2026-11-08: the speaker's thought used to win, so the tabs did nothing)\n"
     "    const picked = S.mindOpen && S.mindWho ? minds.find((m) => m.who === S.mindWho) : null;\n"
     "    const active = picked || speakerMind || stageMind || minds[0];"),
    ("        $('#frame').insertBefore(bar, $('#sub'));\n    }", SWIPE),
    (swap_html, None),
    ("        if (S.mindOpen && S.mindWho === w) S.mindOpen = false;\n        else { S.mindWho = w; S.mindOpen = true; }",
     "        const minds = extractMinds(S.meta), a = minds.findIndex((m) => m.who === S.mindActive), b = minds.findIndex((m) => m.who === w);\n"
     "        S.mindDir = b > a ? 'r' : b < a ? 'l' : null; S.mindWho = w; S.mindOpen = true;   // a tab always selects; the close button closes"),
    ("        S.mindOpen = !S.mindOpen; renderMindBanner(); return;\n    }",
     "        S.mindOpen = !S.mindOpen; if (!S.mindOpen) S.mindWho = null; renderMindBanner(); return;   // closed, the strip follows the speaker again\n    }"),
    ("    el.addEventListener('touchstart', (e) => { const t = e.touches[0]; t0 = { x: t.clientX, y: t.clientY, at: Date.now() }; }, { passive: true });",
     "    el.addEventListener('touchstart', (e) => { if (e.target.closest?.('#mind-bar')) { t0 = null; return; } const t = e.touches[0]; t0 = { x: t.clientX, y: t.clientY, at: Date.now() }; }, { passive: true });"),
], 'function stepMind(d)')

patch(os.path.join('public', 'bunko.css'), [(None, """
/* ---- telepathy tabs (2026-11-08, user: "a little clunky ... can't click between the character thoughts once it's open") ---- */
#mind-bar.collapsed .mind-tag { letter-spacing: .16em; }
#mind-bar .mind-more { position: relative; z-index: 1; flex: none; padding: 4px 6px; border: 1px solid var(--seam); border-radius: 2px; font: 700 10.5px/1 var(--caps); letter-spacing: .08em; color: var(--fg2); pointer-events: none; }
#mind-bar:not(.collapsed) { padding: 2px 4px 14px 16px; }
#mind-bar:not(.collapsed) .mind-head { gap: 6px; min-height: 44px; }
#mind-bar:not(.collapsed) .mind-tag { font-size: 10px; letter-spacing: .18em; }
#mind-bar:not(.collapsed) .mind-pills { gap: 0; scroll-snap-type: x proximity; }
#mind-bar:not(.collapsed) .mind-pill { height: 44px; padding: 0 10px; scroll-snap-align: start; border: 0; border-bottom: 2px solid transparent; border-radius: 0; background: transparent; box-shadow: none; color: var(--mute); font: 700 11px/1 var(--caps); letter-spacing: .12em; text-transform: uppercase; transition: color .15s ease, border-color .15s ease; }
#mind-bar:not(.collapsed) .mind-pill.on { color: var(--paper); border-bottom-color: var(--pill-c, var(--vermilion)); }
#mind-bar:not(.collapsed) .mind-pill:active { color: var(--paper); }
#mind-bar .mind-close { position: static; flex: none; width: 44px; height: 44px; display: grid; place-items: center; padding: 0; background: transparent; border: 0; border-radius: 2px; box-shadow: none; color: var(--fg2); opacity: 1; }
#mind-bar .mind-close svg { width: 18px; height: 18px; }
#mind-bar .mind-body { margin-top: 0; touch-action: pan-y; }
#mind-bar .mind-col.from-r { animation: mindFromR .2s cubic-bezier(.2, .8, .2, 1); }
#mind-bar .mind-col.from-l { animation: mindFromL .2s cubic-bezier(.2, .8, .2, 1); }
@keyframes mindFromR { from { opacity: 0; transform: translateX(16px); } }
@keyframes mindFromL { from { opacity: 0; transform: translateX(-16px); } }
@media (prefers-reduced-motion: reduce) { #mind-bar .mind-col.from-r, #mind-bar .mind-col.from-l { animation: none; } }
@media (hover: hover) { #mind-bar:not(.collapsed) .mind-pill:hover, #mind-bar .mind-close:hover { color: var(--paper); } }
""")], 'telepathy tabs')

w = os.path.join('public', 'sw.js'); r = open(w, 'rb').read().decode('utf-8')
if "vnp-shell-v53'" in r: open(w, 'wb').write(r.replace("vnp-shell-v53'", "vnp-shell-v54'").encode('utf-8')); print('sw v54')
