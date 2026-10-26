// Draw the index's eye boxes on a sheet to check they sit on the irises.  node tools/mark-eyes.mjs sean neutral
import { chromium } from 'playwright';
const [key, stem] = [process.argv[2] || 'sean', process.argv[3] || 'neutral'];
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 640, height: 640 } });
import fs from 'node:fs'; const idx = JSON.parse(fs.readFileSync('C:/Users/seanr/Documents/SillyTavern-staging/SillyTavern-staging/public/scripts/extensions/third-party/VN-Reaction-FX/pixel/big/index.json', 'utf8'));
const eyes = idx[key]?.eyes?.[stem] || [];
await p.setContent(`<body style="margin:0;background:#333"><div style="position:relative;width:640px;height:640px"><img src="http://localhost:8010/st/big/${key}/${stem}.webp" style="width:640px;height:640px;display:block">${eyes.map(([x, y, w, h]) => `<i style="position:absolute;left:${x * 640}px;top:${y * 640}px;width:${w * 640 * 2}px;height:${(h || w * .65) * 640 * 2}px;transform:translate(-50%,-50%);border:1px solid #0f0;border-radius:50%"></i><i style="position:absolute;left:${x * 640}px;top:${y * 640}px;width:2px;height:2px;background:#f00"></i>`).join('')}</div></body>`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => document.querySelector('img').complete, null, { timeout: 20000 });
await p.waitForTimeout(600);
const cx = eyes.length ? eyes.reduce((a, e) => a + e[0], 0) / eyes.length * 640 : 320, cy = eyes.length ? eyes.reduce((a, e) => a + e[1], 0) / eyes.length * 640 : 120;
await p.screenshot({ path: `.impeccable/review/eyes-${key}-${stem}.png`, clip: { x: Math.max(0, cx - 80), y: Math.max(0, cy - 50), width: 160, height: 100 }, scale: 'css' });
console.log(JSON.stringify({ eyes, cx, cy })); await b.close();
