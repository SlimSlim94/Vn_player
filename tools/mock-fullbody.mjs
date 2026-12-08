// A look at full-body staging without changing the player (2026-11-09, user: "show me examples of how it would look if we
// used full body sprites without making the changes official yet"): the live page, then each actor's sheet re-placed so its
// bottom edge (the feet of a full-body sheet) sits on the dialogue deck and nothing is faded, at two sizes; then a walk-on's
// page (a head-to-thigh crop) the same way, to show what a cropped sheet does in that staging. Navigation only.
//   node tools/mock-fullbody.mjs <outDir> [message index with a walk-on] [walk-on name]
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const [out = '.impeccable/review/fullbody', npcMsg = '34', npc = 'Hebi'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true }); const ctx = await b.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' }); const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 });
const mock = (scale) => p.evaluate((scale) => {
    const fr = document.querySelector('#frame').getBoundingClientRect(), deck = document.querySelector('#sub').getBoundingClientRect();
    const deckTop = deck.top - fr.top; const actors = [...document.querySelectorAll('.actor')]; const n = actors.length;
    const S = Math.round(Math.min(deckTop - 6, fr.width * (n === 1 ? 1 : n === 2 ? 0.8 : 0.7) * scale));
    for (const a of actors) { a.style.setProperty('--sw', `${S}px`); a.style.setProperty('--top', `${Math.round(deckTop - S)}px`); a.style.setProperty('--cut-a', '1'); a.style.setProperty('--cut-b', '1'); }
    return { n, S, deckTop: Math.round(deckTop), fw: Math.round(fr.width), fh: Math.round(fr.height) };
}, scale);
await p.evaluate(() => { window.vnp.S.voice = false; const i = window.vnp.S.pages.findIndex((x) => x.kind === 'say'); if (i >= 0) window.vnp.show(window.vnp.S.cur, i); });
await p.waitForTimeout(2200); await p.screenshot({ path: `${out}/1-current.png` });
console.log('big', JSON.stringify(await mock(1))); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/2-fullbody-big.png` });
console.log('fit', JSON.stringify(await mock(0.72))); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/3-fullbody-smaller.png` });
await p.evaluate(([mi, who]) => { window.vnp.show(Number(mi), 0); const pg = window.vnp.S.pages.findIndex((x) => x.kind === 'say' && x.who === who); if (pg >= 0) window.vnp.show(Number(mi), pg); }, [npcMsg, npc]);
await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/4-npc-current.png` });
console.log('npc', JSON.stringify(await mock(1))); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/5-npc-fullbody.png` });
await b.close();
