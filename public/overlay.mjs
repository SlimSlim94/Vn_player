// The stage overlay (2026-10-26): VN-FX's 2D layer lifted from bigstage.js / pixel-stage.js. A canvas over the actors
// draws the signature auras (Sean's and Juri's trickling gold sparks, Momo's creation sparkles, Mirko's lunar crescents,
// Midnight's aroma mist and petals), the awakening burst, the duo vignette on a tender beat and the eye-stripe story
// cut-ins; the pixel-art portrait cut-ins are DOM cards beside the frame. Positions come from the actors' boxes, so it
// works with the WebGL rig or the flat images.
const now = () => performance.now() / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const SPARKS = { sean: 1, juri: .65 };
const AURA = new Set(['mirko', 'momo', 'midnight']);
const LABELS = { sean: 'SEAN // RAIJIN', mirko: 'MIRKO // RUMI USAGIYAMA', momo: 'MOMO YAOYOROZU // CREATI', midnight: 'MIDNIGHT // NEMURI KAYAMA', juri: 'JURI // LITTLE ECHO' };
const SUBS = { romance: '💘 HEARTBEAT CLIMAX // DOKI-DOKI', dualgaze: '⚡ LOCKED GAZE // UNSPOKEN TENSION', awakening: '🔥 PLUS ULTRA // OVERCLOCK AWAKENING', drama: '⚡ DRAMATIC TURNING POINT' };
const PORT_SPARKS = { smug: ['✦', '♪'], menace: ['💀', '…'], gloom: ['…', '💧'], fire: ['🔥', '✦'], laugh: ['♪', '✦'], love: ['❤', '❤', '✦'], cryjoy: ['✦', '💧', '❤'], cry: ['💧', '💧', '💧'], shock: ['❗', '💦'], anger: ['💢', '💢'], blush: ['❤', '💦'], smile: ['✦', '♪'], happy: ['✦', '♪'], proud: ['★', '✦', '★'], stern: ['💢', '…'], worry: ['💦', '…'], shy: ['❤', '💦'] };
const IMG = new Map();
function imgOf(url) { if (IMG.has(url)) return IMG.get(url); const im = new Image(); im.decoding = 'async'; im.src = url; IMG.set(url, im); return im; }
const okImg = (im) => im && im.complete && im.naturalWidth > 0;

