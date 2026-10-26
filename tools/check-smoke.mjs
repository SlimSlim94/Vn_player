// Renders the rig shader's smoke term alone (eyes of sean/neutral) and reports its footprint. node tools/check-smoke.mjs
import { chromium } from 'playwright'; import fs from 'node:fs';
const src = fs.readFileSync('public/rig.mjs', 'utf8');
const FS = src.match(/const FS = `([\s\S]*?)`;/)[1], VS = src.match(/const VS = `([\s\S]*?)`;/)[1];
const b = await chromium.launch({ channel: 'chrome', headless: true }); const p = await b.newPage({ viewport: { width: 640, height: 640 } });
await p.setContent('<canvas id=c width=640 height=640></canvas>');
const V = process.env.SMOKE_VARIANT || ''; const out = await p.evaluate(([VS, FS, V]) => {
    let fs = V ? FS.replace('return across*along*(.2 + .8*smoothstep(.3, .74, n));', 'return ' + V + ';') : FS; fs = fs.replace('if(glow>0.){', 'float SM=0.; float IR=0.; float VL=0.; if(glow>0.){').replace('sm*=1.-blink*.35;', 'sm*=1.-blink*.35; SM=sm; IR=ir; VL=vl;').replace('gl_FragColor=c*alpha; }', 'gl_FragColor=vec4(SM, IR, VL, 1.); }');
    const cv = document.getElementById('c'); const gl = cv.getContext('webgl', { preserveDrawingBuffer: true });
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(pr, n);
    const tex = (rgba) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    for (const [i, n, c] of [[0, 'tA', [180, 130, 90, 255]], [1, 'tB', [180, 130, 90, 255]], [2, 'tD', [115, 115, 115, 255]]]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex(c)); gl.uniform1i(U(n), i); }
    gl.uniform4f(U('rect'), 0, 0, 640, 640); gl.uniform2f(U('res'), 640, 640); gl.uniform1f(U('pad'), 0);
    const E0 = [.5461, .1453, .0187, .0156], E1 = [.6016, .168, .0187, .0109];
    gl.uniform4fv(U('eA0'), E0); gl.uniform4fv(U('eA1'), E1); gl.uniform4fv(U('eB0'), E0); gl.uniform4fv(U('eB1'), E1);
    for (const [n, v] of Object.entries({ mixT: 1, t: 12.3, blink: 0, talk: 0, pivot: .25, sway: 0, lean: 0, breathe: 0, tilt: 0, nod: 0, glow: .75, bright: 1, desat: 0, flash: 0, alpha: 1 })) gl.uniform1f(U(n), v);
    gl.uniform3f(U('glowC'), 1, .82, .25);
    gl.viewport(0, 0, 640, 640); gl.drawArrays(gl.TRIANGLES, 0, 6);
    const px = new Uint8Array(640 * 640 * 4); gl.readPixels(0, 0, 640, 640, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const EP = [.6016 * 640, 640 - .168 * 640]; let dmin = 1e9; let maxS = 0, nS = 0, maxI = 0, maxV = 0, minx = 1e9, maxx = 0, miny = 1e9, maxy = 0;
    for (let y = 0; y < 640; y++) for (let x = 0; x < 640; x++) { const i = (y * 640 + x) * 4; const s = px[i] / 255; if (s > maxS) maxS = s; if (s > .1) { nS++; dmin = Math.min(dmin, Math.hypot(x - EP[0], y - EP[1])); minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); } maxI = Math.max(maxI, px[i + 1] / 255); maxV = Math.max(maxV, px[i + 2] / 255); }
    return { variant: V, dminFromEye1: dmin, maxSmoke: maxS, pxOver10pct: nS, box: [minx, maxx, miny, maxy], maxIris: maxI, maxVeil: maxV, log: gl.getProgramInfoLog(pr) };
}, [VS, FS, V]);
console.log(JSON.stringify(out)); await p.screenshot({ path: `.impeccable/review/smoke-term${V ? '-' + V.replace(/[^a-z]/g, '') : ''}.png`, clip: { x: 280, y: 40, width: 200, height: 110 } }); await b.close();
