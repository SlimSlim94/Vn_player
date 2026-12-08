// The ENGINE: a headless SillyTavern tab driven with Playwright. Everything the story needs from ST (prompt
// assembly, lorebooks, Qvink / Memory Books / VectFox, VN-FX's repair + injections, swipes, saving) keeps running
// in that tab; the player only talks to this wrapper.
import { chromium } from 'playwright';
import fs from 'node:fs';
import YAML from 'yaml';

const SAVE_ROUTES = /\/api\/(?:chats\/(?:group\/)?save|settings\/save|worldinfo\/edit)/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the slash commands the phone may run (2026-11-10 audit #9) ----
// The old whitelist looked at the first word only, so "/del 3 | /delchat", "/profile-create", a second line or "/del 500" all
// went through. Each command now lists the arguments it may carry. The two that take the user's own words (/think notes,
// /impersonate hints) keep them whole with ST's delimiters escaped: a "|" in a thought used to cut the command there.
const BOOL = '(?:true|false|on|off|yes|no)';
const NAME = '(?!\\w+=)[^\\s"|{}\\\\][^"|{}\\\\]{0,79}';   // a profile or member name: no pipe, brace, quote or backslash, not "key=value"
const SLASH = {
    profile: { args: new RegExp(`^(?:(?:await=${BOOL}|timeout=\\d{1,6})(?:\\s+|$))*(?:${NAME})?$`, 'i') },
    continue: { args: new RegExp(`^(?:await=${BOOL})?$`, 'i'), busy: true },
    del: { args: /^[1-3]$/, busy: true },   // the player deletes the last line or two; ST's own /del takes any count
    'swipes-swipe': { args: new RegExp(`^(?:await=${BOOL})?$`, 'i'), busy: true },
    trigger: { args: new RegExp(`^(?:await=${BOOL}(?:\\s+|$))?(?:${NAME})?$`, 'i'), busy: true },
    'qm-summarize': { args: new RegExp(`^(?:show_progress=${BOOL}(?:\\s+|$))?(?:\\d{1,6}(?:-\\d{1,6})?)?$`, 'i') },
    impersonate: { text: true, busy: true },
    think: { text: true },
    addswipe: { text: true, busy: true },   // 2026-11-22: a take written elsewhere (Grok test) added to the last reply
};
/** The user's own words as the free-text argument of an ST slash command: "|" (the command separator) and "{:" (a closure) get
 *  one backslash before them, which ST's parser reads as a literal under loose and strict escaping alike; backslashes the user
 *  typed right before one of them are dropped, since they would pair up with ours. */
export const slashText = (t) => String(t ?? '').replace(/\r\n?/g, '\n').replace(/\\+(?=\||\{:)/g, '').replace(/\||\{:/g, (s) => '\\' + s);
/** Check a slash command from the phone: { ok: true, cmd (as ST should run it), name, busy (refused while ST writes) } or
 *  { ok: false, why }. */
export function checkSlash(raw) {
    const c = String(raw ?? '').trim();
    const m = /^\/([a-z][\w-]*)(?:\s+([\s\S]*))?$/i.exec(c); if (!m) return { ok: false, why: 'not a slash command' };
    const name = m[1].toLowerCase(), rule = SLASH[name], rest = (m[2] || '').trim();
    if (!rule) return { ok: false, why: `/${name} is not allowed` };
    if (rule.text) return { ok: true, name, busy: !!rule.busy, cmd: rest ? `/${name} ${slashText(rest)}` : `/${name}` };
    if (/[\r\n|{}\\]/.test(rest) || !rule.args.test(rest)) return { ok: false, why: `/${name}: those arguments are not allowed` };
    // no progress bar in the hidden tab
    const cmd = name === 'qm-summarize' && !/show_progress=/i.test(rest) ? `/qm-summarize show_progress=false${rest ? ' ' + rest : ''}` : rest ? `/${name} ${rest}` : `/${name}`;
    return { ok: true, name, busy: !!rule.busy, cmd };
}

export class Engine {
    constructor({ st, url, groupId, groupName = '', profile = '', book = '', readonly = false, onEvent = () => {}, mode = null }) {
        Object.assign(this, { st, url, groupId, groupName, profile, book, readonly, onEvent, mode, page: null, browser: null, ready: false, gen: 0 });   // no 'busy' field: it shadowed busy() below and every Cast draft failed (2026-10-31)
    }

    /** Open the SillyTavern tab; resolves once the story is open. Retries with backoff until it works (2026-11-10 audit #29: ST
     *  not up yet when the player started left a server that answered "engine starting" until someone restarted it by hand). */
    async start() { this.stopped = false; return this.relaunch(); }

    relaunch(wait = 0) {
        if (this.launching) return this.launching;
        this.ready = false;
        this.launching = (async () => {
            if (wait) await sleep(wait);
            for (let delay = 5000; !this.stopped; delay = Math.min(delay * 2, 60000)) {
                try { await this.launch(); return; }
                catch (err) { if (this.stopped) return; this.onEvent({ type: 'engine', state: 'failed', text: `${String(err?.message || err).split('\n')[0].slice(0, 300)} (trying again in ${delay / 1000} s)` }); await sleep(delay); }
            }
        })().finally(() => { this.launching = null; });
        return this.launching;
    }

    /** The tab died (crash, closed, browser gone): the engine says so and reopens it, waiting longer each time it dies again soon. */
    lost(why) {
        if (this.stopped || this.launching) return;
        this.ready = false;
        const quick = Date.now() - (this.launchedAt || 0) < 120000;
        this.lostWait = quick ? Math.min((this.lostWait || 2500) * 2, 60000) : 2500;
        this.onEvent({ type: 'engine', state: 'reloading', text: `${why}; reopening in ${Math.round(this.lostWait / 1000)} s` });
        this.relaunch(this.lostWait).catch(() => {});
    }

    async teardown() { const b = this.browser; this.browser = null; this.page = null; if (b) await b.close().catch(() => {}); }

    async launch() {
        const gen = ++this.gen; await this.teardown();   // a handler of an older tab sees gen moved on and stays quiet
        // ST up at all? (any answer counts, a 401 too): while it is starting, the retry says so without a browser started each time
        await fetch(this.url, { signal: AbortSignal.timeout(5000) }).catch((e) => { throw new Error(`SillyTavern is not answering at ${this.url} (${e?.cause?.code || e?.message || e})`); });
        const cfg = YAML.parse(fs.readFileSync(`${this.st}/config.yaml`, 'utf8'));
        const creds = cfg.basicAuthMode ? { username: String(cfg.basicAuthUser.username), password: String(cfg.basicAuthUser.password) } : undefined;
        const browser = this.browser = await chromium.launch({ channel: 'chrome', headless: true });
        browser.on('disconnected', () => { if (gen === this.gen) this.lost('the engine browser closed'); });
        const context = await browser.newContext({ httpCredentials: creds, ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } });
        await context.addInitScript(() => {
            // VN-FX reads this flag and keeps only its engine duties (no voices, stage or effects in this tab)
            try { localStorage.setItem('vnfx_engine', '1'); } catch { /* ignore */ }
            // the one test for "ST is writing" (2026-11-10: busy() and state().generating had drifted apart): its stop button is up
            window.vnpBusy = () => { const b = document.querySelector('#mes_stop'); return !!b && !!window.$ && window.$(b).is(':visible'); };
        });
        const page = this.page = await context.newPage();
        page.on('crash', () => { if (gen === this.gen) this.lost('the SillyTavern tab crashed'); });
        page.on('close', () => { if (gen === this.gen) this.lost('the SillyTavern tab closed'); });
        page.on('pageerror', (e) => this.onEvent({ type: 'pageerror', text: String(e.message).slice(0, 300) }));
        page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) this.onEvent({ type: 'console', text: m.text().slice(0, 300) }); });
        // the prompt ST sends: its size, so a context overflow is visible (chars/4 is a rough token count)
        page.on('request', (r) => { try { if (r.method() === 'POST' && /\/api\/backends\/chat-completions\/generate/.test(r.url())) { const b = r.postData() || ''; let msgs = 0; try { msgs = (JSON.parse(b).messages || []).length; } catch { /* ignore */ } this.onEvent({ type: 'prompt', bytes: b.length, approxTokens: Math.round(b.length / 4), messages: msgs }); } } catch { /* ignore */ } });
        // a failed generation only reaches the tab as "Got response status 500": keep the body, it names the cause (2026-10-28)
        page.on('response', async (r) => { try { if (r.status() >= 400 && /\/api\/backends\/|\/api\/openai\//.test(r.url())) this.onEvent({ type: 'http', status: r.status(), url: r.url().replace(/^https?:\/\/[^/]+/, ''), text: (await r.text().catch(() => '')).slice(0, 600) }); } catch { /* ignore */ } });
        if (this.readonly) await page.route(SAVE_ROUTES, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
        await page.exposeFunction('vnpEvent', (ev) => this.onEvent(ev));
        await page.goto(this.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await this.open();
        this.launchedAt = Date.now();
        // VN-FX reloads a tab that runs an outdated copy of itself (its manifest version moved); this tab then woke on
        // ST's welcome screen with no chat, and the player showed two system messages until a restart (2026-11-01).
        // Any later load of the tab opens the group again; the player refreshes on the 'ready' that follows. A reopen that
        // fails reopens the whole tab (it used to leave the engine "not ready" for good).
        page.on('load', () => {
            if (gen !== this.gen || !this.ready || this.reopening) return;
            this.ready = false; this.reopening = true; this.onEvent({ type: 'engine', state: 'reloading' });
            this.open().catch((err) => { this.reopening = false; this.lost(`reopening the story failed: ${String(err?.message || err).split('\n')[0].slice(0, 200)}`); }).finally(() => { this.reopening = false; });
        });
        // a crash or close event can be missed (it fired mid-launch): look every 30 s
        const watch = setInterval(() => { if (gen !== this.gen) return clearInterval(watch); if (this.ready && (page.isClosed() || !browser.isConnected())) this.lost('the SillyTavern tab is gone'); }, 30000); watch.unref();
    }

    async open() {
        await this.page.waitForSelector('#rm_print_characters_block .character_select, #rm_print_characters_block .group_select', { state: 'attached', timeout: 90000 });
        await this.page.waitForTimeout(2500);
        await this.installListeners();
        await this.selectGroup();
        await this.ensureProfile();
        await this.ensureMode();
        await this.applyDeep();
        await this.applyPick();
        this.ready = true;
        this.onEvent({ type: 'engine', state: 'ready' });
    }

    /** Deep scene (2026-12-07): the phone's toggle. ON = deep-scene.txt injected after the chat (in-chat depth 0, system), so it
     *  overrides the preset's length / narration / hand-back rules for every writer; OFF = the key is emptied. ST keeps
     *  extension prompts only in the tab's memory, so open() re-applies it after every (re)load. */
    async setDeep(text) { this.deep = String(text || ''); if (this.page && !this.page.isClosed()) await this.applyDeep(); }
    async applyDeep() {
        await this.page.evaluate((t) => { const ctx = SillyTavern.getContext(); ctx.setExtensionPrompt('vnp_deep_scene', t, 1, 0, false, 0); }, this.deep || '');
    }

    /** NanoGPT model picker (2026-12-07): pick = { profile, model, ctx, out, effort, wi, wiNormal } from server.js (nanogpt-pick.json).
     *  While that profile is the writer, the tab's live settings get the picked model, its context and reply room, a reasoning level
     *  it takes, and a lorebook budget sized so the rules, cards and recent chat still fit (wi %). Any other writer gets the usual
     *  budget back (wiNormal). Applied now, and again by the tab at the start of every generation: a profile or preset switch
     *  (ensureMode, the NanoGPT re-check) reloads the preset's own numbers, so the last word is always the generation hook's. */
    async setPick(pick) { this.pick = pick || null; return this.applyPick(); }
    async applyPick() {
        if (!this.page || this.page.isClosed()) return 'no page';
        try { return await this.page.evaluate(async (pk) => { window.vnpPick = pk; return window.vnpApplyPick ? window.vnpApplyPick() : 'no hook'; }, this.pick || null); }
        catch (err) { return `error: ${String(err?.message || err)}`; }
    }

    async installListeners() {
        await this.page.evaluate(() => {
            const ctx = SillyTavern.getContext();
            const { eventSource: es, eventTypes: et } = ctx;
            if (!window.vnpApplyPick) {
                const wait = (ms) => new Promise((r) => setTimeout(r, ms));
                window.vnpApplyPick = async () => {
                    const pk = window.vnpPick; if (!pk) return 'no pick';
                    const c = SillyTavern.getContext(); const s = c.chatCompletionSettings;
                    const cm = c.extensionSettings?.connectionManager; const p = cm?.profiles?.find((q) => q.id === cm.selectedProfile);
                    const wiEl = $('#world_info_budget'); const setWi = (v) => { if (Number(wiEl.val()) !== Number(v)) wiEl.val(v).trigger('input'); };
                    if (!p || p.name !== pk.profile) { setWi(pk.wiNormal ?? 50); return 'other writer'; }
                    if (p.model !== pk.model) { p.model = pk.model; c.saveSettingsDebounced(); }   // so the profile re-check (slash) aims at the pick
                    if (s.chat_completion_source !== 'nanogpt') return 'not on NanoGPT yet';
                    if (s.nanogpt_model !== pk.model) {
                        const sel = $('#model_nanogpt_select');   // the list comes from the profile's key and can still be loading
                        for (let i = 0; i < 60 && !Array.from(sel[0]?.options || []).some((o) => o.value === pk.model); i++) await wait(250);
                        sel.val(pk.model).trigger('change'); await wait(300);
                        if (s.nanogpt_model !== pk.model) return `error: ${pk.model} is not in this key's model list`;
                    }
                    s.max_context_unlocked = true; $('#oai_max_context_unlocked').prop('checked', true);
                    const mc = $('#openai_max_context'); if (Number(mc.attr('max')) < pk.ctx) mc.attr('max', 2000000);
                    if (s.openai_max_context !== pk.ctx) mc.val(pk.ctx).trigger('input');
                    if (s.openai_max_tokens !== pk.out) $('#openai_max_tokens').val(pk.out).trigger('input');
                    if (s.reasoning_effort !== pk.effort) { s.reasoning_effort = pk.effort; $('#openai_reasoning_effort').val(pk.effort); c.saveSettingsDebounced(); }
                    setWi(pk.wi);
                    return `ok: ${pk.model} · context ${s.openai_max_context} · reply ${s.openai_max_tokens} · lore ${pk.wi}%`;
                };
                es.on(et.GENERATION_STARTED, async () => { try { await window.vnpApplyPick(); } catch { /* the reply goes out on the preset's numbers */ } });
            }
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

    /** Each run has its own writer profile (runs.json, 2026-11-08): switch ST to it after opening the run's group. */
    async ensureProfile() {
        if (!this.profile) return;
        try {
            const cur = await this.page.evaluate(() => { const cm = SillyTavern.getContext().extensionSettings?.connectionManager; return cm?.profiles?.find((p) => p.id === cm.selectedProfile)?.name ?? ''; });
            if (cur === this.profile) return;
            await this.page.evaluate(async (n) => { await SillyTavern.getContext().executeSlashCommandsWithOptions(`/profile await=false ${n}`); }, this.profile);   // await=true never resolved in the headless tab (2026-11-08)
            await this.page.waitForTimeout(3000);
            this.onEvent({ type: 'engine', state: 'profile', text: this.profile });
        } catch (err) { this.onEvent({ type: 'engine', state: 'failed', text: `profile ${this.profile}: ${String(err?.message || err)}` }); }
    }

    /** Run 4's "Sean is back" switch (runs.json seanToggle, 2026-11-25): the run's persona, locked to the chat, and the preset that
     *  matches the mode: "... Director" while the user directs, the plain preset once Sean is back. mode = { player, persona }. */
    async ensureMode() {
        if (!this.mode) return;
        try {
            const job = this.page.evaluate(async ({ player }) => {   // the persona comes from the chat file (server.js syncPersona)
                const ctx = SillyTavern.getContext(); const run = async (c) => String((await ctx.executeSlashCommandsWithOptions(c))?.pipe ?? '');
                const out = { persona: ctx.name1 };
                const cur = await run('/preset'); let want = cur;
                if (/ - Run 4( Director| Falcon)?$/.test(cur)) want = cur.replace(/ (Director|Falcon)$/, '') + (player === 'Sean' ? '' : player ? ' Falcon' : ' Director');
                if (want !== cur) await run(`/preset ${want}`);
                out.preset = want; return out;
            }, this.mode);
            const r = await Promise.race([job, new Promise((_, no) => setTimeout(() => no(new Error('preset switch timed out')), 20000))]);
            this.onEvent({ type: 'engine', state: 'mode', text: `${this.mode.player === 'Sean' ? 'Sean is back' : this.mode.player ? 'playing ' + this.mode.player : 'director'}: ${r.persona || ''} · ${r.preset}` });
        } catch (err) { this.onEvent({ type: 'engine', state: 'failed', text: `mode: ${String(err?.message || err)}` }); }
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

    /** The whole chat as the player needs it (raw message text: the player parses the VN markup itself). With { since: N } only
     *  messages N.. come back (each keeps its index i), plus total = the chat's length (2026-11-10: the phone fetched the whole
     *  chat up to three times a turn). */
    async state({ since = null } = {}) {
        return this.page.evaluate((since) => {
            const ctx = SillyTavern.getContext();
            const group = ctx.groups?.find((g) => g.id === ctx.groupId);
            const cm = ctx.extensionSettings?.connectionManager;
            const profile = cm?.profiles?.find((p) => p.id === cm.selectedProfile)?.name ?? null;
            const chat = ctx.chat || []; const from = since == null ? 0 : Math.min(since, chat.length);
            return {
                chatId: ctx.chatId, groupName: group?.name ?? ctx.name2, user: ctx.name1, profile,
                profiles: (cm?.profiles || []).map((p) => p.name),
                members: (group?.members || []).map((a) => ctx.characters?.find((c) => c.avatar === a)?.name).filter(Boolean),
                cast: (group?.members || []).map((a) => ({ name: ctx.characters?.find((c) => c.avatar === a)?.name, avatar: a, muted: (group.disabled_members || []).includes(a) })).filter((c) => c.name),
                recall: String(ctx.extensionPrompts?.['3_vectfox']?.value || ''),   // what VectFox recalled for the latest turn
                vnfx: (() => { const run = ctx.chatMetadata?.vnfx_run; const v = run ? { ...(ctx.chatMetadata.vnfx_run_outfits || {}), momoHeroLook: ctx.chatMetadata.vnfx_run_outfits?.momoHeroLook || run.momoHeroLook || '', seanHeroLook: run.seanHeroLook || '' } : (ctx.extensionSettings?.vn_reaction_fx || {}); return {   /* per-run outfits (2026-11-08) */ userOutfit: v.userOutfit || 'auto', userHood: v.userHood || 'auto', momoOutfit: v.momoOutfit || 'auto', outfitPins: v.outfitPins || {}, momoHeroLook: v.momoHeroLook || '', seanHeroLook: v.seanHeroLook || '' }; })(),   // the outfit pins the ST stage honours
                // VN-FX's bookkeeping (the engine tab keeps it current): episodes, inner-thought notes, injuries, minds, milestones, offscreen moves
                story: (() => { const md = ctx.chatMetadata || {}; const pick = (k) => md[k] ?? null; return { episodes: pick('vnfx_episodes')?.list ?? null, inner: pick('vnfx_inner')?.list ?? null, injuries: pick('vnfx_injuries')?.hist ?? null, damage: pick('vnfx_pix_dmg'), minds: pick('vnfx_minds'), milestones: pick('vnfx_milestones'), offscreen: pick('vnfx_offscreen') }; })(),
                generating: !!window.vnpBusy?.(),
                messages: chat.slice(from).map((m, k) => ({
                    i: from + k, is_user: !!m.is_user, is_system: !!m.is_system, name: m.name, mes: m.mes ?? '',
                    swipe_id: m.swipe_id ?? 0, swipes: Array.isArray(m.swipes) ? m.swipes.length : 1, date: m.send_date ?? null,
                    // HeroNet only (2026-11-01: the user dropped the texts); a message carries its feed when the feed moved there
                    phone: m.extra?.vnfx_phone?.feed && !m.extra.vnfx_phone.quiet ? { feed: m.extra.vnfx_phone.feed, at: m.extra.vnfx_phone.at || '', mode: m.extra.vnfx_phone.mode || '' } : null,
                    image: m.extra?.image || null,
                })),
                ...(since == null ? {} : { total: chat.length, since }),
            };
        }, since);
    }

    /** Just the last message (the voice pre-render and the push notices need no more). */
    async lastMessage() {
        return this.page.evaluate(() => { const ctx = SillyTavern.getContext(); const chat = ctx.chat || []; const i = chat.length - 1; const m = chat[i]; return m ? { i, is_user: !!m.is_user, name: m.name, mes: m.mes ?? '', swipe_id: m.swipe_id ?? 0 } : null; });
    }

    /** Send the user's line. "sent" only once ST has taken it (2026-11-10 audit #7: a click ST ignored, busy or not connected,
     *  still answered "sent"): the chat grows by a user message, a reply starts, or ST empties its box, within eight seconds. */
    async send(text) {
        return this.page.evaluate(async (t) => {
            const ta = document.querySelector('#send_textarea'); if (!ta) return 'no textarea';
            const n = (SillyTavern.getContext().chat || []).length;
            ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true }));
            document.querySelector('#send_but')?.click();
            for (let k = 0; k < 32; k++) {
                await new Promise((r) => setTimeout(r, 250));
                const chat = SillyTavern.getContext().chat || [];
                if (chat.slice(n).some((m) => m.is_user) || window.vnpBusy?.() || ta.value !== t) return 'sent';
            }
            // not taken: the line must not wait in ST's box, where a later Continue or send would pick it up
            if (ta.value === t) { ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); }
            return 'not taken: SillyTavern did not start the reply';
        }, String(text).replace(/\r\n?/g, '\n'));   // the box turns CRLF into LF: compare like with like
    }

    /** Show the previous / next take of the last reply (ST's swipe arrows; right on the last take writes a new one).
     *  '/swipes-swipe' does not exist in this ST build (2026-10-27). */
    async swipe(dir) {
        return this.page.evaluate((d) => { const b = document.querySelector(`.last_mes .swipe_${d === 'left' ? 'left' : 'right'}`); if (!b) return 'no swipe button'; b.click(); return 'ok'; }, dir);
    }

    async regenerate() {
        // a regenerate is a NEW TAKE of the last reply (2026-10-28, user: the old take must stay reachable): ST's /regenerate
        // deletes the reply and writes a fresh one in a group chat, so this jumps to the last take and swipes right, which
        // makes ST write another take and keeps every earlier one. Guided's redo comes here too (2026-11-10: it had its own copy).
        return this.page.evaluate(async () => {
            const ctx = SillyTavern.getContext(); const i = ctx.chat.length - 1; const m = ctx.chat[i];
            if (!m || m.is_user) { ctx.executeSlashCommandsWithOptions('/trigger await=false').catch(() => {}); return 'no reply yet: writing one'; }
            const n = Array.isArray(m.swipes) ? m.swipes.length : 1;
            // ST drops a swipe that arrives while the one before it is still animating (2026-11-11: a guided redo sent from take 1
            // of 2 stepped to take 2, and its new-take click landed mid-step, so nothing was written): let each step settle first
            const settle = async () => { for (let k = 0; k < 50 && ctx.swipe?.isAllowed && !ctx.swipe.isAllowed(); k++) await new Promise((r) => setTimeout(r, 100)); };
            for (let k = 0; k < 40 && (m.swipe_id ?? 0) < n - 1; k++) { document.querySelector('.last_mes .swipe_right')?.click(); await new Promise((r) => setTimeout(r, 250)); await settle(); }
            if ((m.swipe_id ?? 0) < n - 1) return 'not started: could not reach the last take';
            await settle(); if (ctx.swipe?.isAllowed && !ctx.swipe.isAllowed()) return 'not started: SillyTavern was still busy';
            const b = document.querySelector('.last_mes .swipe_right'); if (!b) return 'no swipe button'; b.click();
            // "new take" only when ST starts writing or the take count grows (2026-11-10 audit #38: an ignored click said "new take")
            for (let k = 0; k < 24; k++) {
                await new Promise((r) => setTimeout(r, 250));
                const x = SillyTavern.getContext().chat?.[i];
                if (window.vnpBusy?.() || (Array.isArray(x?.swipes) ? x.swipes.length : 1) > n) return 'new take';
            }
            return 'not started: SillyTavern ignored the swipe';
        });
    }

    /** Edit any message in place (all of ST's listeners hear it, and the chat is saved). With swipe given, only while that take
     *  is still the one showing (2026-11-10 audit #4: a take that landed while the editor was open got the old take's text). */
    async edit(i, text, swipe = null) {
        return this.page.evaluate(async ([i, text, swipe]) => {
            const ctx = SillyTavern.getContext(); const m = ctx.chat?.[i]; if (!m) return 'no message';
            if (swipe != null && (m.swipe_id ?? 0) !== swipe) return 'take changed';
            m.mes = text; if (Array.isArray(m.swipes) && m.swipe_id != null && m.swipes[m.swipe_id] != null) m.swipes[m.swipe_id] = text;
            await ctx.eventSource.emit(ctx.eventTypes.MESSAGE_EDITED, i); ctx.updateMessageBlock(i, m); await ctx.eventSource.emit(ctx.eventTypes.MESSAGE_UPDATED, i); await ctx.saveChat();
            return 'ok';
        }, [i, String(text), swipe]);
    }

    /** Delete one message by index through ST's own deleteMessage (no confirm dialog), which renumbers the chat and saves.
     *  last: the phone means the LAST message; if more came meanwhile, nothing is deleted. */
    async remove(i, last = false) {
        return this.page.evaluate(async ([i, last]) => {
            const ctx = SillyTavern.getContext(); if (!ctx.chat?.[i]) return 'no message';
            if (last && i !== ctx.chat.length - 1) return 'chat changed';
            if (typeof ctx.deleteMessage !== 'function') return 'no deleteMessage in this ST';
            const n = ctx.chat.length; await ctx.deleteMessage(i, undefined, false);
            if (ctx.chat.length === n) {   // ST's deleteMessage returns early when the message block is not rendered (old, hidden): splice it ourselves and reload the chat view
                ctx.chat.splice(i, 1); await ctx.saveChat(); if (typeof ctx.reloadCurrentChat === 'function') await ctx.reloadCurrentChat();
                return 'ok';
            }
            await ctx.saveChat();
            return 'ok';
        }, [i, !!last]);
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
        const h = String(hint || '').trim();
        return this.page.evaluate(async (cmd) => {
            const ctx = SillyTavern.getContext();
            await ctx.executeSlashCommandsWithOptions(cmd);
            const ta = document.querySelector('#send_textarea'); const text = ta?.value || '';
            if (ta) { ta.value = ''; ta.dispatchEvent(new Event('input', { bubbles: true })); }
            return text;
        }, h ? `/impersonate ${slashText(h)}` : '/impersonate');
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

    /** Guided Generations without its popups: the extension's own prompt, role and depth (from its settings) go in as an
     *  ephemeral /inject, then the reply is triggered (member = who answers), the last reply regenerated, or continued. */
    async guided(kind, text, member = '') {
        kind = String(kind || 'response');
        const r = await this.page.evaluate(async ({ kind, text }) => {
            const ctx = SillyTavern.getContext(); const gg = ctx.extensionSettings?.['GuidedGenerations-Extension'] || {};
            const clean = String(text || '').replace(/\|/g, '/').replace(/[{}]/g, '').trim(); if (!clean) return 'empty';
            const tpl = kind === 'continue' ? (gg.promptGuidedContinue || '[Continue the story based on the following input: {{input}}]') : kind === 'regen' ? (gg.promptGuidedSwipe || '[Take the following into special consideration for your next message: {{input}}]') : (gg.promptGuidedResponse || '[Take the following into special consideration for your next message: {{input}}]');
            const prompt = String(tpl).replace('{{input}}', clean); const depth = Number(kind === 'regen' ? gg.depthPromptGuidedSwipe : gg.depthPromptGuidedResponse) || 0; const role = gg.injectionEndRole || 'system';
            await ctx.executeSlashCommandsWithOptions(`/inject id=instruct position=chat ephemeral=true scan=true depth=${depth} role=${role} ${prompt}`);
            return 'ok';
        }, { kind, text: String(text || '') });
        if (r !== 'ok') return r;
        if (kind === 'continue') return this.continueOrTrigger();
        // a redo is a NEW TAKE, like regenerate() (2026-10-29): ST's #option_regenerate deletes every take of the reply in a group chat
        if (kind === 'regen') return this.regenerate();
        const who = String(member || '').replace(/[|{}\\\r\n]/g, '').trim();
        await this.page.evaluate((who) => { SillyTavern.getContext().executeSlashCommandsWithOptions(who ? `/trigger await=true ${who}` : '/trigger await=true').catch(() => {}); }, who);
        return who ? `triggered ${who}` : 'triggered';
    }

    /** "Continue", for the slash command and Guided alike (one guard since 2026-11-10; there were two): continuing your own line
     *  makes ST write the reply INTO your message (it did, 2026-10-26), so a reply is triggered instead. Neither waits for it. */
    async continueOrTrigger() {
        return this.page.evaluate(() => {
            const ctx = SillyTavern.getContext(); const last = ctx.chat?.[ctx.chat.length - 1];
            if (last?.is_user) { ctx.executeSlashCommandsWithOptions('/trigger await=false').catch(() => {}); return 'triggered instead'; }
            ctx.executeSlashCommandsWithOptions('/continue').catch(() => {}); return 'continue';
        });
    }

    /** A whitelisted slash command run by ST itself (profile switch, continue, delete, inner-thought notes, force a speaker);
     *  checkSlash() above decides what may pass. */
    async slash(cmd) {
        const chk = checkSlash(cmd); if (!chk.ok) return `refused: ${chk.why}`;
        if (chk.name === 'continue') return this.continueOrTrigger();
        // /profile without await=false waits for the new connection, and that wait never ended in the headless tab (2026-11-08):
        // the answer goes back after 15 s at most while the switch carries on in the tab
        return this.page.evaluate(async ([x, ms]) => {
            const run = SillyTavern.getContext().executeSlashCommandsWithOptions(x).then((r) => (r?.isError ? `error: ${r.errorMessage}` : r?.pipe ?? 'ok'), (e) => `error: ${e?.message || e}`);
            // 2026-12-07: a NanoGPT profile whose key differs from the active one (Kimi K3.1 on the balance key) loses its model on
            // the first switch: ST sets the model while the OLD key's model list is loaded, falls back to that list's first model,
            // and only then rotates to the profile's key. Re-apply the profile once when the model came out wrong.
            if (ms) {
                const want = x.replace(/^\/profile\s+(?:(?:await|timeout)=\S+\s+)*/i, '').trim();
                let tries = 0;
                const check = () => {
                    const ctx = SillyTavern.getContext(); const cm = ctx.extensionSettings?.connectionManager;
                    const p = cm?.profiles?.find((q) => q.id === cm.selectedProfile);
                    if (!p || p.name !== want) { if (++tries < 10) setTimeout(check, 2000); return; }
                    if (p.api === 'nanogpt' && p.model && ctx.chatCompletionSettings?.nanogpt_model !== p.model) {
                        if (tries++ < 3) ctx.executeSlashCommandsWithOptions(`/profile await=false ${p.name}`).finally(() => setTimeout(check, 6000));
                    }
                };
                setTimeout(check, 5000);
            }
            return ms ? Promise.race([run, new Promise((res) => setTimeout(() => res('still switching'), ms))]) : run;
        }, [chk.cmd, chk.name === 'profile' ? 15000 : 0]);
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
        }, [i, keep]);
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
            // the live binding: ST reassigns the array when a chat loads, so ctx.itemizedPrompts can be the stale empty one
            const mod = await import('/scripts/itemized-prompts.js').catch(() => null);
            const list = (mod?.itemizedPrompts || ctx.itemizedPrompts || []).slice().sort((a, b) => Number(a.mesId) - Number(b.mesId)).slice(-n);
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

    /** Lorebooks. Reads go through ST's own cache so the tab and the file agree; writes start from the file itself and count as
     *  saved only when the file, read back, holds them (2026-11-10 audit #6: a failed save answered "saved", and a retry answered
     *  "already there" from the cache). 'list' names the books (and a book's entries with {book}); 'get' {book, uid} returns one
     *  entry; 'append' {book, uid, text, before?} adds text to an entry's content and saves (2026-10-28: the player's way to file
     *  an author's note the writer must remember, e.g. into "Author's Secrets"). */
    async lore(op = 'list', args = {}) {
        return this.page.evaluate(async ([op, a, runBook, readonly]) => {
            const ctx = SillyTavern.getContext();
            const names = ctx.getWorldInfoNames ? ctx.getWorldInfoNames() : [];
            const groupOf = () => (ctx.groups || []).find((g) => String(g.id) === String(ctx.groupId));
            const membersOf = () => { const g = groupOf(); return g ? g.members.map((av) => (ctx.characters || []).find((c) => c.avatar === av)).filter(Boolean) : [ctx.characters?.[ctx.characterId]].filter(Boolean); };
            if (op === 'list' && !a.book) return { result: { books: names, chatBook: ctx.chatMetadata?.world_info || null, characterBooks: Object.fromEntries(membersOf().map((c) => [c.name, c?.data?.extensions?.world || null])) } };
            const wi = await import('/scripts/world-info.js').catch(() => null);
            const fresh = async (n) => { const r = await fetch('/api/worldinfo/get', { method: 'POST', headers: ctx.getRequestHeaders(), body: JSON.stringify({ name: n }), cache: 'no-cache' }); if (!r.ok) throw new Error(`could not read "${n}" (HTTP ${r.status})`); return r.json(); };
            const WRITES = ['append', 'upsert'];
            // 'secrets' / 'secret' (the Author's Secrets entry) and 'currents' / 'current' (the Undercurrents entry, 2026-11-09): an entry
            // found by its title, read or appended to, so the player needs no book name or uid. Secrets go in before the
            // "(Add your own…)" footer, two newlines apart; currents are one bullet per line at the end of the entry.
            const TITLED = { secrets: [/author.?s secrets/i, 'get', { before: '(Add your own the same way' }, "Author's Secrets"], secret: [/author.?s secrets/i, 'append', { before: '(Add your own the same way' }, "Author's Secrets"], currents: [/undercurrents/i, 'get', {}, 'Undercurrents'], current: [/undercurrents/i, 'append', { sep: '\n' }, 'Undercurrents'] };
            if (TITLED[op]) {
                const [re, real, extra, title] = TITLED[op];
                // the active run's own book (runs.json); 2026-11-10 audit #5: with Run 2 playing, the search across books found
                // Run 3's entry first and filed Run 2's secrets there. Only without a run book: the books this chat uses (the
                // members' own books, the chat book, the global ones), then the rest minus archives (the Run 1 archive carries an
                // older copy of the same entry).
                let order = [runBook];
                if (!runBook) {
                    const global = wi?.selected_world_info || wi?.world_info?.globalSelect || [];
                    const bound = [...membersOf().map((c) => c?.data?.extensions?.world).filter(Boolean), ctx.chatMetadata?.world_info, ...global].filter((n) => n && names.includes(n));
                    order = [...new Set([...bound, ...names.filter((n) => !/archive|branch/i.test(n))])];
                }
                let hit = null;   // found or not is the test: uid 0 is a real entry
                for (const n of order.filter((x) => names.includes(x))) {
                    const d = await (WRITES.includes(real) ? fresh(n) : ctx.loadWorldInfo(n)).catch(() => null); const e = Object.values(d?.entries || {}).find((x) => !x.disable && re.test(x.comment || ''));
                    if (e) { hit = { book: n, uid: e.uid }; break; }
                }
                if (!hit) return { error: `no "${title}" entry in ${runBook ? `"${runBook}"` : 'any lorebook'}` };
                a = { ...extra, ...a, ...hit }; op = real;
            }
            const book = String(a.book || ''); if (!names.includes(book)) return { error: `no lorebook "${book}"` };
            let data; try { data = WRITES.includes(op) ? await fresh(book) : await ctx.loadWorldInfo(book); } catch (e) { return { error: String(e?.message || e) }; }
            if (!data?.entries) return { error: `could not load "${book}"` };
            const brief = (e) => ({ book, uid: e.uid, comment: e.comment, constant: !!e.constant, disable: !!e.disable, keys: e.key || [], length: String(e.content || '').length });
            // saved = the file, read back, holds the entry as written (ST's save never looks at the answer); when it does not, the
            // tab's cache is dropped so the writer is not shown an entry the file does not have
            const save = async (e) => {
                await ctx.saveWorldInfo(book, data, true);
                if (readonly) return null;   // READONLY: the save route is stubbed, nothing reaches the file
                const back = (await fresh(book).catch(() => null))?.entries?.[String(e.uid)];
                if (back && String(back.content ?? '') === String(e.content ?? '') && !!back.disable === !!e.disable && JSON.stringify(back.key || []) === JSON.stringify(e.key || [])) return null;
                try { wi?.worldInfoCache?.delete?.(book); } catch { /* ignore */ }
                return `"${book}" did not keep the change: try again`;
            };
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
                const bad = await save(e); if (bad) return { error: bad };
                return { result: 'saved', ...brief(e) };
            }
            const e = data.entries[String(a.uid)]; if (!e) return { error: `no entry ${a.uid} in "${book}"` };
            if (op === 'get') return { result: { ...brief(e), content: e.content } };
            if (op === 'append') {
                const text = String(a.text || '').replace(/\r\n/g, '\n').trim(); if (!text) return { error: 'empty text' };
                e.content = String(e.content ?? '');
                if (e.content.includes(text)) return { result: 'already there', ...brief(e) };   // judged on the file, not the cache
                const marker = a.before ? e.content.lastIndexOf(String(a.before)) : -1;   // insert before a trailing line (e.g. the "(Add your own...)" footer) when it is there
                const sep = a.sep != null ? String(a.sep) : '\n\n';   // a blank line between secrets; one newline between undercurrent bullets
                e.content = marker >= 0 ? `${e.content.slice(0, marker).trimEnd()}${sep}${text}${sep}${e.content.slice(marker)}` : `${e.content.trimEnd()}${sep}${text}\n`;
                const bad = await save(e); if (bad) return { error: bad };
                return { result: 'saved', ...brief(e), content: e.content };
            }
            return { error: `no op ${op}` };
        }, [String(op), args || {}, String(this.book || ''), !!this.readonly]);
    }

    /** Is ST writing right now (the stop button is up)? Cheap: no chat copy. Same test as state().generating. */
    async busy() { return this.page.evaluate(() => !!window.vnpBusy?.()); }

    /** The group members' character cards (description / personality / scenario), for the Cast sheet's base cards. */
    async cards() {
        return this.page.evaluate(() => {
            const ctx = SillyTavern.getContext(); const g = (ctx.groups || []).find((x) => String(x.id) === String(ctx.groupId));
            const chars = g ? g.members.map((av) => (ctx.characters || []).find((c) => c.avatar === av)).filter(Boolean) : [ctx.characters?.[ctx.characterId]].filter(Boolean);
            return chars.map((c) => ({ name: c.name, description: c.description || '', personality: c.personality || '', scenario: c.scenario || '', book: c?.data?.extensions?.world || null }));
        });
    }

    /** One raw generation on the current connection (no chat change): a system prompt and a user prompt in, text out.
     *  Used by the Cast sheet to draft development notes; the caller checks busy() first so it never overlaps a reply.
     *  ST's generateRaw sets the response length for this call only and puts the user's own back in its finally. */
    async generate({ system = '', prompt = '', length = 12000 } = {}) {
        return this.page.evaluate(async ([system, prompt, length]) => {
            const ctx = SillyTavern.getContext();
            try { const text = await ctx.generateRaw({ prompt, systemPrompt: system, responseLength: length, trimNames: false }); return { result: String(text || '') }; }
            catch (e) { return { error: String(e?.message || e) }; }
        }, [String(system), String(prompt), Number(length) || 12000]);
    }

    async close() { this.stopped = true; this.ready = false; ++this.gen; await this.teardown(); }
}
