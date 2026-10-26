// The start card and the ▷ button (tap = this line, long press = autoplay). node tools/check-start.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|502/.test(m.text())) errs.push(m.text().slice(0, 160)); });
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 60000 }); await p.waitForTimeout(4500);
// a reply has just landed: wait mode → the hand-off shows the start card and waits
await p.evaluate(() => { const V = window.vnp; V.S.voice = false; V.S.mindOpen = false; V.setMode('wait'); V.S.voicesProg = { i: V.S.messages.length - 1, state: 'progress', done: 12, total: 31, at: Date.now() }; V.handoff(); });
await p.waitForTimeout(1700);
const card = await p.evaluate(() => ({ mode: window.vnp.S.mode, visible: !document.querySelector('#eyecatch').hidden && !document.querySelector('#ec-start-wrap').hidden, voices: document.querySelector('#ec-voices').textContent, title: document.querySelector('#ec-title').textContent }));
await p.screenshot({ path: '.impeccable/review/start-card.png' });
// voices finish while the card waits
await p.evaluate(() => { const V = window.vnp; V.S.voicesProg = { i: V.S.messages.length - 1, state: 'ready', done: 31, total: 31, at: Date.now() }; V.renderVoicesChip(); }); await p.evaluate(() => document.querySelector('#voices-pct') && document.dispatchEvent(new Event('noop')));
await p.evaluate(() => { const c = document.querySelector('#voices-pct'); }); await p.waitForTimeout(100);
const ready = await p.evaluate(() => { window.vnp.S.voicesProg.at = Date.now(); const f = document.querySelector('#ec-voices'); return { line: f.textContent, cls: f.className }; });
// tap Start
await p.click('#ec-start'); await p.waitForTimeout(600);
const after = await p.evaluate(() => ({ mode: window.vnp.S.mode, page: window.vnp.S.page, auto: window.vnp.S.auto, cardHidden: document.querySelector('#eyecatch').hidden, chip: document.querySelector('#voices-pct')?.textContent, chipHidden: document.querySelector('#voices-pct')?.hidden }));
// long press ▷ → autoplay on; tap ▷ → off
const bb = await p.locator('#btn-auto').boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(750); await p.mouse.up(); await p.waitForTimeout(200);
const lp = await p.evaluate(() => ({ auto: window.vnp.S.auto, pressed: document.querySelector('#btn-auto').getAttribute('aria-pressed'), status: document.querySelector('#status').textContent }));
await p.evaluate(() => window.vnp.S.autoTimer && clearTimeout(window.vnp.S.autoTimer));
await p.click('#btn-auto'); await p.waitForTimeout(200);
const tap = await p.evaluate(() => ({ auto: window.vnp.S.auto, page: window.vnp.S.page }));
await p.screenshot({ path: '.impeccable/review/start-after.png' });
console.log(JSON.stringify({ card, ready, after, lp, tap, errs })); await b.close();
