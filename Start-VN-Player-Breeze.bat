@echo off
rem VN Player with the LOCAL Breeze voices (the setup before 2026-10-27): the same launcher as Start-VN-Player.bat with
rem VNP_TTS=breeze, so lines are rendered by the Breeze server on port 8004 (start it: D:\AI\breeze-tts\Start-Breeze.bat,
rem or run Start-Story-Breeze.bat in the SillyTavern folder, which starts everything the old way).
set VNP_TTS=breeze
call "%~dp0Start-VN-Player.bat"
