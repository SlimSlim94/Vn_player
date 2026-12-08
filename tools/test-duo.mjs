// Duo staging test (2026-11-08, read-only): adds <moment> tags to the loaded reply IN THE BROWSER ONLY (nothing is sent or saved),
// re-shows the reply and screenshots each moment beat with the rig on.   node tools/test-duo.mjs
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark' });
const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.vnp?.S?.pages?.length > 0, null, { timeout: 90000 }); await page.waitForTimeout(1500);
const TESTS = [
    ['mika', 'kiss', `We're doing it right."</say>`],
    ['juri', 'hug', `"Who's it from?"</say>`],
    ['mika', 'backhug', `before anyone invites her, car keys spinning on one finger`],
];
for (const [who, type, after] of TESTS) {
    const at = await page.evaluate(({ who, type, after }) => {
        const V = window.vnp, S = V.S; const m = S.messages[S.cur]; m.__orig ??= m.mes;
        m.mes = m.__orig.replace(after, after + `\n<moment who="${who[0].toUpperCase() + who.slice(1)}" type="${type}"/>\n`);
        V.show(S.cur, 0); const mm = (S.meta.moments || [])[0]; if (!mm) return -1; V.show(S.cur, mm.at); return mm.at;
    }, { who, type, after });
    await page.waitForTimeout(3000);
    const actors = await page.evaluate(() => [...document.querySelectorAll('.actor')].map((a) => `${a.dataset.key}${a.classList.contains('speaking') ? '*' : ''}@${a.style.getPropertyValue('--x')}`));
    console.log(who, type, 'page', at, actors.join(' '));
    await page.screenshot({ path: `.impeccable/review/duo-${who}-${type}.png` });
}
console.log(errs.join(' | ') || 'no errors');
await browser.close();
