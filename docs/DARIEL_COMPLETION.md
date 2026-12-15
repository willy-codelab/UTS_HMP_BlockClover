# Penyelesaian D2/D3 Dariel

Tanggal verifikasi: 15 Desember 2026. Kekurangan implementasi detail API (D2)
dan kamera Base64 (D3) setelah merge PR Dariel sudah dilengkapi. Verifikasi
PC lulus. Pengguna telah melaporkan pengujian kamera D3 di HP selesai dan
pembacaan produk/foto pada dua perangkat fisik berhasil. Status HP ini berasal
dari laporan pengguna, bukan pelaksanaan ulang oleh agen.

## Perubahan

- D2: halaman detail mengambil `product_detail.php?id=...`, memvalidasi ID
  dan respons, serta memperbarui harga/stok katalog, keranjang, dan snapshot
  Dexie. Tombol beli ditahan selama pemuatan. Permintaan lama dibatalkan
  saat ID berubah; respons yang tertinggal tidak menghidupkan kembali produk
  yang sudah dihapus melalui aplikasi.
- D2: tersedia indikator pemuatan, retry, dan pesan produk tidak ditemukan
  untuk respons 404. Saat offline atau server gagal, snapshot terakhir dapat
  dibaca dan diberi keterangan. Snapshot yang belum tersedia saat offline
  tidak dianggap sebagai bukti bahwa produk sudah dihapus. Edit/hapus ditahan
  ketika hanya detail cache yang tersedia.
- D3: tombol **Ambil Foto** memakai `CameraSource.Camera`, arah belakang,
  dan `CameraResultType.Base64`. Hasil `base64String` dibungkus menjadi data URL
  sesuai format yang dilaporkan plugin untuk preview dan kontrak
  `upload_image.php`. Mode input web Capacitor tetap digunakan untuk PWA.
- D3: batal, penolakan izin, kamera gagal, data kosong, dan format tidak
  didukung menampilkan pesan tanpa menghapus isian atau foto sebelumnya.
  Pemanggilan kamera ganda ditahan. Upload yang gagal dapat dicoba lagi;
  jika upload berhasil tetapi simpan produk gagal, retry memakai URL foto
  yang sudah diunggah.

## Hasil verifikasi PC

| Pemeriksaan | Hasil |
| --- | --- |
| Build produksi | Lulus; warning CommonJS Leaflet yang sudah ada tetap muncul |
| Lint | Lulus |
| Seluruh unit test | 74 tes pada 19 file lulus |
| Detail API, indikator loading, harga/stok keranjang dan snapshot IndexedDB | Lulus |
| Kegagalan detail, retry, 404 setelah ada cache, serta ID tidak valid | Lulus |
| Reload detail offline dari service worker dan snapshot yang tidak tersedia | Lulus |
| Pemilih foto web Capacitor, Base64 PNG, preview dan simulasi batal | Lulus |
| Upload gagal, simpan gagal, retry dan pembacaan foto dari browser kedua | Lulus |

Pengujian browser memakai build produksi pada HTTPS lokal, Chrome headless,
API PHP 8.2.29, MySQL 8.0.30, IndexedDB nyata, dan profil browser terpisah.
Database uji dibuat pada port 33308; database aplikasi pengguna tidak diubah.
Kegagalan 503 dan satu kasus 404 disimulasikan di proxy uji. Kasus produk
tidak ada juga diperiksa melalui respons 404 backend sebenarnya.

Pada skenario retry, ada dua permintaan upload: satu gagal dan satu berhasil.
Percobaan simpan berikutnya menghasilkan respons 201 tanpa upload ketiga.
Foto hasil simpan dapat dibaca dari profil browser kedua dengan respons 200.
Penolakan izin diuji melalui mock unit test, bukan izin kamera HP sebenarnya.

Perintah build dan unit test dijalankan dengan `CI=true` serta
`NG_BUILD_MAX_WORKERS=2`. Ini menonaktifkan persistent cache lokal Angular
ketika `ionic serve` pengguna sedang memakai cache yang sama. Konfigurasi
proyek tidak diubah untuk pengaturan lingkungan pengujian ini.

Log pengujian lokal tersimpan di `tmp/dariel-completion/` (diabaikan Git):
`unit.log`, `build.log`, `lint.log`, `e2e.log`, dan `results.json`.

## Skenario acceptance HP D3

Pengguna melaporkan pengujian HP D3 selesai pada 15 Desember 2026. Daftar
berikut dipertahankan sebagai acuan pencatatan bukti pengujian:

1. Buka tambah/edit produk, isi form, lalu tekan **Ambil Foto**. Pastikan
   kamera dapat dibuka, ambil foto, dan periksa preview.
2. Simpan produk, reload, lalu buka dari perangkat kedua. Foto dan data
   harus tetap tersedia dari server.
3. Buka kamera lalu batalkan. Isian dan foto sebelumnya harus tetap ada;
   tombol kamera dapat dipakai lagi.
4. Tolak izin kamera melalui pengaturan browser/perangkat jika alur izin
   tersedia. Periksa pesan kegagalan dan pemulihan setelah izin diaktifkan.
   Antarmuka izin bergantung pada browser dan pemilih kamera sistem.
5. Setelah mengambil foto, putuskan koneksi saat upload/simpan, lalu pulihkan
   dan coba lagi. Form harus tetap tersedia; setelah upload berhasil, retry
   simpan memakai URL foto tersebut.

Pengujian PWA serta cache/reconnect pada HP masih mengikuti status terpisah
di [checklist W4](W4_INTEGRATION.md).
