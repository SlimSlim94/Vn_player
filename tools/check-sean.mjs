// Which sprite the player shows for Sean right now, and what outfit it computed. node tools/check-sean.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
await p.goto(process.argv[2] || 'http://localhost:8010/', { waitUntil: 'networkidle' });
await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 30000 });
await p.waitForTimeout(1200);
const out = await p.evaluate(() => {
    const S = window.vnp.S;
    const actors = [...document.querySelectorAll('#cast .actor')].map((a) => ({ cls: a.className, src: a.querySelector('img:not(.under)')?.getAttribute('src') }));
    return { cur: S.cur, page: S.page, n: S.messages.length, outfit: S.outfit, seanFolder: window.vnp.folderFor('Sean'), actors, scene: S.scene?.label };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
