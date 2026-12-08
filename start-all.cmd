@echo off
title AvizorChart - Arrancando servidores...

echo.
echo ==========================================
echo   AvizorChart - Iniciando servidores
echo ==========================================
echo.

REM ── Backend FastAPI (puerto 8000) ──────────────────────
start "AvizorChart BACKEND :8000" cmd /k "cd /d %~dp0backend && python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload"

REM Esperar 3 seg para que el backend levante antes del frontend
timeout /t 3 /nobreak >nul

REM ── Frontend Next.js (puerto 3000) ────────────────────
start "AvizorChart FRONTEND :3000" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo Abriendo http://localhost:3000 en el navegador...
timeout /t 5 /nobreak >nul
start "" "http://localhost:3000"
