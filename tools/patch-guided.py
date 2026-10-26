"""2026-10-26: Guided Generations' moves in the player (guided response / regenerate / continue through the extension's own
prompts and settings, without its popups) and the navigation gap (Next crosses into the following reply; a Latest chip
whenever you are behind).   python tools/patch-guided.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'engine.mjs'), [
    ("    async slash(cmd) {",
     "    /** Guided Generations without its popups: the extension's own prompt, role and depth (from its settings) go in as an\n"
     "     *  ephemeral /inject, then the reply is triggered (member = who answers), the last reply regenerated, or continued. */\n"
     "    async guided(kind, text, member = '') {\n"
     "        return this.page.evaluate(async ({ kind, text, member }) => {\n"
     "            const ctx = SillyTavern.getContext(); const gg = ctx.extensionSettings?.['GuidedGenerations-Extension'] || {};\n"
     "            const clean = String(text || '').replace(/\\|/g, '/').replace(/[{}]/g, '').trim(); if (!clean) return 'empty';\n"
     "            const tpl = kind === 'continue' ? (gg.promptGuidedContinue || '[Continue the story based on the following input: {{input}}]') : kind === 'regen' ? (gg.promptGuidedSwipe || '[Take the following into special consideration for your next message: {{input}}]') : (gg.promptGuidedResponse || '[Take the following into special consideration for your next message: {{input}}]');\n"
     "            const prompt = String(tpl).replace('{{input}}', clean); const depth = Number(kind === 'regen' ? gg.depthPromptGuidedSwipe : gg.depthPromptGuidedResponse) || 0; const role = gg.injectionEndRole || 'system';\n"
     "            await ctx.executeSlashCommandsWithOptions(`/inject id=instruct position=chat ephemeral=true scan=true depth=${depth} role=${role} ${prompt}`);\n"
     "            if (kind === 'continue') { ctx.executeSlashCommandsWithOptions('/continue').catch(() => {}); return 'continue'; }\n"
     "            if (kind === 'regen') { const b = document.querySelector('#option_regenerate'); if (!b) return 'no regenerate'; b.click(); return 'regenerate'; }\n"
     "            const who = String(member || '').replace(/[|{}]/g, '').trim();\n"
     "            ctx.executeSlashCommandsWithOptions(who ? `/trigger await=true ${who}` : '/trigger await=true').catch(() => {});\n"
     "            return who ? `triggered ${who}` : 'triggered';\n"
     "        }, { kind: String(kind || 'response'), text: String(text || ''), member: String(member || '') });\n"
     "    }\n\n"
     "    async slash(cmd) {"),
])

patch(os.path.join(ROOT, 'server.js'), [
    ("        if (req.method === 'POST' && url.pathname === '/api/slash') {",
     "        if (req.method === 'POST' && url.pathname === '/api/guided') { const b = await body(req); return json(res, 200, { result: await engine.guided(b.kind, b.text, b.member) }); }\n"
     "        if (req.method === 'POST' && url.pathname === '/api/slash') {"),
])

patch(os.path.join(ROOT, 'public', 'index.html'), [
    ("  <form id=\"think-form\" hidden>",
     "  <form id=\"guide-form\" hidden>\n"
     "    <h3>Guide the writer</h3>\n"
     "    <p class=\"quiet\">Your direction is not sent as a line: it reaches the writer as a one-time note (Guided Generations), then the reply is written, redone or continued with it in mind.</p>\n"
     "    <textarea id=\"guide-text\" rows=\"3\" placeholder=\"Direction for the next reply…\" aria-label=\"Direction\"></textarea>\n"
     "    <label class=\"quiet\" for=\"guide-who\">Who answers</label><select id=\"guide-who\" aria-label=\"Who answers\"></select>\n"
     "    <div class=\"row\"><button type=\"button\" class=\"wide\" data-guided=\"response\">Reply with this</button></div>\n"
     "    <div class=\"row\"><button type=\"button\" class=\"wide\" data-guided=\"regen\">Redo the last reply with this</button></div>\n"
     "    <div class=\"row\"><button type=\"button\" class=\"wide\" data-guided=\"continue\">Continue the reply with this</button></div>\n"
     "  </form>\n"
     "  <form id=\"think-form\" hidden>"),
])

patch(os.path.join(ROOT, 'public', 'app.js'), [
    # Next crosses into the following reply; behind the latest, a chip jumps to it
    ("function nextPage() { if (S.page < S.pages.length - 1) show(S.cur, S.page + 1); else if (S.auto) { S.auto = false; renderAuto(); } }",
     "function nextPage() { if (S.page < S.pages.length - 1) show(S.cur, S.page + 1); else if (S.cur < S.messages.length - 1) show(S.cur + 1, 0); else if (S.auto) { S.auto = false; renderAuto(); } }"),
    ("    const m = S.messages[S.cur]; $('#take').textContent = m && !m.is_user ? (m.swipes > 1 ? `Take ${m.swipe_id + 1} / ${m.swipes}` : 'Take 1') : '';",
     "    const m = S.messages[S.cur]; $('#take').textContent = m && !m.is_user ? (m.swipes > 1 ? `Take ${m.swipe_id + 1} / ${m.swipes}` : 'Take 1') : '';\n"
     "    let latest = $('#btn-latest'); if (!latest) { latest = document.createElement('button'); latest.id = 'btn-latest'; latest.className = 'chip'; latest.type = 'button'; latest.textContent = 'Latest ›'; latest.onclick = () => { setMode('play'); show(S.messages.length - 1, 0); }; $('#scrub-row').appendChild(latest); }\n"
     "    latest.hidden = S.cur >= S.messages.length - 1;"),
    # the guided form in the quick sheet
    ("    { id: 'think', label: 'Inner thought',",
     "    { id: 'guided', label: 'Guide the writer', desc: 'Direction for the next reply, a redo of the last one, or a continuation (Guided Generations). Not sent as a line.', ex: 'Have Mirko interrupt before Momo answers', form: 'guided' },\n"
     "    { id: 'think', label: 'Inner thought',"),
    ("    if (q.form === 'think') { $('#think-form').hidden = false; $('#think-who').focus(); return; }",
     "    if (q.form === 'think') { $('#think-form').hidden = false; $('#think-who').focus(); return; }\n"
     "    if (q.form === 'guided') { const f = $('#guide-form'); f.hidden = false; if (!$('#guide-text').value) $('#guide-text').value = $('#input').value.trim(); const sel = $('#guide-who'); const live = (S.castInfo || []).filter((c) => !c.muted).map((c) => c.name); sel.innerHTML = ['<option value=\"\">Whoever the story picks</option>', ...(S.members || []).map((n) => `<option value=\"${esc(n)}\"${live.length === 1 && live[0] === n ? ' selected' : ''}>${esc(n)}</option>`)].join(''); $('#guide-text').focus(); return; }"),
    ("$('#btn-quick').onclick = () => { $('#think-form').hidden = true; openSheet('#sheet-quick'); };",
     "$('#btn-quick').onclick = () => { $('#think-form').hidden = true; $('#guide-form').hidden = true; openSheet('#sheet-quick'); };\n"
     "$('#guide-form').addEventListener('click', async (e) => {\n"
     "    const b = e.target.closest('[data-guided]'); if (!b) return; const text = $('#guide-text').value.trim(); if (!text) { $('#guide-text').focus(); return; }\n"
     "    if (S.generating) { status('the writer is busy'); setTimeout(() => status(''), 2000); return; }\n"
     "    closeSheets(); status(b.dataset.guided === 'regen' ? 'redoing with your direction' : b.dataset.guided === 'continue' ? 'continuing with your direction' : 'writing with your direction');\n"
     "    const r = await (await post('/api/guided', { kind: b.dataset.guided, text, member: $('#guide-who').value })).json();\n"
     "    if (/^no |empty/.test(String(r.result))) status('guided move failed: ' + r.result); else $('#guide-text').value = '';\n"
     "});"),
])
css = ("\n/* behind the latest reply: a chip on the scrub row jumps forward */\n"
       "#btn-latest { margin-left: auto; height: 24px; padding: 0 10px; border-radius: 12px; font: 600 11.5px/1 var(--caps); letter-spacing: .14em; text-transform: uppercase; color: var(--accent); background: rgba(127, 183, 255, .1); border: 1px solid rgba(127, 183, 255, .35); }\n"
       "#guide-form select { width: 100%; margin: 6px 0 10px; font: 15px var(--sans); color: var(--fg); background: var(--well); border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; }\n"
       "#guide-form textarea { width: 100%; }\n")
with open(os.path.join(ROOT, 'public', 'style.css'), 'a', encoding='utf-8', newline='') as f: f.write(css)
print('patched engine.mjs, server.js, index.html, app.js, style.css')
