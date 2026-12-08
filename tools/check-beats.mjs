// The obi's beat tracker at phone width (2026-12-07): a reply with reaction beats, the REACTS mark, the drag preview, and Next
// stopping on a reaction beat before moving on.
import { chromium } from 'playwright';
const out = process.argv[2] || '.impeccable/review/fx', tag = process.argv[3] || 'after';
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await p.addInitScript(() => { try { localStorage.setItem('vnp_voice', '0'); } catch {} });
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(7000);
await p.click('#ec-start').catch(() => {}); await p.waitForTimeout(600);
const found = await p.evaluate(async () => {
  const { S, show } = window.vnp;
  for (let i = S.messages.length - 1; i >= 0; i--) {
    if (!/<react\b/i.test(S.messages[i]?.mes || '')) continue;
    show(i, 0); await new Promise((r) => setTimeout(r, 900));
    const at = S.pages.findIndex((pg) => pg.react?.length);
    if (at >= 0) { show(i, at); await new Promise((r) => setTimeout(r, 900)); return { msg: i, at, pages: S.pages.length, reacts: S.pages.filter((pg) => pg.react?.length).length }; }
  }
  return null;
});
console.log('found', found);
await p.waitForTimeout(500);
await p.screenshot({ path: `${out}/beats-${tag}.png`, clip: { x: 0, y: 844 - 250, width: 390, height: 250 } });
// Next on a reaction beat: shows them, stays on the beat
const before = await p.evaluate(() => window.vnp.S.page);
await p.click('#btn-next'); await p.waitForTimeout(1200);
const afterOne = await p.evaluate(() => ({ page: window.vnp.S.page, box: !document.querySelector('#react')?.hidden, seen: document.querySelector('#react-mark')?.classList.contains('seen') }));
await p.screenshot({ path: `${out}/beats-${tag}-reacts.png` });
await p.click('#btn-next'); await p.waitForTimeout(800);
const afterTwo = await p.evaluate(() => window.vnp.S.page);
console.log('next gating', { before, afterOne, afterTwo });
// drag preview
const r = await p.locator('#scrub').boundingBox();
await p.mouse.move(r.x + r.width * 0.62, r.y + 1); await p.mouse.down(); await p.waitForTimeout(500);
await p.screenshot({ path: `${out}/beats-${tag}-drag.png`, clip: { x: 0, y: 844 - 330, width: 390, height: 330 } });
await p.mouse.up();
await b.close();
