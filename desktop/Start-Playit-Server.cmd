@echo off
setlocal
cd /d "%~dp0"
echo Blessing Kart Racing - Server Playit UDP gratis
echo Biarkan jendela ini dan Playit Agent tetap aktif.
echo Target tunnel: 127.0.0.1:7777 UDP
if exist "..\Blessing Kart Racing.exe" if exist "..\resources\app\multiplayer\playit-server.mjs" (
  set ELECTRON_RUN_AS_NODE=1
  "..\Blessing Kart Racing.exe" "..\resources\app\multiplayer\playit-server.mjs"
  pause
  exit /b
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 tidak ditemukan. Gunakan ZIP Windows lengkap atau pasang Node.js 24.
  pause
  exit /b 1
)
if not exist "multiplayer\node_modules\ws" (
  call npm ci --prefix multiplayer --ignore-scripts
  if errorlevel 1 (
    echo Pemasangan gagal.
    pause
    exit /b 1
  )
)
node multiplayer\playit-server.mjs
pause
