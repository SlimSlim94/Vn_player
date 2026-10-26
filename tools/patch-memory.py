"""2026-10-26: the memory stack (Qvink summaries, Memory Books chapters, VectFox events) runs inside the engine tab, where
nobody can see it. This gives the player a way to look at it and to repair it: GET /api/memory reports what each layer
has done for the open chat; POST /api/memory {op:'prompt', text} rewrites Qvink's summary prompt (the live setting AND
the saved profile, since Qvink reloads the profile on every chat change); and /qm-summarize joins the slash whitelist so
a message's summary can be redone (progress bar off: the headless tab has nobody to show it to).
   python tools/patch-memory.py"""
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
    ("""        if (!/^\\/(profile|continue|del|swipes-swipe|impersonate|think|trigger)\\b/.test(c)) return 'refused';""",
     """        if (!/^\\/(profile|continue|del|swipes-swipe|impersonate|think|trigger|qm-summarize)\\b/.test(c)) return 'refused';
        if (/^\\/qm-summarize\\b/.test(c) && !/show_progress=/.test(c)) return this.slash(c.replace(/^\\/qm-summarize\\b/, '/qm-summarize show_progress=false'));"""),
    ("""    async stop() {
        return this.page.evaluate(() => { document.querySelector('#mes_stop')?.click(); return 'ok'; });
    }""",
     """    async stop() {
        return this.page.evaluate(() => { document.querySelector('#mes_stop')?.click(); return 'ok'; });
    }

    /** The memory stack in this tab. 'status' reports each layer for the open chat; 'prompt' rewrites Qvink's summary prompt
     *  in the live settings and in the saved profile (Qvink reloads the profile whenever the chat changes). */
    async memory(op = 'status', args = {}) {
        return this.page.evaluate(async ([op, a]) => {
            const ctx = SillyTavern.getContext(); const es = ctx.extensionSettings || {}; const q = es.qvink_memory || {};
            if (op === 'prompt') {
                const text = String(a.text || ''); if (!text.includes('{{message}}')) return { error: 'the prompt must keep {{message}}' };
                q.prompt = text; const prof = q.profiles?.[q.profile]; if (prof) prof.prompt = text;
                ctx.saveSettingsDebounced(); return { result: 'ok', profile: q.profile || null, savedToProfile: !!prof };
            }
            if (op === 'status') {
                const chat = ctx.chat || []; const meta = ctx.chatMetadata || {};
                let summarized = 0, hidden = 0, missing = []; chat.forEach((m, i) => { if (m.is_system) hidden++; if (m.extra?.qvink_memory?.memory) summarized++; else missing.push(i); });   // hidden = replaced in the prompt by its summary / chapter
                const mb = meta.STMemoryBooks || {}; const mbs = es.STMemoryBooks?.moduleSettings || {};
                const vf = es.vectfox || {};
                return { result: {
                    chat: chat.length,
                    qvink: { enabled: q.enabled !== false, auto: !!q.auto_summarize, delay: q.summarization_delay ?? null, summarized, hidden, missing: missing.slice(-20), profile: q.profile || null, prompt: q.prompt || null },
                    memoryBooks: { auto: !!mbs.autoSummaryEnabled, interval: mbs.autoSummaryInterval ?? null, lorebook: meta.world_info || null, highestProcessed: mb.highestMemoryProcessed ?? null,
                        nextAt: (mbs.autoSummaryEnabled && mb.highestMemoryProcessed != null) ? mb.highestMemoryProcessed + (mbs.autoSummaryInterval || 0) : null },
                    vectfox: { enabled: vf.enabled !== false, chats: vf.enabled_chats !== false, store: vf.vector_backend || null, embed: `${vf.embedding_provider || ''}:${vf.embedding_ollama_model || ''}` },
                } };
            }
            return { error: `no op ${op}` };
        }, [String(op), args || {}]);
    }"""),
])

patch(os.path.join(ROOT, 'server.js'), [
    ("""        if (req.method === 'POST' && url.pathname === '/api/slash') { const b = await body(req); return json(res, 200, { result: await engine.slash(b.cmd) }); }""",
     """        if (req.method === 'POST' && url.pathname === '/api/slash') { const b = await body(req); return json(res, 200, { result: await engine.slash(b.cmd) }); }
        if (url.pathname === '/api/memory') { const b = req.method === 'POST' ? await body(req) : {}; return json(res, 200, await engine.memory(b.op || 'status', b.args || {})); }   // the memory stack: status, or {op:'prompt', args:{text}}"""),
])
print('patched engine.mjs, server.js')
