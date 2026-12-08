// one phone screenshot of a given page of the latest reply.  node tools/probe-page.mjs <out.png> <page index, 0-based>
import { chromium, devices } from 'playwright';
const [out, pg = '0'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true }); const ctx = await b.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' }); const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 });
await p.evaluate((i) => { window.vnp.S.voice = false; window.vnp.show(window.vnp.S.cur, Number(i)); }, pg);
await p.waitForTimeout(2200); console.log(await p.evaluate(() => document.querySelector('#sub-line').textContent.slice(0, 200))); await p.screenshot({ path: out }); await b.close();
