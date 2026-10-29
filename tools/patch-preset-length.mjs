// 2026-10-28: one step up in reply length for "Claude Story Engine - Tight". The ladder in the preset is Short, 300–450 (the
// tight one with the talk/narration/hand-back rules), Medium (300–550, stock text), Long (550–900, stock text). The stock Medium
// prompt loses every rule the 450 one carries, so this adds a new rung, "📏 Length — 400–600", that keeps the 450 text with the
// numbers raised (400–600, hard stop 650, a mostly-talk reply may run 250), enables it in the order, disables the 450 one, and
// moves the Director's final reminder (which repeats the figure) to the same number. Context (250K) and max tokens (32K) are
// untouched: a 600-word reply is ~800 tokens and the prompt sits near 60K.
//   node tools/patch-preset-length.mjs      (backs the preset up first; then restart the engine + profile round-trip, see memory)
import fs from 'node:fs';
const F = 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/OpenAI Settings/Claude Story Engine - Tight.json';
fs.copyFileSync(F, F + '.pre-length-20261028.bak');
const p = JSON.parse(fs.readFileSync(F, 'utf8'));
const byId = Object.fromEntries(p.prompts.map((x) => [x.identifier, x]));
const old = byId.vd_len_450; if (!old) throw new Error('no vd_len_450');

const NEW_ID = 'vd_len_600';
let content = old.content;
for (const [a, b] of [['300–450 words of prose', '400–600 words of prose'], ['hard stop at 500', 'hard stop at 650'], ['mostly talk may run 200', 'mostly talk may run 250']]) {
    if (content.split(a).length !== 2) throw new Error('anchor not found once: ' + a);
    content = content.replace(a, b);
}
if (!byId[NEW_ID]) p.prompts.push({ ...old, identifier: NEW_ID, name: '📏 Length — 400–600', content });
else byId[NEW_ID].content = content;

for (const o of p.prompt_order || []) {
    const order = o.order || [];
    const at = order.findIndex((e) => e.identifier === 'vd_len_450'); if (at < 0) continue;
    order[at].enabled = false;
    if (!order.some((e) => e.identifier === NEW_ID)) order.splice(at + 1, 0, { identifier: NEW_ID, enabled: true });
    else order.find((e) => e.identifier === NEW_ID).enabled = true;
}

const jb = byId.jailbreak; const A = 'One scene, 300–450 words of prose'; if (jb.content.split(A).length !== 2) throw new Error('reminder anchor');
jb.content = jb.content.replace(A, 'One scene, 400–600 words of prose');

fs.writeFileSync(F, JSON.stringify(p, null, 4));
console.log(`patched: ${NEW_ID} enabled, vd_len_450 disabled, reminder moved to 400–600; context ${p.openai_max_context}, max tokens ${p.openai_max_tokens}`);
