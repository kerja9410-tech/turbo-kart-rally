# Multiplayer Blessing Kart Racing

## Mulai di Windows

1. Buka [Actions](https://github.com/kerja9410-tech/turbo-kart-rally/actions/workflows/windows.yml), pilih run **Build Blessing Kart for Windows** yang sukses di cabang **blessing-online-playit** (versi Playit) atau **blessing-online** (versi lama). Cocokkan commit antarpemain. Unduh **Blessing-Kart-Windows-x64.zip** dari **Artifacts**. GitHub mungkin meminta login. Artifact bisa kedaluwarsa.
2. Ekstrak semuanya, buka **Blessing Kart Racing.exe**. Simpan file pendamping di folder yang sama. Aplikasi menyalakan server ruangan lokal otomatis. Bermain pada satu komputer tidak memerlukan instalasi Node.
3. Tekan Enter. Pilih pembalap dan bodi. Untuk offline pilih Track dan 1–10 pada LAPS, lalu Race. Endless tetap tanpa batas. Teluk Surya sekitar 2,12 km dan Desa Padi Emas sekitar 3,41 km.
4. Untuk bermain bersama pilih **Mode → Multiplayer → Lobi**. Masukkan alamat server di layar lobi. Alamat disimpan di profil lokal. Masukkan hanya alamat dari penyelenggara tepercaya, tanpa token atau kata sandi.
5. Pemain pertama klik **Buat ruangan** dan bagikan enam angka secara pribadi. Pemain lain pakai server yang sama, isi kode dan klik **Gabung**. Nomor P1–P4 mengikuti urutan daftar, termasuk bila karakter sama.

Jika **Gabung** menampilkan “Kode ruangan tidak ditemukan” padahal pemilik sudah membuat ruangan, periksa alamat server di kedua layar. `ws://127.0.0.1:4179` selalu menunjuk komputer pemain itu sendiri. Dua komputer yang sama-sama memakai alamat tersebut justru terhubung ke dua server yang berbeda. Kode juga hilang bila server pemilik berhenti atau game Windows yang menjalankan server lokal ditutup. Pemilik harus tetap berada di lobi, dan semua pemain perlu tersambung ke satu server yang dapat dijangkau bersama. Untuk jaringan rumah gunakan petunjuk LAN di bawah; untuk lokasi berbeda gunakan server internet dengan WSS. Setelah alamat benar, buat ruangan baru dan bagikan kode barunya.
6. Pemilik memilih lintasan dan lap di lobi. Perubahan pilihan menghapus status siap. Semua orang termasuk pemilik klik **Siap**. Setelah minimal dua orang siap dan tidak ada yang menunggu, pemilik klik **Mulai balapan**. Game menunggu semua klien memuat lalu menghitung mundur.
7. Pakai WASD atau panah. Tekan B setelah GO untuk Autopilot. Esc atau P membuka pilihan keluar sambil balapan terus berjalan. Pertahankan jendela aktif. Sesudah finis tunggu tabel bersama lalu pilih Main Menu. Buat kode baru untuk pertandingan berikutnya.

## Playit.gg gratis (UDP) — antar jaringan tanpa hosting berbayar

Gunakan **build Windows 1.2.0 atau lebih baru** pada setiap PC. WebSocket yang lama tetap tersedia. Playit UDP hanya tersedia melalui aplikasi Windows (browser biasa dari source tidak mempunyai penghubung UDP native).

### PC penyelenggara — cukup satu

1. Jalankan Playit Agent dan pastikan status **Online**.
2. Di dashboard Playit buat/pakai tunnel **Other software → UDP (Free)**, satu port, local address **127.0.0.1**, local port **7777**, region **Automatic (Free)**. Jangan arahkan ke port game/Blessfinity 4178.
3. Buka **Blessing Kart Racing.exe** (server ruangan dan relay UDP berjalan otomatis). Biarkan game dan Playit Agent terbuka. Alternatif: jalankan **Server/Start-Playit-Server.cmd** dari ZIP lengkap untuk server terpisah, lalu buka game jika ingin ikut bermain. Jangan menjalankan dua server pada port yang sama.
4. Salin **alamat publik beserta PORT publik** yang diberikan Playit, misalnya `nama.playit.gg:12345` (contoh, bukan alamat asli). Port publik mungkin berbeda dari 7777.
5. Dari source, setelah `npm ci --prefix multiplayer --ignore-scripts`, jalankan `npm run start:playit --prefix multiplayer` untuk server terpisah.

### Semua PC pemain

1. Buka game → Mode Multiplayer → Lobi → Alamat server.
2. Pilih **Playit.gg (UDP gratis)** pada Jenis koneksi.
3. Tempel alamat publik dengan port dari langkah 4, tanpa kata sandi. Jangan masukkan `127.0.0.1` pada PC pemain atau awalan ws:// ketika memilih UDP. Alamat dan pilihan mode tersimpan terpisah dari WebSocket.
4. Satu pemain membuat ruangan dan membagikan kode enam angka. Pemain lain memakai alamat yang sama dan klik Gabung. Banyak ruangan menggunakan satu server. Maksimum empat pemain per ruangan; sampai 16 koneksi bersamaan dalam empat ruangan telah diuji secara lokal.
5. Semua klik Siap; pemilik memilih lintasan dan jumlah lap. Setelah selesai, buat kode room baru.

Jika tunnel tidak merespons: pastikan Playit Agent online di PC penyelenggara, server/game berjalan, tunnel benar-benar UDP dan menuju port lokal 7777, serta alamat serta port publik yang dimasukkan benar. Coba dua PC dengan koneksi internet berbeda dulu. PC penyelenggara harus tetap menyala dan tidak sleep, termasuk ketika tidak ikut bermain. Jika Wi-Fi putus atau PC mati, server dan ruang tidak bisa diakses.

UDP mode mempertahankan protokol ruangan yang sama dengan WebSocket melalui penghubung native lokal. Paket diakui, diurutkan dan dikirim ulang saat hilang; fragmentasi dibatasi. Simulasi paket hilang dan tidak berurutan, room campuran WS/UDP, start, lap, gift, item dan hasil bersama telah diuji lokal. Belum diuji melalui relay Playit sesungguhnya atau dengan 16 PC yang merender game sambil live. Latensi, kapasitas dan availability paket gratis tidak dijamin. Tidak ada enkripsi/autentikasi pengguna pada mode UDP; gunakan dengan host tepercaya dan bagikan kode ruang secara pribadi. Sesi yang benar-benar putus tidak dipulihkan di tengah balapan.

## Server lokal dan server internet

**Game** berjalan di tiap komputer. Versi Windows menjalankan server game dan Blessfinity lokal pada 127.0.0.1 port 4178 serta server ruangan lokal pada port 4179. Untuk versi browser dari source jalankan `node server.mjs` di akar proyek dan buka http://127.0.0.1:4177/. Server game juga menangani API Blessfinity pribadi. Jangan buka port 4177 atau 4178 ke internet, jangan meneruskan API atau token ke layanan hosting.

**Server multiplayer khusus** diperlukan bila komputer pemain lain berada di jaringan berbeda atau server harus dapat diakses dari LAN. Jalankan satu server yang dapat dijangkau semua pemain. Pasang Node.js 24 LTS dan npm di komputer penyelenggara. Buka terminal di akar source atau dalam folder **Server** dari ZIP Windows. Jalankan dua perintah berikut.

Untuk tes cepat pada satu komputer Windows, buka game lalu pilih `ws://127.0.0.1:4179` di lobi. Bila muncul pesan **Koneksi terputus**, tutup dan buka kembali game. Cek `http://127.0.0.1:4179/health` pada komputer yang sama. Respons `OK` menandakan server berjalan. Jika server lokal tetap gagal, `Server/Start-Multiplayer-Server.cmd` dapat menjalankannya secara terpisah. Peluncur ini membutuhkan Node.js dan internet saat memasang komponen pertama kali.

```sh
npm ci --prefix multiplayer --ignore-scripts
node multiplayer/server.mjs
```

Perintah pertama mengunduh pustaka ws sesuai lockfile dan perlu internet saat pemasangan. Biarkan terminal kedua program tetap terbuka. Ctrl+C menghentikan server dan menghapus ruangan. Cek http://127.0.0.1:4179/health untuk respons OK.

- **Satu PC** — buka satu aplikasi Windows dan satu browser di `http://127.0.0.1:4178/`, lalu gunakan alamat lobi `ws://127.0.0.1:4179` pada keduanya. Electron membatasi satu instance. Browser dapat memperlambat tab tersembunyi.
- **LAN tepercaya** — di PowerShell set `$env:HOST="0.0.0.0"` sebelum menjalankan server multiplayer, lalu izinkan TCP 4179 hanya di jaringan privat. Jika server khusus dan game berjalan di PC yang sama, mulai server khusus lebih dulu agar port 4179 tersedia. Setelah itu buka game. Gunakan IP LAN komputer server, misalnya `ws://192.168.1.20:4179`. Setiap pemain tetap membuka game lokal sendiri.
- **Internet** — alamat 127.0.0.1 selalu menunjuk komputer masing-masing. **Kode ruangan hanya berlaku di satu server aktif**. Kode tidak membuat server lokal dapat diakses teman dari luar jaringan.

## Memasang server internet

Endpoint publik belum aktif. Berkas `render.yaml` di akar repo menyiapkan satu layanan web Render dengan paket gratis untuk uji awal. Pilih cabang `blessing-online` atau `blessing-online-playit` saat menghubungkan repositori. Layanan gratis dapat tidur saat sepi, memiliki batas sumber daya dan tidak cocok dijanjikan selalu aktif. Jangan naik ke paket berbayar tanpa persetujuan pemilik. Setelah layanan aktif, uji `/health` serta dua klien dari alamat internet berbeda sebelum alamat WSS dimasukkan sebagai bawaan build Windows. Alternatifnya gunakan layanan web Node yang mendukung koneksi WebSocket jangka panjang dan TLS, atau VPS. Pengaturan berikut memakai akar repo cabang blessing-online atau isi folder Server saja.

| Pengaturan | Nilai |
|---|---|
| Runtime | Node 24 |
| Build | `npm ci --prefix multiplayer --ignore-scripts` |
| Start | `node multiplayer/server.mjs` |
| Environment | `HOST=0.0.0.0` dan PORT dari penyedia |
| Health check | `/health` |
| Replika | Satu proses aktif. Memori ruang tidak dibagi antarmesin |
| Domain | HTTPS dengan WebSocket upgrade di jalur / |

Di VPS jalankan proses dengan pengelola layanan agar otomatis hidup lagi. Biarkan server terikat pada loopback dan pasang reverse proxy ber-TLS di mesin yang sama. Contoh Caddyfile dengan DNS domain yang diarahkan ke VPS dan port publik 80/443 berikut memakai domain contoh.

```caddyfile
balap.example.com {
    reverse_proxy 127.0.0.1:4179
}
```

Uji `https://balap.example.com/health` dari jaringan lain. Berikan **wss://balap.example.com/** kepada semua pemain dan lakukan uji balapan dua jaringan sampai hasil tampil. Gunakan domain asli dan pastikan proxy tidak memutus WebSocket aktif. Periksa latensi, kehilangan koneksi, dan pemakaian CPU, memori serta transfer data. Tidak perlu GPU atau database untuk server ini. Biaya tergantung jam aktif, kapasitas, domain dan lalu lintas. Paket gratis bisa tidur atau membatasi koneksi. Gunakan satu instance selalu aktif saat live. Restart akan memutus pertandingan.

## Gift dan keystroke

Buka T atau Trigger Studio. Pilih tombol untuk setiap efek lalu simpan. Di Blessfinity masing-masing PC, petakan gift ke Keystroke dengan kombinasi yang sama. Fokuskan game dan tunggu GO. Coba tombol biasa atau Test di Studio dulu. Bila memakai API lokal, pilih Connect di panel Blessfinity seperti di [panduan integrasi](BLESSFINITY.md). Status Connected di panel itu hanya untuk integrasi lokal.

- Efek pribadi menarget mobil pengirim. S06/S07 default ke lawan. Target simulasi mengikuti pengaturan Studio. Pengirim memilih kart target dan server meneruskan ID sumber, target, efek, durasi, jumlah dan intensitas. Nama, avatar, token, pemetaan tombol dan peringkat penonton tetap lokal.
- Pengaturan enable membatasi pemicu dari perangkat sendiri. Peristiwa dari pemain lain diputar ulang untuk pertandingan. Reset effects hanya membersihkan antrean milik pengirim di PC itu. Hindari Stress ×50 saat online.
- Semua 25 ID tetap tersedia. Uji lokal perwakilan mencakup S01 Nitro Boost, S06 Freeze Enemy dan C01 Dragon Attack. Naga menyembur di area lintasan sehingga mobil dapat menghindar. Pada dua klien lokal, setiap ID diuji bergantian dengan durasi 1,2 detik. Objek efek muncul, memilih mobil yang sama dan menghilang setelah selesai. Ini termasuk Meteor Apocalypse, Giant Tornado, Alien Abduction dan Giant Monster. Dampak fisika individual 22 efek lain belum diverifikasi. Efek serentak, cooldown, perlindungan dan waktu tampilan dapat berbeda. Blessfinity asli dan TikTok Live perlu uji langsung.

## Batas uji

- Maksimum empat pemain, tanpa AI pengisi slot. Empat profil Chromium lokal menyelesaikan satu lap Desa Padi Emas dalam tes otomatis tanpa render GPU terus-menerus. Server menyamakan konfigurasi, waktu mulai, progres dari laporan mobil, checkpoint tengah, lap, urutan dan waktu finis. Waktu finis memakai saat laporan diterima sehingga latensi berpengaruh. Satu mobil dikendalikan oleh satu klien. Mobil lain dihaluskan antar pembaruan hingga 20 kali/detik.
- Server menerima klaim kotak pertama dan menyiarkan pemakaian item. Hasil undian, proyektil, tabrakan, posisi efek area dan kerusakan dihitung lokal. Ada risiko perbedaan antarklien. Gunakan bersama pemain tepercaya. Belum ada autentikasi, proteksi DDoS atau antikecurangan kompetitif. Terapkan batas koneksi per IP di hosting.
- Batas per koneksi 45 pesan/detik, 1536 byte/pesan dan enam efek/detik dengan cooldown per ID. Batas server 256 koneksi, bukan kapasitas yang telah dibuktikan. Tidak ada pemulihan sesi. Jika pemilik keluar dari lobi, pemain pertama berikutnya mengambil alih. Putus saat memuat membatalkan ruang. Putus saat balapan menghasilkan DNF bila belum finis. Waktu tunggu lobi 15 menit, memuat 90 detik, balapan 30 menit atau dua menit setelah pemenang. Klien yang tidak mengirim progres selama 30 detik dapat terputus.
- Pengujian dilakukan lokal. Internet lintas lokasi, sesi panjang, jaringan tidak stabil, perangkat Windows pengguna, dan beban TikTok Live belum diuji.
