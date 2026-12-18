# Progres Blessing Kart Racing

## Dasar
- Cabang blessing-online dibuat dari origin/blessing fd606df (bersih). Tidak ada AGENTS.md. Dibaca ARCHITECTURE.md, README dan workflow Windows.
- Game memakai Three.js lokal, Electron dan server loopback untuk game dan Blessfinity. Server internet akan terpisah. Teluk Surya terukur 2116 m pada layar judul Chromium.
- Sebelum perubahan, tes queue dan keystrokes lulus (25 ID). Pilihan awal 1/3/5, mode Endless mengatur Infinity setelah pemasangan dunia.
- Urutan berikutnya meliputi lap, server dan klien, trigger, lintasan, QA dan distribusi. Tidak ada deploy publik.

## Lap
Menu kini 1–10, default 3, migrasi indeks pilihan lama ke nilai lap. Tes node qa/laps.mjs menggerakkan progres sintetis melalui RaceManager untuk semua pilihan, termasuk melewatkan checkpoint dan memeriksa hasil. Lulus. Belum uji berkendara.

## Server
Server Node + ws dibatasi 4 pemain/ruang, 45 pesan/detik/socket, 1536 byte/pesan. node qa/rooms.mjs lulus dengan empat koneksi WebSocket sintetis, menolak yang kelima, memeriksa pengaturan, siap, jam mulai, checkpoint, pesan C01, satu putus dan hasil identik. Belum menunjukkan empat game berjalan. Server lokal Blessfinity tetap terikat ke 127.0.0.1.

## Klien multiplayer
Dua profil Chromium lokal melalui menu, kode, siap, GO, gas manual lalu Autopilot sampai finis Teluk Surya 1 lap. Hasil sama 54,990 dan 60,286 detik. Pada pengujian ini qa/online.cjs melewati render GPU akhir. S01 melalui F7, S06 dan C01 intensitas 3 membuat objek efek di kedua scene, dengan boost, beku dan tumble. Pengujian pertama gagal pada efek beruntun. Pembatas diubah ke enam efek per detik dengan cooldown per ID. Belum menguji semua efek atau TikTok. Penggunaan item disiarkan, pickup dan fisika lokal. Target berikutnya lintasan desa dan putus koneksi klien game.
