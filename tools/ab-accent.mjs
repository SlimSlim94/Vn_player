// 2026-11-02: user: "Midnight sounds British sometimes can we fix that". Renders a character's real lines (from accent-scan.mjs)
// with the player's own instruction (breezeInstruction: tone, heat tiers) under each candidate direction, into a phone sample page;
// the clips are then scored with the scratch CommonAccent classifier (score.py).
//   node tools/ab-accent.mjs <lines.json> <variants.json {slug: direction}> <slug> [indexes of lines.json, comma-separated]
//   -> Desktop/voice-samples/voxtral/breeze/<slug>/ (index.html, <variant>_<n>.wav) + rendered.json
// TAKES=n renders every line n times, uncached and in a shuffled order: Breeze seeds each batch, so a line's take depends on its
// batch neighbours, and an accent that comes and goes needs several takes per line to compare (the page plays take 1).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { breezeInstruction, voiceFor } from '../voices.mjs';

const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const [linesFile, variantsFile, slug, pick] = process.argv.slice(2);
const all = JSON.parse(fs.readFileSync(linesFile, 'utf8')); const lines = pick ? pick.split(',').map((n) => all[Number(n)]) : all;
const variants = JSON.parse(fs.readFileSync(variantsFile, 'utf8'));
const OUT = path.join(os.homedir(), 'Desktop', 'voice-samples', 'voxtral', 'breeze', slug); fs.mkdirSync(OUT, { recursive: true });
const base = voiceFor(lines[0].who);
const TAKES = Number(process.env.TAKES || 1); const jobs = []; const rows = [];
for (const [name, dir] of Object.entries(variants)) lines.forEach((l, n) => {
    const v = { ...base, instruction: dir || base.instruction };
    const instruction = breezeInstruction(v, { kind: 'say', text: l.raw, who: l.who });
    for (let t = 1; t <= TAKES; t++) {
        const file = path.join(OUT, `${name}_${n + 1}${t > 1 ? `_t${t}` : ''}.wav`); rows.push({ variant: name, n: n + 1, take: t, i: l.i, tone: l.tone, text: l.text, instruction, file });
        jobs.push(async () => {
            const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: l.text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction, language: 'en', output_format: 'wav', nocache: TAKES > 1 }), signal: AbortSignal.timeout(600000) });
            if (!r.ok) throw new Error(`${name}_${n + 1}: HTTP ${r.status}`); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
        });
    }
});
if (TAKES > 1) for (let k = jobs.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [jobs[k], jobs[j]] = [jobs[j], jobs[k]]; }
let next = 0; await Promise.all(Array.from({ length: 8 }, async () => { while (next < jobs.length) await jobs[next++](); }));   // sent together: the server batches them
fs.writeFileSync(path.join(OUT, 'rendered.json'), JSON.stringify(rows, null, 1));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const page = [`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(base.canon)} accent</title>`,
    '<style>body{font:15px system-ui;background:#111;color:#eee;margin:16px}h2{margin:22px 0 4px}p{color:#aaa;margin:0 0 6px}.l{margin:10px 0 2px;color:#ccc}audio{display:block;width:100%;max-width:340px;margin:2px 0}</style>',
    `<h1>${esc(base.canon)}: accent fix</h1><p>Her real lines from the story, read the way the player reads them (tone and heat included). Same clone, different standing direction.</p>`];
for (const [name, dir] of Object.entries(variants)) {
    page.push(`<h2>${esc(name.replace(/^\d+_/, '').replace(/_/g, ' '))}</h2><p>${esc(dir || base.instruction)}</p>`);
    lines.forEach((l, n) => page.push(`<div class="l">${n + 1}. ${l.tone ? `[${esc(l.tone)}] ` : ''}${esc(l.text.slice(0, 90))}${l.text.length > 90 ? '…' : ''}</div><audio controls preload=none src="${name}_${n + 1}.wav"></audio>`));
}
fs.writeFileSync(path.join(OUT, 'index.html'), page.join('\n'));
console.log(slug, 'done', jobs.length, '->', OUT);
