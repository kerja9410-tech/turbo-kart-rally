# Blessing Kart Racing

Versi uji lokal · Teluk Surya, Indonesia

## Aplikasi Windows x64

Ekstrak seluruh isi **Blessing-Kart-Windows-x64.zip**. Buka **Blessing Kart Racing.exe** di dalam folder hasil ekstraksi. Biarkan semua file pendamping di folder yang sama. Aplikasi sudah menyertakan runtime dan server lokal di 127.0.0.1 port 4178. Menutup aplikasi menghentikan server itu. Pengaturan aplikasi terpisah dari profil browser.

GitHub Actions menjalankan **Build Blessing Kart for Windows** saat kode masuk ke branch blessing atau main. Ambil ZIP di bagian Artifacts pada run yang berhasil. Untuk membuat ZIP sendiri, jalankan `node desktop/build-windows.mjs` dari akar source di Windows x64 dengan Node 24. Build pertama mengunduh runtime Electron, memverifikasi SHA-256 dan menguji pembukaan jendela game secara tersembunyi.

## Versi browser

Ekstrak seluruh ZIP. Di Windows klik dua kali Start-Game.cmd lalu buka [game lokal](http://127.0.0.1:4177/) di Chrome atau Edge dengan akselerasi grafis. Alternatif lintas platform dari direktori ini memakai Node.js 22+.

```sh
node server.mjs
```

Biarkan terminal aktif selama bermain. Tekan Ctrl+C di terminal untuk berhenti. Tidak perlu npm install atau internet untuk bermain. Jika alamat sudah dipakai oleh instance game yang aktif, gunakan tab tersebut. Buka melalui HTTP agar modul JavaScript bisa dimuat.

## Main

Tekan Enter, pilih pembalap, mode, bodi mobil, kelas dan jumlah lap, lalu Race. Teluk Surya mempertahankan jalur Palm Cove. Classic, Sprint dan Rally adalah paket bodi kosmetik. Statistik mengikuti delapan pembalap. Manual memakai input pemain. Autopilot menyetir dan memakai item. Endless tidak memiliki lap akhir. TikTok Interactive menyalakan Autopilot dan mencoba koneksi ke server perantara lokal. Tekan B selama balapan untuk mengambil alih atau kembali ke Autopilot.

| Tombol | Fungsi |
|---|---|
| W A S D atau panah | Gas, belok, rem dan mundur |
| Spasi saat berbelok | Drift, lepas untuk mini turbo |
| E, X, Shift kiri | Gunakan item |
| C | Lihat belakang |
| Esc atau P | Jeda, ulang, keluar |
| G / M | Grafis dan volume / bisu |
| T | Buka atau tutup Trigger Studio |
| L | Peringkat penonton |
| B | Alihkan Autopilot |

## Atur keystroke untuk tiap trigger

1. Buka **Trigger studio** dengan T atau klik tombol Studio. Pilih Support, Sabotage atau Special Cinematic. Semua 25 trigger awalnya tanpa keystroke.
2. Klik **Pilih tombol** di baris efek yang kamu mau. Tekan satu tombol atau kombinasinya. Kamu juga bisa memilih dari daftar dan menyalakan CTRL, ALT, SHIFT atau WIN. Periksa hasilnya lalu klik **Simpan**.
3. Di Blessfinity desktop, gunakan aksi **Keystroke** dengan nama tombol yang sama. Untuk kombinasi, gabungkan tombol dalam satu langkah dengan tanda +. Pilih mode tekan tombol. Kembalikan fokus ke game, tunggu GO, lalu coba aksinya.
4. Klik lagi tombol yang terpasang untuk mengganti atau **Hapus**. **Pindahkan** memindahkan kombinasi dari trigger sebelumnya. Hilangkan centang untuk menonaktifkan efek tanpa kehilangan pilihan tombol.

Tombol aktif saat balapan, termasuk saat memakai Autopilot. Setiap penekanan mengirim satu event bernama Keystroke dengan nilai bawaan efek. Menahan tombol tidak mengulang event. Kotak teks, menu dan jeda tidak memicu efek. Mapping mengalahkan kontrol bawaan saat balapan. Bila T dipakai, klik **Studio** di tengah bawah layar untuk membuka panel dan mengakses Pause. Esc menutup panel yang terbuka. Jika SHIFT dipakai sebagai bagian kombinasi, gunakan E atau X untuk item dan Spasi untuk drift.

Pengaturan tersimpan di perangkat ini per profil aplikasi atau browser. Windows dan browser bisa mengambil alih pintasan sistem. Gunakan tombol yang didukung aplikasi pengirim. Keystroke hanya mengirim tombol. Pakai API jika ingin mencantumkan nama penonton, foto, jumlah gift atau target khusus.

## Simulasi gift

Pilih Autopilot, tunggu GO, tekan T. Buka Simulation & gift combo untuk mengatur pengirim, jumlah, intensitas, durasi dan target. Biarkan durasi kosong untuk nilai bawaan tiap efek. Tekan Test untuk melihat efek langsung di lintasan. Stress ×50 memasukkan 50 permintaan simulasi yang dapat digabungkan. Reset effects menghapus efek aktif dan antrean. Esc menutup panel. Tes ikut dihitung dalam skor simulasi. Mulai ulang sebelum siaran.

Support membantu pembalap, Sabotage mengganggu. Special Cinematic memiliki pilihan tim untuk skor. Gunakan target rival bila ingin mengarahkan serangan khusus ke lawan. Efek area dapat mengenai kart lain. Periksa [protokol dan integrasi](docs/BLESSFINITY.md) untuk aplikasi pengirim. Label Connected berarti game terhubung ke server lokal. Game tidak melakukan login TikTok.

## Kualitas dan batas versi

Game memakai Three.js WebGL2. Mulai dengan High pada 720p dan coba Medium atau batasi FPS bila aplikasi siaran kehilangan frame. Render scale dikalikan tinggi pilihan dan mengikuti aspek jendela, maksimum 4096 × 2160. Pengaturan, status enable setiap trigger dan tim khusus disimpan di profil browser. Pengujian host bersama aplikasi siaran dan uji durasi panjang masih diperlukan.

## Pengujian dari source

Jalankan `node qa/queue.mjs` dan `node qa/keystrokes.mjs` untuk menguji antrean dan pemetaan 25 trigger. Untuk tes antarmuka, sediakan Playwright yang dapat diakses Node.js dan Google Chrome, lalu jalankan `node qa/check.cjs keys`. Setelah membuat build Windows, jalankan `node qa/desktop.cjs` untuk menguji aplikasi dengan profil sementara. Pengujian ini memakai input simulasi dan server lokal.

## Lisensi

Berbasis [Turbo Kart Rally](https://github.com/bridge-mind/turbo-kart-rally) © 2026 BridgeMind. Sertakan [LICENSE](LICENSE) dalam salinan atau distribusi substansial. Three.js r170 beserta addon berlisensi MIT di vendor/THREE-LICENSE.txt. Font Latin Lilita One, Nunito dan Racing Sans One dari paket Fontsource 5.3.1 disertakan bersama teks SIL Open Font License masing-masing di vendor/. Visual dunia dan audio dibentuk secara prosedural. Tidak ada file aset dari game referensi.
