# SIMOBILE

SIMOBILE adalah aplikasi Point of Sale sederhana berbasis Ionic Angular. Aplikasi ini digunakan untuk mengelola produk, keranjang belanja, dan transaksi.

Proyek UTS ini dilanjutkan untuk UAS Hybrid Mobile Programming dengan API PHP/MySQL,
katalog offline, PWA, kamera produk, dan peta cabang.

## Teknologi

- Ionic 9
- Angular 22
- TypeScript
- Angular NgModule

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

| Anggota | Branch   | Tanggung jawab                                                                                                     |
| ------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| Willy   | `main`   | Fondasi aplikasi, tabs, sidebar, profil, settings, about, tema, animasi, routing pusat, integrasi, dan dokumentasi |
| Jason   | `Jason`  | TransactionService, riwayat transaksi, detail transaksi, dan ringkasan dashboard                                   |
| Felix   | `Felix`  | CartService, halaman keranjang, perhitungan total, konfirmasi transaksi, dan feedback cart                         |
| Dariel  | `dariel` | Daftar produk, pencarian, detail produk, form tambah/edit produk, dan integrasi tombol beli                        |

## Persyaratan

Pastikan komputer sudah memiliki:

- Git
- Node.js
- npm

Periksa instalasi:

```bash
git --version
node --version
npm --version
```

## Instalasi

Install Ionic CLI Global:

```bash
npm install -g @ionic/cli
```

Clone repository:

```bash
git clone https://github.com/willy-codelab/UTS_HMP_BlockClover.git
```

Masuk ke folder proyek:

```bash
cd UTS_HMP_BlockClover
```

Install dependency:

```bash
npm install
```

## Menjalankan Aplikasi

Jalankan backend sesuai [panduan PHP/MySQL](backend/README.md), lalu buka terminal
lain untuk development server dengan proxy API:

```bash
npm start
```

Tekan `Ctrl + C` untuk menghentikan development server.

## Alur Penggunaan

1. Buka tab **Produk**.
2. Gunakan kolom pencarian untuk mencari produk.
3. Tekan **Tambah ke Keranjang** pada kartu produk atau buka detail produk.
4. Periksa badge jumlah barang pada tombol keranjang.
5. Buka halaman **Keranjang** dari tombol pada halaman produk.
6. Atur quantity sesuai kebutuhan.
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

## Pengujian

Jalankan unit test satu kali:

```bash
npm test -- --watch=false
```

Jalankan pemeriksaan lint:

```bash
npm run lint
```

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
