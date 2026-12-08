// Stage check (2026-11-08): screenshots of chosen beats with the rig on and off -> .impeccable/review/stage-<rig>-<page>.png
//   node tools/shot-stage.mjs 4,15,18,31
import { chromium, devices } from 'playwright';
const pages = (process.argv[2] || '4,15,18').split(',').map(Number);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const rig of ['on', 'off']) {
    const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
    if (rig === 'off') await ctx.addInitScript(() => { try { localStorage.setItem('vnp_rig', '0'); } catch { } });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.vnp?.S?.pages?.length > 0, null, { timeout: 90000 }); await page.waitForTimeout(1500);
    for (const target of pages) {
        for (let k = 0; k < 60; k++) { const cur = await page.evaluate(() => window.vnp.S.page); if (cur >= target) break; await page.evaluate(() => document.querySelector('#btn-next')?.click()); await page.waitForTimeout(300); }
        await page.waitForTimeout(2600);
        await page.screenshot({ path: `.impeccable/review/stage-${rig}-${target}.png` });
    }
    console.log(rig, errs.join(' | ') || 'no errors'); await ctx.close();
}
await browser.close();
