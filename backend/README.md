# SIMOBILE UAS Backend

Backend menyediakan koneksi PHP/MySQL, endpoint cabang, dan endpoint transaksi
serta checkout. Checkout pada aplikasi menggunakan server sebagai sumber
kebenaran transaksi dan stok. Katalog, tambah, dan edit produk memakai
`products.php`, `new_product.php`, dan `update_product.php`. Saat aplikasi dibuka,
katalog API dimuat ke ProductService dan snapshot terakhir disimpan lewat Dexie.
Katalog cache dipertahankan saat refresh gagal dan dimuat ulang ketika jaringan
kembali. Saat API belum pulih, refresh dicoba kembali setiap 15 detik.

## Impor SQL lewat phpMyAdmin Laragon

Gunakan MySQL 8.0.16+ serta PHP 8.1+ dengan ekstensi `pdo_mysql`.
Integrasi lokal diuji dengan MySQL 8.0.30 dan PHP 8.2.29 dari Laragon.
Langkah impor memakai phpMyAdmin bawaan instalasi Anda.

1. Buka Laragon, klik **Start All**, lalu buka **phpMyAdmin** dari menu MySQL.
2. Buat database `simobile` dengan kolasi bawaan MySQL 8, `utf8mb4_0900_ai_ci`.
3. Pilih database **simobile**, buka tab **Import**, pilih format **SQL**,
   lalu impor [database/schema.sql](database/schema.sql).
4. Buka tab **Import** lagi dan impor [database/seed.sql](database/seed.sql).
5. Pastikan tabel `branches`, `products`, `transactions`, dan
   `transaction_lines` terlihat. Pada awal demo ada 2 cabang dan 12 produk.

Impor ulang seed mempertahankan nilai yang sudah ada untuk setiap ID. Cabang
fiktif memakai ID `1` dan `2`. ID produk awal mengikuti katalog UTS agar draft
keranjang berisi produk demo bisa dicocokkan saat integrasi.

## Menjalankan backend lokal

Buka **Terminal** dari Laragon agar PHP Laragon tersedia pada PATH. Dari
root proyek, jalankan `powershell -NoProfile`, lalu isi pengaturan koneksi
MySQL. Gunakan port dan kredensial sesuai instalasi Laragon Anda. Contoh di
bawah memakai port `3306` dan akun pengembangan lokal `root`.

```powershell
powershell -NoProfile
where.exe php
php -m | Select-String '^pdo_mysql$'
$env:SIMOBILE_DB_HOST = '127.0.0.1'
$env:SIMOBILE_DB_PORT = '3306'
$env:SIMOBILE_DB_NAME = 'simobile'
$env:SIMOBILE_DB_USER = 'root'
$env:SIMOBILE_DB_PASSWORD = [System.Net.NetworkCredential]::new(
    '', (Read-Host 'Password MySQL Laragon' -AsSecureString)
).Password
Set-Location -LiteralPath "C:\Users\LENOVO\OneDrive\Dokumen\Kuliah Willy\Semester 5\HMP\UTS NEW\SIMOBILE"
php -S 127.0.0.1:8080 -t backend/public
```

Tekan Enter pada prompt password jika akun lokal memang tanpa password.
Jalankan `npm start` di terminal lain. Angular meneruskan `/api/**` ke PHP
melalui `proxy.conf.json`. Uji PHP langsung, lalu uji rute yang dipakai browser.

```powershell
Invoke-RestMethod http://127.0.0.1:8080/api/branches.php
Invoke-RestMethod http://localhost:4200/api/branches.php
```

Kedua perintah mengembalikan dua cabang dengan nama, alamat, jam, dan koordinat.
Gunakan `backend/public` sebagai document root backend. Untuk build produksi,
layani file `www`, route `/api`, dan foto `/uploads` melalui origin yang sama.
Route `/uploads` dilayani dari `backend/public/uploads`; foto baru tidak berada
di dalam output build `www`. `apiBaseUrl` di
`src/environments` dapat disesuaikan jika lokasi endpoint berbeda. Hosting
lintas origin membutuhkan konfigurasi CORS untuk origin frontend yang dipakai.

## Kontrak untuk branch fitur

Base URL default `/api`. Gunakan `ApiService` dan Observable bertipe di Angular.
Semua POST memakai `URLSearchParams` sebagai
`application/x-www-form-urlencoded`. PHP membaca `$_POST`. Fixture JSON
berisi contoh payload logis. Saat mengirim checkout, JSON-stringify field
`items` sebelum memasukkannya ke `URLSearchParams`.

