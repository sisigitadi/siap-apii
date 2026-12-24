# Prototipe lokal PostgreSQL untuk S37

## Tujuan dan batas

Prototipe kecil ini menguji pola transaksi dan audit S37 dengan data sintetis. Ini bukan migrasi modul kas, bukan backend aplikasi, bukan penggunaan data operasional, dan bukan keputusan penyedia produksi.

Docker tidak tersedia pada komputer kerja. Untuk menjalankan tes lokal tanpa layanan atau server tambahan, tes memakai PGlite, yaitu build PostgreSQL WebAssembly yang berjalan di Node.js. Proses ini tetap tertanam di proses tes; dua instance PGlite tidak menjadi batas keamanan independen.

## Bentuk prototipe

```mermaid
flowchart LR
  A[Perintah persetujuan] --> T[Transaksi PostgreSQL]
  T --> B[Perubahan persetujuan]
  T --> R[Kwitansi idempotensi]
  T --> O[Audit outbox]
  O --> W[Pekerja pengiriman ulang]
  W --> I[Database audit terpisah dalam tes]
  W -->|gagal| O
```

Satu transaksi mengubah status persetujuan, menyimpan tanda terima permintaan dan membuat baris outbox. Jika penulisan outbox gagal, perubahan bisnis dan tanda terima ikut dibatalkan. Pekerja kemudian mengirim event yang sudah tersimpan ke database audit terpisah. ID event unik membuat pengiriman ulang setelah gangguan tidak menggandakan rekaman.

Kedua tabel layanan memakai kebijakan RLS dengan konteks tenant transaksi. Akun aplikasi contoh bukan pemilik tabel dan tidak memiliki `BYPASSRLS`. Akun penulis audit hanya mendapat hak `INSERT` dan baca kolom ID untuk deduplikasi; akun itu tidak mendapat hak `UPDATE` atau `DELETE`.

## Hasil uji sintetis

Setelah dependensi dev terpasang, jalankan `npm run test:s37:postgres`. Pada workspace ini, ekstraksi npm ke drive sinkronisasi gagal menulis sebagian file. Paket uji berhasil dipasang pada direktori temp lokal; jalankan dengan override berikut:

```powershell
$env:SIAP_PGLITE_ENTRY = Join-Path $env:LOCALAPPDATA 'Temp\siap-apii-s37-pglite\node_modules\@electric-sql\pglite\dist\index.js'
npm run test:s37:postgres
Remove-Item Env:SIAP_PGLITE_ENTRY
```

| Pemeriksaan | Hasil |
| --- | --- |
| Kegagalan penulisan audit outbox membatalkan perubahan persetujuan | Lulus |
| Persetujuan, tanda terima dan outbox tersimpan bersama; permintaan ulang memakai hasil lama | Lulus |
| RLS menyembunyikan dan menolak perubahan baris tenant lain | Lulus |
| Sink audit tidak tersedia; event tetap pending dan dapat dikirim ulang | Lulus |
| Sink menulis lalu pekerja gagal sebelum acknowledgement; pengulangan tidak menggandakan event | Lulus |
| Peran penulis audit tidak dapat mengubah event yang telah ditulis | Lulus |

## Batas bukti

- PGlite menjalankan PostgreSQL dalam WASM; tes ini memberi bukti semantik SQL dan RLS, tetapi belum menguji versi server, ekstensi, konfigurasi koneksi, pool, konkurensi beberapa koneksi, backup atau pemulihan PostgreSQL terkelola.
- Database audit kedua hanya terpisah sebagai instance dalam proses tes. Keduanya bukan layanan, akun, host, cadangan atau administrator yang terpisah. Tidak ada klaim WORM atau tahan-perubahan dari pemilik database.
- Trigger append-only dan hak insert-only melindungi terhadap akun penulis uji, bukan pemilik/superuser. Produksi memerlukan batas administrasi terpisah, retensi terkunci atau mekanisme tamper-evident yang diverifikasi, pemantauan kegagalan, dan latihan pemulihan.
- Prototipe tidak menghubungkan portal, autentikasi SIAP, buku kas, otorisasi peran, API produksi atau data nyata. Kontrak API dan pemetaan skema masih perlu dirancang sebelum migrasi modul.
- Hasil enam cek tidak menutup S37, V53, keamanan produksi, uji independen atau persetujuan migrasi.

## Artefak

- Implementasi dan pemeriksaan: [`scripts/test-postgres-s37.mjs`](../../scripts/test-postgres-s37.mjs)
- Perintah tes: `npm run test:s37:postgres`
- Dependensi development: `@electric-sql/pglite` di `package.json`

Rujukan primer: [PGlite overview](https://pglite.dev/docs/about) menjelaskan PostgreSQL WASM dan penggunaan lokal Node; [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) menjelaskan kebijakan RLS; [PostgreSQL transactions](https://www.postgresql.org/docs/current/tutorial-transactions.html) menjelaskan komit dan rollback.
