# SIAP APII R07 · Status pengembangan Tahap 00–12

**Keputusan saat ini — lanjutkan simulasi lokal, tahan peluncuran.** Tim dapat mencoba alur DPP dan DPW dengan data sintetis. Belum ada persetujuan pilot nyata, perpindahan data, biaya, aktivasi domain atau pembukaan wilayah operasional. Workbook lama dengan 14 tab hanya menjadi referensi.

[Roadmap dan syarat keluar](09-roadmap-dan-serah-terima.md) · [Hasil uji otomatis terbaru](../../outputs/r07-local-verification.json) · [Panduan pilot](11-panduan-pilot-pengurus.md) · [Kontrak API](../API_CONTRACT.md)

## Panduan pengurus

Gunakan [portal demo](http://localhost:3000/portal/?demo=1#sistem) dan [situs demo](http://localhost:3000/?demo=1). Gunakan profil browser dan alamat lokal yang sama saat berpindah akun. Data simulasi tersimpan di browser. Tautan lokal hanya untuk latihan di perangkat tersebut. Jangan memasukkan data pribadi, bukti transfer atau nomor rekening asli.

### Membuka atau menghentikan wilayah

1. Superadmin membuka **Pengaturan, Berita & Arsip → Wilayah DPW** lalu membuat draf. Draf belum menerima pengunjung atau sesi pengurus.
2. Sekretaris DPP meninjau profil dan mengajukan pembukaan portal. Ketua DPP menyetujui dengan referensi keputusan atau mengembalikan usulan. Superadmin melaksanakan keputusan. Gunakan tiga akun berbeda. Setelah profil berubah, ajukan kembali.
3. Ulangi alur untuk situs publik setelah portal siap. Aktivasi situs tetap menghormati sakelar layanan dan ketersediaan konten.
4. **Tutup portal saja** mencabut akses pengurus dan menyisakan informasi publik terbatas. **Bekukan wilayah** menutup kedua sisi. Pemulihan mengulang keputusan portal kemudian situs. Kode dan riwayat dipertahankan.

### Mengelola rekening dan meninjau konfirmasi

1. Bendahara membuka **Kas Syar'i (4 Kantong) → Sumber Dana & Rekening · Tautan Donasi** dan mengajukan satu tujuan per rekening atau ID merchant sintetis. Ketua unit yang sama meninjau dan menyetujui atau menolak. Superadmin tidak menggantikan pengesah.
2. Salin tautan tujuan yang aktif. Situs mencocokkan wilayah dan ID tujuan. Tautan tujuan yang dibekukan berhenti menampilkan instruksi transfer. QRIS simulasi hanya memperlihatkan identitas merchant.
3. Konfirmasi donatur masuk antrean. Bendahara wilayah penerima mencocokkan mutasi sebelum menerbitkan kuitansi. Bila program ditarik atau rekening pilihan dibekukan, tahan transaksi untuk rekonsiliasi. Jangan mengalihkannya ke donasi umum. Uji ulang kiriman yang sama dengan referensi yang sama.
4. Jika ada kesalahan pada tujuan aktif, Ketua atau Bendahara membekukannya, lalu Bendahara mengajukan tujuan baru. Gunakan tautan baru setelah disahkan. Saldo DPW tanpa data tidak boleh memakai saldo DPP.

## Bukti dan pekerjaan tersisa

| Tahap | Pekerjaan yang dapat diperiksa | Syarat yang masih terbuka |
| --- | --- | --- |
| 00 Stabilisasi | E2E-22, 25, 41 dan uji regional mencakup konfirmasi ganda, penarikan program, nomor melewati 999 dan agenda setelah 101 berita. | Rekonsiliasi arsip lama dan uji kegagalan di tengah penulisan lintas tabel pada backend sasaran. |
| 01 Lingkup | [Keputusan dan lingkup](01-keputusan-dan-lingkup.md) serta [tanggung jawab](02-tata-kelola-dan-tugas.md) memandu pembagian akses. | Keputusan organisasi yang masih terbuka, penunjukan pemilik serta penguji independen. |
| 02 Data | Pemulihan sintetis 42 sheet, penolakan header lama, pemeriksaan mandat, keputusan dan kas. V57 menguji ekspor dan impor model tiga unit. | Cocokkan dengan salinan operasional mutakhir yang diizinkan. Uji pemulihan lampiran, hak akses serta pembatalan migrasi nyata. |
| 03 Wilayah dan mandat | V59 dan E2E-42 menguji mandat serta alur draf dan keputusan DPP. V60 mensimulasikan pembuatan akun. | Sahkan kewenangan dan cakupan wilayah termasuk irisan Jabodetabek. Integrasi identitas Google terverifikasi belum aktif. |
| 04 Akses | E2E-23, 27, 39 dan uji regional mencakup sakelar, dua langkah aktivasi, pencabutan sesi, pembekuan dan pemulihan. | Uji sesi di beberapa perangkat pada layanan terhubung, termasuk propagasi perubahan ke cache. |
| 05 Identitas | E2E-40 memeriksa isolasi logo, warna dan keterbacaan. | Aset resmi tiap unit dan pemeriksaan visual lintas perangkat. |
| 06 Modul | E2E-26 dan 30 menguji izin modul, revisi konten, pemulihan draf dan penanggung jawab editorial. | Uji penerimaan editor dan persetujuan isi oleh Humas. |
| 07 Media dan agenda | E2E-22, 25, 28 dan 38 mencakup RSVP, urutan agenda, pemeriksaan media dan gangguan layanan simulasi. | Foto berizin, kuota dan pengujian penyimpanan nyata. |
| 08 Tautan | E2E-29, 31 dan uji regional memeriksa alias wilayah, artikel, tujuan dana terpisah dan tautan kedaluwarsa atau ditutup. | Pengelola lengkap alias pendek per program, pratinjau sosial, DNS dan pengujian lintas perangkat pada domain resmi. |
| 09 Tugas dan kas | E2E-32–37 dan 41 memeriksa tugas prioritas, bantuan, penyimpanan, pergantian peran dan kredit tunggal setelah verifikasi. | Validasi alur oleh pengurus, keputusan dana dan bukti kepemilikan rekening, QRIS resmi serta prosedur rekonsiliasi pengecualian. |
| 10 Integrasi | Regresi lokal, pemulihan, prototipe PostgreSQL S37, portabilitas V57 dan beban terbatas V56. | Integrasi transaksi atomik, catatan audit independen, pengujian hak akses backend pilihan, kapasitas target, aksesibilitas dan audit independen. |
| 11 Pilot | Simulasi DPP dan DPW Jabodetabek menguji pencabutan sesi, pemulihan bertahap dan kesamaan jurnal sebelum dan sesudah pembekuan. | Latihan pengurus nyata, termasuk target minimal empat dari lima peserta mengenali tugas dan tenggat dalam 15 detik. Lengkapi matriks perangkat termasuk Safari iOS. |
| 12 Ekspansi | Simulasi DPW baru memeriksa draf, keputusan usang dan tidak adanya rekening warisan. | Tahan ekspansi sampai pilot diterima, temuan kritis ditutup, pemulihan dibuktikan dan keputusan DPP dicatat per wilayah. |

## Cara mengulang pemeriksaan

Jalankan `npm run verify:r07` dari akar proyek. Pengujian terakhir memakai Node.js 24 dengan SQLite bawaan. Perintah membangun ulang GAS dan CSS, memeriksa rute, menjalankan pengujian aplikasi, pemulihan, prototipe database, mandat dan siklus akun. Periksa status tiap langkah di JSON. Status `running` atau `pending` berarti hasil belum lengkap. Angka pemeriksaan ini tidak menggantikan baris penerimaan dalam checklist resmi.

[Uji beban 60 detik](../../outputs/v56-regional-local-60s.json) dijalankan terpisah pada versi lokal sebelum perubahan kas terakhir. Dengan 20 pembaca publik dan 5 pengurus, terdapat 1.200 pembacaan publik dan 300 pembacaan pengurus tanpa galat. Waktu p95 masing-masing 278 ms dan 404 ms. Hasil ini belum membuktikan target nasional. [Tinjauan kapasitas](13-review-v54-v59.md) memuat batas pengujian sebelumnya.

**Batas teknis.** Prototipe S37 menggunakan PGlite terpisah dari alur kas GAS. Pembaruan jurnal dan angka terkumpul program di Sheets masih berupa dua penulisan. Bila terjadi gangguan, hentikan konfirmasi berikutnya untuk unit terkait, cocokkan voucher, mutasi, jumlah per program dan log, lalu pulihkan dari salinan terverifikasi sesuai keputusan pemilik. Jangan mengulang pembukuan secara otomatis. Akun demo, data lokal dan catatan simulasi tidak boleh dipakai sebagai bukti transaksi atau mandat operasional.