| Pemilik | Metode dan endpoint          | Field atau parameter             | Respons sukses                      |
| ------- | ---------------------------- | -------------------------------- | ----------------------------------- |
| Siap    | GET `branches.php`           |                                  | `Branch[]`                          |
| Dariel  | GET `products.php`           |                                  | `Product[]`                         |
| Dariel  | GET `product_detail.php`     | Query `id` numerik               | `Product`                           |
| Dariel  | POST `new_product.php`       | Kolom `ProductPayload`           | `Product`                           |
| Dariel  | POST `update_product.php`    | `id` dan kolom `ProductPayload`  | `Product`                           |
| Dariel  | POST `delete_product.php`    | `id`                             | `{ id }` dengan status 200          |
| Dariel  | POST `upload_image.php`      | `base64` berupa data URL foto    | `{ imageUrl }`                      |
| Jason   | GET `transactions.php`       |                                  | `ApiTransaction[]` dengan `lines[]` |
| Jason   | GET `transaction_detail.php` | Query `id` transaksi             | `ApiTransaction` dengan `lines[]`   |
| Jason   | POST `checkout.php`          | `branchId`, `requestId`, `items` | `ApiTransaction`                    |

- **Respons.** JSON memakai camelCase dan angka asli. Katalog yang memang
  kosong mengembalikan `[]`. Error berbentuk `{ message }` dengan status
  HTTP 400 untuk input invalid, 404 untuk data hilang, dan 409 untuk konflik
  stok atau pemakaian ulang `requestId` dengan payload berbeda.
- **Produk.** Simpan harga sebagai bilangan bulat Rupiah positif, serta stok
  dan nilai terjual sebagai bilangan bulat nonnegatif. Keluarkan produk yang
  dihapus dari katalog lewat `is_active`. Pakai prepared statement untuk
  setiap nilai yang berasal dari request.
- **Checkout.** Gunakan satu katalog dan stok bersama untuk dua cabang.
  Buat ID transaksi UUID. Validasi cabang aktif, gabungkan kuantitas produk
  yang sama, kunci stok dalam urutan ID produk, dan hitung dari harga server.
  Simpan transaksi, snapshot baris, dan mutasi stok dalam satu transaksi InnoDB.
  Simpan `requestId` unik dan hash SHA-256 dari `branchId` serta item yang
  telah diurutkan dan digabung. Untuk retry dengan kunci dan payload sama,
  kembalikan transaksi tersimpan. Tangani race pada indeks unik dan rollback
  upaya kedua sebelum memuat transaksi yang sudah tersimpan.
- **Client checkout.** `TransactionService.checkoutServer(items, branchId, requestId)`
  mengembalikan `Observable<ApiTransaction>`. `items` berisi `CartItem[]`;
  request dikirim sebagai form-urlencoded dengan `items` di-JSON-stringify.
  Pertahankan `requestId` yang sama untuk retry dengan isi keranjang yang sama.
  UI hanya menghapus keranjang setelah menerima transaksi sukses. Jika server
  mengembalikan `{ message }`, tampilkan pesan itu dan pertahankan isi keranjang.
- **Tanggal laporan.** Simpan waktu DB dalam UTC dan kirim `createdAt` dalam
  ISO 8601 berakhiran `Z`. Kelompokkan laporan menggunakan `Asia/Jakarta`.
- **Cache Felix dan Dariel.** `CatalogCache.read()` mengembalikan
  `undefined` jika snapshot belum ada. `replace(snapshot)` mengganti data
  secara atomik setelah GET sukses. Gunakan `version: 1` dan `savedAt` ISO
  8601 UTC. Snapshot yang berisi `products: []` tetap sah.

Contoh permintaan checkout, respons katalog, hasil checkout dua baris, dan
respons gagal tersedia di [fixtures/api.json](fixtures/api.json).

## Pemeriksaan checkout manual

Setelah backend berjalan dan seed diimpor, gunakan permintaan yang sama dua kali.
Retry kedua harus mengembalikan ID transaksi yang sama dan tidak mengurangi stok
lagi.

```powershell
$checkout = @{
    branchId = '1'
    requestId = '3de8b278-913f-44f1-b7b5-31a23fc86638'
    items = '[{"productId":1,"quantity":1},{"productId":2,"quantity":2}]'
}
$first = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8080/api/checkout.php -Body $checkout
$retry = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8080/api/checkout.php -Body $checkout
$first.id -eq $retry.id
Invoke-RestMethod "http://127.0.0.1:8080/api/transaction_detail.php?id=$($first.id)"
Invoke-RestMethod http://127.0.0.1:8080/api/transactions.php
```

Uji konflik payload dengan memakai `requestId` yang sama tetapi mengubah `items`;
endpoint harus mengembalikan HTTP 409. Uji rollback stok dengan `requestId`
baru dan quantity yang melebihi stok; endpoint juga harus mengembalikan HTTP 409.
Pastikan stok dan jumlah transaksi di database tidak berubah setelah percobaan
yang gagal. Pengujian ini memerlukan MySQL dengan skema dan seed yang sudah
diimpor; `php -l` hanya memeriksa sintaks PHP, bukan perilaku database.
