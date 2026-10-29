// 2026-10-29: two rules the user asked for after Opus 4.6's reply #403 "spoke for me a few times and built the scene without
// choosing for me", applied to BOTH presets (Tight + Opus 4.6), in the rule sections and in the Director's final reminder
// (which ST places after the user's message on every turn = the permanent note at the end of each input).
// 1. Sean's lines: beyond the message's content he may get the SMALL lines that keep the scene moving, in his voice and in
//    the message's spirit, as long as they decide nothing (the old text banned every extra line).
// 2. Stance over ratio: reactions follow each person's standing and stake, not a quota ("at most two impressed voices",
//    "never concede in the same reply" made agreement and dissent feel forced both ways); agreement when earned, friction
//    when not, a slight lean his way over the story because he keeps earning it.
//   node tools/patch-preset-stance.mjs      (backs both up; then engine restart + profile round-trip, see memory)
import fs from 'node:fs';
const DIR = 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/OpenAI Settings/';
for (const file of ['Claude Story Engine - Tight.json', 'Claude Story Engine - Opus 4.6.json']) {
    const F = DIR + file; fs.copyFileSync(F, F + '.pre-stance-20261029.bak');
    const p = JSON.parse(fs.readFileSync(F, 'utf8')); const by = Object.fromEntries(p.prompts.map((x) => [x.identifier, x]));
    const sub = (id, a, b) => { const x = by[id]; if (!x) throw new Error(`${file}: no prompt ${id}`); if (x.content.split(a).length !== 2) throw new Error(`${file} ${id}: anchor not found once: ${a.slice(0, 70)}`); x.content = x.content.replace(a, b); };

    // ---- 1. Sean's lines: the small lines that keep the scene moving are welcome; nothing that decides for him
    sub('v3_sean',
        'Elaborate the what-he-said, never invent a new what: no new decisions, reveals or topics. Beyond what the message covers, never write a new line for him: no answer to a question the message didn\'t answer, no reply to a greeting or a jab it didn\'t address, no comeback, no confession, no muttered half-line, no lyric on his lips. If the message gave him nothing to say, he says nothing, and the room pushes on the silence instead.',
        'Elaborate the what-he-said, never invent a new what: no new decisions, reveals or topics. Beyond what the message covers, he may get the small lines that keep the scene moving when the scene needs them (a dry comeback, an answer to a greeting, the practical word that gets them through a door, the half-line that lets someone else talk), in his sparing voice and in the spirit of the message, as long as they decide nothing: no new choice, commitment, refusal, acceptance, reveal, confession, memory or declared feeling is put in his mouth, and every question that matters still waits for the user. These lines serve the scene, never steer it: if a line would move him somewhere the message did not send him, leave it unsaid. If the message gave him nothing to say and the scene does not need him to, he says nothing, and the room pushes on the silence instead.');

    // ---- 2. Stance over ratio
    sub('v3_people',
        'Don\'t run the same chorus every reply. A room never agrees: when the user\'s note says people are impressed, show it in at most two voices and give a third a different read (doubt, cost, jealousy, boredom). Populated means present, not all speaking.',
        'Don\'t run the same chorus every reply. Reactions are not a ratio to hit, in either direction. Each person answers from where they already stand with him (the chat, the HUD minds, the lorebook) and from what they want in this scene: an ally can be on his side and still fight him on the method; a rival can be against him and still grant a fact; a stranger judges the act, not the man. When an act is plainly right or plainly wrong the room may well agree, and then the agreement sounds different in every mouth (relief, a grudging nod, a joke, silence); don\'t manufacture a dissenter, and don\'t manufacture applause. Over the story the lean is slightly in his favour because he keeps earning it, never because he is the lead. Populated means present, not all speaking.');
    sub('v3_story',
        'Neutrals keep their job: officials, medics, staff and bystanders hold their own doubt for the whole scene; at most one comes round per scene, and only after seeing something. Rivals never admit he was right in the reply he said it.',
        'Neutrals keep their job: officials, medics, staff and bystanders judge what they see and owe him nothing; one may come round in a scene, only after seeing something, and the rest stay where they were. Rivals don\'t admit he was right in the same breath, but they can grant a fact and keep the fight.');
    sub('v3_sean',
        'His presence has weight and consequences, but nobody fawns: rivals push back, enemies take it as a challenge, allies are not impressed on cue.',
        'His presence has weight and consequences, but nobody fawns and nobody sulks on cue: rivals push back, enemies take it as a challenge, allies answer from their real standing with him, impressed when he has earned it and not shy to say so.');

    // ---- the final reminder (after the user's message, every turn): both rules in one breath
    sub('jailbreak',
        'Play {{user}}\'s short message at full strength (a sharper line in his sparing voice, every choice exactly as given, nothing added he didn\'t choose; a reply with no new message from him gives him nothing new), then let the world answer from each person\'s own stake, without fawning: neutrals keep their doubt, rivals never concede in the same reply, nobody checks in on his feelings.',
        'Play {{user}}\'s short message at full strength (a sharper line in his sparing voice, every choice exactly as given; the small lines that keep the scene moving are welcome, nothing that decides for him; a reply with no new message from him gives him nothing new), then let the world answer from each person\'s own stake and standing with him: allies on his side but not blind, rivals against him but fair to a fact, strangers judging the act; agreement when he earns it, friction when he hasn\'t, never a quota either way, and nobody checks in on his feelings.');

    fs.writeFileSync(F, JSON.stringify(p, null, 4)); console.log('patched', file);
}
