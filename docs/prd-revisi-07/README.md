# SIAP APII • Panduan peninjau R07

[Status dan bukti pengembangan lokal Tahap 00–12](18-status-implementasi-lokal.md)

[PRD lengkap](PRD-SIAP-APII-R07.pdf) · [Checklist kerja](../../outputs/01a29484-7046-77d1-83cd-6409868dbb19/Checklist-SIAP-APII-R07.xlsx) · [Indeks proyek](../../prd.md) · [Riwayat revisi](../../revisi.md)

**R07 telah disetujui sebagai acuan pengembangan lokal.** Implementasi saat ini memakai akun demo dan data sintetis; status V54–V59 menunjukkan bukti lokal yang sudah dibuat serta batasnya. Rilis, migrasi data, DNS, layanan eksternal dan pengeluaran tetap memerlukan keputusan sesuai lingkup. Untuk rapat pengurus, tinjau ringkasan halaman 2–7, register keputusan halaman 162, lalu catat koreksi atau penerimaan pada halaman 165 dan lembar Persetujuan.

## Peta 57 hasil review

Nomor halaman mengacu ke PDF. Cari ID yang sama pada [bab 08](08-matriks-dan-pengujian.md) dan lembar Pengujian. Setiap baris menunjukkan kebutuhan, tahap dan bukti yang wajib diperiksa.

| ID | Kriteria | Bahasan | Aturan terkait | Peninjau yang disarankan |
| --- | --- | --- | --- | --- |
| F01–F05 | 136 | Dashboard, riwayat per tahap, regresi dan perluasan tabel | 159–161 | Peninjau mutu |
| F06–F10 | 137 | Identitas masalah, waktu latihan, lingkup dan bukti | 73, 159–160 | Pemilik produk dan pengawas |
| F11–F15 | 138 | Kamus fisik, versi, API, penghapusan dan konflik simpan | 60 | Arsitek dan petugas privasi |
| F16–F20 | 139 | Antrean, cache, beban, penerimaan tanpa formulir dan efek tunggal | 40, 61, 90 | Tim teknis dan bendahara |
| F21–F25 | 140 | Tanggal, pengembalian, rekening bersama dan transfer antartahun | 40–41 | Bendahara unit |
| F26–F30 | 141 | Kas, biaya, peruntukan, penghimpunan dan penilaian dampak | 41, 71 | Bendahara, penelaah syariah, hukum dan privasi |
| F31–F35 | 142 | Pengembang, rahasia, integrasi, unduhan dan lingkungan | 72 | Admin teknis dan pengawas |
| F36–F40 | 143 | Investigasi, gangguan ganda, audit, pergantian dan DPW persiapan | 22, 65, 72 | Pengawas dan sekretaris |
| F41–F45 | 144 | Sengketa, histori, koreksi anggota, pengumuman dan alamat | 22, 42 | Sekretariat dan Humas |
| F46–F50 | 145 | Teks, media, penarikan program dan perangkat terbatas | 42, 73 | Humas, admin wilayah dan penguji UX |
| F51–F53 | 146 | Perangkat bersama, interupsi dan penutupan browser | 73 | Penguji UX dan keamanan |
| F54–F57 | 147 | Tahap, otorisasi, klasifikasi perubahan dan daftar keputusan | 158–163 | Pemilik proyek dan DPP |

## Cara mencocokkan satu keputusan

Ambil contoh **F20** di halaman 139. Periksa K24, K26 dan K46 serta diagram 17 di halaman 90. Pra-00 hanya menetapkan arti satu efek bisnis. Tahap 00 menangani AUD-01 pada fungsi lama. Pengujian jurnal F20 ada di 09 dan 10. Di Jadwal, ketiga pasangan F20 muncul terpisah. Satu pemeriksaan dokumen tidak dapat meluluskan seluruh ID.

- **Cakupan** meliputi seluruh 177 ID R06 dan 57 tambahan. Kebutuhan berjumlah 57, berbeda dari 57 temuan review. F44 diusulkan sebagai pilihan prioritas tinggi dengan keadaan awal nonaktif. Pengamanan layanan aktif tetap wajib.
- **Pengisian** dimulai di salinan kerja. Lengkapi pilihan dan otoritas di Pengujian. Gunakan filter di Jadwal, catat hasil di Riwayat dan pisahkan masalah aktual di Temuan. Semua pemberi keputusan wajib memeriksa bukti asli.
- **Batas simulasi** memakai akun demo lama, data sintetis dan biaya tambahan Rp0. Tidak ada otorisasi teknis, pembelian, perpindahan data atau aktivasi produksi dari dokumen ini.

## Mengapa ada 17 pilihan yang masih ditahan?

Semua rekomendasi sudah dimasukkan ke rancangan. Penetapan kapan fitur masuk pilot dicatat terpisah. Di lembar **Pengujian**, saring kolom R pada **Tahan**. Ada 15 ID prioritas tinggi (T) dan dua persiapan lanjutan (L). Ini mencakup 11 uji kebutuhan, lima uji V dan satu uji F.

