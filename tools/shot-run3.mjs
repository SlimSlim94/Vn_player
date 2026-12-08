// Run 3 opening probe (2026-11-08): phone screenshots of the opening's beats + the Player sheet's run switch.
//   node tools/shot-run3.mjs   -> .impeccable/review/run3-*.png
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
fs.mkdirSync('.impeccable/review', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
page.on('response', (r) => { if (r.status() >= 400 && !/favicon|\/sing$|\/api\/voice/.test(r.url())) errs.push(`${r.status()} ${r.url()}`); });
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 }).catch(() => errs.push('no subtitle within 90s'));
await page.waitForTimeout(2500);
const probe = () => page.evaluate(() => ({ who: document.querySelector('#sub-who')?.textContent?.trim(), line: document.querySelector('#sub-line')?.textContent?.trim().slice(0, 90), actors: [...document.querySelectorAll('.actor')].map((a) => a.dataset.key || a.className).slice(0, 6), page: window.vnp?.S?.page, pages: window.vnp?.S?.pages?.length }));
const start = await probe(); console.log('start', JSON.stringify(start));
// go to the first page, then step through and shoot the speakers we care about
await page.evaluate(() => { try { window.vnp.show?.(0); } catch { } });
await page.waitForTimeout(1500);
await page.screenshot({ path: '.impeccable/review/run3-00.png' });
const want = new Set(['Juri', 'Mika', 'Doc', 'Tetsu']); const seen = [];
for (let k = 0; k < 40; k++) {
    const p = await probe();
    if (p.who && want.has(p.who.split(/\s/)[0]) && !seen.includes(p.who)) { seen.push(p.who); await page.screenshot({ path: `.impeccable/review/run3-${p.who.split(/\s/)[0].toLowerCase()}.png` }); console.log('shot', JSON.stringify(p)); }
    if (start.pages && p.page >= start.pages - 1) break;
    await page.evaluate(() => document.querySelector('#btn-next')?.click()); await page.waitForTimeout(900);
}
await page.screenshot({ path: '.impeccable/review/run3-end.png' });
await page.evaluate(() => document.querySelector('#btn-menu')?.click()); await page.waitForTimeout(2500);
await page.evaluate(() => document.querySelector('#opt-run')?.scrollIntoView({ block: 'center' })); await page.waitForTimeout(500);
await page.screenshot({ path: '.impeccable/review/run3-menu.png' });
console.log('run row', await page.evaluate(() => document.querySelector('#opt-run')?.textContent));
console.log(errs.slice(0, 12).join('\n') || 'no errors');
await browser.close();
