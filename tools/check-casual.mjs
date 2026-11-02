// 2026-11-01: Sean's new casual set on the stage (phone viewport): forces his outfit to casual on the current reply and screenshots
// the frame plus a close crop of his face (the outfit pin lives in this page's copy only: nothing is saved), so the red-orange eye glow can be checked on the new sheets.
//   node tools/check-casual.mjs [page=2]  -> .impeccable/review/casual-stage.png, casual-face.png
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 3 });
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 90000 }); await p.waitForTimeout(4500);
const pg = Number(process.argv[2] || 2);
await p.evaluate((pg) => { const v = window.vnp; v.S.voice = false; v.S.mindOpen = false; v.setMode('play'); v.S.vnfx = { ...(v.S.vnfx || {}), outfitPins: { ...(v.S.vnfx?.outfitPins || {}), sean: 'casual' } }; v.show(v.S.cur, pg); }, pg);
await p.waitForTimeout(900); await p.evaluate(() => { const e = document.querySelector('#eyecatch'); if (e) e.hidden = true; const s = document.querySelector('#ec-start-wrap'); if (s) s.hidden = true; }); await p.waitForTimeout(1500);
const info = await p.evaluate(() => ({ cast: window.vnp.stageCast().map((w) => ({ key: w.key, src: w.sprite.src, eyes: (w.sprite.eyes || []).length })), glows: [...document.querySelectorAll('#cast .actor[data-key="sean"] .eye')].map((e) => getComputedStyle(e).getPropertyValue('--c')) }));
console.log(JSON.stringify(info));
const fr = await p.locator('#frame').boundingBox(); await p.screenshot({ path: 'C:/Users/seanr/Documents/vn-player/.impeccable/review/casual-stage.png', clip: { x: fr.x, y: fr.y, width: fr.width, height: fr.height } });
const sean = await p.locator('#cast .actor[data-key="sean"] .sprite').boundingBox().catch(() => null);
if (sean) { const eyes = await p.evaluate(() => [...document.querySelectorAll('#cast .actor[data-key="sean"] .eye')].map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
    const cx = eyes.length ? eyes.reduce((a, e) => a + e[0], 0) / eyes.length : sean.x + sean.width / 2, cy = eyes.length ? eyes.reduce((a, e) => a + e[1], 0) / eyes.length : sean.y + 80;
    await p.screenshot({ path: 'C:/Users/seanr/Documents/vn-player/.impeccable/review/casual-face.png', clip: { x: Math.max(0, cx - 80), y: Math.max(0, cy - 60), width: 160, height: 120 } }); }
await b.close();
