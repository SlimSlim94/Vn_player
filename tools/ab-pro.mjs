// A/B a few charged lines: the player's Drama 3 read (character direction + cap) next to s2.1-pro-free with a short
// bracket cue, same voice.   node tools/ab-pro.mjs   -> .impeccable/review/ab-<n>-<who>-<model>.wav
import fs from 'node:fs';
import * as fish from '../fish.mjs';
import { voiceFor } from '../voices.mjs';

const SAMPLES = [
    { who: 'Iida', cue: 'indignant, shouting', text: '"He took a Cluster bomb for me this afternoon! I am a material witness! Sensei, I formally request—"' },
    { who: 'Mina', cue: 'tearful, overwhelmed, happy and sad at once', text: '"He smiled. He fucking smiled at her. I\'m gonna cry in costume, I swear to god—"' },
    { who: 'All Might', cue: 'sad, quiet, heavy with guilt', text: '"He was robbed in our infirmary. Under our protection. And we just watched him walk to that van believing he deserved it."' },
    { who: 'Midnight', cue: 'cold, clipped, controlled anger', text: '"The custodian, the bin, the log, the eyes. Four facts. Lumen has one story. Nezu. The Hosu forensics."' },
    { who: 'Momo', cue: 'determined, warm, firm', text: '"So stop looking at the ground. The man I fought beside doesn\'t let anything get past him, least of all a van. Chin up, partner. That is an order."' },
    { who: 'Bakugo', cue: 'bitter, low, snarling', text: '"\'Cause he thinks he\'s got it coming. Glowstick checks every fuckin\' exit in every room he walks into. Look at him. He hasn\'t looked up once."' },
];
fs.mkdirSync('.impeccable/review', { recursive: true });
let n = 0;
for (const s of SAMPLES) {
    n++;
    const v = voiceFor(s.who);
    const clip = fish.clipFor(v.canon, v.key, s.who); const ref = clip || v.ref;
    const fv = fish.libraryVoice(v.canon, v.key, s.who);
    const direction = fish.directionFor(v.canon, v.key, s.who);
    const slug = s.who.replace(/\W+/g, '').toLowerCase();
    for (const model of ['drama-3', 's2.1-pro-free']) {
        const page = { kind: 'say', who: s.who, text: model === 'drama-3' ? s.text : `[${s.cue}] ${s.text}` };
        const t0 = Date.now();
        try {
            const out = await fish.tts(page, { ref: fv ? null : ref, voice: fv, canon: v.canon, direction }, model);
            const f = `.impeccable/review/ab-${n}-${slug}-${model.replace(/[^a-z0-9]/g, '')}.wav`;
            fs.writeFileSync(f, out.buf);
            console.log(`${f} ${out.bytes}B ${((Date.now() - t0) / 1000).toFixed(1)}s voice=${fv || ref}`);
        } catch (e) { console.log(`FAIL ${s.who} ${model}: ${e.message}`); }
    }
}
