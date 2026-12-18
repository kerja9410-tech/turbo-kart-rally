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

## Desa Padi Emas
Jalur baru 3413,99 m, 31 titik kontrol, 45 kotak, dua ramp, jembatan, sawah bertingkat, rumah, warung, bendera, kelapa dan perbukitan. Semua model dibuat dengan geometri dan CanvasTexture proyek. Tidak ada aset pihak ketiga baru.

DRAW=1 node qa/courses.cjs lulus dengan Chromium dan simulasi dipercepat 30 langkah/detik simulasi. Menu, daftar 25 trigger di Studio, respawn, 1000 sampel jalur, checkpoint, 7 AI dan item diuji. Autopilot finis 1 dan 10 lap Desa, 5 lap Teluk. Endless masuk lap berikutnya. Tiga frame 3D desa dilihat pada mode Low dengan SwiftShader. Belum ada tolok ukur FPS GPU fisik. Tambahan rumpun padi dan pagar beranda akan diuji ulang.

## Empat klien dan item
- Desa, empat profil Chromium, gas manual lalu Autopilot. Empat melihat kondisi boost, beku, tumble dan shrink dari Lightning yang diberikan oleh tes. Satu profil ditutup. Tiga lainnya menyelesaikan satu lap dengan urutan dan waktu identik (103,175 / 104,128 / 104,778 detik) serta satu DNF.
- Tes pertama empat klien tidak mendeteksi hit C01. Serangan bisa meleset dari mobil. Uji ulang memanggil respawn biasa ke tengah jalur saat menguji C01 intensitas 3. Dua frame 3D terpisah dari tes dua klien Teluk memperlihatkan naga dan semburan api dari kedua kamera di docs/screenshots/dragon-0.jpg dan dragon-1.jpg.
- Ditambahkan keputusan server untuk perebutan kotak dan waktu muncul kembali. Tes protokol dua klaim kotak yang sama lulus. Hasil roulette, proyektil dan tabrakan tetap dihitung di klien. Mobil DNF disembunyikan.

## Build dan panduan
- LAPS=2 CAPTURE=1 dengan dua klien Teluk Surya lulus. Waktu bersama 118,066 dan 118,665 detik, dua entri lap per pemain. Port server diganti ke 4180 untuk uji ini. Pengambilan frame hanya pada saat Dragon Attack, tanpa render terus-menerus.
- node build.mjs berhasil. Pemeriksaan sintaks JS, qa/queue.mjs, qa/keystrokes.mjs, qa/laps.mjs dan qa/rooms.mjs lulus. Linux menolak build Windows sesuai pemeriksaan platform. Workflow Windows diperluas untuk cabang blessing-online, tes lap dan server. ZIP dirancang menyertakan sumber server opsional tanpa node_modules.
- Panduan ada di docs/MULTIPLAYER.md. Perlu verifikasi artifact Windows, tes ulang empat pemain hingga finis, uji internet setelah ada izin hosting, serta tes panjang dan kombinasi trigger.

