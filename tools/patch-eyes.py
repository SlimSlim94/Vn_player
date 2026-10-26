"""2026-10-26: Sean's eye glow was two gaussian blobs 2.5 eye-heights tall at full strength: they swallowed the eye and read
as off-centre. The rig shader now layers it: a tight glow on the iris itself, a translucent gold veil over the eye, and
noise-driven smoke wisps that drift out and up from the outer corner of each eye. The CSS fallback (.actor .eye, rig off)
follows the same shape; the portrait cut-in shader keeps its catchlight but takes the iris + veil split.
   python tools/patch-eyes.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if a not in s: raise SystemExit(f'anchor missing in {path}: {a[:70]!r}')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(os.path.join(ROOT, 'public', 'rig.mjs'), [
    ("""float eyeG(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*1.5, e.w*2.6); return exp(-dot(d,d)*1.6); }
float eyeSpec(vec4 e, vec2 p){""",
     """// the glow in three layers (e = eye centre + half-size in sheet UV): the iris lit, a translucent veil over the whole eye,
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
float eyeSpec(vec4 e, vec2 p){"""),
    ("""  if(glow>0.){
    float g=mix(eyeG(eA0,p)+eyeG(eA1,p), eyeG(eB0,p)+eyeG(eB1,p), mixT)*(1.-blink*.9);
    float sp=mix(eyeSpec(eA0,p)+eyeSpec(eA1,p), eyeSpec(eB0,p)+eyeSpec(eB1,p), mixT)*(1.-blink*.95);
    float k=glow*(.88+.22*sin(t*3.6));
    float core=pow(clamp(g, 0., 1.), 2.2);
    c.rgb+=glowC*g*k*1.35 + vec3(1.,.97,.86)*core*k*.65 + mix(vec3(1.), glowC, .25)*sp*min(1.25, .45+glow*.95)*c.a;
    c.a=min(1., c.a+g*k*.55);
  }""",
     """  if(glow>0.){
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
  }"""),
])

# the CSS fallback (rig off): the same shape, an iris ring with a veil behind it, no blob
patch(os.path.join(ROOT, 'public', 'style.css'), [
    ("""  opacity: var(--k, .5);
  background: radial-gradient(ellipse at center, rgba(var(--c), .95) 0%, rgba(var(--c), .5) 32%, rgba(var(--c), 0) 68%);
  filter: blur(.6px);
  animation: vnp-eyeglow 3.4s ease-in-out infinite;
}""",
     """  opacity: var(--k, .5);
  background: radial-gradient(ellipse at center, rgba(var(--c), .85) 0%, rgba(var(--c), .55) 22%, rgba(var(--c), 0) 48%);
  filter: blur(.4px);
  animation: vnp-eyeglow 3.4s ease-in-out infinite;
}
.actor .eye::after { content: ""; position: absolute; inset: -28% -18%; border-radius: 50%; background: radial-gradient(ellipse at center, rgba(var(--c), .34) 0%, rgba(var(--c), .16) 45%, rgba(var(--c), 0) 72%); filter: blur(1.2px); }"""),
])

patch(os.path.join(ROOT, 'public', 'overlay.mjs'), [
    ("""float eyeG(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*1.45, e.w*2.1); return exp(-dot(d,d)*1.55); }""",
     """float eyeG(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*.7, e.w*.85); return exp(-dot(d,d)*2.2); }
float eyeVeil(vec4 e, vec2 p){ if(e.z<=0.) return 0.; vec2 d=(p-e.xy)/vec2(e.z*1.2, e.w*1.4); return exp(-dot(d,d)*2.); }"""),
    ("""    float pulse = .86 + .24 * sin(t * 4.4);
    float k = glow * pulse;
    float core = pow(clamp(g, 0., 1.), 2.0);
    c.rgb += glowC * g * k * 1.45 + vec3(1., .98, .88) * core * k * .78 + mix(vec3(1.), glowC, .2) * sp * (.55 + glow * .9);
    c.a = min(1., c.a + g * k * .65);""",
     """    float vl = (eyeVeil(e0, p) + eyeVeil(e1, p)) * (1. - blink * .8);
    float pulse = .92 + .08 * sin(t * 2.6);
    float k = glow * pulse;
    float ic = clamp(g, 0., 1.);
    c.rgb = mix(c.rgb, glowC, clamp(vl, 0., 1.) * min(1., k) * .4 * c.a);   // the veil: a translucent tint over the eye
    c.rgb += (glowC * ic * .6 + vec3(1., .96, .8) * ic * ic * .28) * k * c.a + mix(vec3(1.), glowC, .3) * sp * (.3 + glow * .45) * c.a;"""),
])

patch(os.path.join(ROOT, 'DESIGN.md'), [
    ("depth tilt, 240 ms expression cross-fades, eye glow and catchlights (not on estimated eyes),",
     "depth tilt, 240 ms expression cross-fades, the eye glow in three layers (a lit iris, a translucent veil over the eye, smoke wisps drifting out of the outer corners; not on estimated eyes) and catchlights,"),
])
print('patched rig.mjs, style.css, overlay.mjs, DESIGN.md')
