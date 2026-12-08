// Read-only smoke test of the running player in a headless phone (Pixel 7): it loads, nothing errors, the header clock matches
// the latest HUD, Back closes a sheet without turning the page, and the log has no unbalanced italics.
// It never presses anything that writes to the story (send, takes, regenerate, delete, continue, edit-save, retry).
//   npm run smoke            (the player must be running on http://127.0.0.1:8010/)
import { chromium, devices } from 'playwright';
const url = process.argv[2] || 'http://127.0.0.1:8010/';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark', serviceWorkers: 'block' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 200)); });
page.on('response', (r) => { if (r.status() >= 400 && !/favicon|\/sing$/.test(r.url())) errs.push(`${r.status()} ${r.url()}`); });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0 || !document.querySelector('#eyecatch')?.hidden, null, { timeout: 90000 }).catch(() => errs.push('nothing shown within 90s'));
await page.waitForTimeout(3000);
const fails = [];
const clock = await page.evaluate(() => { const S = window.__vnp; const m = S.messages[S.messages.length - 1]; const hud = (m?.mes.match(/<hud\b[^>]*>([\s\S]*?)<\/hud>/i) || [])[1] || ''; return { day: document.querySelector('#day').textContent, when: (hud.match(/when:\s*([^\n,]*)/i) || [])[1] || '' }; });
if (clock.when && !clock.when.includes((clock.day.match(/\d{1,2}:\d{2}/) || [''])[0])) fails.push(`header clock "${clock.day}" vs HUD "${clock.when}"`);
const before = await page.evaluate(() => [window.__vnp.cur, window.__vnp.page]);
await page.evaluate(() => window.vnp.openSheet('#sheet-log')); await page.waitForTimeout(400);
await page.goBack().catch(() => {}); await page.waitForTimeout(600);
const after = await page.evaluate(() => ({ open: !document.querySelector('#sheet-log').hidden, at: [window.__vnp.cur, window.__vnp.page] }));
if (after.open) fails.push('Back did not close the sheet'); if (JSON.stringify(before) !== JSON.stringify(after.at)) fails.push('Back turned the page');
const log = await page.evaluate(() => { document.querySelector('#btn-log').click(); const els = [...document.querySelectorAll('#log-list .mes')]; return { n: els.length, bad: els.filter((e) => e.innerHTML.split('<em').length !== e.innerHTML.split('</em>').length).length }; });
if (!log.n) fails.push('log is empty'); if (log.bad) fails.push(`${log.bad} log entries with unbalanced italics`);
await page.evaluate(() => window.vnp.closeSheets());
await browser.close();
for (const e of errs) fails.push(e);
console.log(fails.length ? 'FAIL\n  ' + fails.join('\n  ') : `OK  (clock ${clock.day}, ${log.n} log entries)`);
process.exit(fails.length ? 1 : 0);
