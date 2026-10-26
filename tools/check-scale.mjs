// Relative size of the actors on stage (visible pixels of each sheet) and the speaker avatar's aspect. node tools/check-scale.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 60000 }); await p.waitForTimeout(4500);
await p.evaluate(() => { window.vnp.S.mindOpen = false; window.vnp.S.voice = false; window.vnp.setMode('play'); window.vnp.show(window.vnp.S.cur, 0); }); await p.waitForTimeout(1500);
const r = await p.evaluate(async () => {
    const out = {};
    for (const a of document.querySelectorAll('#cast .actor')) {
        const img = a.querySelector('.sprite img') || a.querySelector('.sprite'); const src = img?.src || getComputedStyle(a.querySelector('.sprite')).backgroundImage.replace(/^url\("?|"?\)$/g, '');
        const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; await im.decode();
        const c = document.createElement('canvas'); c.width = 128; c.height = Math.round(128 * im.naturalHeight / im.naturalWidth); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
        const d = g.getImageData(0, 0, c.width, c.height).data; let top = c.height, bot = 0, left = c.width, right = 0;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { if (d[(y * c.width + x) * 4 + 3] > 40) { if (y < top) top = y; if (y > bot) bot = y; if (x < left) left = x; if (x > right) right = x; } }
        const sw = parseFloat(a.style.getPropertyValue('--sw')); const sheetH = sw * im.naturalHeight / im.naturalWidth;
        out[a.dataset.key] = { sheet: `${im.naturalWidth}x${im.naturalHeight}`, sw, figureW: Math.round(sw * (right - left + 1) / c.width), figureTop: Math.round(sheetH * top / c.height), fy: a.style.getPropertyValue('--fy'), head: a.style.getPropertyValue('--head'), topPx: a.style.getPropertyValue('--top'), bodyFrac: ((right - left + 1) / c.width).toFixed(2) };
    }
    const ci = document.querySelector('#sub-cutin .ci-eyes'); const cim = ci?.querySelector('img');
    const ava = ci ? { box: `${ci.clientWidth}x${ci.clientHeight}`, img: cim ? `${Math.round(cim.getBoundingClientRect().width)}x${Math.round(cim.getBoundingClientRect().height)}` : null, natural: cim ? `${cim.naturalWidth}x${cim.naturalHeight}` : null, style: cim?.getAttribute('style') } : null;
    return { actors: out, ava, n: document.querySelector('#cast').dataset.n };
});
await p.screenshot({ path: '.impeccable/review/scale.png' });
console.log(JSON.stringify(r, null, 1)); await b.close();
