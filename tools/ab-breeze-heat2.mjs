// 2026-11-01, second pass of tools/ab-breeze-heat.mjs: a third variant 'heat2' for the same heated lines: on a heated line the
// standing direction loses its calm gates ("low when angry", "rarely raises his voice", "only on lines with an exclamation mark":
// 34 of 52 directions lean calm, and only ~3% of lines carry a "!" for any writer) and keeps who the character is.
//   node tools/ab-breeze-heat2.mjs   -> .impeccable/review/heat-<n>-<who>-heat2.wav, rows in heat-ab.json gain files.heat2
import fs from 'node:fs';
import path from 'node:path';
import { voiceFor } from '../voices.mjs';

const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const LIVELY = 'Expressive and animated, with natural rises and falls.';
const HEAT = {
    shout: 'Shouting: a loud, raised, forceful voice that carries across a room, with strain and heat in it, even if the character is usually calm or quiet.',
    heated: 'Heated and intense: a raised voice with force and urgency, clearly louder and sharper than calm speech, even if the character is usually calm.',
    raw: 'Raw and emotional: the voice strains and cracks with real feeling, never flat or composed.',
};
export const CALM_GATE = /\b(calm|quiet|quietly|soft|softly|low|unhurried|measured|steady|stays steady|even|understated|controlled|reserved|smooth|gentle|murmur|whisper|normal volume|not loud|rarely rises|rarely raises|never raises|never theatrical|only on lines|exclamation mark|low when angry|flat and clipped)\b/i;
export const heatDirection = (d) => {
    const parts = String(d).split(/(?<=[.;])\s+|,\s+/).map((s) => s.replace(/[.;]$/, '').trim()).filter(Boolean);
    const keep = parts.filter((s) => !CALM_GATE.test(s));
    return keep.length ? keep.join(', ') + '.' : '';
};
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '.impeccable', 'review');
const jf = path.join(OUT, 'heat-ab.json'); const rows = JSON.parse(fs.readFileSync(jf, 'utf8'));
for (const r of rows) {
    if (!r.heat) { r.files.heat2 = r.files.cur; continue; }
    const v = voiceFor(r.who); const dir = heatDirection(v.instruction);
    r.heat2Instruction = `This line: ${r.words || r.heat}. ${HEAT[r.heat]} ${dir} ${LIVELY}`.replace(/\s+/g, ' ').trim();
    const res = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: r.text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction: r.heat2Instruction, language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(240000) });
    if (!res.ok) { console.log(r.n, r.who, 'HTTP', res.status); continue; }
    r.files.heat2 = r.files.heat.replace(/-heat\.wav$/, '-heat2.wav'); fs.writeFileSync(r.files.heat2, Buffer.from(await res.arrayBuffer()));
    console.log(r.n, r.who, '|', dir);
}
fs.writeFileSync(jf, JSON.stringify(rows, null, 2));