| ID | Bagian | Prioritas | Tahap uji |
| --- | --- | --- | --- |
| U12 | Pengawasan nasional | T | 09 |
| U13 | Publikasi serentak | T | 07 |
| U17 | Templat wilayah | T | 03 |
| U19 | Struktur DPD/DPC | L | 02, 12 |
| U20 | Kapasitas nasional | L | 10, 12 |
| U29 | Pengingat | T | 09, 11 |
| U33 | Pusat Bantuan | T | 09, 11 |
| U49 | Anggaran dan aset | T | 09, 11 |
| U50 | Legalitas dan direktori | T | 06, 07, 11 |
| U52 | Aduan dan pelacakan | T | 07, 10, 11 |
| U53 | Layanan informasi | T | 06, 07, 11 |
| V30 | Masa berlaku konten | T | 07 |
| V31 | Pengingat konten lama | T | 07 |
| V34 | Daftar tunggu | T | 07 |
| V37 | Tautan dan media rusak | T | 08 |
| V46 | Ringkasan setelah absen | T | 09 |
| F44 | Pengumuman darurat | T | 06, 07 |

Jika masuk pilot, pilih **Dipilih** di L lalu isi pemilik dan bukti keputusan di O–P. Jika ditunda, pilih **Ditunda** lalu isi M–Q termasuk dampak dan tanggal tinjau. Penundaan perlu ditinjau ulang saat jatuh tempo. Kewajiban menjaga hak akses, integritas kas, perlindungan data, legalitas dan keselamatan layanan aktif tetap berlaku di semua tahap.

### Batas pemeriksaan file

Kriteria setiap ID dicocokkan ke Markdown dan teks PDF. Struktur, isian awal dan hasil rumus diperiksa pada berkas Excel yang diekspor. Simulasi memakai salinan data sintetis terpisah. Di Excel yang dipakai pengurus, periksa kembali pengurutan seluruh tabel UI UX, penambahan baris dalam tabel, rumus hasil dan validasi sel sebelum menandatangani. Gunakan berkas induk sebagai pembanding. Verifikasi ini tidak menguji aplikasi.

### Catatan pelaksanaan dan review checklist

- [Checklist review V48–V53](../../outputs/01a29484-7046-77d1-83cd-6409868dbb19/Checklist-SIAP-APII-R07-v48-v53-reviewed.xlsx) memperbaiki gate tahap yang sebelumnya terpengaruh oleh kebutuhan Tunda dari tahap lain. Workbook induk tetap diarsipkan.
- [Hasil audit V48–V53](12-audit-checklist-v48-v53.md) merangkum pemetaan, rumus, isu terbuka, skenario sintetis dan pengujian yang masih perlu dilakukan.
- [Review V54–V59](13-review-v54-v59.md) memuat profil beban lokal 20/5 selama 15 menit serta 100/25 dan 500/100 selama 60 detik; profil 500/100 melewati ambang p95 lokal 3 detik. Uji mandat sintetis lokal tersedia, sedangkan penerimaan nasional, portabilitas, estimasi, checklist mandat penuh dan validasi workbook/produksi tetap menunggu prasyarat.
- [V60: provisioning akun dan mandat](17-onboarding-akun-v60-proposal.md) menetapkan Google Sign-In terverifikasi sebagai bukti bootstrap identitas. Implementasi akun baru masih tertahan sampai Client ID, origin/redirect dan verifier server backend resmi tersedia; development tetap memakai akun demo.
- State model V60 sintetis lulus enam cek lifecycle melalui `npm run test:v60:onboarding`; uji ini tidak memverifikasi tanda tangan JWT Google atau integrasi aplikasi.
- Pemeriksaan responsif lanjutan di browser in-app menemukan tidak ada overflow pada publik di delapan lebar dan pada portal 320 px; drawer serta navigasi publik bekerja. Bukti dan batasnya ada di [V50](../../outputs/v50-in-app-responsive-2026-12-23.json); uji perangkat nyata dan peserta tetap belum dilakukan.
- Latihan pemulihan sintetis 40 sheet tersedia melalui `npm run test:synthetic:restore`; transaksi, kewenangan, counter nomor dan audit cocok, sesi lama dibuang. Ini bukan validasi backup atau workbook produksi.
- [Prototipe portabilitas V57](15-prototipe-portabilitas-v57.md) menguji delapan skenario ekspor-pemulihan sintetis. Ini membuktikan format dan rekonsiliasi lokal, bukan keluar dari penyedia produksi.
- [Template estimasi V58](16-template-estimasi-v58.md) menyiapkan paket kerja 13 tahap dan register bukti. Kolom waktu dan biaya kosong sampai inventaris terbaru, kapasitas tim dan sumber harga tersedia.
- [Prototipe lokal PostgreSQL S37](14-prototipe-postgres-s37.md) menguji transaksi, outbox audit, RLS, idempotensi dan pengiriman ulang dengan enam cek sintetis. Ini belum menutup S37 atau menjadi bukti kesiapan produksi.
- [Panduan sesi pilot pengurus](11-panduan-pilot-pengurus.md) menyiapkan latihan dan lembar catatan V47. Sesi manusia belum dilakukan.

### Bahan yang dipertahankan

[26 keputusan](01-keputusan-dan-lingkup.md) · [Jabatan dan tugas](02-tata-kelola-dan-tugas.md) · [Publikasi dan keuangan](03-website-dan-keuangan.md) · [Arsitektur](04-arsitektur-dan-data.md) · [Audit dan keamanan](05-audit-dan-perlindungan.md) · [18 diagram](06-diagram-dan-relasi-data.md) · [Layanan dan biaya](07-layanan-dan-biaya.md) · [Matriks](08-matriks-dan-pengujian.md) · [Roadmap dan keputusan](09-roadmap-dan-serah-terima.md)
