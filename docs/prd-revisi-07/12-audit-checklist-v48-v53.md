# Review checklist V48–V53

**Hasil audit lokal, baca saja.** Sumber: snapshot inspeksi workbook checklist R07 di workspace. Workbook induk tidak diubah. Perhitungan di bawah membedakan struktur/formula yang diperiksa dari hasil sesi, perangkat atau peserta yang belum diuji.

| V | Hasil | Bukti dan batas |
| --- | --- | --- |
| V48 • Cakupan kontrol | Lulus struktural | 57 kebutuhan K01–K57 masing-masing muncul di sekurangnya satu dari 234 ID uji unik. Jadwal memuat 419 pasangan uji–tahap dengan ID unik; riwayat memiliki 419 baris yang berpasangan. Ini memeriksa referensi, bukan membuktikan eksekusi kontrol. |
| V49 • Prioritas dan ketergantungan | Lulus struktur, penerimaan tertahan | Distribusi tepat Wajib 217, Tunda 15, Jangka panjang 2. Seluruh ID uji memiliki PIC, kriteria/bukti, kebutuhan, tahap, lingkup, modul, relasi desain–implementasi–verifikasi–penerimaan, prasyarat dan kelompok. Semua hasil masih “Belum diuji”. |
| V50 • Matriks perangkat | Belum diuji | Ada 80 pasangan perangkat dan 5 baris peserta; belum ada hasil lulus. Simulasi dapat menguji logika penahanan, tetapi tidak menggantikan perangkat nyata termasuk iOS. |
| V51 • Register temuan | Terbuka | AUD-01–AUD-04 masih Terbuka; tiga Tinggi dan satu Sedang. Kolom versi perbaikan, bukti uji ulang, peninjau dan tanggal tutup kosong. Jangan tandai tutup hanya dari build atau uji lokal umum. |
| V52 • Ringkasan kesiapan | Diperbaiki dan diuji skenario formula | Salinan review menghapus `E6>0` dari H11 karena E6 menghitung seluruh 17 kebutuhan Lingkup sah “Tahan” lintas tahap. H11 tetap menahan bukti wajib kosong/gagal. H12 dan tahap berikut tetap memakai hold temuan Tinggi/kritis, izin, bukti dan prasyarat tahap. Simulasi menunjukkan item Tunda di luar tahap memberi “Siap telaah” ketika semua gate terkait lulus; bukti kosong dan kegagalan wajib tetap “Tahan”; satu temuan Tinggi tetap “Tahan”. Workbook induk dipertahankan sebagai arsip. |
| V53 • Risiko kebutuhan wajib | Lulus pemetaan, penerimaan tertahan | S31–S38 masing-masing terhubung ke K01–K08, dengan skenario, dampak, PIC dan mitigasi tertulis. Semua hasil masih “Belum diuji”; mitigasi belum dapat dianggap tervalidasi. |

## Pemeriksaan formula dan cakupan

- Snapshot mencatat 19 lembar, 3.835 formula dan tidak menemukan nilai sel berisi `#REF!`, `#DIV/0!`, `#VALUE!`, `#NAME?`, `#N/A`, `#NUM!`, atau `#NULL!` pada area inspeksi.
- `Dashboard!H6` mengecek jumlah ID, jumlah prioritas wajib, jumlah pasangan, hasil, penanda lingkup, isu dan baris persetujuan. Saat ini hasilnya `Konsisten`.
- `Dashboard!H11:H23` menahan tahap saat hasil wajib belum tuntas/gagal dan saat isu tinggi/kritis belum tervalidasi. Salinan review sudah tidak memakai penanda global `E6>0` pada gate tahap 00.
- Ringkasan UI/UX memuat 80 perangkat dan 5 peserta, tetapi nilai kelulusan 0 dan status kelengkapan `Tahan`. Ini fail-closed dan tepat untuk bukti yang belum ada.
- Simulasi browser pada publik dan portal untuk lebar 320, 360, 375, 390, 414, 768, 1024, dan 1280 px tidak menemukan overflow horizontal dokumen pada ukuran yang terukur. Pada portal, lebar 320 px dilaporkan browser sebagai viewport efektif 430 px sehingga breakpoint paling sempit belum tervalidasi. Ini bukti pendahuluan saja, bukan hasil V50; perangkat nyata, Safari/iOS, kombinasi browser, orientasi, zoom, keyboard dan aksesibilitas masih harus diperiksa.

