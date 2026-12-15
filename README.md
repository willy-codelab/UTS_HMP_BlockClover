# SIMOBILE

SIMOBILE adalah aplikasi Point of Sale sederhana berbasis Ionic Angular. Aplikasi ini digunakan untuk mengelola produk, keranjang belanja, dan transaksi.

Proyek UTS ini dilanjutkan untuk UAS Hybrid Mobile Programming dengan API PHP/MySQL,
katalog offline, PWA, kamera produk, dan peta cabang.

Repository: [willy992/UTS_HMP_BlockClover](https://github.com/willy992/UTS_HMP_BlockClover).
Target pengumpulan adalah PWA. Status pengujian dan bukti yang tersedia ada pada
[rekap acceptance W5](docs/UAS_ACCEPTANCE.md). Seluruh skenario HP yang sebelumnya
ditunda telah dilaporkan lulus oleh pengguna; lihat [hasil HP](docs/verification/HP_RESULTS.md).

## Panduan UAS

| Kebutuhan                                   | Dokumen                                          |
| ------------------------------------------- | ------------------------------------------------ |
| Database, API PHP, dan kontrak endpoint     | [Backend](backend/README.md)                     |
| Cloudflare, preview produksi, dan akses HP  | [Pengujian HP](docs/HP_TESTING.md)               |
| Persiapan dan urutan demo kelompok 10 menit | [Panduan demo](docs/UAS_DEMO.md)                 |
| kriteria UAS                                | [Rekap acceptance](docs/UAS_ACCEPTANCE.md)       |
| Pengujian PC                                | [Verifikasi PC](docs/DESKTOP_VERIFICATION.md) |

## Teknologi

- Ionic 9
- Angular 22
- TypeScript
- Angular NgModule
- PHP dengan PDO MySQL dan prepared statements
- MySQL, Dexie/IndexedDB, Local Storage
- Capacitor Camera, Angular service worker, dan Leaflet

## Fitur

### Dashboard

- Menampilkan jumlah produk tersedia dibandingkan total produk.
- Menampilkan jumlah transaksi hari ini.
- Menampilkan omzet dan keuntungan hari ini.
- Menampilkan tiga produk terlaris secara keseluruhan.
- Membuka daftar produk, riwayat transaksi, laporan admin, dan peringkat produk langsung dari kartu dashboard.
- Data dashboard diperbarui otomatis setelah produk atau transaksi berubah.

### Produk

- Memuat daftar produk dari API PHP/MySQL.
- Mencari produk berdasarkan nama atau kategori.
- Menampilkan detail produk.
- Menambahkan produk baru.
- Mengedit produk.
- Validasi form produk.
- Menampilkan harga, stok, dan jumlah terjual.
- Menampilkan ilustrasi produk langsung pada setiap kartu.
- Menambahkan produk ke keranjang dari kartu atau halaman detail.
- Menampilkan label **Habis** ketika stok produk kosong.
- Menonaktifkan pembelian ketika stok habis.
- Menyimpan tambah/edit/hapus produk melalui API dan memperbarui cache katalog.
- Memilih atau mengambil foto melalui Capacitor Camera, menampilkan preview, dan mengunggah foto sebelum menyimpan produk.

### Keranjang

- Menampilkan produk yang dipilih.
- Menambah dan mengurangi quantity.
- Mengubah quantity secara langsung.
- Membatasi quantity berdasarkan stok produk.
- Menghapus produk dari keranjang.
- Menghitung subtotal dan total belanja.
- Menampilkan feedback berhasil atau gagal.
- Mengonfirmasi keranjang menjadi transaksi.
- Menampilkan badge jumlah barang pada tombol keranjang di halaman produk.
- Menyimpan isi keranjang secara lokal agar tetap tersedia setelah reload.

### Transaksi

- Menyimpan hasil konfirmasi transaksi.
- Mengurangi stok produk setelah transaksi berhasil.
- Menambah jumlah produk terjual.
- Menampilkan riwayat transaksi yang dikelompokkan per hari.
- Menampilkan detail transaksi.
- Menampilkan waktu, daftar produk, quantity, subtotal, dan total transaksi.
- Menyimpan transaksi dan perubahan stok di server; browser menyimpan salinan respons terakhir.
- Memperbarui riwayat secara otomatis setelah checkout.

### Laporan Admin

- Menampilkan omzet dan keuntungan hari ini.
- Menampilkan total penjualan dan keuntungan untuk setiap hari.
- Menampilkan total penjualan dan keuntungan untuk setiap transaksi.
- Menampilkan modal, penjualan, dan keuntungan setiap produk pada detail transaksi admin.
- Menyimpan snapshot harga beli saat checkout agar keuntungan historis tetap akurat.

### Navigasi dan Tampilan

- Navigasi utama menggunakan Ionic Tabs.
- Sidebar untuk navigasi tambahan.
- Halaman profil.
- Halaman settings.
- Halaman about.
- Dark mode yang disimpan pada perangkat.
- Tema hijau–kuning untuk light mode dan dark mode.
- Animasi saat halaman ditampilkan.
- Animasi feedback pada keranjang.
- Dukungan pengaturan `prefers-reduced-motion`.

### PWA, offline, dan cabang

- Manifest, ikon, splash, service worker produksi, dan halaman fallback offline.
- Snapshot katalog IndexedDB dengan status offline dan waktu penyimpanan.
- Refresh katalog otomatis saat koneksi kembali; cache bertahan jika API gagal,
  lalu refresh dicoba ulang setiap 15 detik.
- Peta dua cabang dari API, popup nama/alamat/jam, dan daftar cadangan saat tile gagal.
- Lokasi perangkat untuk mengurutkan cabang berdasarkan jarak garis lurus.

Logout pada menu adalah simulasi; aplikasi tidak menerapkan akun/role kasir.
Login username/password pada preview HP melindungi akses server pengujian.

## Struktur Navigasi

### Tab utama

| Halaman   | Route                | Fungsi                            |
| --------- | -------------------- | --------------------------------- |
| Dashboard | `/tabs/dashboard`    | Ringkasan transaksi dan penjualan |
| Produk    | `/tabs/products`     | Daftar dan pencarian produk       |
| Transaksi | `/tabs/transactions` | Riwayat transaksi                 |
| Profil    | `/tabs/profile`      | Informasi profil pengguna         |

### Route tambahan

| Halaman          | Route                           |
| ---------------- | ------------------------------- |
| Tambah produk    | `/product/new`                  |
| Detail produk    | `/product/:id`                  |
| Edit produk      | `/product/:id/edit`             |
| Keranjang        | `/cart`                         |
| Detail transaksi | `/transaction/:id`              |
| Laporan admin    | `/sales-report`                 |
| Detail laporan   | `/sales-report/transaction/:id` |
| Peringkat produk | `/top-products`                 |
| Settings         | `/settings`                     |
| About            | `/about`                        |
| Cabang           | `/branches`                     |
| Fallback offline | `/offline`                      |

Nilai `:id` diganti dengan ID produk atau transaksi yang dipilih.

## Struktur Folder

```text
src/
├── app/
│   ├── models/
│   │   ├── cart-item.model.ts
│   │   ├── product.model.ts
│   │   └── transaction.model.ts
│   ├── pages/
│   │   ├── about/
│   │   ├── cart/
│   │   ├── dashboard/
│   │   ├── product-detail/
│   │   ├── product-form/
│   │   ├── products/
│   │   ├── profile/
│   │   ├── settings/
│   │   ├── transactiondetails/
│   │   └── transactions/
│   ├── services/
│   │   ├── cart.service.ts
│   │   ├── product.service.ts
│   │   └── transaction.service.ts
│   ├── tabs/
│   ├── app-routing.module.ts
│   ├── app.component.html
│   ├── app.component.scss
│   ├── app.component.ts
│   └── app.module.ts
├── assets/
├── theme/
│   └── variables.scss
└── global.scss
```

## Pembagian Tugas

### Pembagian tugas UTS

| Anggota | Branch   | Tanggung jawab                                                                                                     |
| ------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| Willy   | `main`   | Fondasi aplikasi, tabs, sidebar, profil, settings, about, tema, animasi, routing pusat, integrasi, dan dokumentasi |
| Jason   | `Jason`  | TransactionService, riwayat transaksi, detail transaksi, dan ringkasan dashboard                                   |
| Felix   | `Felix`  | CartService, halaman keranjang, perhitungan total, konfirmasi transaksi, dan feedback cart                         |
| Dariel  | `dariel` | Daftar produk, pencarian, detail produk, form tambah/edit produk, dan integrasi tombol beli                        |

### Pembagian tugas UAS

Pembagian berikut melanjutkan tanggung jawab UTS di atas, sesuai
[Planning Final UAS](<output/pdf/UAS (planning)/SIMOBILE_Planning_Final_UAS_Lengkap.pdf>)
halaman 7-10.

| Anggota | Branch | Tanggung jawab UAS |
| --- | --- | --- |
| Willy | `main` | Audit baseline UTS; PM dan fondasi bersama berupa HttpClient, konfigurasi API, kontrak DTO/cache, serta skema/seed PHP-MySQL; shell dan routing pusat; PWA (manifest, ikon, splash, service worker, fallback offline); peta Leaflet dua cabang dan lokasi terdekat; integrasi/merge akhir; README backend/demo, bukti acceptance, dan pengujian lintas browser/perangkat. |
| Jason | `Jason` | Endpoint checkout, riwayat, dan detail transaksi; checkout dalam transaksi database dengan rollback dan `requestId` untuk mencegah transaksi ganda; TransactionService async dan nested JSON `lines[]`; riwayat/detail, dashboard, laporan, serta laba berdasarkan snapshot harga; pengujian API dan pelaporan, serta kontrak checkout untuk Felix. |
| Felix | `Felix` | Draft keranjang di Local Storage, pemulihan setelah katalog siap, validasi stok, subtotal/total, dan feedback; adapter IndexedDB/Dexie untuk snapshot katalog berversi beserta waktu cache; integrasi checkout API Jason, pilihan cabang, loading, pencegahan submit ganda, dan retry; mempertahankan draft saat gagal serta mengosongkannya setelah sukses; pengujian cart/cache dan serah terima adapter ke Dariel. |
| Dariel | `dariel` | Endpoint REST API katalog dan CRUD produk dengan validasi server; ProductService, daftar/pencarian/detail, Reactive Forms tambah/edit, hapus, dan integrasi beli; Capacitor Camera, preview, upload Base64, serta penyimpanan URL foto; integrasi adapter Dexie Felix, status offline/waktu cache, refresh otomatis saat reconnect, dan retry jika API belum siap; pengujian CRUD serta kamera di HP. |

Koordinasi UAS: Jason menyediakan kontrak checkout untuk Felix, Felix menyediakan
adapter cache untuk Dariel, dan Dariel menghubungkan cache serta refresh katalog.
Willy menangani konfigurasi bersama, dependensi, route pusat, dan merge ke `main`
dengan urutan Jason, Felix, lalu Dariel. Preferensi tema tetap menjadi bagian
Willy, sedangkan draft keranjang menjadi bagian Felix.

## Persyaratan

Pastikan komputer sudah memiliki:

- Git
- Node.js yang memenuhi dependency Angular 22: `^22.22.3 || ^24.15.0 || >=26.0.0`.
  Lingkungan pengujian menggunakan Node `24.22.0` beserta npm.
- PHP 8.1+ dengan ekstensi `pdo_mysql`.
- MySQL 8.0.16+; konfigurasi lokal diuji dengan MySQL 8.0.30 melalui Laragon.
- Browser PC dan HP untuk demo PWA; akses HTTPS diperlukan untuk pengujian HP.

Periksa instalasi:

```bash
git --version
node --version
npm --version
```

## Instalasi

Clone repository:

```bash
git clone https://github.com/willy992/UTS_HMP_BlockClover.git
```

Masuk ke folder proyek:

```bash
cd UTS_HMP_BlockClover
```

Install dependency:

```bash
npm ci
```

CLI Angular proyek sudah tersedia melalui npm scripts. Untuk generator halaman
Ionic, CLI dapat dipanggil dengan `npx ionic` saat diperlukan.

Siapkan database `simobile` melalui phpMyAdmin: impor
[schema.sql](backend/database/schema.sql), lalu [seed.sql](backend/database/seed.sql)
sesuai [panduan backend](backend/README.md). Gunakan konfigurasi database lokal
melalui environment variable; kredensial tidak dimasukkan ke source.

## Menjalankan Aplikasi

Jalankan backend sesuai [panduan PHP/MySQL](backend/README.md), lalu buka terminal
lain untuk development server dengan proxy API:

```bash
npm start
```

Buka `http://localhost:4200/tabs/dashboard`. Uji
`http://localhost:4200/api/products.php` untuk memastikan proxy bekerja.
Development server meneruskan `/api/**` dan `/uploads/**` ke
`http://127.0.0.1:8080` sesuai [proxy.conf.json](proxy.conf.json).
Base API pada environment development dan produksi adalah `/api`.
Preview produksi melayani `www` beserta proxy API dan foto dari origin yang
sama; file foto tetap tersimpan di backend.

Tekan `Ctrl + C` untuk menghentikan development server.

## Alur Penggunaan

1. Buka tab **Produk**.
2. Gunakan kolom pencarian untuk mencari produk.
3. Tekan **Tambah ke Keranjang** pada kartu produk atau buka detail produk.
4. Periksa badge jumlah barang pada tombol keranjang.
5. Buka halaman **Keranjang** dari tombol pada halaman produk.
6. Atur quantity sesuai kebutuhan dan pilih cabang checkout.
7. Tekan **Konfirmasi Transaksi**.
8. Buka tab **Transaksi** untuk melihat transaksi yang dibuat.
9. Tekan transaksi untuk membuka detailnya.
10. Buka **Dashboard** untuk melihat ringkasan yang sudah diperbarui otomatis.
11. Tekan kartu **Total Hari Ini** untuk membuka laporan admin.

Untuk menambah produk:

1. Buka tab **Produk**.
2. Tekan tombol `+`.
3. Isi seluruh data wajib.
4. Tekan tombol simpan.

Untuk mengedit produk:

1. Buka detail produk.
2. Tekan **Edit Produk**.
3. Ubah data yang diperlukan.
4. Tekan tombol simpan.

## Build

Jalankan production build:

```bash
npm run build
```

Hasil build dibuat di folder `www`.

Untuk menguji hasil build dari HP melalui HTTPS sementara, jalankan
`npm run preview` setelah build. Preview memerlukan login dan meneruskan API
serta foto ke backend lokal. Ikuti [panduan pengujian HP](docs/HP_TESTING.md).
Password preview dibuat acak pada setiap proses; gunakan password yang dicetak
terminal dan URL tunnel sesi tersebut.

## Pengujian

Jalankan unit test satu kali:

```bash
npm test -- --watch=false
```

Jalankan pemeriksaan lint:

```bash
npm run lint
```

Build produksi, lint, dan 74 unit test pada 19 file telah lulus pada verifikasi
D2/D3. Verifikasi clone awal menggunakan 61 tes; kedua hasil berasal dari tahap
yang berbeda. Hasil lintas browser W5 serta batas pengujiannya tersedia pada
[rekap acceptance](docs/UAS_ACCEPTANCE.md). Perubahan W5 berupa dokumentasi;
hasil build/unit test historis tidak ditulis ulang sebagai pengujian baru.

Panduan demo dan persiapan tes lisan tersedia di [UAS_DEMO.md](docs/UAS_DEMO.md).

## Penyimpanan Lokal

Fondasi UAS dan kontrak untuk pengembangan API bersama tersedia di
[panduan backend W1](backend/README.md).

Produk dan transaksi menggunakan API PHP/MySQL. Katalog terakhir yang berhasil
dimuat disimpan di IndexedDB untuk mode offline. Setup API mengikuti panduan
backend W1 di atas.

Data berikut disimpan secara lokal pada browser atau perangkat:

- Snapshot katalog di IndexedDB.
- Isi dan quantity keranjang.
- Salinan terakhir riwayat transaksi dari server.
- Preferensi dark mode.

Katalog UTS pada `simobile.products.v1` dan riwayat UTS pada
`simobile-transactions` tidak lagi dibaca sebagai data aplikasi. Nilai lama tetap
tersimpan untuk backup atau impor terpisah. Cache riwayat server menggunakan
`simobile-server-transactions.v1` dengan versi format yang diperiksa saat dibaca.
Snapshot harga, subtotal, dan laba berasal dari respons server; perubahan harga
produk saat ini tidak mengubah riwayat tersebut.

Data contoh untuk unit test berada di `src/testing`; data demo aplikasi berasal
dari seed SQL backend. Tidak ada fallback katalog dummy di aplikasi.

Data local storage dapat dihapus melalui developer tools browser jika aplikasi perlu dikembalikan ke kondisi awal.
