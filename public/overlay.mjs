// The stage overlay (2026-10-26, upgraded with PixelLab Living World & Emotional Cinema):
// A canvas (#ov) over the actors draws:
//   1. Living Scene-Biome Atmospheres (volumetric window god-rays, tumbling pixel sakura petals, autumn leaves,
//      bioluminescent night fireflies, sunset embers, and indoor prism dust motes that swirl when someone speaks)
//   2. Interactive Dialogue-Deck Weather Physics (rain streaks that splash into pixel water crowns along the top rim
//      of #sub, storm lightning illumination, and drifting pixel snowflakes that settle on #sub)
//   3. Full-Screen Emotional Cinema Modes (romance / doki-doki shoujo frame, flustered steam & anime gloom bars,
//      oppressive dread/grief miasma tendrils, unspoken tension pressure & deck-rim lightning, and epiphany god-rays)
//   4. Signature Character Auras & Overhead Pixel Emote Popups using PixelLab pixel-art sprites
//   5. Remade & Multi-Frame Animated Pixel Portrait Cut-In Cards (.port) with pixel-art emote badges
const now = () => performance.now() / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const SPARKS = { sean: 1, juri: .65 };
const isRed = (c) => c?.key === 'sean' && /sean_(kayama|casual)/.test(c.src || '');   // + the 2026-11-01 casual set   // Sean's redesigned costume: red-orange lightning (2026-11-01)
const AURA = new Set(['mirko', 'momo', 'midnight']);
const LABELS = { sean: 'SEAN // RAIJIN', mirko: 'MIRKO // RUMI USAGIYAMA', momo: 'MOMO YAOYOROZU // CREATI', midnight: 'MIDNIGHT // NEMURI KAYAMA', juri: 'JURI // LITTLE ECHO' };
const SUBS = { romance: '💘 HEARTBEAT CLIMAX // DOKI-DOKI', dualgaze: '⚡ LOCKED GAZE // UNSPOKEN TENSION', awakening: '🔥 PLUS ULTRA // OVERCLOCK AWAKENING', drama: '⚡ DRAMATIC TURNING POINT' };

// Map portrait emotion types to PixelLab pixel-art VFX sprite names (with glyph fallback)
const PORT_VFX_MAP = {
    smug: ['star_glint', 'lunar_crescent'],
    menace: ['miasma_wisp', 'lightning_arc'],
    gloom: ['miasma_wisp', 'tear_mote'],
    fire: ['lightning_arc', 'star_glint'],
    laugh: ['star_glint', 'sakura_petal'],
    love: ['pixel_heart', 'sakura_petal', 'star_glint'],
    cryjoy: ['star_glint', 'tear_mote', 'pixel_heart'],
    cry: ['tear_mote', 'tear_mote', 'miasma_wisp'],
    shock: ['lightning_arc', 'sweat_drop'],
    anger: ['anger_vein', 'lightning_arc'],
    blush: ['pixel_heart', 'steam_puff', 'sakura_petal'],
    smile: ['star_glint', 'sakura_petal'],
    happy: ['star_glint', 'sakura_petal'],
    proud: ['star_glint', 'lunar_crescent', 'star_glint'],
    stern: ['anger_vein', 'lightning_arc'],
    worry: ['sweat_drop', 'tear_mote'],
    shy: ['pixel_heart', 'steam_puff'],
};

const IMG = new Map();
function imgOf(url) {
    if (!url) return null;
    if (IMG.has(url)) return IMG.get(url);
    const im = new Image();
    im.decoding = 'async';
    im.onerror = () => { im._failed = true; };
    im.src = url;
    IMG.set(url, im);
    return im;
}
const okImg = (im) => im && im.complete && !im._failed && im.naturalWidth > 0;
const vfxImg = (name) => imgOf(`/pixel/vfx/${name}.png`);

// WebGL shader for pixel portrait cut-in cards (.port-gl): renders live Raijin golden eye bloom, iris core flare,
// specular catchlights, blinking, and rim light directly on the 176×176 / 4-frame strip pixel portrait sprites.
const PORT_VS = `attribute vec2 a; varying vec2 v; void main(){ v=vec2(a.x, 1.-a.y); gl_Position=vec4(a*2.-1., 0., 1.); }`;
const PORT_FS = `precision mediump float;
varying vec2 v; uniform sampler2D tx; uniform float t, frames, blink, glow; uniform vec4 e0, e1; uniform vec3 glowC;
float eyeG(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*.7, e.w*.85); return exp(-dot(d,d)*2.2); }
float eyeVeil(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*1.2, e.w*1.4); return exp(-dot(d,d)*2.); }
float eyeSpec(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 c=e.xy+vec2(-e.z*.22, -e.w*.28); vec2 d=(p-c)/vec2(max(.003, e.z*.28), max(.003, e.w*.38)); return exp(-dot(d,d)*3.2); }
void main(){
  float fIdx = floor(mod(t * 5.2, frames));
  vec2 p = v;
  p.y += sin(t * 2.6) * .006;
  vec2 uv = vec2((p.x + fIdx) / frames, clamp(p.y, 0., 1.));
  vec4 c = texture2D(tx, uv);
  if(glow > 0.){
    float g = (eyeG(e0, p) + eyeG(e1, p)) * (1. - blink * .85);
    float sp = (eyeSpec(e0, p) + eyeSpec(e1, p)) * (1. - blink * .92);
    float vl = (eyeVeil(e0, p) + eyeVeil(e1, p)) * (1. - blink * .8);
    float pulse = .92 + .08 * sin(t * 2.6);
    float k = glow * pulse;
    float ic = clamp(g, 0., 1.);
    c.rgb = mix(c.rgb, glowC, clamp(vl, 0., 1.) * min(1., k) * .4 * c.a);   // the veil: a translucent tint over the eye
    c.rgb += (glowC * ic * .6 + vec3(1., .96, .8) * ic * ic * .28) * k * c.a + mix(vec3(1.), glowC, .3) * sp * (.3 + glow * .45) * c.a;
  }
  gl_FragColor = c;
}`;

