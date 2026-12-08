// 2026-11-09, user: main cast "can still sound excited and happy like they usually do" on sad or sappy scenes; asked for two
// or three voices per character "all using their current voice as the base": a sad one (slower, sadder) and an affectionate
// one. Why it happens today: a heated line gets a tier of its own (tone first, heat sentence, calm gates dropped), a soft line
// gets nothing: the instruction opens with the full standing direction ("bright, quick, teasing ... grin in it, fast-talking
// and playful") and the writer's [tone: quiet, no joke in it] trails it, while the clone clip itself is a grinning take.
// This audition renders the same lines three or four ways, same base voice:
//   now  = base clip + today's instruction (direction, then "This line, whatever the usual manner: <tone>")
//   dir  = base clip + a mood tier (tone first, a sad/affectionate sentence, the bright words scrubbed from the direction)
//   clip = a MOOD CLIP of the character's own voice (Breeze clone of the base clip reading a sad/tender passage with the mood
//          tier; saved as <stem>_sad.wav / <stem>_warm.wav next to the base clip) + the mood tier
//   slow = clip, time-stretched 0.93 (atempo: pitch and timbre kept), sad lines only
//   node tools/ab-breeze-mood.mjs   -> public/samples/mood-voices/ (mp3 + index.html + mood-ab.json)
// Outcome: the user picked "dir" for Mirko and round 2's "held in" for Mika (ab-breeze-mood2.mjs); shipped in voices.mjs as
// moodOf()/moodInstruction()/SOFT. The mood clips (C) are not used by the player; they stay in reference_audio as spares.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { voiceFor, breezeInstruction, toneOf } from '../voices.mjs';
import { plain } from '../public/parse.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const REFS = process.env.VNP_REFS || 'D:/AI/Chatterbox-TTS-Server/reference_audio';
const TXT = 'D:/AI/breeze-tts/refs';
const OUT = path.join(HERE, '..', 'public', 'samples', 'mood-voices');
fs.mkdirSync(OUT, { recursive: true });

// the mood tiers (one notch below a performance, like the heat tiers after 2026-11-06)
export const MOOD = {
    sad: 'Sad: low, slow and heavy, quiet, with pauses and a tired weight in the voice; nothing bright or playful in it.',
    warm: 'Affectionate: warm, soft and close, unhurried and gentle, the teasing edge gone; a tenderness the character rarely lets show.',
};
// the standing direction without its bright words (a soft line keeps who the character is, not the grin)
const BRIGHT = /(?<!\bnot\s)\b(grinning|grin|teasing|playful|fast-talking|fast talking|bright|cocky|brash|loud|quick|excited|bubbly|cheerful|smug|mocking|bouncy|energetic|peppy|chirpy|explosive|fiery|thrilled|sassy|boisterous|rowdy)\b,?\s*/gi;   // "not loud" stays
const RULES = /(sappy|exclamation mark|real yell|raises it|only on lines)/i;   // whole sentences about loudness rules or anti-sappiness
export function moodDirection(d) {
    const kept = String(d).split(/(?<=[.;])\s+/).filter((s) => s.trim() && !RULES.test(s));
    return kept.join(' ').replace(/\bwith a (laugh|grin) in it\b,?\s*/gi, '').replace(BRIGHT, '').replace(/\b(and|or)\s+(?=[.,;])/g, '').replace(/,\s*,/g, ',').replace(/\s+([.,;:])/g, '$1').replace(/:\s*([.,;])/g, '$1').replace(/\s{2,}/g, ' ').replace(/,\s*\./g, '.').replace(/;\s*$/, '.').replace(/;(?=\s+[A-Z])/g, '.').trim();
}
export const moodInstruction = (v, mood, tone) => `This line: ${tone || mood}. ${MOOD[mood]} ${moodDirection(v.instruction)}`.replace(/\s+/g, ' ').trim();

