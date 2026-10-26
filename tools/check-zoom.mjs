// Face-anchored zoomed sprites: three actors, then a long narration page. node tools/check-zoom.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 40000 }); await p.waitForTimeout(4500);
await p.evaluate(() => { window.vnp.S.mindOpen = false; window.vnp.S.voice = false; window.vnp.setMode('play'); window.vnp.show(window.vnp.S.cur, 0); }); await p.waitForTimeout(2200);
await p.screenshot({ path: '.impeccable/review/zoom-three.png' });
await p.evaluate(() => window.vnp.show(window.vnp.S.cur, 8)); await p.waitForTimeout(2200);
const r = await p.evaluate(() => ({ n: document.querySelector('#cast').dataset.n, subTop: Math.round(document.querySelector('#sub').getBoundingClientRect().top), frame: Math.round(document.querySelector('#frame').getBoundingClientRect().height), actors: [...document.querySelectorAll('#cast .actor')].map((a) => `${a.dataset.key} top=${a.style.getPropertyValue('--top')} sw=${a.style.getPropertyValue('--sw')} fy=${a.style.getPropertyValue('--fy')}`) }));
await p.screenshot({ path: '.impeccable/review/zoom-long.png' });
console.log(JSON.stringify({ r, errs })); await b.close();
