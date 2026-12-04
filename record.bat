@echo off
title yashas OBS Recording Launcher
cd /d "%~dp0"

echo ==================================================
echo   yashas OBS Recording Launcher
echo ==================================================

echo Starting local OBS scenes server on http://127.0.0.1:8799/ ...
powershell -NoProfile -Command "$url = 'http://127.0.0.1:8799/api/health'; $ok = $false; try { $r = Invoke-RestMethod -Uri $url -TimeoutSec 1; if ($r.app -eq 'yashas-obs-scenes') { $ok = $true } } catch {}; if (-not $ok) { Start-Process -FilePath 'node' -ArgumentList 'serve.mjs' -WorkingDirectory (Get-Location).Path -WindowStyle Minimized; for ($i = 0; $i -lt 25; $i++) { Start-Sleep -Milliseconds 200; try { $r = Invoke-RestMethod -Uri $url -TimeoutSec 1; if ($r.app -eq 'yashas-obs-scenes') { break } } catch {} } }"

echo Opening Recording Control Deck (http://127.0.0.1:8799/recording/deck/) ...
start "" "http://127.0.0.1:8799/recording/deck/"

echo Launching OBS Studio (Recording Profile + Recording Scenes)...
start "" /D "C:\Program Files\obs-studio\bin\64bit" "C:\Program Files\obs-studio\bin\64bit\obs64.exe" --profile "yashas Record HQ 1080p60 NVENC" --collection "yashas Record HQ" --scene "Screen + Cam" --use-fake-ui-for-media-stream
