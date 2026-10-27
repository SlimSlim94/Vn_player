@echo off
rem VN Player with the LOCAL Breeze voices: the same as Start-VN-Player.bat (Breeze is the default again since 2026-10-27),
rem kept so VNP_TTS=breeze is explicit. Lines are rendered by the Breeze server on port 8004 (D:\AI\breeze-tts\Start-Breeze.bat).
set VNP_TTS=breeze
call "%~dp0Start-VN-Player.bat"
