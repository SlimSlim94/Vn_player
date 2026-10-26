"""Add the VN Player bridge to VN-FX (1.135.0): parameterised Plot Muse / Scene Moves / relations / codex exports plus
engine-api.js installed in the engine tab. Backups: *.pre-bridge.bak.   python tools/patch-vnfx-bridge.py"""
import os, shutil
D = r'C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging\public\scripts\extensions\third-party\VN-Reaction-FX'
os.chdir(D)

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    if not os.path.exists(path + '.pre-bridge.bak'): shutil.copy(path, path + '.pre-bridge.bak')
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        assert a in s, (path, a[:60]); s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch('plot-muse.js', [("function onCardClick(e) {", r"""// VN Player bridge (2026-10-25): the same brainstorm with explicit inputs and no panel; returns the ideas
export async function museIdeas({ horizon = 'both', count = 5, focus = '' } = {}) {
    const profileId = getSettings()?.plotMuseProfile || '';
    const profile = profileId ? museProfiles().find(p => p.id === profileId) : null;
    const context = await buildContext(String(focus || '').trim(), budgetFor(profile));
    const ask = horizon === 'short' ? `Pitch ${count} SHORT-TERM ideas (playable within the next 1-5 scenes).`
        : horizon === 'long' ? `Pitch ${count} LONG-TERM ideas (arcs spanning many chapters, with a clear escalation ladder and a payoff).`
            : `Pitch ${count} ideas: mix short-term (next 1-5 scenes) and long-term arcs (many chapters).`;
    const system = ctx().substituteParams(SYSTEM), user = `${context}\n\n---\n${ask} Return only the JSON object.`;
    let out;
    if (profile) {
        const res = await ctx().ConnectionManagerRequestService.sendRequest(profile.id, [{ role: 'system', content: system }, { role: 'user', content: user }], 9000, { includePreset: false, stream: false });
        out = typeof res === 'string' ? res : (res?.content ?? '');
    } else out = await ctx().generateRaw({ systemPrompt: system, prompt: user, responseLength: 9000 });
    return parseIdeas(out) || [{ title: 'Ideas (unformatted)', horizon, hook: String(out || '').slice(0, 4000) }];
}
export function musePinned() { return meta().pinned; }
export function musePin(idea, on = true) {
    const m = meta(); const i = m.pinned.findIndex(p => p.title === idea?.title);
    if (on && i < 0) m.pinned.unshift(idea); if (!on && i >= 0) m.pinned.splice(i, 1);
    ctx().saveMetadata(); return m.pinned;
}

function onCardClick(e) {""")])

patch('opposition.js', [("function clearDirective() {", r"""// VN Player bridge (2026-10-25): the same strategist with explicit inputs and no panel
export const SIDES_INFO = Object.fromEntries(Object.entries(SIDES).map(([k, v]) => [k, { label: v.label, who: v.who, auto: v.auto, moves: v.moves.map(m => ({ id: m.id, label: m.label, desc: m.desc })) }]));
export async function planMoveFor({ draft = '', direction = '', actor = '', side: sid = 'opposition', move: moveId = '' } = {}) {
    const sd = SIDES[sid] || SIDES.opposition; const move = sd.moves.find(m => m.id === moveId) || sd.moves[0];
    const pid = chosenProfileId(); const profile = pid ? profiles().find(p => p.id === pid) : null;
    const system = ctx().substituteParams(sd.system);
    const user = await buildContext(draft, direction, actor, sd, move) + '\n\n---\nPlan the move for the next reply. Return only the JSON object.';
    let out;
    if (profile) {
        const res = await ctx().ConnectionManagerRequestService.sendRequest(profile.id, [{ role: 'system', content: system }, { role: 'user', content: user }], 1500, { includePreset: false, stream: false });
        out = typeof res === 'string' ? res : (res?.content ?? '');
    } else out = await ctx().generateRaw({ systemPrompt: system, prompt: user, responseLength: 1500 });
    const p = parsePlan(out); if (!p) throw new Error('The model returned nothing.');
    p.moveType = { id: move.id, label: move.label }; p.side = sid; return p;
}
export function armMove(p, moveText) {
    const sd = SIDES[p?.side] || SIDES.opposition;
    const directive = ctx().substituteParams(`[${sd.directive(p?.actor)} — stage it fully: ${String(moveText || p?.move || '').trim()}
Write it in your usual style. Do not end the scene or resolve its central conflict, and never decide {{user}}'s actions, words or feelings — leave him the opening.]`);
    ctx().setExtensionPrompt(KEY, directive, 1, 0, false, 0); armed = true; return directive;
}
export function disarmMove() { clearDirective(); }

function clearDirective() {""")])

