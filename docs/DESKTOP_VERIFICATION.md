# Verifikasi PWA dari PC

Source yang diuji: commit W4 `995961a`. Target pengujian adalah PWA, sesuai
pilihan pengguna; build APK dan pengujian HP tidak termasuk tahap ini.

Laporan ini mempertahankan hasil baseline tersebut. Status HP dan verifikasi
yang lebih baru tercatat pada [rekap acceptance W5](UAS_ACCEPTANCE.md).

## Lingkungan dan batas pengujian

- Clone baru dibuat dari commit lokal menggunakan `git clone --no-local
  --no-hardlinks`. Clone mulai tanpa `node_modules`, `www`, dan cache Angular.
- Node.js 24.22.0, PHP 8.2.29, MySQL 8.0.30, serta Chrome pada Windows.
- Database uji memakai datadir di `tmp` dan port `33308`. PHP uji memakai
  port `38082`; development server memakai `4301` agar tidak mengambil alih
  backend atau frontend pengguna yang mungkin sedang berjalan.
- Dua profil browser terisolasi memiliki Local Storage dan IndexedDB sendiri.
  Ini memeriksa konsistensi dua klien pada PC yang sama, bukan dua perangkat fisik.
- HTTPS memakai sertifikat uji lokal. Pemeriksaan sertifikat dilewati hanya pada
  profil Chrome pengujian. Trust store sistem tidak diubah. Kepercayaan sertifikat,
  domain, reverse proxy, dan akses dari internet pada hosting publik belum diuji
  karena URL HTTPS publik belum tersedia.

## Hasil

| Pemeriksaan | Hasil dan bukti |
| --- | --- |
| Instalasi clone bersih | `npm ci` berhasil; tidak menyalin dependency atau output build dari checkout utama |
| Build/lint/unit test clone | Build dan lint lulus; 61 tes pada 19 file lulus; source clone tetap bersih |
| HTTPS lokal | Shell, API, manifest, 3 ikon manifest, foto `/uploads`, dan service worker berhasil diakses melalui origin HTTPS yang sama |
| Persiapan offline | Seluruh 122 aset grup `app` dalam manifest service worker ditemukan di Cache Storage sebelum jaringan diputus |
| API belum pulih saat reconnect | API katalog sengaja mengembalikan 503 dua kali; cache stok 14 dan timestamp lama tetap tersedia; retry otomatis teramati sekitar 15 detik |
| Pemulihan API | Stok server yang diubah klien kedua menjadi 9 masuk ke UI dan IndexedDB klien pertama otomatis, tanpa reload atau menekan Coba Lagi |
| Upload dan pembacaan klien kedua | Foto dipilih lewat pemilih foto web Capacitor; produk ditambahkan; URL foto HTTPS mengembalikan PNG dengan status 200; produk tampil pada profil lain |
| Checkout dua cabang | Klien A membeli 2 unit di cabang 1; klien B membeli 3 unit di cabang 2; stok bersama 10 menjadi 5 dan jumlah terjual menjadi 5 |
| Konsistensi laporan | Dua transaksi menghasilkan omzet Rp10.000 dan laba Rp5.000 pada dashboard |
| Histori setelah edit/hapus | Harga beli/jual produk diubah dari Rp1.000/Rp2.000 menjadi Rp1.500/Rp3.500, lalu produk dihapus. Nama, modal, harga jual, dan laba historis tetap mengikuti snapshot transaksi |
| Restart PHP dan MySQL | Proses lama dihentikan lalu proses baru dijalankan. Uptime MySQL direset; dua transaksi, katalog aktif, foto, dan detail transaksi tetap sama tanpa impor ulang schema/seed |
| Development server README | Perintah yang mendasari `npm start` berhasil menjalankan aplikasi clone; proxy `/api` dan `/uploads` berhasil. Hanya port/target proxy uji yang disesuaikan untuk isolasi |
| Exception JavaScript | Pengulangan akhir seluruh skenario tidak menghasilkan uncaught exception |

Build tetap mengeluarkan warning optimasi CommonJS Leaflet yang sudah diketahui;
tidak ada kegagalan build. Hasil mesin yang memuat waktu retry dan bukti restart
tersedia di [desktop-results.json](verification/desktop-results.json).

![Dashboard setelah perubahan harga dan penghapusan produk uji](verification/desktop-dashboard.png)

## Prosedur yang perlu dipertahankan

Pada kunjungan pertama, siapkan PWA secara online sebelum menguji offline.
Pengujian ini menunggu service worker mengontrol halaman dan seluruh aset
prefetch tersedia, lalu membuka ulang halaman yang sudah dikontrol worker.
Jaringan baru diputus setelah persiapan itu selesai. Pemulihan setelah reconnect
diuji tanpa reload atau aksi retry pengguna.

Semua proses server pengujian dihentikan setelah suite selesai. Sertifikat uji,
database, dan script alat pengujian berada di `tmp`; tidak menjadi konfigurasi
hosting produksi.

## Yang tetap memerlukan lingkungan lain

1. Hosting HTTPS publik: domain, sertifikat tepercaya, routing server sebenarnya,
   serta akses dari jaringan/perangkat lain.
2. Pemeriksaan HP: instalasi dari home screen, ikon/splash dan relaunch,
   kamera serta izin sebenarnya, jaringan HP, dan GPS sebenarnya.
3. Pengujian dua perangkat fisik setelah URL tersebut tersedia.

Pengujian APK tidak dilakukan karena pengguna memilih fokus pada PWA.
