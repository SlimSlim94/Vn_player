"""Measures the mood A/B (tools/ab-breeze-mood.mjs): per clip, the loudness of the voiced frames (dBFS), pitch span
(semitones between the 10th and 90th percentile of f0), pace (words per second) and median f0. Run with the Breeze venv:
  D:/AI/breeze-tts/venv/Scripts/python.exe tools/measure-mood.py"""
import json, os, subprocess, sys, tempfile
import numpy as np, librosa

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'samples', 'mood-voices')
data = json.load(open(os.path.join(OUT, sys.argv[1] if len(sys.argv) > 1 else 'mood-ab.json'), encoding='utf-8'))   # arg: another round's json
VARS = [v for v in ('now', 'dir', 'clip', 'slow', 'lite', 'liteslow', 'plain', 'plainslow', 'order', 'mid') if any(v in r['files'] for r in data['rows'])]


def load(f):
    if f.endswith('.mp3'):   # librosa reads mp3 through audioread; decode with ffmpeg to be safe
        tmp = tempfile.NamedTemporaryFile(suffix='.wav', delete=False).name
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-ac', '1', '-ar', '16000', tmp], check=True)
        y, sr = librosa.load(tmp, sr=16000); os.unlink(tmp); return y, sr
    return librosa.load(f, sr=16000)


def measure(f, words):
    y, sr = load(f)
    rms = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0]
    db = 20 * np.log10(rms + 1e-9); voiced = db[db > db.max() - 30]
    f0, _, _ = librosa.pyin(y, fmin=60, fmax=600, sr=sr, frame_length=1024); f0 = f0[~np.isnan(f0)]
    span = 12 * np.log2(np.percentile(f0, 90) / np.percentile(f0, 10)) if len(f0) > 10 else float('nan')
    return (20 * np.log10(np.sqrt(np.mean(10 ** (voiced / 10)))), span, words / (len(y) / sr), np.median(f0) if len(f0) else float('nan'), len(y) / sr)


print(f"{'#':>2} {'who':6} {'mood':5} " + ' | '.join(f'{v:>24}' for v in VARS) + '   (loud dB / span st / f0 Hz / w/s)')
agg = {}
for r in data['rows']:
    w = len(r['text'].split()); cells = []
    for v in VARS:
        if v not in r['files']: cells.append(' ' * 24); continue
        m = measure(os.path.join(OUT, r['files'][v]), w); agg.setdefault((r['mood'], v), []).append(m)
        cells.append(f"{m[0]:6.1f} {m[1]:5.1f} {m[3]:5.0f} {m[2]:4.2f}")
    print(f"{r['n']:>2} {r['who'][:6]:6} {r['mood']:5} " + ' | '.join(cells) + f"   {r['tone'][:32]}")
print('\nmeans per mood x variant (loud dB, span st, f0 Hz, words/s):')
for (mood, v), ms in sorted(agg.items()):
    a = np.array(ms); print(f"  {mood:5} {v:5}  {a[:, 0].mean():6.1f}  {a[:, 1].mean():5.1f}  {a[:, 3].mean():5.0f}  {a[:, 2].mean():4.2f}   (n={len(ms)})")
print('\nreference clips (loud dB, span st, f0 Hz, seconds):')
for k, f in data['refs'].items():
    m = measure(os.path.join(OUT, f), 1); print(f"  {k:12} {m[0]:6.1f}  {m[1]:5.1f}  {m[3]:5.0f}  {m[4]:5.1f}s")
