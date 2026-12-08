// one phone screenshot of a spoken page with two actors on stage, plus the actor sizes, to see the 10% zoom and the camera lean
import { chromium, devices } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const ctx = await b.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' }); const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 });
await p.evaluate(() => { window.vnp.S.voice = false; const i = window.vnp.S.pages.findIndex((x) => x.kind === 'say'); if (i >= 0) window.vnp.show(window.vnp.S.cur, i); });
await p.waitForTimeout(2500);
const info = await p.evaluate(() => ({ cam: document.querySelector('#frame').dataset.cam, camera: document.querySelector('#frame').dataset.camera, plate: getComputedStyle(document.querySelector('.plate.on')).transform, cast: getComputedStyle(document.querySelector('#cast')).transform, actors: [...document.querySelectorAll('.actor')].map((a) => ({ key: a.dataset.key, sw: a.style.getPropertyValue('--sw'), top: a.style.getPropertyValue('--top'), speaking: a.classList.contains('speaking') })) }));
console.log(JSON.stringify(info)); await p.screenshot({ path: process.argv[2] }); await b.close();
