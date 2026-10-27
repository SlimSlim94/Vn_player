@echo off
rem VN Player: phone front end for the story, SillyTavern stays the engine (headless Chrome on this PC).
rem Needs SillyTavern (8000); waits for it, then keeps the player up (restarts it 3 s after a crash). Phone:
rem http://100.92.189.70:8010/  Voices (2026-10-27): Fish Audio through fish.key (VNP_TTS=fish, the default when the
rem key exists; spoken lines on drama-3, narration on the plain model). Start-VN-Player-Breeze.bat runs the old local
rem Breeze voices (port 8004) instead.
rem Close the story chat in any SillyTavern tab first: two clients on one chat overwrite each other's saves.
pushd %~dp0
:wait
curl -s -o NUL --max-time 3 http://127.0.0.1:8000/ && goto run
echo Waiting for SillyTavern on port 8000...
timeout /t 4 /nobreak >NUL
goto wait
:run
if not defined VNP_TTS set VNP_TTS=fish
echo Starting VN Player (voices: %VNP_TTS%; Ctrl+C then Y to quit)...
node server.js
echo VN Player stopped (exit %errorlevel%). Restarting in 3 s...
timeout /t 3 /nobreak >NUL
goto run
