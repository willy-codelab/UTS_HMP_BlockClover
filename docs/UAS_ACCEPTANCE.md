# W5 - Rekap acceptance dan bukti SIMOBILE

Diperbarui 15 Desember 2026. Baseline aplikasi saat W5 dimulai: `e3f095d`.
Dokumen ini membedakan pengujian agen pada PC, hasil HP yang dilaporkan pengguna,
dan bukti pengumpulan. Seluruh pengujian HP yang sebelumnya ditunda telah
dilaporkan lulus oleh pengguna. Lampiran screenshot/video dan latihan demo
masih perlu dilengkapi untuk penutupan pengumpulan W5.

## Status kriteria wajib

Istilah **teruji PC** berlaku untuk skenario pada laporan rujukan, bukan klaim
bahwa semua kondisi perangkat telah diperiksa. **Dilaporkan pengguna** berarti
hasil perangkat fisik dikonfirmasi dalam percakapan; bukti berkas HP belum
dilampirkan pada repository.

| ID | Kriteria dan cakupan | Hasil yang tersedia | Bukti / tindak lanjut |
| --- | --- | --- | --- |
| UAS-01 | REST API produk/transaksi; dashboard, pencarian, checkout, dan laporan memakai server | Teruji PC, termasuk dua klien/cabang dan restart backend | [Laporan PC](DESKTOP_VERIFICATION.md), [hasil mesin](verification/desktop-results.json) |
| UAS-02 | Detail transaksi dengan nested `lines[]`, harga, jumlah, subtotal, dan total | Alur transaksi dan snapshot teruji pada integrasi PC | [Laporan PC](DESKTOP_VERIFICATION.md), [panduan demo dua baris](UAS_DEMO.md) |
| UAS-03 | Tambah, detail API, edit, hapus, validasi dan pemulihan form | Teruji PC; pembacaan produk/foto pada dua perangkat fisik dilaporkan berhasil | [Ringkasan pengujian](../README.md#pengujian), [laporan PC](DESKTOP_VERIFICATION.md) |
| UAS-04 | Tema dan draft cart di Local Storage; gagal checkout mempertahankan draft; sukses membersihkan draft | Teruji PC melalui integrasi/unit test; hasil historis tidak diulang pada smoke test W5 | [Laporan PC](DESKTOP_VERIFICATION.md), [Ringkasan 74 tes](../README.md#pengujian) |
| UAS-05 | Kamera Base64, preview, upload sebelum simpan URL, batal/izin/gagal upload | Teruji PC; pengujian D3 di HP dilaporkan selesai oleh pengguna | [Hasil HP](verification/HP_RESULTS.md); lampirkan bukti HP sesuai format di bawah |
| UAS-06 | IndexedDB, katalog offline, timestamp, refresh otomatis saat reconnect, API belum pulih | Teruji PC; reconnect otomatis dan retry API gagal pada HP dilaporkan lulus | [Hasil HP](verification/HP_RESULTS.md); bukti PC mencatat dua respons 503 dan jeda retry 15,01 detik |
| UAS-07 | PWA terpasang, ikon/splash, relaunch offline, fallback tanpa katalog | Teruji PC; PWA/relaunch offline dan fallback tanpa katalog pada HP dilaporkan lulus | [Hasil HP](verification/HP_RESULTS.md), [Laporan PC](DESKTOP_VERIFICATION.md) |
| UAS-08 | Peta dua cabang, popup nama/alamat/jam, fallback tile, lokasi terdekat | Teruji PC; peta/GPS dan kondisi gagal pada HP dilaporkan berhasil oleh pengguna | [Hasil HP](verification/HP_RESULTS.md), [smoke test W5](verification/w5-browser-results.json) |

## Pengujian HP yang sebelumnya ditunda: selesai

Konfirmasi pengguna pada 15 Desember 2026:

- [x] PWA dan relaunch offline: LULUS.
- [x] Reconnect otomatis: LULUS.
- [x] Retry saat API gagal: LULUS.
- [x] Fallback tanpa katalog: LULUS.

Perangkat: iPhone, iOS 27.2.1. Pengguna juga telah mengonfirmasi kamera D3,
peta/GPS, dan pembacaan produk/foto dari dua perangkat fisik berhasil.
[Catatan hasil HP](verification/HP_RESULTS.md) menyimpan hasil yang dilaporkan;
ini bukan pengujian ulang oleh agen atau lampiran rekaman perangkat.

Pengujian fungsional HP pada checklist ini telah selesai menurut laporan
pengguna. Tambahkan screenshot/video sebenarnya untuk pengumpulan W5.
Prosedur pengulangan tetap tersedia pada [panduan demo](UAS_DEMO.md).

## Pengujian lintas browser W5

Dilaksanakan 15 Desember 2026 pada build produksi yang sama dengan baseline
aplikasi `e3f095d`, PHP/MySQL uji terisolasi, dan HTTPS lokal bersertifikat uji.
Browser pengujian mengabaikan sertifikat uji hanya pada profil tes; ini tidak
menjadi bukti konfigurasi sertifikat hosting publik.

| Browser / perangkat | Hasil | Batas cakupan |
| --- | --- | --- |
| Chrome 159.0.8154.58 di Windows | 8 skenario lulus; tanpa uncaught exception | Pemeriksaan route, render, dan pembacaan API |
| WebKit 26.5, viewport/profil iPhone 13 pada Windows | 8 skenario lulus; tanpa uncaught exception | Emulasi mesin browser; bukan HP fisik atau Safari dengan versi iOS tertentu |
| iPhone pengguna, iOS 27.2.1 | D3, peta/GPS, dua perangkat, PWA/relaunch, reconnect, retry API, dan fallback dilaporkan berhasil | Model iPhone, versi browser, dan lampiran screenshot/video belum dicatat |
| Perangkat fisik kedua pengguna | Pembacaan produk/foto dilaporkan berhasil | Jenis perangkat dan versi browser belum dicatat |

Delapan skenario pada masing-masing mesin: Dashboard, daftar/pencarian Produk,
detail melalui `product_detail.php`, form tambah dengan validasi awal/tombol
kamera, riwayat kosong, ringkasan laporan, dua marker/popup cabang, dan drawer
menuju Profil. Suite W5 ini tidak membuat produk atau transaksi, mengambil foto,
menguji GPS sebenarnya, atau menggantikan skenario offline HP. Status pending
pada JSON suite adalah catatan saat suite PC dijalankan; konfirmasi HP terbaru
tersedia pada bagian hasil HP di atas.

Hasil aktual tersedia di [w5-browser-results.json](verification/w5-browser-results.json).
Pengujian memakai database terpisah; data Laragon pengguna tidak diubah.

## Indeks bukti

| Bukti | Sumber / lokasi | Catatan |
| --- | --- | --- |
| Integrasi awal, clone bersih, 61 tes, checkout, restart server | [Laporan baseline PC](DESKTOP_VERIFICATION.md) | Source aplikasi `995961a`; hasil historis |
| Retry 503, dua cabang, angka stok/laba, restart proses | [desktop-results.json](verification/desktop-results.json) | Hasil mesin dari suite baseline |
| Dashboard setelah mutasi produk uji | [desktop-dashboard.png](verification/desktop-dashboard.png) | Screenshot baseline |
| Detail API dan kamera Base64; build/lint/74 unit test | [Ringkasan pengujian](../README.md#pengujian) | Source aplikasi pada commit D2 `661b832` dan D3 `a9a4d79` |
| Route lintas Chrome/WebKit terbaru | [w5-browser-results.json](verification/w5-browser-results.json) | Suite W5, total 16 skenario |
| Kamera, GPS, dua perangkat, PWA/offline, reconnect, retry dan fallback | [Hasil HP pengguna](verification/HP_RESULTS.md), [Laporan PC](DESKTOP_VERIFICATION.md) | Hasil dilaporkan lulus; lampiran screenshot/video belum dikumpulkan |

Log sementara di `tmp` tidak ikut Git. Untuk pengumpulan, gunakan laporan dan
bukti yang sudah berada di repository, lalu tambahkan bukti HP sebenarnya.
Jangan menulis hasil pending sebagai lulus atau mengganti screenshot perangkat
dengan screenshot emulasi.

## Format pencatatan bukti HP

Salin blok berikut untuk setiap sesi dan isi setelah pengujian dijalankan.
Simpan berkas di `docs/verification/hp/` saat bukti tersedia, lalu tambahkan
tautannya pada tabel indeks di atas. Folder tersebut belum berisi bukti HP.

```text
Tanggal dan waktu (Asia/Jakarta):
Penguji:
Perangkat / OS / versi browser:
Commit aplikasi:
ID skenario (UAS-05/06/07/08):
Kondisi awal (online, SW aktif, ada/tidak ada snapshot):
Langkah yang dilakukan:
Hasil yang diharapkan:
Hasil aktual dan status (lulus/gagal/belum diuji):
Nama screenshot/video, ID produk/transaksi, dan catatan:
```

Jangan sertakan password preview, password database, OTP, atau lokasi pribadi
detail pada bukti. URL tunnel adalah sementara dan bukan kredensial aplikasi.

## Kriteria lintas fitur dan pengumpulan

| Bagian | Status |
| --- | --- |
| X-01: loading, error, retry, pencegahan submit ganda | Skenario yang tercatat sudah diuji PC; gunakan demo normal/gagal dan bukti per jenis request untuk review |
| X-02: README backend, konfigurasi, repo dan cara demo | Panduan W5 sudah disusun; clone baseline pernah diverifikasi. Jalankan kembali panduan pada clone release saat menutup pengumpulan |
| X-03: baseline UTS, demo kelompok dan tes lisan | Baseline terintegrasi; naskah demo dan pokok tanya jawab disiapkan pada [panduan demo](UAS_DEMO.md). Latihan kelompok masih perlu dilakukan |
| R-01: batas stok, subtotal, histori/laba setelah edit/hapus | Teruji pada integrasi PC awal |
| R-02: retry checkout dengan request ID sama | Teruji pada integrasi PC awal; satu transaksi dan satu pengurangan stok |
| Dokumentasi W5 | Panduan setup/demo, rekap pengujian, dan pembagian tugas UAS tersedia |
| Acceptance akhir | Pengujian fungsional pada checklist lulus berdasarkan bukti PC dan laporan HP pengguna; penutupan pengumpulan menunggu lampiran bukti, latihan demo, dan langkah rilis |

## Link dan status repository

- Repository sesuai `origin`: [willy992/UTS_HMP_BlockClover](https://github.com/willy992/UTS_HMP_BlockClover).
- Histori: [commits main](https://github.com/willy992/UTS_HMP_BlockClover/commits/main/).
- Baseline lokal sebelum W5: `e3f095d`, termasuk seluruh working tree sebelumnya.
- SHA dokumentasi terbaru dapat diperiksa melalui `git log -1 --oneline`.
  Hasil uji tetap mengacu pada commit aplikasi yang disebut pada tiap laporan.
- Sebelum pengumpulan, push hasil final, periksa akses repository reviewer,
  isi SHA rilis, dan lengkapi lampiran bukti HP. Dokumen ini tidak mengklaim
  langkah-langkah tersebut sudah dijalankan.

Acuan: [Planning Final UAS](<../output/pdf/UAS (planning)/SIMOBILE_Planning_Final_UAS_Lengkap.pdf>)
halaman 2-4, 7, dan 13, serta laporan hasil aktual yang ditautkan di atas.
