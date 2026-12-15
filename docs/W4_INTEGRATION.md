# W4 - Integrasi akhir SIMOBILE UAS

Baseline: `main` pada `3d8ab0d`, setelah merge Jason, Felix, dan Dariel.
Pemeriksaan kode dan browser desktop selesai. Penerimaan di HP belum selesai
karena URL HTTPS belum tersedia.

Pembaruan 15 Desember 2026: kekurangan D2/D3 Dariel sudah dilengkapi dan
diverifikasi dengan 74 unit test serta pengujian browser tambahan. Rincian ada
di [penyelesaian D2/D3](DARIEL_COMPLETION.md). Angka 61 tes di bawah merupakan
hasil baseline integrasi sebelumnya.

## Sumber data setelah integrasi

| Data | Sumber utama | Salinan lokal |
| --- | --- | --- |
| Produk, harga, stok, jumlah terjual | API PHP/MySQL | Snapshot Dexie `simobile-catalog-cache` |
| Transaksi, cabang, baris, harga historis, total, laba | API PHP/MySQL | Cache berversi `simobile-server-transactions.v1` |
| Draft dan upaya checkout yang belum terkonfirmasi | CartService | Local Storage `simobile-cart.v1`, format versi 3 |
| Tema | Pilihan pengguna | Local Storage `simobile-dark-mode` |
| Lokasi cabang | API `branches.php` | State halaman peta dan pilihan checkout |

Katalog dummy dan pengurangan stok lokal UTS telah dihapus dari ProductService.
Data contoh unit test dipindahkan ke `src/testing`. Produk UTS dan riwayat UTS
pada key lama tidak diimpor otomatis; nilai asal tetap ada untuk backup.
Riwayat hanya menyimpan snapshot lengkap dari server dan tidak menghitung ulang
harga beli atau laba berdasarkan katalog saat ini.

AppModule mendaftarkan HttpClient, adapter Dexie, inisialisasi katalog, dan
service worker produksi. Route produk, keranjang, transaksi, laporan, peta,
dan fallback tetap menggunakan halaman NgModule. Thumbnail laporan tetap ada.

Checkout memerlukan cabang dan request ID eksplisit. Retry setelah reload
menggunakan upaya yang tersimpan. Respons transaksi diperiksa sebelum dipakai
untuk menampilkan nested lines. GET katalog yang dimulai sebelum mutasi produk
tidak boleh menimpa hasil mutasi dengan data lama.

## Hasil verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run build` | Lulus; warning CommonJS Leaflet masih ada |
| `npm run lint` | Lulus |
| `npm test -- --watch=false` | 61 tes pada 19 file lulus |
| Sintaks PHP | 12 file lulus |
| Integrasi Chrome + PHP 8.2.29/MySQL 8.0.30 | Lulus pada database uji terpisah |

Verifikasi tambahan dari clone bersih, HTTPS lokal, retry saat API belum pulih,
dua klien/dua cabang, histori setelah edit/hapus, dan restart PHP/MySQL sudah
dilakukan. Rincian serta batas pengujiannya ada pada
[verifikasi PWA dari PC](DESKTOP_VERIFICATION.md).

Skenario browser memakai build produksi, API PHP nyata, IndexedDB nyata,
dan profil browser terpisah:

- Data UTS yang sengaja dimasukkan ke Local Storage tidak muncul sebagai
  produk atau transaksi server; pilihan tema tetap dipulihkan.
- Pemilih foto web Capacitor, preview, upload, tambah, edit, hapus,
  pembacaan dari browser kedua, dan penolakan berkas gambar invalid lulus.
- Checkout cabang 2 dengan respons yang diputus tetap menyimpan draft.
  Retry setelah reload menghasilkan satu transaksi dan satu pengurangan stok.
- Laporan menampilkan snapshot modal dan laba server; cache riwayat memakai
  format versi baru dan tidak bercampur dengan riwayat UTS.
- Reload offline memakai service worker dan katalog IndexedDB. Koneksi pulih
  menarik stok terbaru otomatis. Tanpa snapshot katalog, fallback `/offline`
  ditampilkan.
- Dua marker Leaflet menampilkan nama, alamat, dan jam yang sesuai API.
  Dua posisi simulasi memilih cabang terdekat yang berbeda. Tile gagal dan
  simulasi izin lokasi ditolak tetap menyisakan daftar cabang yang dapat dibaca.

## Pemeriksaan yang masih menunggu HP/HTTPS

Belum ada URL HTTPS aplikasi. Hasil browser desktop dan posisi simulasi di atas
tidak menggantikan pemeriksaan perangkat fisik berikut:

1. Pasang PWA dari browser HP, lalu buka melalui ikon home screen; cek ikon
   dan splash, relaunch offline, katalog cache, dan fallback tanpa katalog.
2. Ambil foto melalui kamera HP, simpan, reload, dan cek dari perangkat kedua.
   Uji batal, izin ditolak, gagal upload, dan retry tanpa kehilangan isian.
3. Uji izin lokasi sebenarnya, dua cabang, marker, dan kondisi jaringan gagal
   dari URL HTTPS pada HP.

Setelah bukti perangkat ini tersedia, lanjutkan penutupan acceptance criteria
serta dokumentasi/demo W5. Pengguna memilih fokus pada PWA; build APK tidak
termasuk pengujian tahap ini.
