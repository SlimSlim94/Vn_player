"""2026-10-26: the music pieces from SillyTavern in the player. Voices play through Web Audio so the phone's music keeps
playing (VN-FX mixAudio, 2026-10-17); a NOW PLAYING radio card is voiced as a sentence (VN-FX nowPlaying); menu toggle.
   python tools/patch-music.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'voices.mjs'), [
    ("        const text = plain(page.text); if (!text) throw new Error('empty');\n        const v = voiceFor(page.who);",
     "        let text = plain(page.text); if (!text) throw new Error('empty');\n"
     "        // a \"NOW PLAYING\" radio card (an FX block: FM 89.4 · NOW PLAYING / WHAT I'VE DONE / LINKIN PARK) is read as a sentence, not a station number\n"
     "        if (page.kind === 'callout' && /now\\s+playing/i.test(text)) { const rows = String(page.text).split(' || ').map((r) => plain(r)).filter(Boolean); const k = rows.findIndex((r) => /now\\s+playing/i.test(r)); const after = (rows[k].split(/now\\s+playing/i)[1] || '').replace(/^[\\s:·\\-–—]+/, ''); const rest = [after, ...rows.slice(k + 1)].filter(Boolean); const tc = (t) => /[a-z]/.test(t) ? t : t.toLowerCase().replace(/(^|[\\s(\\-/\"“])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\\bi\\b/g, 'I'); if (rest[0]) text = `The radio plays ${tc(rest[0])}${rest[1] ? ' by ' + tc(rest[1]) : ''}.`; }\n"
     "        const v = voiceFor(page.who);"),
])

patch(os.path.join(ROOT, 'public', 'index.html'), [
    ("  <div class=\"row\"><span>Living sprites (WebGL)</span>",
     "  <div class=\"row\"><span>Play over music (Spotify keeps playing)</span><button id=\"opt-mix\" class=\"toggle\" aria-pressed=\"true\"><svg><use href=\"#i-note\"/></svg></button></div>\n  <div class=\"row\"><span>Living sprites (WebGL)</span>"),
])

patch(os.path.join(ROOT, 'public', 'app.js'), [
    ("    vnfx: null, lastStage: null, seedStage: [], stageOrder: [], outfitChanges: [], rig: null, rigDmg: {}, ov: null, portN: null,",
     "    vnfx: null, lastStage: null, seedStage: [], stageOrder: [], outfitChanges: [], rig: null, rigDmg: {}, ov: null, portN: null, mix: true,"),
    # play over music: Web Audio does not take the phone's audio focus (VN-FX mixAudio, 2026-10-17); a locked context falls back to <audio>
    ("function stopAudio() {",
     "let mixCtx = null;\n"
     "function mixContext() {\n"
     "    if (mixCtx) return mixCtx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;\n"
     "    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not supported */ }\n"
     "    mixCtx = new AC(); const unlock = () => { if (mixCtx.state !== 'running') mixCtx.resume().catch(() => {}); };\n"
     "    document.addEventListener('pointerdown', unlock, { capture: true, passive: true }); return mixCtx;\n"
     "}\n"
     "function mixAudio() {   // a drop-in for the <audio> calls below: src, play, pause, onended, onerror\n"
     "    const a = { src: '', onended: null, onerror: null, node: null, el: null, gen: 0 };\n"
     "    a.pause = () => { a.gen++; try { a.node?.stop(); } catch { /* already stopped */ } a.node = null; a.el?.pause(); };\n"
     "    a.play = async () => {\n"
     "        a.pause(); const g = a.gen, ctx = mixContext();\n"
     "        try {\n"
     "            if (!ctx) throw new Error('no Web Audio');\n"
     "            if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]);\n"
     "            if (ctx.state !== 'running') throw new Error('Web Audio locked');\n"
     "            const buf = await ctx.decodeAudioData(await (await fetch(a.src)).arrayBuffer()); if (g !== a.gen) return;\n"
     "            const n = ctx.createBufferSource(); n.buffer = buf; n.connect(ctx.destination); n.onended = () => { if (a.node === n) { a.node = null; a.onended?.(); } }; a.node = n; n.start();\n"
     "        } catch {\n"
     "            if (g !== a.gen) return;\n"
     "            a.el ||= new Audio(); a.el.onended = () => a.onended?.(); a.el.onerror = () => a.onerror?.(); a.el.src = a.src; return a.el.play();\n"
     "        }\n"
     "    };\n"
     "    return a;\n"
     "}\n"
     "function stopAudio() {"),
    ("    const a = new Audio(url); S.audio = a;\n    $('#sub').classList.add('voicing'); S.rig?.talking(true);\n    a.onended = () => { $('#sub').classList.remove('voicing'); S.rig?.talking(false); if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 400); };\n    a.play().catch(() => { $('#sub').classList.remove('voicing'); S.rig?.talking(false); });",
     "    const a = S.mix ? mixAudio() : new Audio(); a.src = url; S.audio = a;\n    $('#sub').classList.add('voicing'); S.rig?.talking(true);\n    const done = () => { $('#sub').classList.remove('voicing'); S.rig?.talking(false); if (S.auto && my === S.playKey) S.autoTimer = setTimeout(nextPage, 400); };\n    a.onended = done; a.onerror = done;\n    Promise.resolve(a.play()).catch(() => { $('#sub').classList.remove('voicing'); S.rig?.talking(false); });"),
    ("$('#opt-camera').onclick = () => {",
     "$('#opt-mix').onclick = () => { S.mix = !S.mix; $('#opt-mix').setAttribute('aria-pressed', String(S.mix)); try { localStorage.setItem('vnp_mix', S.mix ? '1' : '0'); } catch { /* ignore */ } };\n$('#opt-camera').onclick = () => {"),
    ("try { S.voice = localStorage.getItem('vnp_voice') !== '0'; S.camera = localStorage.getItem('vnp_camera') !== '0';",
     "try { S.voice = localStorage.getItem('vnp_voice') !== '0'; S.camera = localStorage.getItem('vnp_camera') !== '0'; S.mix = localStorage.getItem('vnp_mix') !== '0'; $('#opt-mix').setAttribute('aria-pressed', String(S.mix));"),
])
print('patched voices.mjs, index.html, app.js')
