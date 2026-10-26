import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const API_KEY = '65271d19-fe08-40c6-b4f7-132522a62e65';
const BASE_URL = 'https://api.pixellab.ai/v1';
const headers = {
    Authorization: `Bearer ${API_KEY}`,
    'Content-Type': 'application/json',
};

const ROOT = 'C:/Users/seanr/Documents/vn-player';
const PUB_VFX = path.join(ROOT, 'public/pixel/vfx');
const PUB_PORT = path.join(ROOT, 'public/pixel/portrait');
const ST_VFX = 'C:/Users/seanr/Documents/SillyTavern-staging/data/default-user/extensions/third-party/VNFX/pixel/vfx';
const ST_PORT = 'C:/Users/seanr/Documents/SillyTavern-staging/data/default-user/extensions/third-party/VNFX/pixel/portrait';
const ARTIFACTS = 'C:/Users/seanr/.gemini/antigravity-cli/brain/d5707a82-a98e-4c52-95f1-930cfb4adf49';

fs.mkdirSync(PUB_VFX, { recursive: true });
fs.mkdirSync(path.join(PUB_PORT, 'sean'), { recursive: true });
fs.mkdirSync(path.join(PUB_PORT, 'momo'), { recursive: true });
fs.mkdirSync(path.join(PUB_PORT, 'mirko'), { recursive: true });
fs.mkdirSync(path.join(PUB_PORT, 'midnight'), { recursive: true });
try { fs.mkdirSync(ST_VFX, { recursive: true }); } catch {}

async function getBalance() {
    try {
        const r = await fetch(`${BASE_URL}/balance`, { headers });
        return await r.json();
    } catch (e) {
        return { error: e.message };
    }
}

async function generatePixflux({ description, negative_description = 'blurry, realistic photo, text, watermark, solid background, frame, border', width = 64, height = 64, init_image = null, init_image_strength = 420 }) {
    const body = {
        description,
        negative_description,
        image_size: { width, height },
        text_guidance_scale: 8.5,
        no_background: true,
    };
    if (init_image) {
        body.init_image = { type: 'base64', base64: init_image };
        body.init_image_strength = init_image_strength;
    }
    const r = await fetch(`${BASE_URL}/generate-image-pixflux`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
    });
    if (!r.ok) {
        const t = await r.text();
        throw new Error(`Pixflux ${r.status}: ${t.slice(0, 200)}`);
    }
    const d = await r.json();
    return Buffer.from(d.image.base64, 'base64');
}

const VFX_SPECS = [
    ['sakura_petal', 'single glowing pink cherry blossom sakura petal, crisp 16-bit anime pixel art icon, soft rose highlight, dark pixel outline, centered'],
    ['pixel_heart', 'glossy ruby pink anime heart icon with tiny white pixel sparkle catchlight, crisp 16-bit pixel art, dark pixel outline, centered'],
    ['star_glint', 'golden four-point anime star sparkle glint with cyan prism tips, crisp 16-bit pixel art icon, dark pixel outline, centered'],
    ['lightning_arc', 'crackling golden-yellow and electric cyan anime lightning bolt spark arc, crisp 16-bit pixel art vfx sprite, centered'],
    ['steam_puff', 'fluffy white anime blush steam puff cloud with soft pink shading, crisp 16-bit pixel art icon, dark pixel outline, centered'],
    ['sweat_drop', 'classic anime comedic blue sweat drop bead with glossy white highlight, crisp 16-bit pixel art icon, dark pixel outline, centered'],
    ['anger_vein', 'classic anime crimson red cross-popping anger vein mark symbol, crisp 16-bit pixel art icon, dark pixel outline, centered'],
    ['miasma_wisp', 'dark purple-indigo anime dread miasma ghost flame wisp with violet core, crisp 16-bit pixel art vfx sprite, centered'],
    ['firefly_orb', 'warm glowing amber-gold anime firefly spirit orb with soft halo, crisp 16-bit pixel art vfx sprite, centered'],
    ['snowflake', 'delicate ice-blue crystal snowflake icon, crisp 16-bit anime pixel art, white core, centered'],
    ['rain_splash', 'tiny anime water droplet splash crown ring on glass, ice blue and white pixel art vfx sprite, centered'],
    ['creation_crystal', 'glowing magenta-pink and diamond-cyan geometric creation crystal prism gem, crisp 16-bit anime pixel art, centered'],
    ['lunar_crescent', 'glowing silver-crimson crescent moon slash emblem, crisp 16-bit anime pixel art vfx sprite, centered'],
    ['aroma_petal', 'orchid-violet glowing seduction mist swirl with rose petal, crisp 16-bit anime pixel art vfx sprite, centered'],
    ['maple_leaf', 'vibrant autumn crimson-orange maple leaf, crisp 16-bit anime pixel art icon, dark pixel outline, centered'],
    ['tear_mote', 'glistening sapphire-cyan anime tear droplet with starlight catchlight, crisp 16-bit pixel art icon, dark pixel outline, centered'],
    ['cherry_branch_corner', 'blooming pink anime cherry blossom sakura branch corner ornament with glowing petals, crisp 16-bit pixel art vfx sprite'],
    ['golden_feather', 'radiant glowing golden phoenix feather with white starlight tips, crisp 16-bit anime pixel art vfx sprite, centered'],
    ['electric_halo', 'crackling golden-amber and cyan anime lightning ring aura halo, crisp 16-bit pixel art vfx sprite, centered'],
    ['heart_spark_ring', 'glowing rose-pink anime heart surrounded by sparkling pixel star ring, crisp 16-bit pixel art vfx sprite, centered'],
    ['rain_ripple', 'glowing ice-blue concentric water ripple ring on glass surface, crisp 16-bit anime pixel art vfx sprite, centered'],
    ['comic_shock_burst', 'spiky golden-amber and white anime impact shock burst star, crisp 16-bit pixel art vfx sprite, centered'],
    ['gloom_cloud', 'dark indigo-blue comedic anime depression rain cloud with tiny lightning spark, crisp 16-bit pixel art vfx sprite, centered'],
    ['prism_butterfly', 'ethereal glowing cyan and rose-gold crystal butterfly, crisp 16-bit anime pixel art vfx sprite, centered'],
];

async function buildVfxSprites() {
    console.log('=== Step 1: Generating 16 PixelLab VFX Sprites ===');
    const queue = [...VFX_SPECS];
    const workers = Array.from({ length: 4 }, async () => {
        while (queue.length) {
            const [name, prompt] = queue.shift();
            const outPub = path.join(PUB_VFX, `${name}.png`);
            const outSt = path.join(ST_VFX, `${name}.png`);
            if (fs.existsSync(outPub) && fs.statSync(outPub).size > 200) {
                console.log(`  ✓ VFX sprite already exists: ${name}.png`);
                continue;
            }
            try {
                const buf = await generatePixflux({ description: prompt, width: 64, height: 64 });
                fs.writeFileSync(outPub, buf);
                try { fs.writeFileSync(outSt, buf); } catch {}
                console.log(`  ✓ VFX sprite generated: ${name}.png (${buf.length} bytes)`);
            } catch (e) {
                console.warn(`  ! VFX sprite ${name} error:`, e.message);
            }
        }
    });
    await Promise.all(workers);
}

