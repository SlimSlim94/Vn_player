// The sprite rig (2026-10-26): VN-FX's big-stage WebGL shader (bigstage.js) lifted into the player. One canvas lies under
// the DOM actors; each actor's square holder (.actor .sprite) is where its sheet is drawn, so the CSS layout, slots,
// enter/leave fades and badges stay the player's, and the shader adds what a flat image cannot: breathing, blinking,
// head sway with hair follow-through, depth tilt from the _d.webp maps, cross-faded expressions, the eye glow and
// catchlights, a rim light from the depth gradient, and the dim/key-light grading per speaker.
const VS = `attribute vec2 a; uniform vec4 rect; uniform vec2 res; uniform float pad; varying vec2 v;
void main(){ vec2 px=rect.xy+a*rect.zw; vec2 c=px/res*2.-1.; gl_Position=vec4(c.x,-c.y,0.,1.); v=mix(vec2(-pad),vec2(1.+pad),a); }`;
const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v; uniform sampler2D tA, tB, tD; uniform float mixT, t;
uniform vec4 eA0, eA1, eB0, eB1; uniform vec2 cut; uniform float blink, talk, pivot, sway, lean, breathe, tilt, nod, glow, bright, desat, flash, alpha; uniform vec3 glowC;
// the glow in three layers (e = eye centre + half-size in sheet UV): the iris lit, a translucent veil over the whole eye,
// and smoke that drifts out of the outer corner (dirx = which way is outward for this eye)
float iris(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*.62, e.w*.78); return exp(-dot(d,d)*2.4); }
float veil(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*1.18, e.w*1.42); return exp(-dot(d,d)*2.2); }
float hash2(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233)))*43758.5453); }
float vnoise(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hash2(i), hash2(i+vec2(1.,0.)), f.x), mix(hash2(i+vec2(0.,1.)), hash2(i+vec2(1.,1.)), f.x), f.y); }
float fbm(vec2 q){ return vnoise(q)*.55 + vnoise(q*2.1+vec2(3.7,1.3))*.3 + vnoise(q*4.3+vec2(9.1,5.2))*.15; }
float smoke(vec4 e, vec2 p, float dirx){
  if(e.z<=0.) return 0.;
  vec2 dir=normalize(vec2(dirx, -.5)); vec2 nrm=vec2(-dir.y, dir.x); vec2 rel=p-e.xy;
  float uu=dot(rel, dir); float u=uu/e.z; float w=dot(rel, nrm)/e.w;
  if(u<-1.6 || uu>.15 || abs(w)>8.) return 0.;
  float drift=t*1.25; float grow=clamp(u*.3, 0., 1.);
  w += sin(u*1.3 - drift*1.6 + e.x*40.)*.7*grow + sin(u*2.7 + drift*.9)*.25*grow;   // the wisp wavers more the further it has drifted
  float width=2. + max(0.,u)*.6;
  float across=exp(-w*w/(width*width)*1.5);
  float along=smoothstep(-1.6, .2, u)*smoothstep(-.6, 1.2, u)*exp(-max(0.,u)*.16)*smoothstep(.15, .08, uu);   // from the corner outward, gone within ~8 eye-widths
  float n=fbm(vec2(u*.5 - drift*.6, w*.4 + drift*.15) + e.xy*60.);
  return across*along*(.12 + .88*smoothstep(.4, .72, n));
}
float eyeSpec(vec4 e, vec2 p){
  if(e.z<=0.) return 0.;
  vec2 c = e.xy + vec2(-e.z*.26, -e.w*.32);
  vec2 d = (p - c) / vec2(max(.0015, e.z*.28), max(.0015, e.w*.42));
  return exp(-dot(d,d)*3.4);
}
vec4 lid(vec4 c, sampler2D tx, vec4 e, vec2 p){
  if(e.z<=0. || blink<=0.01) return c; vec2 q=(p-e.xy)/vec2(e.z*.85, e.w*1.25); if(length(q)>1.) return c;
  float yl=-1.+2.*blink + q.x*q.x*.35; vec4 sk=texture2D(tx, e.xy+vec2(0., e.w*1.9)); vec3 skin=sk.a>0.01 ? sk.rgb/sk.a : c.rgb;
  if(q.y<yl) c.rgb=skin*c.a; if(abs(q.y-yl)<.2) c.rgb=mix(c.rgb, vec3(.07,.04,.06)*c.a, .9); return c; }
