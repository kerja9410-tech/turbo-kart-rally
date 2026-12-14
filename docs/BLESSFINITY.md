# Protokol Blessfinity lokal · v1

## Keystroke

Buka Trigger studio di game dan pilih tombol untuk setiap efek. Di aplikasi desktop Blessfinity, pasangkan aksi Keystroke dengan tombol yang sama pada event yang diinginkan. Untuk kombinasi, pilih **Gabung dengan langkah terakhir (+)** sehingga semua tombol dikirim bersamaan. Pastikan Keyboard aktif, fokuskan jendela game dan mulai balapan. Keystroke berjalan tanpa Connect atau token API. Jangan memasang aksi API dan keystroke untuk efek yang sama pada satu event kecuali ingin memicunya dua kali.

## API HTTP

Aplikasi Windows sudah menjalankan server sendiri di port **4178**. Ganti 4177 pada contoh berikut dengan 4178 untuk versi Windows. Periksa alamat aktual di Trigger studio → Blessfinity. Contoh di bawah menggunakan versi browser.

Satu host, satu tab aktif, satu balapan. Jalankan node server.mjs dan buka http://127.0.0.1:4177/ di Chrome. Mode TikTok Interactive menyalakan autopilot dan mencoba tersambung saat masuk balapan. Untuk mode lain, buka T → Blessfinity → Connect. Klik Copy API token di komputer host. Token acak berlaku selama proses server hidup. Alternatif untuk layanan host ialah variabel lingkungan BLESSFINITY_TOKEN yang diisi string acak minimal 20 karakter alfanumerik. Jangan masukkan token ke repo, URL, chat atau overlay siaran.

Aplikasi desktop Blessfinity dapat mengirim permintaan HTTP dari proses lokalnya. Sesuaikan PORT jika digunakan. Browser lintas asal tidak diizinkan. Konfigurasikan pemetaan gift → triggerId di sisi Blessfinity. Tidak ada ketergantungan pada suatu gift maupun SDK TikTok.

```http
POST /api/events HTTP/1.1
Host: 127.0.0.1:4177
Authorization: Bearer <token>
Content-Type: application/json

{"eventId":"live-1:gift-27","triggerId":"S01","username":"Viewer123","avatar":"","giftName":"Rose","giftId":null,"quantity":5,"duration":5000,"intensity":2}
```

- Wajib eventId unik 1–96 karakter dan triggerId dari src/catalog.mjs. Gunakan satu ID per kejadian logis. Kirim selisih jumlah pada combo kumulatif, atau hanya total saat berakhir.
- username 1–48 karakter, giftName maksimal 90, giftId string hingga 80 karakter atau bilangan bulat aman atau null. avatar kosong atau URL HTTPS hingga 1024 karakter. Gambar dimuat oleh browser. Gunakan CDN yang dipercaya dan persetujuan penonton.
- duration bilangan bulat 1000–15000 ms waktu simulasi, quantity bulat 1–100, intensity 0.25–3. target player, rival atau leader. Default mengikuti katalog. Tim spesial ditetapkan host lewat T dan tersimpan di profil browser. Pilihan tim memengaruhi skor. Ubah target juga jika ingin menyerang lawan.
- Pesan sampai 8 KiB, 30 permintaan per detik, 32 konfirmasi tertunda. Server mengingat 4096 ID terakhir per proses dan game 2048 per balapan. Antrean game 48, maksimal 6 berjalan serentak dan satu sinematik. Antrean lebih dari 45 detik waktu simulasi kedaluwarsa. Cooldown normal 1,2 detik, sinematik 8 detik. Jenis dan pengirim yang sama dapat digabung dalam 750 ms saat masih antre. Satu poin per unit quantity ketika efek dimulai. Reset efek mempertahankan skor, riwayat dan deduplikasi.
- Balasan JSON berisi status. 202 queued atau combo berarti game menerima ke antrean. Efek bisa tertunda, diblokir pelindung, batal saat finis atau kedaluwarsa. 400 format salah, 401 token, 403 asal, 409 duplikat, nonaktif atau di luar balapan, 415 tipe konten, 422 data, 429 sibuk, 503 belum tersambung, 504 konfirmasi tidak diterima dalam 3,5 detik. Jika timeout, cek history sebelum mencoba ulang. Tidak ada jaminan pengiriman setelah proses mati.
- Browser memperoleh token sesi lewat POST /api/session dari asal yang sama. POST /api/listen membuka aliran NDJSON terautentikasi dan game mengonfirmasi lewat POST /api/ack. Jika server mati, jalankan ulang lalu sambungkan kembali dan perbarui token. Layanan hanya untuk komputer lokal tepercaya. Proses lokal lain dapat meniru klien, jangan meneruskan port ke internet.
- Pengujian menggunakan klien HTTP simulasi di qa/live.cjs. Belum diuji dengan aplikasi Blessfinity atau akun TikTok Live sesungguhnya.