patch('story-ui.js', [("async function updateRelations(mesId) {\n    if (!settings()?.relations || relBusy) return;", "export async function updateRelations(mesId, { force = false } = {}) {\n    if ((!settings()?.relations && !force) || relBusy) return;"),
    ("async function openCodex(name) {", r"""// VN Player bridge (2026-10-25): the codex as data (the player draws its own page)
export { relState };
export async function codexData(name) {
    name = String(name || '').trim(); const state = relState();
    const relKey = Object.keys(state?.chars || {}).find(k => k.toLowerCase() === name.toLowerCase() || k.toLowerCase().split(' ').includes(name.toLowerCase()));
    const nameKey = (relKey || name).toLowerCase();
    return { name: relKey || name, facts: cardFacts(name), rel: relKey ? state.chars[relKey] : null, links: Object.values(state?.links || {}).filter(v => v.a.toLowerCase() === nameKey || v.b.toLowerCase() === nameKey), memories: await memoriesAbout(relKey || name) };
}

async function openCodex(name) {""")])

patch('index.js', [("const ENGINE = (() => { try { return localStorage.getItem('vnfx_engine') === '1'; } catch { return false; } })();",
    "const ENGINE = (() => { try { return localStorage.getItem('vnfx_engine') === '1'; } catch { return false; } })();\nif (ENGINE) import('./engine-api.js').then(m => m.installEngineApi()).catch(e => console.warn('[vnfx] engine api', e));"),
    ("const VERSION = '1.134.2';", "const VERSION = '1.135.0';")])
s = open('manifest.json', encoding='utf-8').read().replace('"version": "1.134.2"', '"version": "1.135.0"'); open('manifest.json', 'w', encoding='utf-8', newline='').write(s)

open('engine-api.js', 'w', encoding='utf-8', newline='\n').write(r"""// VN Player bridge (1.135.0, 2026-10-25): in the headless engine tab (localStorage.vnfx_engine = '1') the player's server
// calls these through window.vnfxApi, so Plot Muse, Scene Moves, the relationship meters / codex, the injuries panel and
// Sean's phone run exactly as they do on the SillyTavern page (same prompts, same profiles, same storage), with no panel.
import { museIdeas, musePinned, musePin } from './plot-muse.js';
import { planMoveFor, armMove, disarmMove, SIDES_INFO } from './opposition.js';
import { relState, updateRelations, codexData } from './story-ui.js';
import { record as injuryRecord, allAt as injuriesAt, keyOf as injuryKey, PARTS as INJURY_PARTS, DESC as INJURY_DESC, displayName as injuryName } from './sentry.js';
import { checkPhone } from './phone.js';

const ctx = () => SillyTavern.getContext();
export function installEngineApi() {
    window.vnfxApi = {
        museIdeas, musePinned, musePin,
        sides: () => SIDES_INFO, planMove: planMoveFor, armMove, disarmMove,
        relations: () => { const s = relState(); return s ? { chars: s.chars, links: s.links } : null; },
        relationsUpdate: async (mesId) => { await updateRelations(Number(mesId), { force: true }); const s = relState(); return s ? { chars: s.chars, links: s.links } : null; },
        codex: codexData,
        injuries: (mesId) => injuriesAt(Number(mesId)),
        injuryParts: () => ({ parts: INJURY_PARTS, desc: INJURY_DESC }),
        injuryKey, injuryName,
        injuryRecord: (entries, mesId) => { injuryRecord(entries, Number(mesId), 'user'); return injuriesAt(Number(mesId)); },
        phoneCheck: async (mesId) => { await checkPhone(Number(mesId), { force: true }); return ctx().chat?.[Number(mesId)]?.extra?.vnfx_phone ?? null; },
        phoneRemember: async (mesId, on) => { const m = ctx().chat?.[Number(mesId)]; const u = m?.extra?.vnfx_phone; if (!u) return 'no update'; u.remembered = !!on; await ctx().saveChat(); return u.remembered; },
    };
    console.log('[vnfx] engine api installed');
}
""")
print('vnfx bridge patched')
