# Prototipe portabilitas data V57

## Tujuan

Prototipe ini menguji paket keluar dan pemulihan data sintetis menggunakan format yang tidak mengikat aplikasi ke tabel penyedia tertentu. Ia membantu menguji prasyarat K40–K42, tetapi belum memindahkan satu modul SIAP APII dan tidak menutup V57.

## Alur paket

```mermaid
flowchart LR
  S[(Basis sumber sintetis)] --> E[Ekspor snapshot terurut]
  E --> M[Manifest versi, jumlah dan checksum]
  E --> J[JSON]
  E --> C[CSV UTF-8 yang aman untuk spreadsheet]
  J --> V[Validasi checksum, tenant dan relasi]
  V -->|lulus| T[(Basis tujuan sintetis)]
  V -->|gagal| Q[Tahan untuk peninjauan]
  T --> R[Rekonsiliasi akun, jurnal, saldo, berkas dan tautan]
```

Bundle sintetis memuat wilayah, orang/peran, mandat, rekening lokal, jurnal, metadata media dan tautan publik. Setiap baris membawa ID stabil dan `wilayah_id`; jurnal mereferensikan rekening dari wilayah yang sama. Saldo dihitung dari jurnal `POSTED` supaya target dapat dibandingkan tanpa menyalin nilai saldo yang tidak punya sumber perhitungan.

Manifest berisi versi skema, referensi sumber sintetis, waktu ekspor, penunjuk perubahan terakhir, jumlah per tabel dan checksum SHA-256 atas representasi kanonis. Paket tidak memuat kata sandi, token, sesi atau blob berkas. Metadata berkas menyimpan lokasi kunci, hash, ukuran dan pemilik; pemindahan blob perlu izin serta mekanisme terpisah.

JSON mempertahankan konten asli. Untuk CSV, sel yang diawali `=`, `+`, `-` atau `@` diberi awalan apostrof agar pembukaan di spreadsheet tidak menjalankan formula. URL diserialisasi sebagai teks.

## Pemeriksaan yang lulus

| ID | Bukti |
| --- | --- |
| V57-PG-01 | Versi, ID stabil, tenant, jumlah baris, checksum dan tidak adanya kredensial |
| V57-PG-02 | CSV menetralkan formula dan mempertahankan URL permanen sebagai teks |
| V57-PG-03 | Pemulihan mencocokkan mandat, rekening, saldo per kantong, metadata media dan link per tenant |
| V57-PG-04 | Pemulihan kedua atas bundle yang sama tidak menggandakan ID |
| V57-PG-05 | Perubahan bundle tanpa pembaruan checksum ditahan sebelum penulisan |
| V57-PG-06 | Referensi rekening yatim yang checksum-nya sah ditahan sebelum penulisan |
| V57-PG-07 | Properti kolom kredensial ditolak meski checksum bundle valid |
| V57-PG-08 | Konflik ID di tujuan membatalkan seluruh transaksi dan tidak menimpa baris lama |
| V57-PG-09 | Tiga tenant sintetis mencocokkan jumlah tabel, relasi, metadata berkas dan saldo per kantong dengan varians nol |
| V57-PG-10 | Primary ID ganda dan kunci bisnis unik per tenant ditolak sebelum penulisan |
| V57-SQLITE-01 | Bundle JSON dari PGlite dipulihkan ke Node SQLite in-memory; jumlah dan saldo integer-cent cocok, impor ulang idempoten, dan konflik tujuan dibatalkan atomik |

Jalankan `npm run test:v57:portability`. Pada workspace di drive sinkronisasi, gunakan paket PGlite yang dipasang di direktori temp melalui variabel `SIAP_PGLITE_ENTRY`, sama seperti petunjuk pada [prototipe S37](14-prototipe-postgres-s37.md). Pada Node 22+ yang menyediakan `node:sqlite`, tes menambahkan pemulihan silang runtime ke SQLite in-memory; pada Node lama bagian ini dilewati. Ringkasan hasil: [`outputs/v57-synthetic-portability-2026-12-23.json`](../../outputs/v57-synthetic-portability-2026-12-23.json).

## Rekonsiliasi tiga tenant sintetis

| Tabel | Jumlah asal dan hasil pemulihan | DPP | DPW Jabodetabek | DPW Sumatera (persiapan) |
| --- | ---: | ---: | ---: | ---: |
| `tenants` | 3 | 1 | 1 | 1 |
| `people` | 3 | 1 | 1 | 1 |
| `mandates` | 3 | 1 | 1 | 1 |
| `payment_accounts` | 3 | 1 | 1 | 1 |
| `ledger_entries` | 4 | 2 | 1 | 1 |
| `file_metadata` | 3 | 1 | 1 | 1 |
| `public_links` | 3 | 1 | 1 | 1 |

Saldo sintetis yang direkonsiliasi: DPP Dakwah Rp1.250.000, DPW Jabodetabek Wakaf Rp875.000, dan DPW Sumatera Zakat Rp420.000; varians sumber/tujuan Rp0. Satu referensi rekening yatim, primary ID ganda, kunci permintaan ganda di tenant yang sama, serta konflik target ditahan sebelum data ditulis. Impor ulang bundle tidak menggandakan ID. Angka hanya berlaku untuk model tujuh tabel sintetis ini, bukan volume atau saldo APII.

## Batas bukti

- Sumber dan tujuan utama adalah dua instance PGlite PostgreSQL WASM dalam proses Node yang sama. Jalur SQLite memakai SQLite in-memory bawaan Node 24 untuk menguji pemetaan bundle dan transaksi dasar; ini tidak membuktikan kompatibilitas dengan PostgreSQL terkelola/MySQL, versi PostgreSQL, ekstensi atau penyedia.
- Tes tidak mengirim atau mengamankan blob berkas, kredensial, kunci, token, sesi, DNS, OAuth, izin storage atau retensi audit. Tidak ada uji backup, pemulihan dari salinan cadangan, pemutusan jaringan, dual-write, cutover penulis atau pembatalan cutover.
- Skema adalah model sintetis, bukan inventaris tabel aktual APII. Workbook lama hanya referensi; jumlah data operasional dan pemetaan riil belum boleh disimpulkan.
- Uji tidak menulis data nyata, tidak terhubung ke layanan eksternal dan tidak memilih penyedia berbayar.
- V57 tetap terbuka sampai ada tujuan/lingkungan alternatif yang disetujui dan bukti lintas sistem mencocokkan identitas, mandat, jurnal, saldo, izin serta objek berkas.

## Artefak

- Implementasi sepuluh pemeriksaan inti PGlite dan satu pemeriksaan SQLite lintas runtime bila tersedia: [`scripts/test-v57-portability.mjs`](../../scripts/test-v57-portability.mjs)
- Perintah terpisah: `npm run test:v57:portability`
- Ringkasan: [`outputs/v57-synthetic-portability-2026-12-23.json`](../../outputs/v57-synthetic-portability-2026-12-23.json)
