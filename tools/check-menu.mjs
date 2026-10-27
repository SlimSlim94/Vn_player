// Screenshot the player menu sheet on a phone viewport (past the start card), scrolled to a section.
//   node tools/check-menu.mjs [name] [selector-to-scroll-to]   -> .impeccable/review/<name>.png
import { chromium } from 'playwright';
import fs from 'node:fs';
const name = process.argv[2] || 'menu'; const target = process.argv[3] || '#redo-list';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#btn-menu') && !document.querySelector('#status:not([hidden])')?.textContent?.includes('engine'), null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.evaluate(() => { const ec = document.querySelector('#eyecatch'); if (ec) ec.hidden = true; });
await page.click('#btn-menu');
await page.waitForTimeout(400);
await page.evaluate((sel) => { const el = document.querySelector(sel); if (el) el.scrollIntoView({ block: 'center' }); }, target);
await page.waitForTimeout(300);
fs.mkdirSync('.impeccable/review', { recursive: true });
await page.screenshot({ path: `.impeccable/review/${name}.png` });
const info = await page.evaluate((sel) => { const list = document.querySelector(sel); return { chips: list ? list.children.length : -1, text: list ? list.innerText.replace(/\s+/g, ' ').slice(0, 200) : '', button: document.querySelector('#opt-redo')?.textContent, disabled: document.querySelector('#opt-redo')?.disabled }; }, target);
console.log(JSON.stringify(info));
await browser.close();