function attachPortraitWebGL(wrap, o) {
    const glCv = wrap.querySelector('.port-gl');
    if (!glCv) return;
    const gl = glCv.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false });
    if (!gl) return;
    const compile = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, PORT_VS), fs = compile(gl.FRAGMENT_SHADER, PORT_FS);
    if (!vs || !fs) return;
    const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.bindAttribLocation(prog, 0, 'a'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    let numFrames = 1, ready = false;
    const uploadImg = (im, frames) => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        numFrames = frames;
        ready = true;
        wrap.classList.add('has-gl');
    };

    const baseIm = new Image(); baseIm.crossOrigin = 'anonymous';
    baseIm.onload = () => { if (!ready) uploadImg(baseIm, 1); };
    baseIm.src = o.src;

    if (o.stripSrc) {
        const stripIm = new Image(); stripIm.crossOrigin = 'anonymous';
        stripIm.onload = () => {
            if (stripIm.naturalWidth >= stripIm.naturalHeight * 2) {
                uploadImg(stripIm, Math.round(stripIm.naturalWidth / stripIm.naturalHeight));
            }
        };
        stripIm.src = o.stripSrc;
    }

    const uT = gl.getUniformLocation(prog, 't');
    const uFrames = gl.getUniformLocation(prog, 'frames');
    const uBlink = gl.getUniformLocation(prog, 'blink');
    const uGlow = gl.getUniformLocation(prog, 'glow');
    const uE0 = gl.getUniformLocation(prog, 'e0');
    const uE1 = gl.getUniformLocation(prog, 'e1');
    const uGlowC = gl.getUniformLocation(prog, 'glowC');

    const rgbParts = String(o.glow || '255,188,40').split(',').map((n) => (parseFloat(n) || 0) / 255);
    const glowStrength = (o.key === 'sean' || o.key === 'juri') ? (o.lvl >= 3 ? 0.48 : 0.36) : (o.glow ? 0.08 : 0.0);
    const e4 = (idx) => {
        const e = o.eyes?.[idx];
        if (!e || e.length < 2) return [0, 0, 0, 0];
        const w = e[2] || 0.065;
        return [e[0], e[1], w, e[3] || w * 0.65];
    };

    const tStart = now();
    const tick = () => {
        if (!wrap.isConnected) return;
        requestAnimationFrame(tick);
        if (!ready) return;
        const t = now() - tStart;
        const blinkCycle = t % 3.2;
        const blink = blinkCycle > 3.04 ? Math.sin(((blinkCycle - 3.04) / 0.16) * Math.PI) : 0;
        gl.viewport(0, 0, glCv.width, glCv.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(prog);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1f(uT, t);
        gl.uniform1f(uFrames, numFrames);
        gl.uniform1f(uBlink, blink);
        gl.uniform1f(uGlow, glowStrength);
        gl.uniform4fv(uE0, e4(0));
        gl.uniform4fv(uE1, e4(1));
        gl.uniform3f(uGlowC, rgbParts[0] ?? 1, rgbParts[1] ?? 0.78, rgbParts[2] ?? 0.18);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    requestAnimationFrame(tick);
}

export function createOverlay(frame, castEl, { colorOf, labelOf }) {
    const cv = document.createElement('canvas'); cv.id = 'ov'; cv.setAttribute('aria-hidden', 'true');
    castEl.insertAdjacentElement('afterend', cv);
    const ox = cv.getContext('2d');
    const CH = new Map();
    const charFor = (k) => {
        if (!CH.has(k)) CH.set(k, { key: k, glowK: 0, lit: .9, hop: 0, expr: 'neutral', sparks: [], auraP: [], emote: null, ph: Math.random() * 6 });
        return CH.get(k);
    };

    let cutin = null, duo = null, quake = 0, cast = [];
    let moodfx = null; // { mode: 'romance'|'fluster'|'dread'|'tension'|'epiphany', who, t0, until, level, particles: [], subType }
    const envState = { where: '', time: 'day', weather: null, biome: 'indoor_sun', motes: [], splashes: [], stormNext: 0, stormFlash: 0 };

    // Preload core PixelLab VFX sprites
    ['sakura_petal', 'pixel_heart', 'star_glint', 'lightning_arc', 'steam_puff', 'sweat_drop', 'anger_vein', 'miasma_wisp', 'firefly_orb', 'snowflake', 'rain_splash', 'creation_crystal', 'lunar_crescent', 'aroma_petal', 'maple_leaf', 'tear_mote'].forEach(vfxImg);

    function detectBiome(where, time, weather) {
        const w = String(where || '').toLowerCase();
        if (weather === 'rain' || weather === 'storm') return 'stormy';
        if (weather === 'snow') return 'snowy';
        if (/tartarus|cell|ward|prison|interrogat|underground|bunker|sewer|morgue/.test(w)) return 'cell_cold';
        if (time === 'night' || /night|rooftop|roof|midnight|alley|balcony/.test(w)) return 'night_fireflies';
        if (time === 'dusk' || /dusk|sunset|evening|twilight/.test(w)) return 'dusk_embers';
        if (/courtyard|campus|park|garden|gate|shrine|street|outside|yard|woods|forest|plaza/.test(w)) return 'outdoor_sakura';
        return 'indoor_sun';
    }

    const ov = {
        canvas: cv, on: true,
        update(list) {   // [{ key, speaking, react, expr, src, face: { x, y, fd } }]
            cast = list;
            for (const w of list) {
                const c = charFor(w.key);
                if (c.expr !== w.expr) { c.expr = w.expr; c.hop = 1; }
                c.src = w.src; c.face = w.face; c.speaking = w.speaking;
                if (w.react === 'fire' || w.react === 'shout') c.glowK = Math.max(c.glowK, 1.4);
            }
        },
        setScene({ where = '', time = 'day', weather = null } = {}) {
            const nextBiome = detectBiome(where, time, weather);
            if (nextBiome !== envState.biome) envState.motes.length = 0;
            envState.where = where;
            envState.time = time || 'day';
            envState.weather = weather || null;
            envState.biome = nextBiome;
        },
        surge(key, k = 1.5) { charFor(key).glowK = Math.max(charFor(key).glowK, k); },
        awaken(key, sec = 6) { const c = charFor(key); c.awakenedUntil = now() + sec; c.glowK = Math.max(c.glowK, 1.5); quake = Math.max(quake, .7); },
        duo(keys, sec = 3.6) {
            duo = { keys, t0: now(), until: now() + sec };
            ov.moodScene('romance', { who: keys[0], sec, level: 2 });
        },
        emote(key, kind, sec = 2.4) {
            if (!key) return;
            const c = charFor(key);
            c.emote = { kind, t0: now(), until: now() + sec };
        },
        moodScene(mode, opts = {}) {
            const t = now();
            const dur = (opts.sec || (mode === 'romance' || mode === 'dread' ? 4.4 : 3.6));
            moodfx = {
                mode,
                who: opts.who || null,
                subType: opts.subType || mode,
                level: opts.level || 2,
                t0: t,
                until: t + dur,
                particles: [],
            };
            frame.dataset.moodScene = mode;
            if (opts.who) ov.emote(opts.who, opts.emote || mode, Math.min(2.8, dur));
        },
        // the eye-stripe story cut-in: { mode: romance|dualgaze|awakening|drama, who, partner, quote, ms }
        cutin(o) {
            const who = o.who; if (!CH.has(who) && !cast.some((w) => w.key === who)) return false;
            const c = charFor(who); const p = o.partner && (CH.has(o.partner) || cast.some((w) => w.key === o.partner)) ? charFor(o.partner) : null;
            if (c.src) imgOf(c.src); if (p?.src) imgOf(p.src);
            cutin = { mode: o.mode || 'romance', who, partner: p ? o.partner : null, quote: o.quote || '', sub: o.sub || SUBS[o.mode] || SUBS.drama, t0: now(), d: (o.ms || 2900) / 1000 };
            c.glowK = Math.max(c.glowK, .95); if (p) p.glowK = Math.max(p.glowK, .8);
            if (o.mode === 'drama' || o.mode === 'awakening') quake = Math.max(quake, .7);
            if (o.mode === 'romance') ov.moodScene('romance', { who, sec: 4.5, level: 3 });
            else if (o.mode === 'dualgaze') ov.moodScene('tension', { who, sec: 4.0, level: 3 });
            else if (o.mode === 'awakening') ov.moodScene('epiphany', { who, sec: 4.5, level: 3 });
            return true;
        },
        // the portrait cut-in card: { key, type, src, stripSrc, side: -1|1, lvl, ms, color, name }
        portrait(o) {
            frame.querySelectorAll('.port').forEach((e) => e.remove());
            const wrap = document.createElement('div');
            wrap.className = `port lvl${o.lvl || 2} ${o.side < 0 ? 'left' : 'right'}`;
            wrap.dataset.emo = o.type || 'smile';
            const rgb = /^#([0-9a-f]{6})$/i.exec(o.color || '');
            const lum = rgb ? [0, 2, 4].reduce((s, i, j) => s + parseInt(rgb[1].slice(i, i + 2), 16) * [.3, .59, .11][j], 0) : 0;
            wrap.style.setProperty('--c', lum > 215 ? '#a9bdd6' : (o.color || '#fff'));
            wrap.style.setProperty('--plate', o.color || '#fff');
            const eyes = o.glow && Array.isArray(o.eyes) ? o.eyes.map(([x, y, w]) => `<i class="port-eye" style="left:${(x * 100).toFixed(1)}%;top:${(y * 100).toFixed(1)}%;--w:${((w || .07) * 230).toFixed(0)}%;--g:${o.glow}"></i>`).join('') : '';
            const vfxList = PORT_VFX_MAP[o.type] || ['star_glint', 'sakura_petal'];
            const sparksHtml = vfxList.map((vName, i) => `<i class="port-spark" style="--i:${i}"><img src="/pixel/vfx/${vName}.png" alt="" onerror="this.parentElement.textContent='✦'"></i>`).join('');
            const stripAttr = o.stripSrc ? ` data-strip="${o.stripSrc}"` : '';
            wrap.innerHTML = `
              <div class="port-frame"${stripAttr}>
                <div class="port-rays"></div>
                <div class="port-scanline"></div>
                <img class="port-img" alt="" draggable="false" src="${o.src}">
                ${o.stripSrc ? `<div class="port-strip" style="background-image:url('${o.stripSrc}')"></div>` : ''}
                <canvas class="port-gl" width="176" height="176"></canvas>
                ${eyes}
                ${sparksHtml}
              </div>
              <b class="port-name"><span>${o.name || o.key}</span><i>${(o.type || '').toUpperCase()}</i></b>`;
            frame.appendChild(wrap);
            attachPortraitWebGL(wrap, o);
            // If strip image exists and loads, activate multi-frame pixel animation class
            if (o.stripSrc) {
                const probe = new Image();
                probe.onload = () => { if (probe.naturalWidth >= probe.naturalHeight * 2) wrap.classList.add('has-strip'); };
                probe.src = o.stripSrc;
            }
            requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('in')));
            if (o.lvl >= 3) quake = Math.max(quake, .45);
            setTimeout(() => { wrap.classList.remove('in'); wrap.classList.add('out'); setTimeout(() => wrap.remove(), 380); }, o.ms || 2400);
        },
    };

    function size() {
        const dpr = Math.min(2, devicePixelRatio || 1), w = frame.clientWidth, h = frame.clientHeight;
        const r = Math.min(dpr, Math.sqrt(2.1e6 / Math.max(1, w * h)));
        const W = Math.round(w * r), H = Math.round(h * r);
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        return r;
    }

    function star(x, y, r, rot) {
        ox.beginPath();
        for (let i = 0; i < 8; i++) {
            const a = rot + i * Math.PI / 4, rr = i % 2 ? r * .28 : r;
            ox.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ox.closePath();
        ox.fill();
    }

    function drawPixelSprite(name, x, y, sz, rot = 0, alpha = 1) {
        const im = vfxImg(name);
        if (!okImg(im)) return false;
        ox.save();
        ox.globalAlpha *= alpha;
        ox.translate(x, y);
        if (rot) ox.rotate(rot);
        ox.imageSmoothingEnabled = false;
        ox.drawImage(im, -sz * 0.5, -sz * 0.5, sz, sz);
        ox.restore();
        return true;
    }

    // ---- 1. LIVING SCENE-BIOME ATMOSPHERE (Behind & Around Cast) ----
    function drawSceneBiome(t, dt, W, H, boxes) {
        const biome = envState.biome;
        const anySpeaking = cast.some((c) => c.speaking);

        // A. Volumetric Window Light-Shafts (God-Rays) for sunlit indoor, outdoor sakura, or dusk
        if (biome === 'indoor_sun' || biome === 'outdoor_sakura' || biome === 'dusk_embers') {
            ox.save();
            ox.globalCompositeOperation = 'lighter';
            const isDusk = biome === 'dusk_embers';
            const col = isDusk ? '255, 160, 85' : (envState.time === 'morning' ? '195, 228, 255' : '255, 238, 190');
            for (let i = 0; i < 3; i++) {
                const sway = Math.sin(t * 0.35 + i * 1.4) * W * 0.03;
                const xTop = W * (0.14 + i * 0.28) + sway;
                const xBot = xTop + W * 0.26;
                const bw = W * (0.11 + (i % 2) * 0.04);
                const pulse = 0.75 + 0.25 * Math.sin(t * 0.7 + i * 2.1);
                const g = ox.createLinearGradient(xTop, 0, xBot, H * 0.72);
                g.addColorStop(0, `rgba(${col}, ${(0.075 * pulse).toFixed(3)})`);
                g.addColorStop(0.55, `rgba(${col}, ${(0.032 * pulse).toFixed(3)})`);
                g.addColorStop(1, `rgba(${col}, 0)`);
                ox.fillStyle = g;
                ox.beginPath();
                ox.moveTo(xTop - bw * 0.5, 0);
                ox.lineTo(xTop + bw * 0.5, 0);
                ox.lineTo(xBot + bw * 1.15, H * 0.75);
                ox.lineTo(xBot - bw * 0.85, H * 0.75);
                ox.closePath();
                ox.fill();
            }
            ox.restore();
        } else if (biome === 'cell_cold') {
            // Subtle cold institutional overhead light cone
            ox.save();
            ox.globalCompositeOperation = 'lighter';
            const flick = Math.sin(t * 19) > 0.92 ? 0.35 : 1.0;
            const g = ox.createRadialGradient(W * 0.5, H * 0.06, 4, W * 0.5, H * 0.35, W * 0.65);
            g.addColorStop(0, `rgba(120, 210, 255, ${(0.065 * flick).toFixed(3)})`);
            g.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ox.fillStyle = g;
            ox.fillRect(0, 0, W, H * 0.75);
            ox.restore();
        }

        // B. Spawn & step biome ambient particles
        const maxMotes = biome === 'outdoor_sakura' ? 16 : biome === 'night_fireflies' ? 14 : 12;
        if (envState.motes.length < maxMotes && Math.random() < dt * 8) {
            const fg = Math.random() < 0.24; // 24% in foreground layer with larger scale
            envState.motes.push({
                x: Math.random(),
                y: biome === 'night_fireflies' || biome === 'dusk_embers' ? (0.35 + Math.random() * 0.55) : (-0.04 + Math.random() * 0.65),
                vx: biome === 'outdoor_sakura' ? (0.025 + Math.random() * 0.035) : ((Math.random() - 0.5) * 0.015),
                vy: biome === 'outdoor_sakura' ? (0.045 + Math.random() * 0.04) : (biome === 'night_fireflies' || biome === 'dusk_embers' ? -(0.018 + Math.random() * 0.025) : (0.008 + Math.random() * 0.014)),
                sz: (fg ? 22 : 13) * (0.75 + Math.random() * 0.5),
                rot: Math.random() * 6.28,
                vrot: (Math.random() - 0.5) * 1.8,
                t0: t,
                life: 5.5 + Math.random() * 4.5,
                fg,
                seed: Math.random() * 10,
            });
        }

        ox.save();
        for (let i = envState.motes.length - 1; i >= 0; i--) {
            const m = envState.motes[i];
            const age = t - m.t0;
            if (age > m.life) { envState.motes.splice(i, 1); continue; }
            const u = age / m.life;
            const alpha = Math.sin(u * Math.PI) * (m.fg ? 0.85 : 0.62);
            const boost = anySpeaking ? 1.25 : 1.0;
            const px = ((m.x + m.vx * age * boost + Math.sin(age * 1.6 + m.seed) * 0.025) % 1.08) * W;
            const py = ((m.y + m.vy * age * boost + Math.cos(age * 1.2 + m.seed) * 0.012 + 1.1) % 1.1) * H;
            const sz = m.sz * (W / 412);
            const rot = m.rot + age * m.vrot;

            if (biome === 'outdoor_sakura') {
                if (!drawPixelSprite('sakura_petal', px, py, sz, rot, alpha)) {
                    ox.fillStyle = `rgba(255, 182, 215, ${alpha.toFixed(3)})`;
                    ox.beginPath(); ox.ellipse(px, py, sz * 0.35, sz * 0.2, rot, 0, 6.28); ox.fill();
                }
            } else if (biome === 'dusk_embers') {
                const sp = i % 3 === 0 ? 'maple_leaf' : 'firefly_orb';
                if (!drawPixelSprite(sp, px, py, sz, rot, alpha)) {
                    ox.fillStyle = `rgba(251, 146, 60, ${alpha.toFixed(3)})`;
                    ox.beginPath(); ox.arc(px, py, sz * 0.22, 0, 6.28); ox.fill();
                }
            } else if (biome === 'night_fireflies') {
                const blink = 0.45 + 0.55 * Math.sin(t * 3.4 + m.seed * 3);
                if (!drawPixelSprite('firefly_orb', px, py, sz * 1.1, 0, alpha * blink)) {
                    ox.fillStyle = `rgba(250, 240, 138, ${(alpha * blink).toFixed(3)})`;
                    ox.beginPath(); ox.arc(px, py, sz * 0.25, 0, 6.28); ox.fill();
                }
            } else {
                // Sunlit or institutional dust motes
                const twinkle = 0.5 + 0.5 * Math.sin(t * 2.8 + m.seed * 4);
                if (i % 4 === 0 && okImg(vfxImg('star_glint'))) {
                    drawPixelSprite('star_glint', px, py, sz * 0.85, rot * 0.3, alpha * twinkle * 0.75);
                } else {
                    ox.fillStyle = biome === 'cell_cold' ? `rgba(148, 215, 255, ${(alpha * 0.55).toFixed(3)})` : `rgba(255, 244, 210, ${(alpha * twinkle * 0.65).toFixed(3)})`;
                    ox.beginPath(); ox.arc(px, py, Math.max(1.5, sz * 0.14), 0, 6.28); ox.fill();
                }
            }
        }
        ox.restore();
    }

    // ---- 2. INTERACTIVE DIALOGUE-DECK WEATHER PHYSICS (Rain Splashes on #sub & Snow) ----
    function drawWeatherOnStage(t, dt, W, H, r) {
        const wType = envState.weather || frame.querySelector('#fx .weather')?.dataset?.type || null;
        if (!wType) return;
        const subEl = frame.querySelector('#sub');
        const fr = frame.getBoundingClientRect();
        const sr = subEl ? subEl.getBoundingClientRect() : null;
        const deckY = sr && sr.height > 20 ? (sr.top - fr.top) * r : H * 0.72;
        const deckL = sr ? (sr.left - fr.left) * r + 14 * r : W * 0.05;
        const deckR = sr ? (sr.right - fr.left) * r - 14 * r : W * 0.95;

        if (wType === 'rain' || wType === 'storm') {
            // Spawn rain splashes right along the top glass border of #sub!
            const rate = wType === 'storm' ? 28 : 16;
            if (envState.splashes.length < 22 && Math.random() < dt * rate) {
                envState.splashes.push({
                    x: deckL + Math.random() * Math.max(40, deckR - deckL),
                    y: deckY,
                    t0: t,
                    life: 0.24 + Math.random() * 0.14,
                    sz: (14 + Math.random() * 10) * (W / 412),
                });
            }
            ox.save();
            ox.globalCompositeOperation = 'lighter';
            for (let i = envState.splashes.length - 1; i >= 0; i--) {
                const sp = envState.splashes[i];
                const age = t - sp.t0;
                if (age > sp.life) { envState.splashes.splice(i, 1); continue; }
                const u = age / sp.life;
                const alpha = (1 - u) * 0.85;
                if (!drawPixelSprite('rain_splash', sp.x, sp.y - sp.sz * 0.28, sp.sz * (0.7 + u * 0.5), 0, alpha)) {
                    ox.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
                    ox.lineWidth = 1.5;
                    ox.beginPath();
                    ox.arc(sp.x, sp.y, sp.sz * 0.35 * u, Math.PI, 0);
                    ox.stroke();
                }
                drawPixelSprite('rain_ripple', sp.x, sp.y + 2 * r, sp.sz * (0.9 + u * 0.65), 0, alpha * 0.72);
            }
            // Storm lightning illumination
            if (wType === 'storm') {
                if (t > envState.stormNext) {
                    envState.stormFlash = 0.85;
                    envState.stormNext = t + 4.5 + Math.random() * 6.5;
                }
                if (envState.stormFlash > 0.01) {
                    ox.fillStyle = `rgba(215, 240, 255, ${(envState.stormFlash * 0.28).toFixed(3)})`;
                    ox.fillRect(0, 0, W, H);
                    drawPixelSprite('lightning_arc', W * 0.72, H * 0.18, W * 0.28, 0.2, envState.stormFlash);
                    envState.stormFlash *= 0.86;
                }
            }
            ox.restore();
        } else if (wType === 'snow') {
            if (envState.splashes.length < 18 && Math.random() < dt * 6) {
                envState.splashes.push({
                    x: Math.random() * W,
                    y: -10,
                    vx: (Math.random() - 0.5) * 18,
                    vy: 28 + Math.random() * 24,
                    t0: t,
                    life: 6.5,
                    sz: (13 + Math.random() * 9) * (W / 412),
                    rot: Math.random() * 6.28,
                });
            }
            ox.save();
            for (let i = envState.splashes.length - 1; i >= 0; i--) {
                const sf = envState.splashes[i];
                const age = t - sf.t0;
                const py = Math.min(deckY - 2, sf.y + sf.vy * age * (H / 500));
                const px = sf.x + Math.sin(age * 1.8 + sf.rot) * 18 + sf.vx * age;
                if (age > sf.life) { envState.splashes.splice(i, 1); continue; }
                const alpha = age > sf.life - 1 ? (sf.life - age) : Math.min(1, age * 2);
                drawPixelSprite('snowflake', px, py, sf.sz, sf.rot + age * 0.6, alpha * 0.88);
            }
            ox.restore();
        }
    }

    // ---- 3. FULL-SCREEN EMOTIONAL CINEMA ENGINE (Romance, Fluster, Dread, Tension, Epiphany) ----
    function drawMoodCinema(t, dt, W, H, boxes, r) {
        if (!moodfx) return;
        if (t >= moodfx.until) {
            moodfx = null;
            delete frame.dataset.moodScene;
            return;
        }
        const age = t - moodfx.t0, rem = moodfx.until - t;
        const fade = clamp(age / 0.35, 0, 1) * clamp(rem / 0.55, 0, 1);
        const mode = moodfx.mode;
        const subEl = frame.querySelector('#sub');
        const fr = frame.getBoundingClientRect();
        const sr = subEl ? subEl.getBoundingClientRect() : null;
        const deckY = sr && sr.height > 20 ? (sr.top - fr.top) * r : H * 0.72;
        const deckL = sr ? (sr.left - fr.left) * r : W * 0.04;
        const deckW = sr ? sr.width * r : W * 0.92;

        ox.save();
        if (mode === 'romance') {
            // 💘 Doki-Doki Shoujo Frame: rhythmic heartbeat rose-gold vignette + floating PixelLab hearts & sakura petals
            const beat = Math.pow(Math.max(0, Math.sin(t * 4.2)), 4) * 0.35 + 0.65;
            const g = ox.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.26, W * 0.5, H * 0.45, Math.max(W, H) * 0.68);
            g.addColorStop(0, 'rgba(255, 120, 180, 0)');
            g.addColorStop(0.7, `rgba(244, 114, 182, ${(0.11 * fade * beat).toFixed(3)})`);
            g.addColorStop(1, `rgba(251, 113, 133, ${(0.28 * fade * beat).toFixed(3)})`);
            ox.fillStyle = g;
            ox.fillRect(0, 0, W, H);

            // Blooming PixelLab cherry blossom branches framing the top corners
            const brSz = 78 * (W / 412);
            drawPixelSprite('cherry_branch_corner', brSz * 0.48, brSz * 0.45 + Math.sin(t * 1.6) * 3, brSz, 0, fade * 0.88);
            drawPixelSprite('cherry_branch_corner', W - brSz * 0.48, brSz * 0.45 + Math.cos(t * 1.6) * 3, brSz, 1.57, fade * 0.88);

            if (moodfx.particles.length < 18 && Math.random() < dt * 14) {
                const side = Math.random() < 0.5 ? (0.04 + Math.random() * 0.24) : (0.72 + Math.random() * 0.24);
                const rPick = Math.random();
                const sprite = rPick < 0.32 ? 'pixel_heart' : rPick < 0.58 ? 'sakura_petal' : rPick < 0.78 ? 'prism_butterfly' : rPick < 0.9 ? 'heart_spark_ring' : 'star_glint';
                moodfx.particles.push({
                    x: side * W,
                    y: H * (0.25 + Math.random() * 0.55),
                    vx: (Math.random() - 0.5) * 22,
                    vy: -(28 + Math.random() * 34),
                    sz: (16 + Math.random() * 14) * (W / 412),
                    rot: (Math.random() - 0.5) * 0.5,
                    vrot: (Math.random() - 0.5) * 1.2,
                    sprite,
                    t0: t,
                    life: 1.4 + Math.random() * 1.1,
                });
            }
            // Shimmering rose-gold sparkles along the top border of #sub
            for (let i = 0; i < 5; i++) {
                const sx = deckL + ((i + 0.5) / 5) * deckW + Math.sin(t * 2 + i) * 18;
                const spPulse = (0.5 + 0.5 * Math.sin(t * 5 + i * 1.7)) * fade;
                drawPixelSprite(i % 2 === 0 ? 'pixel_heart' : 'heart_spark_ring', sx, deckY, 16 * (W / 412), 0, spPulse * 0.88);
            }
        } else if (mode === 'fluster') {
            // 😳 Anime Panic / Embarrassed Steam Puffs & Vertical Blue Gloom Bars
            const targetBox = (moodfx.who && boxes.get(moodfx.who)) || [...boxes.values()][0];
            if (moodfx.subType === 'deadpan' || moodfx.subType === 'gloom' || moodfx.subType === 'sweat') {
                // Classic anime vertical blue deadpan/sweat lines descending at top of frame
                const dropH = H * 0.18 * fade;
                ox.save();
                for (let i = 0; i < 16; i++) {
                    const lx = W * (0.06 + (i / 15) * 0.88);
                    const lh = dropH * (0.55 + 0.45 * Math.sin(i * 1.9 + t * 3));
                    const lg = ox.createLinearGradient(lx, 0, lx, lh);
                    lg.addColorStop(0, `rgba(56, 189, 248, ${(0.55 * fade).toFixed(3)})`);
                    lg.addColorStop(1, 'rgba(56, 189, 248, 0)');
                    ox.strokeStyle = lg;
                    ox.lineWidth = Math.max(2.5, W * 0.007);
                    ox.beginPath(); ox.moveTo(lx, 0); ox.lineTo(lx, lh); ox.stroke();
                }
                ox.restore();
                if (targetBox) {
                    drawPixelSprite('gloom_cloud', targetBox.x0 + targetBox.s * 0.5 + Math.sin(t * 2.5) * 6, Math.max(36 * r, targetBox.y0 + targetBox.s * 0.06), 54 * (W / 412), 0, fade * 0.9);
                }
            }
            if (moodfx.particles.length < 14 && Math.random() < dt * 12) {
                const cx = targetBox ? (targetBox.x0 + targetBox.s * (0.3 + Math.random() * 0.4)) : (W * (0.2 + Math.random() * 0.6));
                const cy = targetBox ? (targetBox.y0 + targetBox.s * (0.18 + Math.random() * 0.25)) : (H * 0.35);
                const isSweat = moodfx.subType === 'sweat' || moodfx.subType === 'deadpan';
                moodfx.particles.push({
                    x: cx,
                    y: cy,
                    vx: (Math.random() - 0.5) * 26,
                    vy: isSweat ? (24 + Math.random() * 20) : -(32 + Math.random() * 28),
                    sz: (20 + Math.random() * 12) * (W / 412),
                    rot: (Math.random() - 0.5) * 0.4,
                    vrot: isSweat ? 0 : (Math.random() - 0.5) * 1.4,
                    sprite: isSweat ? 'sweat_drop' : 'steam_puff',
                    t0: t,
                    life: 1.0 + Math.random() * 0.6,
                });
            }
        } else if (mode === 'dread') {
            // 🌑 Oppressive Miasma & Grief Frame: dark ink tendrils at corners + falling pixel tear/ash motes
            const g = ox.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.22, W * 0.5, H * 0.46, Math.max(W, H) * 0.66);
            g.addColorStop(0, 'rgba(8, 6, 20, 0)');
            g.addColorStop(0.68, `rgba(18, 12, 38, ${(0.28 * fade).toFixed(3)})`);
            g.addColorStop(1, `rgba(6, 4, 16, ${(0.62 * fade).toFixed(3)})`);
            ox.fillStyle = g;
            ox.fillRect(0, 0, W, H);

            // Corner miasma wisps
            const mSz = 64 * (W / 412);
            for (const [cx, cy, ang] of [[mSz * 0.45, mSz * 0.45, 0], [W - mSz * 0.45, mSz * 0.45, 1.57], [mSz * 0.45, deckY - mSz * 0.3, -1.57], [W - mSz * 0.45, deckY - mSz * 0.3, 3.14]]) {
                drawPixelSprite('miasma_wisp', cx + Math.sin(t * 2 + ang) * 5, cy + Math.cos(t * 2.3 + ang) * 5, mSz, ang + Math.sin(t * 1.4) * 0.18, fade * 0.78);
            }
            if (moodfx.particles.length < 15 && Math.random() < dt * 11) {
                moodfx.particles.push({
                    x: Math.random() * W,
                    y: Math.random() * H * 0.55,
                    vx: (Math.random() - 0.5) * 10,
                    vy: moodfx.subType === 'tear' ? (34 + Math.random() * 24) : -(16 + Math.random() * 18),
                    sz: (16 + Math.random() * 12) * (W / 412),
                    rot: 0,
                    vrot: (Math.random() - 0.5) * 0.5,
                    sprite: moodfx.subType === 'tear' ? 'tear_mote' : 'miasma_wisp',
                    t0: t,
                    life: 1.5 + Math.random() * 0.9,
                });
            }
        } else if (mode === 'tension') {
            // ⚡ Unspoken Rivalry & Menace Pressure: crimson/gold embers + electric arcs snapping on #sub border
            const pulse = 0.65 + 0.35 * Math.sin(t * 9);
            const g = ox.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.28, W * 0.5, H * 0.45, Math.max(W, H) * 0.68);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(0.74, `rgba(239, 68, 68, ${(0.12 * fade * pulse).toFixed(3)})`);
            g.addColorStop(1, `rgba(245, 158, 11, ${(0.28 * fade * pulse).toFixed(3)})`);
            ox.fillStyle = g;
            ox.fillRect(0, 0, W, H);

            // Crackling PixelLab lightning arcs snapping along the top rim of #sub
            for (let i = 0; i < 4; i++) {
                const lx = deckL + ((i + 0.5) / 4) * deckW + Math.sin(t * 14 + i * 2.3) * 24;
                const flash = Math.sin(t * 18 + i * 4.1) > 0.15 ? 0.92 : 0.35;
                drawPixelSprite(i % 2 === 0 ? 'lightning_arc' : 'electric_halo', lx, deckY - 4 * r, 34 * (W / 412), (i - 1) * 0.35, fade * flash);
            }
            if (moodfx.particles.length < 16 && Math.random() < dt * 14) {
                const rPick = Math.random();
                moodfx.particles.push({
                    x: Math.random() * W,
                    y: deckY - Math.random() * H * 0.35,
                    vx: (Math.random() - 0.5) * 28,
                    vy: -(45 + Math.random() * 45),
                    sz: (18 + Math.random() * 14) * (W / 412),
                    rot: Math.random() * 6.28,
                    vrot: (Math.random() - 0.5) * 3,
                    sprite: rPick < 0.45 ? 'lightning_arc' : rPick < 0.75 ? 'electric_halo' : 'comic_shock_burst',
                    t0: t,
                    life: 0.75 + Math.random() * 0.55,
                });
            }
        } else if (mode === 'epiphany') {
            // 🌟 Epiphany / Plus Ultra / Pride / Milestone: golden-cyan god rays + blooming PixelLab star glints & golden feathers
            ox.save();
            ox.globalCompositeOperation = 'lighter';
            const g = ox.createRadialGradient(W * 0.5, H * 0.18, 10, W * 0.5, H * 0.38, Math.max(W, H) * 0.65);
            g.addColorStop(0, `rgba(250, 204, 21, ${(0.22 * fade).toFixed(3)})`);
            g.addColorStop(0.5, `rgba(56, 189, 248, ${(0.11 * fade).toFixed(3)})`);
            g.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ox.fillStyle = g;
            ox.fillRect(0, 0, W, H);
            ox.restore();

            if (moodfx.particles.length < 18 && Math.random() < dt * 15) {
                const rPick = Math.random();
                moodfx.particles.push({
                    x: W * (0.08 + Math.random() * 0.84),
                    y: H * (0.12 + Math.random() * 0.62),
                    vx: (Math.random() - 0.5) * 16,
                    vy: -(20 + Math.random() * 26),
                    sz: (18 + Math.random() * 16) * (W / 412),
                    rot: 0,
                    vrot: 1.2,
                    sprite: rPick < 0.35 ? 'star_glint' : rPick < 0.65 ? 'golden_feather' : rPick < 0.85 ? 'creation_crystal' : 'prism_butterfly',
                    t0: t,
                    life: 1.1 + Math.random() * 0.8,
                });
            }
        }

        // Render active emotional particles
        for (let i = moodfx.particles.length - 1; i >= 0; i--) {
            const p = moodfx.particles[i];
            const pAge = t - p.t0;
            if (pAge > p.life) { moodfx.particles.splice(i, 1); continue; }
            const u = pAge / p.life;
            const pAlpha = Math.sin(u * Math.PI) * fade;
            const px = p.x + p.vx * pAge * r + Math.sin(pAge * 4 + i) * 6 * r;
            const py = p.y + p.vy * pAge * r;
            drawPixelSprite(p.sprite, px, py, p.sz * (0.75 + 0.35 * Math.sin(u * Math.PI)), p.rot + pAge * p.vrot, pAlpha);
        }
        ox.restore();
    }

    // ---- 4. ACTOR OVERHEAD PIXEL EMOTE POPUPS ----
    const EMOTE_SPRITE = {
        anger: 'anger_vein',
        blush: 'pixel_heart',
        love: 'pixel_heart',
        tear: 'tear_mote',
        cryjoy: 'star_glint',
        sweat: 'sweat_drop',
        dread: 'miasma_wisp',
        gloom: 'miasma_wisp',
        shock: 'lightning_arc',
        fire: 'lightning_arc',
        proud: 'star_glint',
        awe: 'star_glint',
        laugh: 'sakura_petal',
        warm: 'pixel_heart',
        fluster: 'steam_puff',
        romance: 'pixel_heart',
        tension: 'anger_vein',
        epiphany: 'star_glint',
    };
    function drawActorEmote(c, t, s, x0, y0) {
        if (!c.emote || t >= c.emote.until) { c.emote = null; return; }
        const age = t - c.emote.t0, rem = c.emote.until - t;
        const pop = age < 0.22 ? (age / 0.22) * 1.18 : (age < 0.34 ? 1.18 - ((age - 0.22) / 0.12) * 0.18 : 1);
        const fade = clamp(rem / 0.35, 0, 1);
        const spName = EMOTE_SPRITE[c.emote.kind] || 'star_glint';
        const ex = x0 + s * 0.66;
        const ey = y0 + s * 0.19 - Math.sin(age * 5) * s * 0.015;
        const sz = Math.max(24, s * 0.115) * pop;
        drawPixelSprite(spName, ex, ey, sz, Math.sin(age * 6) * 0.12, fade);
    }

    // ---- 5. RUN 2 (RAIJIN): ELECTRIC SPARKS + PIXELLAB LIGHTNING ARCS ----
    function drawSparks(c, t, s, x0, y0) {
        const dt = Math.min(.1, t - (c.sparkT ?? t)); c.sparkT = t;
        const rate = SPARKS[c.key] * (1 + c.glowK * 6.5) * (c.lit > .7 ? 1 : .6);
        if (c.sparks.length < 20 && Math.random() < rate * dt) {
            const a = Math.random() * Math.PI * 2;
            c.sparks.push({ x: .5 + Math.cos(a) * (.12 + Math.random() * .2), y: .18 + Math.random() * .74, t0: t, life: .09 + Math.random() * .15, n: 3 + (Math.random() * 4 | 0), seed: Math.random() * 233280 });
        }
        if (!c.sparks.length) return;
        const grief = c.expr === 'sadness' || c.expr === 'fear', rage = c.expr === 'anger' && c.glowK > .4;
        ox.save(); ox.globalCompositeOperation = 'lighter'; ox.lineCap = 'round'; ox.lineJoin = 'round'; const red = isRed(c); ox.shadowColor = grief ? '#ff9b26' : red ? '#ff5a1f' : '#ffd23f';
        for (let i = c.sparks.length - 1; i >= 0; i--) {
            const p = c.sparks[i], age = t - p.t0; if (age > p.life) { c.sparks.splice(i, 1); continue; }
            const k = 1 - age / p.life, u = s * .016 * (1 + c.glowK * .85); let x = x0 + p.x * s, y = y0 + p.y * s, h = p.seed;
            if (i % 3 === 0 && okImg(vfxImg('lightning_arc'))) {
                drawPixelSprite('lightning_arc', x, y, Math.max(18, s * 0.095), (p.seed % 6.28), k * 0.85);
            }
            ox.strokeStyle = grief ? `rgba(255,155,45,${(.58 * k).toFixed(3)})` : rage ? `rgba(${red ? '255,190,145' : '255,235,140'},${(.72 * k).toFixed(3)})` : `rgba(${red ? '255,90,31' : '255,214,70'},${(.55 * k).toFixed(3)})`;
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

    // ---- 6. SIGNATURE AMBIENT & SURGE EFFECTS (Enhanced with PixelLab Sprites) ----
    function drawSignatureAura(c, t, s, x0, y0) {
        const dt = Math.min(.1, t - (c.auraT ?? t)); c.auraT = t;
        const active = (c.speaking ? .6 : 0) + c.glowK * 3.5 + (c.hop > .2 ? 1.2 : 0);
        const rate = (c.key === 'midnight' ? 1.5 : c.key === 'momo' ? 1.3 : 1.0) * (1 + active);
        if (c.auraP.length < 18 && Math.random() < rate * dt) {
            c.auraP.push({
                x: .26 + Math.random() * .48,
                y: c.key === 'midnight' ? (.26 + Math.random() * .38) : c.key === 'momo' ? (.22 + Math.random() * .48) : (.32 + Math.random() * .5),
                vx: (Math.random() - .5) * .06,
                vy: c.key === 'midnight' ? -(.04 + Math.random() * .05) : c.key === 'momo' ? -(.035 + Math.random() * .05) : -(.08 + Math.random() * .1),
                t0: t,
                life: c.key === 'midnight' ? (1.4 + Math.random() * .9) : (.75 + Math.random() * .55),
                sz: .55 + Math.random() * .7,
                rot: Math.random() * 6.28,
            });
        }
        if (!c.auraP.length) return;
        ox.save(); ox.globalCompositeOperation = 'lighter';
        for (let i = c.auraP.length - 1; i >= 0; i--) {
            const p = c.auraP[i], age = t - p.t0; if (age > p.life) { c.auraP.splice(i, 1); continue; }
            const u = age / p.life, k = Math.sin(u * Math.PI), px = x0 + (p.x + p.vx * age + Math.sin(age * 3 + p.rot) * .015) * s, py = y0 + (p.y + p.vy * age) * s;
            if (c.key === 'midnight') {
                const r = s * .042 * p.sz * (.7 + u * .6); const g = ox.createRadialGradient(px, py, 0, px, py, r);
                g.addColorStop(0, `rgba(255,155,220,${(.34 * k).toFixed(3)})`); g.addColorStop(.55, `rgba(215,90,200,${(.16 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(180,50,160,0)');
                ox.fillStyle = g; ox.beginPath(); ox.arc(px, py, r, 0, 6.283); ox.fill();
                if (i % 2 === 0 && !drawPixelSprite('aroma_petal', px, py, s * 0.048 * p.sz, p.rot + age * 1.5, k * 0.85)) {
                    ox.save(); ox.translate(px, py); ox.rotate(p.rot + age * 1.8); ox.fillStyle = `rgba(255,190,232,${(.65 * k).toFixed(3)})`; ox.beginPath(); ox.ellipse(0, 0, s * .009 * p.sz, s * .005 * p.sz, 0, 0, 6.283); ox.fill(); ox.restore();
                }
            } else if (c.key === 'momo') {
                const sp = i % 2 === 0 ? 'creation_crystal' : 'star_glint';
                if (!drawPixelSprite(sp, px, py, s * 0.052 * p.sz, p.rot + age * 1.1, k * 0.9)) {
                    const r = s * .016 * p.sz * (.8 + .3 * Math.sin(age * 10));
                    ox.fillStyle = `rgba(255,140,205,${(.78 * k).toFixed(3)})`; ox.shadowColor = '#ff5a9e'; ox.shadowBlur = r * 1.4; star(px, py, r, p.rot + age * 1.5);
                }
            } else if (c.key === 'mirko') {
                if (!drawPixelSprite('lunar_crescent', px, py, s * 0.056 * p.sz, p.rot + age * 1.8, k * 0.88)) {
                    const r = s * .028 * p.sz;
                    ox.strokeStyle = `rgba(255,232,165,${(.65 * k).toFixed(3)})`; ox.lineWidth = Math.max(1.4, s * .004 * p.sz); ox.shadowColor = '#f0cf76'; ox.shadowBlur = s * .012;
                    ox.beginPath(); ox.arc(px, py, r, p.rot - .7, p.rot + .7); ox.stroke();
                }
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
        const g = ox.createRadialGradient(mx, my, 0, mx, my, R); g.addColorStop(0, `rgba(255,215,235,${(.24 * fade).toFixed(3)})`); g.addColorStop(.55, `rgba(255,190,140,${(.12 * fade).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ox.fillStyle = g; ox.fillRect(mx - R, my - R, R * 2, R * 2);
        for (let i = 0; i < 10; i++) {
            const ph = i * 1.37 + age * .75;
            const bx = mx + Math.sin(ph * 1.3) * R * .48;
            const by = my + Math.cos(ph * .9) * R * .36 - (age * 22 % (R * .42));
            const sp = i % 3 === 0 ? 'pixel_heart' : (i % 3 === 1 ? 'sakura_petal' : 'star_glint');
            if (!drawPixelSprite(sp, bx, by, (14 + (i % 3) * 5) * (a.s / 340), ph * 0.4, fade * 0.85)) {
                const br = (3 + (i % 3) * 2.5) * (a.s / 400);
                ox.fillStyle = i % 2 ? `rgba(255,225,160,${(.38 * fade).toFixed(3)})` : `rgba(255,175,220,${(.38 * fade).toFixed(3)})`;
                ox.beginPath(); ox.arc(bx, by, br, 0, 6.283); ox.fill();
            }
        }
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
        const accA = isRom ? '#ff7eb6' : isAwk ? '#ffe875' : (isRed(c) ? '#ff5a1f' : colorOf(sc.who) || '#ffd23f'); const accB = pChar ? (isRed(pChar) ? '#ff5a1f' : colorOf(sc.partner) || '#ff5268') : accA;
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

    let frameN = 0, lastT = now();
    function loop() {
        requestAnimationFrame(loop);
        if (!ov.on || document.hidden) return;
        const r = (++frameN % 30 === 0 || !cv.width) ? size() : cv.width / Math.max(1, frame.clientWidth);
        const t = now(), dt = Math.min(0.1, Math.max(0.001, t - lastT)); lastT = t;
        const fr = frame.getBoundingClientRect();
        const W = cv.width, H = cv.height;
        ox.clearRect(0, 0, W, H);

        const boxes = new Map();
        for (const a of castEl.querySelectorAll('.actor[data-key]')) {
            const c = CH.get(a.dataset.key); if (!c) continue;
            const holder = a.querySelector('.sprite'); if (!holder) continue;
            const hr = holder.getBoundingClientRect(); const alpha = parseFloat(getComputedStyle(a).opacity) || 0; if (alpha < .2 || hr.width < 4) continue;
            const s = hr.width * r, x0 = (hr.left - fr.left) * r, y0 = (hr.top - fr.top) * r;
            boxes.set(c.key, { x0, y0, s, alpha, a });
        }

        // 1. Living Scene-Biome Atmosphere
        drawSceneBiome(t, dt, W, H, boxes);

        // 2. Per-character auras, sparks & overhead pixel emotes
        for (const [k, box] of boxes) {
            const c = CH.get(k); if (!c) continue;
            c.hop *= .9; c.glowK *= .985; c.lit = lerp(c.lit, box.a.classList.contains('dimmed') ? .66 : 1, .08);
            const { x0, y0, s, alpha } = box;
            if (quake > .01) { ox.save(); ox.translate(quake * (Math.random() - .5) * s * .02, quake * (Math.random() - .5) * s * .02); }
            ox.globalAlpha = alpha;
            if (c.awakenedUntil && t < c.awakenedUntil) drawAwakenedAura(c, t, s, x0, y0);
            if (SPARKS[c.key]) drawSparks(c, t, s, x0, y0);
            if (AURA.has(c.key)) drawSignatureAura(c, t, s, x0, y0);
            drawActorEmote(c, t, s, x0, y0);
            ox.globalAlpha = 1;
            if (quake > .01) ox.restore();
        }
        quake *= .86;

        // 3. Duo Romance & Full-Screen Emotional Cinema
        drawDuo(t, boxes);
        drawMoodCinema(t, dt, W, H, boxes, r);

        // 4. Interactive Dialogue-Deck Weather Physics
        drawWeatherOnStage(t, dt, W, H, r);

        // 5. Eye-stripe story cut-in
        drawStoryCutin(t);
    }
    size(); new ResizeObserver(() => size()).observe(frame); requestAnimationFrame(loop);
    return ov;
}
