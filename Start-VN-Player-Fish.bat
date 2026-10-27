@echo off
rem VN Player with the Fish Audio voices (api.fish.audio, key in fish.key): the same launcher as Start-VN-Player.bat with
rem VNP_TTS=fish, so spoken lines are rendered on drama-3 and narration on the plain model. The default launcher uses the
rem local Breeze server instead (the user's pick on 2026-10-27).
set VNP_TTS=fish
call "%~dp0Start-VN-Player.bat"
