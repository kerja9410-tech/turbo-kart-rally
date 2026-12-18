# Blessing Kart Racing v1.4.0 LAN

## Mulai di jaringan kantor

1. Ekstrak seluruh ZIP di setiap PC, lalu buka **Blessing Kart Racing.exe**. Gunakan versi yang sama pada semua PC.
2. Di PC pusat, klik **AKTIFKAN SERVER LAN**. Tunggu **SERVER LAN AKTIF** lalu salin alamat yang ditampilkan. Jika ada beberapa adapter, pilih alamat Ethernet atau Wi-Fi yang dipakai kantor.
3. Di PC lain, klik **MULTIPLAYER**, pilih pembalap dan kart, isi nama serta alamat server, lalu klik **Hubungkan**. Buat room atau masukkan kode dari pemilik room. **Daftar room** menampilkan room yang masih di lobi.
4. Pemilik memilih lintasan dan lap. Semua pemain klik **Siap**, lalu pemilik klik **Mulai balapan**. PC pusat dapat ikut melalui **Masuk multiplayer**.
5. Biarkan aplikasi di PC pusat terbuka. Server tetap berjalan saat kembali ke menu atau saat bermain. **Matikan server** akan memutuskan pemain yang masih terhubung.

Satu server mendukung empat room dengan maksimal empat pemain per room. Koneksi LAN memakai TCP WebSocket pada port 4179. Bila port tersebut sibuk, aplikasi mencoba port berikutnya dan menampilkan alamat lengkap yang harus dibagikan. LAN tidak membutuhkan internet, Playit, Node.js terpisah, atau perintah CMD.

Jika koneksi gagal, gunakan **Cek koneksi** dan **Coba lagi**. Periksa alamat dan port, jaringan yang sama, serta kebijakan isolasi klien Wi-Fi. Pada PC pusat, **Izinkan di Firewall Windows** meminta persetujuan administrator untuk aturan masuk khusus aplikasi, port, jaringan privat, dan subnet lokal. Hubungi TI jika kebijakan perusahaan membatasi perubahan tersebut. Aturan firewall tidak menonaktifkan perlindungan Windows.

Mode Playit lama tersedia secara opsional di panel server. Mode ini memerlukan layanan Playit yang sudah dikonfigurasi dan tidak diperlukan untuk LAN.

## Catatan versi sebelumnya

## Mulai di Windows

