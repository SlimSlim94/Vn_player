// Phone-emulation probe: every state of the player, one screenshot each, into .impeccable/review/.
//   node tools/shot-player.mjs [url]
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const url = process.argv[2] || 'http://127.0.0.1:8010/';
fs.mkdirSync('.impeccable/review', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400 && !/favicon|\/sing$/.test(r.url())) errs.push(`${r.status()} ${r.url()}`); });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 }).catch(() => errs.push('no subtitle within 90s'));
await page.waitForTimeout(2500);
const shot = (n) => page.screenshot({ path: `.impeccable/review/${n}.png` });
const probe = async () => page.evaluate(() => ({ day: document.querySelector('#day').textContent, where: document.querySelector('#where').textContent, who: document.querySelector('#sub-who').textContent, line: document.querySelector('#sub-line').textContent.slice(0, 90), take: document.querySelector('#take').textContent, actors: [...document.querySelectorAll('#cast .actor')].map((a) => a.dataset.name + (a.classList.contains('dimmed') ? '(dim)' : '') + (a.classList.contains('speaking') ? '(speaking)' : '') + '@' + a.style.getPropertyValue('--x')), cam: document.querySelector('#frame').dataset.cam, bg: getComputedStyle(document.querySelector('.plate.on') || document.body).backgroundImage.slice(0, 80), mode: window.vnp.S.mode, pages: window.vnp.S.pages.length, page: window.vnp.S.page, fx: (window.vnp.S.meta?.fx || []).length, choices: (window.vnp.S.meta?.choices || []).length }));
const out = {};
try {
out.play = await probe(); await shot('mobile');
// a spoken line: jump to the first say page
await page.evaluate(() => { const i = window.vnp.S.pages.findIndex((p) => p.kind === 'say'); if (i >= 0) window.vnp.show(window.vnp.S.cur, i); }); await page.waitForTimeout(900); out.sayPage = await probe(); await shot('mobile-say');
await page.click('#btn-read'); await page.waitForTimeout(600); await shot('mobile-read');
await page.click('#btn-read'); await page.waitForTimeout(400);
await page.click('#btn-hud'); await page.waitForTimeout(500); await shot('mobile-hud'); await page.click('#sheet-hud [data-close]');
await page.click('#btn-log'); await page.waitForTimeout(500); await shot('mobile-log'); await page.click('#sheet-log [data-close]');
await page.click('#btn-menu'); await page.waitForTimeout(500); await shot('mobile-menu'); out.castControls = await page.evaluate(() => [...document.querySelectorAll('#cast-list .member span')].map((s) => s.textContent)); await page.click('#sheet-menu [data-close]');
await page.click('#btn-quick'); await page.waitForTimeout(500); await shot('mobile-quick'); await page.click('#sheet-quick [data-close]');
await page.evaluate(() => { for (let k = window.vnp.S.messages.length - 1; k >= 0; k--) if (!window.vnp.S.messages[k].is_user) { document.querySelector('#opt-edit-last').click(); break; } }); await page.waitForTimeout(500); await shot('mobile-edit'); await page.click('#sheet-edit [data-close]');
await page.evaluate(() => { window.vnp.playFx({ type: 'impact', text: 'BOOM' }); }); await page.waitForTimeout(350); await shot('mobile-fx');
await page.evaluate(() => { const m = window.vnp.S.messages[window.vnp.S.cur]; window.vnp.setMode('stream'); window.vnp.renderScript(m.mes.slice(0, Math.floor(m.mes.length * 0.45))); });
await page.waitForTimeout(500); await shot('mobile-stream');
await page.evaluate(() => { window.vnp.setMode('play'); window.vnp.eyecatch('Heights Alliance 2C', 'Take 2', 4000); });
await page.waitForTimeout(600); await shot('mobile-eyecatch');
await page.click('#btn-del'); await page.waitForTimeout(400); await shot('mobile-confirm'); await page.click('#confirm-no');
await page.waitForTimeout(3500);
// a user message: Sean's quoted lines in his voice
await page.evaluate(() => { const i = window.vnp.S.messages.map((m, k) => m.is_user ? k : -1).filter((k) => k >= 0).pop(); window.vnp.show(i, 0); }); await page.waitForTimeout(700); out.userPage = await probe(); await shot('mobile-user');
const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'dark' }); const dpage = await dctx.newPage();
await dpage.goto(url, { waitUntil: 'domcontentloaded' }); await dpage.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 }).catch(() => errs.push('desktop: no subtitle')); await dpage.waitForTimeout(2500); await dpage.screenshot({ path: '.impeccable/review/desktop.png' }); await dctx.close();
} catch (e) { errs.push('probe: ' + e.message); }
console.log(JSON.stringify({ out, errs }, null, 1));
await browser.close();
