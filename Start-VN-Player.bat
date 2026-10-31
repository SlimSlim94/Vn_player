@echo off
rem VN Player: phone front end for the story, SillyTavern stays the engine (headless Chrome on this PC).
rem Needs SillyTavern (8000); waits for it, then keeps the player up (restarts it 3 s after a crash). Phone:
rem http://100.92.189.70:8010/  Voices: the local Breeze server (port 8004, VNP_TTS=breeze, the default again since
rem 2026-10-27 after an A/B against Fish Audio). Start-VN-Player-Fish.bat runs the Fish Audio voices instead (fish.key;
rem spoken lines on drama-3, narration on the plain model). tts-provider.txt next to server.js (one word: fish or breeze)
rem overrides both, so a running launcher switches on the next restart; since 2026-10-31 it says fish.
rem Close the story chat in any SillyTavern tab first: two clients on one chat overwrite each other's saves.
pushd %~dp0
:wait
curl -s -o NUL --max-time 3 http://127.0.0.1:8000/ && goto run
echo Waiting for SillyTavern on port 8000...
timeout /t 4 /nobreak >NUL
goto wait
:run
if not defined VNP_TTS set VNP_TTS=breeze
echo Starting VN Player (voices: %VNP_TTS%; Ctrl+C then Y to quit)...
node server.js
echo VN Player stopped (exit %errorlevel%). Restarting in 3 s...
timeout /t 3 /nobreak >NUL
goto run
