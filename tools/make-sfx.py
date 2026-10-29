r"""The starter sound bank (2026-10-29): short stylised stingers synthesised with numpy, written to public/sfx/<name>.wav,
plus public/sfx/bank.json, the map from what the writer ALREADY emits (fx types, onomatopoeia in vb-sfx spans and fx text,
weather, scene cuts, phone, fights) to a clip. Nothing here asks the writer for new tags. Any clip can be replaced by a better
one (Fish, ElevenLabs, a recording) by overwriting the .wav with the same name; the map stays.
   D:/AI/breeze-tts/venv/Scripts/python.exe tools/make-sfx.py
"""
import json, os, math
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'sfx')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def t(sec): return np.arange(int(SR * sec)) / SR
def env(n, a=0.005, d=0.3, sustain=0.0, r=0.1):   # attack / decay-to-sustain / release, in seconds
    out = np.ones(n); A, D, R = int(a * SR), int(d * SR), int(r * SR)
    out[:A] = np.linspace(0, 1, A, endpoint=False) if A else 1
    if D: out[A:A + D] = np.linspace(1, sustain, min(D, max(0, n - A)))
    if A + D < n: out[A + D:] = sustain
    if R and R < n: out[-R:] *= np.linspace(1, 0, R)
    return out
def expdecay(n, tau): return np.exp(-np.arange(n) / (tau * SR))
def noise(n): return rng.standard_normal(n)
def bp(x, lo, hi, order=4): return sosfilt(butter(order, [lo, hi], btype='band', fs=SR, output='sos'), x)
def lp(x, hi, order=4): return sosfilt(butter(order, hi, btype='low', fs=SR, output='sos'), x)
def hp(x, lo, order=4): return sosfilt(butter(order, lo, btype='high', fs=SR, output='sos'), x)
def sweep(sec, f0, f1, curve=1.0):
    tt = t(sec); k = (tt / sec) ** curve; f = f0 + (f1 - f0) * k
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1.0; return x / m * peak
def fade_loop(x, ms=40):   # a short crossfade so the loop seam is silent
    n = int(SR * ms / 1000); w = np.linspace(0, 1, n); x = x.copy(); x[:n] = x[:n] * w + x[-n:] * (1 - w); return x[:-n]
def write(name, x, loop=False):
    x = norm(np.asarray(x, dtype=np.float64)); x = np.clip(x, -1, 1)
    wavfile.write(os.path.join(OUT, name + '.wav'), SR, (x * 32767).astype(np.int16))
    return name

clips = {}
def clip(name, x, gain=1.0, loop=False):
    write(name, x); clips[name] = {'file': name + '.wav', 'gain': gain, 'loop': loop}

# ---- hits ----
n = int(SR * 0.45)
thump = sweep(0.45, 70, 38, 0.5) * expdecay(n, 0.09)
burst = lp(noise(n), 1800) * expdecay(n, 0.02)
clip('impact', thump * 1.0 + burst * 0.6, 0.9)

n = int(SR * 0.6)
thud = sweep(0.6, 55, 30, 0.6) * expdecay(n, 0.12) + lp(noise(n), 400) * expdecay(n, 0.05) * 0.5
clip('thud', thud, 0.9)

n = int(SR * 0.22)
crack = hp(noise(n), 2500) * expdecay(n, 0.012)
for k in range(3): crack[int(SR * (0.025 + 0.02 * k)):] += hp(noise(n - int(SR * (0.025 + 0.02 * k))), 3000) * expdecay(n - int(SR * (0.025 + 0.02 * k)), 0.006) * 0.6
clip('crack', crack + lp(noise(n), 300) * expdecay(n, 0.03) * 0.8, 0.8)

n = int(SR * 1.6)
boom = lp(noise(n), 110) * expdecay(n, 0.35) * 2.0 + sweep(1.6, 60, 28, 0.4) * expdecay(n, 0.25) + lp(noise(n), 2500) * expdecay(n, 0.03)
clip('boom', boom, 1.0)

