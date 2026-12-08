// Phone-emulated check of the Undercurrents feature: HUD sheet with tappable currents, the currents sheet (list + history), the
// obi Thread mark, the Writer menu button, and the form's duplicate-name guard (no write). Screenshots into the scratchpad.
import { chromium, devices } from 'playwright';
const OUT = 'C:/Users/seanr/AppData/Local/Temp/claude/C--Users-seanr-Documents-SillyTavern-staging/bc203d68-71a2-4509-a343-e2de3e941b88/scratchpad';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 });
await page.waitForTimeout(2000);
// 1. HUD sheet: the currents row as chips
await page.click('#btn-hud'); await page.waitForTimeout(500);
const chips = await page.$$eval('#hud-list dd.currents button', (bs) => bs.map((b) => b.textContent.trim()));
console.log('HUD current chips:', chips);
await page.evaluate(() => { const dt = [...document.querySelectorAll('#hud-list dt')].find((d) => /currents/.test(d.textContent)); dt?.scrollIntoView({ block: 'center' }); });
await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/cur-1-hud.png` });
// 2. tap the second chip -> currents sheet focused on it
if (chips.length) { await page.click('#hud-list dd.currents button:nth-child(2)'); await page.waitForTimeout(1500); }
const info = await page.evaluate(() => ({ open: !document.querySelector('#sheet-currents').hidden, articles: [...document.querySelectorAll('#currents-list .current')].map((a) => ({ name: a.querySelector('h4').firstChild.textContent, state: a.querySelector('.state')?.textContent, tally: a.querySelector('.tally')?.textContent, events: a.querySelectorAll('.events li').length, focus: a.classList.contains('focus') })) }));
console.log('sheet:', JSON.stringify(info, null, 1));
await page.screenshot({ path: `${OUT}/cur-2-sheet.png` });
await page.evaluate(() => { document.querySelector('#sheet-currents').scrollTop = 900; }); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/cur-3-sheet-scrolled.png` });
// 3. the form: a duplicate name must be refused without a write
await page.evaluate(() => { document.querySelector('#current-form').scrollIntoView({ block: 'start' }); }); await page.waitForTimeout(300);
await page.fill('#current-name', "Mika's unspoken thing"); await page.fill('#current-desc', 'a duplicate, should be refused');
await page.click('#current-form button[type=submit]'); await page.waitForTimeout(400);
console.log('duplicate note:', await page.$eval('#current-note', (n) => n.textContent));
await page.screenshot({ path: `${OUT}/cur-4-form.png` });
await page.fill('#current-name', ''); await page.fill('#current-desc', '');
// 4. tapping a moment jumps there
const jump = await page.evaluate(() => { const b = document.querySelector('#currents-list .events button'); if (!b) return null; const i = b.dataset.i, at = b.dataset.at; b.click(); return { i, at }; });
await page.waitForTimeout(800);
console.log('jumped to', jump, '-> cur', await page.evaluate(() => ({ cur: window.vnp.S.cur, page: window.vnp.S.page, mode: window.vnp.S.mode, sheetOpen: !document.querySelector('#sheet-currents').hidden })));
// 5. Writer menu button + obi mark
await page.click('#btn-menu').catch(() => {}); await page.waitForTimeout(300);
console.log('menu button present:', await page.$eval('#opt-currents', (b) => b.textContent).catch(() => 'missing'));
await page.evaluate(() => document.querySelector('#opt-currents')?.click()); await page.waitForTimeout(1200);
console.log('menu opens sheet:', await page.evaluate(() => !document.querySelector('#sheet-currents').hidden));
await page.evaluate(() => window.vnp.S && document.querySelector('[data-close]') && [...document.querySelectorAll('.sheet:not([hidden]) [data-close]')].forEach((b) => b.click())); await page.waitForTimeout(300);
const mark = await page.evaluate(() => { const m = document.querySelector('#seed-mark'); return m ? { hidden: m.hidden, current: m.dataset.current, label: m.getAttribute('aria-label') } : null; });
console.log('obi mark on this page:', mark);
console.log('errors:', errs.length ? errs : 'none');
await browser.close();
