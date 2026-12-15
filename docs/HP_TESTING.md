# Pengujian HP melalui preview produksi

Preview melayani hasil build `www`, API PHP, dan foto melalui satu origin.
Gunakan ini untuk tes kamera D3 serta persiapan pengujian PWA. Server hanya
mendengarkan di loopback PC dan mewajibkan HTTP Basic Auth untuk setiap rute,
termasuk `/api`, `/uploads`, dan aset. Gunakan URL HTTPS tunnel di HP.

## Menjalankan

1. Jalankan MySQL dan API sesuai [panduan backend](../backend/README.md).
   Pastikan `http://127.0.0.1:8080/api/products.php` mengembalikan JSON.
2. Di root proyek, jalankan `npm run build`, lalu `npm run preview`.
3. Terminal menampilkan port preview (default `8103`), username `simobile`,
   dan password acak sementara. Biarkan terminal ini terbuka.
4. Di PowerShell lain jalankan executable Cloudflared yang sudah diunduh:

   ```powershell
   & "$env:USERPROFILE\Downloads\cloudflared-windows-amd64.exe" tunnel --url http://127.0.0.1:8103
   ```

5. Buka URL HTTPS yang dicetak Cloudflared pada browser HP. Masukkan username
   dan password preview pada dialog login browser. Gunakan URL normal tanpa
   menambahkan username/password ke dalam alamat.
6. Buka Produk, tekan tambah produk, lalu uji Ambil Foto, preview, simpan,
   reload, batal, dan percobaan ulang saat koneksi gagal. Pada perangkat kedua,
   buka URL yang sama dan masuk dengan kredensial preview yang sama.

Perintah tunnel ini tidak memakai `--allowed-mail` karena login dilakukan oleh
server preview sendiri. Jangan mengarahkannya ke `ng serve` atau PHP langsung
tanpa perlindungan akses. Jika menggunakan server lain, atur proteksinya dahulu.
Password hanya ada pada proses/terminal, tidak disimpan ke source atau Git.
Jangan mengirim screenshot terminal yang memuat password kepada pihak lain.

Hentikan tunnel dan preview dengan `Ctrl+C` setelah pengujian. Password baru
dibuat setiap kali preview dimulai ulang. URL tunnel juga berubah setelah
tunnel dimulai ulang. Akibatnya, cache PWA origin sebelumnya tidak ikut pindah.
Untuk tes offline D4, pertahankan proses serta URL yang sama sepanjang skenario.

## Konfigurasi opsional

| Variabel lingkungan | Default | Kegunaan |
| --- | --- | --- |
| `SIMOBILE_PREVIEW_PORT` | `8103` | Port loopback frontend |
| `SIMOBILE_PREVIEW_API` | `http://127.0.0.1:8080` | Origin API HTTP lokal |
| `SIMOBILE_PREVIEW_PASSWORD` | Dibuat acak | Password sendiri, minimal 16 karakter |

Jika development server sedang memakai persistent cache Angular yang sama,
jalankan build dari PowerShell dengan `$env:CI='true'` sebelum `npm run build`.
Preview tidak menjalankan build otomatis; setelah mengubah source, build ulang.

## Diagnosis blank pada tunnel email

Pada 15 Desember 2026, pengujian URL Quick Tunnel dengan `--allowed-mail`
menunjukkan request modul Ionic mendapat 302 ke halaman login Cloudflare.
Browser lalu menolak skrip tersebut dengan `MissingAllowOriginHeader`/CORS,
sehingga halaman hanya menampilkan shell/menu. Cookie lokal, daftar Produk,
dan navigasi lulus pada origin lokal. Akar penolakan cookie pada layanan
tunnel belum dipastikan; pesan `Failed to fetch dynamically imported module`
sendiri tidak membuktikan ada kesalahan route aplikasi.

Preview ini menyediakan jalur pengujian alternatif dengan login password
sementara. Penerimaan kamera, izin, dan jaringan HP tetap perlu diverifikasi
di perangkat fisik; hasil browser PC tidak menggantikannya.
