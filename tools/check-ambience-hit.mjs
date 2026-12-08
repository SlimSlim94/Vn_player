// 2026-12-04: place layers (overlay drawPlace) + impact frames / hit-stop (ult.hit). Phone screenshots into .impeccable/review/fx/.
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('#sub-line')?.textContent?.trim().length > 0, null, { timeout: 90000 }).catch(() => errs.push('no subtitle'));
await page.waitForTimeout(2500);
const only = process.argv[2];
const scenes = [['harbor', 'Kamino — Pier Nine, the north quay', 'night'], ['city_night', 'Kamino — Thunder Rabbit, 12th floor office', 'night'], ['lamplight', "Musutafu — Midnight's house three, living room", 'night'],
  ['steam', "Kamino — Kuroda-baa's stall, Sixth Street", 'day'], ['stadium', 'Musutafu Stadium', 'night'], ['shrine', 'Kamino — the hill shrine', 'dusk'], ['cellar', 'Yaoyorozu estate — the cellar', 'day'], ['creek_day', 'Kamiida, Nagano — the creek', 'day']];
// hold the test place: the app re-syncs the overlay from #where / #frame[data-time] whenever it renders
await page.evaluate(() => { const ov = window.vnp.S.ov; const real = ov.setScene.bind(ov); window.__testScene = null; ov.setScene = (o) => real(window.__testScene || o); });
for (const [name, where, time] of scenes.filter((s) => !only || s[0] === only)) {
  await page.evaluate(([w, t]) => { window.__testScene = { where: w, time: t, weather: null }; window.vnp.S.ov.setScene({}); }, [where, time]);
  await page.waitForTimeout(6000); await page.screenshot({ path: `.impeccable/review/fx/amb-${name}.png` });
}
await page.evaluate(() => { window.__testScene = null; });
// the hit: log every layer and frame class with its time
const log = await page.evaluate(async () => {
  const t0 = performance.now(), ev = [];
  const mo = new MutationObserver((ms) => { for (const m of ms) { for (const n of m.addedNodes) if (n.className) ev.push(`${Math.round(performance.now() - t0)}ms +${n.className}`); if (m.type === 'attributes') ev.push(`${Math.round(performance.now() - t0)}ms frame=${m.target.className}`); } });
  mo.observe(document.querySelector('#fx'), { childList: true }); mo.observe(document.querySelector('#frame'), { attributes: true, attributeFilter: ['class'] });
  window.vnp.playFx({ type: 'explosion' }); await new Promise((r) => setTimeout(r, 900)); mo.disconnect(); return ev;
});
const clock = await page.evaluate(async () => { const { hit } = await import('/ult.mjs'); hit({ heavy: true }); await new Promise((r) => setTimeout(r, 140)); const a = window.__vnClock(); await new Promise((r) => setTimeout(r, 80)); const b = window.__vnClock(); await new Promise((r) => setTimeout(r, 300)); const c = window.__vnClock(); return { duringFreeze: +(b - a).toFixed(3), after: +(c - b).toFixed(3) }; });
console.log(JSON.stringify({ log, clock, errs }, null, 1));
await browser.close();
