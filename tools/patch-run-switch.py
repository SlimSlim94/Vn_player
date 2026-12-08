"""Run switch (2026-11-08, Run 3): runs.json names each story (its ST group and its writer profile) and which one is active.
- server.js: the active run picks the group (VNP_GROUP still overrides); GET /api/runs; POST /api/run {id} saves the choice
  and exits, and the launcher restarts the player on that run.
- engine.mjs: after opening the group, switch ST to the run's connection profile if it isn't already on it.
- index.html + extras.mjs: a "Story" row in the Player sheet (Run 2 / Run 3) with a confirm.
Keeps each file's line endings; backups <file>.pre-runswitch.bak.   python -I tools/patch-run-switch.py   (from vn-player)"""
import os, shutil, sys

def patch(name, edits, marker):
    raw = open(name, 'rb').read(); crlf = b'\r\n' in raw; s = raw.decode('utf-8').replace('\r\n', '\n')
    if marker in s: print(name, 'already patched'); return
    for old, new in edits:
        n = s.count(old)
        if n != 1: sys.exit(f'{name}: anchor found {n}x: {old[:70]!r}')
        s = s.replace(old, new)
    if not os.path.exists(name + '.pre-runswitch.bak'): shutil.copyfile(name, name + '.pre-runswitch.bak')
    open(name, 'wb').write((s.replace('\n', '\r\n') if crlf else s).encode('utf-8')); print(name, 'patched', 'CRLF' if crlf else 'LF')

patch('server.js', [
    ("const GROUP = process.env.VNP_GROUP || '1792128267185';   // \"Rajin Boom\"",
     "// the story being played (2026-11-08): runs.json names each run's ST group and writer profile; POST /api/run switches\n"
     "const RUNS_FILE = path.join(HERE, 'runs.json');\n"
     "const RUNS = (() => { try { return JSON.parse(fs.readFileSync(RUNS_FILE, 'utf8')); } catch { return { active: 'run2', runs: { run2: { label: 'Run 2', group: '1792128267185', groupName: 'Rajin Boom' } } }; } })();\n"
     "const RUN = RUNS.runs?.[RUNS.active] || {};\n"
     "const GROUP = process.env.VNP_GROUP || RUN.group || '1792128267185';   // Run 2 = \"Rajin Boom\""),
    ("groupId: GROUP, groupName: process.env.VNP_GROUP_NAME || 'Rajin Boom',",
     "groupId: GROUP, groupName: process.env.VNP_GROUP_NAME || (process.env.VNP_GROUP ? '' : RUN.groupName) || 'Rajin Boom', profile: process.env.VNP_GROUP ? '' : (RUN.profile || ''),"),
    ("        if (req.method === 'POST' && url.pathname === '/api/muse/start') {",
     "        if (url.pathname === '/api/runs') return json(res, 200, { active: RUNS.active, runs: Object.fromEntries(Object.entries(RUNS.runs || {}).map(([k, r]) => [k, { label: r.label || k }])) });\n"
     "        if (req.method === 'POST' && url.pathname === '/api/run') {   // switch the story: save, answer, exit; the launcher restarts us on it\n"
     "            const b = await body(req); const id = String(b.id || '');\n"
     "            if (!RUNS.runs?.[id]) return json(res, 400, { error: 'unknown run' });\n"
     "            if (id === RUNS.active) return json(res, 200, { ok: true, same: true });\n"
     "            fs.writeFileSync(RUNS_FILE, JSON.stringify({ ...RUNS, active: id }, null, 2) + '\\n');\n"
     "            json(res, 200, { ok: true, restarting: true }); setTimeout(() => process.exit(0), 400); return;\n"
     "        }\n"
     "        if (req.method === 'POST' && url.pathname === '/api/muse/start') {"),
], 'RUNS_FILE')

