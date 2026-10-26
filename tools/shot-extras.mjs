// The director tools' sheets on a phone emulation.   node tools/shot-extras.mjs
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await (await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push('console ' + m.text()); });
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 }).catch(() => errs.push('no subtitle'));
await page.waitForTimeout(2000);
const shot = (n) => page.screenshot({ path: `.impeccable/review/${n}.png` });
try {
  await page.click('#btn-menu'); await page.waitForTimeout(300); await page.click('#opt-moves'); await page.waitForTimeout(1200); await shot('mobile-moves');
  await page.click('#sheet-moves [data-close]'); await page.click('#btn-menu'); await page.waitForTimeout(300); await page.click('#opt-rel'); await page.waitForTimeout(1500); await shot('mobile-rel');
  const codex = await page.$('[data-codex="Sean"]'); if (codex) { await codex.click(); await page.waitForTimeout(2500); await shot('mobile-codex'); }
  await page.click('#sheet-rel [data-close]'); await page.click('#btn-menu'); await page.waitForTimeout(300); await page.click('#opt-muse'); await page.waitForTimeout(1200); await shot('mobile-muse');
  await page.click('#sheet-muse [data-close]'); await page.click('#btn-hud'); await page.waitForTimeout(1200); await page.evaluate(() => document.querySelector('#sheet-hud').scrollTo(0, 99999)); await page.waitForTimeout(300); await shot('mobile-injury');
  await page.click('#sheet-hud [data-close]'); await page.click('#btn-menu'); await page.waitForTimeout(300); await page.click('#opt-phone'); await page.waitForTimeout(1200); await shot('mobile-phone');
} catch (e) { errs.push('probe: ' + e.message); }
console.log(JSON.stringify({ errs }));
await browser.close();
