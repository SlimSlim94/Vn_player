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
// window.__vnClock (ult.mjs): the stage clock, which stops during a hit-stop; falls back to the wall clock
const now = () => (window.__vnClock ? window.__vnClock() : performance.now() / 1000), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const SPARKS = { sean: 1, juri: .65 };
const isRed = (c) => c?.key === 'sean' && /sean_(kayama|casual|r4)/.test(c.src || '');   // + the 2026-11-01 casual set   // Sean's redesigned costume: red-orange lightning (2026-11-01)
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
const reducedNow = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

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

    const tStart = now(), hold = reducedNow();   // reduced motion: one still frame (eyes open, first strip frame), then the loop ends
    const tick = () => {
        if (!wrap.isConnected) return;
        if (!ready || !hold) requestAnimationFrame(tick);
        if (!ready) return;
        const t = hold ? 0 : now() - tStart;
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
    // argon-ui Night Bunko Cinema VFX state (all logged in ARGON-UI-CHANGES.md)
    let wipe = null, slash = null, delivery = 'normal', deliveryWho = null, deliveryK = 0, talkingOn = false, talkK = 0;
    const sealSparks = [];
    let moodfx = null; // { mode: 'romance'|'fluster'|'dread'|'tension'|'epiphany', who, t0, until, level, particles: [], subType }
    const envState = { where: '', time: 'day', weather: null, biome: 'indoor_sun', motes: [], pm: [], splashes: [], stormNext: 0, stormFlash: 0 };
    // Reduced motion (audit, Tier 4): the decorative layers (biome motes and light shafts, weather, sparks, auras, floating hearts,
    // mood particles, the quake) are skipped and story moments are held still. The loop parks itself while the page is hidden or,
    // with reduced motion, once nothing is left to show; every ov call below wakes it (it used to spin forever regardless).
    const RM = window.matchMedia?.('(prefers-reduced-motion: reduce)'); let still = !!RM?.matches, on = true, running = false, raf = 0;

    // Preload core PixelLab VFX sprites
    ['sakura_petal', 'pixel_heart', 'star_glint', 'lightning_arc', 'steam_puff', 'sweat_drop', 'anger_vein', 'miasma_wisp', 'firefly_orb', 'snowflake', 'rain_splash', 'creation_crystal', 'lunar_crescent', 'aroma_petal', 'maple_leaf', 'tear_mote'].forEach(vfxImg);

    // 2026-12-04 (user: location ambience): place layers drawn by drawPlace() come first; the old time-of-day biomes stay as the
    // fallback. Word boundaries fix "Kamino Ward" reading as a prison ward and "cellar" as a cell; fireflies only outdoors in nature.
    const PLACE = new Set(['harbor', 'city_night', 'lamplight', 'steam', 'stadium', 'shrine', 'cellar', 'creek_day']);
    function detectBiome(where, time, weather) {
        const w = String(where || '').toLowerCase();
        if (weather === 'rain' || weather === 'storm') return 'stormy';
        if (weather === 'snow') return 'snowy';
        if (/tartarus|prison|interrogat|morgue|\bcells?\b|holding cell|detention/.test(w)) return 'cell_cold';
        if (/cellar|basement|tunnel|underground|bunker|sewer|vault|crawl ?space|catacomb/.test(w)) return 'cellar';
        if (/kitchen|\bstall\b|ramen|izakaya|restaurant|diner|caf[eé]|bakery|onsen|bath ?house|noodle|yatai|kuroda|teahouse|tea house/.test(w)) return 'steam';
        if (/stadium|arena|\bgym\b|dojo|training (ground|hall)|\bring\b|coliseum/.test(w)) return 'stadium';
        if (/shrine|temple|cemetery|graveyard|\bgraves?\b|altar|funeral|memorial/.test(w)) return 'shrine';
        if (/\bpiers?\b|\bdocks?\b|wharf|harbou?r|\bport\b|\bbay\b|canal|sea ?wall|quay|barge|dry-?dock|marina|waterfront|beach|shore|\block (one|two|three|four|\d)|ferry|oil rig/.test(w)) return 'harbor';
        const nature = /creek|nagano|kamiida|mountain|river|forest|woods|village|field|meadow|hillside|valley|\bpark\b|garden|campsite|orchard/.test(w);
        if (nature) return time === 'night' ? 'night_fireflies' : time === 'dusk' ? 'dusk_embers' : 'creek_day';
        const indoor = /house|\bflat\b|apartment|\broom\b|home|bedroom|office|boardroom|\bhall\b|lobby|clinic|hospital|\blab\b|corridor|hallway|genkan|engawa|studio|\bshop\b|garage|lounge|\bbar\b|\bcar\b|\bvan\b|dorm|classroom|library|tatami|sofa|couch/.test(w);
        const city = /office|boardroom|tower|\bfloor\b|rooftop|\broof\b|highway|viaduct|street|alley|downtown|\bcity\b|plaza|crossing|balcony|window|thunder rabbit|shibuya|ginza|chiyoda|roppongi|shinjuku|skyline/.test(w);
        if (time === 'night' || time === 'dusk') {
            if (city) return 'city_night';
            if (indoor) return time === 'night' ? 'lamplight' : 'dusk_embers';
            if (time === 'night') return 'city_night';
        }
        if (time === 'dusk' || /dusk|sunset|evening|twilight/.test(w)) return 'dusk_embers';
        if (/courtyard|campus|gate|street|outside|yard|plaza/.test(w)) return 'outdoor_sakura';
        return 'indoor_sun';
    }

    const ov = {
        canvas: cv,
        get on() { return on; }, set on(v) { on = !!v; if (on) kick(); },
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
            if (nextBiome !== envState.biome) { envState.motes.length = 0; envState.pm.length = 0; }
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
        // argon-ui VFX #1: theatrical Night Bunko ink-curtain wipe on <scene bg> cuts
        sceneWipe(label = '') {
            if (still) return;
            wipe = { t0: now(), d: 0.56, label: String(label || '').toUpperCase().slice(0, 44) };
        },
        // argon-ui VFX #2: sumi-ink & vermilion impact slash on hits, explosions, lightning, anger
        inkSlash(color = '#c8322a') {
            if (still) return;
            const ang = (Math.random() > 0.5 ? -1 : 1) * (0.34 + Math.random() * 0.24);
            const drops = Array.from({ length: 14 }, () => ({
                u: Math.random(),
                side: Math.random() > 0.5 ? 1 : -1,
                spd: 60 + Math.random() * 140,
                rad: 1.5 + Math.random() * 3.5,
                vermilion: Math.random() < 0.42,
            }));
            slash = { t0: now(), d: 0.34, ang, color, drops };
        },
        // argon-ui VFX #3: delivery-reactive framing (whisper/thought spotlight, shout pressure)
        setDelivery(mode = 'normal', who = null) {
            delivery = mode || 'normal';
            deliveryWho = who || null;
        },
        // argon-ui VFX #4: subtle warm breathing halo behind active voiced speaker
        setTalking(isOn) { talkingOn = !!isOn; },
        // argon-ui VFX #5: vermilion & paper seal dust rising from #sub hairline on special beats
        pageSpark(color = '#c8322a') {
            if (still) return;
            const subEl = document.getElementById('sub');
            if (!subEl) return;
            const fr = frame.getBoundingClientRect(), sr = subEl.getBoundingClientRect();
            const r = cv.width / Math.max(1, frame.clientWidth);
            const yBase = (sr.top - fr.top - 18) * r;
            const x0 = Math.max(16 * r, (sr.left - fr.left) * r);
            const x1 = Math.min(cv.width - 16 * r, (sr.right - fr.left) * r);
            const t = now();
            for (let i = 0; i < 10; i++) {
                sealSparks.push({
                    x: x0 + Math.random() * Math.max(20, x1 - x0),
                    y: yBase + (Math.random() - 0.5) * 6 * r,
                    vx: (Math.random() - 0.5) * 18 * r,
                    vy: -(24 + Math.random() * 38) * r,
                    sz: (1.8 + Math.random() * 2.2) * r,
                    t0: t,
                    d: 0.72 + Math.random() * 0.42,
                    c: i % 3 === 0 ? '#f2ead8' : color,
                });
            }
            if (sealSparks.length > 40) sealSparks.splice(0, sealSparks.length - 40);
        },
    };
    // every call above may give the canvas something to draw: wake the loop after it (a no-op while it runs)
    for (const k of ['update', 'setScene', 'surge', 'awaken', 'duo', 'emote', 'moodScene', 'cutin', 'portrait', 'sceneWipe', 'inkSlash', 'setDelivery', 'setTalking', 'pageSpark']) { const f = ov[k]; ov[k] = (...a) => { const r = f(...a); kick(); return r; }; }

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
        if (PLACE.has(biome)) { drawPlace(t, dt, W, H); return; }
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

    // ---- 1b. PLACE LAYERS (2026-12-04): one light layer per kind of place, under the cast, all soft and slow ----
    // harbor: sea mist low across the frame (+ far harbour lights after dark) · city_night: drifting window/street bokeh ·
    // lamplight: a warm lamp glow and a few motes (indoors after dark) · steam: wisps rising from the bottom ·
    // stadium: two floodlight cones and haze · shrine: incense curling up · cellar: dust falling through one cold shaft ·
    // creek_day: slow leaves and seed fluff in soft daylight
    const rnd = (a, b) => a + Math.random() * (b - a);
    function soft(x, y, rad, rgb, a) {
        if (rad <= 0 || a <= 0.002) return;
        const g = ox.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, `rgba(${rgb}, ${a.toFixed(3)})`); g.addColorStop(1, `rgba(${rgb}, 0)`);
        ox.fillStyle = g; ox.beginPath(); ox.arc(x, y, rad, 0, 6.283); ox.fill();
    }
    function cone(x, y, ang, len, spread, rgb, a) {
        const x1 = x + Math.cos(ang - spread) * len, y1 = y + Math.sin(ang - spread) * len, x2 = x + Math.cos(ang + spread) * len, y2 = y + Math.sin(ang + spread) * len;
        const g = ox.createLinearGradient(x, y, (x1 + x2) / 2, (y1 + y2) / 2);
        g.addColorStop(0, `rgba(${rgb}, ${a.toFixed(3)})`); g.addColorStop(1, `rgba(${rgb}, 0)`);
        ox.fillStyle = g; ox.beginPath(); ox.moveTo(x, y); ox.lineTo(x1, y1); ox.lineTo(x2, y2); ox.closePath(); ox.fill();
    }
    const PLACE_SPEC = {
        harbor: { max: 11, rate: 2, make: () => ({ x: rnd(-.35, .9), y: rnd(.58, .95), vx: rnd(.006, .016), vy: 0, r: rnd(.22, .42), life: rnd(14, 22) }) },
        city_night: { max: 16, rate: 2.4, make: () => ({ x: Math.random(), y: rnd(.04, .62), vx: rnd(-.004, .004), vy: rnd(-.004, .002), r: rnd(.018, .06), life: rnd(7, 13), hue: Math.random() }) },
        lamplight: { max: 8, rate: 1.2, make: () => ({ x: rnd(.05, .95), y: rnd(.05, .7), vx: rnd(-.006, .006), vy: rnd(.002, .008), r: rnd(.003, .006), life: rnd(6, 10) }) },
        steam: { max: 14, rate: 3, make: () => ({ x: Math.random() < .5 ? rnd(.02, .26) : rnd(.74, .98), y: rnd(.95, 1.04), vx: rnd(-.008, .008), vy: -rnd(.05, .075), r: rnd(.03, .05), life: rnd(4, 6.5) }) },
        stadium: { max: 14, rate: 2.4, make: () => ({ x: Math.random(), y: rnd(0, .7), vx: rnd(-.006, .006), vy: rnd(.003, .01), r: rnd(.002, .005), life: rnd(5, 9) }) },
        shrine: { max: 16, rate: 3.2, make: () => ({ x: Math.random() < .5 ? rnd(.12, .2) : rnd(.8, .88), y: 1.0, vx: 0, vy: -rnd(.035, .05), r: rnd(.008, .014), life: rnd(7, 10) }) },
        cellar: { max: 16, rate: 2.6, make: () => ({ x: rnd(.36, .64), y: rnd(-.05, .5), vx: rnd(-.003, .003), vy: rnd(.012, .025), r: rnd(.0025, .005), life: rnd(5, 9) }) },
        creek_day: { max: 9, rate: 1.1, make: () => ({ x: rnd(-.1, .7), y: rnd(-.05, .45), vx: rnd(.02, .04), vy: rnd(.02, .035), r: rnd(.012, .02), life: rnd(8, 12), leaf: Math.random() < .45 }) },
    };
    // far harbour lights: fixed spots per scene so they twinkle in place instead of wandering
    const LIGHTS = Array.from({ length: 13 }, (_, i) => ({ x: (i + .5) / 13 + (Math.sin(i * 7.3) * .025), y: .22 + Math.sin(i * 3.1) * .03, warm: i % 3 !== 0, ph: i * 1.7 }));
    function drawPlace(t, dt, W, H) {
        // the picture ends where the subtitle deck starts: place everything in that band, not under the text
        const sub = frame.querySelector('#sub'), fr = frame.getBoundingClientRect(), sr = sub?.getBoundingClientRect();
        if (sr && sr.top > fr.top + 40) H = Math.min(H, (sr.top - fr.top) * (W / Math.max(1, fr.width)));
        const biome = envState.biome, spec = PLACE_SPEC[biome], tm = envState.time, U = Math.min(W, H);
        ox.save(); ox.globalCompositeOperation = 'lighter';
        // fixed light first
        if (biome === 'lamplight') {
            const fl = .94 + .06 * Math.sin(t * 2.1) * Math.sin(t * 5.3);
            soft(W * .16, H * .2, U * .95, '255, 176, 96', .17 * fl); soft(W * .88, H * .55, U * .6, '255, 150, 70', .09 * fl);
        } else if (biome === 'stadium') {
            const p = .85 + .15 * Math.sin(t * .6);
            cone(W * .02, -H * .02, Math.PI * .3, H * 1.05, .13, '235, 242, 255', .09 * p); cone(W * .98, -H * .02, Math.PI * .7, H * 1.05, .13, '235, 242, 255', .09 * p);
            ox.fillStyle = 'rgba(210, 220, 240, .035)'; ox.fillRect(0, 0, W, H * .8);
        } else if (biome === 'cellar') {
            const fl = Math.sin(t * 13) > .96 ? .55 : 1;
            cone(W * .5, -H * .02, Math.PI / 2, H * .9, .16, '200, 214, 230', .15 * fl);
        } else if (biome === 'creek_day') {
            for (let i = 0; i < 2; i++) cone(W * (.22 + i * .45) + Math.sin(t * .3 + i) * W * .02, -H * .05, Math.PI * .58, H * .85, .09, '255, 246, 214', .11 * (.8 + .2 * Math.sin(t * .7 + i * 2)));
        } else if (biome === 'harbor' && (tm === 'night' || tm === 'dusk')) {
            for (const L of LIGHTS) {
                const tw = .55 + .45 * Math.sin(t * (1.3 + L.ph * .2) + L.ph);
                const rgb = L.warm ? '255, 190, 110' : '200, 225, 255';
                soft(L.x * W, L.y * H, U * .028, rgb, .85 * tw * (tm === 'dusk' ? .55 : 1));
                const g = ox.createLinearGradient(0, L.y * H, 0, L.y * H + H * .09);   // the reflection on the water
                g.addColorStop(0, `rgba(${rgb}, ${(.32 * tw).toFixed(3)})`); g.addColorStop(1, `rgba(${rgb}, 0)`);
                ox.fillStyle = g; ox.fillRect(L.x * W - U * .003, L.y * H + U * .01, U * .006, H * .09);
            }
        }
        // drifting particles (mist, steam and incense are haze, so they paint over the plate; the rest add light)
        if (['harbor', 'steam', 'shrine'].includes(biome)) ox.globalCompositeOperation = 'source-over';
        if (spec) {
            if (envState.pm.length < spec.max && Math.random() < dt * spec.rate) envState.pm.push({ ...spec.make(), t0: t, seed: Math.random() * 10 });
            for (let i = envState.pm.length - 1; i >= 0; i--) {
                const m = envState.pm[i], age = t - m.t0; if (age > m.life) { envState.pm.splice(i, 1); continue; }
                const u = age / m.life, fade = Math.sin(u * Math.PI);
                let x = (m.x + m.vx * age) * W, y = (m.y + m.vy * age) * H;
                if (biome === 'harbor') {   // long low mist banks: wide, flat, cold
                    const rgb = tm === 'night' ? '150, 172, 205' : tm === 'dusk' ? '255, 196, 170' : '225, 235, 245';
                    ox.save(); ox.translate(x, y); ox.scale(1, .26); soft(0, 0, m.r * W, rgb, .34 * fade); ox.restore();
                } else if (biome === 'city_night') {
                    const rgb = m.hue < .45 ? '255, 186, 102' : m.hue < .8 ? '140, 205, 255' : '255, 110, 120';
                    soft(x, y, m.r * U * 1.4, rgb, .4 * fade * (.8 + .2 * Math.sin(t * 1.5 + m.seed)));
                } else if (biome === 'steam') {
                    x += Math.sin(age * 1.4 + m.seed) * W * .02; const rr = m.r * U * (1 + u * 2.2);
                    soft(x, y, rr, '245, 245, 250', .2 * fade); soft(x, y, rr * 1.6, '240, 240, 245', .08 * fade);
                } else if (biome === 'shrine') {   // incense: a thin thread that curls as it climbs
                    x += Math.sin(age * 1.1 + m.seed) * W * .035 * u; soft(x, y, m.r * U * (1 + u * 3), '215, 215, 225', .32 * fade * (1 - u * .5));
                } else if (biome === 'creek_day') {
                    x += Math.sin(age * 1.3 + m.seed) * W * .03;
                    if (!(m.leaf && drawPixelSprite('maple_leaf', x, y, m.r * U * 1.6, age * .8 + m.seed, .55 * fade))) soft(x, y, m.r * U * .45, '255, 252, 235', .5 * fade);
                } else {   // lamplight, stadium, cellar: specks that catch the light
                    const tw = .5 + .5 * Math.sin(t * 2.6 + m.seed * 4);
                    const rgb = biome === 'lamplight' ? '255, 214, 160' : biome === 'cellar' ? '214, 222, 235' : '240, 244, 255';
                    ox.fillStyle = `rgba(${rgb}, ${(.8 * fade * tw).toFixed(3)})`; ox.beginPath(); ox.arc(x, y, Math.max(1.6, m.r * U * 1.2), 0, 6.283); ox.fill();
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

    // reduced motion: the mood as one still tint that fades in and out; no heartbeat, wisps, arcs or particles
    const STILL_TINT = { romance: '251, 113, 133', fluster: '56, 189, 248', dread: '6, 4, 16', tension: '245, 158, 11', epiphany: '250, 204, 21' };
    function drawMoodStill(t, W, H) {
        if (!moodfx) return;
        if (t >= moodfx.until) { moodfx = null; delete frame.dataset.moodScene; return; }
        const fade = clamp((t - moodfx.t0) / 0.35, 0, 1) * clamp((moodfx.until - t) / 0.55, 0, 1), c = STILL_TINT[moodfx.mode] || STILL_TINT.tension;
        const g = ox.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.26, W * 0.5, H * 0.45, Math.max(W, H) * 0.68);
        g.addColorStop(0, `rgba(${c}, 0)`); g.addColorStop(1, `rgba(${c}, ${((moodfx.mode === 'dread' ? 0.55 : 0.24) * fade).toFixed(3)})`);
        ox.fillStyle = g; ox.fillRect(0, 0, W, H);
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
        const ey = y0 + s * 0.19 - (still ? 0 : Math.sin(age * 5) * s * 0.015);   // reduced motion: no bob, pop or wobble, just the badge
        const sz = Math.max(24, s * 0.115) * (still ? 1 : pop);
        drawPixelSprite(spName, ex, ey, sz, still ? 0 : Math.sin(age * 6) * 0.12, fade);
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
        if (!still) for (let i = 0; i < 10; i++) {   // the rising hearts; reduced motion keeps only the glow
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
        const accA = '#c8322a', accB = '#c8322a';   // Night Bunko (2026-11-06): one accent, the vermilion seal
        const drawStripe = (ch, cy, bandH, tilt, slideDir, accent, labelSide) => {
            const im = ch.src ? imgOf(ch.src) : null; const fa = ch.face || { x: .5, y: .2, fd: .08 };
            const span = clamp(fa.fd * 1.7, .095, .16); const slideX = still ? 0 : (1 - ease) * W * .45 * slideDir;   // reduced motion: the band fades in where it stands
            ox.save(); ox.translate(W * .5 + slideX, cy); ox.rotate(tilt);
            ox.beginPath(); ox.rect(-W * .65, -bandH * .5, W * 1.3, bandH); ox.clip();
            ox.fillStyle = 'rgba(7,7,11,.94)'; ox.fillRect(-W * .65, -bandH * .5, W * 1.3, bandH);   // the ink field; no speed lines, no gradient
            if (okImg(im)) { const zoomW = bandH / span; const offX = labelSide > 0 ? -W * .12 : W * .12; ox.imageSmoothingEnabled = true; ox.drawImage(im, offX - fa.x * zoomW, -fa.y * zoomW, zoomW, zoomW); }
            ox.restore();
            ox.save(); ox.translate(W * .5 + slideX, cy); ox.rotate(tilt);
            ox.strokeStyle = accent; ox.lineWidth = Math.max(1.5, H * .002); ox.shadowBlur = 0;
            ox.beginPath(); ox.moveTo(-W * .65, -bandH * .5); ox.lineTo(W * .65, -bandH * .5); ox.moveTo(-W * .65, bandH * .5); ox.lineTo(W * .65, bandH * .5); ox.stroke();
            const tagFont = Math.max(12, Math.round(bandH * .14));
            ox.font = `700 ${Math.round(tagFont * .78)}px "BIZ UDPGothic", sans-serif`; ox.letterSpacing = '0.22em'; ox.fillStyle = '#f2ead8'; ox.textAlign = labelSide > 0 ? 'right' : 'left';
            ox.fillText(LABELS[ch.key] || (labelOf(ch.key) || ch.key).toUpperCase(), labelSide * W * .44, -bandH * .5 + tagFont * 1.15);
            ox.restore();
        };
        ox.save(); ox.globalAlpha = ease;
        if (isDual) {
            const bandH = Math.round(H * .17);
            drawStripe(c, H * .3, bandH, 0, -1, accA, 1); drawStripe(pChar, H * .5, bandH, 0, 1, accB, -1);   // square bands: no skew in the bunko
            ox.save(); ox.translate(W * .5, H * .4); ox.rotate(0); ox.strokeStyle = accA; ox.lineWidth = 1.5; ox.shadowBlur = 0;
            ox.beginPath(); ox.moveTo(-W * .48, 0); ox.lineTo(W * .48, 0); ox.stroke(); ox.restore();
        } else { const bandH = Math.round(H * .2); drawStripe(c, H * .36, bandH, 0, -1, accA, 1); }
        const subY = isDual ? H * .66 : H * .52;
        ox.save(); ox.translate(W * .5, subY);
        const pillW = Math.min(W * .86, 760), pillH = sc.quote ? Math.round(H * .062) : Math.round(H * .038);
        ox.fillStyle = 'rgba(7,7,11,.94)'; ox.strokeStyle = accA; ox.lineWidth = 1; ox.beginPath(); ox.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, 2); ox.fill(); ox.stroke();
        ox.font = `700 ${Math.max(11, Math.round(H * .015))}px "BIZ UDPGothic", sans-serif`; ox.letterSpacing = '0.22em'; ox.fillStyle = accA; ox.textAlign = 'center';
        ox.fillText(String(sc.sub).replace(/^[^A-Za-z0-9]+/, ''), 0, sc.quote ? -pillH * .18 : pillH * .14);   // the printed word, no glyph
        if (sc.quote) { ox.font = `400 ${Math.max(14, Math.round(H * .021))}px "BIZ UDPMincho", Literata, serif`; ox.letterSpacing = '0px'; ox.fillStyle = '#f2ead8'; const q = sc.quote.length > 64 ? sc.quote.slice(0, 61) + '...' : sc.quote; ox.fillText(`"${q.replace(/^["“]|["”]$/g, '')}"`, 0, pillH * .3); }
        ox.restore(); ox.restore();
    }

    // ---- argon-ui Night Bunko Cinema VFX renderers ----
    function drawVoiceBreath(t, dt, W, H, boxes) {
        talkK = lerp(talkK, talkingOn ? 1 : 0, Math.min(1, dt * 6));
        if (talkK < 0.02 || still) return;
        let spBox = null;
        for (const [, box] of boxes) if (box.a.classList.contains('speaking') && !box.a.classList.contains('backdrop')) { spBox = box; break; }
        if (!spBox) return;
        const pulse = 0.78 + 0.22 * Math.sin(t * 4.2);
        const cx = spBox.x0 + spBox.s * 0.5, cy = spBox.y0 + spBox.s * 0.32, rad = spBox.s * 0.44;
        ox.save();
        ox.globalCompositeOperation = 'lighter';
        const g = ox.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
        g.addColorStop(0, `rgba(242, 234, 216, ${(0.085 * talkK * pulse).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(200, 50, 42, ${(0.045 * talkK * pulse).toFixed(3)})`);
        g.addColorStop(1, 'rgba(7, 7, 11, 0)');
        ox.fillStyle = g;
        ox.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        ox.restore();
    }

    function drawDeliveryFraming(t, dt, W, H, boxes) {
        const want = (delivery === 'whisper' || delivery === 'thought' || delivery === 'shout') ? 1 : 0;
        deliveryK = lerp(deliveryK, want, Math.min(1, dt * 5));
        if (deliveryK < 0.02) return;
        if (delivery === 'whisper' || delivery === 'thought') {
            let fx = W * 0.5, fy = H * 0.36;
            const b = (deliveryWho && boxes.get(deliveryWho)) || [...boxes.values()].find((x) => x.a.classList.contains('speaking'));
            if (b) { fx = b.x0 + b.s * 0.5; fy = b.y0 + b.s * 0.28; }
            const r0 = Math.min(W, H) * 0.24, r1 = Math.max(W, H) * 0.82;
            ox.save();
            const g = ox.createRadialGradient(fx, fy, r0, fx, fy, r1);
            g.addColorStop(0, 'rgba(7, 7, 11, 0)');
            g.addColorStop(1, `rgba(7, 7, 11, ${(0.42 * deliveryK).toFixed(3)})`);
            ox.fillStyle = g;
            ox.fillRect(0, 0, W, H);
            ox.restore();
        } else if (delivery === 'shout' && !still) {
            const pulse = 0.65 + 0.35 * Math.sin(t * 14);
            ox.save();
            ox.strokeStyle = `rgba(200, 50, 42, ${(0.26 * deliveryK * pulse).toFixed(3)})`;
            ox.lineWidth = Math.max(1.5, W * 0.0025);
            const n = 14, cx = W * 0.5, cy = H * 0.42, rIn = Math.max(W, H) * 0.44, rOut = Math.max(W, H) * 0.72;
            ox.beginPath();
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + Math.sin(t * 3 + i) * 0.03;
                ox.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
                ox.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
            }
            ox.stroke();
            ox.restore();
        }
    }

    function drawSealSparks(t, dt) {
        if (!sealSparks.length) return;
        ox.save();
        for (let i = sealSparks.length - 1; i >= 0; i--) {
            const sp = sealSparks[i];
            const age = t - sp.t0;
            if (age >= sp.d) { sealSparks.splice(i, 1); continue; }
            const k = 1 - age / sp.d;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy *= 0.96;
            ox.globalAlpha = k * 0.88;
            ox.fillStyle = sp.c;
            ox.fillRect(sp.x - sp.sz * 0.5, sp.y - sp.sz * 0.5, sp.sz, sp.sz);
        }
        ox.restore();
    }

    function drawInkSlash(t, W, H) {
        if (!slash) return;
        const age = t - slash.t0;
        if (age >= slash.d) { slash = null; return; }
        const p = clamp(age / slash.d, 0, 1);
        const fade = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
        const len = Math.hypot(W, H) * 0.86;
        const cx = W * 0.5, cy = H * 0.42;
        ox.save();
        ox.translate(cx, cy);
        ox.rotate(slash.ang);
        const head = lerp(-len * 0.52, len * 0.52, Math.min(1, p * 2.2));
        const tail = lerp(-len * 0.52, len * 0.45, Math.max(0, (p - 0.14) * 1.35));
        // outer sumi-ink brush stroke
        ox.strokeStyle = `rgba(7, 7, 11, ${(0.88 * fade).toFixed(3)})`;
        ox.lineWidth = Math.max(8, W * 0.022) * (1 - p * 0.45);
        ox.lineCap = 'round';
        ox.beginPath(); ox.moveTo(tail, 0); ox.lineTo(head, 0); ox.stroke();
        // inner vermilion / accent core flash
        ox.strokeStyle = slash.color || '#c8322a';
        ox.globalAlpha = fade * 0.92;
        ox.lineWidth = Math.max(2.5, W * 0.0075) * (1 - p * 0.35);
        ox.beginPath(); ox.moveTo(tail, 0); ox.lineTo(head, 0); ox.stroke();
        // flying droplets
        for (const d of slash.drops) {
            const px = lerp(-len * 0.38, len * 0.38, d.u);
            const py = d.side * d.spd * p * 0.65;
            ox.fillStyle = d.vermilion ? (slash.color || '#c8322a') : '#07070b';
            ox.globalAlpha = fade * 0.85;
            ox.beginPath(); ox.arc(px, py, d.rad * (1 - p * 0.4), 0, 6.283); ox.fill();
        }
        ox.restore();
    }

    function drawSceneWipe(t, W, H) {
        if (!wipe) return;
        const age = t - wipe.t0;
        if (age >= wipe.d) { wipe = null; return; }
        const p = clamp(age / wipe.d, 0, 1);
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const bandW = W * 0.36;
        const x = lerp(-bandW, W + bandW * 0.25, ease);
        const alpha = p < 0.18 ? p / 0.18 : p > 0.72 ? (1 - p) / 0.28 : 1;
        ox.save();
        const g = ox.createLinearGradient(x - bandW, 0, x, 0);
        g.addColorStop(0, 'rgba(7, 7, 11, 0)');
        g.addColorStop(0.55, `rgba(7, 7, 11, ${(0.88 * alpha).toFixed(3)})`);
        g.addColorStop(1, `rgba(7, 7, 11, ${(0.96 * alpha).toFixed(3)})`);
        ox.fillStyle = g;
        ox.fillRect(x - bandW, 0, bandW, H);
        // razor vermilion leading hairline
        ox.fillStyle = `rgba(200, 50, 42, ${(0.92 * alpha).toFixed(3)})`;
        ox.fillRect(x - 2, 0, 2.5, H);
        if (wipe.label && alpha > 0.15) {
            ox.font = `700 ${Math.max(11, Math.round(H * 0.015))}px "BIZ UDPGothic", sans-serif`;
            ox.letterSpacing = '0.24em';
            ox.fillStyle = `rgba(242, 234, 216, ${(0.82 * alpha).toFixed(3)})`;
            ox.textAlign = 'right';
            ox.fillText(wipe.label, x - 14, H * 0.16);
        }
        ox.restore();
    }

    let frameN = 0, lastT = now();
    function kick() { if (running) return; running = true; lastT = now(); raf = requestAnimationFrame(loop); }
    function park() { cancelAnimationFrame(raf); running = false; ox.clearRect(0, 0, cv.width, cv.height); }
    // with reduced motion the canvas only carries story moments; once they have all run out there is nothing left to draw
    const live = (t) => cutin || moodfx || duo || wipe || slash || sealSparks.length || deliveryK > 0.02 || [...CH.values()].some((c) => c.emote && t < c.emote.until);
    function loop() {
        raf = requestAnimationFrame(loop);   // asked first, so a throw in one draw does not end the loop for good
        if (!on || document.hidden || !frame.clientWidth) { park(); return; }
        if (still) quake = 0;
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

        // 1. Living Scene-Biome Atmosphere + Night Bunko Voice Breath (decorative: off with reduced motion)
        if (!still) { drawSceneBiome(t, dt, W, H, boxes); drawVoiceBreath(t, dt, W, H, boxes); }

        // 2. Per-character auras, sparks & overhead pixel emotes (reduced motion keeps only the emote badge)
        for (const [k, box] of boxes) {
            const c = CH.get(k); if (!c) continue;
            c.hop *= .9; c.glowK *= .985; c.lit = lerp(c.lit, box.a.classList.contains('dimmed') ? .66 : 1, .08);
            const { x0, y0, s, alpha } = box;
            if (quake > .01) { ox.save(); ox.translate(quake * (Math.random() - .5) * s * .02, quake * (Math.random() - .5) * s * .02); }
            ox.globalAlpha = alpha;
            if (!still) {
                if (c.awakenedUntil && t < c.awakenedUntil) drawAwakenedAura(c, t, s, x0, y0);
                if (SPARKS[c.key]) drawSparks(c, t, s, x0, y0);
                if (AURA.has(c.key)) drawSignatureAura(c, t, s, x0, y0);
            }
            drawActorEmote(c, t, s, x0, y0);
            ox.globalAlpha = 1;
            if (quake > .01) ox.restore();
        }
        quake *= .86;

        // 3. Duo Romance & Full-Screen Emotional Cinema
        drawDuo(t, boxes);
        if (still) drawMoodStill(t, W, H); else drawMoodCinema(t, dt, W, H, boxes, r);

        // 4. Interactive Dialogue-Deck Weather Physics (rain, snow and storm flashes: off with reduced motion)
        if (!still) drawWeatherOnStage(t, dt, W, H, r);

        // 4b. Night Bunko Delivery Framing, Seal Sparks, Ink Slash & Scene Wipe
        drawDeliveryFraming(t, dt, W, H, boxes);
        if (!still) { drawSealSparks(t, dt); drawInkSlash(t, W, H); drawSceneWipe(t, W, H); }

        // 5. Eye-stripe story cut-in
        drawStoryCutin(t);

        if (still && !live(t)) park();   // nothing left to show: rest until the next ov call
    }
    size(); new ResizeObserver(() => { size(); kick(); }).observe(frame);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    RM?.addEventListener?.('change', () => { still = RM.matches; envState.motes.length = 0; envState.splashes.length = 0; kick(); });
    kick();
    return ov;
}
