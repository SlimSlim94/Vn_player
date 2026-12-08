// 2026-12-04: HD sprites load (natural size 1280) and the stage renders without errors
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 }).catch(() => errs.push('no subtitle'));
await page.waitForTimeout(4000);
const imgs = await page.evaluate(() => [...document.querySelectorAll('#cast .actor .sprite img')].map((i) => ({ src: i.src.split('/st/big/')[1], w: i.naturalWidth })));
await page.screenshot({ path: '.impeccable/review/fx/hd-stage.png' });
console.log(JSON.stringify({ imgs, errs }, null, 1)); await browser.close();
