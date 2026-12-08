// Reaction-chain A/B (2026-11-08). A SANDBOX: its own headless SillyTavern tab with every save blocked; the Run 3 group is opened
// and its chat REPLACED IN MEMORY by a test scene (never written to disk), then the writer runs twice with the live preset (A) and
// twice with the reaction rule changed in memory (B). Output: JSON + the <react> blocks.
//   node tools/test-react-chain.mjs <out.json>
import fs from 'node:fs';
import YAML from 'yaml';
import { chromium } from 'playwright';
const ST = 'C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging';
const OUT = process.argv[2] || 'react-chain.json';
const VARIANTS = (process.argv[3] || 'A,B,A,B').split(',');
const cfg = YAML.parse(fs.readFileSync(`${ST}/config.yaml`, 'utf8'));
const creds = cfg.basicAuthMode ? { username: String(cfg.basicAuthUser.username), password: String(cfg.basicAuthUser.password) } : undefined;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ httpCredentials: creds, viewport: { width: 1280, height: 900 } });
await context.addInitScript(() => { try { localStorage.setItem('vnfx_engine', '1'); } catch { } });
const page = await context.newPage();
const blocked = [];
await page.route(/\/api\/(?:chats\/(?:group\/)?save|chats\/save|settings\/save|worldinfo\/edit|groups\/edit|characters\/edit|characters\/merge-attributes|backups)/, (r) => { blocked.push(r.request().url().replace(/^.*\/api\//, '')); r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
await page.goto('http://127.0.0.1:8000/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForSelector('#rm_print_characters_block .character_select, #rm_print_characters_block .group_select', { state: 'attached', timeout: 90000 });
await page.waitForTimeout(3000);
await page.evaluate(async () => { await SillyTavern.getContext().executeSlashCommandsWithOptions('/go Run 3 · Boom'); });
await page.waitForFunction(() => SillyTavern.getContext().groupId === '1794169998037' && document.querySelectorAll('#chat .mes').length > 0, null, { timeout: 60000 });
await page.waitForTimeout(2500);

const SCENE = `<scene bg="ua_cafeteria" time="noon"/>
Day 4. Lunch Rush's line runs out the door and the Class 1-A table is louder than the line. Mina is narrating Kaminari's failed flirting with the lunch lady like a nature documentary; Kirishima is on his third curry; Bakugo is eating like the food insulted him; Jiro has one earbud in and is pretending not to listen to any of them. Then Momo sets her tray down across from you, very precisely, and the table goes quiet one person at a time.

<say who="Momo">[tone: composed, too polite] "Your bag was open in the locker room this morning. I wasn't looking. I saw it anyway."</say> She folds her hands. <say who="Momo">"A Halcyon vial. Unlabelled. There is a ration list for that drug, Kasura, and I could recite it to you. So either you are very important, or you are a criminal."</say>

<say who="Mina">[tone: whisper-shriek] "Oh my GOD."</say>

<say who="Momo">[tone: quiet, steady] "Which is it?"</say>

Six pairs of eyes. Even Bakugo has stopped chewing.`;
const USER = `I put my chopsticks down, look Momo dead in the eye and tell her it's my six-year-old brother's medicine, he dies without it, and if she goes through my bag again she can explain to him why his dose is gone.`;

const OLD_START = '- Reactions: in a scene with three or more people present';
const NEW_REACT = `- Reactions: in a scene with three or more people present, right after a line that truly lands (a reveal, a confession, a threat, a jaw-dropper), you may add ONE <react> block of the instant reactions of two to five people who are there, each in their own voice and tone note. The reactions bounce off EACH OTHER, not only off the line: a later reaction may answer an earlier one (someone snaps at the person who gasped, a third laughs at both, a fourth shuts them all up), so the block plays like a quick crowd ping-pong in which the room reacts to itself: <react><say who="Mina">[tone: squealing] "He said WHAT?"</say><say who="Bakugo">[tone: snapping at Mina] "Shut up, Pinky, I'm listening."</say><say who="Kirishima">[tone: laughing at Bakugo] "Dude, you're blushing."</say></react>. Each reaction is one short sentence, a word or a sound, never a reply that moves the argument on; say who a reaction is aimed at in its tone note when it answers someone ("[tone: snapping at Mina]"). At most one block per reply, never in a two-person scene. A longer or important response is not a reaction: give it its own <say> after the block. Outside the block, the people in the scene keep reacting to each other in ordinary lines too (a side comment, a jab, an elbow in the ribs, someone answering someone else's reaction), as long as {{user}} stays the centre of the scene.`;

const run = (variant) => page.evaluate(async ({ variant, SCENE, USER, OLD_START, NEW_REACT }) => {
    const ctx = SillyTavern.getContext();
    const pr = ctx.chatCompletionSettings.prompts.find((p) => p.identifier === 'v3_markup');
    if (!pr.__orig) pr.__orig = pr.content;
    if (variant === 'B') { const a = pr.__orig.indexOf(OLD_START); const b = pr.__orig.indexOf('\n', a); pr.content = pr.__orig.slice(0, a) + NEW_REACT + pr.__orig.slice(b); } else pr.content = pr.__orig;
    const chat = ctx.chat; chat.splice(0, chat.length);
    const now = new Date().toISOString();
    chat.push({ name: 'Narrator', is_user: false, is_system: false, send_date: now, mes: SCENE, extra: {}, original_avatar: 'MHA Narrator R3.png', swipes: [SCENE], swipe_id: 0 });
    chat.push({ name: ctx.name1, is_user: true, is_system: false, send_date: now, mes: USER, extra: {} });
    const t0 = Date.now();
    await ctx.executeSlashCommandsWithOptions('/trigger await=true');
    for (let i = 0; i < 240 && chat.length < 3; i++) await new Promise((r) => setTimeout(r, 1000));
    for (let i = 0; i < 240 && document.querySelector('#send_but')?.classList.contains('displayNone'); i++) await new Promise((r) => setTimeout(r, 1000));
    const reply = chat[2]?.mes || '';
    return { variant, secs: Math.round((Date.now() - t0) / 1000), reply, ruleApplied: variant === 'B' ? pr.content.includes('bounce off EACH OTHER') : !pr.content.includes('bounce off EACH OTHER') };
}, { variant, SCENE, USER, OLD_START, NEW_REACT });

const results = [];
for (const v of VARIANTS) {
    let r = null;
    for (let k = 0; k < 4 && !r; k++) { try { r = await run(v); } catch (e) { console.log(`  ${v}: ${String(e.message).slice(0, 160)} -> waiting 90 s`); await new Promise((res) => setTimeout(res, 90000)); } }
    if (!r) { console.log(`  ${v}: gave up`); continue; }
    results.push(r);
    const reacts = [...r.reply.matchAll(/<react\b[^>]*>([\s\S]*?)<\/react>/gi)].map((m) => [...m[1].matchAll(/<say\b[^>]*who="([^"]*)"[^>]*>([\s\S]*?)<\/say>/gi)].map((s) => `${s[1]}: ${s[2].trim()}`));
    console.log(`\n=== ${v} (${r.secs}s, rule ok ${r.ruleApplied}) react blocks: ${reacts.length}`);
    for (const b of reacts) console.log('  ' + b.join('\n  '));
}
fs.writeFileSync(OUT, JSON.stringify({ results, blocked }, null, 2));
console.log('\nsaves blocked:', blocked.length);
await browser.close();
