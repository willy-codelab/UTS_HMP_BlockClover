# W5 - Panduan setup dan demo UAS SIMOBILE

Target demo sekitar 10 menit, mengikuti planning halaman 13. Dokumen ini
menyiapkan alur presentasi dan mengikuti [rekap acceptance](UAS_ACCEPTANCE.md).
Pengguna telah melaporkan keempat skenario HP PWA/offline/reconnect/retry/fallback
lulus; hasilnya tercatat pada [catatan HP](verification/HP_RESULTS.md).

## Persiapan sebelum sesi

1. Pastikan source tim sama. Baseline saat W5 dimulai adalah `e3f095d`.
   Setelah perubahan W5 disetujui dan di-push, catat SHA rilis yang benar.
2. Ikuti [README proyek](../README.md) dan [setup backend](../backend/README.md)
   untuk dependency, MySQL, schema/seed, dan API PHP. Pada data yang sudah siap,
   tidak perlu mengimpor ulang database untuk setiap demo.
3. Periksa JSON `http://127.0.0.1:8080/api/products.php` dan
   `http://127.0.0.1:8080/api/branches.php`. Siapkan dua cabang aktif.
4. Jalankan build produksi dan preview, kemudian tunnel HTTPS sesuai
   [panduan HP](HP_TESTING.md). Gunakan username `simobile` dan
   password dari terminal preview melalui kanal tim; jangan memasukkan
   password ke video, README, atau repository.
5. Gunakan profil A pada HP dan profil B pada PC/perangkat kedua. Keduanya
   membuka URL tunnel yang sama. Catat bahwa pindah domain tunnel berarti
   pindah origin cache dan Local Storage.
6. Buka menu/Produk/detail/keranjang sebelum demo; untuk skenario offline,
   pastikan service worker mengontrol halaman dan aset aplikasi selesai
   dipasang. Jangan memakai `npm start` sebagai bukti offline produksi.
7. Siapkan produk uji berikut melalui UI/API. Gunakan nama yang mudah dicari,
   misalnya awalan `DEMO-UAS`. Jangan mengubah produk/transaksi utama untuk
   membuktikan hapus dan retry.

| Produk uji | Harga beli | Harga jual | Stok awal | Kegunaan |
| --- | --- | --- | --- | --- |
| DEMO-UAS Foto | 1.000 | 2.000 | 10 | Kamera, edit, checkout dan histori |
| DEMO-UAS Pelengkap | 500 | 1.000 | 10 | Baris kedua transaksi |
| DEMO-UAS Hapus | 500 | 1.000 | 1 | Demonstrasi hapus dengan konfirmasi |

Data ini adalah resep persiapan, bukan klaim bahwa produk tersebut sudah dibuat.
Catat ID produk sebenarnya setelah disimpan.

## Alur demo sekitar 10 menit

| Waktu | Pemilik | Aksi | Bukti yang ditunjukkan |
| --- | --- | --- | --- |
| 0:00-1:00 | Willy | Buka SIMOBILE dari ikon home screen HP | Nama, ikon, splash, dan halaman aplikasi; PWA/relaunch offline dilaporkan lulus |
| 1:00-3:30 | Dariel | Tambah DEMO-UAS Foto dari kamera, lihat preview, simpan, edit nama/stok; cek pada klien B. Hapus DEMO-UAS Hapus | Foto berasal dari server dan tetap ada setelah reload; GET/API dan klien kedua cocok; loading/error serta konfirmasi hapus |
| 3:30-5:30 | Felix dan Jason | Tambahkan dua produk, atur quantity, pilih cabang, checkout, buka riwayat/detail/laporan | Draft, stok, `branchId`, nested `lines[]`, subtotal, total dan laba server |
| 5:30-8:30 | Felix dan Dariel, didampingi Willy | Matikan jaringan HP, buka ulang katalog/draft. Klien B mengubah katalog, lalu pulihkan jaringan HP; tunjukkan fallback pada profil terpisah | Cache, timestamp, refresh otomatis dan fallback; skenario HP dilaporkan lulus |
| 8:30-10:00 | Willy | Buka Cabang, klik dua marker, tunjukkan lokasi terdekat serta link repo/README | Popup nama/alamat/jam sesuai API, riwayat commit, serta langkah menjalankan backend |

