// 2026-11-01: user: "Everyone is too neutral and soft spoken even on intense scenes or arguments" (Argon writing, Breeze voices).
// Argon's [tone:] notes are as heated as Opus 5.5's (a quarter intense), so the loss is in the instruction: the standing direction
// ("low, controlled", "never raises his voice") comes first and the line's tone trails it as an aside. This renders recent heated
// lines two ways: 'cur' = the current instruction (rendered fresh), 'heat' = the line's delivery first plus a
// heat sentence chosen from the tone (shouting / heated / raw), only on heated lines; calm lines are controls and must not change.
//   node tools/ab-breeze-heat.mjs [n replies back = 25]   -> .impeccable/review/heat-<n>-<who>-{cur,heat}.wav + heat-ab.json
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse, plain } from '../public/parse.mjs';
import { voiceFor, keyOf, keyOfName } from '../voices.mjs';

const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const LIVELY = 'Expressive and animated, with natural rises and falls.';
const CHAT = process.env.VNP_CHAT || 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/group chats/2026-10-16@01h24m27s524ms.jsonl';
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const OUT = path.join(HERE, '..', '.impeccable', 'review'); const VOICES = path.join(HERE, '..', 'voices');
const cast = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'cast.json'), 'utf8'));

export const SHOUT = /\b(shout|yell|scream|roar|bark|bellow|howl|explod|bursting|at the top of)/i;
export const HEATED = /\b(heated|furious|enrag|rage|raging|angry|anger|snarl|growl|hiss|fierce|fiery|urgent|commanding|sharp|harsh|exasperat|outrage|livid|seething|vicious|rapid|intense|fired|hot\b|frantic|panic)/i;
export const RAW = /\b(desperate|sobbing|sob\b|cracking|breaking|broken|choked|pleading|begging|raw|anguish|tearful|trembling)/i;
const HEAT = {
    shout: 'Shouting: a loud, raised, forceful voice that carries across a room, with strain and heat in it, even if the character is usually calm or quiet.',
    heated: 'Heated and intense: a raised voice with force and urgency, clearly louder and sharper than calm speech, even if the character is usually calm.',
    raw: 'Raw and emotional: the voice strains and cracks with real feeling, never flat or composed.',
};
export function heatOf(tone, text) {
    if (SHOUT.test(tone)) return 'shout';
    if (HEATED.test(tone)) return 'heated';
    if (RAW.test(tone)) return 'raw';
    if (/!/.test(plain(text)) && !/\b(quiet|soft|whisper|low|calm|gentle|hushed|murmur)/i.test(tone)) return 'heated';
    return null;
}
// the voice words of a tone note, without the stage directions Argon folds in ("barking, stepping up to the corner of the desk")
export const voiceWords = (tone) => tone.split(',').map((s) => s.trim()).filter((s) => s && !(s.split(/\s+/).length >= 3 && /\b(the|his|her|their|a|to|at|across|toward|towards|into|over|from|with|on)\b/i.test(s))).slice(0, 4).join(', ');

const toneOf = (t) => ((String(t).match(/\[\s*tone\s*:\s*([^\]]{1,80})\]/i) || [])[1] || '').trim();
const msgs = fs.readFileSync(CHAT, 'utf8').trim().split('\n').slice(1).map((l) => JSON.parse(l));
const back = Number(process.argv[2] || 25);
const real = new Set(Object.keys(cast.voices || {}).map((k) => k.toLowerCase()));
const pages = [];
for (let i = Math.max(0, msgs.length - back); i < msgs.length; i++) {
    const m = msgs[i]; if (m.is_user) continue;
    for (const p of parse(m.mes, {}).pages) {
        if (p.kind !== 'say' || !plain(p.text) || plain(p.text).length < 25) continue;
        const key = keyOfName(p.who); if (!key) continue;
        const canonOk = real.has(String(p.who).toLowerCase()) || [...real].some((r) => keyOfName(r) === key); if (!canonOk) continue;   // own voices only: no pool picks
        pages.push({ i, who: p.who, text: p.text, tone: toneOf(p.text), heat: heatOf(toneOf(p.text), p.text) });
    }
}
const per = {}; const hot = [], calm = [];
for (const p of pages.reverse()) {
    if (p.heat && hot.length < 8 && (per[p.who] = (per[p.who] || 0) + 1) <= 2) hot.push(p);
    else if (!p.heat && calm.length < 2 && p.tone && /\b(quiet|low|calm|soft|gentle)/i.test(p.tone)) calm.push(p);
}
const picked = [...hot, ...calm]; const rows = [];
const tts = async (v, text, instruction) => {
    const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction, language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(240000) });
    if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer());
};
const speech = (t) => plain(t);
for (const [n, p] of picked.entries()) {
    const v = voiceFor(p.who); const tag = `heat-${n + 1}-${p.who.replace(/\W+/g, '').toLowerCase()}`;
    const cur = `${p.tone ? `${v.instruction} This line, whatever the usual manner: ${p.tone}.` : v.instruction} ${LIVELY}`.trim();
    const words = voiceWords(p.tone);
    const heat = p.heat ? `This line: ${words || p.heat}. ${HEAT[p.heat]} ${v.instruction} ${LIVELY}` : cur;
    const h = crypto.createHash('sha1').update(keyOf(p.who, p.text)).digest('hex'); const cached = ['wav', 'mp3'].map((e) => path.join(VOICES, `${h}.${e}`)).find((f) => fs.existsSync(f));
    const fc = path.join(OUT, `${tag}-cur.wav`), fh = path.join(OUT, `${tag}-heat.wav`);
    fs.writeFileSync(fc, await tts(v, speech(p.text), cur));   // fresh, not the cached page: a cached page can carry joined narration beats
    fs.writeFileSync(fh, p.heat ? await tts(v, speech(p.text), heat) : fs.readFileSync(fc));
    rows.push({ n: n + 1, msg: p.i, who: p.who, tone: p.tone, heat: p.heat, words, text: speech(p.text), cur, heatInstruction: heat, fromCache: !!cached, files: { cur: fc, heat: fh } });
    console.log(n + 1, p.who, p.heat || 'calm', '|', p.tone);
}
fs.writeFileSync(path.join(OUT, 'heat-ab.json'), JSON.stringify(rows, null, 2));