vec4 samp(sampler2D tx, vec2 p){ if(p.x<0.||p.y<0.||p.x>1.||p.y>1.) return vec4(0.); return texture2D(tx,p); }
void main(){
  vec2 p=v; float y=p.y; float hw=smoothstep(pivot+.05, pivot-.10, y);
  p.x-=sway*hw*(pivot+.05-y)*1.7; p.y-=nod*hw*.012; p.y+=breathe*.010*smoothstep(1.0, .25, y); p.x-=lean*(1.-y);
  float d=texture2D(tD, clamp(p,0.,1.)).r;
  float hairMask = smoothstep(.46, .22, d) * smoothstep(pivot+.18, .02, y) * smoothstep(.06, .24, abs(p.x-.5));
  p.x += sin(t*2.6 - y*9.5 + p.x*4.) * .0038 * hairMask + sway * hairMask * .32;
  p.y += cos(t*2.1 - p.x*6.) * .0016 * hairMask;
  p.x-=tilt*(d-.45)*.022; p.y-=abs(tilt)*(d-.45)*.004;
  vec4 a=samp(tA,p), b=samp(tB,p);
  a=lid(lid(a,tA,eA0,p),tA,eA1,p); b=lid(lid(b,tB,eB0,p),tB,eB1,p);
  vec4 c=mix(a,b,mixT);
  if(glow>0.){
    float k=min(2.2, glow)*(.92+.08*sin(t*2.4));
    // outward for each eye = away from the midpoint of the pair (a lone eye drifts to its own side)
    float mA=eA1.z>0. ? (eA0.x+eA1.x)*.5 : eA0.x-.01; float mB=eB1.z>0. ? (eB0.x+eB1.x)*.5 : eB0.x-.01;
    float ir=mix(iris(eA0,p)+iris(eA1,p), iris(eB0,p)+iris(eB1,p), mixT)*(1.-blink*.95);
    float vl=mix(veil(eA0,p)+veil(eA1,p), veil(eB0,p)+veil(eB1,p), mixT)*(1.-blink*.8);
    float sm=0.;
    if(mixT<.999) sm+=(smoke(eA0,p,sign(eA0.x-mA+.0001))+smoke(eA1,p,sign(eA1.x-mA+.0001)))*(1.-mixT);
    if(mixT>.001) sm+=(smoke(eB0,p,sign(eB0.x-mB+.0001))+smoke(eB1,p,sign(eB1.x-mB+.0001)))*mixT;
    sm*=1.-blink*.35;
    float sp=mix(eyeSpec(eA0,p)+eyeSpec(eA1,p), eyeSpec(eB0,p)+eyeSpec(eB1,p), mixT)*(1.-blink*.95);
    // 1. the veil: the eye seen through translucent gold (a tint, not a light)
    float v1=clamp(vl, 0., 1.)*min(1., k)*.42*c.a; c.rgb=mix(c.rgb, glowC*c.a, v1); c.rgb+=glowC*vl*k*.12*c.a;
    // 2. the iris: lit from inside, a small warm core
    float ic=clamp(ir, 0., 1.); c.rgb+=(glowC*ic*.62 + vec3(1.,.95,.78)*ic*ic*.3)*k*c.a;
    // 3. the smoke: thin wisps, drawn over the face and a little past the temple
    float sa=clamp(sm, 0., 1.)*k*1.05; vec3 smC=mix(glowC, vec3(1.,.93,.62), .45);
    c.rgb+=smC*sa; c.a=min(1., c.a+sa);
    c.rgb+=mix(vec3(1.), glowC, .3)*sp*min(.9, .3+glow*.6)*c.a*(1.-blink);
  }
  if(c.a > .05){
    float dL = texture2D(tD, clamp(p - vec2(.007, 0.), 0., 1.)).r;
    float dR = texture2D(tD, clamp(p + vec2(.007, 0.), 0., 1.)).r;
    float aL = samp(tB, p - vec2(.006, 0.)).a;
    float aR = samp(tB, p + vec2(.006, 0.)).a;
    float edge = clamp(abs(dR - dL)*2.6 + abs(aR - aL)*.65, 0., 1.) * smoothstep(.18, .72, d);
    float rimStr = edge * (.14 + clamp(glow - .2, 0., 1.2)*.38 + max(0., bright - .88)*1.1);
    c.rgb += glowC * rimStr * c.a;
  }
  float l=dot(c.rgb, vec3(.3,.59,.11)); c.rgb=mix(c.rgb, vec3(l), desat)*bright; c.rgb=mix(c.rgb, vec3(1.)*c.a, flash);
  gl_FragColor=c*alpha*(1.-smoothstep(cut.x, cut.y, v.y)); }`;   // the even cut (2026-11-08): every sprite fades out at the same body line

const RED_GLOW = [1, .38, .15];   // Sean in his redesigned costume (pixel/big/sean_kayama*, 2026-11-01)
const GLOW_RGB = { sean: [1, .82, .25], juri: [1, .38, .15], lilly: [1, .38, .15], mirko: [1, .42, .48], momo: [1, .52, .78], midnight: [.92, .48, .96] };
const GLOW_BASE = { sean: .82, juri: .75, lilly: .72,   // lilly: Run 4's daughter has her father's glowing irises (2026-11-27)
    mirko: .10, momo: .08, midnight: .12 };
const now = () => (window.__vnClock ? window.__vnClock() : performance.now() / 1000);   // stops during a hit-stop (ult.mjs)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

export function createRig(frame, castEl) {
    const cv = document.createElement('canvas'); cv.id = 'rig'; cv.setAttribute('aria-hidden', 'true');
    frame.insertBefore(cv, castEl);
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) { cv.remove(); return null; }
    // a lost context (phones drop WebGL under memory pressure) draws nothing: stop, and let the DOM sprites show (2026-11-08)
    let lost = false;
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; for (const a of castEl.querySelectorAll('.actor.rigdrawn')) a.classList.remove('rigdrawn'); });
    let P;
    const setup = () => { P = prog(gl, VS, FS); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
    try { setup(); } catch (e) { console.warn('[rig] shader', e.message); cv.remove(); return null; }
    // ...and when the phone gives the context back, rebuild it and draw again (the rig used to stay off until a reload; audit 2026-11-10)
    cv.addEventListener('webglcontextrestored', () => { try { TEX.clear(); USED.clear(); FLAT = null; setup(); lost = false; } catch (e) { console.warn('[rig] restore', e.message); } });
    const TEX = new Map(), USED = new Map(); let FLAT = null, swept = 0;
    // sprites not drawn for two minutes give their GPU memory back (every outfit and pose used to stay resident all session)
    function sweep(now) { swept = now; for (const [u, t] of TEX) if (t && (USED.get(u) || 0) < now - 120000) { gl.deleteTexture(t); TEX.delete(u); USED.delete(u); } }
    function texOf(url) {   // null = loading, false = missing (a flat depth map stands in for a missing _d)
        const now = performance.now(); USED.set(url, now); if (now - swept > 30000) sweep(now);
        if (TEX.has(url)) return TEX.get(url) || null;
        TEX.set(url, null); const im = new Image(); im.decoding = 'async';
        im.onload = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !/_d\.webp(\?|$)/.test(url)); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); TEX.set(url, t); };
        im.onerror = () => TEX.set(url, false);
        im.src = url; return null;
    }
    function flat() { if (FLAT) return FLAT; FLAT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, FLAT); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([115, 115, 115, 255])); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return FLAT; }
    const depthOf = (src) => src.replace(/\.webp(?=\?|$)/, '_d.webp');

    // per-character state: the sheet now, the sheet before (for the cross-fade), timers for blink, hop, glow surges
    const CH = new Map();
    function charFor(key) { if (!CH.has(key)) CH.set(key, { key, cur: null, prev: null, mixT0: 0, hop: 0, lit: .9, talk: 0, blink: 0, blinkAt: now() + 2 + Math.random() * 3, ph: Math.random() * 6, glowK: 0, flash: 0 }); return CH.get(key); }
    let wanted = []; let talking = false;
    const rig = {
        canvas: cv, on: true,
        // the player's cast for this page: [{ key, sprite: { src, eyes, est }, speaking, dimmed, react }]
        update(list) {
            wanted = list;
            for (const w of list) {
                const c = charFor(w.key); const sp = { src: w.sprite.src, eyes: w.sprite.est ? [] : (w.sprite.eyes || []) };
                if (!c.cur) { c.cur = sp; c.prev = sp; c.mixT0 = 0; }
                else if (c.cur.src !== sp.src) { const t = now(); const mixT = clamp((t - c.mixT0) / .24, 0, 1); c.prev = mixT < .5 ? c.prev : c.cur; c.cur = sp; c.mixT0 = t; c.hop = 1; }
                texOf(sp.src); texOf(depthOf(sp.src));
                if (w.react === 'fire' || w.react === 'shout') c.glowK = Math.max(c.glowK, 1.4);
                if (w.flash) c.flash = .8;
            }
        },
        talking(on) { talking = !!on; },
    };
    function size() {
        const dpr = Math.min(2, devicePixelRatio || 1), w = frame.clientWidth, h = frame.clientHeight;
        const r = Math.min(dpr, Math.sqrt(2.1e6 / Math.max(1, w * h)));
        const W = Math.round(w * r), H = Math.round(h * r); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        return r;
    }
    let frameN = 0;
    function frameLoop() {
        requestAnimationFrame(frameLoop);
        if (!rig.on || document.hidden || lost) return;
        const r = (++frameN % 30 === 0 || !cv.width) ? size() : cv.width / Math.max(1, frame.clientWidth);
        const t = now(), W = cv.width, H = cv.height; const fr = frame.getBoundingClientRect();
        gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P.p);
        gl.uniform2f(P.U.res, W, H); gl.uniform1f(P.U.t, t % 600);
        const actors = [...castEl.querySelectorAll('.actor[data-key]')];
        const anySpeaking = actors.some((a) => a.classList.contains('speaking'));
        // the speaker is drawn last (on top), like the ST stage
        actors.sort((a, b) => (Number(b.classList.contains('backdrop')) - Number(a.classList.contains('backdrop'))) || (Number(a.classList.contains('speaking')) - Number(b.classList.contains('speaking'))));   // a colossus (.backdrop) is painted first, under everyone, even while it speaks
        // .rigdrawn = this actor was really painted this frame; only those hide their DOM image (style.css)
        const painted = new Set();
        for (const a of actors) {
            const c = CH.get(a.dataset.key); if (!c?.cur) continue;
            const holder = a.querySelector('.sprite'); if (!holder) continue;
            const hr = holder.getBoundingClientRect(); const alpha = clamp(parseFloat(getComputedStyle(a).opacity) || 0, 0, 1); if (alpha < .01 || hr.width < 4) continue;
            const speaking = a.classList.contains('speaking'), dimmed = a.classList.contains('dimmed');
            // motion
            c.hop *= .9; c.flash *= .86; c.glowK *= .985;
            const mixT = clamp((t - c.mixT0) / .24, 0, 1);
            const speakingNow = speaking && talking;
            c.talk = lerp(c.talk, speakingNow ? .45 : 0, speakingNow ? .3 : .2);
            if (t > c.blinkAt) { c.blinkT0 = t; c.blinkAt = t + 2.2 + Math.random() * 4; }
            const be = t - (c.blinkT0 ?? -9); c.blink = be < .06 ? be / .06 : be < .16 ? 1 - (be - .06) / .1 : 0;
            const lit = !anySpeaking ? .9 : speaking ? 1.04 : dimmed ? (actors.length >= 3 ? .44 : .60) : .85;   // E: a crowd steps back further
            c.lit = lerp(c.lit, lit, .08);   // (this assignment used to sit inside the comment above, so speaker lighting never ran)
            const sc = 1 + (c.lit - .7) * .06 + c.hop * .015;
            const s = hr.width * r * sc, cx = (hr.left - fr.left + hr.width / 2) * r, top = (hr.bottom - fr.top) * r - s - c.hop * 8 * r, pad = .08;
            const A = c.prev, B = c.cur;
            const tA = texOf(A.src), tB = texOf(B.src); const dUrl = depthOf(mixT < .5 ? A.src : B.src); const tD = texOf(dUrl) || (TEX.get(dUrl) === false ? flat() : null);
            if (!tA || !tB || !tD) continue;
            gl.uniform4f(P.U.rect, cx - s * (.5 + pad), top - s * pad, s * (1 + 2 * pad), s * (1 + 2 * pad)); gl.uniform1f(P.U.pad, pad);
            { const ca = parseFloat(a.style.getPropertyValue('--cut-a')), cb = parseFloat(a.style.getPropertyValue('--cut-b')); gl.uniform2f(P.U.cut, Number.isFinite(ca) ? ca : 2, Number.isFinite(cb) ? cb : 3); }
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tA); gl.uniform1i(P.U.tA, 0);
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tB); gl.uniform1i(P.U.tB, 1);
            gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tD); gl.uniform1i(P.U.tD, 2);
            gl.uniform1f(P.U.mixT, mixT);
            const E4 = (e, i) => {
                const v = e && e[i];
                if (!v || v.length < 2) return [0, 0, 0, 0];
                const w = v[2] || 0.022;
                const h = v[3] || w * 0.65;
                return [v[0], v[1], w, h];
            };
            gl.uniform4fv(P.U.eA0, E4(A.eyes, 0)); gl.uniform4fv(P.U.eA1, E4(A.eyes, 1)); gl.uniform4fv(P.U.eB0, E4(B.eyes, 0)); gl.uniform4fv(P.U.eB1, E4(B.eyes, 1));
            const sw = (Math.sin(t * .55 + c.ph) * .6 + Math.sin(t * 1.31 + c.ph * 2) * .4) * .016 + c.talk * Math.sin(t * 9) * .005;
            gl.uniform1f(P.U.sway, sw); gl.uniform1f(P.U.lean, Math.sin(t * .37 + c.ph) * .006);
            gl.uniform1f(P.U.breathe, Math.sin(t * Math.PI * 2 / 4.3 + c.ph) * .5 + .5); gl.uniform1f(P.U.nod, c.talk * .45); gl.uniform1f(P.U.blink, c.blink);
            gl.uniform1f(P.U.talk, 0);
            const piv = (sp) => sp.eyes.length ? (sp.eyes[0][1] + (sp.eyes[1] || sp.eyes[0])[1]) / 2 + .085 : .3;
            gl.uniform1f(P.U.pivot, lerp(piv(A), piv(B), mixT)); gl.uniform1f(P.U.tilt, sw * 18);
            const noGlow = c.key === 'juri' && /juri_r4/.test(c.cur?.src || '');   // Run 4 Juri lost his glow when Sean made Origin whole and stabilised him (2026-11-27)
            gl.uniform1f(P.U.glow, noGlow ? 0 : (GLOW_BASE[c.key] || 0) * (1 + c.glowK * 1.1) + (c.glowK > .05 && !GLOW_BASE[c.key] ? c.glowK * .45 : 0));
            const GC = c.key === 'sean' && /sean_(kayama|casual|r4)/.test(c.cur?.src || '') ? RED_GLOW : GLOW_RGB[c.key] || GLOW_RGB.sean; gl.uniform3f(P.U.glowC, GC[0], GC[1], GC[2]);
            gl.uniform1f(P.U.bright, c.lit); gl.uniform1f(P.U.desat, (1 - Math.min(1, c.lit)) * .9); gl.uniform1f(P.U.flash, c.flash); gl.uniform1f(P.U.alpha, alpha);
            gl.drawArrays(gl.TRIANGLES, 0, 6); painted.add(a);
        }
        for (const a of actors) { const on = painted.has(a); if (a.classList.contains('rigdrawn') !== on) a.classList.toggle('rigdrawn', on); }
    }
    size(); new ResizeObserver(() => size()).observe(frame);
    requestAnimationFrame(frameLoop);
    return rig;
}
function prog(gl, vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); U[u.name] = gl.getUniformLocation(p, u.name); }
    return { p, U };
}
