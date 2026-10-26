// The Wardrobe block on the Injuries sheet: pins through the bridge, the stage follows, Auto resumes. node tools/check-wardrobe.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|502/.test(m.text())) errs.push(m.text().slice(0, 160)); });
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 60000 }); await p.waitForTimeout(4500);
await p.evaluate(() => { window.vnp.S.voice = false; window.vnp.S.mindOpen = false; window.vnp.setMode('play'); window.vnp.show(window.vnp.S.cur, 3); }); await p.waitForTimeout(800);
const momoSrc = () => p.evaluate(() => document.querySelector('#cast .actor[data-key="momo"] .sprite img')?.src || getComputedStyle(document.querySelector('#cast .actor[data-key="momo"] .sprite') || document.body).backgroundImage);
const before = { outfit: await p.evaluate(() => window.vnp.S.outfit), src: await momoSrc() };
await p.evaluate(() => document.querySelector('#dock [data-tool="injuries"]').click()); await p.waitForTimeout(2000);
const cards = await p.evaluate(() => [...document.querySelectorAll('#wardrobe .dk-wear')].map((c) => ({ who: c.querySelector('b').textContent, tag: c.querySelector('.dk-tag').textContent, note: c.querySelector('p').textContent, options: [...c.querySelectorAll('option')].map((o) => o.value + (o.selected ? '*' : '')) })));
await p.screenshot({ path: '.impeccable/review/wardrobe.png' });
await p.selectOption('#wardrobe select[data-outfit="momo"]', 'casual'); await p.waitForTimeout(3000);
const pinned = { outfit: await p.evaluate(() => window.vnp.S.outfit), pins: await p.evaluate(() => window.vnp.S.vnfx?.outfitPins), tag: await p.evaluate(() => document.querySelector('#wardrobe .dk-wear select[data-outfit="momo"]').closest('.dk-wear').querySelector('.dk-tag').textContent), src: await momoSrc() };
await p.selectOption('#wardrobe select[data-outfit="momo"]', 'auto'); await p.waitForTimeout(3000);
const back = { outfit: await p.evaluate(() => window.vnp.S.outfit), pins: await p.evaluate(() => window.vnp.S.vnfx?.outfitPins), src: await momoSrc() };
console.log(JSON.stringify({ before, cards, pinned, back, errs }, null, 1)); await b.close();