Gunakan hasil HP sesuai konfirmasi pengguna dan lampirkan rekaman sebenarnya.
Bukti PC tetap dilabeli sebagai bukti PC; jangan menyebut rekaman lama sebagai
hasil perangkat HP saat ini.

## Angka pembanding checkout

Untuk quantity 2 pada DEMO-UAS Foto dan quantity 1 pada DEMO-UAS Pelengkap:

| Perhitungan | Nilai |
| --- | --- |
| Subtotal Foto | 2 x Rp2.000 = Rp4.000 |
| Subtotal Pelengkap | 1 x Rp1.000 = Rp1.000 |
| Total transaksi | Rp5.000 |
| Modal | (2 x Rp1.000) + Rp500 = Rp2.500 |
| Laba transaksi | Rp2.500 |
| Stok tersisa | Foto 8, Pelengkap 9, jika stok sebelum checkout masing-masing 10 |

Jumlah Dashboard harian merupakan akumulasi semua transaksi hari tersebut;
catat nilainya sebelum demo lalu cocokkan penambahannya. Tanggal laporan
mengikuti `Asia/Jakarta`; waktu server dikirim sebagai ISO UTC.

1. Pilih cabang 1 saat checkout pertama; catat ID transaksi.
2. Buka `GET /api/transaction_detail.php?id=<ID>` dengan ID sebenarnya.
   Bandingkan dua elemen `lines` dengan detail UI dan laporan.
3. Untuk bukti dua cabang, lakukan transaksi terpisah pada cabang 2, catat
   ID-nya dan periksa `branchId`. Langkah ini dapat disiapkan sebelum demo.
4. Setelah checkout, ubah harga produk uji dan periksa histori. Nilai transaksi
   lama harus tetap mengikuti snapshot, bukan harga produk yang baru.

## Demo kondisi gagal dan retry

| Skenario | Langkah persiapan / pelaksanaan | Hasil yang diperiksa |
| --- | --- | --- |
| Form invalid | Kosongkan nama atau isi harga/stok invalid | Form menolak submit; API juga memvalidasi input |
| Foto batal | Isi form dan preview, buka kamera lagi lalu batalkan | Isian dan foto sebelumnya tetap ada; pesan batal |
| Upload gagal | Setelah ada preview, putus jaringan dan simpan, lalu pulihkan dan retry tanpa reload form | Pesan gagal dan draft bertahan; simpan berikutnya berhasil |
| Stok berubah | Klien A membuat draft, klien B mengurangi stok/checkout, lalu A mengonfirmasi | Server menolak stok tidak cukup; draft tetap ada dan dapat diperbaiki |
| Checkout belum terkonfirmasi | Pada lingkungan uji, putus respons setelah request terkirim lalu ulangi upaya tersimpan | Request ID yang sama menghasilkan transaksi yang sama dan stok turun sekali |
| ID tidak ditemukan | Buka detail dengan ID uji yang tidak ada | Pesan kegagalan/tidak ditemukan dan jalan kembali tersedia |

