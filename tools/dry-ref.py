"""Dry reference clips (user, 2026-11-09: Ferryman and others had "the cathedral effect"). A clone copies the room of its
reference clip: Ferryman's (and Hawks's) Kakashi clip is cut from the show with a room floor under every word, and his takes
rang for over half a second after each phrase. This lowers the clip's floor (afftdn) and closes the pauses (a soft gate),
writes it beside the original as <name>_dry.wav with the same transcript, and leaves the original alone. Breeze keys its
take cache by clip name, so the _dry clip renders fresh takes. voices.mjs uses a _dry clip whenever one exists.
(WPE de-reverberation was tried first, nara_wpe in the voicetools venv: single channel, it changed nothing audible.)
  python -I tools/dry-ref.py cast_kakashi.wav"""
import os, shutil, subprocess, sys

REF = r'D:/AI/Chatterbox-TTS-Server/reference_audio'; TXT = r'D:/AI/breeze-tts/refs'
CHAIN = 'afftdn=nr=24:nf=-50:tn=1,agate=threshold=0.02:ratio=4:attack=5:release=120:range=0.06'
clip = sys.argv[1]; stem = os.path.splitext(clip)[0]; out = os.path.join(REF, f'{stem}_dry.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(REF, clip), '-af', CHAIN, '-ar', '24000', '-ac', '1', out], check=True)
t = os.path.join(TXT, f'{stem}.txt')
if os.path.exists(t): shutil.copyfile(t, os.path.join(TXT, f'{stem}_dry.txt'))
print(out)