## Langkah yang masih diperlukan

1. Jalankan lima sesi V47, lalu isi hasil per perangkat di V50 dan riwayat checklist.
2. Isi bukti perbaikan AUD-01–04 dan minta peninjau independen memutuskan penutupan V51.
3. Uji skenario mitigasi S31–S38 pada tahap terkait sebelum menyatakan V53 lulus penuh.

Hasil ini tidak memberi izin untuk migrasi, data nyata, layanan eksternal, DNS atau rilis.

## Bukti regresi lokal tambahan

Suite lokal saat ini memuat 44 E2E dan seluruhnya lulus. Ini memberi bukti implementasi tambahan untuk beberapa risiko, tetapi tidak mengisi hasil workbook sebagai lulus dan tidak menggantikan penguji independen.

| Temuan/risiko | Bukti otomatis yang tersedia | Batas bukti yang tersisa |
| --- | --- | --- |
| AUD-01 | E2E-22 mencoba ulang intent donasi identik, memastikan ID dan voucher tetap sama, menolak isi berbeda pada referensi sama, lalu memeriksa saldo hanya bertambah satu kali setelah verifikasi. | Belum ada penilaian Bendahara dan penguji independen pada bukti awal/perbaikan. |
| AUD-02 | E2E-25 menonaktifkan program setelah skenario dimulai dan memastikan intent ditolak tanpa membuat baris donasi umum. | Belum menguji komunikasi kepada donatur yang sudah telanjur membayar melalui kanal nyata. |
| AUD-03 | E2E-25 memeriksa batas urutan 999, 1000, 1001; E2E-9 menjalankan lima persetujuan cepat dan memastikan nomor surat berbeda. | Belum menguji angka 1 dalam seri yang sama bersama rentang itu atau dua operator pada layanan produksi. |
| AUD-04 | E2E-25 membuat 101 berita sebelum agenda dan memeriksa agenda tenant lokal tetap muncul, urutan tanggal, serta tiadanya pengganti DPP. | Belum ada pemeriksaan Humas terhadap daftar dan URL publik lintas browser/perangkat. |

### Cakupan teknis S31–S38

