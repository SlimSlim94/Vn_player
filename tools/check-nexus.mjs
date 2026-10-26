// Argon's Cast Nexus inside the Bonds sheet, plus the dock bar's height against the telepathy banner. node tools/check-nexus.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await p.goto('http://localhost:8010/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.vnp?.S?.cur >= 0, null, { timeout: 60000 }); await p.waitForTimeout(5000);
await p.evaluate(() => { window.vnp.S.mindOpen = true; window.vnp.S.voice = false; window.vnp.setMode('play'); window.vnp.show(window.vnp.S.cur, 1); document.querySelector('#dock')?.classList.remove('idle'); document.dispatchEvent(new CustomEvent('vnp:dock')); }); await p.waitForTimeout(1200);
const geo = await p.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), width: Math.round(b.width), hidden: e.hidden || getComputedStyle(e).display === 'none' }; }; return { topbar: r('#top') || r('#bar-top') || r('header'), where: r('#where'), dock: r('#dock'), btn: r('#dock .dock-btn'), mind: r('#mind-bar'), caption: getComputedStyle(document.querySelector('#dock .dock-btn'), '::after').content }; });
await p.screenshot({ path: '.impeccable/review/argon-dock.png' });
// the Bonds sheet
await p.evaluate(() => document.querySelector('#dock [data-tool="rel"]').click()); await p.waitForTimeout(2500);
const nx = await p.evaluate(() => { const q = (s) => document.querySelector(s); const vis = (s) => { const e = q(s); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; }; const c = q('#nx-canvas'); return { sheet: vis('#sheet-rel'), nexus: vis('#rel-nexus'), list: vis('#rel-list-wrap'), lenses: [...document.querySelectorAll('[data-lens]')].map((x) => x.dataset.lens + (x.classList.contains('on') ? '*' : '')), canvas: c ? { w: c.width, h: c.height, cssW: c.clientWidth, cssH: c.clientHeight } : null, nodes: document.querySelectorAll('#nx-nodes .nx-node').length, pills: [...document.querySelectorAll('.nx-pill')].map((x) => x.textContent.trim()).slice(0, 12), inspect: q('#nx-inspect')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 240), stageH: q('#nx-stage')?.clientHeight, sheetScroll: q('#sheet-rel') ? q('#sheet-rel').scrollHeight - q('#sheet-rel').clientHeight : null }; });
await p.screenshot({ path: '.impeccable/review/argon-nexus.png' });
// is the loop running? count frames over a second, then close and count again
const frames = await p.evaluate(async () => { let n = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => raf((t) => { n++; f(t); }); await new Promise((r) => setTimeout(r, 1000)); window.requestAnimationFrame = raf; return n; });
await p.evaluate(() => window.vnp.closeSheets()); await p.waitForTimeout(300);
const framesClosed = await p.evaluate(async () => { let n = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => raf((t) => { n++; f(t); }); await new Promise((r) => setTimeout(r, 1000)); window.requestAnimationFrame = raf; return n; });
// list lens
await p.evaluate(() => document.querySelector('#dock [data-tool="rel"]').click()); await p.waitForTimeout(800);
await p.evaluate(() => document.querySelector('[data-lens="list"]')?.click()); await p.waitForTimeout(800);
const list = await p.evaluate(() => ({ nexusHidden: document.querySelector('#rel-nexus')?.hidden, cards: document.querySelectorAll('#rel-list .ex-rel').length, update: !!document.querySelector('#rel-update') }));
await p.screenshot({ path: '.impeccable/review/argon-nexus-list.png' });
console.log(JSON.stringify({ geo, nx, frames, framesClosed, list, errs }, null, 1)); await b.close();
