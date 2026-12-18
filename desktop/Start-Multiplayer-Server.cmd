@echo off
setlocal
cd /d "%~dp0"
curl.exe -fsS --max-time 2 http://127.0.0.1:4179/health >nul 2>nul
if not errorlevel 1 (
  echo Server multiplayer lokal sudah berjalan. Kembali ke game dan klik Coba lagi.
  pause
  exit /b 0
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js belum ditemukan. Pasang Node.js 24, lalu buka file ini lagi.
  echo https://nodejs.org/
  pause
  exit /b 1
)
if not exist "multiplayer\node_modules\ws" (
  echo Memasang komponen server multiplayer. Internet diperlukan untuk tahap ini.
  call npm ci --prefix multiplayer --ignore-scripts
  if errorlevel 1 (
    echo Pemasangan gagal. Periksa koneksi internet dan coba lagi.
    pause
    exit /b 1
  )
)
echo Server lokal akan berjalan di ws://127.0.0.1:4179
echo Biarkan jendela ini terbuka selama bermain.
node multiplayer\server.mjs
echo Server berhenti. Periksa pesan di atas jika tidak sengaja ditutup.
pause
