// 2026-10-29: "Claude Story Engine - Opus 4.6", a copy of the Tight preset tuned for Claude Opus 4.6 (the user wants to judge
// its creativity for himself). The Tight rules stay (they were written against 5.5's flatness and they hold); the edits are
// for 4.6's own habits: a wider stock-phrase list (its signature tics: "something shifts", "the silence stretches", "for a
// long moment", "a muscle in his jaw", "something in his chest", "the kind of X that", "and that's the thing", negated
// description, a resonant closing line after the scene is over), an explicit licence to take the bigger swing in CHOICES
// while keeping the prose plain, and a guard against over-applying the markup (a tone note on every line, a peek for
// everyone). Thinking comes from the profile's model suffix (claude-opus-4-6@high; 'max' is also accepted by 4.6).
//   node tools/make-preset-opus46.mjs      (then the profile + an engine restart so the tab sees the new preset)
import fs from 'node:fs';
const DIR = 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/OpenAI Settings/';
const SRC = DIR + 'Claude Story Engine - Tight.json', OUT = DIR + 'Claude Story Engine - Opus 4.6.json';
const p = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const by = Object.fromEntries(p.prompts.map((x) => [x.identifier, x]));
const sub = (id, a, b) => { const x = by[id]; if (!x) throw new Error('no prompt ' + id); if (x.content.split(a).length !== 2) throw new Error(`${id}: anchor not found once: ${a.slice(0, 60)}`); x.content = x.content.replace(a, b); };

// Director core: bold in what happens, plain in how it is told
sub('main', 'most replies plain, sharp and in motion, the peaks rare and earned.',
    'most replies plain, sharp and in motion, the peaks rare and earned. Be bold in choices and plain in prose: when two moves are open, take the one the reader would not have guessed and the character would really make (the stranger reply, the complication with a price, the ally who says no); surprise lives in what people do and say, never in ornament.');

// Prose: 4.6's own stock phrases, and no closing line after the scene has ended
sub('v3_prose', '"doesn\'t blink", "low and wrong"),',
    '"doesn\'t blink", "low and wrong", "something shifts", "something in his chest", "something in her face", "the silence stretches", "for a long moment", "a muscle in his jaw", "the kind of X that", "and that\'s the thing", "it\'s not nothing", "the word lands", "the word sits there", "tastes copper", "lets out a breath", "exhales slowly", "a sound that isn\'t quite a laugh", "quiet, almost gentle", "the way he says it", "somewhere, something"),');
sub('v3_prose', 'The reply ends on the last spoken line or the last physical move in the room:',
    'The reply ends on the last spoken line or the last physical move in the room, never on a resonant closing sentence that sums the scene up or tells the reader what it meant:');

// Markup: use the app\'s tools where they earn it, not everywhere (4.6 applies rules eagerly)
if (by.v3_markup) {
    by.v3_markup.content = by.v3_markup.content.trimEnd() + '\n- Every mark is optional and earns its place: most lines carry no tone note, most replies have no closeup, no card and no kinetic text, and a <peek> goes only to people whose inner state the reader needs. A reply that uses every tool is a reply that trusts none of them.';
}

// The final reminder: one sentence that repeats the swing/plain pairing, since the reminder is what 4.6 weighs most
sub('jailbreak', 'The cast want things of their own and talk about the world, not about him.',
    'The cast want things of their own and talk about the world, not about him. Bold choices, plain prose: the unexpected move, told in talk and one concrete detail.');

p.reasoning_effort = 'high';
fs.writeFileSync(OUT, JSON.stringify(p, null, 4));
console.log(`wrote ${OUT} (${p.prompts.length} prompts; main +${by.main.content.length} chars)`);
