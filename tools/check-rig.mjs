// Does the WebGL rig draw? Loads the player, reports console errors, fps, and screenshots two moments. node tools/check-rig.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const errs = []; p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.text().slice(0, 160)); }); p.on('pageerror', (e) => errs.push('pageerror ' + e.message));
await p.goto('http://localhost:8010/', { waitUntil: 'networkidle' });
await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 30000 });
await p.waitForTimeout(2500);
const info = await p.evaluate(async () => {
    const S = window.vnp.S; const cv = document.querySelector('#rig');
    let n = 0; const t0 = performance.now(); await new Promise((r) => { const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
    return { rig: !!S.rig, frameRig: document.querySelector('#frame').classList.contains('rig'), canvas: cv ? [cv.width, cv.height] : null, fps: Math.round(n / 2), actors: [...document.querySelectorAll('#cast .actor')].map((a) => a.dataset.key) };
});
console.log(JSON.stringify({ info, errs }, null, 1));
await p.screenshot({ path: '.impeccable/review/rig-a.png' });
await p.evaluate(() => window.vnp.show(window.vnp.S.cur, 6)); await p.waitForTimeout(1800);   // Momo's line with a mood: cross-fade + speaker light
await p.screenshot({ path: '.impeccable/review/rig-b.png' });
await b.close();
