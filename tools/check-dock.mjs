// The dock and its screens. node tools/check-dock.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 160)); });
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 60000 }); await p.waitForTimeout(5000);
await p.evaluate(() => { window.vnp.S.mindOpen = false; window.vnp.S.voice = false; window.vnp.setMode('play'); window.vnp.show(window.vnp.S.cur, 1); document.querySelector('#dock')?.classList.remove('idle'); }); await p.waitForTimeout(1500);
const dock = await p.evaluate(() => ({ btns: document.querySelectorAll('#dock .dock-btn').length, badges: [...document.querySelectorAll('#dock .dock-badge')].filter((b) => !b.hidden).map((b) => b.parentElement.dataset.tool + ':' + b.textContent) }));
await p.screenshot({ path: '.impeccable/review/dock.png' });
const shots = {};
for (const [tool, sel] of [['offscreen', '#off-body .dk-card, #off-body .quiet'], ['chronicle', '#chron-body .dk-ms'], ['inner', '#inner-body .dk-card, #inner-body .quiet'], ['clock', '#clock-body .dk-clock'], ['injuries', '#inj-body .quiet, #inj-body .dk-inj']]) {
    await p.evaluate((t) => document.querySelector(`#dock [data-tool="${t}"]`).click(), tool); await p.waitForTimeout(1800);
    shots[tool] = await p.evaluate((s) => document.querySelectorAll(s).length, sel);
    await p.screenshot({ path: `.impeccable/review/dock-${tool}.png` });
    await p.evaluate(() => window.vnp.closeSheets());
}
console.log(JSON.stringify({ dock, shots, errs })); await b.close();
