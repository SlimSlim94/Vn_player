// The same six charged lines as tools/ab-pro.mjs, rendered through Breeze exactly as the player's Breeze mode would
// (clone of the cast clip, the VN-FX direction, the cue sent as the line's tone).   node tools/ab-breeze.mjs
import fs from 'node:fs';
import { voiceFor } from '../voices.mjs';

const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const SAMPLES = [
    { who: 'Iida', cue: 'indignant, shouting', text: 'He took a Cluster bomb for me this afternoon! I am a material witness! Sensei, I formally request—' },
    { who: 'Mina', cue: 'tearful, overwhelmed, happy and sad at once', text: 'He smiled. He fucking smiled at her. I\'m gonna cry in costume, I swear to god—' },
    { who: 'All Might', cue: 'sad, quiet, heavy with guilt', text: 'He was robbed in our infirmary. Under our protection. And we just watched him walk to that van believing he deserved it.' },
    { who: 'Midnight', cue: 'cold, clipped, controlled anger', text: 'The custodian, the bin, the log, the eyes. Four facts. Lumen has one story. Nezu. The Hosu forensics.' },
    { who: 'Momo', cue: 'determined, warm, firm', text: 'So stop looking at the ground. The man I fought beside doesn\'t let anything get past him, least of all a van. Chin up, partner. That is an order.' },
    { who: 'Bakugo', cue: 'bitter, low, snarling', text: '\'Cause he thinks he\'s got it coming. Glowstick checks every fuckin\' exit in every room he walks into. Look at him. He hasn\'t looked up once.' },
];
fs.mkdirSync('.impeccable/review', { recursive: true });
let n = 0;
for (const s of SAMPLES) {
    n++;
    const v = voiceFor(s.who); const slug = s.who.replace(/\W+/g, '').toLowerCase();
    const body = { text: s.text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction: `${v.instruction} This line: ${s.cue}.` };
    const t0 = Date.now();
    try {
        const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(300000) });
        if (!r.ok) throw new Error(`tts ${r.status} ${(await r.text()).slice(0, 120)}`);
        const buf = Buffer.from(await r.arrayBuffer()); const f = `.impeccable/review/ab-${n}-${slug}-breeze.wav`; fs.writeFileSync(f, buf);
        console.log(`${f} ${buf.length}B ${((Date.now() - t0) / 1000).toFixed(1)}s clip=${v.ref} dir="${v.instruction.slice(0, 50)}…"`);
    } catch (e) { console.log(`FAIL ${s.who}: ${e.message}`); }
}
