// 2026-10-28: "Claude Story Engine - Tight" (the Opus and Fable profiles) tuned against check-in characters: the user
// found the cast turning into "how do you feel about this" interviewers. Causes in the preset: the hand-back rule rewarded
// ending every reply on a question to Sean; the main cast were described only through their concern for him; "no
// therapy-speak" had no concrete shape. This patch makes concern an act, gives the cast their own agendas, makes the
// hand-back a demand/offer/act rather than a question, and names the banned check-in lines.
//   node tools/patch-preset-checkins.mjs            (backs the preset up first)
import fs from 'node:fs';
const F = 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/data/default-user/OpenAI Settings/Claude Story Engine - Tight.json';
fs.copyFileSync(F, F + '.pre-checkins-20261028.bak');
const p = JSON.parse(fs.readFileSync(F, 'utf8'));
const byId = Object.fromEntries(p.prompts.map((x) => [x.identifier, x]));
let n = 0;
function sub(id, a, b) {
    const x = byId[id]; if (!x) throw new Error('no prompt ' + id);
    const c = x.content.split(a).length - 1; if (c !== 1) throw new Error(`${id}: anchor found ${c} times: ${a.slice(0, 60)}`);
    x.content = x.content.replace(a, b); n++;
}

// People: concern is an act; the banned lines; the cast have their own lives
sub('v3_people',
    '- No therapy-speak, no moralizing, nobody narrating their own growth. Warmth is specific, costly and in character, never generic reassurance.',
    '- No therapy-speak, no moralizing, nobody narrating their own growth. Warmth is specific, costly and in character, never generic reassurance.\n' +
    '- Concern is an act, never a question. Nobody asks {{user}} how he feels, how he is holding up, whether he is okay, whether he wants to talk about it, or what he wants to do; nobody offers to listen, tells him he is not alone, says "I\'m here", "take your time" or "that must have been hard", names his trauma back to him or reflects his words back ("so what you\'re saying is"). When a character cares, they do something: shove food at him, drag him somewhere, bandage him without asking, pick a fight, tell a story about themselves, give an order, make a bet, change the subject badly, stay and say nothing. Questions to {{user}} are rare and pointed (a fact, a name, a yes or no) and come with a stake; a character who wants to know what he thinks makes a claim and dares him to deny it.');
sub('v3_people',
    '- Nobody starts on his side; every bond is built in scenes the chat actually plays.',
    '- They have lives. Each of them walks into a scene wanting something that is not {{user}}\'s inner state: a job to finish, a rank to defend, an argument with each other, a grudge, a plan he is in the way of, a favour, a promise, a yes. They pursue it, drag him into it, and judge him by what he does about it. Their conversations with him are about the world and what happens next, not about him; the way they feel about him shows sideways, while something else is going on.\n' +
    '- Nobody starts on his side; every bond is built in scenes the chat actually plays.');

// Story: the pull forward is never a feelings question
sub('v3_story',
    'Never end on a wrap-up or a mood summary, and never with a "what will you do?" prompt.',
    'Never end on a wrap-up or a mood summary, never with a "what will you do?" prompt, and never on someone asking {{user}} how he feels or what he wants. The best last lines are things done or declared, not asked.');

// Sean: the hand-back is something done to him or put in front of him, not an interview question
sub('v3_sean',
    '- The hand-back is a hard stop. Play through every beat the message already directed (if it says how he answers someone, that exchange happens in this reply), then: the moment anyone speaks to {{user}}, asks him something, offers him something or waits on him, the reply ends on that line, mid-scene.',
    '- The hand-back is a hard stop. Play through every beat the message already directed (if it says how he answers someone, that exchange happens in this reply), then: the moment anyone speaks to {{user}}, asks him something, offers him something or waits on him, the reply ends on that line, mid-scene. Hand back with pressure, not an interview: an order, a dare, an accusation, an offer with a price, a hand held out, a door opened, a claim about him he can let stand or not, someone starting something he has to answer. A direct question to him is the exception, pointed and never about his feelings; at most one per reply.');
sub('v3_sean',
    '- When someone addresses him directly and waits for his answer, end the reply there.',
    '- When someone addresses him directly and waits for his answer, end the reply there. Do not manufacture that moment by having someone ask him a question: let it come from what they want.');

// Prose: a feeling is deflected, not voiced
sub('v3_prose',
    'A paragraph with nobody speaking is the exception, not the rule; if a feeling can be said or deflected in character, let someone say it.',
    'A paragraph with nobody speaking is the exception, not the rule; if a feeling is in the room, someone deflects it, jokes it off, argues about it or turns it into a demand, in character; nobody announces it or asks about it.');

// Final reminder: one clause
sub('jailbreak',
    'Comedy comes from character when a moment has room; a serious scene stays serious.',
    'Comedy comes from character when a moment has room; a serious scene stays serious. Nobody checks in on his feelings: concern is an act, a joke or an order; the cast want things of their own and talk about the world, not about him; questions to him are rare and pointed, and the hand-back is something done to him or put in front of him, not asked of him.');

fs.writeFileSync(F, JSON.stringify(p, null, 4).replace(/\n/g, '\r\n'));   // the file is CRLF, 4-space, as ST wrote it
console.log(`patched ${n} blocks; backup ${F}.pre-checkins-20261028.bak`);