patch('engine.mjs', [
    ("    constructor({ st, url, groupId, groupName = '', readonly = false, onEvent = () => {} }) {\n        Object.assign(this, { st, url, groupId, groupName, readonly, onEvent,",
     "    constructor({ st, url, groupId, groupName = '', profile = '', readonly = false, onEvent = () => {} }) {\n        Object.assign(this, { st, url, groupId, groupName, profile, readonly, onEvent,"),
    ("        await this.selectGroup();\n        this.ready = true;",
     "        await this.selectGroup();\n        await this.ensureProfile();\n        this.ready = true;"),
    ("    async selectGroup() {",
     "    /** Each run has its own writer profile (runs.json, 2026-11-08): switch ST to it after opening the run's group. */\n"
     "    async ensureProfile() {\n"
     "        if (!this.profile) return;\n"
     "        try {\n"
     "            const cur = await this.page.evaluate(() => { const cm = SillyTavern.getContext().extensionSettings?.connectionManager; return cm?.profiles?.find((p) => p.id === cm.selectedProfile)?.name ?? ''; });\n"
     "            if (cur === this.profile) return;\n"
     "            await this.page.evaluate(async (n) => { await SillyTavern.getContext().executeSlashCommandsWithOptions(`/profile await=true ${n}`); }, this.profile);\n"
     "            await this.page.waitForTimeout(1500);\n"
     "            this.onEvent({ type: 'engine', state: 'profile', text: this.profile });\n"
     "        } catch (err) { this.onEvent({ type: 'engine', state: 'failed', text: `profile ${this.profile}: ${String(err?.message || err)}` }); }\n"
     "    }\n\n"
     "    async selectGroup() {"),
], 'ensureProfile')

patch(os.path.join('public', 'index.html'), [
    ('  <h3>Writer</h3>\n  <div id="profiles"></div>',
     '  <h3>Story</h3>\n  <div class="row"><span>Which run</span><div class="seg" id="opt-run" role="group" aria-label="Which story"></div></div>\n  <p class="quiet" id="run-note"></p>\n  <h3>Writer</h3>\n  <div id="profiles"></div>'),
], 'opt-run')

patch(os.path.join('public', 'extras.mjs'), [
    ("const $ = ", "// ---- which story (2026-11-08): Run 2 / Run 3, from the server's runs.json; a switch restarts the player on that run ----\n"
     "async function runsRow() {\n"
     "    const seg = document.querySelector('#opt-run'); if (!seg || seg.dataset.ready) return; seg.dataset.ready = '1';\n"
     "    let R; try { R = await (await fetch('/api/runs')).json(); } catch { seg.closest('.row').hidden = true; return; }\n"
     "    const note = document.querySelector('#run-note');\n"
     "    seg.innerHTML = Object.entries(R.runs || {}).map(([k, r]) => `<button type=\"button\" data-run=\"${k}\" class=\"${k === R.active ? 'on' : ''}\">${String(r.label || k).replace(/[<&]/g, '')}</button>`).join('');\n"
     "    seg.addEventListener('click', (e) => {\n"
     "        const b = e.target.closest('[data-run]'); if (!b || b.dataset.run === R.active) return;\n"
     "        const c = document.querySelector('#confirm'); document.querySelector('#confirm-text').textContent = `Switch to ${b.textContent}? The player restarts on that story (about 30 seconds).`; c.hidden = false;\n"
     "        document.querySelector('#confirm-no').onclick = () => { c.hidden = true; };\n"
     "        document.querySelector('#confirm-yes').onclick = async () => {\n"
     "            c.hidden = true; if (note) note.textContent = `Switching to ${b.textContent}…`;\n"
     "            try { await fetch('/api/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.dataset.run }) }); } catch { /* the server exits right after answering */ }\n"
     "            const t0 = Date.now(); const wait = async () => { try { const r = await (await fetch('/api/runs', { cache: 'no-store' })).json(); if (r.active === b.dataset.run) { setTimeout(() => location.reload(), 20000); return; } } catch { /* restarting */ } if (Date.now() - t0 < 120000) setTimeout(wait, 2000); };\n"
     "            setTimeout(wait, 3000);\n"
     "        };\n"
     "    });\n"
     "}\n"
     "document.addEventListener('click', (e) => { if (e.target.closest('#btn-menu')) runsRow(); }, true);\n"
     "setTimeout(runsRow, 1500);\n\n"
     "const $ = "),
], 'runsRow')
