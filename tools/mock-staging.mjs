// Staging options mock (2026-11-08, read-only): renders the same beats five ways on a phone viewport by injecting CSS/JS
// into a throwaway page. Nothing is saved. Output: .impeccable/review/stage-<beat>-<variant>.png + stage-options.png
//   node tools/mock-staging.mjs
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
fs.mkdirSync('.impeccable/review', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
await ctx.addInitScript(() => { try { localStorage.setItem('vnp_rig', '0'); } catch { } });   // DOM sprites, so CSS can stage them
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.vnp?.S?.pages?.length > 0, null, { timeout: 90000 });
await page.waitForTimeout(2000);
const goTo = async (who) => {
    const idx = await page.evaluate((w) => window.vnp.S.pages.findIndex((p) => (p.who || '').toLowerCase().startsWith(w)), who);
    for (let k = 0; k < 60; k++) { const cur = await page.evaluate(() => window.vnp.S.page); if (cur >= idx) break; await page.evaluate(() => document.querySelector('#btn-next')?.click()); await page.waitForTimeout(500); }
    await page.waitForTimeout(3000);
};
const reset = () => page.evaluate(() => {
    document.querySelectorAll('.mock').forEach((e) => e.remove());
    document.querySelectorAll('.actor').forEach((a) => { if (a.dataset.mcA) { a.style.setProperty('--cut-a', a.dataset.mcA); a.style.setProperty('--cut-b', a.dataset.mcB); } a.style.filter = ''; a.style.transform = ''; a.style.opacity = ''; const im = a.querySelector('.sprite img'); if (im) im.style.clipPath = ''; });
});
const VARIANTS = {
    // A: what ships today
    a_today: () => {},
    // B: classic VN: the bodies run on behind a solid text panel with a crisp top edge
    b_deck: () => {
        const fr = document.querySelector('#frame').getBoundingClientRect(); const sub = document.querySelector('#sub').getBoundingClientRect();
        const deckTop = sub.top - fr.top - 26;
        const d = document.createElement('div'); d.className = 'mock';
        d.style.cssText = `position:absolute;left:0;right:0;bottom:0;top:${deckTop}px;z-index:${(parseInt(getComputedStyle(document.querySelector('#cast')).zIndex) || 1) + 1};background:linear-gradient(to bottom, rgba(12,10,16,.97), #0b0910 60%);border-top:1px solid rgba(232,224,208,.28);box-shadow:0 -18px 30px rgba(0,0,0,.45);pointer-events:none`;
        document.querySelector('#frame').appendChild(d); document.querySelector('#sub').style.zIndex = '50';
        document.querySelectorAll('.actor').forEach((a) => { a.dataset.mcA ||= a.style.getPropertyValue('--cut-a'); a.dataset.mcB ||= a.style.getPropertyValue('--cut-b'); a.style.setProperty('--cut-a', '2'); a.style.setProperty('--cut-b', '3'); });
    },
    // C: keep the even cut, but everyone sinks into the same floor shadow (one band across the stage at the cut line)
    c_shadow: () => {
        const fr = document.querySelector('#frame').getBoundingClientRect();
        const ys = [...document.querySelectorAll('.actor')].map((a) => { const h = a.querySelector('.sprite').getBoundingClientRect(); return h.top - fr.top + parseFloat(a.style.getPropertyValue('--cut-b')) * h.height; }).sort((p, q) => p - q);
        const y = ys[Math.floor(ys.length / 2)] || fr.height * .6;
        document.querySelectorAll('.actor').forEach((a) => { a.dataset.mcA ||= a.style.getPropertyValue('--cut-a'); a.dataset.mcB ||= a.style.getPropertyValue('--cut-b'); const h = a.querySelector('.sprite').getBoundingClientRect(); const cb = (y + 30 - (h.top - fr.top)) / h.height; a.style.setProperty('--cut-b', String(Math.min(1, cb))); a.style.setProperty('--cut-a', String(Math.min(1, cb) - .1)); });
        const d = document.createElement('div'); d.className = 'mock';
        d.style.cssText = `position:absolute;left:0;right:0;bottom:0;top:${y - 120}px;z-index:${(parseInt(getComputedStyle(document.querySelector('#cast')).zIndex) || 1) + 1};pointer-events:none;background:linear-gradient(to bottom, rgba(10,8,14,0) 0, rgba(10,8,14,.55) 70px, rgba(10,8,14,.9) 130px, #0b0910 220px)`;
        document.querySelector('#frame').appendChild(d); document.querySelector('#sub').style.zIndex = '50';
    },
    // D: framed panels: each person in their own tall frame, cut cleanly by the frame edge (the speaker's frame lit)
    d_panels: () => {
        const fr = document.querySelector('#frame').getBoundingClientRect(); const sub = document.querySelector('#sub').getBoundingClientRect();
        const acts = [...document.querySelectorAll('.actor')]; const n = acts.length; const gap = 8, side = 14;
        const pw = (fr.width - side * 2 - gap * (n - 1)) / n; const top = 54, bottom = sub.top - fr.top - 30;
        acts.sort((p, q) => p.getBoundingClientRect().left - q.getBoundingClientRect().left).forEach((a, i) => {
            a.dataset.mcA ||= a.style.getPropertyValue('--cut-a'); a.dataset.mcB ||= a.style.getPropertyValue('--cut-b'); a.style.setProperty('--cut-a', '2'); a.style.setProperty('--cut-b', '3');
            const x0 = side + i * (pw + gap); const im = a.querySelector('.sprite img'); const r = im.getBoundingClientRect();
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
    },
    // E: spotlight: the panel from B, the speaker full size, everyone else set back (smaller, darker, a touch soft)
    e_spot: () => {
        VARIANTS.b_deck();
        const acts = [...document.querySelectorAll('.actor')];
        if (acts.length > 1) acts.forEach((a) => { if (!a.classList.contains('speaking')) { a.style.transform = 'scale(.84)'; a.style.transformOrigin = '50% 70%'; a.style.filter = 'brightness(.45) saturate(.7) blur(1.2px)'; } });
    },
};
const shots = [];
for (const beat of ['juri', 'doc']) {
    await goTo(beat);
    for (const [k, fn] of Object.entries(VARIANTS)) {
        await reset(); await page.evaluate(`(${fn.toString()})()`.replace('VARIANTS.b_deck()', `(${VARIANTS.b_deck.toString()})()`)); await page.waitForTimeout(700);
        const f = `.impeccable/review/stage-${beat}-${k}.png`; await page.screenshot({ path: f }); shots.push(f);
    }
}
console.log(shots.join('\n'));
await browser.close();
