"""2026-10-28: Dr. Mori (the grief counsellor; the woman with the missing fingertip) gets her own voice: a Breeze voice-design
take of a calm female clinical psychologist (mori_ref.wav + transcript), a direction, and a place in the female roster so the
player's pool never hands her a male clip again (it gave her generic_m3).
   python tools/patch-mori.py"""
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging\public\scripts\extensions\third-party\VN-Reaction-FX\index.js"

def patch(path, pairs):
    s = open(path, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        if s.count(a) != 1: raise SystemExit(f'anchor not unique in {path}: {a[:70]!r} ({s.count(a)})')
        s = s.replace(a, b, 1)
    open(path, 'w', encoding='utf-8', newline='').write(s)

patch(F, [
    ("    Tsukauchi: 'ref:tsukauchi_fish.wav' /* 2026-10-28: user pick, the Fish library Kakashi voice 8c702cea (calm, authoritative, middle-aged) rendered as a clip; he drew generic_m2 from the pool before */,\n",
     "    Tsukauchi: 'ref:tsukauchi_fish.wav' /* 2026-10-28: user pick, the Fish library Kakashi voice 8c702cea (calm, authoritative, middle-aged) rendered as a clip; he drew generic_m2 from the pool before */,\n"
     "    Mori: 'ref:mori_ref.wav' /* 2026-10-28: Dr. Mori, the counsellor with the missing fingertip; a Breeze voice-design take (female clinical psychologist) */,\n"),
    ("    Tsukauchi: 'Calm, steady police detective in his thirties, All Might\\'s trusted friend.",
     "    Mori: 'Dr. Mori, a clinical psychologist and researcher in her late thirties. Calm, warm, low and unhurried; precise, measured sentences in the patient cadence of someone used to being listened to. Soft-spoken and reassuring, with a faint clinical detachment under the kindness; she never raises her voice, and the warmth never changes no matter what is said to her, which is the unsettling part.',\n"
     "    Tsukauchi: 'Calm, steady police detective in his thirties, All Might\\'s trusted friend."),
    ("const VOICE_FEMALE = new Set(['momo', 'mirko', 'midnight', 'uraraka', 'tsuyu', 'jiro', 'ashido', 'hagakure', 'toga', 'recoverygirl', 'nurse', 'lilly']);",
     "const VOICE_FEMALE = new Set(['momo', 'mirko', 'midnight', 'uraraka', 'tsuyu', 'jiro', 'ashido', 'hagakure', 'toga', 'recoverygirl', 'nurse', 'lilly', 'mori']);"),
])

ap = os.path.join(ROOT, 'pool-assigned.json')
if os.path.exists(ap):
    m = json.load(open(ap, encoding='utf-8'))
    if m.pop('mori', None) is not None: print('pool: dropped mori')
    open(ap, 'w', encoding='utf-8').write(json.dumps(m, indent=2))
print('patched VN-FX index.js')
