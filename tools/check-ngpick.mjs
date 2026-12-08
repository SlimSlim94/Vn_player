// NanoGPT model picker at phone width (2026-12-07): the Writer section's current model and the picker sheet (no pick is made).
import { chromium } from 'playwright';
const out = process.argv[2] || '.impeccable/review/ng', w = Number(process.argv[3] || 390);
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2 });
await p.addInitScript(() => { try { localStorage.setItem('vnp_voice', '0'); } catch {} });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(7000);
await p.click('#ec-start').catch(() => {}); await p.waitForTimeout(600);
await p.click('#btn-menu'); await p.waitForTimeout(600);
await p.evaluate(() => document.querySelector('#ng-now')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
await p.screenshot({ path: `${out}/menu-${w}.png` });
console.log('ng-now hidden:', await p.evaluate(() => document.querySelector('#ng-now').hidden), await p.evaluate(() => document.querySelector('#ng-now').innerText));
await p.click('#opt-ng'); await p.waitForTimeout(4000);
await p.screenshot({ path: `${out}/sheet-${w}.png` });
await p.click('#ng-cat [data-cat="unc"]'); await p.fill('#ng-search', 'kimi'); await p.waitForTimeout(400);
await p.screenshot({ path: `${out}/search-${w}.png` });
console.log(await p.evaluate(() => ({ note: document.querySelector('#ng-note').textContent, rows: document.querySelectorAll('#ng-list .ng-row').length, overflow: document.documentElement.scrollWidth > innerWidth })));
await b.close();
