# Panduan Cloudflare sampai akses SIMOBILE di HP

Panduan untuk PC Windows, PHP/MySQL Laragon, dan browser HP. Semua perintah memakai **PowerShell**. Hasil akhirnya adalah satu URL HTTPS untuk aplikasi, API, dan foto produk.

Login pengujian memakai **username `simobile` dan password dari terminal preview**. Alur ini tidak meminta email atau OTP Cloudflare.

## 1. Persiapan

- PC dan HP terhubung internet. Dengan tunnel, keduanya boleh menggunakan jaringan berbeda.
- Laragon tersedia dan MySQL aktif.
- Database `simobile` sudah berisi tabel proyek. Jika belum, ikuti [impor SQL lewat phpMyAdmin](../backend/README.md#impor-sql-lewat-phpmyadmin-laragon). Database yang sudah siap tidak perlu diimpor ulang.
- Dependency proyek sudah terpasang. Jika belum, jalankan `npm ci` di root proyek dengan Node yang kompatibel; proyek ini sudah diuji menggunakan Node `24.22.0`.
- PC harus tetap menyala dan tidak masuk mode sleep selama tes.

Siapkan tiga terminal yang tetap terbuka:

| Terminal | Proses | Alamat |
| --- | --- | --- |
| A | Backend PHP dan koneksi MySQL | `http://127.0.0.1:8080` |
| B | Build produksi dan preview aplikasi | `http://127.0.0.1:8103` |
| C | Cloudflared ke preview | URL HTTPS acak `trycloudflare.com` |

Jika proses lama sudah berjalan, gunakan proses itu atau hentikan proses pengujian terkait dahulu dengan `Ctrl+C` di terminalnya. Jangan menjalankan dua server pada port sama. Proses yang sebelumnya dijalankan otomatis mungkin tidak memiliki terminal terlihat; identifikasi prosesnya sebelum dihentikan, jangan menghentikan semua proses Node/PHP.

## 2. Unduh Cloudflared di PC

Cukup dilakukan sekali jika executable belum tersedia.

1. Buka [unduhan resmi Cloudflare](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/).
2. Pada bagian **Windows**, pilih **Executable, 64-bit** untuk PC Windows x64.
3. Simpan ke folder **Downloads** dengan nama `cloudflared-windows-amd64.exe`.
4. Buka PowerShell dan periksa:

```powershell
Test-Path "$env:USERPROFILE\Downloads\cloudflared-windows-amd64.exe"
& "$env:USERPROFILE\Downloads\cloudflared-windows-amd64.exe" --version
```

Hasil pertama harus `True`, kemudian versi Cloudflared muncul. Jika file memiliki tambahan nama seperti `(1)`, sesuaikan nama pada perintah. Quick Tunnel ini tidak membutuhkan akun, domain sendiri, perubahan DNS, atau perintah `tunnel login`.

## 3. Terminal A: jalankan backend

Buka Laragon, aktifkan **MySQL** atau tekan **Start All**. Jika API 8080 sudah berjalan dan bisa mengembalikan katalog, langsung lanjut ke langkah 4.

Buka **Terminal dari Laragon**, lalu masuk ke PowerShell:

```powershell
powershell -NoProfile
```

Masuk ke folder proyek dan periksa PHP:

```powershell
Set-Location -LiteralPath 'C:\Users\LENOVO\OneDrive\Dokumen\Kuliah Willy\Semester 5\HMP\UTS NEW\SIMOBILE'
where.exe php
php -m | Select-String '^pdo_mysql$'
```

Pastikan PHP tersedia dan `pdo_mysql` muncul. Jika ada beberapa instalasi PHP, periksa bahwa PHP yang digunakan memiliki ekstensi itu.

Isi konfigurasi MySQL, kemudian jalankan backend:

```powershell
$env:SIMOBILE_DB_HOST = '127.0.0.1'
$env:SIMOBILE_DB_PORT = '3306'
$env:SIMOBILE_DB_NAME = 'simobile'
$env:SIMOBILE_DB_USER = 'root'
$env:SIMOBILE_DB_PASSWORD = [System.Net.NetworkCredential]::new(
    '', (Read-Host 'Password MySQL Laragon' -AsSecureString)
).Password
php -S 127.0.0.1:8080 -t backend/public
```

Tekan Enter pada prompt password jika akun lokal memang tanpa password. Sesuaikan port/user/password dengan instalasi Laragon Anda. Biarkan terminal ini terbuka.

Buka di browser PC:

```text
http://127.0.0.1:8080/api/products.php
```

**Berhasil jika:** daftar produk tampil sebagai JSON. Respons `[]` berarti katalog server kosong. Selesaikan error database sebelum melanjutkan.

## 4. Terminal B: build dan jalankan preview

Buka PowerShell baru di root proyek:

```powershell
Set-Location -LiteralPath 'C:\Users\LENOVO\OneDrive\Dokumen\Kuliah Willy\Semester 5\HMP\UTS NEW\SIMOBILE'
node --version
npm --version
```

Bangun aplikasi:

```powershell
$env:CI = 'true'
$env:NG_BUILD_MAX_WORKERS = '2'
npm run build
```

Tunggu build sukses dan hasilnya tersedia di `www`. `CI=true` menghindari persistent cache lokal Angular yang mungkin sedang dipakai development server. Jika build gagal, perbaiki dahulu agar tidak memakai hasil build lama.

Untuk sesi baru dengan password acak, bersihkan pengaturan preview pada terminal B lalu jalankan:

```powershell
Remove-Item Env:SIMOBILE_PREVIEW_PASSWORD -ErrorAction SilentlyContinue
Remove-Item Env:SIMOBILE_PREVIEW_PORT -ErrorAction SilentlyContinue
Remove-Item Env:SIMOBILE_PREVIEW_API -ErrorAction SilentlyContinue
npm run preview
```

Keluaran terminal akan berbentuk:

```text
Preview build produksi: http://127.0.0.1:8103
API dan foto: http://127.0.0.1:8080
Username: simobile
Password sementara: <password-acak-dari-server>
```

Catat **password sebenarnya dari terminal Anda**. Teks `<password-acak-dari-server>` hanyalah contoh penjelasan. Password MySQL dan password preview berbeda. Biarkan terminal B terbuka.

Periksa di browser PC:

```text
http://127.0.0.1:8103/tabs/products
```

Masukkan username `simobile` dan password preview pada dialog browser. Pastikan Produk tampil dan tombol `+` membuka form tambah produk.

Preview meneruskan `/api` dan `/uploads` ke PHP 8080. Tidak perlu mengubah `apiBaseUrl`, menjalankan `ionic serve`, mengubah `allowedHosts`, atau membuat tunnel API tambahan untuk alur ini.

## 5. Terminal C: buat URL HTTPS

Buka PowerShell baru dan jalankan:

```powershell
& "$env:USERPROFILE\Downloads\cloudflared-windows-amd64.exe" tunnel --url http://127.0.0.1:8103
```

Gunakan port **8103**. Perintah ini tidak memakai `--allowed-mail` karena server preview sudah mewajibkan login untuk halaman, API, foto, dan aset. Jangan mengarahkan perintah ini ke development server 8100/8101 atau PHP 8080 yang tidak memiliki login preview.

Tunggu URL muncul seperti:

```text
https://contoh-alamat-acak.trycloudflare.com
```

Salin **URL sebenarnya yang baru muncul di terminal C**. Alamat contoh di atas bukan alamat aplikasi Anda. URL berubah setiap kali Quick Tunnel dimulai ulang. Biarkan terminal C berjalan.

## 6. Akses dari iPhone atau Android

1. Buka **Safari di iPhone** atau **Chrome di Android**.
2. Buat tab baru, lalu tempel URL dari terminal C langsung ke kolom alamat. Jika link diterima melalui WhatsApp, salin dan buka di browser tersebut.
3. Tambahkan `/tabs/products` setelah domain:

   ```text
   https://contoh-alamat-acak.trycloudflare.com/tabs/products
   ```

4. Pada dialog login browser masukkan **username `simobile`** dan **password preview dari terminal B**. Tidak perlu email Cloudflare atau password MySQL.
5. Setelah Produk tampil, coba Dashboard, kembali ke Produk, lalu tekan `+` untuk membuka form.

Gunakan URL biasa tanpa menyisipkan username/password ke alamat. Jika sesi browser sudah login dengan benar, aplikasi mungkin langsung terbuka tanpa dialog lagi.

Jika masih diminta **email Cloudflare**, cocokkan seluruh domain pada HP dengan URL terbaru terminal C. Alamat dari tunnel lama yang memakai `--allowed-mail` masih menggunakan email. Jalankan perintah langkah 5 dan gunakan URL yang dihasilkannya.

## 7. Uji D3: ambil foto sampai tersimpan

| Skenario | Langkah | Hasil yang diharapkan |
| --- | --- | --- |
| Ambil foto | Isi form produk baru, tekan **Ambil Foto**, ambil foto dan konfirmasi | Preview muncul; isian tetap ada |
| Simpan | Tekan **Simpan Produk** setelah preview tampil | Kembali ke daftar; produk dan foto tampil |
| Reload | Reload lalu buka detail produk uji | Data dan foto tetap tersedia |
| Browser/perangkat kedua | Buka URL tunnel yang sama dan login dengan akun preview yang sama | Produk dan foto yang sama tampil |
| Batal | Isi form, ambil foto, buka kamera lagi, lalu batalkan | Pesan batal muncul; isian dan foto sebelumnya tetap ada |
| Izin ditolak | Jika tersedia, tolak izin kamera, lalu pulihkan izin dan coba lagi | Form tetap utuh; pesan sesuai kondisi dan kamera bisa dicoba lagi |
| Upload gagal | Pilih foto, putuskan jaringan HP, simpan, tunggu gagal, pulihkan jaringan dan simpan lagi | Draft dan preview bertahan; retry berhasil |

Gunakan contoh produk `Uji Kamera D3`, kategori `Pengujian`, harga beli `1000`, harga jual `2000`, dan stok `5`.

Pada tes upload gagal, tetap berada di form dan jangan reload; draft form belum disimpan sebagai produk. Putuskan Wi-Fi dan data seluler jika HP otomatis berpindah jaringan. Backend membatasi gambar maksimal **5 MB**.

Pemilih kamera sistem dapat memiliki alur izin berbeda dari kamera browser. Jika tidak ada dialog izin yang dapat ditolak, catat **belum diuji**, bukan otomatis lulus.

Catat perangkat, browser, tanggal, hasil setiap skenario, dan screenshot tanpa password. D3 baru diterima setelah bukti HP tersedia. Lihat [hasil pengujian HP](verification/HP_RESULTS.md) dan [status acceptance terbaru](UAS_ACCEPTANCE.md).

## 8. Mengatasi kendala

| Gejala | Tindakan |
| --- | --- |
| Masih muncul login email Cloudflare | Pastikan domain di HP sama dengan URL baru terminal C dan perintah tunnel tidak menggunakan `--allowed-mail` |
| Dialog password tidak muncul | Buka URL langsung pada tab Safari/Chrome. Jika aplikasi langsung terbuka, browser mungkin sudah login. Jika yang muncul kolom email, periksa domain |
| Password ditolak | Pakai password dari proses preview yang masih berjalan. Restart preview membuat password baru |
| Port 8080/8103 sedang dipakai | Gunakan server yang sudah berjalan, atau hentikan proses pengujian terkait sebelum memulai ulang. Jangan menghentikan semua proses Node/PHP |
| `php` tidak dikenal atau `pdo_mysql` tidak ada | Pakai terminal Laragon dan ulangi pemeriksaan PHP pada langkah 3 |
| Executable Cloudflared tidak ditemukan | Periksa nama dan lokasi file dengan `Test-Path`; gunakan path lengkap pada langkah 2 |
| Build PWA belum ada | Jalankan `npm run build` di root proyek; pastikan `www/index.html` tersedia |
| Cloudflare menampilkan 502 | Pastikan preview 8103 masih berjalan dan dapat dibuka di PC |
| Aplikasi tampil tetapi katalog gagal | Periksa API PHP 8080, MySQL, dan terminal A, lalu coba lagi pada Produk |
| Blank atau gagal pindah halaman | Cek Produk lokal 8103 dahulu, lalu buka URL tunnel terbaru pada tab baru; catat error Console jika masih gagal |
| Perubahan source belum terlihat | Jalankan build ulang. Preview melayani `www`, tidak membangun ulang source otomatis |
| Foto gagal upload | Periksa jaringan, ukuran gambar, respons API, dan folder upload backend; coba ulang dari form |
| Link lama tidak dapat diakses | Jalankan tunnel lagi dan gunakan URL baru yang dicetak |

## 9. Akhiri dan jalankan ulang

Setelah selesai, tekan `Ctrl+C` pada **terminal C**, lalu **terminal B**. Hentikan backend terminal A jika sudah tidak diperlukan. Untuk proses yang dijalankan otomatis tanpa terminal terlihat, identifikasi proses khusus pengujian sebelum dihentikan.

Untuk sesi berikutnya, ulangi langkah 3-6. Download Cloudflared, instal dependency, dan impor database tidak perlu diulang jika sudah siap. Gunakan password dan URL yang baru dicetak.

Pertahankan proses dan URL yang sama selama tes offline D4/PWA. Cache terikat pada origin; cache domain tunnel lama tidak ikut pindah ke domain baru. Instalasi PWA, relaunch, dan izin HP tetap perlu diuji terpisah. Quick Tunnel digunakan untuk pengujian sementara, bukan hosting tetap.

## Referensi

- [Cloudflare: unduhan resmi Windows](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/).
- [Cloudflare: Quick Tunnel, perintah, dan masa berlaku URL](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).
- [Panduan backend SIMOBILE](../backend/README.md).
- [Script preview yang digunakan](../scripts/preview.mjs).
