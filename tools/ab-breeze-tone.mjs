// 2026-11-01: did the voices go flat with Argon? Argon tags ~95% of lines with [tone: ...] (Claude ~63%), and the Breeze
// instruction said "This line, whatever the usual manner: <tone>", so a plain tone ("dry", "calm, literal") replaced the
// character's direction. The same story lines through Breeze three ways, same clone:
//   now   = direction + "This line, whatever the usual manner: <tone>."   (as played since 2026-10-28)
//   blend = direction + "This line: <tone>."                              (the tone shades the character)
//   dir   = direction only                                                  (an untagged line)
//   node tools/ab-breeze-tone.mjs [chatfile]   -> .impeccable/review/tone-<n>-<who>-<variant>.wav + tone-ab.json
import fs from 'node:fs';
import path from 'node:path';
import { voiceFor, toneOf } from '../voices.mjs';
import { plain } from '../public/parse.mjs';

const BREEZE = process.env.VNP_BREEZE || 'http://127.0.0.1:8004';
const OUT = new URL('../.impeccable/review/', import.meta.url);
const CHAT = process.argv[2] || 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/group chats/2026-10-16@01h24m27s524ms.jsonl';
const WANT = ['Mirko', 'Momo', 'Midnight', 'Bakugo', 'Sean', 'Kaminari', 'All Might', 'Kirishima', 'Todoroki', 'Iida', 'Midoriya'];
// TONE_RE=<regex>: only lines whose note matches (e.g. the resting cues: dry|calm|flat|even|steady|deadpan); TAG names the files
const TONE_RE = process.env.TONE_RE ? new RegExp(process.env.TONE_RE, 'i') : null;
const TAG = process.env.TAG || 'tone';

// the latest Argon lines: one or two per main character, each with a tone note
const msgs = fs.readFileSync(CHAT, 'utf8').trim().split('\n').slice(1).map((l) => JSON.parse(l));
const picked = []; const per = {};
for (let i = msgs.length - 1; i >= 0 && picked.length < 10; i--) {
    const m = msgs[i]; if (m.is_user || !/argon/.test(m.extra?.model || '')) continue;
    for (const s of String(m.mes).matchAll(/<say\s+who="([^"]+)"[^>]*>([\s\S]*?)<\/say>/g)) {
        const who = s[1], body = s[2], tone = toneOf(body), text = plain(body).replace(/\s+/g, ' ').trim();
        if (!tone || (TONE_RE && !TONE_RE.test(tone)) || !WANT.includes(who) || (per[who] || 0) >= 2 || text.split(' ').length < 6 || picked.length >= 10) continue;
        per[who] = (per[who] || 0) + 1; picked.push({ i, who, tone, text });
    }
}
fs.mkdirSync(OUT, { recursive: true });
const rows = [];
for (const [n, p] of picked.entries()) {
    const v = voiceFor(p.who);
    const variants = { now: `${v.instruction} This line, whatever the usual manner: ${p.tone}.`, blend: `${v.instruction} This line: ${p.tone}.`, dir: v.instruction };
    for (const [name, instruction] of Object.entries(variants)) {
        const r = await fetch(`${BREEZE}/tts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: p.text, voice_mode: 'clone', reference_audio_filename: v.ref, instruction, language: 'en', output_format: 'wav' }), signal: AbortSignal.timeout(180000) });
        if (!r.ok) { console.log(n, p.who, name, 'HTTP', r.status); continue; }
        const f = path.join(OUT.pathname.replace(/^\/([A-Za-z]:)/, '$1'), `${TAG}-${n + 1}-${p.who.replace(/\W+/g, '').toLowerCase()}-${name}.wav`);
        fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); rows.push({ n: n + 1, msg: p.i, who: p.who, tone: p.tone, variant: name, file: f });
        console.log(n + 1, p.who, name, `[${p.tone}]`);
    }
}
fs.writeFileSync(new URL(`${TAG}-ab.json`, OUT), JSON.stringify({ picked, rows }, null, 2));
