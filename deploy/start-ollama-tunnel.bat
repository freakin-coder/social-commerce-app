@echo off
title Vibe - Ollama Tunnel (keep this window open is NOT needed; it exits)
cd /d "%~dp0..\backend"

REM --- 1. Start ollama-proxy on 127.0.0.1:11500 if not already listening ---
netstat -ano | findstr ":11500" | findstr "LISTENING" >nul
if errorlevel 1 (
    echo Starting ollama-proxy...
    start "ollama-proxy" /min node scripts\ollama-proxy.js
    timeout /t 2 >nul
) else (
    echo ollama-proxy already running on :11500
)

REM --- 2. Make sure Tailscale Funnel is pointing at the proxy ---
"C:\Program Files\Tailscale\tailscale.exe" funnel --bg 11500 >nul 2>&1

REM --- 3. Quick self-check ---
curl -s -m 10 -o nul -w "Local proxy check: %%{http_code}" http://127.0.0.1:11500/api/tags
echo.
echo.
echo Public URL: https://laptop-lfob71uj.tailc3582b.ts.net
echo If the check above says 200, the AI advisor is live for the cloud backend.
pause
