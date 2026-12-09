@echo off
title yashas OBS Stream Launcher
cd /d "%~dp0"

echo ==================================================
echo   yashas OBS Go Live Launcher
echo ==================================================

node set-stream.mjs %*
if errorlevel 1 (
    echo.
    pause
    exit /b 1
)

echo Starting local OBS scenes server on http://127.0.0.1:8799/ ...
powershell -NoProfile -Command "$url = 'http://127.0.0.1:8799/api/health'; $ok = $false; try { $r = Invoke-RestMethod -Uri $url -TimeoutSec 1; if ($r.app -eq 'yashas-obs-scenes') { $ok = $true } } catch {}; if (-not $ok) { Start-Process -FilePath 'node' -ArgumentList 'serve.mjs' -WorkingDirectory (Get-Location).Path -WindowStyle Minimized; for ($i = 0; $i -lt 25; $i++) { Start-Sleep -Milliseconds 200; try { $r = Invoke-RestMethod -Uri $url -TimeoutSec 1; if ($r.app -eq 'yashas-obs-scenes') { break } } catch {} } }"

echo Ensuring OBS scene collection is installed...
if not exist "%APPDATA%\obs-studio\basic\scenes" mkdir "%APPDATA%\obs-studio\basic\scenes"
if not exist "%APPDATA%\obs-studio\basic\scenes\yashas_Stream_HQ.json" (
    copy /Y "%~dp0obs-scenes\yashas_Stream_HQ.json" "%APPDATA%\obs-studio\basic\scenes\yashas_Stream_HQ.json" >nul
)

echo Launching OBS Studio (Stream Profile)...
start "" /D "C:\Program Files\obs-studio\bin\64bit" "C:\Program Files\obs-studio\bin\64bit\obs64.exe" --profile "yashas HQ 1080p60 NVENC" --collection "yashas Stream HQ" --scene "Starting Soon" --use-fake-ui-for-media-stream
