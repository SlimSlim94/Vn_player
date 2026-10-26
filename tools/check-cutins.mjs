// Force a portrait card and a story cut-in on the live page and screenshot them. node tools/check-cutins.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 140)); });
await p.goto('http://localhost:8010/', { waitUntil: 'networkidle' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 30000 });
await p.evaluate(() => window.vnp.show(window.vnp.S.cur, 6)); await p.waitForTimeout(1500);
const auto = await p.evaluate(() => ({ played: [...window.vnp.S.played].filter((k) => /cutin|port|duo/.test(k)), portN: window.vnp.S.portN }));
await p.screenshot({ path: '.impeccable/review/cutin-auto.png' });
await p.evaluate(() => { const S = window.vnp.S; S.ov.portrait({ key: 'sean', type: 'love', lvl: 3, side: 1, ms: 4000, src: '/st/pixel/portrait/sean/love.png', color: '#ffd23f', name: 'Sean', eyes: S.assets.portraits.sean.eyes?.love || null, glow: '255,210,63' }); });
await p.waitForTimeout(900); await p.screenshot({ path: '.impeccable/review/cutin-portrait.png' });
await p.evaluate(() => { const S = window.vnp.S; S.ov.cutin({ mode: 'dualgaze', who: 'momo', partner: 'sean', quote: 'Good. Excellent. Firm grip.', ms: 4000 }); S.ov.surge('sean', 1.5); });
await p.waitForTimeout(700); await p.screenshot({ path: '.impeccable/review/cutin-dual.png' });
await p.evaluate(() => { const S = window.vnp.S; S.ov.cutin({ mode: 'awakening', who: 'sean', quote: 'Thunderfall Drop Kick', ms: 4000 }); S.ov.awaken('sean', 5); });
await p.waitForTimeout(900); await p.screenshot({ path: '.impeccable/review/cutin-awaken.png' });
console.log(JSON.stringify({ auto, errs })); await b.close();
