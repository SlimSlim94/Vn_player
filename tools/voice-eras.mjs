// 2026-11-01: the cached clips the phone actually played, listed per reply so two stretches of the story can be compared
// (tools/voice-eras.py measures them). node tools/voice-eras.mjs <from>-<to> [<from>-<to> ...] > eras.json
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parse } from '../public/parse.mjs';
import { keyOf, toneOf } from '../voices.mjs';

const CHAT = process.env.VNP_CHAT || 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/group chats/2026-10-16@01h24m27s524ms.jsonl';
const DIR = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'voices');
const msgs = fs.readFileSync(CHAT, 'utf8').trim().split('\n').slice(1).map((l) => JSON.parse(l));
const out = [];
for (const range of process.argv.slice(2)) {
    const [a, b] = range.split('-').map(Number);
    for (let i = a; i <= b; i++) {
        const m = msgs[i]; if (!m || m.is_user) continue;
        for (const p of parse(m.mes, {}).pages) {
            if (p.kind !== 'say') continue;
            const h = crypto.createHash('sha1').update(keyOf(p.who, p.text)).digest('hex');
            const f = ['wav', 'mp3'].map((e) => path.join(DIR, `${h}.${e}`)).find((x) => fs.existsSync(x)); if (!f) continue;
            out.push({ era: range, msg: i, model: m.extra?.model || '', who: p.who, tone: toneOf(p.text), file: f, born: fs.statSync(f).birthtime });
        }
    }
}
process.stdout.write(JSON.stringify(out));