# ---- movement ----
n = int(SR * 0.55)
tt = t(0.55); f = 250 + 2600 * np.sin(np.pi * tt / 0.55) ** 2
wh = noise(n); wh = np.array([0.0] + list(wh[1:]))
whoosh = bp(noise(n), 200, 4000) * env(n, 0.08, 0.3, 0.2, 0.15)
whoosh = sosfilt(butter(2, [300, 2200], btype='band', fs=SR, output='sos'), whoosh) * np.sin(np.pi * tt / 0.55)
clip('whoosh', whoosh, 0.7)
clip('swish', whoosh[: int(SR * 0.3)] * env(int(SR * 0.3), 0.02, 0.15, 0.3, 0.1), 0.6)

n = int(SR * 1.1)
tr = bp(noise(n), 120, 900) * env(n, 0.35, 0.4, 0.4, 0.3) * np.sin(np.pi * t(1.1) / 1.1)
clip('transition', tr, 0.45)

# ---- quirks and effects ----
n = int(SR * 0.7)
buzz = np.sign(np.sin(2 * np.pi * 57 * t(0.7))) * 0.4 + np.sign(np.sin(2 * np.pi * 171 * t(0.7) + 0.5)) * 0.2
crackle = np.zeros(n)
for i in rng.integers(0, n - 400, 70): crackle[i:i + 300] += hp(noise(300), 3000) * expdecay(300, 0.002) * rng.uniform(0.4, 1.0)
elec = (buzz * 0.5 + crackle * 1.5 + hp(noise(n), 5000) * 0.25) * env(n, 0.01, 0.45, 0.25, 0.2)
clip('electric', elec, 0.75)

n = int(SR * 0.4)
shock = hp(noise(n), 1500) * expdecay(n, 0.05) + sweep(0.4, 700, 2600, 0.8) * expdecay(n, 0.12) * 0.7
clip('shock', shock, 0.7)

n = int(SR * 1.0)
spark = np.zeros(n)
for k, fq in enumerate([1319, 1760, 2093, 2637, 3136, 3520]):
    s = int(SR * 0.07 * k); m = n - s; spark[s:] += np.sin(2 * np.pi * fq * t(m / SR)[:m]) * expdecay(m, 0.18) * (0.8 - 0.08 * k)
clip('sparkle', spark + hp(noise(n), 6000) * expdecay(n, 0.1) * 0.15, 0.55)

n = int(SR * 0.9)
fire = lp(noise(n), 900) * 0.6
for i in rng.integers(0, n - 600, 40): fire[i:i + 500] += bp(noise(500), 800, 4000) * expdecay(500, 0.004) * rng.uniform(0.5, 1.2)
clip('fire', fire * env(n, 0.05, 0.5, 0.5, 0.3), 0.6)

n = int(SR * 0.8)
heart = np.zeros(n)
for s in (0.0, 0.26):
    i = int(SR * s); m = n - i; heart[i:] += sweep(m / SR, 75, 45, 0.5)[:m] * expdecay(m, 0.07) * (1.0 if s == 0 else 0.8)
clip('heartbeat', lp(heart, 180), 0.9)

n = int(SR * 0.55)
boing = np.sin(2 * np.pi * np.cumsum(420 * np.exp(-t(0.55) * 3.2) * (1 + 0.08 * np.sin(2 * np.pi * 26 * t(0.55)))) / SR) * expdecay(n, 0.22)
clip('boing', boing, 0.55)

n = int(SR * 0.3)
pop = sweep(0.3, 900, 300, 0.7) * expdecay(n, 0.035) + hp(noise(n), 2000) * expdecay(n, 0.006) * 0.5
clip('pop', pop, 0.5)

n = int(SR * 0.45)
drip = sweep(0.45, 1800, 700, 0.5) * expdecay(n, 0.06) + np.sin(2 * np.pi * 1400 * t(0.45)) * expdecay(n, 0.03) * 0.5
clip('drip', drip, 0.5)

n = int(SR * 1.4)
gloom = (np.sin(2 * np.pi * np.cumsum(220 * np.exp(-t(1.4) * 0.35)) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(262 * np.exp(-t(1.4) * 0.35)) / SR)) * env(n, 0.25, 0.6, 0.5, 0.5)
clip('gloom', lp(gloom, 1200), 0.45)

n = int(SR * 0.8)
blade = (np.sin(2 * np.pi * 3100 * t(0.8)) + 0.6 * np.sin(2 * np.pi * 4700 * t(0.8)) + 0.3 * np.sin(2 * np.pi * 6200 * t(0.8))) * expdecay(n, 0.16) + hp(noise(n), 4000) * expdecay(n, 0.015)
clip('blade', blade, 0.55)

