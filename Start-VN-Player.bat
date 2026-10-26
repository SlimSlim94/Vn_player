@echo off
rem VN Player: phone front end for the story, SillyTavern stays the engine (headless Chrome on this PC).
rem Needs SillyTavern (8000) and Breeze (8004) running; waits for SillyTavern, then keeps the player up (restarts it
rem 3 s after a crash, like Breeze's watchdog). Phone: http://100.92.189.70:8010/
rem Close the story chat in any SillyTavern tab first: two clients on one chat overwrite each other's saves.
pushd %~dp0
:wait
curl -s -o NUL --max-time 3 http://127.0.0.1:8000/ && goto run
echo Waiting for SillyTavern on port 8000...
timeout /t 4 /nobreak >NUL
goto wait
:run
echo Starting VN Player (Ctrl+C then Y to quit)...
node server.js
echo VN Player stopped (exit %errorlevel%). Restarting in 3 s...
timeout /t 3 /nobreak >NUL
goto run
