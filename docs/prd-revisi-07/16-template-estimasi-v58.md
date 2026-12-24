# Lembar kerja estimasi V58

## Status

**Template siap; estimasi belum dapat dihitung atau disahkan.** Dokumen ini menyiapkan metode dan kolom input. Angka, jadwal, biaya, kapasitas tim, jumlah data dan klaim progres produksi sengaja tidak diisi.

Dasar kerja saat ini ialah PRD R07 (57 kebutuhan, 58 pemeriksaan, 57 temuan review) dan implementasi lokal dengan akun demo/data sintetis. Workbook operasional terbaru, inventaris aset dan kapasitas tim belum tersedia. Workbook lama hanya boleh menjadi referensi dan tidak menjadi sumber angka. Prototipe V56/V57 memberi bukti lokal terbatas, bukan ukuran migrasi atau produksi.

## Unit estimasi yang harus dipisah

- **Hari-orang (HP)** mengukur usaha orang, bukan lama kalender. Isi terpisah untuk produk/analisis, implementasi, inventaris dan rekonsiliasi data, keamanan, QA, UX/perangkat, dokumentasi/latihan, rilis dan pemulihan.
- **Waktu tunggu** adalah waktu kalender untuk keputusan organisasi, akses sumber, aset, penyedia, DNS, hukum/privasi dan review. Jangan tambahkan ke HP.
- **Durasi kalender** dihitung sesudah pemilik dan kapasitas tersedia, dengan dependensi dan pekerjaan paralel. Jangan menjumlahkan HP seolah satu orang mengerjakan semuanya.
- **Biaya** pisahkan lokal Rp0, jasa/orang, alat, hosting, database, storage, transfer keluar, email/SMS, keamanan dan dukungan. Catat sumber harga dan tanggal; tanpa itu tulis “belum diketahui”.
- **Rentang** isi rendah, paling mungkin dan tinggi hanya setelah asumsi serta sumber buktinya tercatat. Jangan memakai hari R04 sebagai proyeksi baru.

## Baris kerja per tahap

| ID | Paket/tahap | Cakupan dan prasyarat yang harus diperiksa | HP rendah | HP wajar | HP tinggi | Waktu tunggu | Pemilik/penguji | Bukti dan tingkat yakin |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |
| V58-00 | Stabilisasi | AUD-01–04, hasil ulang dan batas Tahap 00 | — | — | — | — | — | — |
| V58-01 | Lingkup/tim | Keputusan, PIC, penguji independen, kapasitas, pengecualian dan jalur keputusan | — | — | — | — | — | — |
| V58-02 | Data dan keselamatan | Snapshot/workbook terbaru yang diizinkan, 40 deklarasi, kolom, volume, owner, tenant, relasi, Drive dan pemulihan | — | — | — | — | — | — |
| V58-03 | Wilayah dan mandat | O01, yurisdiksi, rangkap jabatan, aktivasi, suksesi dan persetujuan tidak usang | — | — | — | — | — | — |
| V58-04 | Sakelar/layanan | Kombinasi portal, situs, API, formulir, sesi, data offline dan pemulihan | — | — | — | — | — | — |
| V58-05 | Tema dan identitas | Aset yang disetujui, tema wilayah, kontras, format cetak dan serah-terima mandat | — | — | — | — | — | — |
| V58-06 | CMS modular | Katalog, hak edit/publish, revisi, versi, rollback, halaman dan ketergantungan | — | — | — | — | — | — |
| V58-07 | Konten/media/agenda | Jumlah berita, agenda, peserta, revisi, berkas/blob, izin, tautan dan data ambigu | — | — | — | — | — | — |
| V58-08 | Tautan dan alamat | Alias, URL share, QR, redirect, domain/DNS, verifikasi target dan pembatalan | — | — | — | — | — | — |
| V58-09 | Operasi/keuangan | Rekening dan sumber tiap DPW, jurnal, saldo awal, audit, rekonsiliasi, inventaris dan pemulihan | — | — | — | — | — | — |
| V58-10 | Integrasi/keamanan | Server target yang diputuskan, RLS/SoD, MFA, audit independen, kuota, beban, backup dan failover | — | — | — | — | — | — |
| V58-11 | Pilot/penerimaan | Kombinasi perangkat, peserta, tugas, sesi, koreksi, uji ulang, dukungan dan sign-off | — | — | — | — | — | — |
| V58-12 | Ekspansi/serah-terima | Modul/tenant baru, pemantauan, ekspor, runbook, operator, biaya, pemulihan dan kriteria lanjut | — | — | — | — | — | — |

