// 2026-11-01: the lines picked by ab-breeze-tone.mjs again, with one more sentence on the instruction asking for a lively
// delivery (positive wording only: a sentence about volume made Breeze shout on 2026-10-27).
//   node tools/ab-breeze-vivid.mjs tone rest   -> .impeccable/review/<tag>-<n>-<who>-vivid.wav, rows added to <tag>-ab.json
import fs from 'node:fs';
import path from 'node:path';
import { voiceFor } from '../voices.mjs';

const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const VIVID = process.env.VIVID || 'Expressive and animated, with natural rises and falls.';
const OUT = new URL('../.impeccable/review/', import.meta.url);
for (const tag of process.argv.slice(2)) {
    const jf = new URL(`${tag}-ab.json`, OUT); const d = JSON.parse(fs.readFileSync(jf, 'utf8'));
    d.rows = d.rows.filter((r) => r.variant !== 'vivid');
    for (const [n, p] of d.picked.entries()) {
        const v = voiceFor(p.who);
        const instruction = `${v.instruction} This line, whatever the usual manner: ${p.tone}. ${VIVID}`;
        const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: p.text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction, language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(180000) });
        if (!r.ok) { console.log(tag, n + 1, p.who, 'HTTP', r.status); continue; }
        const f = path.join(OUT.pathname.replace(/^\/([A-Za-z]:)/, '$1'), `${tag}-${n + 1}-${p.who.replace(/\W+/g, '').toLowerCase()}-vivid.wav`);
        fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); d.rows.push({ n: n + 1, msg: p.i, who: p.who, tone: p.tone, variant: 'vivid', file: f });
        console.log(tag, n + 1, p.who);
    }
    fs.writeFileSync(jf, JSON.stringify(d, null, 2));
}
