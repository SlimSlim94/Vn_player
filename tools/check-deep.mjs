// Screenshot the top bar with the Deep scene toggle on and off at phone width (2026-12-07)
import { chromium } from 'playwright';
const out = process.argv[2] || '.impeccable/review/fx';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await p.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6000);
for (const on of [true, false]) {
  await p.evaluate(async (on) => { await fetch('/api/deep', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ on }) }); }, on);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/deep-${on ? 'on' : 'off'}.png`, clip: { x: 0, y: 0, width: 390, height: 140 } });
  console.log(on, await p.evaluate(() => [document.querySelector('#btn-deep')?.getAttribute('aria-pressed'), getComputedStyle(document.querySelector('#topbtns')).width, [...document.querySelectorAll('#topbtns button')].filter(x => !x.hidden).map(x => x.id + ':' + Math.round(x.getBoundingClientRect().right)).join(' ')]));
}
await b.close();
