"""Measures the heat A/B (tools/ab-breeze-heat.mjs + ab-breeze-heat2.mjs): per clip, the loudness of the voiced frames (dBFS),
pitch span (semitones between the 10th and 90th percentile of f0), pace (words per second) and median f0; and, with --page,
writes a listening page to the Breeze relay's sample folder (phone: /samples/breeze/heat/index.html). Run with the Breeze venv:
  D:/AI/breeze-tts/venv/Scripts/python.exe tools/measure-heat.py [--page]"""
import html, json, os, subprocess, sys
import numpy as np, librosa

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '.impeccable', 'review')
PAGE = os.path.join(os.path.expanduser('~'), 'Desktop', 'voice-samples', 'voxtral', 'breeze', 'heat')
rows = json.load(open(os.path.join(OUT, 'heat-ab.json'), encoding='utf-8'))
VARS = [v for v in ('cur', 'heat', 'heat2') if all(v in r['files'] for r in rows)]

def measure(f, words):
    y, sr = librosa.load(f, sr=16000)
    rms = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0]
    db = 20 * np.log10(rms + 1e-9); voiced = db[db > db.max() - 30]
    f0, _, _ = librosa.pyin(y, fmin=60, fmax=600, sr=sr, frame_length=1024); f0 = f0[~np.isnan(f0)]
    span = 12 * np.log2(np.percentile(f0, 90) / np.percentile(f0, 10)) if len(f0) > 10 else float('nan')
    return (20 * np.log10(np.sqrt(np.mean(10 ** (voiced / 10)))), span, words / (len(y) / sr), np.median(f0) if len(f0) else float('nan'))

M = {}
print(f"{'#':>2} {'who':9} {'heat':7} " + ' | '.join(f'{v:>21}' for v in VARS) + '   (loud dB / span st / f0 Hz)')
for r in rows:
    w = len(r['text'].split()); M[r['n']] = {v: measure(r['files'][v], w) for v in VARS}
    print(f"{r['n']:>2} {r['who'][:9]:9} {str(r['heat'] or 'calm'):7} " + ' | '.join(f"{M[r['n']][v][0]:6.1f} {M[r['n']][v][1]:5.1f} {M[r['n']][v][3]:6.0f}" for v in VARS) + f"   {r['tone'][:40]}")
hot = [r for r in rows if r['heat']]
for v in VARS[1:]:
    d = np.array([[M[r['n']][v][i] - M[r['n']]['cur'][i] for i in range(4)] for r in hot])
    print(f"{v}: vs cur on heated lines: loud {d[:,0].mean():+.1f} dB, span {d[:,1].mean():+.1f} st, pace {d[:,2].mean():+.2f} w/s, f0 {d[:,3].mean():+.0f} Hz (n={len(hot)})")

if '--page' in sys.argv:
    os.makedirs(PAGE, exist_ok=True)
    label = {'cur': 'A: now', 'heat': 'B: heat rule', 'heat2': 'C: heat rule + calm gates dropped'}
    out = ['<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Heated lines</title>',
           '<style>body{font:15px system-ui;background:#111;color:#eee;margin:16px}h2{margin:22px 0 2px;font-size:16px}p{color:#aaa;margin:2px 0 6px}'
           'audio{display:block;width:100%;max-width:360px;margin:2px 0 8px}b{color:#ffcf6e}</style>',
           '<h1>Heated lines: A / B / C</h1><p>Same Breeze voices, same lines from the last few Argon replies. A is how they sound now. '
           'B puts the line\'s tone first and adds a heat instruction on heated lines only. C also drops the "stay low / only on !" parts '
           'of the character\'s usual direction on those lines. The last two lines are calm controls (unchanged by design).</p>']
    for r in rows:
        out.append(f"<h2>{r['n']}. {html.escape(r['who'])} <small>({html.escape(r['tone'])})</small></h2><p>{html.escape(r['text'])}</p>")
        for v in (VARS if r['heat'] else ['cur']):
            mp3 = f"{r['n']}_{v}.mp3"
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', r['files'][v], '-b:a', '128k', os.path.join(PAGE, mp3)], check=True)
            out.append(f"<b>{label[v]}</b><audio controls preload=none src=\"{mp3}\"></audio>")
    open(os.path.join(PAGE, 'index.html'), 'w', encoding='utf-8').write('\n'.join(out)); print('page:', PAGE)
