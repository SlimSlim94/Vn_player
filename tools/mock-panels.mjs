// D example (2026-11-08, read-only): framed panels on a 1-, 3- and 5-person beat (the 5 adds two cloned people).
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
await ctx.addInitScript(() => { try { localStorage.setItem('vnp_rig', '0'); } catch { } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.vnp?.S?.pages?.length > 0, null, { timeout: 90000 }); await page.waitForTimeout(1500);
const goTo = async (target) => { for (let k = 0; k < 60; k++) { const cur = await page.evaluate(() => window.vnp.S.page); if (cur >= target) break; await page.evaluate(() => document.querySelector('#btn-next')?.click()); await page.waitForTimeout(300); } await page.waitForTimeout(2600); };
const D = () => {
        const fr = document.querySelector('#frame').getBoundingClientRect(); const sub = document.querySelector('#sub').getBoundingClientRect();
        const acts = [...document.querySelectorAll('.actor')]; const n = acts.length; const gap = 8, side = 14;
        const pw = (fr.width - side * 2 - gap * (n - 1)) / n; const top = 54, bottom = sub.top - fr.top - 30;
        acts.sort((p, q) => p.getBoundingClientRect().left - q.getBoundingClientRect().left).forEach((a, i) => {
            a.dataset.mcA ||= a.style.getPropertyValue('--cut-a'); a.dataset.mcB ||= a.style.getPropertyValue('--cut-b'); a.style.setProperty('--cut-a', '2'); a.style.setProperty('--cut-b', '3');
            const x0 = side + i * (pw + gap); a.style.transition = 'none'; a.style.left = (x0 + pw / 2) + 'px'; void a.offsetWidth; const im = a.querySelector('.sprite img'); const r = im.getBoundingClientRect();
            const L = x0 - (r.left - fr.left), T = top - (r.top - fr.top), R = (r.right - fr.left) - (x0 + pw), B = (r.bottom - fr.top) - bottom;
            im.style.clipPath = `inset(${Math.max(0, T)}px ${Math.max(0, R)}px ${Math.max(0, B)}px ${Math.max(0, L)}px round 14px)`;
            const sp = a.classList.contains('speaking');
            const back = document.createElement('div'); back.className = 'mock';
            back.style.cssText = `position:absolute;left:${x0}px;top:${top}px;width:${pw}px;height:${bottom - top}px;border-radius:14px;z-index:0;background:linear-gradient(to bottom, rgba(20,16,26,.35), rgba(8,6,12,.7));backdrop-filter:blur(3px) brightness(.7);pointer-events:none`;
            document.querySelector('#cast').before(back);
            const edge = document.createElement('div'); edge.className = 'mock';
            edge.style.cssText = `position:absolute;left:${x0}px;top:${top}px;width:${pw}px;height:${bottom - top}px;border-radius:14px;z-index:${(parseInt(getComputedStyle(document.querySelector('#cast')).zIndex) || 1) + 1};pointer-events:none;border:${sp ? '2px solid rgba(214,64,52,.9)' : '1px solid rgba(232,224,208,.32)'};box-shadow:${sp ? '0 0 0 1px rgba(0,0,0,.6), 0 10px 26px rgba(0,0,0,.55)' : '0 6px 18px rgba(0,0,0,.5)'};background:linear-gradient(to bottom, transparent 70%, rgba(8,6,12,.55))`;
            document.querySelector('#frame').appendChild(edge);
            if (!sp && n > 1) a.style.filter = 'brightness(.62) saturate(.8)';
        });
        document.querySelector('#sub').style.zIndex = '50';
    };
for (const [target, extra, name] of [[4, [], 'd1'], [18, [], 'd3'], [18, ['tetsu/neutral.webp', 'sean_casual/neutral.webp'], 'd5']]) {
    await goTo(target);
    await page.evaluate(() => { document.querySelectorAll('.mock').forEach((e) => e.remove()); document.querySelectorAll('.actor[data-key^="mock"]').forEach((e) => e.remove());
        document.querySelectorAll('.actor').forEach((a) => { a.style.filter = ''; a.style.left = ''; a.style.transition = ''; const im = a.querySelector('.sprite img'); if (im) im.style.clipPath = ''; }); const c = document.querySelector('#cast'); c.dataset.n = String(c.querySelectorAll('.actor').length); });
    await page.evaluate((extra) => { const cast = document.querySelector('#cast'); const base = cast.querySelector('.actor.dimmed') || cast.querySelector('.actor');
        extra.forEach((src, i) => { const c = base.cloneNode(true); c.dataset.key = 'mock' + i; c.classList.remove('speaking'); c.classList.add('dimmed'); c.querySelector('.sprite img').src = '/st/big/' + src; cast.appendChild(c); });
        if (extra.length) cast.dataset.n = String(cast.querySelectorAll('.actor').length); }, extra);
    await page.waitForTimeout(1200);
    await page.evaluate(`(${D})()`); await page.waitForTimeout(700);
    await page.screenshot({ path: `.impeccable/review/panels-${name}.png` });
}
await browser.close();
