// What the phone sees on open (2026-11-08): rig on, no navigation, a few timed screenshots + actor/rig state.
//   node tools/probe-landing.mjs
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage();
const log = []; page.on('pageerror', (e) => log.push('pageerror ' + e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(m.type() + ' ' + m.text().slice(0, 200)); });
page.on('response', (r) => { if (r.status() >= 400) log.push(`${r.status()} ${r.url()}`); });
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.vnp?.S?.pages?.length > 0, null, { timeout: 90000 }).catch(() => log.push('no pages in 90s'));
for (const t of [3000, 8000]) {
    await page.waitForTimeout(t === 3000 ? 3000 : 5000);
    const st = await page.evaluate(() => ({ page: window.vnp?.S?.page, pages: window.vnp?.S?.pages?.length, rig: !!window.vnp?.S?.rig, rigOn: window.vnp?.S?.rig?.on, frameRig: document.querySelector('#frame')?.classList.contains('rig'), canvas: !!document.querySelector('#rig'), eyecatch: !document.querySelector('#eyecatch')?.hidden, actors: [...document.querySelectorAll('.actor')].map((a) => `${a.dataset.key}:${a.querySelector('.sprite img')?.complete ? 'loaded' : 'loading'}`), who: document.querySelector('#sub-who')?.textContent?.trim(), line: document.querySelector('#sub-line')?.textContent?.trim().slice(0, 60) }));
    console.log(t, JSON.stringify(st));
    await page.screenshot({ path: `.impeccable/review/landing-${t}.png` });
}
console.log(log.slice(0, 15).join('\n') || 'no errors');
await browser.close();
