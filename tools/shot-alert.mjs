// 2026-11-01: the alert card at phone size (both levels). node tools/shot-alert.mjs -> tools/alert-error.png, tools/alert-warning.png
import { chromium, devices } from 'playwright';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(6000);
for (const [level, title, text, retry] of [['error', 'API returned an error', 'Vertex AI returned an error: 429 Resource exhausted. Please try again later. Please refer to https://cloud.google.com/vertex-ai/generative-ai/docs/error-code-429 for more details.', true], ['warning', 'Warning', 'Got empty response from the API.', false]]) {
    await page.evaluate(({ level, title, text, retry }) => {
        const el = document.querySelector('#alert'); el.dataset.level = level;
        document.querySelector('#alert-title').textContent = title; document.querySelector('#alert-text').textContent = text;
        document.querySelector('#alert-retry').hidden = !retry; el.hidden = false;
    }, { level, title, text, retry });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `tools/alert-${level}.png`, clip: { x: 0, y: 0, width: 412, height: 330 } });
    const box = await page.locator('#alert').boundingBox(); console.log(level, JSON.stringify(box));
}
await browser.close();
