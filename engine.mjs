// The ENGINE: a headless SillyTavern tab driven with Playwright. Everything the story needs from ST (prompt
// assembly, lorebooks, Qvink / Memory Books / VectFox, VN-FX's repair + injections, swipes, saving) keeps running
// in that tab; the player only talks to this wrapper.
import { chromium } from 'playwright';
import fs from 'node:fs';
import YAML from 'yaml';

const SAVE_ROUTES = /\/api\/(?:chats\/(?:group\/)?save|settings\/save|worldinfo\/edit)/;

export class Engine {
    constructor({ st, url, groupId, groupName = '', readonly = false, onEvent = () => {} }) {
        Object.assign(this, { st, url, groupId, groupName, readonly, onEvent, page: null, browser: null, ready: false });   // no 'busy' field: it shadowed busy() below and every Cast draft failed (2026-10-31)
    }

    async start() {
        const cfg = YAML.parse(fs.readFileSync(`${this.st}/config.yaml`, 'utf8'));
        const creds = cfg.basicAuthMode ? { username: String(cfg.basicAuthUser.username), password: String(cfg.basicAuthUser.password) } : undefined;
        this.browser = await chromium.launch({ channel: 'chrome', headless: true });
        const context = await this.browser.newContext({ httpCredentials: creds, ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } });
        // VN-FX reads this flag and keeps only its engine duties (no voices, stage or effects in this tab)
        await context.addInitScript(() => { try { localStorage.setItem('vnfx_engine', '1'); } catch { /* ignore */ } });
        this.page = await context.newPage();
        this.page.on('pageerror', (e) => this.onEvent({ type: 'pageerror', text: String(e.message).slice(0, 300) }));
        this.page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) this.onEvent({ type: 'console', text: m.text().slice(0, 300) }); });
        // the prompt ST sends: its size, so a context overflow is visible (chars/4 is a rough token count)
        this.page.on('request', (r) => { try { if (r.method() === 'POST' && /\/api\/backends\/chat-completions\/generate/.test(r.url())) { const b = r.postData() || ''; let msgs = 0; try { msgs = (JSON.parse(b).messages || []).length; } catch { /* ignore */ } this.onEvent({ type: 'prompt', bytes: b.length, approxTokens: Math.round(b.length / 4), messages: msgs }); } } catch { /* ignore */ } });
        // a failed generation only reaches the tab as "Got response status 500": keep the body, it names the cause (2026-10-28)
        this.page.on('response', async (r) => { try { if (r.status() >= 400 && /\/api\/backends\/|\/api\/openai\//.test(r.url())) this.onEvent({ type: 'http', status: r.status(), url: r.url().replace(/^https?:\/\/[^/]+/, ''), text: (await r.text().catch(() => '')).slice(0, 600) }); } catch { /* ignore */ } });
        if (this.readonly) await this.page.route(SAVE_ROUTES, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
        await this.page.exposeFunction('vnpEvent', (ev) => this.onEvent(ev));
        await this.page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await this.open();
        // VN-FX reloads a tab that runs an outdated copy of itself (its manifest version moved); this tab then woke on
        // ST's welcome screen with no chat, and the player showed two system messages until a restart (2026-11-01).
        // Any later load of the tab opens the group again; the player refreshes on the 'ready' that follows.
        this.page.on('load', () => {
            if (!this.ready || this.reopening) return;
            this.ready = false; this.reopening = true; this.onEvent({ type: 'engine', state: 'reloading' });
            this.open().catch((err) => this.onEvent({ type: 'engine', state: 'failed', text: String(err?.message || err) })).finally(() => { this.reopening = false; });
        });
    }

    async open() {
        await this.page.waitForSelector('#rm_print_characters_block .character_select, #rm_print_characters_block .group_select', { state: 'attached', timeout: 90000 });
        await this.page.waitForTimeout(2500);
        await this.installListeners();
        await this.selectGroup();
        this.ready = true;
        this.onEvent({ type: 'engine', state: 'ready' });
    }

    async installListeners() {
        await this.page.evaluate(() => {
            const ctx = SillyTavern.getContext();
            const { eventSource: es, eventTypes: et } = ctx;
            const send = (ev) => { try { window.vnpEvent(ev); } catch { /* ignore */ } };
            es.on(et.GENERATION_STARTED, (type, _params, dryRun) => { if (dryRun) return; send({ type: 'generation', state: 'started', kind: type }); });   // a dry run (prompts()) builds the prompt only and never ends: not a generation
            es.on(et.STREAM_TOKEN_RECEIVED, (text) => send({ type: 'stream', text: String(text ?? '') }));
            es.on(et.MESSAGE_RECEIVED, (id) => send({ type: 'message', state: 'received', id }));
            es.on(et.CHARACTER_MESSAGE_RENDERED, (id) => send({ type: 'message', state: 'rendered', id }));
            es.on(et.USER_MESSAGE_RENDERED, (id) => send({ type: 'message', state: 'user', id }));
            es.on(et.GENERATION_ENDED, () => send({ type: 'generation', state: 'ended' }));
            es.on(et.GENERATION_STOPPED, () => send({ type: 'generation', state: 'stopped' }));
            es.on(et.MESSAGE_SWIPED, (id) => send({ type: 'message', state: 'swiped', id }));
            es.on(et.MESSAGE_DELETED, () => send({ type: 'message', state: 'deleted' }));
            es.on(et.CHAT_CHANGED, () => send({ type: 'chat', state: 'changed' }));
            // ST's error and warning toasts (an API error, an empty reply) only ever showed in this hidden tab, so a reply that
            // failed looked to the phone like nothing happened (2026-11-01). The server decides which reach the phone.
            const tz = window.toastr;
            if (tz && !tz.vnpWrapped) {
                for (const level of ['error', 'warning']) {
                    const orig = tz[level];
                    tz[level] = function (msg, title, ...rest) {
                        // Group Utilities fails on every reply, harmlessly, and toasts the Error object itself
                        const groupUtils = msg instanceof Error && (/st-group-utils/.test(msg.stack || '') || title === 'An Error Occurred!');
                        const text = String(msg instanceof Error ? msg.message : msg ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
                        if (!groupUtils && text) send({ type: 'toast', level, title: String(title ?? '').replace(/<[^>]+>/g, ' ').trim(), text: text.slice(0, 400) });
                        return orig.call(this, msg, title, ...rest);
                    };
                }
                tz.vnpWrapped = true;
            }
        });
    }

    async selectGroup() {
        if (!this.groupId) return;
        const clicked = await this.page.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, `.group_select[grid="${this.groupId}"]`);
        if (!clicked) {   // the list is lazy on a fresh load: open the group by name through ST's own command
            const name = this.groupName || (await this.page.evaluate((id) => SillyTavern.getContext().groups?.find((g) => g.id === id)?.name, this.groupId));
            if (!name) throw new Error(`group ${this.groupId} unknown to ST`);
            await this.page.evaluate(async (n) => { const ctx = SillyTavern.getContext(); await ctx.executeSlashCommandsWithOptions(`/go ${n}`); }, name);
        }
        // the welcome screen has messages of its own: wait for the group itself (a reopen after a reload starts there)
        await this.page.waitForFunction((id) => SillyTavern.getContext().groupId === id && document.querySelectorAll('#chat .mes').length > 0, this.groupId, { timeout: 60000 });
        await this.page.waitForTimeout(1500);
    }

    /** The whole chat as the player needs it (raw message text: the player parses the VN markup itself). */
    async state() {
        return this.page.evaluate(() => {
            const ctx = SillyTavern.getContext();
            const group = ctx.groups?.find((g) => g.id === ctx.groupId);
            const cm = ctx.extensionSettings?.connectionManager;
            const profile = cm?.profiles?.find((p) => p.id === cm.selectedProfile)?.name ?? null;
            return {
                chatId: ctx.chatId, groupName: group?.name ?? ctx.name2, user: ctx.name1, profile,
                profiles: (cm?.profiles || []).map((p) => p.name),
                members: (group?.members || []).map((a) => ctx.characters?.find((c) => c.avatar === a)?.name).filter(Boolean),
                cast: (group?.members || []).map((a) => ({ name: ctx.characters?.find((c) => c.avatar === a)?.name, avatar: a, muted: (group.disabled_members || []).includes(a) })).filter((c) => c.name),
                recall: String(ctx.extensionPrompts?.['3_vectfox']?.value || ''),   // what VectFox recalled for the latest turn
                vnfx: (() => { const v = ctx.extensionSettings?.vn_reaction_fx || {}; return { userOutfit: v.userOutfit || 'auto', userHood: v.userHood || 'auto', momoOutfit: v.momoOutfit || 'auto', outfitPins: v.outfitPins || {}, momoHeroLook: v.momoHeroLook || '', seanHeroLook: v.seanHeroLook || '' }; })(),   // the outfit pins the ST stage honours
                // VN-FX's bookkeeping (the engine tab keeps it current): episodes, inner-thought notes, injuries, minds, milestones, offscreen moves
                story: (() => { const md = ctx.chatMetadata || {}; const pick = (k) => md[k] ?? null; return { episodes: pick('vnfx_episodes')?.list ?? null, inner: pick('vnfx_inner')?.list ?? null, injuries: pick('vnfx_injuries')?.hist ?? null, damage: pick('vnfx_pix_dmg'), minds: pick('vnfx_minds'), milestones: pick('vnfx_milestones'), offscreen: pick('vnfx_offscreen') }; })(),
                generating: !!document.querySelector('#mes_stop:not([style*="display: none"])') && $('#mes_stop').is(':visible'),
                messages: (ctx.chat || []).map((m, i) => ({
                    i, is_user: !!m.is_user, is_system: !!m.is_system, name: m.name, mes: m.mes ?? '',
                    swipe_id: m.swipe_id ?? 0, swipes: Array.isArray(m.swipes) ? m.swipes.length : 1, date: m.send_date ?? null,
                    // HeroNet only (2026-11-01: the user dropped the texts); a message carries its feed when the feed moved there
                    phone: m.extra?.vnfx_phone?.feed && !m.extra.vnfx_phone.quiet ? { feed: m.extra.vnfx_phone.feed, at: m.extra.vnfx_phone.at || '', mode: m.extra.vnfx_phone.mode || '' } : null,
                    image: m.extra?.image || null,
                })),
            };
        });
    }

    /** Just the last message (the voice pre-render and the push notices need no more). */
    async lastMessage() {
        return this.page.evaluate(() => { const ctx = SillyTavern.getContext(); const chat = ctx.chat || []; const i = chat.length - 1; const m = chat[i]; return m ? { i, is_user: !!m.is_user, name: m.name, mes: m.mes ?? '', swipe_id: m.swipe_id ?? 0 } : null; });
    }

    async send(text) {
        return this.page.evaluate((t) => {
            const ta = document.querySelector('#send_textarea'); if (!ta) return 'no textarea';
            ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true }));
            document.querySelector('#send_but')?.click();
            return 'sent';
        }, String(text));
    }

    async swipe(dir) {
        return this.page.evaluate((d) => { const b = document.querySelector(`.last_mes .swipe_${d === 'left' ? 'left' : 'right'}`); if (!b) return 'no swipe button'; b.click(); return 'ok'; }, dir);
    }

    async regenerate() {
        // a regenerate is a NEW TAKE of the last reply (2026-10-28, user: the old take must stay reachable): ST's /regenerate
        // deletes the reply and writes a fresh one in a group chat, so this jumps to the last take and swipes right, which
        // makes ST write another take and keeps every earlier one
        return this.page.evaluate(async () => {
            const ctx = SillyTavern.getContext(); const i = ctx.chat.length - 1; const m = ctx.chat[i];
            if (!m || m.is_user) { ctx.executeSlashCommandsWithOptions('/trigger await=false'); return 'no reply yet: writing one'; }
            const n = Array.isArray(m.swipes) ? m.swipes.length : 1;
            for (let k = 0; k < 40 && (m.swipe_id ?? 0) < n - 1; k++) { document.querySelector('.last_mes .swipe_right')?.click(); await new Promise((r) => setTimeout(r, 250)); }
            const b = document.querySelector('.last_mes .swipe_right'); if (!b) return 'no swipe button'; b.click(); return 'new take';
        });
    }

    /** Edit any message in place (all of ST's listeners hear it, and the chat is saved). */
    async edit(i, text) {
        return this.page.evaluate(async ([i, text]) => {
            const ctx = SillyTavern.getContext(); const m = ctx.chat?.[i]; if (!m) return 'no message';
            m.mes = text; if (Array.isArray(m.swipes) && m.swipe_id != null && m.swipes[m.swipe_id] != null) m.swipes[m.swipe_id] = text;
            await ctx.eventSource.emit(ctx.eventTypes.MESSAGE_EDITED, i); ctx.updateMessageBlock(i, m); await ctx.eventSource.emit(ctx.eventTypes.MESSAGE_UPDATED, i); await ctx.saveChat();
            return 'ok';
        }, [Number(i), String(text)]);
    }

    /** Delete one message by index through ST's own deleteMessage (no confirm dialog), which renumbers the chat and saves. */
    async remove(i) {
        return this.page.evaluate(async (i) => {
            const ctx = SillyTavern.getContext(); if (!ctx.chat?.[i]) return 'no message';
            if (typeof ctx.deleteMessage !== 'function') return 'no deleteMessage in this ST';
            const n = ctx.chat.length; await ctx.deleteMessage(i, undefined, false);
            if (ctx.chat.length === n) {   // ST's deleteMessage returns early when the message block is not rendered (old, hidden): splice it ourselves and reload the chat view
                ctx.chat.splice(i, 1); await ctx.saveChat(); if (typeof ctx.reloadCurrentChat === 'function') await ctx.reloadCurrentChat();
                return 'ok';
            }
            await ctx.saveChat();
            return 'ok';
        }, Number(i));
    }

    /** Attach an image (data URL) to the next message the way ST's own paperclip does. */
    async attach(dataUrl, name = 'image.png') {
        return this.page.evaluate(async ([dataUrl, name]) => {
            const input = document.querySelector('#file_form_input'); if (!input) return 'no file input';
            const blob = await (await fetch(dataUrl)).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], name, { type: blob.type || 'image/png' }));
            input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
            return 'attached';
        }, [dataUrl, name]);
    }

    /** Let the writer draft the user's line: ST's /impersonate fills its own box; the text comes back and the box is cleared. */
    async impersonate(hint = '') {
        return this.page.evaluate(async (hint) => {
            const ctx = SillyTavern.getContext();
            await ctx.executeSlashCommandsWithOptions('/impersonate ' + hint);
            const ta = document.querySelector('#send_textarea'); const text = ta?.value || '';
            if (ta) { ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); }
            return text;
        }, String(hint || ''));
    }

    /** Mute / unmute a group member (ST's own group edit route). */
    async mute(name, on) {
        return this.page.evaluate(async ([name, on]) => {
            const ctx = SillyTavern.getContext(); const g = ctx.groups?.find((x) => x.id === ctx.groupId); if (!g) return 'no group';
            const ch = ctx.characters?.find((c) => c.name === name && g.members.includes(c.avatar)); if (!ch) return 'no member';
            g.disabled_members = (g.disabled_members || []).filter((a) => a !== ch.avatar); if (on) g.disabled_members.push(ch.avatar);
            const r = await fetch('/api/groups/edit', { method: 'POST', headers: ctx.getRequestHeaders(), body: JSON.stringify(g) });
            return r.ok ? 'ok' : 'save failed ' + r.status;
        }, [String(name), !!on]);
    }

    /** A whitelisted slash command run by ST itself (profile switch, continue, delete, inner-thought notes, force a speaker). */
    /** Guided Generations without its popups: the extension's own prompt, role and depth (from its settings) go in as an
     *  ephemeral /inject, then the reply is triggered (member = who answers), the last reply regenerated, or continued. */
    async guided(kind, text, member = '') {
        return this.page.evaluate(async ({ kind, text, member }) => {
            const ctx = SillyTavern.getContext(); const gg = ctx.extensionSettings?.['GuidedGenerations-Extension'] || {};
            const clean = String(text || '').replace(/\|/g, '/').replace(/[{}]/g, '').trim(); if (!clean) return 'empty';
            const tpl = kind === 'continue' ? (gg.promptGuidedContinue || '[Continue the story based on the following input: {{input}}]') : kind === 'regen' ? (gg.promptGuidedSwipe || '[Take the following into special consideration for your next message: {{input}}]') : (gg.promptGuidedResponse || '[Take the following into special consideration for your next message: {{input}}]');
            const prompt = String(tpl).replace('{{input}}', clean); const depth = Number(kind === 'regen' ? gg.depthPromptGuidedSwipe : gg.depthPromptGuidedResponse) || 0; const role = gg.injectionEndRole || 'system';
            await ctx.executeSlashCommandsWithOptions(`/inject id=instruct position=chat ephemeral=true scan=true depth=${depth} role=${role} ${prompt}`);
            if (kind === 'continue' && !ctx.chat?.[ctx.chat.length - 1]?.is_user) { ctx.executeSlashCommandsWithOptions('/continue').catch(() => {}); return 'continue'; }   // continuing your own line would write the reply into it; a reply is triggered instead
            // a redo is a NEW TAKE, like regenerate() (2026-10-29): ST's #option_regenerate deletes every take of the reply in a group chat
            if (kind === 'regen') {
                const m = ctx.chat?.[ctx.chat.length - 1];
                if (!m || m.is_user) { ctx.executeSlashCommandsWithOptions('/trigger await=true').catch(() => {}); return 'no reply yet: writing one'; }
                const n = Array.isArray(m.swipes) ? m.swipes.length : 1;
                for (let k = 0; k < 40 && (m.swipe_id ?? 0) < n - 1; k++) { document.querySelector('.last_mes .swipe_right')?.click(); await new Promise((r) => setTimeout(r, 250)); }
                const b = document.querySelector('.last_mes .swipe_right'); if (!b) return 'no swipe button'; b.click(); return 'new take';
            }
            const who = String(member || '').replace(/[|{}]/g, '').trim();
            ctx.executeSlashCommandsWithOptions(who ? `/trigger await=true ${who}` : '/trigger await=true').catch(() => {});
            return who ? `triggered ${who}` : 'triggered';
        }, { kind: String(kind || 'response'), text: String(text || ''), member: String(member || '') });
    }

    /** A new swipe of the last reply (ST's swipe-right on the last message: generates when at the end of the swipes, keeps
     *  the current take as the previous swipe). '/swipes-swipe' does not exist in this ST build (2026-10-27). */
    async slash(cmd) {
        const c = String(cmd || '').trim();
        if (!/^\/(profile|continue|del|swipes-swipe|impersonate|think|trigger|qm-summarize)\b/.test(c)) return 'refused';
        if (/^\/qm-summarize\b/.test(c) && !/show_progress=/.test(c)) return this.slash(c.replace(/^\/qm-summarize\b/, '/qm-summarize show_progress=false'));
        // "continue" on your own line makes ST write the reply INTO your message (it did, 2026-10-26); a reply is what is wanted
        if (/^\/continue\b/.test(c)) { const last = await this.lastMessage().catch(() => null); if (last?.is_user) { await this.slash('/trigger await=true'); return 'triggered instead'; } }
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

    /** VN-FX's bridge in the engine tab (window.vnfxApi): Plot Muse, Scene Moves, relations, injuries, the phone. */
    async api(fn, args = []) {
        return this.page.evaluate(async ([fn, args]) => {
            const f = window.vnfxApi?.[fn]; if (!f) return { error: `no api ${fn}` };
            try { return { result: await f(...(Array.isArray(args) ? args : [])) }; } catch (e) { return { error: String(e?.message || e) }; }
        }, [String(fn), args]);
    }

    async stop() {
        return this.page.evaluate(() => { document.querySelector('#mes_stop')?.click(); return 'ok'; });
    }

    /** The last n prompts as sent (ST's itemized prompts for the open chat: the exact messages[] each reply was generated
     *  from), for cache diagnostics (2026-10-30: which message changes between turns and breaks the prefix). */
    async prompts(n = 2, { dry = false } = {}) {
        return this.page.evaluate(async ([n, dry]) => {
            const ctx = SillyTavern.getContext();
            const text = (c) => typeof c === 'string' ? c : JSON.stringify(c ?? '');
            const pack = (msgs) => msgs.map((m) => ({ role: m.role, name: m.name, content: text(m.content) }));
            if (dry) {   // the prompt the NEXT reply would get, assembled by ST without sending (itemized prompts live in the tab's memory and go with a restart)
                const ready = new Promise((res) => ctx.eventSource.once(ctx.eventTypes.CHAT_COMPLETION_PROMPT_READY, (d) => res(d)));
                await ctx.generate('normal', {}, true);
                const d = await Promise.race([ready, new Promise((res) => setTimeout(() => res(null), 60000))]);
                return d?.chat ? { result: [{ mesId: -1, dry: true, messages: pack(d.chat) }] } : { error: 'dry run gave no prompt' };
            }
            const list = (ctx.itemizedPrompts || []).slice().sort((a, b) => Number(a.mesId) - Number(b.mesId)).slice(-n);
            return { result: list.map((p) => ({ mesId: Number(p.mesId), model: p.modelUsed || null, messages: Array.isArray(p.rawPrompt) ? pack(p.rawPrompt) : null })) };
        }, [Number(n) || 2, !!dry]);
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
    }

    /** Lorebooks, through ST's own cache so the tab and the file agree. 'list' names the books (and a book's entries with
     *  {book}); 'get' {book, uid} returns one entry; 'append' {book, uid, text, before?} adds text to an entry's content and
     *  saves (2026-10-28: the player's way to file an author's note the writer must remember, e.g. into "Author's Secrets"). */
    async lore(op = 'list', args = {}) {
        return this.page.evaluate(async ([op, a]) => {
            const ctx = SillyTavern.getContext();
            const names = ctx.getWorldInfoNames ? ctx.getWorldInfoNames() : [];
            const groupOf = () => (ctx.groups || []).find((g) => String(g.id) === String(ctx.groupId));
            const membersOf = () => { const g = groupOf(); return g ? g.members.map((av) => (ctx.characters || []).find((c) => c.avatar === av)).filter(Boolean) : [ctx.characters?.[ctx.characterId]].filter(Boolean); };
            if (op === 'list' && !a.book) return { result: { books: names, chatBook: ctx.chatMetadata?.world_info || null, characterBooks: Object.fromEntries(membersOf().map((c) => [c.name, c?.data?.extensions?.world || null])) } };
            // 'secrets' / 'secret': the Author's Secrets entry (found by its title in any book), read or appended to, so the
            // player needs no book name or uid
            if (op === 'secrets' || op === 'secret') {
                // the books this chat actually uses first (the group members' own books, then the chat book), then the rest
                // minus archives: the Run 1 archive carries an older copy of the same entry
                const wi = await import('/scripts/world-info.js').catch(() => null); const global = wi?.selected_world_info || wi?.world_info?.globalSelect || [];   // the globally active books (the story bible lives there)
                const bound = [...membersOf().map((c) => c?.data?.extensions?.world).filter(Boolean), ctx.chatMetadata?.world_info, ...global].filter((n) => n && names.includes(n));
                const order = [...new Set([...bound, ...names.filter((n) => !/archive|branch/i.test(n))])];
                for (const n of order) {
                    const d = await ctx.loadWorldInfo(n).catch(() => null); const e = Object.values(d?.entries || {}).find((x) => !x.disable && /author.?s secrets/i.test(x.comment || ''));
                    if (e) { a = { ...a, book: n, uid: e.uid, before: a.before ?? '(Add your own the same way' }; op = op === 'secrets' ? 'get' : 'append'; break; }
                }
                if (!a.uid) return { error: 'no "Author\'s Secrets" entry in any lorebook' };
            }
            const book = String(a.book || ''); if (!names.includes(book)) return { error: `no lorebook "${book}"` };
            const data = await ctx.loadWorldInfo(book); if (!data?.entries) return { error: `could not load "${book}"` };
            const brief = (e) => ({ book, uid: e.uid, comment: e.comment, constant: !!e.constant, disable: !!e.disable, keys: e.key || [], length: String(e.content || '').length });
            if (op === 'list') return { result: { book, entries: Object.values(data.entries).map(brief) } };
            // 'upsert': the entry titled a.comment (created from a.template's shape, else any keyed entry) gets a.keys / a.content / a.disable (2026-10-29: the Cast sheet's development notes)
            if (op === 'upsert') {
                const comment = String(a.comment || '').trim(); if (!comment) return { error: 'comment' };
                let e = Object.values(data.entries).find((x) => String(x.comment || '').trim() === comment);
                if (!e) {
                    const tpl = data.entries[String(a.template ?? '')] || Object.values(data.entries).find((x) => !x.constant && (x.key || []).length) || Object.values(data.entries)[0] || {};
                    const uid = Math.max(-1, ...Object.values(data.entries).map((x) => Number(x.uid) || 0)) + 1;
                    e = { ...tpl, uid, displayIndex: uid, comment, constant: false, selective: true, vectorized: false, group: '', sticky: 0, cooldown: 0, delay: 0, keysecondary: [] };
                    data.entries[String(uid)] = e;
                }
                if (Array.isArray(a.keys)) e.key = a.keys.map(String); if (a.content != null) e.content = String(a.content); if (a.disable != null) e.disable = !!a.disable; if (a.order != null) e.order = Number(a.order);
                await ctx.saveWorldInfo(book, data, true);
                return { result: 'saved', ...brief(e) };
            }
            const e = data.entries[String(a.uid)]; if (!e) return { error: `no entry ${a.uid} in "${book}"` };
            if (op === 'get') return { result: { ...brief(e), content: e.content } };
            if (op === 'append') {
                const text = String(a.text || '').replace(/\r\n/g, '\n').trim(); if (!text) return { error: 'empty text' };
                if (e.content.includes(text)) return { result: 'already there', ...brief(e) };
                const marker = a.before ? e.content.lastIndexOf(String(a.before)) : -1;   // insert before a trailing line (e.g. the "(Add your own...)" footer) when it is there
                e.content = marker >= 0 ? `${e.content.slice(0, marker).trimEnd()}\n\n${text}\n\n${e.content.slice(marker)}` : `${e.content.trimEnd()}\n\n${text}\n`;
                await ctx.saveWorldInfo(book, data, true);
                return { result: 'saved', ...brief(e), content: e.content };
            }
            return { error: `no op ${op}` };
        }, [String(op), args || {}]);
    }

    /** Is ST writing right now (the stop button is up)? Cheap: no chat copy. */
    async busy() { return this.page.evaluate(() => { const b = document.querySelector('#mes_stop'); return !!b && window.$(b).is(':visible'); }); }

    /** The group members' character cards (description / personality / scenario), for the Cast sheet's base cards. */
    async cards() {
        return this.page.evaluate(() => {
            const ctx = SillyTavern.getContext(); const g = (ctx.groups || []).find((x) => String(x.id) === String(ctx.groupId));
            const chars = g ? g.members.map((av) => (ctx.characters || []).find((c) => c.avatar === av)).filter(Boolean) : [ctx.characters?.[ctx.characterId]].filter(Boolean);
            return chars.map((c) => ({ name: c.name, description: c.description || '', personality: c.personality || '', scenario: c.scenario || '', book: c?.data?.extensions?.world || null }));
        });
    }

    /** One raw generation on the current connection (no chat change): a system prompt and a user prompt in, text out.
     *  Used by the Cast sheet to draft development notes; the caller checks busy() first so it never overlaps a reply. */
    async generate({ system = '', prompt = '', length = 12000 } = {}) {
        return this.page.evaluate(async ([system, prompt, length]) => {
            const ctx = SillyTavern.getContext();
            try { const text = await ctx.generateRaw({ prompt, systemPrompt: system, responseLength: length, trimNames: false }); return { result: String(text || '') }; }
            catch (e) { return { error: String(e?.message || e) }; }
        }, [String(system), String(prompt), Number(length) || 12000]);
    }

    async close() { try { await this.browser?.close(); } catch { /* ignore */ } }
}
