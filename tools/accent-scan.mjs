// 2026-11-02: user: "Midnight sounds British sometimes can we fix that". Lists a character's spoken lines in the chat with the
// cached clip each one has (voices/<sha1 of keyOf>), so their accent can be scored (scratch classify.py, CommonAccent ECAPA).
//   node tools/accent-scan.mjs <roster key = midnight> [out.json]   -> [{ i, who, text, raw, tone, file|null }]
// DROP=1 deletes those cached clips (after a voice change; they re-render when played), and the character's pieces of a split page
// (speech + narration beats are glued from cached pieces, so a redo would glue the old take back). Unlike forget(), it never calls
// voiceFor, so no walk-on speaker gets pool-assigned.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse, plain } from '../public/parse.mjs';
import { keyOf, keyOfName, toneOf, beats } from '../voices.mjs';

const CHAT = process.env.VNP_CHAT || 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/group chats/2026-10-16@01h24m27s524ms.jsonl';
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const VOICES = path.join(HERE, '..', 'voices');
const want = String(process.argv[2] || 'midnight').toLowerCase();
const msgs = fs.readFileSync(CHAT, 'utf8').trim().split('\n').slice(1).map((l) => JSON.parse(l));
const rows = []; let dropped = 0;
const cached = (who, text) => { const h = crypto.createHash('sha1').update(keyOf(who, text)).digest('hex'); return ['wav', 'mp3', 'ogg', 'bin'].map((x) => path.join(VOICES, `${h}.${x}`)).find((f) => fs.existsSync(f)) || null; };
const drop = (f) => { if (f && process.env.DROP) { fs.unlinkSync(f); dropped++; } };
msgs.forEach((m, i) => {
    if (m.is_user) return;
    for (const p of parse(m.mes, {}).pages) {
        if (p.kind !== 'say' || !plain(p.text) || keyOfName(p.who) !== want) continue;
        const file = cached(p.who, p.text);
        rows.push({ i, who: p.who, text: plain(p.text), raw: p.text, tone: toneOf(p.text), file });
        drop(file); for (const sg of beats(p) || []) if (keyOfName(sg.who) === want) drop(cached(sg.who, sg.text));
    }
});
const out = process.argv[3]; if (out) fs.writeFileSync(out, JSON.stringify(rows, null, 1));
console.log(`${rows.length} ${want} lines, ${rows.filter((r) => r.file).length} cached${process.env.DROP ? `, ${dropped} clips dropped` : ''}`);
