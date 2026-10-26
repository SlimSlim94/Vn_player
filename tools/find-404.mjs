import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 412, height: 915 } });
const bad = [];
p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
await p.goto('http://localhost:8010/', { waitUntil: 'networkidle' });
await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 30000 });
for (const pg of [0, 1, 2, 3, 5, 8, 12]) { await p.evaluate((n) => window.vnp.show(window.vnp.S.cur, n), pg); await p.waitForTimeout(700); }
await p.evaluate(() => window.vnp.renderScript()); await p.waitForTimeout(1500);
const st = await p.evaluate(() => ({ stage: window.vnp.S.lastStage, badges: [0, 1, 2, 3, 5, 8, 12].map((i) => window.vnp.analyzeBeat(i).badges.map((b) => b.text)) }));
console.log(JSON.stringify({ bad, st }, null, 1)); await b.close();
