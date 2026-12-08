// 2026-11-09, round 2 of the mood audition (tools/ab-breeze-mood.mjs). User: the direction fix "works well for Mirko"; for Mika
// "only the 5th example sounds good ... the rest have her speaking too slow and dramatic, not sounding like her tone at all".
// Why: scrubbing the bright words left Mika's direction as "A street racer of twenty-one, a young female voice", so the sad
// sentence was all Breeze had, and it played it as a dirge (1.9-2.3 words/s against her usual 3.7-4.1). Mirko's scrub kept
// "loose, clipped, half-sentences ... everyday speaking voice at normal volume", so she stayed herself. This round keeps
// Mirko as she was and tries Mika three lighter ways, same five lines:
//   lite  = tone first + a held-in mood sentence (quieter and lower, her own pace kept, no drama) + a soft direction written for her
//   plain = tone first ("..., the grin gone") + the soft direction, no mood sentence at all
//   order = tone first + her ORIGINAL direction untouched (is the order alone enough?)
//   node tools/ab-breeze-mood2.mjs   -> public/samples/mood-voices/mika.html (+ mood-ab2.json)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { voiceFor } from '../voices.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const OUT = path.join(HERE, '..', 'public', 'samples', 'mood-voices');
const prev = JSON.parse(fs.readFileSync(path.join(OUT, 'mood-ab.json'), 'utf8'));

// a soft-scene direction written for the character: who she is with the grin gone, her cadence kept
const SOFT_DIR = {
    Mika: 'Mika, a street racer of twenty-one, a young female voice, quick and natural even now, dry and plain, the grin gone. General American accent.',
};
// held-in mood sentences: the feeling is there, the character's own pace stays, nothing is performed
const LITE = {
    sad: 'Sad, held in: a little lower and quieter than usual, the grin gone, the words still coming at her own pace; no slowing down into drama, no performance.',
    warm: 'Affectionate, understated: softer and closer than usual, the teasing edge gone but her own quick cadence kept; warmth, not a speech.',
};

// the middle asked for in words: lower and quieter, a touch slower, not dragging
const MID = {
    sad: 'Sad, held in: lower and quieter than usual, the grin gone, a touch slower than her usual clip but not dragging; no drama, no performance.',
    warm: 'Affectionate, understated: softer, lower and closer than usual, the teasing edge gone, a touch slower but not dragging; warmth, not a speech.',
};

async function tts(body) {
    const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voice_mode: 'clone', language: 'en', output_format: 'wav', ...body }), signal: AbortSignal.timeout(300000) });
    if (!r.ok) throw new Error(`tts ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
}
const ff = (args) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' }).status === 0;
const mp3 = (wav) => { const m = wav.replace(/\.wav$/, '.mp3'); if (ff(['-i', wav, '-b:a', '128k', m])) { fs.unlinkSync(wav); return path.basename(m); } return path.basename(wav); };

const rows = [];
for (const r of prev.rows.filter((x) => x.who === 'Mika')) {
    const v = voiceFor(r.who);
    const variants = {
        lite: `This line: ${r.tone}. ${LITE[r.mood]} ${SOFT_DIR[r.who]}`,
        plain: `This line: ${r.tone}, the grin gone. ${SOFT_DIR[r.who]}`,
        order: `This line: ${r.tone}. ${v.instruction}`,
        // round 2 measured: every "keep her pace" wording ran FASTER than today (4.3-4.5 words/s against 3.9); round 1 ran at half
        // speed. mid asks for the middle in words; the slowed copies take the lite/plain takes and stretch them 0.8 instead
        mid: `This line: ${r.tone}. ${MID[r.mood]} ${SOFT_DIR[r.who]}`,
    };
    const files = { now: r.files.now, dir: r.files.dir };
    for (const [k, instruction] of Object.entries(variants)) {
        const wav = path.join(OUT, `${r.n}-mika-${k}.wav`);
        console.log(`${r.n} Mika ${k}`);
        try {
            const buf = await tts({ text: r.text, reference_audio_filename: v.ref, instruction }); fs.writeFileSync(wav, buf);
            if (k === 'lite' || k === 'plain') { const s = path.join(OUT, `${r.n}-mika-${k}slow.wav`); if (ff(['-i', wav, '-af', 'atempo=0.8', '-ac', '1', '-ar', '24000', s])) files[`${k}slow`] = mp3(s); }
            files[k] = mp3(wav);
        } catch (e) { console.log('  failed:', e.message); }
    }
    rows.push({ ...r, files, instructions: { ...r.instructions, ...variants } });
}
fs.writeFileSync(path.join(OUT, 'mood-ab2.json'), JSON.stringify({ refs: prev.refs, rows }, null, 2));

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LABEL = { now: 'A · now', dir: 'B · round 1 fix', lite: 'E · held in', liteslow: 'E · slowed 20%', plain: 'F · plain, no mood line', plainslow: 'F · slowed 20%', order: 'G · tone first only', mid: 'H · a touch slower, in words' };
let html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mika, round 2</title><style>
body{font:15px system-ui;background:#111;color:#eee;margin:16px;max-width:720px}h1{font-size:20px}h3{font-size:14px;color:#9ca3af;margin:18px 0 4px;font-weight:600}
.line{margin:14px 0 20px;padding:12px;background:#1b1b1b;border-radius:10px}.t{color:#9ca3af;font-size:13px}.q{margin:4px 0 8px}
.v{display:grid;grid-template-columns:170px 1fr;gap:6px 10px;align-items:center;margin:4px 0}.v b{font-weight:600;font-size:13px}audio{width:100%;height:34px}.note{color:#9ca3af;font-size:13px;line-height:1.45}
</style><h1>Mika, round 2: keeping her pace</h1>
<p class="note"><b>A</b> is today. <b>B</b> is round 1's fix (too slow). <b>E</b> leads with the tone, then a held-in sad or affectionate sentence that tells Breeze to keep her own pace, then a soft direction written for her. <b>F</b> is the tone plus that soft direction, with no mood sentence at all. <b>G</b> keeps her original direction word for word and only moves the tone to the front. <b>H</b> asks in words for a touch slower, not dragging. The <b>slowed</b> rows are E and F stretched 20% after the fact, pitch kept, about how they'd play live.</p>`;
for (const mood of ['sad', 'warm']) {
    html += `<h3>${mood === 'sad' ? 'Sad lines' : 'Affectionate lines'}</h3>`;
    for (const r of rows.filter((x) => x.mood === mood)) {
        html += `<div class="line"><div class="t">#${r.n} · [tone: ${esc(r.tone)}]</div><div class="q">${esc(r.text)}</div>`;
        for (const k of ['now', 'dir', 'lite', 'liteslow', 'plain', 'plainslow', 'order', 'mid']) if (r.files[k]) html += `<div class="v"><b>${LABEL[k]}</b><audio controls preload="none" src="${r.files[k]}"></audio></div>`;
        html += `</div>`;
    }
}
fs.writeFileSync(path.join(OUT, 'mika.html'), html);
console.log('done ->', path.join(OUT, 'mika.html'));