n = int(SR * 0.08)
click = hp(noise(n), 3000) * expdecay(n, 0.004) + np.sin(2 * np.pi * 2200 * t(0.08)) * expdecay(n, 0.006)
clip('click', click, 0.5)

n = int(SR * 1.4)
ding = (np.sin(2 * np.pi * 1760 * t(1.4)) + 0.5 * np.sin(2 * np.pi * 2640 * t(1.4)) + 0.25 * np.sin(2 * np.pi * 4400 * t(1.4))) * expdecay(n, 0.35)
clip('ding', ding, 0.5)

n = int(SR * 2.0)
chime = np.zeros(n)
for k, fq in enumerate([784, 988, 1319]):
    s = int(SR * 0.16 * k); m = n - s; chime[s:] += (np.sin(2 * np.pi * fq * t(m / SR)[:m]) + 0.4 * np.sin(2 * np.pi * fq * 2 * t(m / SR)[:m])) * expdecay(m, 0.5)
clip('chime', chime, 0.5)

n = int(SR * 0.5)
bz = np.zeros(n)
for s in (0.0, 0.26):
    i = int(SR * s); m = int(SR * 0.16); bz[i:i + m] += np.sign(np.sin(2 * np.pi * 180 * t(0.16))) * 0.5 + np.sin(2 * np.pi * 180 * t(0.16)) * 0.5
clip('buzz', lp(bz, 2500) * 1.0, 0.55)

n = int(SR * 0.5)
thwack = lp(noise(n), 1200) * expdecay(n, 0.03) + sweep(0.5, 180, 60, 0.5) * expdecay(n, 0.06)
clip('thwack', thwack, 0.8)

n = int(SR * 0.9)
rumble = lp(noise(n), 90) * env(n, 0.1, 0.4, 0.6, 0.3) * 3
clip('rumble', rumble, 0.7)

# ---- the writer's other effect types (seen in the chat 2026-10-29): record scratch, glitch, awakening ----
n = int(SR * 0.45)
scratch = bp(noise(n), 300, 2500) * 0.8
scratch = sosfilt(butter(2, [200 + 1500 * (1 - np.linspace(0, 1, 2)[0]), 2600], btype='band', fs=SR, output='sos'), scratch) * env(n, 0.01, 0.2, 0.5, 0.15)
scratch += sweep(0.45, 900, 180, 0.6) * expdecay(n, 0.12) * 0.5
clip('scratch', scratch, 0.6)

n = int(SR * 0.5)
glitch = np.zeros(n); step = int(SR * 0.03)
for i in range(0, n - step, step):
    kind = rng.integers(0, 3)
    seg = (np.sign(np.sin(2 * np.pi * rng.uniform(300, 2400) * t(step / SR)[:step])) if kind == 0 else hp(noise(step), 2000) if kind == 1 else np.zeros(step))
    glitch[i:i + step] = seg * rng.uniform(0.2, 1.0)
clip('glitch', glitch * env(n, 0.005, 0.3, 0.6, 0.08), 0.5)

n = int(SR * 1.5)
powerup = sweep(1.5, 180, 1400, 1.6) * env(n, 0.3, 0.6, 0.7, 0.4) + hp(noise(n), 3000) * np.linspace(0, 1, n) ** 2 * 0.3
for k, fq in enumerate([1319, 1760, 2637]):
    s0 = int(SR * (0.9 + 0.12 * k)); m = n - s0; powerup[s0:] += np.sin(2 * np.pi * fq * t(m / SR)[:m]) * expdecay(m, 0.25) * 0.5
clip('powerup', powerup, 0.6)

# ---- weather loops (2.4 s, seamless) ----
n = int(SR * 2.4)
rain = bp(noise(n), 900, 5000) * 0.35
for i in rng.integers(0, n - 300, 160): rain[i:i + 250] += bp(noise(250), 2000, 7000) * expdecay(250, 0.003) * rng.uniform(0.3, 1.0)
clip('rain', fade_loop(rain), 0.35, loop=True)
storm = rain + lp(noise(n), 80) * 2.2 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.4 * t(2.4)))
clip('storm', fade_loop(storm), 0.4, loop=True)
wind = lp(noise(n), 500) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.35 * t(2.4) + 1.0))
clip('wind', fade_loop(wind), 0.25, loop=True)