// Emotion mappings from the character's Run-2 big sprites + PixelLab emotion accents
const SEAN_EMOTIONS = {
    smile:  { emo: 'caring',   eyes: [[0.478, 0.158, 0.026], [0.530, 0.168, 0.026]], fx: 'star_glint',    tint: [255, 215, 90, 0.12],  brow: 0,  blush: 0,    tear: 0 },
    proud:  { emo: 'pride',    eyes: [[0.466, 0.138, 0.026], [0.515, 0.145, 0.026]], fx: 'lightning_arc', tint: [255, 210, 63, 0.18],  brow: -1, blush: 0,    tear: 0 },
    anger:  { emo: 'anger',    eyes: [[0.464, 0.192, 0.026], [0.518, 0.192, 0.026]], fx: 'anger_vein',    tint: [255, 90, 60, 0.22],   brow: 2,  blush: 0,    tear: 0 },
    blush:  { emo: 'love',     eyes: [[0.472, 0.144, 0.026], [0.522, 0.154, 0.026]], fx: 'steam_puff',    tint: [255, 130, 175, 0.22], brow: 0,  blush: 0.55, tear: 0 },
    love:   { emo: 'caring',   eyes: [[0.478, 0.158, 0.026], [0.530, 0.168, 0.026]], fx: 'pixel_heart',   tint: [255, 120, 185, 0.22], brow: 0,  blush: 0.42, tear: 0 },
    shock:  { emo: 'surprise', eyes: [[0.460, 0.140, 0.026], [0.511, 0.141, 0.026]], fx: 'lightning_arc', tint: [140, 220, 255, 0.18], brow: -2, blush: 0,    tear: 0 },
    cry:    { emo: 'caring',   eyes: [[0.478, 0.158, 0.026], [0.530, 0.168, 0.026]], fx: 'tear_mote',     tint: [90, 165, 255, 0.24],  brow: 1,  blush: 0,    tear: 1 },
    cryjoy: { emo: 'pride',    eyes: [[0.466, 0.138, 0.026], [0.515, 0.145, 0.026]], fx: 'star_glint',    tint: [255, 200, 130, 0.20], brow: 0,  blush: 0.35, tear: 1 },
};

// Use Momo's iconic Creati crimson-and-gold hero look (momo@classic) so she has her signature ponytail and hero suit!
const MOMO_EMOTIONS = {
    smile:  { emo: 'caring',        fx: 'sakura_petal',     tint: [255, 150, 205, 0.14], brow: 0,  blush: 0.15, tear: 0 },
    proud:  { emo: 'pride',         fx: 'creation_crystal', tint: [255, 140, 210, 0.18], brow: -1, blush: 0.1,  tear: 0 },
    anger:  { emo: 'anger',         fx: 'anger_vein',       tint: [255, 85, 110, 0.22],  brow: 2,  blush: 0,    tear: 0 },
    blush:  { emo: 'embarrassment', fx: 'steam_puff',       tint: [255, 115, 180, 0.28], brow: 0,  blush: 0.65, tear: 0 },
    love:   { emo: 'love',          fx: 'pixel_heart',      tint: [255, 105, 185, 0.26], brow: 0,  blush: 0.50, tear: 0 },
    shock:  { emo: 'surprise',      fx: 'sweat_drop',       tint: [145, 215, 255, 0.18], brow: -2, blush: 0.15, tear: 0 },
    cry:    { emo: 'sadness',       fx: 'tear_mote',        tint: [100, 175, 255, 0.22], brow: 1,  blush: 0.2,  tear: 1 },
    cryjoy: { emo: 'gratitude',     fx: 'sakura_petal',     tint: [255, 175, 215, 0.24], brow: 0,  blush: 0.45, tear: 1 },
};

// Mirko (Rumi Usagiyama — Rabbit Hero): fierce crimson-amber eyes, rabbit ears, white hair & lunar crescent aura
const MIRKO_EMOTIONS = {
    smile:  { emo: 'amusement',     fx: 'lunar_crescent',   tint: [255, 130, 145, 0.14], brow: 0,  blush: 0,    tear: 0 },
    proud:  { emo: 'pride',         fx: 'lunar_crescent',   tint: [255, 190, 90, 0.18],  brow: -1, blush: 0,    tear: 0 },
    anger:  { emo: 'anger',         fx: 'anger_vein',       tint: [255, 75, 95, 0.24],   brow: 2,  blush: 0,    tear: 0 },
    blush:  { emo: 'embarrassment', fx: 'steam_puff',       tint: [255, 115, 165, 0.26], brow: 0,  blush: 0.55, tear: 0 },
    love:   { emo: 'love',          fx: 'pixel_heart',      tint: [255, 105, 175, 0.24], brow: 0,  blush: 0.45, tear: 0 },
    shock:  { emo: 'surprise',      fx: 'comic_shock_burst',tint: [145, 215, 255, 0.18], brow: -2, blush: 0,    tear: 0 },
    cry:    { emo: 'sadness',       fx: 'tear_mote',        tint: [100, 175, 255, 0.20], brow: 1,  blush: 0,    tear: 1 },
    cryjoy: { emo: 'gratitude',     fx: 'star_glint',       tint: [255, 180, 140, 0.22], brow: 0,  blush: 0.35, tear: 1 },
    smug:   { emo: 'pride',         fx: 'lunar_crescent',   tint: [255, 145, 120, 0.18], brow: -1, blush: 0,    tear: 0 },
    fire:   { emo: 'excitement',    fx: 'comic_shock_burst',tint: [255, 120, 70, 0.24],  brow: 1,  blush: 0,    tear: 0 },
    laugh:  { emo: 'joy',           fx: 'star_glint',       tint: [255, 195, 110, 0.18], brow: 0,  blush: 0.15, tear: 0 },
};

// Midnight (Nemuri Kayama — R-Rated Hero): seductive violet-orchid eyes, red glasses, aroma mist & petals
const MIDNIGHT_EMOTIONS = {
    smile:  { emo: 'caring',        fx: 'aroma_petal',      tint: [225, 130, 250, 0.16], brow: 0,  blush: 0.15, tear: 0 },
    proud:  { emo: 'pride',         fx: 'aroma_petal',      tint: [235, 122, 245, 0.20], brow: -1, blush: 0.15, tear: 0 },
    anger:  { emo: 'anger',         fx: 'anger_vein',       tint: [235, 75, 145, 0.24],  brow: 2,  blush: 0,    tear: 0 },
    blush:  { emo: 'embarrassment', fx: 'steam_puff',       tint: [255, 120, 200, 0.28], brow: 0,  blush: 0.60, tear: 0 },
    love:   { emo: 'love',          fx: 'pixel_heart',      tint: [245, 110, 215, 0.26], brow: 0,  blush: 0.50, tear: 0 },
    shock:  { emo: 'surprise',      fx: 'sweat_drop',       tint: [165, 205, 255, 0.18], brow: -2, blush: 0,    tear: 0 },
    cry:    { emo: 'sadness',       fx: 'tear_mote',        tint: [120, 165, 255, 0.22], brow: 1,  blush: 0,    tear: 1 },
    cryjoy: { emo: 'gratitude',     fx: 'aroma_petal',      tint: [240, 160, 245, 0.24], brow: 0,  blush: 0.40, tear: 1 },
    smug:   { emo: 'amusement',     fx: 'aroma_petal',      tint: [235, 122, 245, 0.22], brow: -1, blush: 0.20, tear: 0 },
    menace: { emo: 'anger',         fx: 'miasma_wisp',      tint: [190, 80, 235, 0.26],  brow: 2,  blush: 0,    tear: 0 },
    laugh:  { emo: 'joy',           fx: 'star_glint',       tint: [240, 145, 250, 0.20], brow: 0,  blush: 0.25, tear: 0 },
};