1. Buka [Actions](https://github.com/kerja9410-tech/turbo-kart-rally/actions/workflows/windows.yml), pilih run **Build Blessing Kart for Windows** yang sukses di cabang **blessing-online-playit** (versi Playit) atau **blessing-online** (versi lama). Cocokkan commit antarpemain. Unduh **Blessing-Kart-Windows-x64.zip** dari **Artifacts**. GitHub mungkin meminta login. Artifact bisa kedaluwarsa.
2. Ekstrak semuanya, buka **Blessing Kart Racing.exe**. Simpan file pendamping di folder yang sama. Klik Jadikan PC Ini Server pada layar awal untuk menyalakan server ruangan lokal. Bermain pada satu komputer tidak memerlukan instalasi Node.
3. Tekan Enter. Pilih pembalap dan bodi. Untuk offline pilih Track dan 1–10 pada LAPS, lalu Race. Endless tetap tanpa batas. Teluk Surya sekitar 2,12 km dan Desa Padi Emas sekitar 3,41 km.
4. Untuk bermain bersama pilih **Mode → Multiplayer → Lobi**. Tempel alamat server dari PC pusat di layar lobi. Alamat disimpan di profil lokal. Masukkan hanya alamat dari penyelenggara tepercaya, tanpa token atau kata sandi.
5. Pemain pertama klik **Buat ruangan** dan bagikan enam angka secara pribadi. Pemain lain pakai server yang sama, isi kode dan klik **Gabung**. Nomor P1–P4 mengikuti urutan daftar, termasuk bila karakter sama.

Jika **Gabung** menampilkan “Kode ruangan tidak ditemukan” padahal pemilik sudah membuat ruangan, periksa alamat server di kedua layar. `ws://127.0.0.1:4179` selalu menunjuk komputer pemain itu sendiri. Dua komputer yang sama-sama memakai alamat tersebut justru terhubung ke dua server yang berbeda. Kode juga hilang bila server pemilik berhenti atau game Windows yang menjalankan server lokal ditutup. Pemilik harus tetap berada di lobi, dan semua pemain perlu tersambung ke satu server yang dapat dijangkau bersama. Gunakan alamat LAN untuk jaringan yang sama atau Playit UDP/WSS untuk lokasi berbeda. Setelah alamat benar, buat ruangan baru dan bagikan kode barunya.
6. Pemilik memilih lintasan dan lap di lobi. Perubahan pilihan menghapus status siap. Semua orang termasuk pemilik klik **Siap**. Setelah minimal dua orang siap dan tidak ada yang menunggu, pemilik klik **Mulai balapan**. Game menunggu semua klien memuat lalu menghitung mundur.
7. Pakai WASD atau panah. Tekan B setelah GO untuk Autopilot. Esc atau P membuka pilihan keluar sambil balapan terus berjalan. Pertahankan jendela aktif. Sesudah finis tunggu tabel bersama lalu pilih Main Menu. Buat kode baru untuk pertandingan berikutnya.

## Cara paling gampang (Windows 1.3.0)

### PC pusat — cukup satu PC

1. Buka **Blessing Kart Racing.exe** dari ZIP lengkap.
2. Di layar awal klik **Jadikan PC Ini Server**. Tunggu status **SERVER AKTIF**.
3. Biarkan game terbuka; boleh diminimalkan. Tidak perlu membuka CMD. Panel menunjukkan jumlah room dan pemain serta status UDP lokal.
4. Untuk PC yang berada di Wi-Fi/LAN yang sama, klik **Salin alamat LAN**. Windows mungkin meminta firewall; izinkan hanya jaringan privat tepercaya.
5. Untuk host dari lokasi berbeda, cukup biarkan **Playit Agent** yang sudah diatur online dengan tunnel **UDP → 127.0.0.1:7777**. Tempel alamat publik lengkap (domain:port) sekali di panel server, lalu klik **Salin alamat publik**.

### Semua PC pemain

1. Pilih pembalap → **Mode Multiplayer → Lobi**.
2. Isi **Alamat server** dengan alamat yang disalin dari PC pusat. Game otomatis mengenali IP LAN, Playit UDP atau WebSocket. Tidak perlu memilih protokol.
3. Klik **Buat ruangan** atau isi kode enam angka dan klik **Gabung**. Sistem mendukung banyak ruangan pada satu server, masing-masing maksimal empat pemain.
4. Semua klik Siap, pemilik memilih lintasan dan lap, lalu mulai.

Jika PC pusat juga ikut bermain, klik **Main di server ini** pada panel server; game langsung menggunakan koneksi lokal ke server yang sama. Jika panel server dibuka dari layar awal, pilih pembalap dan masuk Multiplayer setelah kembali.

### Jika koneksi bermasalah

- **Cek koneksi** di lobi akan melakukan ping sebelum membuat room. Pemeriksaan alamat publik dari PC pusat saja belum membuktikan koneksi dari lokasi lain; uji dua PC dengan jaringan berbeda.
- Bila jaringan kantor sama, gunakan alamat LAN, tidak perlu Playit sama sekali. Alamat LAN dapat berubah jika jaringan berubah.
- Bila beda lokasi, pastikan Playit Agent berstatus Online dan tunnel UDP lokal 7777. Alamat yang dibagikan adalah alamat publik dengan port dari Playit, bukan 127.0.0.1:7777.
- Jika server terpisah versi lama ternyata masih aktif, game mencoba memakai kembali server yang merespons protokol lama, bukan membuat room database kedua. Statistik room tidak tersedia untuk server eksternal lama; pada versi baru cukup jalankan satu game pusat.
- Jangan expose port HTTP game atau integrasi Blessfinity ke internet. TCP 4179 di mode server baru menerima koneksi jaringan lokal privat; UDP relay hanya terikat ke loopback.
- Server room dan UDP berjalan saat game pusat terbuka. Mematikan PC atau menutup game pusat menghentikan server yang dimilikinya; room aktif hilang. Tidak ada pemulihan sesi di tengah balapan.

UDP mode tetap membawa protokol room yang sama dengan WebSocket. Tes otomatis lokal mencakup 16 klien dalam empat room, paket UDP hilang/terlambat, start dan hasil, konflik dengan server lama dan status room. Koneksi Playit asli, Windows di perangkat pengguna dan render 16 PC sambil live belum diuji. UDP tidak punya enkripsi atau login pemain; bagikan kode room kepada host tepercaya.

## Server lokal dan server internet

**Game** berjalan di tiap komputer. Versi Windows menjalankan server game dan Blessfinity lokal pada 127.0.0.1 port 4178. Server ruangan port 4179 dan relay UDP 7777 dimulai melalui tombol Jadikan PC Ini Server. Untuk versi browser dari source jalankan `node server.mjs` di akar proyek dan buka http://127.0.0.1:4177/. Server game juga menangani API Blessfinity pribadi. Jangan buka port 4177 atau 4178 ke internet, jangan meneruskan API atau token ke layanan hosting.

**Server multiplayer khusus** diperlukan bila komputer pemain lain berada di jaringan berbeda atau server harus dapat diakses dari LAN. Jalankan satu server yang dapat dijangkau semua pemain. Pasang Node.js 24 LTS dan npm di komputer penyelenggara. Buka terminal di akar source atau dalam folder **Server** dari ZIP Windows. Jalankan dua perintah berikut.

Untuk tes cepat pada satu komputer Windows, buka game, aktifkan server, lalu pilih `ws://127.0.0.1:4179` di lobi. Bila muncul pesan **Koneksi terputus**, tutup dan buka kembali game. Cek `http://127.0.0.1:4179/health` pada komputer yang sama. Respons `OK` menandakan server berjalan. Launcher CMD lama tetap tersedia sebagai alternatif teknisi, tetapi tidak diperlukan untuk penggunaan normal. Peluncur ini membutuhkan Node.js dan internet saat memasang komponen pertama kali.

```sh
npm ci --prefix multiplayer --ignore-scripts
node multiplayer/server.mjs
```

Perintah pertama mengunduh pustaka ws sesuai lockfile dan perlu internet saat pemasangan. Biarkan terminal kedua program tetap terbuka. Ctrl+C menghentikan server dan menghapus ruangan. Cek http://127.0.0.1:4179/health untuk respons OK.

- **Satu PC** — aktifkan server di aplikasi Windows, lalu buka satu browser di `http://127.0.0.1:4178/`, lalu gunakan alamat lobi `ws://127.0.0.1:4179` pada keduanya. Electron membatasi satu instance. Browser dapat memperlambat tab tersembunyi.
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
