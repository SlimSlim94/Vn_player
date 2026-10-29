// 2026-10-28: the voices sounded neutral in every scene. The player's TTS takes a per-line delivery note ([tone: ...] inside
// <say>), but the only instruction asking for one was VN-FX's in-chat injection, which runs only while VN-FX's own voice
// playback is on in the ST tab, never in the player's engine tab: 0 cues in the last 131 lines. This adds "🔊 Voice acting"
// to "Claude Story Engine - Tight" right after the formatting prompt that defines <say>, so the writer marks delivery whenever
// it moves off a character's resting voice, and tone follows the scene (fight, grief, comedy, a whisper in a hospital).
//   node tools/patch-preset-tone.mjs      (backs the preset up first; then restart the engine + profile round-trip, see memory)
import fs from 'node:fs';
const F = 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/OpenAI Settings/Claude Story Engine - Tight.json';
fs.copyFileSync(F, F + '.pre-tone-20261028.bak');
const p = JSON.parse(fs.readFileSync(F, 'utf8'));
const ID = 'vd_voice_tone';
const content = `### Voice acting
Every spoken line is performed aloud by a voice actor who knows each character's resting voice but not the scene. Tell them how the line is delivered: start the line inside its <say> tag, before the opening quote, with a short acting note of 2–6 words, [tone: ...].
- Give one to every line whose delivery moves off the speaker's resting manner, which in a charged scene is nearly every line: [tone: shouting over the blast], [tone: low, shaking, trying not to cry], [tone: cold fury, very quiet], [tone: panicked, words tumbling], [tone: smug, drawn out], [tone: hushed, hospital-quiet], [tone: deadpan], [tone: bright, teasing].
- The note follows the scene and the moment inside it: a fight is breathless and loud, a sickbed is hushed, a roast is quick and grinning, and a calm character in a crisis still cracks. Someone hiding a feeling plays the cover, with the leak in the note ([tone: casual, a crack under it]).
- Lines delivered in the speaker's resting manner take no note. Inside a line, [laugh], [chuckle], [sigh], [gasp] or [cough] goes exactly where the character audibly does it.
- Notes never appear in narration, are never explained, and do not count toward the length. Example: <say who="Kirishima">[tone: hoarse, forcing a grin] "Told you I'd hold."</say>`;
const fmt = p.prompts.find((x) => /Tag every spoken line/.test(x.content || ''));
if (!fmt) throw new Error('no formatting prompt');
if (!p.prompts.some((x) => x.identifier === ID)) p.prompts.push({ identifier: ID, name: '🔊 Voice acting', role: fmt.role || 'system', content, system_prompt: false, marker: false, injection_position: fmt.injection_position ?? 0, injection_depth: fmt.injection_depth ?? 4, forbid_overrides: false });
else p.prompts.find((x) => x.identifier === ID).content = content;
let placed = 0;
for (const o of p.prompt_order || []) {
    const order = o.order || []; const at = order.findIndex((e) => e.identifier === fmt.identifier); if (at < 0) continue;
    const have = order.findIndex((e) => e.identifier === ID); if (have >= 0) order.splice(have, 1);
    order.splice(order.findIndex((e) => e.identifier === fmt.identifier) + 1, 0, { identifier: ID, enabled: true }); placed++;
}
fs.writeFileSync(F, JSON.stringify(p, null, 4));
console.log(`added ${ID} after ${fmt.identifier} (${fmt.name}, enabled in ${placed} order lists)`);
