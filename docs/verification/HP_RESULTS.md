# Hasil pengujian HP - laporan pengguna

Tanggal pelaporan: 15 Desember 2026. Penguji: pengguna proyek/Willy.
Perangkat: iPhone. OS: iOS 27.2.1 sesuai informasi pengguna.
Model iPhone dan versi browser belum dicatat. Pengujian dipandu melalui Safari;
versi browser tidak dibaca langsung oleh agen.

Origin sesi: `https://shine-casual-app-eve.trycloudflare.com` (tunnel sementara).
Baseline kode sebelum W5: `e3f095d`; SHA build pada perangkat tidak diperiksa
langsung. Catatan ini merekam hasil manual yang dikirim pengguna, bukan
pengujian otomatis atau screenshot yang dihasilkan agen.

## Hasil yang dikonfirmasi

| No. | Skenario | Hasil yang dilaporkan | Kriteria |
| --- | --- | --- | --- |
| 1 | PWA + relaunch offline | LULUS | W2 / UAS-07 |
| 2 | Reconnect otomatis | LULUS | D4 / UAS-06 |
| 3 | Retry saat API gagal | LULUS | D4 / UAS-06 |
| 4 | Fallback tanpa katalog | LULUS | W2 / UAS-07 |

Konfirmasi asli pengguna:

```text
1. PWA + relaunch offline: LULUS
2. Reconnect otomatis: LULUS
3. Retry saat API gagal: LULUS
4. Fallback tanpa katalog: LULUS
```

Sebelumnya pengguna juga mengonfirmasi pengujian kamera D3, peta/GPS W3,
dan pembacaan produk/foto pada dua perangkat fisik berhasil. Lihat
[rekap acceptance](../UAS_ACCEPTANCE.md).

## Catatan sesi dan batas bukti

- Pada percobaan fallback awal, pengguna melaporkan halaman blank dan status
  service worker NORMAL belum muncul. Pengguna kemudian melaporkan NORMAL,
  dilanjutkan konfirmasi keempat skenario lulus. Tidak ada klaim perubahan kode
  aplikasi atau identifikasi akar masalah HP dari konfirmasi ini saja.
- Pengujian dipandu dengan origin yang sama, aset PWA disiapkan online,
  lalu jaringan diputus/dipulihkan. Fallback memakai kondisi belum ada snapshot.
- Isi IndexedDB pada HP tidak diperiksa langsung oleh agen. Pengujian
  IndexedDB dan konsistensi snapshot secara teknis sudah tercatat pada suite PC;
  hasil HP di atas merupakan konfirmasi pengguna terhadap skenario manual.
- Screenshot/video, ID produk uji, timestamp tiap langkah, serta versi browser
  belum dilampirkan. Tambahkan bukti sebenarnya saat menyiapkan pengumpulan W5.
- Tidak ada password, OTP, atau kredensial database pada catatan ini.

Tidak ada lagi pengujian HP yang tertunda dalam empat skenario di atas.
Status pengumpulan dan pekerjaan dokumentasi/rilis ada pada
[acceptance W5](../UAS_ACCEPTANCE.md).