export function createOverlay(frame, castEl, { colorOf, labelOf }) {
    const cv = document.createElement('canvas'); cv.id = 'ov'; cv.setAttribute('aria-hidden', 'true');
    castEl.insertAdjacentElement('afterend', cv);
    const ox = cv.getContext('2d');
    const CH = new Map(); const charFor = (k) => { if (!CH.has(k)) CH.set(k, { key: k, glowK: 0, lit: .9, hop: 0, expr: 'neutral', sparks: [], auraP: [], ph: Math.random() * 6 }); return CH.get(k); };
    let cutin = null, duo = null, quake = 0, cast = [];
    const ov = {
        canvas: cv, on: true,
        update(list) {   // [{ key, speaking, react, expr, src, face: { x, y, fd } }]
            cast = list;
            for (const w of list) { const c = charFor(w.key); if (c.expr !== w.expr) { c.expr = w.expr; c.hop = 1; } c.src = w.src; c.face = w.face; c.speaking = w.speaking; if (w.react === 'fire' || w.react === 'shout') c.glowK = Math.max(c.glowK, 1.4); }
        },
        surge(key, k = 1.5) { charFor(key).glowK = Math.max(charFor(key).glowK, k); },
        awaken(key, sec = 6) { const c = charFor(key); c.awakenedUntil = now() + sec; c.glowK = Math.max(c.glowK, 1.5); quake = Math.max(quake, .7); },
        duo(keys, sec = 3) { duo = { keys, t0: now(), until: now() + sec }; },
        // the eye-stripe story cut-in: { mode: romance|dualgaze|awakening|drama, who, partner, quote, ms }
        cutin(o) {
            const who = o.who; if (!CH.has(who) && !cast.some((w) => w.key === who)) return false;
            const c = charFor(who); const p = o.partner && (CH.has(o.partner) || cast.some((w) => w.key === o.partner)) ? charFor(o.partner) : null;
            if (c.src) imgOf(c.src); if (p?.src) imgOf(p.src);
            cutin = { mode: o.mode || 'romance', who, partner: p ? o.partner : null, quote: o.quote || '', sub: o.sub || SUBS[o.mode] || SUBS.drama, t0: now(), d: (o.ms || 2900) / 1000 };
            c.glowK = Math.max(c.glowK, .95); if (p) p.glowK = Math.max(p.glowK, .8);
            if (o.mode === 'drama' || o.mode === 'awakening') quake = Math.max(quake, .7);
            return true;
        },
        // the portrait cut-in card: { key, type, src, side: -1|1, lvl, ms, color, name }
        portrait(o) {
            frame.querySelectorAll('.port').forEach((e) => e.remove());
            const wrap = document.createElement('div'); wrap.className = `port lvl${o.lvl || 2} ${o.side < 0 ? 'left' : 'right'}`;
            // a near-white roster colour (Mirko, Hagakure, Nezu…) would ring the card in white: the frame takes a cool steel instead, the name plate keeps the colour
            const rgb = /^#([0-9a-f]{6})$/i.exec(o.color || ''); const lum = rgb ? [0, 2, 4].reduce((s, i, j) => s + parseInt(rgb[1].slice(i, i + 2), 16) * [.3, .59, .11][j], 0) : 0;
            wrap.style.setProperty('--c', lum > 215 ? '#a9bdd6' : (o.color || '#fff')); wrap.style.setProperty('--plate', o.color || '#fff');
            const eyes = o.glow && Array.isArray(o.eyes) ? o.eyes.map(([x, y, w]) => `<i class="port-eye" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;--w:${((w || .07) * 230).toFixed(0)}%;--g:${o.glow}"></i>`).join('') : '';
            wrap.innerHTML = `<div class="port-frame"><div class="port-rays"></div><img alt="" draggable="false" src="${o.src}">${eyes}${(PORT_SPARKS[o.type] || ['✦']).map((g, i) => `<i class="port-spark" style="--i:${i}">${g}</i>`).join('')}</div><b class="port-name">${o.name || o.key}</b>`;
            frame.appendChild(wrap);
            requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('in')));
            if (o.lvl >= 3) quake = Math.max(quake, .45);
            setTimeout(() => { wrap.classList.remove('in'); wrap.classList.add('out'); setTimeout(() => wrap.remove(), 380); }, o.ms || 2200);
        },
    };
    function size() { const dpr = Math.min(2, devicePixelRatio || 1), w = frame.clientWidth, h = frame.clientHeight; const r = Math.min(dpr, Math.sqrt(2.1e6 / Math.max(1, w * h))); const W = Math.round(w * r), H = Math.round(h * r); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } return r; }
    function star(x, y, r, rot) { ox.beginPath(); for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4, rr = i % 2 ? r * .28 : r; ox.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ox.closePath(); ox.fill(); }

    // ---- run 2 (Raijin): electric sparks trickling over Boom (and Juri, fainter), branching gold arcs when he surges ----
    function drawSparks(c, t, s, x0, y0) {
        const dt = Math.min(.1, t - (c.sparkT ?? t)); c.sparkT = t;
        const rate = SPARKS[c.key] * (1 + c.glowK * 6.5) * (c.lit > .7 ? 1 : .6);
        if (c.sparks.length < 20 && Math.random() < rate * dt) { const a = Math.random() * Math.PI * 2; c.sparks.push({ x: .5 + Math.cos(a) * (.12 + Math.random() * .2), y: .18 + Math.random() * .74, t0: t, life: .09 + Math.random() * .15, n: 3 + (Math.random() * 4 | 0), seed: Math.random() * 233280 }); }
        if (!c.sparks.length) return;
        const grief = c.expr === 'sadness' || c.expr === 'fear', rage = c.expr === 'anger' && c.glowK > .4;
        ox.save(); ox.globalCompositeOperation = 'lighter'; ox.lineCap = 'round'; ox.lineJoin = 'round'; ox.shadowColor = grief ? '#ff9b26' : '#ffd23f';
        for (let i = c.sparks.length - 1; i >= 0; i--) {
            const p = c.sparks[i], age = t - p.t0; if (age > p.life) { c.sparks.splice(i, 1); continue; }
            const k = 1 - age / p.life, u = s * .016 * (1 + c.glowK * .85); let x = x0 + p.x * s, y = y0 + p.y * s, h = p.seed;
            ox.strokeStyle = grief ? `rgba(255,155,45,${(.58 * k).toFixed(3)})` : rage ? `rgba(255,235,140,${(.72 * k).toFixed(3)})` : `rgba(255,214,70,${(.55 * k).toFixed(3)})`;
            ox.lineWidth = Math.max(2.2, u * .45); ox.shadowBlur = u * 1.1;
            ox.beginPath(); ox.moveTo(x, y); const pts = [[x, y]];
            for (let j = 0; j < p.n; j++) { h = (h * 9301 + 49297) % 233280; const a = (h / 233280) * Math.PI * 2; x += Math.cos(a) * u * (1.2 + (j % 2)); y += Math.sin(a) * u * (1.2 + (j % 2)); ox.lineTo(x, y); pts.push([x, y]); }
            ox.stroke();
            ox.strokeStyle = `rgba(255,250,220,${(.92 * k).toFixed(3)})`; ox.lineWidth = Math.max(1, u * .2); ox.shadowBlur = u * .5;
            ox.beginPath(); pts.forEach(([px, py], idx) => idx ? ox.lineTo(px, py) : ox.moveTo(px, py));
            if (pts.length > 2) { const [bx, by] = pts[1], ba = (p.seed % 6.28); ox.moveTo(bx, by); ox.lineTo(bx + Math.cos(ba) * u * 1.3, by + Math.sin(ba) * u * 1.3); }
            ox.stroke();
        }
        ox.restore();
    }
    // signature ambient & surge effects: Mirko (lunar crescent glints), Momo (creation sparkles), Midnight (aroma mist & petals)
    function drawSignatureAura(c, t, s, x0, y0) {
        const dt = Math.min(.1, t - (c.auraT ?? t)); c.auraT = t;
        const active = (c.speaking ? .6 : 0) + c.glowK * 3.5 + (c.hop > .2 ? 1.2 : 0);
        const rate = (c.key === 'midnight' ? 1.4 : c.key === 'momo' ? 1.1 : .9) * (1 + active);
        if (c.auraP.length < 18 && Math.random() < rate * dt) c.auraP.push({ x: .28 + Math.random() * .44, y: c.key === 'midnight' ? (.26 + Math.random() * .38) : c.key === 'momo' ? (.24 + Math.random() * .46) : (.35 + Math.random() * .5), vx: (Math.random() - .5) * .06, vy: c.key === 'midnight' ? -(.04 + Math.random() * .05) : c.key === 'momo' ? -(.03 + Math.random() * .05) : -(.08 + Math.random() * .1), t0: t, life: c.key === 'midnight' ? (1.4 + Math.random() * .9) : (.65 + Math.random() * .55), sz: .5 + Math.random() * .7, rot: Math.random() * 6.28 });
        if (!c.auraP.length) return;
        ox.save(); ox.globalCompositeOperation = 'lighter';
        for (let i = c.auraP.length - 1; i >= 0; i--) {
            const p = c.auraP[i], age = t - p.t0; if (age > p.life) { c.auraP.splice(i, 1); continue; }
            const u = age / p.life, k = Math.sin(u * Math.PI), px = x0 + (p.x + p.vx * age + Math.sin(age * 3 + p.rot) * .015) * s, py = y0 + (p.y + p.vy * age) * s;
            if (c.key === 'midnight') {
                const r = s * .042 * p.sz * (.7 + u * .6); const g = ox.createRadialGradient(px, py, 0, px, py, r);
                g.addColorStop(0, `rgba(255,155,220,${(.34 * k).toFixed(3)})`); g.addColorStop(.55, `rgba(215,90,200,${(.16 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(180,50,160,0)');
                ox.fillStyle = g; ox.beginPath(); ox.arc(px, py, r, 0, 6.283); ox.fill();
                if (i % 2 === 0) { ox.save(); ox.translate(px, py); ox.rotate(p.rot + age * 1.8); ox.fillStyle = `rgba(255,190,232,${(.65 * k).toFixed(3)})`; ox.beginPath(); ox.ellipse(0, 0, s * .009 * p.sz, s * .005 * p.sz, 0, 0, 6.283); ox.fill(); ox.restore(); }
            } else if (c.key === 'momo') {
                const r = s * .016 * p.sz * (.8 + .3 * Math.sin(age * 10));
                ox.fillStyle = `rgba(255,140,205,${(.78 * k).toFixed(3)})`; ox.shadowColor = '#ff5a9e'; ox.shadowBlur = r * 1.4; star(px, py, r, p.rot + age * 1.5);
                ox.fillStyle = `rgba(255,245,252,${(.9 * k).toFixed(3)})`; star(px, py, r * .55, p.rot + age * 1.5);
            } else if (c.key === 'mirko') {
                const r = s * .028 * p.sz;
                ox.strokeStyle = `rgba(255,232,165,${(.65 * k).toFixed(3)})`; ox.lineWidth = Math.max(1.4, s * .004 * p.sz); ox.shadowColor = '#f0cf76'; ox.shadowBlur = s * .012;
                ox.beginPath(); ox.arc(px, py, r, p.rot - .7, p.rot + .7); ox.stroke();
            }
        }
        ox.restore();
    }
    function drawAwakenedAura(c, t, s, x0, y0) {
        const rem = c.awakenedUntil - t, k = Math.min(1, rem / .8);
        const col = c.key === 'mirko' ? '255,70,95' : c.key === 'momo' ? '255,95,175' : c.key === 'midnight' ? '215,95,255' : '255,235,140';
        const cx = x0 + s * .5, cy = y0 + s * .52;
        ox.save(); ox.globalCompositeOperation = 'lighter';
        const g = ox.createRadialGradient(cx, cy, s * .08, cx, cy, s * .62);
        g.addColorStop(0, `rgba(255,255,255,${(.28 * k).toFixed(3)})`); g.addColorStop(.45, `rgba(${col},${(.32 * k * (.85 + .15 * Math.sin(t * 14))).toFixed(3)})`); g.addColorStop(1, `rgba(${col},0)`);
        ox.fillStyle = g; ox.fillRect(cx - s * .65, cy - s * .65, s * 1.3, s * 1.3);
        for (let i = 0; i < 8; i++) { const u = ((t * .85 + i / 8) % 1), fade = Math.sin(u * Math.PI) * k; const rx = cx + Math.sin(i * 2.1 + t * 1.5) * s * .34, ry = y0 + s * (.88 - u * .72); const sz = Math.max(2.5, s * .011 * (1 - u * .4)); ox.fillStyle = `rgba(255,248,225,${(.85 * fade).toFixed(3)})`; ox.fillRect(rx - sz / 2, ry - sz * 1.8, sz, sz * 3.6); }
        ox.restore();
    }
    function drawDuo(t, boxes) {
        if (!duo || t >= duo.until) { duo = null; return; }
        const [a, b] = duo.keys.map((k) => boxes.get(k)); if (!a || !b) return;
        const age = t - duo.t0, rem = duo.until - t, fade = Math.min(1, age / .35) * Math.min(1, rem / .45);
        const mx = (a.x0 + a.s / 2 + b.x0 + b.s / 2) / 2, my = Math.min(a.y0, b.y0) + Math.max(a.s, b.s) * .42, R = Math.max(a.s, b.s) * .95;
        ox.save(); ox.globalCompositeOperation = 'lighter';
        const g = ox.createRadialGradient(mx, my, 0, mx, my, R); g.addColorStop(0, `rgba(255,215,235,${(.22 * fade).toFixed(3)})`); g.addColorStop(.55, `rgba(255,190,140,${(.11 * fade).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ox.fillStyle = g; ox.fillRect(mx - R, my - R, R * 2, R * 2);
        for (let i = 0; i < 8; i++) { const ph = i * 1.37 + age * .7, bx = mx + Math.sin(ph * 1.3) * R * .48, by = my + Math.cos(ph * .9) * R * .36 - (age * 18 % (R * .4)); const br = (3 + (i % 3) * 2.5) * (a.s / 400); ox.fillStyle = i % 2 ? `rgba(255,225,160,${(.38 * fade).toFixed(3)})` : `rgba(255,175,220,${(.38 * fade).toFixed(3)})`; ox.beginPath(); ox.arc(bx, by, br, 0, 6.283); ox.fill(); }
        ox.restore();
    }
    function drawStoryCutin(t) {
        const sc = cutin; if (!sc) return;
        const age = t - sc.t0; if (age > sc.d) { cutin = null; return; }
        const W = cv.width, H = cv.height;
        const enter = clamp(age / .22, 0, 1), exit = age > sc.d - .32 ? clamp((sc.d - age) / .32, 0, 1) : 1;
        const ease = (1 - Math.pow(1 - enter, 3)) * exit;
        const c = CH.get(sc.who), pChar = sc.partner ? CH.get(sc.partner) : null; if (!c) return;
        const isDual = sc.mode === 'dualgaze' && pChar, isRom = sc.mode === 'romance', isAwk = sc.mode === 'awakening';
        const accA = isRom ? '#ff7eb6' : isAwk ? '#ffe875' : (colorOf(sc.who) || '#ffd23f'); const accB = pChar ? (colorOf(sc.partner) || '#ff5268') : accA;
        const drawStripe = (ch, cy, bandH, tilt, slideDir, accent, labelSide) => {
            const im = ch.src ? imgOf(ch.src) : null; const fa = ch.face || { x: .5, y: .2, fd: .08 };
            const span = clamp(fa.fd * 1.7, .095, .16); const slideX = (1 - ease) * W * .45 * slideDir;
            ox.save(); ox.translate(W * .5 + slideX, cy); ox.rotate(tilt);
            ox.beginPath(); ox.rect(-W * .65, -bandH * .5, W * 1.3, bandH); ox.clip();
            const bg = ox.createLinearGradient(-W * .6, 0, W * .6, 0);
            if (isRom) { bg.addColorStop(0, 'rgba(42,10,32,.94)'); bg.addColorStop(.5, 'rgba(95,22,68,.92)'); bg.addColorStop(1, 'rgba(38,8,28,.94)'); }
            else if (isAwk) { bg.addColorStop(0, 'rgba(28,18,6,.96)'); bg.addColorStop(.5, 'rgba(85,55,12,.94)'); bg.addColorStop(1, 'rgba(22,12,4,.96)'); }
            else { bg.addColorStop(0, 'rgba(10,8,20,.96)'); bg.addColorStop(.5, 'rgba(32,18,52,.94)'); bg.addColorStop(1, 'rgba(10,8,20,.96)'); }
            ox.fillStyle = bg; ox.fillRect(-W * .65, -bandH * .5, W * 1.3, bandH);
            ox.save(); ox.globalCompositeOperation = 'lighter'; ox.strokeStyle = isRom ? 'rgba(255,190,225,.32)' : 'rgba(255,225,135,.32)';
            for (let i = 0; i < 18; i++) { const ly = ((i / 18) - .5) * bandH * .92, lx = -W * .6 + ((age * 900 + i * 170) % (W * 1.2)); ox.lineWidth = 1.5 + (i % 3); ox.beginPath(); ox.moveTo(lx, ly); ox.lineTo(lx + 180 + (i % 4) * 65, ly); ox.stroke(); }
            ox.restore();
            if (okImg(im)) { const zoomW = bandH / span; const offX = labelSide > 0 ? -W * .12 : W * .12; ox.imageSmoothingEnabled = true; ox.drawImage(im, offX - fa.x * zoomW, -fa.y * zoomW, zoomW, zoomW); }
            ox.restore();
            ox.save(); ox.translate(W * .5 + slideX, cy); ox.rotate(tilt);
            ox.strokeStyle = accent; ox.lineWidth = Math.max(3, H * .0055); ox.shadowColor = accent; ox.shadowBlur = 18;
            ox.beginPath(); ox.moveTo(-W * .65, -bandH * .5); ox.lineTo(W * .65, -bandH * .5); ox.moveTo(-W * .65, bandH * .5); ox.lineTo(W * .65, bandH * .5); ox.stroke();
            const tagFont = Math.max(12, Math.round(bandH * .14));
            ox.font = `700 ${tagFont}px "Barlow Condensed", "Arial Narrow", sans-serif`; ox.fillStyle = '#ffffff'; ox.textAlign = labelSide > 0 ? 'right' : 'left';
            ox.fillText(LABELS[ch.key] || (labelOf(ch.key) || ch.key).toUpperCase(), labelSide * W * .44, -bandH * .5 + tagFont * 1.15);
            ox.restore();
        };
        ox.save(); ox.globalAlpha = ease;
        if (isDual) {
            const bandH = Math.round(H * .17);
            drawStripe(c, H * .3, bandH, -.055, -1, accA, 1); drawStripe(pChar, H * .5, bandH, -.055, 1, accB, -1);
            ox.save(); ox.translate(W * .5, H * .4); ox.rotate(-.055); ox.globalCompositeOperation = 'lighter'; ox.strokeStyle = '#ffffff'; ox.lineWidth = 3; ox.shadowColor = accA; ox.shadowBlur = 20;
            ox.beginPath(); ox.moveTo(-W * .48, 0); ox.lineTo(W * .48, 0); ox.stroke(); ox.fillStyle = '#fff'; star(Math.sin(age * 8) * W * .15, 0, bandH * .18, age * 6); ox.restore();
        } else { const bandH = Math.round(H * .2); drawStripe(c, H * .36, bandH, -.055, -1, accA, 1); }
        const subY = isDual ? H * .66 : H * .52;
        ox.save(); ox.translate(W * .5, subY);
        const pillW = Math.min(W * .86, 760), pillH = sc.quote ? Math.round(H * .062) : Math.round(H * .038);
        ox.fillStyle = 'rgba(8,5,16,.88)'; ox.strokeStyle = accA; ox.lineWidth = 2; ox.beginPath(); ox.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 8); ox.fill(); ox.stroke();
        ox.font = `700 ${Math.max(12, Math.round(H * .019))}px "Barlow Condensed", "Arial Narrow", sans-serif`; ox.fillStyle = accA; ox.textAlign = 'center';
        ox.fillText(sc.sub, 0, sc.quote ? -pillH * .18 : pillH * .14);
        if (sc.quote) { ox.font = `italic 600 ${Math.max(13, Math.round(H * .02))}px Literata, Georgia, serif`; ox.fillStyle = '#fff7fb'; const q = sc.quote.length > 64 ? sc.quote.slice(0, 61) + '...' : sc.quote; ox.fillText(`"${q.replace(/^["“]|["”]$/g, '')}"`, 0, pillH * .3); }
        ox.restore(); ox.restore();
    }
    let frameN = 0;
    function loop() {
        requestAnimationFrame(loop);
        if (!ov.on || document.hidden) return;
        const r = (++frameN % 30 === 0 || !cv.width) ? size() : cv.width / Math.max(1, frame.clientWidth);
        const t = now(); const fr = frame.getBoundingClientRect();
        ox.clearRect(0, 0, cv.width, cv.height);
        const boxes = new Map();
        for (const a of castEl.querySelectorAll('.actor[data-key]')) {
            const c = CH.get(a.dataset.key); if (!c) continue;
            const holder = a.querySelector('.sprite'); if (!holder) continue;
            const hr = holder.getBoundingClientRect(); const alpha = parseFloat(getComputedStyle(a).opacity) || 0; if (alpha < .2 || hr.width < 4) continue;
            c.hop *= .9; c.glowK *= .985; c.lit = lerp(c.lit, a.classList.contains('dimmed') ? .66 : 1, .08);
            const s = hr.width * r, x0 = (hr.left - fr.left) * r, y0 = (hr.top - fr.top) * r; boxes.set(c.key, { x0, y0, s });
            if (quake > .01) { ox.save(); ox.translate(quake * (Math.random() - .5) * s * .02, quake * (Math.random() - .5) * s * .02); }
            ox.globalAlpha = alpha;
            if (c.awakenedUntil && t < c.awakenedUntil) drawAwakenedAura(c, t, s, x0, y0);
            if (SPARKS[c.key]) drawSparks(c, t, s, x0, y0);
            if (AURA.has(c.key)) drawSignatureAura(c, t, s, x0, y0);
            ox.globalAlpha = 1;
            if (quake > .01) ox.restore();
        }
        quake *= .86;
        drawDuo(t, boxes);
        drawStoryCutin(t);
    }
    size(); new ResizeObserver(() => size()).observe(frame); requestAnimationFrame(loop);
    return ov;
}
