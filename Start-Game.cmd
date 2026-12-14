@echo off
setlocal
cd /d "%~dp0"
if not defined PORT set "PORT=4177"
echo Open http://127.0.0.1:%PORT%/ in Chrome. Press Ctrl+C in this window to stop the server.
where.exe node.exe >nul 2>nul
if not errorlevel 1 (
  node.exe server.mjs
) else (
  powershell.exe -NoProfile -Command "$runtime = Get-AppxPackage '*CodexPrimaryRuntime*' | Sort-Object Version -Descending | ForEach-Object { Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe' } | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1; if ($runtime) { & $runtime 'server.mjs' } else { Write-Host 'Install Node.js 22 or newer.'; exit 1 }"
)
if errorlevel 1 pause
