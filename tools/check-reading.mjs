// Phone probe for the Reading options (2026-11-09): the menu's Reading section, then the deck and the whole-reply view under a
// few settings, one screenshot each, plus the computed face and size of the line. Navigation only: no sends, swipes or redos.
//   node tools/check-reading.mjs [outDir] [url]
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const out = process.argv[2] || '.impeccable/review/reading', url = process.argv[3] || 'http://127.0.0.1:8010/';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400 && !/favicon|\/sing$/.test(r.url())) errs.push(`${r.status()} ${r.url()}`); });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 }).catch(() => errs.push('no subtitle within 90s'));
await page.waitForTimeout(1500);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const line = () => page.evaluate(() => { const el = document.querySelector('#sub-line'); const cs = getComputedStyle(el); return { kind: el.className, face: cs.fontFamily.split(',')[0], size: cs.fontSize, lh: cs.lineHeight, color: cs.color, bi: el.querySelectorAll('.bi').length, words: el.querySelectorAll('.tw-w').length, html: document.documentElement.dataset.font + '/' + document.documentElement.dataset.bionic + '/' + document.documentElement.dataset.tint }; });
const set = async (fn) => { await page.click('#btn-menu'); await page.waitForTimeout(350); await page.evaluate(fn); await page.waitForTimeout(250); await page.click('#sheet-menu [data-close]'); await page.waitForTimeout(400); };
const result = { errs };
try {
    await page.evaluate(() => { window.vnp.S.voice = false; const i = window.vnp.S.pages.findIndex((p) => p.kind === 'say'); if (i >= 0) window.vnp.show(window.vnp.S.cur, i); });
    await page.waitForTimeout(1200); result.before = await line(); await shot('1-deck-default');
    await page.click('#btn-menu'); await page.waitForTimeout(400);
    await page.evaluate(() => document.querySelector('#sheet-menu h3')?.nextElementSibling && [...document.querySelectorAll('#sheet-menu h3')].find((h) => h.textContent === 'Reading').scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(300); await shot('2-menu-reading');
    await page.click('#sheet-menu [data-close]'); await page.waitForTimeout(300);
    await set(() => { document.querySelector('[data-font="lexend"]').click(); document.querySelector('#opt-read-bionic').click(); document.querySelector('#opt-read-tint').click(); document.querySelector('#opt-read-space').click(); });
    await page.waitForTimeout(900); result.lexend = await line(); await shot('3-deck-lexend-bold-tint-airy');
    await set(() => { document.querySelector('[data-font="hyper"]').click(); document.querySelector('.seg [data-size="l"]').click(); document.querySelector('#opt-read-reveal').click(); });
    await page.waitForTimeout(600); result.hyper = await line(); await shot('4-deck-hyper-large');
    await set(() => { document.querySelector('[data-font="dyslexic"]').click(); document.querySelector('.seg [data-size="xl"]').click(); });
    await page.waitForTimeout(600); result.dyslexic = await line(); await shot('5-deck-dyslexic-xl');
    // a narration page under the tint, then the whole-reply view
    await page.evaluate(() => { const i = window.vnp.S.pages.findIndex((p) => p.kind === 'narration'); if (i >= 0) window.vnp.show(window.vnp.S.cur, i); });
    await page.waitForTimeout(900); result.narration = await line(); await shot('6-deck-narration-dyslexic');
    await set(() => { document.querySelector('[data-font="lexend"]').click(); document.querySelector('.seg [data-size="m"]').click(); });
    await page.click('#btn-read'); await page.waitForTimeout(800); await shot('7-read-lexend-bold-tint-airy');
    result.read = await page.evaluate(() => { const el = document.querySelector('#script-text .sc-line'); const cs = el ? getComputedStyle(el) : null; return { lines: document.querySelectorAll('#script-text p').length, bi: document.querySelectorAll('#script-text .bi').length, face: cs?.fontFamily.split(',')[0], color: cs?.color }; });
    await page.click('#btn-read'); await page.waitForTimeout(300);
    result.fonts = await page.evaluate(() => ['Lexend', 'Atkinson Hyperlegible', 'OpenDyslexic'].map((f) => `${f}: ${document.fonts.check(`16px "${f}"`)}`));
    result.stored = await page.evaluate(() => localStorage.getItem('vnp_read'));
} catch (e) { errs.push('probe ' + e.message); }
console.log(JSON.stringify(result));
await browser.close();
