// 2026-10-31: was Drama 3's shouting our own wording? The same story lines through drama-3 twice, same voice:
//   old = the player's text as it was: the character's direction + the global volume cap + the writer's tone, in one bracket
//   new = a positive actor brief (no volume rules, no "not shouting"), no cap, the tone as "this line: ..."
// (the Breeze lesson of 2026-10-27: a sentence about shouting in the instruction made calm speakers shout)
//   node tools/ab-fish-rules.mjs   -> .impeccable/review/fishrules-<n>-<who>-<old|new>.wav
import fs from 'node:fs';
import * as fish from '../fish.mjs';
import { voiceFor, toneOf } from '../voices.mjs';

const NEW = JSON.parse(fs.readFileSync(new URL('./fish-briefs-new.json', import.meta.url), 'utf8'));
const LINES = [
    { who: 'All Might', text: '"He was robbed in our infirmary. Under our protection. And we just watched him walk to that van believing he deserved it."' },
    { who: 'Midnight', text: '[tone: level, no performance] "I know what you said to her on that ring."' },
    { who: 'Midnight', text: '[tone: low, final] "You have never had someone help you through this. That\'s done. You come to me. Not after three days of deciding it\'s already gone. You come to me first, and I will tell you the truth every single time."' },
    { who: 'Sean', text: '[tone: low, flat, forcing each word out] "We kept it quiet the whole time. The rooftop. The song. All of it. Nobody knew."' },
    { who: 'Mirko', text: '"Let \'em try. I\'ll kick a lawyer."' },
    { who: 'Mrs. Yaoyorozu', text: '[tone: measured] "That is preferable to the alternative, which is that what he said costs him his defense."' },
    { who: 'Todoroki', text: '[tone: quiet, just between them] "I used everything."' },
    { who: 'Mirko', text: '[tone: loud, grinning through drying tears] "You told your own TEACHER to get out of the way on LIVE TELEVISION—"' },
];
const key = fish.apiKey(); if (!key) throw new Error('no Fish key');
async function send(text, id) {
    const body = { text, format: 'wav', latency: 'normal', temperature: 0.7, top_p: 0.7, prosody: { speed: 1, volume: 0, normalize_loudness: true }, reference_id: id };
    for (let a = 0; ; a++) {
        const r = await fetch('https://api.fish.audio/v1/tts', { method: 'POST', headers: { Authorization: `Bearer ${key}`, model: 'drama-3', 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
        if (r.ok) return Buffer.from(await r.arrayBuffer());
        if (a === 0 && (r.status === 429 || r.status >= 500)) { await new Promise((res) => setTimeout(res, 2500)); continue; }
        throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
    }
}
fs.mkdirSync('.impeccable/review', { recursive: true });
const out = [];
let n = 0;
for (const l of LINES) {
    n++;
    const v = voiceFor(l.who); const clip = fish.clipFor(v.canon, v.key, l.who); const ref = clip || v.ref;
    const id = fish.libraryVoice(v.canon, v.key, l.who) || await fish.voiceId(ref, v.canon);
    const page = { kind: 'say', who: l.who, text: l.text };
    const oldText = fish.fishText(page, { model: 'drama-3', canon: v.canon, direction: fish.directionFor(v.canon, v.key, l.who) });
    const body = fish.fishText(page, { model: 's2.1-pro-free', canon: v.canon });   // the words alone
    const brief = NEW[v.canon] || ''; const tone = toneOf(l.text);
    const dir = [brief, tone && (brief ? `this line: ${tone}` : tone)].filter(Boolean).join('; ');
    const newText = dir ? `[${dir}] ${body}` : body;
    const slug = l.who.replace(/\W+/g, '').toLowerCase();
    for (const [tag, text] of [['old', oldText], ['new', newText]]) {
        const t0 = Date.now();
        try { const buf = await send(text, id); const f = `.impeccable/review/fishrules-${n}-${slug}-${tag}.wav`; fs.writeFileSync(f, buf); out.push({ n, who: l.who, tag, f, text, s: (Date.now() - t0) / 1000 }); console.log(`${tag} ${n} ${l.who} ${Buffer.byteLength(text)}B ${((Date.now() - t0) / 1000).toFixed(1)}s\n    ${text}`); }
        catch (e) { console.log(`FAIL ${tag} ${n} ${l.who}: ${e.message}`); }
    }
}
fs.writeFileSync('.impeccable/review/fishrules.json', JSON.stringify(out, null, 2));
