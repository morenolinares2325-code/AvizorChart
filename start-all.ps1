$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host ""
Write-Host "==========================================" -ForegroundColor DarkYellow
Write-Host "  AvizorChart v2.4 - Iniciando servidores" -ForegroundColor Yellow
Write-Host "==========================================" -ForegroundColor DarkYellow
Write-Host ""

Write-Host "Arrancando Backend  :8000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload"

Start-Sleep -Seconds 3

Write-Host "Arrancando Frontend :3000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Start-Sleep -Seconds 5

Write-Host "Abriendo http://localhost:3000" -ForegroundColor Green
Start-Process "http://localhost:3000"

Write-Host ""
Write-Host "Servidores iniciados." -ForegroundColor Green
Write-Host ""
