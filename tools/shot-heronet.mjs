// 2026-11-01: the HeroNet sheet at phone size with test feeds (scratch JSON from the prompt A/B, injected into the page's
// state; nothing is sent to the engine). node tools/shot-heronet.mjs <feed.json>... -> tools/heronet-*.png
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const feeds = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
await page.evaluate((feeds) => {
    const { S } = window.vnp; const n = S.messages.length;
    feeds.forEach((r, k) => { const m = S.messages[n - feeds.length + k]; if (m) m.phone = { feed: r.parsed.feed, at: `Test ${k + 1} · ${r.mode || ''}` }; });
    window.vnp.show(n - 1, 0);
}, feeds);
await page.waitForTimeout(800);
await page.locator('#btn-phone').click().catch(() => page.evaluate(() => document.querySelector('#opt-phone').click()));
await page.waitForTimeout(1200);
const sheet = page.locator('#sheet-phone');
const h = await sheet.evaluate((el) => el.scrollHeight); console.log('sheet scrollHeight', h, 'chip', await page.locator('#btn-phone span').textContent());
let y = 0, i = 0;
while (y < h && i < 6) { await sheet.evaluate((el, y) => { el.scrollTop = y; }, y); await page.waitForTimeout(250); await page.screenshot({ path: `tools/heronet-${++i}.png` }); y += 700; }
const overflow = await page.evaluate(() => [...document.querySelectorAll('#phone-body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('#feed-picks')).map((e) => e.className || e.tagName).slice(0, 5));
console.log('overflowing:', overflow);
await browser.close();