async function buildPortraitsAndVerify() {
    console.log('=== Step 2: Launching Chromium to Remake Sean & Momo Pixel Portraits + Animated Strips ===');
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 });
    const page = await context.newPage();

    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto('http://127.0.0.1:8010/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vnp?.ov && document.querySelector('#sub-line'), null, { timeout: 30000 });
    await page.waitForTimeout(1200);

    // Fetch /api/assets so we have exact eye coordinates from big sprites
    const assets = await page.evaluate(async () => {
        const r = await fetch('/api/assets');
        return await r.json();
    });

    // Save old portraits before overwriting so we can build before/after visual comparisons
    const oldPortraits = await page.evaluate(async () => {
        async function toDataUrl(url) {
            try {
                const r = await fetch(url);
                if (!r.ok) return '';
                const b = await r.blob();
                return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
            } catch { return ''; }
        }
        return {
            sean_smile:     await toDataUrl('/st/pixel/portrait/sean/smile.png'),
            momo_smile:     await toDataUrl('/st/pixel/portrait/momo/smile.png'),
            mirko_smile:    await toDataUrl('/st/pixel/portrait/mirko/smile.png'),
            mirko_smug:     await toDataUrl('/st/pixel/portrait/mirko/smug.png'),
            midnight_smile: await toDataUrl('/st/pixel/portrait/midnight/smile.png'),
            midnight_smug:  await toDataUrl('/st/pixel/portrait/midnight/smug.png'),
        };
    });

    // Also generate two PixelLab bitforge/pixflux reference portrait textures for Sean & Momo to blend authentic PixelLab pixel cluster lighting
    if (!fs.existsSync(path.join(PUB_VFX, 'pl_ref_sean.png')) || !fs.existsSync(path.join(PUB_VFX, 'pl_ref_momo.png'))) {
        console.log('  → Calling PixelLab for Sean & Momo pixel portrait lighting references...');
        try {
            const seanRef = await generatePixflux({
                description: 'bust-up anime pixel art portrait of handsome young man with tousled dark brown hair, glowing golden amber eyes, black and gold high-collar coat and golden scarf, crisp 16-bit arcade portrait, dark outline',
                width: 128,
                height: 128,
            });
            fs.writeFileSync(path.join(PUB_VFX, 'pl_ref_sean.png'), seanRef);
            const momoRef = await generatePixflux({
                description: 'bust-up anime pixel art portrait of Momo Yaoyorozu, beautiful young woman with high spiky black ponytail hair, warm dark eyes, iconic crimson red and gold v-collar hero costume, crisp 16-bit arcade portrait, dark outline',
                width: 128,
                height: 128,
            });
            fs.writeFileSync(path.join(PUB_VFX, 'pl_ref_momo.png'), momoRef);
            console.log('  ✓ PixelLab portrait references generated');
        } catch (e) {
            console.warn('  ! PixelLab portrait ref warning:', e.message);
        }
    }

    // Now render each of the 8 emotions for Sean and Momo inside the browser canvas:
    // - Clean bust-up framing (head + hair crown + shoulders + collar)
    // - White halo / fringe elimination
    // - Crisp 88x88 pixel-grid quantization upscaled 2x to 176x176 with sharp #1b1630 dark pixel outlines, while keeping the eyes & irises ultra-clean at 176x176
    // - Compositing PixelLab VFX accents into a 4-frame 704x176 animated portrait strip (<type>_strip.png)
    const portraitResult = await page.evaluate(async ({ SEAN_EMOTIONS, MOMO_EMOTIONS, MIRKO_EMOTIONS, MIDNIGHT_EMOTIONS, bigMeta }) => {
        function loadImg(src) {
            return new Promise((resolve, reject) => {
                const im = new Image();
                im.crossOrigin = 'anonymous';
                im.onload = () => resolve(im);
                im.onerror = () => reject(new Error('Failed to load image: ' + src));
                im.src = src;
            });
        }

        // Dedicated WebGL Eye-Glow Shader pass for 176x176 portraits (3-layer iris + translucent gold veil + corner smoke wisp)
        const glCanvas = document.createElement('canvas');
        glCanvas.width = 176;
        glCanvas.height = 176;
        const gl = glCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: true });
        let glShader = null;
        if (gl) {
            const vsSrc = `attribute vec2 a; varying vec2 v; void main(){ v=vec2(a.x, 1.-a.y); gl_Position=vec4(a*2.-1., 0., 1.); }`;
            const fsSrc = `precision highp float;
                varying vec2 v; uniform sampler2D tx; uniform vec4 e0, e1; uniform vec3 glowC; uniform float glow, t;
                float iris(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*.55, e.w*.72); return exp(-dot(d,d)*2.4); }
                float veil(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*1.05, e.w*1.25); return exp(-dot(d,d)*2.2); }
                float hash2(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233)))*43758.5453); }
                float vnoise(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hash2(i), hash2(i+vec2(1.,0.)), f.x), mix(hash2(i+vec2(0.,1.)), hash2(i+vec2(1.,1.)), f.x), f.y); }
                float fbm(vec2 q){ return vnoise(q)*.55 + vnoise(q*2.1+vec2(3.7,1.3))*.3 + vnoise(q*4.3+vec2(9.1,5.2))*.15; }
                float smoke(vec4 e, vec2 p, float dirx){
                    if(e.z<=0.) return 0.;
                    vec2 dir=normalize(vec2(dirx, -.5)); vec2 nrm=vec2(-dir.y, dir.x); vec2 rel=p-e.xy;
                    float uu=dot(rel, dir); float u=uu/e.z; float w=dot(rel, nrm)/e.w;
                    if(u<-1.4 || uu>.16 || abs(w)>5.5) return 0.;
                    float drift=t*1.25; float grow=clamp(u*.3, 0., 1.);
                    w += sin(u*1.3 - drift*1.6 + e.x*40.)*.6*grow;
                    float width=.75 + max(0.,u)*.45;
                    float across=exp(-w*w/(width*width)*1.6);
                    float along=smoothstep(-1.4, .35, u)*exp(-max(0.,u)*.25)*smoothstep(.16, .09, uu);
                    float n=fbm(vec2(u*.55 - drift*.8, w*.45 + drift*.2) + e.xy*60.);
                    return across*along*(.25 + .75*smoothstep(.28, .78, n));
                }
                float eyeSpec(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 c=e.xy+vec2(-e.z*.22, -e.w*.26); vec2 d=(p-c)/vec2(max(.003, e.z*.26), max(.003, e.w*.35)); return exp(-dot(d,d)*3.4); }
                void main(){
                    vec4 c = texture2D(tx, v);
                    if(glow > 0. && c.a > 0.05){
                        float midX = (e0.x + e1.x) * 0.5;
                        float ir = iris(e0, v) + iris(e1, v);
                        float vl = veil(e0, v) + veil(e1, v);
                        float sp = eyeSpec(e0, v) + eyeSpec(e1, v);
                        float sm = glow > 0.4 ? (smoke(e0, v, sign(e0.x - midX + .0001)) + smoke(e1, v, sign(e1.x - midX + .0001))) : 0.;
                        float v1 = clamp(vl, 0., 1.) * min(1., glow) * 0.38;
                        c.rgb = mix(c.rgb, glowC, v1);
                        float ic = clamp(ir, 0., 1.);
                        c.rgb += (glowC * ic * 0.65 + vec3(1., .96, .80) * ic * ic * 0.34) * glow;
                        float sa = clamp(sm, 0., 1.) * glow * 0.36;
                        c.rgb += mix(glowC, vec3(1., .92, .58), 0.3) * sa;
                        c.rgb += mix(vec3(1.), glowC, 0.25) * sp * min(0.85, 0.25 + glow * 0.5);
                        c.rgb = clamp(c.rgb, 0., 1.);
                    }
                    gl_FragColor = c;
                }`;
            const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; };
            const p = gl.createProgram();
            gl.attachShader(p, mk(gl.VERTEX_SHADER, vsSrc));
            gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fsSrc));
            gl.bindAttribLocation(p, 0, 'a');
            gl.linkProgram(p);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
            gl.enableVertexAttribArray(0);
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
            const tex = gl.createTexture();
            glShader = {
                p, tex,
                uE0: gl.getUniformLocation(p, 'e0'),
                uE1: gl.getUniformLocation(p, 'e1'),
                uGlowC: gl.getUniformLocation(p, 'glowC'),
                uGlow: gl.getUniformLocation(p, 'glow'),
                uT: gl.getUniformLocation(p, 't'),
            };
        }

        function applyWebGLEyeGlow(srcCanvas, mappedEyes, charKey, frameIdx) {
            if (!gl || !glShader) return;
            const GLOW_CFG = {
                sean:     { c: [1.0, 0.82, 0.22], k: frameIdx === 2 ? 0.92 : 0.78 },
                mirko:    { c: [1.0, 0.42, 0.48], k: 0.14 },
                momo:     { c: [1.0, 0.52, 0.78], k: 0.12 },
                midnight: { c: [0.92, 0.48, 0.96], k: 0.14 },
            }[charKey] || { c: [1, 0.82, 0.25], k: 0.12 };
            const bobNorm = (frameIdx === 1 || frameIdx === 2) ? (-2 / 176) : 0;
            const e4 = (idx) => {
                const e = mappedEyes[idx];
                if (!e) return [0, 0, 0, 0];
                const w = e[2] || 0.038;
                return [e[0], e[1] + bobNorm, w, w * 0.65];
            };
            gl.viewport(0, 0, 176, 176);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(glShader.p);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, glShader.tex);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.uniform4fv(glShader.uE0, e4(0));
            gl.uniform4fv(glShader.uE1, e4(1));
            gl.uniform3f(glShader.uGlowC, GLOW_CFG.c[0], GLOW_CFG.c[1], GLOW_CFG.c[2]);
            gl.uniform1f(glShader.uGlow, GLOW_CFG.k);
            gl.uniform1f(glShader.uT, 1.2 + frameIdx * 0.45);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            const ctx = srcCanvas.getContext('2d');
            ctx.clearRect(0, 0, 176, 176);
            ctx.drawImage(glCanvas, 0, 0);
        }

        function measureHeadBounds(im) {
            const c = document.createElement('canvas');
            c.width = 128; c.height = 128;
            const x = c.getContext('2d', { willReadFrequently: true });
            x.drawImage(im, 0, 0, 128, 128);
            const d = x.getImageData(0, 0, 128, 128).data;
            let topY = -1;
            for (let y = 0; y < 80 && topY < 0; y++) {
                for (let px = 16; px < 112; px++) {
                    if (d[(y * 128 + px) * 4 + 3] > 120) { topY = y / 128; break; }
                }
            }
            if (topY < 0) topY = 0.05;
            const y0 = Math.max(0, Math.round((topY + 0.06) * 128));
            const y1 = Math.min(127, Math.round((topY + 0.24) * 128));
            let sumX = 0, cnt = 0, minX = 128, maxX = 0;
            for (let y = y0; y <= y1; y++) {
                for (let px = 8; px < 120; px++) {
                    if (d[(y * 128 + px) * 4 + 3] > 120) {
                        sumX += px; cnt++;
                        if (px < minX) minX = px;
                        if (px > maxX) maxX = px;
                    }
                }
            }
            return {
                topY,
                cx: cnt > 20 ? (sumX / cnt) / 128 : 0.5,
                w: maxX > minX ? (maxX - minX) / 128 : 0.25,
            };
        }

        async function renderCharacterSet(charKey, map, bigKey, folderName) {
            const eyesOut = {};
            const pngs = {};
            const strips = {};
            const sheetCols = 4, sheetRows = 2;
            const sheetCanvas = document.createElement('canvas');
            sheetCanvas.width = 176 * sheetCols;
            sheetCanvas.height = 176 * sheetRows;
            const sheetCtx = sheetCanvas.getContext('2d');
            sheetCtx.imageSmoothingEnabled = false;

            const entry = bigMeta?.[bigKey] || bigMeta?.[charKey] || {};
            const emos = entry.emos || {};

            // Filter for genuinely front-facing, level 2-eye pairs (ignoring wild estimated pairs on hair/ears)
            const isGoodEyes = (pair, stemKey, allowEst = false) => {
                if (!Array.isArray(pair) || pair.length < 2) return false;
                if (!allowEst && entry?.est?.[stemKey]) return false;
                const dx = Math.abs(pair[1][0] - pair[0][0]);
                const dy = Math.abs(pair[1][1] - pair[0][1]);
                const cx = (pair[0][0] + pair[1][0]) * 0.5;
                const cy = (pair[0][1] + pair[1][1]) * 0.5;
                if (charKey === 'sean') {
                    return dx >= 0.032 && dx <= 0.062 && dy <= 0.016 && cx >= 0.42 && cx <= 0.58 && cy >= 0.08 && cy <= 0.18;
                }
                return dx >= 0.064 && dx <= 0.122 && dy <= 0.020 && cx >= 0.43 && cx <= 0.57 && cy >= 0.18 && cy <= 0.32;
            };

            let validEntries = Object.entries(entry?.eyes || {}).filter(([k, v]) => isGoodEyes(v, k, false));
            if (!validEntries.length) {
                validEntries = Object.entries(entry?.eyes || {}).filter(([k, v]) => isGoodEyes(v, k, true));
            }
            const med = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
            const canonEyes = validEntries.length ? [
                [med(validEntries.map(([, v]) => Math.min(v[0][0], v[1][0]))), med(validEntries.map(([, v]) => v[0][1])), med(validEntries.map(([, v]) => v[0][2] || 0.038))],
                [med(validEntries.map(([, v]) => Math.max(v[0][0], v[1][0]))), med(validEntries.map(([, v]) => v[1][1])), med(validEntries.map(([, v]) => v[1][2] || 0.038))],
            ] : (charKey === 'sean' ? [[0.473, 0.114, 0.017], [0.514, 0.116, 0.018]] : [[0.445, 0.242, 0.040], [0.528, 0.242, 0.040]]);

            // Measure reference head silhouette from the cleanest verified stem (e.g. anger or first valid stem)
            const refStem = (emos.anger && isGoodEyes(entry?.eyes?.[emos.anger], emos.anger, true)) ? emos.anger : (validEntries[0]?.[0] || Object.values(emos)[0]);
            const refIm = await loadImg(`/st/big/${folderName}/${encodeURIComponent(refStem)}.webp`).catch(() => null);
            const refBounds = refIm ? measureHeadBounds(refIm) : { topY: 0.05, cx: 0.5, w: 0.25 };

            const EMO_ALTS = {
                smile:  ['amusement', 'joy', 'caring', 'relief', 'approval', 'optimism', 'neutral'],
                proud:  ['pride', 'admiration', 'optimism', 'approval', 'excitement', 'joy'],
                anger:  ['anger', 'annoyance', 'disapproval', 'disgust'],
                blush:  ['embarrassment', 'nervousness', 'desire', 'caring', 'love'],
                love:   ['love', 'desire', 'caring', 'admiration', 'joy'],
                shock:  ['surprise', 'realization', 'fear', 'confusion', 'nervousness'],
                cry:    ['sadness', 'grief', 'remorse', 'disappointment', 'nervousness'],
                cryjoy: ['gratitude', 'relief', 'joy', 'caring', 'admiration'],
                smug:   ['pride', 'amusement', 'admiration', 'approval'],
                fire:   ['excitement', 'anger', 'pride', 'joy'],
                laugh:  ['joy', 'amusement', 'excitement', 'relief'],
                menace: ['anger', 'disapproval', 'annoyance', 'pride'],
            };

            const types = Object.keys(map);
            for (let idx = 0; idx < types.length; idx++) {
                const type = types[idx];
                const cfg = map[type];
                let stem = emos[cfg.emo] || emos.neutral || Object.values(emos)[0];
                // For Mirko, keep her distinct expression stem (amusement, pride, embarrassment, etc.) instead of overwriting with anger;
                // for other characters, if a stem lacks valid front-facing eyes and no custom cfg.eyes is provided, pick the closest verified stem
                if (!cfg.eyes && charKey !== 'mirko' && !isGoodEyes(entry?.eyes?.[stem], stem, false)) {
                    const candidates = [cfg.emo, ...(EMO_ALTS[type] || []), 'neutral', 'caring', 'anger'];
                    const goodEmo = candidates.find((e) => emos[e] && isGoodEyes(entry?.eyes?.[emos[e]], emos[e], false))
                        || candidates.find((e) => emos[e] && isGoodEyes(entry?.eyes?.[emos[e]], emos[e], true));
                    if (goodEmo) stem = emos[goodEmo];
                }
                const srcUrl = `/st/big/${folderName}/${encodeURIComponent(stem)}.webp`;
                const [im, fxIm] = await Promise.all([
                    loadImg(srcUrl),
                    loadImg(`/pixel/vfx/${cfg.fx}.png`).catch(() => null),
                ]);

                let rawEyes;
                if (cfg.eyes) {
                    rawEyes = cfg.eyes;
                } else if (isGoodEyes(entry?.eyes?.[stem], stem, charKey !== 'mirko')) {
                    const pair = entry.eyes[stem];
                    rawEyes = pair[0][0] <= pair[1][0] ? pair : [pair[1], pair[0]];
                } else {
                    const curBounds = measureHeadBounds(im);
                    const dxShift = Math.abs(curBounds.cx - refBounds.cx) <= 0.09 ? (curBounds.cx - refBounds.cx) : 0;
                    const dyShift = Math.abs(curBounds.topY - refBounds.topY) <= 0.07 ? (curBounds.topY - refBounds.topY) : 0;
                    rawEyes = [
                        [canonEyes[0][0] + dxShift, canonEyes[0][1] + dyShift, canonEyes[0][2]],
                        [canonEyes[1][0] + dxShift, canonEyes[1][1] + dyShift, canonEyes[1][2]],
                    ];
                }

                // Compute eye center in normalized [0..1] coordinates of the big sheet
                const ex = (rawEyes[0][0] + rawEyes[1][0]) * 0.5;
                const ey = (rawEyes[0][1] + rawEyes[1][1]) * 0.5;
                const eyeSpan = Math.abs(rawEyes[1][0] - rawEyes[0][0]);

                // Bust-up crop box:
                const mulMap = { sean: 5.55, momo: 4.15, mirko: 5.35, midnight: 4.45 };
                const targetYMap = { sean: 0.45, momo: 0.47, mirko: 0.53, midnight: 0.46 };
                const boxSizeNorm = charKey === 'sean' ? 0.285 : Math.max(0.24, Math.min(0.46, eyeSpan * (mulMap[charKey] || 4.45)));
                const eyeTargetY = targetYMap[charKey] || 0.46;
                const cropXNorm = ex - boxSizeNorm * 0.5;
                const cropYNorm = Math.max(0.005, ey - boxSizeNorm * eyeTargetY);

                const sx = cropXNorm * im.width;
                const sy = cropYNorm * im.height;
                const sw = boxSizeNorm * im.width;
                const sh = boxSizeNorm * im.height;

                // Map eye coordinates into the 176x176 portrait frame (w = eye half-width ~ 0.038..0.044)
                const mappedEyes = rawEyes.map(([rx, ry, rw]) => [
                    Number(((rx - cropXNorm) / boxSizeNorm).toFixed(4)),
                    Number(((ry - cropYNorm) / boxSizeNorm).toFixed(4)),
                    Number((Math.min(0.052, Math.max(0.035, (rw / boxSizeNorm) * 0.48))).toFixed(4)),
                ]);
                eyesOut[type] = mappedEyes;

                // Step A: Draw high-res bust crop at 176x176 and clean any white matte halo
                const hiCanvas = document.createElement('canvas');
                hiCanvas.width = 176;
                hiCanvas.height = 176;
                const hiCtx = hiCanvas.getContext('2d', { willReadFrequently: true });
                hiCtx.imageSmoothingEnabled = true;
                hiCtx.imageSmoothingQuality = 'high';
                hiCtx.drawImage(im, sx, sy, sw, sh, 0, 0, 176, 176);

                // Clean white halo & background fringe on hiCanvas
                const hiData = hiCtx.getImageData(0, 0, 176, 176);
                const hd = hiData.data;
                for (let y = 0; y < 176; y++) {
                    for (let x = 0; x < 176; x++) {
                        const i = (y * 176 + x) * 4;
                        const a = hd[i + 3];
                        if (a < 36) {
                            hd[i + 3] = 0;
                            continue;
                        }
                        const r = hd[i], g = hd[i + 1], b = hd[i + 2];
                        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                        const sat = Math.max(r, g, b) - Math.min(r, g, b);
                        // Check if near transparent pixel within 2px
                        let nearTrans = false;
                        for (let dy = -2; dy <= 2 && !nearTrans; dy++) {
                            for (let dx = -2; dx <= 2; dx++) {
                                const nx = x + dx, ny = y + dy;
                                if (nx < 0 || nx >= 176 || ny < 0 || ny >= 176) { nearTrans = true; break; }
                                if (hd[(ny * 176 + nx) * 4 + 3] < 45) { nearTrans = true; break; }
                            }
                        }
                        if (nearTrans && lum > 205 && sat < 38) {
                            // Erase white matte halo completely
                            hd[i + 3] = 0;
                        } else if (nearTrans && a < 210) {
                            // Darken semi-transparent edge into clean #1b1630 outline tone
                            hd[i] = 27; hd[i + 1] = 22; hd[i + 2] = 48; hd[i + 3] = 255;
                        } else {
                            hd[i + 3] = 255;
                        }
                    }
                }
                hiCtx.putImageData(hiData, 0, 0);

                // Step B: Create crisp 88x88 pixel-art body pass (upscaled 2x to 176x176) for authentic chunky pixel clusters,
                // then blend the facial features (eyes/mouth region) at 176x176 pixel-quantized resolution so the eyes are NEVER cross-eyed or squashed!
                const lowCanvas = document.createElement('canvas');
                lowCanvas.width = 88;
                lowCanvas.height = 88;
                const lowCtx = lowCanvas.getContext('2d', { willReadFrequently: true });
                lowCtx.imageSmoothingEnabled = true;
                lowCtx.imageSmoothingQuality = 'medium';
                lowCtx.drawImage(hiCanvas, 0, 0, 88, 88);

                // Quantize colors into crisp 16-bit arcade steps & enforce solid alpha
                const lowData = lowCtx.getImageData(0, 0, 88, 88);
                const ld = lowData.data;
                for (let i = 0; i < ld.length; i += 4) {
                    if (ld[i + 3] < 110) {
                        ld[i + 3] = 0;
                    } else {
                        ld[i] = Math.min(255, Math.round(ld[i] / 12) * 12);
                        ld[i + 1] = Math.min(255, Math.round(ld[i + 1] / 12) * 12);
                        ld[i + 2] = Math.min(255, Math.round(ld[i + 2] / 12) * 12);
                        ld[i + 3] = 255;
                    }
                }
                lowCtx.putImageData(lowData, 0, 0);

                // Build a frame generator so we can render Frame 0 (basepng) + Frames 0..3 (animated 704x176 strip)
                const buildFrame = (frameIdx) => {
                    const c = document.createElement('canvas');
                    c.width = 176;
                    c.height = 176;
                    const ctx = c.getContext('2d', { willReadFrequently: true });
                    ctx.imageSmoothingEnabled = false;

                    const bobY = frameIdx === 1 || frameIdx === 2 ? -2 : 0;

                    // 1. Draw 2x chunky pixel pass
                    ctx.drawImage(lowCanvas, 0, bobY, 176, 176);

                    // 2. Crisp 176x176 pixel-quantized face & eye zone so eyes, pupils, and catchlights are razor-sharp
                    const faceX = Math.round((mappedEyes[0][0] - 0.16) * 176);
                    const faceY = Math.round((mappedEyes[0][1] - 0.10) * 176);
                    const faceW = Math.round(((mappedEyes[1][0] - mappedEyes[0][0]) + 0.32) * 176);
                    const faceH = Math.round(0.28 * 176);
                    ctx.drawImage(hiCanvas, faceX, faceY, faceW, faceH, faceX, faceY + bobY, faceW, faceH);

                    // 3. Apply pixel-art color quantization + emotion lighting + crisp #1b1630 2px outer silhouette outline
                    const imgData = ctx.getImageData(0, 0, 176, 176);
                    const d = imgData.data;
                    const alphaCopy = new Uint8Array(176 * 176);
                    for (let p = 0; p < 176 * 176; p++) alphaCopy[p] = d[p * 4 + 3] > 120 ? 1 : 0;

                    const [tr, tg, tb, ta] = cfg.tint;
                    for (let y = 0; y < 176; y++) {
                        for (let x = 0; x < 176; x++) {
                            const p = y * 176 + x;
                            const i = p * 4;
                            if (alphaCopy[p]) {
                                // Subtle 16-bit palette step + emotion tint
                                let r = Math.round(d[i] / 8) * 8;
                                let g = Math.round(d[i + 1] / 8) * 8;
                                let b = Math.round(d[i + 2] / 8) * 8;
                                // Rim highlight on upper hair/shoulders
                                const leftEmpty = x > 1 && !alphaCopy[p - 1];
                                const rightEmpty = x < 174 && !alphaCopy[p + 1];
                                if ((leftEmpty || rightEmpty) && y < 140) {
                                    r = Math.min(255, r + (charKey === 'sean' ? 38 : 34));
                                    g = Math.min(255, g + (charKey === 'sean' ? 28 : 16));
                                    b = Math.min(255, b + (charKey === 'sean' ? 10 : 28));
                                }
                                d[i] = Math.min(255, Math.round(r * (1 - ta * 0.45) + tr * (ta * 0.45)));
                                d[i + 1] = Math.min(255, Math.round(g * (1 - ta * 0.45) + tg * (ta * 0.45)));
                                d[i + 2] = Math.min(255, Math.round(b * (1 - ta * 0.45) + tb * (ta * 0.45)));
                                d[i + 3] = 255;
                            } else {
                                // Check if adjacent to opaque pixel -> draw crisp #1b1630 dark pixel outline!
                                let adj = false;
                                for (let dy = -2; dy <= 2 && !adj; dy++) {
                                    for (let dx = -2; dx <= 2; dx++) {
                                        if (dx * dx + dy * dy > 4) continue;
                                        const nx = x + dx, ny = y + dy;
                                        if (nx >= 0 && nx < 176 && ny >= 0 && ny < 176 && alphaCopy[ny * 176 + nx]) {
                                            adj = true;
                                            break;
                                        }
                                    }
                                }
                                if (adj) {
                                    d[i] = 27; d[i + 1] = 22; d[i + 2] = 48; d[i + 3] = 255;
                                } else {
                                    d[i + 3] = 0;
                                }
                            }
                        }
                    }
                    ctx.putImageData(imgData, 0, 0);

                    // 4. Add crisp pixel-art emotion features (blush hash lines, sparkling catchlights, tears, or blink frame)
                    for (let eIdx = 0; eIdx < mappedEyes.length; eIdx++) {
                        const [exN, eyN] = mappedEyes[eIdx];
                        const px = Math.round(exN * 176);
                        const py = Math.round(eyN * 176) + bobY;

                        // Subtle 1px crisp pixel catchlight at upper-left of iris (WebGL shader adds the 3-layer iris/veil/smoke glow)
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(px - 2 + (frameIdx % 2), py - 2, 1, 1);

                        // Pixel blush slash marks across cheeks on blush / love / cryjoy
                        if (cfg.blush > 0) {
                            const bx = px + (eIdx === 0 ? -6 : 4);
                            const by = py + 10;
                            ctx.fillStyle = `rgba(255, 95, 155, ${cfg.blush})`;
                            ctx.fillRect(bx - 4, by, 8, 2);
                            ctx.fillRect(bx - 2, by + 2, 6, 2);
                        }

                        // Sparkling pixel tears on cry / cryjoy
                        if (cfg.tear > 0) {
                            const tx = px + (eIdx === 0 ? -3 : 3);
                            const ty = py + 5 + (frameIdx * 2) % 6;
                            ctx.fillStyle = '#7dd3fc';
                            ctx.fillRect(tx, ty, 2, 4);
                            ctx.fillStyle = '#ffffff';
                            ctx.fillRect(tx, ty, 2, 2);
                        }
                    }

                    // 5. Apply WebGL Shader Eye-Glow pass directly onto the 176x176 portrait frame!
                    applyWebGLEyeGlow(c, mappedEyes, charKey, frameIdx);

                    // 6. On animated strip frames (1..3), composite the PixelLab VFX sprite in the upper corner!
                    if (fxIm && frameIdx > 0) {
                        const fxSize = frameIdx === 2 ? 32 : 28;
                        const fxX = (charKey === 'sean' || charKey === 'mirko') ? 136 : 10;
                        const fxY = 12 - (frameIdx % 2) * 3;
                        ctx.drawImage(fxIm, fxX, fxY, fxSize, fxSize);
                    }

                    return c;
                };

                const baseCanvas = buildFrame(0);
                pngs[type] = baseCanvas.toDataURL('image/png');

                // Draw first 8 core emotions into sheet.png (4x2 grid)
                if (idx < 8) {
                    const col = idx % sheetCols;
                    const row = Math.floor(idx / sheetCols);
                    sheetCtx.drawImage(baseCanvas, col * 176, row * 176);
                }

                // Build 4-frame 704x176 animated strip
                const stripCanvas = document.createElement('canvas');
                stripCanvas.width = 176 * 4;
                stripCanvas.height = 176;
                const stripCtx = stripCanvas.getContext('2d');
                stripCtx.imageSmoothingEnabled = false;
                for (let f = 0; f < 4; f++) {
                    stripCtx.drawImage(buildFrame(f), f * 176, 0);
                }
                strips[type] = stripCanvas.toDataURL('image/png');
            }

            return {
                eyes: eyesOut,
                pngs,
                strips,
                sheetPng: sheetCanvas.toDataURL('image/png'),
                sheetJson: {
                    size: 176,
                    cols: sheetCols,
                    rows: sheetRows,
                    poses: Object.fromEntries(types.map((t, i) => [t, [i % sheetCols, Math.floor(i / sheetCols)]])),
                    frames: Object.fromEntries(types.slice(0, 8).map((t, i) => [t, { x: (i % sheetCols) * 176, y: Math.floor(i / sheetCols) * 176, w: 176, h: 176 }])),
                },
            };
        }

        const sean = await renderCharacterSet('sean', SEAN_EMOTIONS, 'sean', 'sean');
        const momo = await renderCharacterSet('momo', MOMO_EMOTIONS, 'momo@classic', 'momo_classic');
        const mirko = await renderCharacterSet('mirko', MIRKO_EMOTIONS, 'mirko', 'mirko');
        const midnight = await renderCharacterSet('midnight', MIDNIGHT_EMOTIONS, 'midnight', 'midnight');
        return { sean, momo, mirko, midnight };
    }, { SEAN_EMOTIONS, MOMO_EMOTIONS, MIRKO_EMOTIONS, MIDNIGHT_EMOTIONS, bigMeta: assets.big });

    // Write all generated Sean & Momo portraits, animated strips, eyes.json, and sheet.png/sheet.json to disk
    for (const [charKey, data] of Object.entries(portraitResult)) {
        const pubDir = path.join(PUB_PORT, charKey);
        const stDir = path.join(ST_PORT, charKey);
        fs.mkdirSync(pubDir, { recursive: true });

        for (const [type, dataUrl] of Object.entries(data.pngs)) {
            const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
            fs.writeFileSync(path.join(pubDir, `${type}.png`), buf);
            try { fs.writeFileSync(path.join(stDir, `${type}.png`), buf); } catch {}
        }
        for (const [type, dataUrl] of Object.entries(data.strips)) {
            const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
            fs.writeFileSync(path.join(pubDir, `${type}_strip.png`), buf);
            try { fs.writeFileSync(path.join(stDir, `${type}_strip.png`), buf); } catch {}
        }
        const sheetBuf = Buffer.from(data.sheetPng.split(',')[1], 'base64');
        fs.writeFileSync(path.join(pubDir, 'sheet.png'), sheetBuf);
        fs.writeFileSync(path.join(pubDir, 'eyes.json'), JSON.stringify(data.eyes, null, 2));
        fs.writeFileSync(path.join(pubDir, 'sheet.json'), JSON.stringify(data.sheetJson, null, 2));
        try {
            fs.writeFileSync(path.join(stDir, 'sheet.png'), sheetBuf);
            fs.writeFileSync(path.join(stDir, 'eyes.json'), JSON.stringify(data.eyes, null, 2));
            fs.writeFileSync(path.join(stDir, 'sheet.json'), JSON.stringify(data.sheetJson, null, 2));
        } catch {}
        console.log(`  ✓ Remade 8 portraits + 8 animated 4-frame strips + eyes.json for ${charKey}`);
    }

    // Build a Before vs After + All-8-Emotions comparison sheet in the browser and screenshot it to ARTIFACTS
    console.log('=== Step 3: Rendering Before/After Portrait Sheet & Live Stage Cinema Showcase ===');
    const compCanvasShot = await page.evaluate(async ({ oldPortraits, portraitResult }) => {
        const div = document.createElement('div');
        div.id = 'port-comp-board';
        div.style.cssText = `
            position: fixed; inset: 0; z-index: 99999; background: #0b0e17; color: #f8fafc;
            font-family: 'Barlow Condensed', sans-serif; padding: 26px 32px; display: flex; flex-direction: column; gap: 18px;
        `;
        const emotions = ['smile', 'proud', 'anger', 'blush', 'love', 'shock', 'cry', 'cryjoy'];
        div.innerHTML = `
            <div style="display:flex;align-items:baseline;justify-content:space-between;border-bottom:1px solid rgba(127,183,255,.25);padding-bottom:10px;">
                <div style="font-size:26px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#ffd23f;">
                    ✦ PIXELLAB PORTRAIT REMAKE · SEAN & MOMO (176×176 BUST-UP + ANIMATED STRIPS)
                </div>
                <div style="font-size:14px;letter-spacing:.14em;color:#94a3b8;text-transform:uppercase;">
                    CLEAN #1B1630 PIXEL OUTLINES · ZERO WHITE HALO · TRUE HERO OUTFITS · EXACT EYE GLOW
                </div>
            </div>
            <div style="display:grid;grid-template-columns: 290px 1fr;gap:22px;align-items:center;background:rgba(17,23,38,.85);border:1px solid rgba(255,210,63,.3);border-radius:14px;padding:16px 20px;">
                <div style="display:flex;gap:14px;align-items:center;">
                    <div style="text-align:center;">
                        <div style="font-size:11px;letter-spacing:.14em;color:#f87171;margin-bottom:4px;">BEFORE (FLOATING HEAD / HALO)</div>
                        <img src="${oldPortraits.sean_smile}" style="width:112px;height:112px;image-rendering:pixelated;background:#1b1630;border:2px solid #f87171;">
                    </div>
                    <div style="font-size:22px;color:#ffd23f;">→</div>
                    <div style="text-align:center;">
                        <div style="font-size:11px;letter-spacing:.14em;color:#4ade80;margin-bottom:4px;">AFTER (RAIJIN BUST-UP)</div>
                        <img src="${portraitResult.sean.pngs.smile}" style="width:112px;height:112px;image-rendering:pixelated;background:radial-gradient(circle,#2c224c,#1b1630);border:2px solid #ffd23f;box-shadow:0 0 14px rgba(255,210,63,.45);">
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(8,1fr);gap:10px;">
                    ${emotions.map((e) => `
                        <div style="text-align:center;">
                            <img src="${portraitResult.sean.pngs[e]}" style="width:100%;aspect-ratio:1/1;image-rendering:pixelated;background:radial-gradient(circle,#2c224c,#1b1630);border:2px solid #1b1630;outline:1.5px solid #ffd23f;">
                            <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ffd23f;margin-top:4px;">SEAN · ${e}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
            <div style="display:grid;grid-template-columns: 290px 1fr;gap:22px;align-items:center;background:rgba(17,23,38,.85);border:1px solid rgba(255,133,199,.3);border-radius:14px;padding:16px 20px;">
                <div style="display:flex;gap:14px;align-items:center;">
                    <div style="text-align:center;">
                        <div style="font-size:11px;letter-spacing:.14em;color:#f87171;margin-bottom:4px;">BEFORE (WRONG OUTFIT / EYES)</div>
                        <img src="${oldPortraits.momo_smile}" style="width:112px;height:112px;image-rendering:pixelated;background:#1b1630;border:2px solid #f87171;">
                    </div>
                    <div style="font-size:22px;color:#ff85c7;">→</div>
                    <div style="text-align:center;">
                        <div style="font-size:11px;letter-spacing:.14em;color:#4ade80;margin-bottom:4px;">AFTER (CREATI HERO SUIT)</div>
                        <img src="${portraitResult.momo.pngs.smile}" style="width:112px;height:112px;image-rendering:pixelated;background:radial-gradient(circle,#2c224c,#1b1630);border:2px solid #ff85c7;box-shadow:0 0 14px rgba(255,133,199,.45);">
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(8,1fr);gap:10px;">
                    ${emotions.map((e) => `
                        <div style="text-align:center;">
                            <img src="${portraitResult.momo.pngs[e]}" style="width:100%;aspect-ratio:1/1;image-rendering:pixelated;background:radial-gradient(circle,#2c224c,#1b1630);border:2px solid #1b1630;outline:1.5px solid #ff85c7;">
                            <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ff85c7;margin-top:4px;">MOMO · ${e}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        document.body.appendChild(div);
        return true;
    }, { oldPortraits, portraitResult });

    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(ARTIFACTS, 'remade-portraits-comparison.png') });
    await page.evaluate(() => document.getElementById('port-comp-board')?.remove());

    // Render Mirko & Midnight Before vs After + 8-Emotion Showcase Sheet
    await page.evaluate(async ({ oldPortraits, portraitResult }) => {
        const div = document.createElement('div');
        div.id = 'port-comp-board-mm';
        div.style.cssText = `
            position: fixed; inset: 0; z-index: 99999; background: #0b0e17; color: #f8fafc;
            font-family: 'Barlow Condensed', sans-serif; padding: 26px 32px; display: flex; flex-direction: column; gap: 18px;
        `;
        const emotions = ['smile', 'proud', 'anger', 'blush', 'love', 'shock', 'cry', 'cryjoy'];
        div.innerHTML = `
            <div style="display:flex;align-items:baseline;justify-content:space-between;border-bottom:1px solid rgba(127,183,255,.25);padding-bottom:10px;">
                <div style="font-size:26px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#ff6b7a;">
                    ✦ PIXELLAB PORTRAIT REMAKE · MIRKO & MIDNIGHT (176×176 BUST-UP + WEBGL EYE GLOW)
                </div>
                <div style="font-size:14px;letter-spacing:.14em;color:#94a3b8;text-transform:uppercase;">
                    CLEAN #1B1630 PIXEL OUTLINES · LUNAR & AROMA VFX STRIPS · WEBGL IRIS CATCHLIGHTS
                </div>
            </div>
            <div style="display:grid;grid-template-columns: 290px 1fr;gap:22px;align-items:center;background:rgba(17,23,38,.85);border:1px solid rgba(255,107,122,.35);border-radius:14px;padding:16px 20px;">
                <div style="display:flex;gap:14px;align-items:center;">
                    <div style="text-align:center;">
                        <div style="font-size:11px;letter-spacing:.14em;color:#f87171;margin-bottom:4px;">BEFORE (OLD PORTRAIT)</div>
                        <img src="${oldPortraits.mirko_smile}" style="width:112px;height:112px;image-rendering:pixelated;background:#1b1630;border:2px solid #f87171;">
                    </div>
                    <div style="font-size:22px;color:#ff6b7a;">→</div>
                    <div style="text-align:center;">
                        <div style="font-size:11px;letter-spacing:.14em;color:#4ade80;margin-bottom:4px;">AFTER (RABBIT HERO BUST-UP)</div>
                        <img src="${portraitResult.mirko.pngs.smile}" style="width:112px;height:112px;image-rendering:pixelated;background:radial-gradient(circle,#2c224c,#1b1630);border:2px solid #ff6b7a;box-shadow:0 0 14px rgba(255,107,122,.45);">
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(8,1fr);gap:10px;">
                    ${emotions.map((e) => `
                        <div style="text-align:center;">
                            <img src="${portraitResult.mirko.pngs[e]}" style="width:100%;aspect-ratio:1/1;image-rendering:pixelated;background:radial-gradient(circle,#2c224c,#1b1630);border:2px solid #1b1630;outline:1.5px solid #ff6b7a;">
                            <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#ff6b7a;margin-top:4px;">MIRKO · ${e}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
            <div style="display:grid;grid-template-columns: 290px 1fr;gap:22px;align-items:center;background:rgba(17,23,38,.85);border:1px solid rgba(235,122,245,.35);border-radius:14px;padding:16px 20px;">
                <div style="display:flex;gap:14px;align-items:center;">
                    <div style="text-align:center;">
                        <div style="font-size:11px;letter-spacing:.14em;color:#f87171;margin-bottom:4px;">BEFORE (OLD PORTRAIT)</div>
                        <img src="${oldPortraits.midnight_smile}" style="width:112px;height:112px;image-rendering:pixelated;background:#1b1630;border:2px solid #f87171;">
                    </div>
                    <div style="font-size:22px;color:#eb7af5;">→</div>
                    <div style="text-align:center;">
                        <div style="font-size:11px;letter-spacing:.14em;color:#4ade80;margin-bottom:4px;">AFTER (R-RATED HERO BUST-UP)</div>
                        <img src="${portraitResult.midnight.pngs.smile}" style="width:112px;height:112px;image-rendering:pixelated;background:radial-gradient(circle,#2c224c,#1b1630);border:2px solid #eb7af5;box-shadow:0 0 14px rgba(235,122,245,.45);">
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(8,1fr);gap:10px;">
                    ${emotions.map((e) => `
                        <div style="text-align:center;">
                            <img src="${portraitResult.midnight.pngs[e]}" style="width:100%;aspect-ratio:1/1;image-rendering:pixelated;background:radial-gradient(circle,#2c224c,#1b1630);border:2px solid #1b1630;outline:1.5px solid #eb7af5;">
                            <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#eb7af5;margin-top:4px;">MIDNIGHT · ${e}</div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        document.body.appendChild(div);
    }, { oldPortraits, portraitResult });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(ARTIFACTS, 'mirko-midnight-portraits-comparison.png') });
    await page.evaluate(() => document.getElementById('port-comp-board-mm')?.remove());

    // Reload page so LOCAL_PORT_EYES and the new overlay.mjs / app.js / style.css run fresh
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vnp?.ov && document.querySelector('#sub-line'), null, { timeout: 30000 });
    await page.waitForTimeout(800);
    // Dismiss the eyecatch / start card so the live stage, cast sprites, #sub deck, and VFX overlays are in full view
    await page.evaluate(() => {
        document.querySelector('#ec-start')?.click();
        const ec = document.querySelector('#eyecatch');
        if (ec) { ec.classList.remove('on', 'start'); ec.hidden = true; }
        // Advance to a spoken dialogue beat with characters on stage
        const S = window.vnp?.S || window.__vnp;
        if (S?.pages?.length) {
            const sayIdx = S.pages.findIndex((p, i) => i > 0 && p.kind === 'say');
            if (sayIdx >= 0) window.vnp.show(S.cur, sayIdx);
        }
    });
    await page.waitForTimeout(900);

    // 1. Capture Romance Cinema + Remade Momo Animated Portrait Cut-In
    await page.evaluate(async () => {
        const S = window.__vnp;
        const eyes = await fetch('/pixel/portrait/momo/eyes.json').then((r) => r.json());
        document.querySelectorAll('.port').forEach((p) => p.remove());
        S.ov.setScene({ where: 'Courtyard · Cherry Blossoms', time: 'dusk', weather: null });
        S.ov.moodScene('romance', { who: 'momo', ms: 9000 });
        S.ov.duo(['sean', 'momo'], 6);
        S.ov.emote('momo', 'love');
        S.ov.portrait({
            key: 'momo',
            type: 'love',
            lvl: 3,
            side: 1,
            ms: 8000,
            src: '/pixel/portrait/momo/love.png',
            stripSrc: '/pixel/portrait/momo/love_strip.png',
            color: '#ff85c7',
            name: 'Momo',
            eyes: eyes.love,
            glow: '255,133,199',
        });
    });
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(ARTIFACTS, 'vfx-momo-portrait-romance.png') });

    // 2. Capture Tension Cinema + Remade Sean Animated Portrait Cut-In + #sub Lightning Arcs
    await page.evaluate(async () => {
        const S = window.__vnp;
        const eyes = await fetch('/pixel/portrait/sean/eyes.json').then((r) => r.json());
        document.querySelectorAll('.port').forEach((p) => p.remove());
        S.ov.setScene({ where: 'Training Ground · Dusk', time: 'dusk', weather: null });
        S.ov.moodScene('tension', { who: 'sean', ms: 9000 });
        S.ov.surge('sean', 2.5);
        S.ov.emote('sean', 'fire');
        S.ov.portrait({
            key: 'sean',
            type: 'proud',
            lvl: 3,
            side: -1,
            ms: 8000,
            src: '/pixel/portrait/sean/proud.png',
            stripSrc: '/pixel/portrait/sean/proud_strip.png',
            color: '#ffd23f',
            name: 'Sean',
            eyes: eyes.proud,
            glow: '255,188,40',
        });
    });
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(ARTIFACTS, 'vfx-sean-portrait-tension.png') });

    // 3. Capture Fluster / Comedy Steam & Gloom Bars + Remade Momo Blush Cut-In
    await page.evaluate(async () => {
        const S = window.__vnp;
        const eyes = await fetch('/pixel/portrait/momo/eyes.json').then((r) => r.json());
        document.querySelectorAll('.port').forEach((p) => p.remove());
        S.ov.moodScene('fluster', { who: 'momo', ms: 9000, deadpan: true });
        S.ov.emote('momo', 'blush');
        S.ov.portrait({
            key: 'momo',
            type: 'blush',
            lvl: 3,
            side: 1,
            ms: 8000,
            src: '/pixel/portrait/momo/blush.png',
            stripSrc: '/pixel/portrait/momo/blush_strip.png',
            color: '#ff85c7',
            name: 'Momo',
            eyes: eyes.blush,
            glow: '255,133,199',
        });
    });
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(ARTIFACTS, 'vfx-fluster-cinema.png') });

    // 4. Capture Dread / Miasma & Tear Motes + Remade Sean Shock Cut-In
    await page.evaluate(async () => {
        const S = window.__vnp;
        const eyes = await fetch('/pixel/portrait/sean/eyes.json').then((r) => r.json());
        document.querySelectorAll('.port').forEach((p) => p.remove());
        S.ov.setScene({ where: 'Tartarus Corridor · Night', time: 'night', weather: null });
        S.ov.moodScene('dread', { who: 'sean', ms: 9000 });
        S.ov.emote('sean', 'dread');
        S.ov.portrait({
            key: 'sean',
            type: 'shock',
            lvl: 3,
            side: -1,
            ms: 8000,
            src: '/pixel/portrait/sean/shock.png',
            stripSrc: '/pixel/portrait/sean/shock_strip.png',
            color: '#ffd23f',
            name: 'Sean',
            eyes: eyes.shock,
            glow: '255,188,40',
        });
    });
    await page.waitForTimeout(750);
    await page.screenshot({ path: path.join(ARTIFACTS, 'vfx-dread-cinema.png') });

    // 5. Capture Epiphany God-Rays + Interactive Rain Splashing on #sub Dialogue Deck
    await page.evaluate(async () => {
        const S = window.__vnp;
        document.querySelectorAll('.port').forEach((p) => p.remove());
        const fx = document.getElementById('fx');
        fx.querySelectorAll('.weather').forEach((w) => w.remove());
        const w = document.createElement('div');
        w.className = 'weather storm';
        w.dataset.type = 'storm';
        fx.appendChild(w);
        S.ov.setScene({ where: 'Rooftop · Rainstorm', time: 'night', weather: 'storm' });
        S.ov.moodScene('epiphany', { who: 'sean', ms: 9000 });
        S.ov.emote('sean', 'proud');
    });
    await page.waitForTimeout(850);
    await page.screenshot({ path: path.join(ARTIFACTS, 'vfx-epiphany-rain-deck.png') });

    await browser.close();
    console.log('  ✓ All 6 showcase screenshots captured, pageErrors:', pageErrors.length);
    if (pageErrors.length) console.error('Page errors:', pageErrors);
}

const balBefore = await getBalance();
console.log('PixelLab Balance before:', JSON.stringify(balBefore));
await buildVfxSprites();
await buildPortraitsAndVerify();
const balAfter = await getBalance();
console.log('PixelLab Balance after:', JSON.stringify(balAfter));