Putus jaringan sebelum request terkirim hanya membuktikan gagal koneksi;
itu tidak cukup untuk membuktikan idempotensi respons checkout yang terputus.
Gunakan prosedur API pada [panduan backend](../backend/README.md#pemeriksaan-checkout-manual)
atau bukti integrasi yang sudah tercatat jika tidak menyiapkan simulasi tersebut.

## Prosedur pengulangan skenario offline HP

### Katalog A menjadi B setelah reconnect

1. Pada origin HTTPS yang sama, buka katalog online dan catat produk, stok,
   serta waktu **Terakhir tersimpan**. Pastikan service worker sudah aktif,
   aset aplikasi terpasang, dan snapshot `simobile-catalog-cache` tersedia.
2. Simpan satu item draft cart. Matikan Wi-Fi dan data seluler HP, tutup
   aplikasi, lalu buka kembali. Periksa katalog A dan draft.
3. Dari klien B yang online, ubah stok/nama produk uji melalui API aplikasi.
4. Pulihkan jaringan HP. Tunggu refresh otomatis; jangan reload atau menekan
   Coba Lagi. Periksa daftar dan IndexedDB berubah ke versi B.
5. Untuk kasus API belum siap, hentikan hanya backend PHP pengujian sementara
   preview/tunnel tetap hidup, lalu pulihkan jaringan HP. A harus tetap ada.
   Jalankan lagi backend dengan konfigurasi yang sama dan tunggu retry
   otomatis sekitar 15 detik. Jangan memulai ulang domain tunnel di tengah tes.

### Fallback pada profil tanpa snapshot katalog

1. Pakai profil browser/aplikasi uji terpisah agar katalog utama tetap ada.
2. Saat online, siapkan aset PWA dan pastikan service worker mengontrol
   halaman. Kegagalan koneksi pertama pada perangkat yang belum pernah
   mengunjungi situs bukan skenario ini.
3. Jika profil sudah memuat katalog, tutup klien yang memakai profil tersebut,
   lalu hapus **hanya database katalog uji** `simobile-catalog-cache` melalui
   alat penyimpanan browser. Pertahankan service worker dan Cache Storage.
   Jangan memakai Clear all site data karena akan menghapus aset PWA juga.
4. Putus jaringan sebelum membuka ulang aplikasi agar API tidak mengisi
   snapshot lagi. Buka `/tabs/products`; periksa dialihkan ke `/offline`.
5. Tekan Coba Lagi saat offline: pesan koneksi belum pulih tampil. Pulihkan
   jaringan, tekan lagi, lalu periksa katalog server dapat dibuka.

Pemeriksaan penyimpanan HP dapat membutuhkan remote inspector sesuai browser.
Jika belum bisa menyiapkan profil tersebut, tetap catat pending; membuka route
`/offline` secara manual saja belum membuktikan fallback guard bekerja.

## Bukti dan pengumpulan

- Simpan bukti aktual per skenario dengan tanggal, perangkat, browser, SHA
  aplikasi, hasil, dan ID produk/transaksi. Gunakan format pada
  [rekap acceptance](UAS_ACCEPTANCE.md#format-pencatatan-bukti-hp).
- Screenshot/video harus menunjukkan hasil aplikasi tanpa kredensial.
- Pastikan link repository [willy992/UTS_HMP_BlockClover](https://github.com/willy992/UTS_HMP_BlockClover)
  dapat diakses reviewer dan commit final sudah tersedia di remote setelah
  langkah commit/push diizinkan. URL tunnel bukan pengganti link repo.
- Latih demo bersama dan cek dari clone rilis dengan README sebelum hari H.
  Pengujian HP telah dilaporkan lulus; lampiran bukti dan persiapan rilis tetap
  dilengkapi sebelum pengumpulan.

## Pokok latihan tes lisan individu

| Anggota | Alur yang perlu dijelaskan |
| --- | --- |
| Willy | Provider/route NgModule, HttpClient, base URL/proxy, shell, service worker, perbedaan Cache Storage dan IndexedDB, fallback, Leaflet dan GPS |
| Dariel | GET daftar/detail, form POST PHP, prepared statements, Reactive Forms, Base64/format foto, upload sebelum simpan URL, refresh katalog dan retry |
| Felix | Draft Local Storage, validasi quantity/stok, Dexie async, status katalog, ID upaya checkout yang dipertahankan saat retry |
| Jason | Transaksi database/rollback, nested lines, snapshot harga beli/jual, laba, tanggal Asia/Jakarta dan idempotensi checkout |

Setiap anggota perlu bisa menelusuri satu aksi UI ke service, API, tabel, lalu
respons kembali ke UI. Jelaskan mengapa server menjadi sumber stok/harga,
sementara browser menyimpan draft dan snapshot terakhir untuk offline.

Acuan: [Planning Final UAS](<../output/pdf/UAS (planning)/SIMOBILE_Planning_Final_UAS_Lengkap.pdf>)
halaman 4, 7, dan 13. Durasi tabel adalah rencana latihan, bukan catatan demo
yang sudah dilaksanakan.
