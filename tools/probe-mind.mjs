// Thought strip probe (2026-11-08): phone shots of the strip closed / open / after tapping another character's pill.
//   node tools/probe-mind.mjs [tag]   -> .impeccable/review/mind-<tag>-*.png
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const tag = process.argv[2] || 'now';
fs.mkdirSync('.impeccable/review', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 }).catch(() => errs.push('no subtitle'));
await page.waitForFunction(() => window.vnp?.S?.mode === 'play', null, { timeout: 600000 }).catch(() => errs.push('still not in play mode'));
await page.waitForTimeout(2500);
const state = () => page.evaluate(() => {
    const b = document.querySelector('#mind-bar'); const r = b?.getBoundingClientRect();
    return { hidden: b?.hidden, cls: b?.className, who: document.querySelector('#sub-who')?.textContent?.trim(), page: window.vnp.S.page,
        pills: [...document.querySelectorAll('#mind-bar .mind-pill')].map((p) => (p.classList.contains('on') ? '*' : '') + p.textContent),
        quote: (document.querySelector('#mind-bar .mind-quote') || document.querySelector('#mind-bar .mind-line'))?.textContent?.trim().slice(0, 70),
        box: r && [Math.round(r.top), Math.round(r.height), Math.round(r.width)] };
});
// find a beat where the speaker has a thought (the case where tapping another pill did nothing)
const minds = await page.evaluate(() => [...document.querySelectorAll('#mind-bar .mind-pill')].map((p) => p.dataset.mind));
console.log('minds', minds.join(', '), 'reply', await page.evaluate(() => window.vnp.S.cur));
const pages = await page.evaluate(() => window.vnp.S.pages.length);
for (let i = 0; i < pages; i++) {
    const p = await page.evaluate((i) => { window.vnp.show?.(window.vnp.S.cur, i); const x = window.vnp.S.pages[i]; return x?.kind === 'say' ? window.vnp.canon(x.who) : null; }, i);
    if (p && minds.includes(p)) { console.log('speaker with a thought at page', i, p); break; }
}
await page.waitForTimeout(1200);
console.log('closed', JSON.stringify(await state()));
await page.screenshot({ path: `.impeccable/review/mind-${tag}-1closed.png` });
await page.evaluate(() => document.querySelector('#mind-bar [data-mind-toggle]')?.click()); await page.waitForTimeout(700);
console.log('open', JSON.stringify(await state()));
await page.screenshot({ path: `.impeccable/review/mind-${tag}-2open.png` });
const other = await page.evaluate(() => { const p = [...document.querySelectorAll('#mind-bar .mind-pill')].find((x) => !x.classList.contains('on')); p?.click(); return p?.dataset.mind; });
await page.waitForTimeout(700);
console.log('tapped', other, JSON.stringify(await state()));
await page.screenshot({ path: `.impeccable/review/mind-${tag}-3tapped.png` });
// a short swipe on the open thought (60px: under the frame's 100px take-swipe, so a test can never start a new take)
const take0 = await page.evaluate(() => document.querySelector('#take')?.textContent);
const swiped = await page.evaluate(() => {
    const el = document.querySelector('#mind-bar .mind-quote'); const r = el.getBoundingClientRect();
    const mk = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: r.top + 10 });
    el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [mk(r.left + 200)], changedTouches: [mk(r.left + 200)] }));
    el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [mk(r.left + 140)] }));
    return true;
});
await page.waitForTimeout(500);
console.log('swiped', swiped, JSON.stringify(await state()), 'take', take0, '->', await page.evaluate(() => document.querySelector('#take')?.textContent));
await page.screenshot({ path: `.impeccable/review/mind-${tag}-4swiped.png` });
await page.evaluate(() => document.querySelector('#mind-bar [data-mind-toggle]')?.click()); await page.waitForTimeout(500);
console.log('closed again', JSON.stringify(await state()));
await page.screenshot({ path: `.impeccable/review/mind-${tag}-5closed.png` });
console.log(errs.join('\n') || 'no errors');
await browser.close();
