// Probe one speaker's actor on the stage (2026-11-08): jump to the first page where <who> speaks and dump the actor DOM,
// the sprite URL and whether it loads.   node tools/probe-actor.mjs Mika [shotName]
import { chromium, devices } from 'playwright';
const who = process.argv[2] || 'Mika'; const shotName = process.argv[3] || '';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const bad = [];
if (process.env.RIG === '0') await ctx.addInitScript(() => { try { localStorage.setItem('vnp_rig', '0'); } catch { } });
await ctx.addInitScript(() => { /* GLDBG */ window.__gl = { tex: [], draws: 0, errs: [] };
  const P = WebGLRenderingContext.prototype; const ti = P.texImage2D; P.texImage2D = function (...a) { const r = ti.apply(this, a); const im = a[a.length - 1]; const e = this.getError(); window.__gl.tex.push([String(im?.src || '').split('/big/')[1] || '(data)', im?.naturalWidth, e]); return r; };
  const da = P.drawArrays; P.drawArrays = function (...a) { window.__gl.draws++; return da.apply(this, a); }; });
const page = await ctx.newPage();
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) bad.push('console ' + m.text().slice(0, 200)); });
page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
page.on('pageerror', (e) => bad.push('pageerror ' + e.message));
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.vnp?.S?.pages?.length > 0, null, { timeout: 90000 });
await page.waitForTimeout(2000);
const idx = await page.evaluate((w) => window.vnp.S.pages.findIndex((p) => (p.who || '').toLowerCase().startsWith(w.toLowerCase())), who);
console.log('page', idx);
for (let k = 0; k < 60; k++) { const cur = await page.evaluate(() => window.vnp.S.page); if (cur >= idx) break; await page.evaluate(() => document.querySelector('#btn-next')?.click()); await page.waitForTimeout(700); }
await page.waitForTimeout(3500);
console.log('now at', await page.evaluate(() => window.vnp.S.page), 'show fn', await page.evaluate(() => typeof window.vnp.show), 'actors', await page.evaluate(() => document.querySelectorAll('[class*=actor]').length));
const info = await page.evaluate(() => [...document.querySelectorAll('.actor')].map((a) => {
    const img = a.querySelector('img'); const r = a.getBoundingClientRect(); const cs = getComputedStyle(a);
    return { key: a.dataset.key, cls: a.className, rect: [r.x, r.y, r.width, r.height].map(Math.round), opacity: cs.opacity, display: cs.display, vis: cs.visibility,
        img: img ? { src: img.currentSrc || img.src, w: img.naturalWidth, h: img.naturalHeight, complete: img.complete } : null,
        holder: (() => { const h = a.querySelector('.sprite'); if (!h) return null; const q = h.getBoundingClientRect(); const ir = img?.getBoundingClientRect(); return { h: [q.x, q.y, q.width, q.height].map(Math.round), img: ir ? [ir.x, ir.y, ir.width, ir.height].map(Math.round) : null, hstyle: h.getAttribute('style')?.slice(0, 160) }; })(),
        vars: ['--cut-a', '--cut-b', '--x', '--s', '--y'].map((v) => `${v}=${cs.getPropertyValue(v).trim()}`).join(' '), style: a.getAttribute('style')?.slice(0, 300) };
}));
console.log('INNER', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.actor')].map((a) => [a.dataset.key, a.outerHTML.replace(/<span class="ab-[^]*?<\/span>/g, '').slice(0, 700), [...a.querySelectorAll('*')].map((e) => { const cs = getComputedStyle(e); return [e.tagName + '.' + e.className, cs.visibility, cs.opacity, cs.backgroundImage.slice(0, 60), cs.backgroundColor]; }).filter((x) => x[1] === 'visible' && (x[3] !== 'none' || x[4] !== 'rgba(0, 0, 0, 0)'))]))));
console.log('PSEUDO', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.actor')].map((a) => [a.dataset.key, ...[a, a.querySelector('.sprite')].flatMap((e) => ['::before', '::after'].map((ps) => { const cs = getComputedStyle(e, ps); return [e.className + ps, cs.content, cs.backgroundImage.slice(0, 90), cs.backgroundColor, cs.opacity, cs.mixBlendMode, cs.display]; })), ['actor', getComputedStyle(a).mixBlendMode, getComputedStyle(a).isolation, getComputedStyle(a).filter.slice(0, 80), getComputedStyle(a.querySelector('.sprite')).maskImage?.slice(0, 80), getComputedStyle(a.querySelector('.sprite')).webkitMaskImage?.slice(0, 80)]]))));
console.log(JSON.stringify(info, null, 1));
const g1 = await page.evaluate(() => window.__gl.draws); await page.waitForTimeout(1000); const g2 = await page.evaluate(() => ({ draws: window.__gl.draws, tex: window.__gl.tex }));
console.log('GLDBG draws/s', g2.draws - g1); console.log('GLDBG tex', JSON.stringify(g2.tex.filter((t) => !/^_/.test(t[0]))));
if (process.env.HIDECAST) { await page.screenshot({ path: '.impeccable/review/ab-1-normal.png' }); await page.evaluate(() => { document.querySelector('#cast').style.visibility = 'hidden'; }); await page.waitForTimeout(500); await page.screenshot({ path: '.impeccable/review/ab-2-hidden.png' }); await page.evaluate(() => { document.querySelector('#cast').style.visibility = ''; }); await page.waitForTimeout(800); await page.screenshot({ path: '.impeccable/review/ab-3-shown.png' }); } /* HIDECAST */
if (shotName) await page.screenshot({ path: `.impeccable/review/${shotName}.png` });
console.log(bad.slice(0, 10).join('\n') || 'no bad responses');
await browser.close();
