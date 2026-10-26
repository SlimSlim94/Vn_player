import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 3 });
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 60000 }); await p.waitForTimeout(4500);
await p.evaluate(() => { window.vnp.S.voice = false; window.vnp.S.mindOpen = false; window.vnp.setMode('play'); window.vnp.show(window.vnp.S.cur, 2); }); await p.waitForTimeout(800); await p.evaluate(() => { const e = document.querySelector('#eyecatch'); e.hidden = true; document.querySelector('#ec-start-wrap').hidden = true; }); await p.waitForTimeout(1200);
const info = await p.evaluate(() => { const want = window.vnp.stageCast(); return { rig: document.querySelector('#frame').classList.contains('rig'), cast: want.map((w) => ({ key: w.key, src: w.sprite.src, eyes: w.sprite.eyes, est: w.sprite.est, look: w.sprite.look })), rects: [...document.querySelectorAll('#cast .actor')].map((a) => { const r = a.querySelector('.sprite').getBoundingClientRect(); return { key: a.dataset.key, x: r.left, y: r.top, w: r.width, h: r.height }; }) }; });
console.log(JSON.stringify(info, null, 1));
const fr = await p.locator('#frame').boundingBox(); const out = process.argv[2] || 'eyes-before';
await p.screenshot({ path: `C:/Users/seanr/Documents/vn-player/.impeccable/review/${out}.png`, clip: { x: fr.x, y: fr.y, width: fr.width, height: fr.height } });
await b.close();
