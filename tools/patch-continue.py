"""2026-10-26: a "continue" on the user's own line made ST write the whole reply INTO that message (#254 of Rajin Boom).
The engine now triggers a reply instead when the last message is the user's; a split call repairs such a message; and
the voice renderer stops sending Breeze the middle dot it rejects (the HERO COSTUME card 500'd on "·", not on 雷迅).
   python tools/patch-continue.py"""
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
    ("            if (kind === 'continue') { ctx.executeSlashCommandsWithOptions('/continue').catch(() => {}); return 'continue'; }",
     "            if (kind === 'continue' && !ctx.chat?.[ctx.chat.length - 1]?.is_user) { ctx.executeSlashCommandsWithOptions('/continue').catch(() => {}); return 'continue'; }   // continuing your own line would write the reply into it; a reply is triggered instead"),
    ("""        if (!/^\\/(profile|continue|del|swipes-swipe|impersonate|think|trigger)\\b/.test(c)) return 'refused';
        return this.page.evaluate(async (x) => { const r = await SillyTavern.getContext().executeSlashCommandsWithOptions(x); return r?.pipe ?? 'ok'; }, c);
    }
""",
     """        if (!/^\\/(profile|continue|del|swipes-swipe|impersonate|think|trigger)\\b/.test(c)) return 'refused';
        // "continue" on your own line makes ST write the reply INTO your message (it did, 2026-10-26); a reply is what is wanted
        if (/^\\/continue\\b/.test(c)) { const last = await this.lastMessage().catch(() => null); if (last?.is_user) { await this.slash('/trigger await=true'); return 'triggered instead'; } }
        return this.page.evaluate(async (x) => { const r = await SillyTavern.getContext().executeSlashCommandsWithOptions(x); return r?.pipe ?? 'ok'; }, c);
    }

    /** Split a message at a character offset: the head stays, the tail becomes a new message by the writer right after it
     *  (the identity of the last non-user message before it). Repairs a reply that was continued into the user's own line. */
    async split(i, keep) {
        return this.page.evaluate(async ([i, keep]) => {
            const ctx = SillyTavern.getContext(); const chat = ctx.chat; const m = chat?.[i]; if (!m) return 'no message';
            const full = String(m.mes || ''); const head = full.slice(0, keep).trimEnd(); const tail = full.slice(keep).trim(); if (!head || !tail) return 'bad split';
            let src = null; for (let j = i - 1; j >= 0; j--) { if (!chat[j].is_user && !chat[j].is_system) { src = chat[j]; break; } }
            const now = typeof ctx.humanizedDateTime === 'function' ? ctx.humanizedDateTime() : new Date().toISOString();
            m.mes = head; if (Array.isArray(m.swipes) && m.swipe_id != null && m.swipes[m.swipe_id] != null) m.swipes[m.swipe_id] = head;
            const nm = { name: src?.name || 'Narrator', is_user: false, is_system: false, send_date: now, mes: tail, extra: {}, swipe_id: 0, swipes: [tail], swipe_info: [{ send_date: now, gen_started: now, gen_finished: now, extra: {} }] };
            if (src?.force_avatar) nm.force_avatar = src.force_avatar; if (src?.original_avatar) nm.original_avatar = src.original_avatar;
            chat.splice(i + 1, 0, nm);
            await ctx.saveChat(); await ctx.reloadCurrentChat();
            return `ok: #${i} keeps ${head.length} chars, #${i + 1} is ${nm.name}'s (${tail.length} chars)`;
        }, [Number(i), Number(keep)]);
    }
"""),
])

patch(os.path.join(ROOT, 'server.js'), [
    ("        if (req.method === 'POST' && url.pathname === '/api/edit') { const b = await body(req); return json(res, 200, { result: await engine.edit(b.i, b.text) }); }\n",
     "        if (req.method === 'POST' && url.pathname === '/api/edit') { const b = await body(req); return json(res, 200, { result: await engine.edit(b.i, b.text) }); }\n"
     "        if (req.method === 'POST' && url.pathname === '/api/split') { const b = await body(req); return json(res, 200, { result: await engine.split(b.i, b.keep) }); }   // the tail of message i (from char `keep`) becomes the writer's own message\n"),
])

patch(os.path.join(ROOT, 'voices.mjs'), [
    ("        let text = plain(page.text); if (!text) throw new Error('empty');\n",
     "        let text = plain(page.text); if (!text) throw new Error('empty');\n"
     "        // Breeze answers 500 to a middle dot (\"HERO COSTUME · FIRST FIELD USE\"), and a card's row separators are read as sentence breaks\n"
     "        text = text.replace(/\\s*\\|\\|\\s*/g, '. ').replace(/\\s*[·•]\\s*/g, ', ').replace(/([.!?])\\s*\\.\\s/g, '$1 ').replace(/\\s+/g, ' ').trim();\n"),
])

D = os.path.join(ROOT, 'DESIGN.md')
patch(D, [
    ("- A row of 34px round buttons across the top of the stage, directly under the scene line of the top bar (`.dock-btn[data-tool]`, emoji inside `<span>`, a count in `.dock-badge`), left/right 8px, top 8px, frosted (`backdrop-filter: blur(6px)`, 42% ink, 78% opacity). Six seconds after the last touch the buttons fade out and a single ⋯ pill stays at the left (`#dock.idle`, `#dock-tab`); any touch on the stage or the pill wakes them.",
     "- A frosted 10-column bar across the top of the stage, directly under the scene line of the top bar (Argon's \"director rail\", 2026-10-26: `.dock-btn[data-tool]` with the emoji in `<span>` and a 7.8px caption from `::after`, a count in `.dock-badge`, the open tool lit with `.on`), left/right 8px, 44px tall (measured on a 412px phone: top bar ends at 81px, the rail spans 87–131px). Eight seconds after the last touch, and never while a sheet is open, the buttons fade out and a `⋯ TOOLS` capsule stays at the left (`#dock.idle`, `#dock-tab`); any touch on the stage or the capsule wakes them."),
])
print('patched engine.mjs, server.js, voices.mjs, DESIGN.md')