bank = {
    '_': 'Triggers are what the writer already writes: <fx type>, onomatopoeia in <span class="vb-sfx"> (or an fx text), <weather>, <scene>, <phone>, <fight>. '
         'Words are matched after stripping non-letters, uppercasing and collapsing repeats (KRAAAK -> KRAK); unknown words are silent. Replace any .wav with a better clip of the same name.',
    'clips': clips,
    'fx': {'impact': 'impact', 'shock': 'shock', 'speed_lines': 'swish', 'anger': 'thwack', 'fire': 'fire', 'lightning': 'electric', 'heart_eyes': 'heartbeat', 'blush': 'pop',
           'tears': 'drip', 'gloom': 'gloom', 'sparkle': 'sparkle', 'sweat_drop': 'drip', 'dizzy': 'boing', 'deadpan': 'click', 'explosion': 'boom', 'quake': 'rumble',
           'menacing': 'rumble', 'record_scratch': 'scratch', 'glitch': 'glitch', 'awakening': 'powerup', 'charge': 'electric', 'thunder': 'boom'},
    'words': {
        'crack': ['KRAK', 'CRACK', 'CRK', 'KRK', 'SNAP', 'CRUNCH', 'KRACK', 'CRACKLE', 'KRNCH', 'KRUNCH', 'KRIK', 'KRSH', 'KRCH', 'KRIKK'],
        'boom': ['BOOM', 'BAM', 'KABOOM', 'DOOM', 'BLAM', 'DOON', 'BOOOM', 'KABLAM', 'BWOOM', 'DON', 'BOM', 'DOM', 'KABOM', 'KRABOM', 'KRATHOM', 'BWAM', 'GABOOM', 'DOGOON', 'VWOM'],
        'whoosh': ['WHOOSH', 'FWOOSH', 'SWOOSH', 'SHOOM', 'VWOOSH', 'WOOSH', 'FWOOM'],
        'swish': ['SWISH', 'WHIP', 'FWIP', 'SHF', 'FWSH', 'SWSH', 'SHP'],
        'impact': ['THUD', 'WHAM', 'SLAM', 'THUMP', 'WHUMP', 'CRASH', 'SMASH', 'BANG', 'WHACK', 'THWACK', 'DOKAN', 'GOON', 'PAK', 'KLAK', 'KLUNK', 'THUNK', 'WHUNK', 'DONK', 'GONK', 'BONK', 'DOGO'],
        'thud': ['THD', 'DUD', 'WHUD', 'THOOM'],
        'electric': ['BZZT', 'ZAP', 'KRZZT', 'ZZT', 'BZZ', 'ZZZ', 'ZRAK', 'KZZT', 'BZAP', 'BIRI', 'ZRRT', 'KRZT'],
        'blade': ['SHNK', 'SHING', 'SHINK', 'SLASH', 'SHK', 'CLANG', 'KLANG', 'SHRING', 'KLINK', 'SHIN'],
        'click': ['CLICK', 'CLACK', 'TAP', 'TOK', 'KLIK', 'TIK', 'CLK', 'CHK', 'TCHK', 'TK', 'TST', 'SKRT', 'TCK', 'CHIK', 'KCHK', 'TUK'],
        'ding': ['DING', 'CHIME', 'TING', 'PING', 'DIN'],
        'buzz': ['BUZZ', 'BRRT', 'VRRR', 'BZT', 'BRR', 'VRR'],
        'drip': ['DRIP', 'PLIP', 'PLINK', 'DROP'],
        'boing': ['BOING', 'BOINK', 'SPROING', 'BOYOING'],
        'pop': ['PFFT', 'POP', 'POK', 'PUFF', 'POMF'],
        'rumble': ['RUMBLE', 'GRRR', 'GOGOGO', 'GOGO', 'RMBL'],
        'fire': ['FWOOM', 'WHOOMPH', 'FWOOSHH', 'BWOOSH'],
    },
    'weather': {'rain': 'rain', 'storm': 'storm', 'snow': 'wind', 'fog': 'wind'},
    'events': {'scene': 'transition', 'phone': 'buzz', 'fight': 'impact', 'milestone': 'chime'},
}
json.dump(bank, open(os.path.join(OUT, 'bank.json'), 'w'), indent=1)
print(f'{len(clips)} clips -> {OUT}')