| Risiko | Bukti lokal terkait | Penilaian |
| --- | --- | --- |
| S31 • Impor tenant kosong/tertukar | E2E-1A menolak schema lama/tidak cocok sebelum mutasi; E2E-5 membuktikan penolakan lintas tenant; E2E-22 kini memastikan baris dengan ID tenant sumber kosong/berbeda masuk peninjauan dan `writes_performed` tetap 0. | Lulus untuk pratinjau sintetis. Migrasi nyata tetap tertahan sampai workbook operasional terbaru tersedia, dipetakan kepemilikannya dan disetujui. |
| S32 • Host asing/subdomain lama | E2E-29 menguji alias slug lama tetap menuju tenant stabil dan alias tidak dapat direbut tenant lain. Guard publik kini menahan host asing/subdomain yang tidak dikenal, tidak memakai fallback DPP, dan tidak memuat data tenant; diverifikasi di browser dengan `unknown.localhost` sementara `localhost` tetap berfungsi. | Mitigasi lokal terverifikasi. DNS, cache CDN/PWA lintas host, host produksi, pemulihan subdomain pensiun dan pemeriksaan nyata masih terbuka. |
| S33 • Pendaftaran cakupan ganda | E2E-39 mengirim dua permohonan tenant sintetis bersamaan dari sesi admin terpisah; tepat satu berhasil dan satu ditolak, dengan satu baris tenant tersimpan. | Lulus simulasi lokal GAS VM; belum menguji kontensi Apps Script nyata atau permohonan cakupan yurisdiksi dari beberapa orang. |
| S34 • Sesi dicabut saat formulir publik terbuka | E2E-39 membuka alur kerja dengan sesi pengurus, mencabut sesi, memastikan kirim mutasi ditolak `AUTH_EXPIRED` tanpa membuat record, dan menguji informasi publik tetap tersedia. | Lulus simulasi lokal API; belum menjalankan interaksi browser nyata, perangkat bersama, atau kondisi jaringan/cache pada tab yang sudah terbuka. |
| S35 • Keputusan menjadi usang | E2E-34 menguji perubahan versi surat. Uji regional menolak versi lama, aktivasi langsung dan penghapusan. Draf DPW memerlukan keputusan terpisah untuk portal dan situs. | Lulus simulasi lokal. O01 dan O03 serta uji serentak pada backend sasaran masih diperlukan. |
| S36 • Modul terkunci diubah | E2E-26 menguji seluruh katalog modul bersama: DPP menonaktifkan semua modul, lalu Humas mencoba membuka masing-masing modul satu per satu. Setiap percobaan ditolak dengan `FEATURE_LOCKED_BY_DPP`; tes juga memastikan draft DPW yang sebelumnya diterima tidak berubah. | Lulus di GAS VM untuk kontrol server seluruh katalog dan perlindungan draft. Belum menguji backend Apps Script nyata, seluruh peran portal, atau tampilan publik lintas perangkat; V53 tetap tertahan oleh bukti lapangan dan S37. |
| S37 • Jejak keputusan diubah/hilang | Suite Superadmin memeriksa baris audit dan aksi override; E2E-34 menguji stale/self-approval. Penelusuran urutan mutasi menemukan contoh persetujuan kas yang memperbarui `Sheet_Keuangan` sebelum `logAudit()`, sementara `logAudit()` sendiri menangkap kegagalan dan tetap kembali normal. Pengaturan menulis `Sheet_Settings_Audit` dan `Sheet_Settings` sebagai operasi terpisah. Prototipe PGlite lokal lulus 6 cek transaksi, RLS, idempotensi dan antrean audit sintetis. | **Terbuka, blocker keamanan produksi.** Google Sheets tidak tahan-perubahan terhadap pemilik/editor dan beberapa efek bisnis dapat tersimpan tanpa jejak atau sebagian saja. PGlite tertanam di proses yang sama dan dua instansinya bukan batas keamanan independen. Perlu backend transaksional serta tujuan audit independen yang benar-benar terpisah, dengan retensi terlindungi, alarm dan uji pulih. Jangan ubah helper menjadi sekadar melempar error karena respons gagal setelah efek bisnis tersimpan bisa memicu pengulangan. |
| S38 • Tema salah setelah pergantian mandat | E2E-40 menerbitkan tema DPP dan DPW, menolak logo/kontras tidak aman, memastikan pencabutan logo DPW aktif ditolak, mengganti referensi pada kunci tenant `TENANT:<id>:` lalu memprivatkan logo lama, dan reset DPW ke fallback DPP tanpa mengubah identitas DPP. Test 16 memeriksa layout terpisah. | Parsial: alur reset dan referensi Drive lulus di GAS VM; belum menguji pergantian mandat penuh atau kontras hasil render lintas perangkat. Pencabutan Drive aktual belum dilakukan. |

V51 tetap Terbuka sampai peninjau independen memeriksa artefak dan mengisi versi, bukti uji ulang, nama peninjau serta tanggal. V53 tetap belum lulus penuh karena baris yang berstatus parsial memerlukan regresi terarah atau bukti lapangan; S37 merupakan blocker arsitektur dan keamanan yang tidak dapat ditutup oleh simulasi GAS. Status workbook tidak diubah.

**Pemeriksaan responsif browser in-app lanjutan V50** • Situs publik diuji pada lebar 320, 360, 375, 390, 414, 768, 1024 dan 1280 px; tidak ditemukan overflow horizontal. Menu publik terbuka pada 320 px dan tautan Tentang APII berpindah ke rute yang benar. Portal diuji pada 320 px: tidak overflow dan drawer menampilkan ruang kerja Superadmin. Tidak ada galat konsol pada dua tab. Ukuran portal lainnya tidak diklaim karena override viewport tidak konsisten diterapkan pada tab itu. Bukti ini hanya simulasi satu engine browser; V50 tetap menunggu perangkat fisik, Safari/iOS, orientasi/zoom, aksesibilitas dan sesi peserta.

**Tindak lanjut regresi header portal (320 px)** • Ditemukan chip status simpan menutupi area tombol drawer sehingga klik tidak mencapai tombol. Pada lebar di bawah 640 px status kini dipindahkan ke pola visually-hidden dengan `role=status` dan `aria-live=polite`, dan stylesheet diberi versi cache baru. Uji ulang in-app pada 320 px memastikan hit-test tombol drawer benar saat tertutup, klik membuka drawer (`aria-expanded=true`), dokumen tidak melampaui viewport, dan indikator status tetap memiliki teks/atribut live region di DOM. Perubahan ini hanya memverifikasi breakpoint 320 px; jangan mengekstrapolasi ke perangkat nyata atau menandai V50 selesai.
