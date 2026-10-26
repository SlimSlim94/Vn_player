@echo off
rem VN Player: phone front end for the story, SillyTavern stays the engine (headless Chrome on this PC).
rem Needs SillyTavern (8000) and Breeze (8004) running. Phone: http://100.92.189.70:8010/
rem Close the story chat in any SillyTavern tab first: two clients on one chat overwrite each other's saves.
pushd %~dp0
node server.js
pause
popd