## Verifikasi akhir
- Commit 2fcd2dd berhasil di [Windows Actions 50256286680](https://github.com/kerja9410-tech/turbo-kart-rally/actions/runs/50256286680). Tes Node, pembukaan jendela tersembunyi dan upload ZIP sukses. Pemeriksaan isi ZIP ditambahkan untuk build berikutnya. Pengujian gameplay langsung di Windows masih diperlukan.
- PLAYERS=4 COURSE=desa dengan Chromium lokal tanpa render akhir berkelanjutan lulus. Semua finis (P2 96,668 / P3 98,892 / P1 99,672 / P4 100,974 detik). Empat adalah batas yang diterapkan dan diuji. Ini tidak membuktikan kapasitas server publik.
- SWEEP=1 node qa/online.cjs lulus. Kedua profil bergantian memicu S01–S10, D01–D10 dan C01–C05 melalui Studio, masing-masing 1,2 detik. Diperiksa nama objek dalam scene, kesamaan indeks target, penghapusan objek dan pemberitahuan ketika socket ditutup. Hanya S01, S06 dan C01 yang diperiksa perubahan kondisi mobilnya secara khusus. Gambar naga memakai dua kamera dari uji terpisah.
- Uji ulang qa/courses.cjs dengan detail akhir lulus. Uji tambahan versi tanpa modifikasi di Chromium WebGL perangkat lunak mencapai GO dan mengemudi di Desa tanpa galat. Sampel pendek enam frame sekitar 1,87 FPS di Low pada mesin virtual dua CPU. Render di sini terlalu lambat untuk mengukur pengalaman pengguna GPU. Hasil gambar di docs/screenshots/desa.jpg dan sawah.jpg.
- Lanjutkan dengan uji di dua lokasi menggunakan WSS setelah izin hosting, Windows dengan GPU dan Blessfinity nyata, beban siaran, kombinasi efek, latensi dan validasi tabrakan. Tidak ada pemasangan server publik, pembelian atau akun baru.

## Perbaikan pesan koneksi
- Pemain Windows melaporkan lobi menampilkan “Koneksi terputus”. Reproduksi dengan server multiplayer mati berhasil.
- Lobi kini menampilkan alamat yang gagal, petunjuk menjalankan server lokal, dan tombol Coba lagi.
- ZIP Windows menambahkan `Server/Start-Multiplayer-Server.cmd` yang memeriksa Node.js, memasang `ws` saat pertama kali diperlukan, lalu menjalankan server. Panduan dan pemeriksaan isi ZIP di workflow diperbarui.
- Tes Chromium lokal melewati urutan server mati → pesan bantuan → server hidup dan `/health` OK → Coba lagi → kode ruangan tampil. Lulus. Build Windows baru perlu diperiksa melalui Actions.
- Windows Actions untuk commit `4cde9b1` berhasil pada run 50261694013. Pembukaan aplikasi tersembunyi, pemeriksaan file peluncur dalam ZIP dan upload artifact lulus. File `.cmd` belum dicoba langsung pada PC pengguna.

## Server ruangan otomatis pada aplikasi Windows
- Pengguna masih melaporkan kesalahan koneksi dengan alamat default `ws://127.0.0.1:4179`. Penyebab pastinya di PC pengguna belum dapat dipastikan dari foto. Alur yang mengharuskan membuka peluncur server terpisah terlalu mudah terlewat.
- Aplikasi Electron sekarang mencoba menjalankan server ruangan yang dibundel pada loopback port 4179 saat membuka game. Server game dan Blessfinity tetap pada port 4178. Server ruangan khusus tetap dapat dijalankan untuk LAN atau internet.
- Peluncur `.cmd` tetap tersedia sebagai cadangan. Build Windows sekarang membundel pustaka `ws` untuk server ruangan internal. Perlu uji Windows Actions dan percobaan langsung pada PC pengguna. Alamat loopback belum memberi akses dari internet.
- Windows Actions run 50264402490 untuk commit `5a8b6c8` lulus, termasuk pembukaan aplikasi dengan pemeriksaan `roomServer.listening`, verifikasi file `ws` di ZIP dan upload artifact. Masih perlu dicoba pada PC pengguna yang melaporkan kesalahan.

## Kode ruangan dari server berbeda
- Pengguna melaporkan pesan “Ruangan tidak tersedia, penuh, atau sudah mulai” setelah menekan **Gabung dengan kode**. Foto menunjukkan alamat `ws://127.0.0.1:4179`. Koneksi sudah sampai ke suatu server, tetapi belum dapat dipastikan dari foto apakah pemilik berada di komputer lain atau kodenya sudah kedaluwarsa. Pada dua komputer, alamat loopback ini memang menuju dua server yang terpisah.
- Server sekarang membedakan kode tidak ditemukan, ruangan penuh, balapan sudah dimulai dan pengaturan pembalap/lintasan tidak valid. Lobi menjelaskan bahwa kode dari komputer lain tidak tersedia pada server lokal, lalu memungkinkan koreksi alamat/kode langsung. Panduan menyebut penyebab dan cara mengatasinya.
- `node qa/rooms.mjs` lulus untuk penolakan kode hilang dan lap tidak valid, serta alur empat socket. `node qa/lobby-errors.cjs` lulus: kode acak mendapat pesan khusus, lalu dua browser lokal bergabung ke ruangan valid pada server yang sama. Pemeriksaan startup Windows diperluas agar benar-benar membuat ruangan melalui WebSocket dari aplikasi. Pengujian dua komputer yang sesungguhnya masih harus dilakukan.
- Windows Actions run 50266897520 untuk commit `f82254f` lulus: tes Node, pembukaan aplikasi dan pembuatan ruangan dari Electron, verifikasi ZIP, serta upload artifact. Pengujian dua komputer atau dua lokasi internet tetap belum dilakukan.

## Persiapan server publik
- Pengguna mengizinkan pemasangan server multiplayer publik. Belum ada akun hosting yang tersambung di lingkungan ini; koneksi Render diminta melalui aplikasi. Tidak ada akun atau layanan berbayar yang dibuat.
- Ditambahkan `render.yaml` untuk satu proses Node dengan health check dan paket gratis uji awal. Klien menyiapkan URL WSS bawaan yang akan diisi **setelah** endpoint benar-benar tersedia dan uji dua klien lolos. Bila ada endpoint publik valid, pengaturan server disembunyikan sebagai pilihan lanjutan dan nilai `127.0.0.1` tersimpan dari build lama dipindahkan ke endpoint bawaan. Saat ini URL masih kosong sehingga build tetap memakai server lokal.
- `node qa/rooms.mjs`, `node qa/lobby-errors.cjs`, `node build.mjs` dan pemeriksaan sintaks lulus setelah persiapan. Langkah berikutnya ialah menghubungkan hosting, deploy, uji dari luar, menanam URL yang terbukti berfungsi, kemudian build Windows dan uji lagi. Belum mengklaim layanan online tersedia.
