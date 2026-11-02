// 2026-11-02: General Hatake's new set and All For One's fixed eye line on the phone stage. Appends a made-up reply to THIS PAGE's copy of
// the chat (nothing is sent or saved), shows it and screenshots the frame.   node tools/check-hatake.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 3 });
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.messages?.length > 0, null, { timeout: 90000 }); await p.waitForTimeout(4000);
const PG = Number(process.argv[2] || 1); await p.evaluate((pg) => { globalThis.__PG = pg; }, PG);
const info = await p.evaluate(() => {
    const v = window.vnp, S = v.S; v.S.voice = false; v.S.mindOpen = false; v.setMode('play');
    const mes = '<scene bg="kamino_ward_ruins" time="noon"/>\n\nThe general steps over the rubble. <say who="General Hatake">[tone: cold, superior] "Thirty years I have held this country together."</say> '
        + '<say who="All For One">[tone: calm, silky] "And still you need a child to finish the job, General."</say>';
    S.messages = [...S.messages, { name: 'Narrator', is_user: false, mes, swipe_id: 0, swipes: [mes] }];
    v.show(S.messages.length - 1, Number(globalThis.__PG ?? 1));
    return v.stageCast().map((w) => ({ key: w.key, src: w.sprite?.src, eyes: (w.sprite?.eyes || []).length }));
});
console.log(JSON.stringify(info));
await p.waitForTimeout(1200); await p.evaluate(() => { const e = document.querySelector('#eyecatch'); if (e) e.hidden = true; const s = document.querySelector('#ec-start-wrap'); if (s) s.hidden = true; }); await p.waitForTimeout(1500);
const fr = await p.locator('#frame').boundingBox(); await p.screenshot({ path: `C:/Users/seanr/Documents/vn-player/.impeccable/review/hatake-stage-${PG}.png`, clip: { x: fr.x, y: fr.y, width: fr.width, height: fr.height } });
await b.close();
