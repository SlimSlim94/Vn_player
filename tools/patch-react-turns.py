"""Reaction turns (user, 2026-11-09, on a four-person <react> block: "they all spoke over each other all at once").
- playReact(): every block now plays one voice at a time in the writer's order (the 650 ms overlapping burst is gone; a chain
  already did this). Voices are fetched together and played in turn; without voice each row holds for its reading time.
- #react: a row per reactor (52px face, caps name, Mincho line) instead of a 2-5 column grid that wrapped every line a word at a
  time. A row appears as its voice starts; earlier rows stay above it, dimmed, like a chat log growing up from the line.
- placeReact(): the rows stop under the thought strip (they covered an open note) and the oldest slide off the top when the
  room runs out, under a short fade. renderMindBanner() re-places them when the strip opens or closes.
Keeps line endings; backups *.pre-reactturns.bak.   python -I tools/patch-react-turns.py   (from vn-player)"""
import os, shutil, sys

def patch(p, edits, marker):
    raw = open(p, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
    if marker in s: print(p, 'already patched'); return
    for old, new in edits:
        if old is None: s = s.rstrip('\n') + '\n' + new; continue
        if callable(old): s = old(s); continue
        if s.count(old) != 1: sys.exit(f'{p}: anchor found {s.count(old)}x: {old[:80]!r}')
        s = s.replace(old, new)
    if not os.path.exists(p + '.pre-reactturns.bak'): shutil.copyfile(p, p + '.pre-reactturns.bak')
    open(p, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(p, 'patched')

def splice(start, end, new, keep_end=True):
    def f(s):
        if s.count(start) != 1: sys.exit(f'anchor found {s.count(start)}x: {start[:80]!r}')
        a = s.index(start); b = s.index(end, a); b = b if keep_end else b + len(end)
        return s[:a] + new + s[b:]
    return f

PLAY = r'''// the rows stack up from the line and stop under the thought strip, so an open note stays readable (2026-11-09: the panels covered it)
function placeReact() {
    const box = $('#react'); if (!box || box.hidden) return;
    const frame = $('#frame'), sub = $('#sub'), mb = $('#mind-bar');
    box.style.bottom = `${Math.max(0, frame.clientHeight - sub.offsetTop + 8)}px`;
    box.style.top = `${mb && !mb.hidden ? mb.offsetTop + mb.offsetHeight + 8 : 8}px`;
    box.classList.toggle('over', (box.querySelector('.rx.lit')?.offsetTop ?? 0) < 0);   // the oldest row is pushed past the top
}
async function playReact(page, my) {
    const items = page.react || []; if (!items.length || my !== S.playKey) return;
    // one voice at a time in the writer's order (2026-11-09, user: "they all spoke over each other all at once"): a row appears as
    // its voice starts and the earlier ones stay above it, dimmed
    const box = reactBox();
    box.innerHTML = items.map((it) => `<div class="rx" style="--rc:${charColor(it.who)}">${avatarHtml(it.who, S.page, 'rx-ava') || `<span class="rx-ava rx-ava-txt">${esc(canon(it.who)[0] || '?')}</span>`}<div class="rx-txt"><b>${esc(canon(it.who))}</b><span>${inline(it.text)}</span></div></div>`).join('');
    box.hidden = false; placeReact();
    const rows = [...box.querySelectorAll('.rx')];
    const turn = (i) => { rows.forEach((r, j) => r.classList.toggle('now', j === i)); rows[i].classList.add('lit'); placeReact(); };
    const voiced = S.voice && S.cast;
    const urls = items.map((it) => (voiced ? fetchAudio(it).catch(() => null) : null));   // fetched together, played in turn
    S.reactAudio = [];
    for (let i = 0; i < items.length; i++) {
        const u = await urls[i]; if (my !== S.playKey) return; turn(i);
        await new Promise((res) => {
            const read = () => setTimeout(res, 700 + plain(items[i].text).length * 45);
            if (!u) return read();
            const a = S.mix ? mixAudio() : new Audio(); a.src = u; a.onended = () => setTimeout(res, 150); a.onerror = read; S.reactAudio.push(a); Promise.resolve(a.play()).catch(read);
        });
    }
}
'''

patch(os.path.join('public', 'app.js'), [
    ("// as face panels above the line once the line has been spoken, each reactor's voice staggered so they overlap like a real room.",
     "// as rows above the line once the line has been spoken, one voice at a time in the writer's order (they overlapped until 2026-11-09)."),
    (splice('async function playReact(page, my) {', '\n// ---------- modes & rendering ----------', PLAY), None),
    ("    if (!minds.length || S.mode !== 'play') { bar.hidden = true; const mk = $('#mind-mark'); if (mk) mk.hidden = true; return; }",
     "    if (!minds.length || S.mode !== 'play') { bar.hidden = true; const mk = $('#mind-mark'); if (mk) mk.hidden = true; placeReact(); return; }"),
    ("    if (S.mindOpen) bar.querySelector('.mind-pill.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });\n}",
     "    if (S.mindOpen) bar.querySelector('.mind-pill.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });\n    placeReact();   // the reaction rows stop under the strip, open or closed\n}"),
], 'function placeReact()')

ROWS = '''/* 2026-11-09 (user: "they all spoke over each other all at once"): one voice at a time. A row per reactor that appears as its voice
   starts; the rows stack up from the line, earlier ones dimmed, and stop under the thought strip (placeReact); when they run out
   of room the oldest slide off the top under a short fade */
#react { position: absolute; left: 12px; right: 12px; top: 8px; z-index: 5; display: flex; flex-direction: column; justify-content: flex-end; gap: 6px; overflow: hidden; pointer-events: none; }
#react.over { -webkit-mask-image: linear-gradient(to bottom, transparent, #000 32px); mask-image: linear-gradient(to bottom, transparent, #000 32px); }
#react .rx { flex: none; display: grid; grid-template-columns: 52px minmax(0, 1fr); background: var(--ink); border: 1px solid var(--line); border-left: 2px solid var(--rc, var(--vermilion)); border-radius: 2px; overflow: hidden; }
#react .rx:not(.lit) { display: none; }
#react .rx.lit { animation: rxIn .24s cubic-bezier(.16, 1, .3, 1); }
@keyframes rxIn { from { opacity: 0; transform: translateY(8px); } }
#react .rx-ava { display: block; width: 52px; height: 52px; background: var(--well); }
#react .rx-ava-txt { display: grid; place-items: center; font: 700 20px/1 var(--caps); color: var(--rc, var(--paper)); }
#react .rx-txt { align-self: center; padding: 7px 10px 8px; display: grid; gap: 4px; }
#react .rx-txt b { font: 700 11px/1 var(--caps); letter-spacing: .14em; text-transform: uppercase; color: var(--rc, var(--paper)); }
#react .rx-txt span { font: 14.5px/1.4 var(--serif); color: var(--paper); }
#react .rx.lit:not(.now) .rx-txt { opacity: .5; }
#react .rx.lit:not(.now) .rx-ava { filter: saturate(.55) brightness(.7); }
@media (prefers-reduced-motion: reduce) { #react .rx.lit { animation: none; } }'''

patch(os.path.join('public', 'bunko.css'), [
    (splice('#react { position: absolute; left: 12px; right: 12px; z-index: 5; display: grid;',
            '@media (prefers-reduced-motion: reduce) { #react .rx { transition: none; } }', ROWS, keep_end=False), None),
    (splice('\n/* ---- reaction chains (2026-11-08)', '#react.chain.on .rx.lit { opacity: 1; transform: none; }\n', '', keep_end=False), None),
], 'they all spoke over each other')

w = os.path.join('public', 'sw.js'); r = open(w, 'rb').read().decode('utf-8')
if "vnp-shell-v54'" in r: open(w, 'wb').write(r.replace("vnp-shell-v54'", "vnp-shell-v55'").encode('utf-8')); print('sw v55')
