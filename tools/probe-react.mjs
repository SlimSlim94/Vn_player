// Reaction turns probe (2026-11-09): phone shots of a <react> block playing one voice at a time, then with the thought note open.
// Voice is switched off in this page only (no localStorage write), so the turns run on reading time and the probe makes no sound.
//   node tools/probe-react.mjs [tag]   -> .impeccable/review/react-<tag>-*.png
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const tag = process.argv[2] || 'now';
fs.mkdirSync('.impeccable/review', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message));
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.vnp?.S?.mode === 'play', null, { timeout: 600000 }).catch(() => errs.push('still not in play mode'));
await page.waitForTimeout(2500);
// the newest reply with a <react> block (the live chat may have moved on since it was written)
const [cur, at] = await page.evaluate(() => {
    const S = window.vnp.S; S.voice = false;
    for (let i = S.messages.length - 1; i >= Math.max(0, S.messages.length - 8); i--) { window.vnp.show(i, 0, { push: false }); const k = S.pages.findIndex((p) => p.react?.length); if (k >= 0) return [i, k]; }
    return [-1, -1];
});
if (at < 0) { console.log('no <react> block in this reply'); await browser.close(); process.exit(0); }
const state = () => page.evaluate(() => {
    const b = document.querySelector('#react'), r = b?.getBoundingClientRect(), m = document.querySelector('#mind-bar')?.getBoundingClientRect();
    const rows = [...(b?.querySelectorAll('.rx') || [])];
    return { lit: rows.filter((x) => x.classList.contains('lit')).length, of: rows.length, now: rows.findIndex((x) => x.classList.contains('now')),
        over: b?.classList.contains('over'), box: r && [Math.round(r.top), Math.round(r.bottom)], mindBottom: m && Math.round(m.bottom),
        rows: rows.filter((x) => x.classList.contains('lit')).map((x) => Math.round(x.getBoundingClientRect().height)) };
});
const run = async (label) => {
    await page.evaluate(([c, i]) => window.vnp.show(c, i, { push: false }), [cur, at]);
    let seen = 0; const t0 = Date.now();
    while (Date.now() - t0 < 40000) {
        const s = await state();
        if (s.lit > seen) { seen = s.lit; await page.waitForTimeout(300); console.log(label, ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(await state())); await page.screenshot({ path: `.impeccable/review/react-${tag}-${label}-${seen}.png` }); }
        if (s.of && seen >= s.of) break;
        await page.waitForTimeout(150);
    }
};
console.log('reply', cur, 'react block at page', at + 1, await page.evaluate((i) => window.vnp.S.pages[i].react.map((r) => r.who).join(', '), at));
await run('closed');
await page.evaluate(() => { const t = document.querySelector('#mind-bar [data-mind-toggle]'); if (t && document.querySelector('#mind-bar.collapsed')) t.click(); });
await page.waitForTimeout(600);
await run('open');
console.log(errs.join('\n') || 'no errors');
await browser.close();
