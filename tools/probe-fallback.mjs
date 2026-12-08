// Rig fallback check (2026-11-08): rig on; at each beat with people, screenshot 400 ms after arriving and report which
// actors the rig painted vs show as DOM; then force a WebGL context loss and check everyone still shows.
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage();
const log = []; page.on('pageerror', (e) => log.push('pageerror ' + e.message));
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.vnp?.S?.pages?.length > 0, null, { timeout: 90000 });
await page.waitForTimeout(1500);
const state = () => page.evaluate(() => ({ page: window.vnp.S.page, actors: [...document.querySelectorAll('.actor')].map((a) => { const im = a.querySelector('.sprite img'); return `${a.dataset.key}:${a.classList.contains('rigdrawn') ? 'rig' : 'dom'}:${im && getComputedStyle(im).visibility === 'visible' && im.complete ? 'img-visible' : 'img-hidden'}`; }) }));
for (const target of [4, 15, 18]) {
    for (let k = 0; k < 40; k++) { const cur = await page.evaluate(() => window.vnp.S.page); if (cur >= target) break; await page.evaluate(() => document.querySelector('#btn-next')?.click()); await page.waitForTimeout(250); }
    await page.waitForTimeout(400); console.log('t+0.4s', JSON.stringify(await state())); await page.screenshot({ path: `.impeccable/review/fallback-${target}-early.png` });
    await page.waitForTimeout(2500); console.log('t+2.9s', JSON.stringify(await state()));
}
await page.evaluate(() => document.querySelector('#rig').getContext('webgl').getExtension('WEBGL_lose_context')?.loseContext());
await page.waitForTimeout(1200); console.log('after context loss', JSON.stringify(await state()));
await page.screenshot({ path: '.impeccable/review/fallback-lost.png' });
console.log(log.join('\n') || 'no errors');
await browser.close();