// the passages the mood clips read: the character's own idiom, ~15 s each
const PASSAGE = {
    Mirko: {
        sad: "I don't do this. Sitting around, talking it out. But I keep seeing it. The hallway, the smoke, how slow I was. You train your whole life to be fast, and the one time it counts... Yeah. Pass me the bottle. No, I'm fine. I'm fine. Just tired.",
        warm: "Hey. Look at me. You came back. That's the part that matters, the rest we fix. C'mere, you idiot. No, I'm not gonna hit you. I'm proud of you, all right? There. I said it. Don't make a thing of it. Eat something.",
    },
    Mika: {
        sad: "I kept the keys. Stupid, right? Car's gone, he's gone, and I've got a key ring with nothing on it. I sat in the lot for an hour last night. Didn't even turn the radio on. Just sat there, listening to the heater not work.",
        warm: "Hey. Seatbelt. No, I'm not gonna make fun of you. Not tonight. You looked out for the squirt when I couldn't, and I'm not gonna forget that. So just sit there and let me drive you home, okay? That's all I've got. That's a lot, for me.",
    },
};
// the lines: the chat's own soft lines where it has them (#4, #52), the rest written in each voice
const LINES = [
    { who: 'Mika', mood: 'sad', text: '[tone: quiet, no joke in it] "Those shiny kids tomorrow had their whole lives paid for, Kasura. You bled for every inch of yours."' },
    { who: 'Mika', mood: 'sad', text: '[tone: quiet, dropping the grin] "Guess I won\'t be stealing your couch anymore. Let those rich kids have you from nine to five, Kasura. You still belong to the people who kept you breathing."' },
    { who: 'Mika', mood: 'sad', text: '[tone: low, hollow] "I didn\'t cry at the funeral. Everybody kept saying how strong I was. I just... couldn\'t find where to put it."' },
    { who: 'Mika', mood: 'warm', text: '[tone: soft, no grin] "Hey. Seatbelt. No, I\'m not gonna say anything. I\'m just glad you\'re in the car, okay? That\'s all."' },
    { who: 'Mika', mood: 'warm', text: '[tone: gentle, half a smile] "You know I\'d drive through a wall for you, right? Don\'t answer that. Just... know it."' },
    { who: 'Mirko', mood: 'sad', text: '[tone: low, tired] "Hey. Look at me. You did everything right. Sometimes everything right isn\'t enough. That\'s not on you, rookie."' },
    { who: 'Mirko', mood: 'sad', text: '[tone: quiet, rough] "I had a partner once. Before the agency. He ran in ahead of me and I... wasn\'t fast enough. I don\'t tell that story."' },
    { who: 'Mirko', mood: 'sad', text: '[tone: flat, heavy] "Go home, Kasura. Sleep. I\'ll sit with him. He shouldn\'t wake up alone."' },
    { who: 'Mirko', mood: 'warm', text: '[tone: gruff, gentle] "C\'mere. No, I\'m not gonna hit you. Just... c\'mere. You scared the hell out of me today, you know that?"' },
    { who: 'Mirko', mood: 'warm', text: '[tone: quiet pride] "You did good, rookie. I mean it. Don\'t make me say it twice."' },
];