Tanda “—” berarti belum ada angka yang dapat dipertanggungjawabkan, bukan nol usaha atau nol biaya.

## Register input dan bukti

| Bidang | Yang harus dicatat | Sumber yang dapat diterima |
| --- | --- | --- |
| Data | Versi snapshot, tanggal, pemilik, lingkup izin, tabel/kolom, jumlah baris/berkas, ukuran, zona waktu, orphan/duplikat/ambiguitas dan kelas privasi | Salinan operasional mutakhir yang secara eksplisit diizinkan, inventaris sistem dan pemilik data |
| Proses | Alur saat ini, variasi DPP/DPW, pengecualian, titik persetujuan, kerja manual dan volume | Pemilik proses, pengurus pengguna dan bukti tugas yang disamarkan |
| Rekayasa | Komponen, kontrak API, dependensi, migrasi, batas hosting, kapasitas dan rencana rollback | Versi kode, tes, dokumentasi resmi penyedia dan uji teknis terisolasi |
| Pengujian | Browser/perangkat, versi OS, aksesibilitas, beban, keamanan, kegagalan, pemulihan dan peserta | Matriks pengujian dan catatan aktual bertanggal |
| Jadwal | Kapasitas mingguan per PIC, hari tidak tersedia, reviewer dan gerbang keputusan | Konfirmasi pemilik proyek dan penanggung jawab yang ditunjuk |
| Biaya | Harga/unit, kuota, transfer, pajak, dukungan, biaya keluar, sumber dan tanggal harga | Penawaran atau halaman resmi bertanggal; pisahkan asumsi dari komitmen |

## Aturan perhitungan dan persetujuan

1. Setiap baris menaut ke kebutuhan K, pemeriksaan V, temuan F/AUD/S yang relevan, pemilik, keluaran minimum dan prasyarat.
2. Sumber angka harus bernama serta bertanggal. Tandai klasifikasi `TERUKUR`, `DIBERI_PEMILIK`, `ASUMSI` atau `MENUNGGU`; jangan gabungkan asumsi dengan data terukur.
3. Estimasi HP wajar adalah jumlah paket kerja yang tidak tumpang tindih. Hitung rentang dan risiko secara terpisah; jelaskan paket yang berjalan paralel.
4. Tentukan waktu kalender dari dependensi, kapasitas aktual dan waktu tunggu. Tunggu persetujuan organisasi atau penyedia bukan usaha coding.
5. Biaya eksternal tetap `BELUM_DIPILIH` hingga pemilik menyetujui opsi dan batasnya. Profil gratis/local tidak menjadi komitmen produksi.
6. Pemilik proyek, penanggung jawab teknis, pemilik data, penguji dan perwakilan pengurus meninjau bagian mereka. Pemilik proyek memberi persetujuan tertulis atas baseline, rentang, asumsi dan tanggal review.
7. Perbarui baseline setelah Tahap 00 dan inventaris Tahap 02. Simpan revisi lama, alasan perubahan, bukti dan keputusan; jangan menimpa estimasi terdahulu.

## Penghambat V58 saat ini

- Workbook operasional mutakhir dan inventaris Drive/media belum tersedia; salinan lama hanya referensi.
- Volume baris, ukuran/pertumbuhan media, relasi yatim/duplikat dan status pemilik data belum dapat dihitung.
- Kapasitas/penugasan tim, penguji pilot dan waktu tunggu pejabat belum dikonfirmasi.
- Penyedia backend, hosting, storage, layanan email dan batas biaya produksi belum diputuskan.
- O01 dan izin beberapa uji organisasi, migrasi, P07, cutover serta pemulihan masih terpisah dari izin pengembangan lokal.

**Kriteria keluar V58** • Semua paket mempunyai sumber/label keyakinan, HP rendah/wajar/tinggi, pemilik, dependensi, waktu tunggu, biaya yang dipisah, risiko dan bukti review. Estimasi ditandatangani pemilik proyek. Sampai itu tercapai, status V58 tetap **belum bisa disahkan**.
