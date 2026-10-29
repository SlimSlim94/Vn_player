// 2026-10-29: a little more room on the live length rung of "Claude Story Engine - Tight": 400–600 / hard stop 650 becomes
// 400–675 / hard stop 725 (the user: "a little more room to breathe and talk"), in the rung and the Director's reminder.
//   node tools/patch-preset-length2.mjs      (backs the preset up first; then restart the engine + profile round-trip, see memory)
import fs from 'node:fs';
const F = 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/OpenAI Settings/Claude Story Engine - Tight.json';
fs.copyFileSync(F, F + '.pre-length2-20261029.bak');
const p = JSON.parse(fs.readFileSync(F, 'utf8'));
const by = Object.fromEntries(p.prompts.map((x) => [x.identifier, x]));
const sub = (id, a, b) => { const x = by[id]; if (x.content.split(a).length !== 2) throw new Error(`${id}: ${a}`); x.content = x.content.replace(a, b); };
sub('vd_len_600', '400–600 words of prose', '400–675 words of prose');
sub('vd_len_600', 'hard stop at 650', 'hard stop at 725');
sub('jailbreak', 'One scene, 400–600 words of prose', 'One scene, 400–675 words of prose');
by.vd_len_600.name = '📏 Length — 400–675';
fs.writeFileSync(F, JSON.stringify(p, null, 4));
console.log('length rung now 400–675 / hard stop 725');