if (process.env.DRY) {   // DRY=1: print the instructions, render nothing
    for (const who of Object.keys(PASSAGE)) { const v = voiceFor(who); console.log(`${who} base ref ${v.ref}\n  scrubbed: ${moodDirection(v.instruction)}\n  sad line: ${moodInstruction(v, 'sad', 'quiet, no joke in it')}\n  warm line: ${moodInstruction(v, 'warm', 'gruff, gentle')}\n`); }
    process.exit(0);
}
async function tts(body) {
    const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voice_mode: 'clone', language: 'en', output_format: 'wav', ...body }), signal: AbortSignal.timeout(300000) });
    if (!r.ok) throw new Error(`tts ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
}
const ff = (args) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' }).status === 0;
const mp3 = (wav) => { const m = wav.replace(/\.wav$/, '.mp3'); return ff(['-i', wav, '-b:a', '128k', m]) ? path.basename(m) : path.basename(wav); };
const slow = (wav, out, f = 0.93) => ff(['-i', wav, '-af', `atempo=${f}`, '-ac', '1', '-ar', '24000', out]);

// 1. the mood clips: the base voice reading its passage under the mood tier
const moodRef = (stem, mood) => `${stem.replace(/\.wav$/i, '')}_${mood}.wav`;
const refs = {};
for (const who of Object.keys(PASSAGE)) {
    const v = voiceFor(who);
    for (const mood of ['sad', 'warm']) {
        const name = moodRef(v.ref, mood), file = path.join(REFS, name);
        if (!fs.existsSync(file) || process.env.REBUILD) {
            console.log(`ref  ${name}`);
            const buf = await tts({ text: PASSAGE[who][mood], reference_audio_filename: v.ref, instruction: `This passage: ${mood}. ${MOOD[mood]} ${moodDirection(v.instruction)}`, nocache: true });
            fs.writeFileSync(file, buf);
            fs.writeFileSync(path.join(TXT, name.replace(/\.wav$/, '.txt')), PASSAGE[who][mood] + '\n');
        }
        fs.copyFileSync(file, path.join(OUT, `ref-${who.toLowerCase()}-${mood}.wav`)); refs[`${who}:${mood}`] = mp3(path.join(OUT, `ref-${who.toLowerCase()}-${mood}.wav`));
    }
    fs.copyFileSync(path.join(REFS, v.ref), path.join(OUT, `ref-${who.toLowerCase()}-base.wav`)); refs[`${who}:base`] = mp3(path.join(OUT, `ref-${who.toLowerCase()}-base.wav`));
}

// 2. the lines, three or four ways
const rows = [];
for (const [n, L] of LINES.entries()) {
    const v = voiceFor(L.who), tone = toneOf(L.text), text = plain(L.text), page = { kind: 'say', who: L.who, text: L.text };
    const variants = {
        now: { ref: v.ref, instruction: breezeInstruction(v, page) },
        dir: { ref: v.ref, instruction: moodInstruction(v, L.mood, tone) },
        clip: { ref: moodRef(v.ref, L.mood), instruction: moodInstruction(v, L.mood, tone) },
    };
    const files = {};
    for (const [k, o] of Object.entries(variants)) {
        const wav = path.join(OUT, `${n + 1}-${L.who.toLowerCase()}-${k}.wav`);
        console.log(`${n + 1} ${L.who} ${k}`);
        try { fs.writeFileSync(wav, await tts({ text, reference_audio_filename: o.ref, instruction: o.instruction })); files[k] = mp3(wav); } catch (e) { console.log('  failed:', e.message); }
    }
    if (L.mood === 'sad' && files.clip) { const w = path.join(OUT, `${n + 1}-${L.who.toLowerCase()}-slow.wav`); if (slow(path.join(OUT, `${n + 1}-${L.who.toLowerCase()}-clip.wav`), w)) files.slow = mp3(w); }
    rows.push({ n: n + 1, who: L.who, mood: L.mood, tone, text, files, instructions: Object.fromEntries(Object.entries(variants).map(([k, o]) => [k, o.instruction])) });
}
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.wav') && fs.existsSync(path.join(OUT, f.replace(/\.wav$/, '.mp3')))) fs.unlinkSync(path.join(OUT, f));
fs.writeFileSync(path.join(OUT, 'mood-ab.json'), JSON.stringify({ refs, rows }, null, 2));

// 3. the listening page
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LABEL = { now: 'A · now', dir: 'B · direction fix', clip: 'C · mood clip', slow: 'D · mood clip, slower' };
let html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mood voices</title><style>
body{font:15px system-ui;background:#111;color:#eee;margin:16px;max-width:720px}h1{font-size:20px}h2{font-size:17px;margin:28px 0 6px;color:#fbbf24}h3{font-size:14px;color:#9ca3af;margin:18px 0 4px;font-weight:600}
.line{margin:14px 0 20px;padding:12px;background:#1b1b1b;border-radius:10px}.t{color:#9ca3af;font-size:13px}.q{margin:4px 0 8px}
.v{display:grid;grid-template-columns:150px 1fr;gap:6px 10px;align-items:center;margin:4px 0}.v b{font-weight:600;font-size:13px}audio{width:100%;height:34px}
.refs .v{grid-template-columns:150px 1fr}.note{color:#9ca3af;font-size:13px;line-height:1.45}
</style><h1>Mood voices: sad and affectionate takes</h1>
<p class="note">Same base voice every time. <b>A</b> is what plays today. <b>B</b> changes only the acting note (the tone leads, a sad or affectionate sentence follows, the grin words are scrubbed from the standing direction). <b>C</b> also swaps the clone clip for a sad or tender clip of the same voice. <b>D</b> is C slowed 7% with the pitch kept (sad lines only).</p>`;
for (const who of Object.keys(PASSAGE)) {
    html += `<h2>${who}</h2><div class="refs"><h3>The clips the clones copy</h3>`;
    for (const k of ['base', 'sad', 'warm']) html += `<div class="v"><b>${k === 'base' ? 'base (today)' : k === 'sad' ? 'sad clip' : 'affectionate clip'}</b><audio controls preload="none" src="${refs[`${who}:${k}`]}"></audio></div>`;
    html += `</div>`;
    for (const mood of ['sad', 'warm']) {
        html += `<h3>${mood === 'sad' ? 'Sad lines' : 'Affectionate lines'}</h3>`;
        for (const r of rows.filter((x) => x.who === who && x.mood === mood)) {
            html += `<div class="line"><div class="t">#${r.n} · [tone: ${esc(r.tone)}]</div><div class="q">${esc(r.text)}</div>`;
            for (const k of ['now', 'dir', 'clip', 'slow']) if (r.files[k]) html += `<div class="v"><b>${LABEL[k]}</b><audio controls preload="none" src="${r.files[k]}"></audio></div>`;
            html += `</div>`;
        }
    }
}
fs.writeFileSync(path.join(OUT, 'index.html'), html);
console.log('done ->', path.join(OUT, 'index.html'));
