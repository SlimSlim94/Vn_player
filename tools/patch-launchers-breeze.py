r"""2026-10-27: Breeze is the default voice provider again (user's pick after an A/B against Fish). The launchers default
to VNP_TTS / STORY_TTS = breeze, and Fish becomes the explicit variant (Start-VN-Player-Fish.bat, Start-Story-Fish.bat).
   python tools/patch-launchers-breeze.py"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ST = r"C:\Users\seanr\Documents\SillyTavern-staging\SillyTavern-staging"

def rw(p, pairs):
    s = open(p, encoding='utf-8').read(); crlf = '\r\n' in s
    for a, b in pairs:
        if crlf: a = a.replace('\n', '\r\n'); b = b.replace('\n', '\r\n')
        assert s.count(a) == 1, (p, a[:50]); s = s.replace(a, b, 1)
    open(p, 'w', encoding='utf-8', newline='').write(s)

def new(p, text):
    open(p, 'w', encoding='utf-8', newline='').write(text.replace('\n', '\r\n'))

rw(os.path.join(ROOT, 'Start-VN-Player.bat'), [
    ("rem http://100.92.189.70:8010/  Voices (2026-10-27): Fish Audio through fish.key (VNP_TTS=fish, the default when the\nrem key exists; spoken lines on drama-3, narration on the plain model). Start-VN-Player-Breeze.bat runs the old local\nrem Breeze voices (port 8004) instead.",
     "rem http://100.92.189.70:8010/  Voices: the local Breeze server (port 8004, VNP_TTS=breeze, the default again since\nrem 2026-10-27 after an A/B against Fish Audio). Start-VN-Player-Fish.bat runs the Fish Audio voices instead (fish.key;\nrem spoken lines on drama-3, narration on the plain model)."),
    ("if not defined VNP_TTS set VNP_TTS=fish", "if not defined VNP_TTS set VNP_TTS=breeze"),
])
new(os.path.join(ROOT, 'Start-VN-Player-Fish.bat'),
    "@echo off\nrem VN Player with the Fish Audio voices (api.fish.audio, key in fish.key): the same launcher as Start-VN-Player.bat with\nrem VNP_TTS=fish, so spoken lines are rendered on drama-3 and narration on the plain model. The default launcher uses the\nrem local Breeze server instead (the user's pick on 2026-10-27).\nset VNP_TTS=fish\ncall \"%~dp0Start-VN-Player.bat\"\n")
rw(os.path.join(ROOT, 'Start-VN-Player-Breeze.bat'), [
    ("rem VN Player with the LOCAL Breeze voices (the setup before 2026-10-27): the same launcher as Start-VN-Player.bat with\nrem VNP_TTS=breeze, so lines are rendered by the Breeze server on port 8004 (start it: D:\\AI\\breeze-tts\\Start-Breeze.bat,\nrem or run Start-Story-Breeze.bat in the SillyTavern folder, which starts everything the old way).",
     "rem VN Player with the LOCAL Breeze voices: the same as Start-VN-Player.bat (Breeze is the default again since 2026-10-27),\nrem kept so VNP_TTS=breeze is explicit. Lines are rendered by the Breeze server on port 8004 (D:\\AI\\breeze-tts\\Start-Breeze.bat)."),
])
rw(os.path.join(ST, 'Start-Story.bat'), [
    ("rem Voices (2026-10-27): Fish Audio from the player (fish.key); the local Breeze server is NOT started. To run the old\nrem local voices instead, use Start-Story-Breeze.bat (Breeze on 8004 + the player in Breeze mode).",
     "rem Voices: the local Breeze server (port 8004, started by Start-With-Qdrant.bat) and the player in Breeze mode, the\nrem default again since 2026-10-27. Start-Story-Fish.bat runs the player on Fish Audio instead (STORY_TTS=fish)."),
    ("if not defined STORY_TTS set STORY_TTS=fish", "if not defined STORY_TTS set STORY_TTS=breeze"),
    ('if /i "%STORY_TTS%"=="breeze" (\n  if exist "C:\\Users\\seanr\\Documents\\vn-player\\Start-VN-Player-Breeze.bat" start "VN Player" /min cmd /c "C:\\Users\\seanr\\Documents\\vn-player\\Start-VN-Player-Breeze.bat"\n) else (\n  if exist "C:\\Users\\seanr\\Documents\\vn-player\\Start-VN-Player.bat" start "VN Player" /min cmd /c "C:\\Users\\seanr\\Documents\\vn-player\\Start-VN-Player.bat"\n)',
     'if /i "%STORY_TTS%"=="fish" (\n  if exist "C:\\Users\\seanr\\Documents\\vn-player\\Start-VN-Player-Fish.bat" start "VN Player" /min cmd /c "C:\\Users\\seanr\\Documents\\vn-player\\Start-VN-Player-Fish.bat"\n) else (\n  if exist "C:\\Users\\seanr\\Documents\\vn-player\\Start-VN-Player.bat" start "VN Player" /min cmd /c "C:\\Users\\seanr\\Documents\\vn-player\\Start-VN-Player.bat"\n)'),
])
rw(os.path.join(ST, 'Start-Story-Breeze.bat'), [
    ("rem The story stack with the LOCAL Breeze voices (the setup before 2026-10-27): the same launcher as Start-Story.bat\nrem with STORY_TTS=breeze, so Breeze TTS starts under its watchdog on port 8004 and the VN Player renders lines there.",
     "rem The story stack with the LOCAL Breeze voices: the same as Start-Story.bat (Breeze is the default again since\nrem 2026-10-27), kept so STORY_TTS=breeze is explicit."),
])
new(os.path.join(ST, 'Start-Story-Fish.bat'),
    "@echo off\nrem The story stack with the VN Player on Fish Audio voices: the same launcher as Start-Story.bat with STORY_TTS=fish\nrem (Breeze still starts, idle; the player renders lines through api.fish.audio with the key in vn-player\\fish.key).\nset STORY_TTS=fish\ncall \"%~dp0Start-Story.bat\"\n")
print('launchers updated')
