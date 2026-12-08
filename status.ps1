# AvizorChart — Estado rápido de servidores
# Uso: .\status.ps1

function Test-Port($port) {
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $tcp.Connect("127.0.0.1", $port)
        $tcp.Close()
        return $true
    } catch { return $false }
}

Write-Host ""
Write-Host "── Estado AvizorChart ──" -ForegroundColor DarkYellow

$be = Test-Port 8000
$fe = Test-Port 3000

Write-Host ("Backend  :8000  " + $(if ($be) { "✓ VIVO" } else { "✗ PARADO" })) -ForegroundColor $(if ($be) { "Green" } else { "Red" })
Write-Host ("Frontend :3000  " + $(if ($fe) { "✓ VIVO" } else { "✗ PARADO" })) -ForegroundColor $(if ($fe) { "Green" } else { "Red" })
Write-Host ""

if ($fe) {
    Write-Host "→ http://localhost:3000" -ForegroundColor Cyan
}
