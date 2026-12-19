@echo off
setlocal
cd /d "%~dp0frontend"
if not exist "node_modules\next\package.json" (
  echo Instalando dependencias del frontend...
  call npm install
  if errorlevel 1 exit /b 1
)
echo.
echo AvizorChart - panel web en http://127.0.0.1:3000
echo.
call npm run dev
endlocal
