   @echo off
title yashas OBS Stream Launcher
cd /d "%~dp0"

echo Starting local OBS scenes server on http://127.0.0.1:8765/ ...
powershell -NoProfile -Command "if (-not (Test-NetConnection -ComputerName 127.0.0.1 -Port 8765 -InformationLevel Quiet -WarningAction SilentlyContinue)) { Start-Process -FilePath 'node' -ArgumentList 'serve.mjs' -WorkingDirectory '%~dp0' -WindowStyle Minimized }"

timeout /t 1 /nobreak >nul
echo Launching OBS Studio with mic reactivity enabled...
start "" /D "C:\Program Files\obs-studio\bin\64bit" "C:\Program Files\obs-studio\bin\64bit\obs64.exe" --use-fake-ui-for-media-stream
