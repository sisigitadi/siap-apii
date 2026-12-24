# Matriks dan pengujian

## Dari keputusan ke bukti penerimaan

| Keputusan | Pokok keputusan | Kebutuhan terkait |
| --- | --- | --- |
| 1A | Satu portal nasional | K01, K03, K06, K18, K22, K29, K33 |
| 2A | Subdomain setiap DPW | K02, K10 |
| 3B | Persetujuan dalam sistem | K03, K04, K05, K15, K17 |
| 4C | Logo dan warna mandiri | K21 |
| 5C | Publikasi terkendali | K09, K10, K13, K27 |
| 6C | Intervensi terbatas | K06, K12, K15, K16, K18, K23, K30 |
| 7C | Pendanaan mandiri | K12, K14, K24, K26 |
| 8B | Jabodetabek tetap regional | K01, K11, K19 |
| 9C | Sakelar bertingkat | K04, K07, K30 |
| 10A | Pertahankan teknologi awal | K20, K24, K25, K28, K31, K32 |
| 11B | CMS modular | K08, K09, K17, K27 |
| 12A | Pengerjaan bertahap | K16, K20, K22, K28, K31, K32 |
| 13B | Persetujuan awal tema | K21 |
| 14B | Tema di dua antarmuka | K21 |

**Cara membaca** • K14 adalah kebutuhan kas mandiri. U14 adalah pengujian penerimaannya. Kolom D mengarah ke nomor diagram di bab 06. Kolom tahap mengacu pada bab 09. Rincian aturan ada pada bab 02–05 dan rancangan hosting di bab 07.

**Prioritas** • W wajib, T prioritas tinggi, L persiapan lanjutan. Pada Pengujian, 161 pemeriksaan wajib berlaku sesuai tahap, termasuk kontrol keselamatan. Ada 46 kebutuhan wajib pada Kebutuhan. Dibandingkan Draf 01, kas mandiri dan serah terima dinaikkan menjadi wajib untuk pilot karena terkait keselamatan dana dan akses.

> **177 pemeriksaan** • 57 uji kebutuhan, 38 skenario risiko, 58 verifikasi hasil review, 4 uji ulang audit, 10 kontrol UX dan 10 kontrol keamanan serta penguatan sistem. Semua berstatus Belum diuji untuk Revisi 06.

## K01–K07  •  Wilayah dan kewenangan

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K01 W | **Multiwilayah** • Tim data | 02 | 01, 05 | Setiap rekaman milik satu unit yang sah. Data ambigu dikarantina. |
| K02 W | **Subdomain otomatis** • Infrastruktur | 08 | 01 | Alamat aktif tepat, alamat asing ditolak. Tidak ada salinan kode per DPW. |
| K03 W | **Jaringan Wilayah** • Sekretariat DPP | 03 | 02, 16 | Daftar, rincian dan riwayat sesuai peran. Pengajuan ganda tertahan. |
| K04 W | **Situs dan portal terpisah** • Superadmin | 04 | 02, 03 | Portal dapat disiapkan saat situs mati. Pembekuan mencabut sesi. |
| K05 W | **Persetujuan DPW** • Pimpinan DPP | 03, 04 | 02, 16 | Versi ditolak atau kedaluwarsa tidak dapat diaktifkan. Pengaju berbeda dari penyetuju. |
| K06 W | **Pemisahan akses** • Tim keamanan | 02, 10 | 01, 05, 16 | Uji tanpa mandat, satu dan beberapa mandat. Tolak pintasan DPP atau DPW tanpa hak. Uji baca, ubah, berkas dan ekspor di tiga wilayah. |
| K07 W | **Sakelar bertingkat** • Admin wilayah | 04 | 03 | Larangan DPP berlaku di menu, URL dan server. Uji semua pasangan sakelar pada bab 03. |

**Uji U01–U07** • Catat hasil per ID beserta versi, lingkungan, penguji, tanggal dan bukti. Jika gagal, tautkan catatan perbaikan dan uji ulang pada versi berikutnya.

## K08–K14  •  Publikasi dan keuangan

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K08 W | **Editor modular** • Editor DPW | 06 | 04, 18 | Atur 34 modul, simpan draf, pratinjau, jadwalkan dan pulihkan. Bagian terkunci aman. |
| K09 W | **Media dan agenda** • Humas | 07 | 04, 18 | Ganti foto, uji zona waktu, batas daftar dan RSVP kursi terakhir. Peserta hanya terlihat petugas sah. |
| K10 W | **Tautan dan SEO** • Tim web | 08 | 01, 04, 18 | Dari Manajemen Tautan buat kode otomatis dan pilihan untuk berita, agenda serta dua donasi, dua QRIS dan dua rekening per wilayah. Uji URL asli, domain utama, pratinjau aman, salin, bagikan, QR tautan dan statistik klik. |
| K11 W | **Yurisdiksi** • Sekretariat DPP | 03 | 02, 05 | Benturan cakupan ditahan. DPW_JABO dan data historis tidak berubah. |
| K12 T | **Pengawasan nasional** • Pengawas | 09 | 06, 08 | Periode, sumber dan kelengkapan terlihat. Belum melapor berbeda dari saldo nol. |
| K13 T | **Publikasi serentak** • Humas DPP | 07 | 04 | Ulangi tujuan yang gagal saja. Tarik dari semua situs termasuk daftar dan cache terkendali. |
| K14 W | **Kas mandiri** • Bendahara DPW | 09, 11 | 06, 08, 17 | Bendahara mengajukan dan Ketua yang berbeda mengesahkan rekening lokal. Editor tautan tidak dapat mengubah penerima atau menerbitkan tujuan belum sah. Penerimaan dan belanja mandiri. Empat kantong cocok. |

**Uji U08–U14** • Catat hasil per ID beserta versi, lingkungan, penguji, tanggal dan bukti. Jika gagal, tautkan catatan perbaikan dan uji ulang pada versi berikutnya.

## K15–K21  •  Pengawasan dan pertumbuhan

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K15 W | **Bekukan dan pulihkan** • Superadmin | 04, 10 | 02, 03 | Pemulihan perlu persetujuan baru. Sesi lama tetap ditolak setelah pembukaan. |
| K16 W | **Jejak audit** • Pengawas | 02, 10 | 05, 10 | Alasan, versi, waktu, pelaku nyata dan hasil tercatat. Audit gagal menahan keputusan. |
| K17 T | **Templat wilayah** • Admin pusat | 03 | 02 | Wilayah baru hanya menerima struktur. Tanpa akun, rekening, berkas atau jurnal wilayah asal. |
| K18 W | **Rangkap dan masa jabatan** • Sekretaris | 03, 11 | 09, 16 | Dua mandat sah pada satu akun. Tolak aktivasi tanpa keputusan. Cabut satu mandat, alihkan tugasnya dan pertahankan mandat lain serta riwayat. |
| K19 L | **Struktur DPD/DPC** • Tim data | 02, 12 | 05 | Relasi induk dan anak dapat disimulasikan tanpa membuka unit nyata. |
| K20 L | **Kapasitas nasional** • Infrastruktur | 10, 12 | 01 | Bandingkan profil pilot, pertumbuhan dan nasional. Catat p95, galat, integritas, kuota, biaya dan syarat ekspansi. Tahan bila sasaran belum terbukti. |
| K21 W | **Logo dan tema** • Humas DPW | 05 | 02, 04 | Tema awal disetujui, kontras lolos di dua antarmuka. Cetakan nasional tetap. Uji pemulihan. |

**Uji U15–U21** • Catat hasil per ID beserta versi, lingkungan, penguji, tanggal dan bukti. Jika gagal, tautkan catatan perbaikan dan uji ulang pada versi berikutnya.

## K22–K27  •  Operasi harian dan integritas

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K22 W | **Tugas sesuai jabatan** • Ketua Divisi | 03, 09, 11 | 07 | Tiga prioritas dan satu tambahan pengurus harian sesuai mandat. Lulus latihan ponsel bab 09. |
| K23 W | **Pelimpahan sementara** • Sekretaris | 03, 11 | 09, 16 | Cabut akses otomatis pada akhir mandat. Tangani tugas tersisa dan cegah persetujuan sendiri. |
| K24 W | **Kiriman tidak ganda** • Tim layanan | 00, 10 | 10 | Pengulangan identik punya satu hasil. Perubahan isi dengan referensi sama ditolak. |
| K25 W | **Nomor unik** • Sekretaris | 00, 10 | 05 | Lewati batas tiga dan empat digit secara serentak. Nomor lama dan pencarian tetap valid. |
| K26 W | **Rekonsiliasi otomatis** • Bendahara | 09, 10 | 08, 17 | Selisih menjadi tugas. Laporan akhir ditahan. Transfer antarunit tidak menggandakan pendapatan. |
| K27 W | **Versi perubahan** • Tim layanan | 02, 06, 10 | 04, 05, 18 | Dua editor membuka versi sama. Perubahan kedua perlu perbandingan dan persetujuan ulang bila material. |

**Uji U22–U27** • Catat hasil per ID beserta versi, lingkungan, penguji, tanggal dan bukti. Jika gagal, tautkan catatan perbaikan dan uji ulang pada versi berikutnya.

## K28–K33  •  Pemulihan dan bantuan

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K28 W | **Pemulihan operasi** • Tim layanan | 00, 10 | 10 | Hentikan proses sesudah satu langkah. Lanjutkan tanpa baris yatim atau efek ganda. |
| K29 T | **Pengingat** • Ketua Divisi | 09, 11 | 07 | Gabungkan pengingat, eskalasi saat terlambat dan hentikan saat selesai. Pratinjau aman. |
| K30 W | **Perlindungan data** • Tim keamanan | 02, 10 | 03, 05 | Periksa enam kelas data, unggah, unduh, pencabutan hak, retensi, log dan pratinjau. |
| K31 W | **Cadangan wilayah** • Tim data | 10 | 05, 10 | Pulihkan satu DPW sesuai sasaran bab 05. Data wilayah pembanding identik. |
| K32 W | **Kesehatan layanan** • Admin teknis | 09, 10 | 01, 10 | Gangguan kuota, antrean, publikasi dan cadangan memicu peringatan yang bisa ditindaklanjuti. |
| K33 T | **Pusat Bantuan** • Sekretariat | 09, 11 | 07 | Pengurus menyelesaikan kendala dari petunjuk singkat atau mendapat nomor bantuan tanpa membocorkan isi kasus. |

**Uji U28–U33** • Catat hasil per ID beserta versi, lingkungan, penguji, tanggal dan bukti. Jika gagal, tautkan catatan perbaikan dan uji ulang pada versi berikutnya.

## Risiko akses dan penerbitan

| Uji | Kaitan | Pemicu | Mitigasi dan bukti yang dicari |
| --- | --- | --- | --- |
| S01 | K06 | Akun berganti wilayah saat dua tab terbuka | Tolak konteks lama dan gabungan hak. Bersihkan tampilan, periksa pemilik saat simpan dan catat jabatan serta wilayah aktif. |
| S02 | K07 | Konfigurasi gagal dibaca atau tautan lama masih aktif | Tutup layanan terkait dan tampilkan alasan. Jangan menerima unggahan. |
| S03 | K11 | Provinsi baru beririsan dengan Jabodetabek | Tahan aktivasi sampai keputusan bertanggal. Pastikan arsip tidak berpindah. |
| S04 | K15 | Situs dibekukan saat perangkat memakai cache | Hapus salinan terkendali, tolak akses baru dan sesi lama. Uji setelah aktif kembali. |
| S05 | K18, K23 | Pengurus berganti jabatan, memakai pelimpahan atau mandat kedaluwarsa untuk mengesahkan usulannya sendiri | Tolak berdasarkan identitas orang dan masa mandat. Catat alasan dan teruskan ke orang lain yang sah. |
| S06 | K27 | Dua editor menyimpan atau penarikan mendahului jadwal | Periksa versi. Lindungi revisi baru dan jangan terbitkan ulang konten yang ditarik. |

Uji dengan kombinasi akun DPP, Jabodetabek dan wilayah pembanding. Sertakan keadaan tanpa sesi, mandat terbatas dan akun yang baru dicabut.

## Risiko transaksi dan kapasitas acara

| Uji | Kaitan | Pemicu | Mitigasi dan bukti yang dicari |
| --- | --- | --- | --- |
| S07 | K09 | Dua orang memesan kursi terakhir dari dua situs | Kunci kuota penyelenggara. Hanya satu peserta diterima. |
| S08 | K13 | Distribusi sebagian gagal atau draf masuk daftar | Ulangi tujuan gagal. Periksa izin pada detail, pencarian, metadata dan cache. |
| S09 | K14 | Rekening atau QRIS diperbarui atau ditutup saat tautan beredar | Hentikan konfirmasi versi lama. Jeda, aktifkan ulang dan kedaluwarsakan kode tanpa menutup URL utama. Penutupan tujuan menghentikan semua jalur pembayaran tanpa mengalihkan dana. |
| S10 | K26 | Transfer dihitung dua kali atau bukti tidak cocok | Pasangkan sisi transfer. Tahan laporan, buat tugas dan periksa ulang setelah koreksi. |
| S11 | K24 | Jawaban hilang dan pengguna mengetuk dua kali | Gunakan referensi semula. Pastikan satu rekaman, satu tanda terima dan satu efek. |
| S12 | K28 | Penulisan jurnal berhasil tetapi audit gagal | Tahan status akhir. Periksa langkah yang tersimpan sebelum pemulihan. |

Bandingkan kondisi sebelum dan sesudah tiap percobaan. Gunakan transaksi simulasi. Selisih satu rupiah atau data peserta ganda memerlukan penyelidikan.

## Risiko operasi dan kontinuitas

| Uji | Kaitan | Pemicu | Mitigasi dan bukti yang dicari |
| --- | --- | --- | --- |
| S13 | K25 | Nomor melewati lebar lama atau dua petugas mencetak | Pertahankan seluruh digit, cek keunikan dalam seri dan uji pencarian arsip. |
| S14 | K30 | Berkas pribadi terbuka atau isi kasus muncul di log | Tolak unduhan tanpa mandat. Tinjau cache, log, ekspor dan notifikasi tersamarkan. |
| S15 | K31 | Cadangan rusak atau pemulihan menimpa DPW lain | Validasi salinan terpisah dan cocokkan wilayah pembanding sebelum membuka akses. |
| S16 | K32 | Kuota habis atau antrean tidak diperbarui | Peringatkan admin, tampilkan waktu data terakhir dan jangan melaporkan sukses palsu. |
| S17 | K22 | Pengurus sibuk menerima banyak pekerjaan | Tiga prioritas terbaca. Tugas lain dapat ditemukan dan kendala sampai ke atasan. |
| S18 | K10, K20 | Kode bertabrakan dengan rute utama, kode wilayah lain atau layanan tautan gagal | Uji HTTPS, beban, rute lama dan prioritas halaman resmi. Tolak kode terlarang, ganda serentak, URL luar serta awalan DPW lain. URL asli tetap bisa dibuka saat pemendek gagal. Tunda pilihan hosting tanpa bukti. |

Catat waktu pemulihan, hasil per perangkat dan dampak pada wilayah lain. Pengujian yang terhambat tetap terbuka sampai bukti lengkap.

## Cara menjalankan checklist

**Sebelum memulai** • Gunakan data sintetis. Bedakan penguji dari pelaksana perbaikan. Tetapkan versi, lingkungan, hak akun dan kondisi awal. Jalankan AUD-01 sampai AUD-04 sebelum dan sesudah perubahan. Simpan dua bukti terpisah.

| Uji ulang | Kebutuhan | Pemeriksa | Tahap |
| --- | --- | --- | --- |
| AUD-01 | K24, K26 | Bendahara | 00, 10 |
| AUD-02 | K14, K30 | Bendahara | 00, 10 |
| AUD-03 | K25 | Sekretaris dan Bendahara | 00, 10 |
| AUD-04 | K09, K10 | Humas | 00, 10 |

### Hasil yang boleh dipilih

- **Belum diuji** berlaku saat belum ada percobaan pada versi sasaran.
- **Dalam uji** berarti percobaan sudah berjalan dan bukti belum lengkap.
- **Terhambat** memerlukan alasan, pemilik kendala dan jadwal pemeriksaan berikutnya.
- **Gagal** memerlukan kondisi pemicu, dampak, hasil aktual, ID perbaikan dan uji ulang.
- **Lulus** memerlukan hasil yang sesuai kriteria dan bukti tersamarkan yang dapat diperiksa ulang.

### Menutup satu tahap

Penguji mencocokkan ID dengan daftar kebutuhan dan risiko. Pemilik proses meninjau hasil serta dampak kepada pengurus. Rekam keputusan lanjut atau tahan dan alasannya. Simpan salinan checklist per putaran agar bukti sebelumnya tidak ditimpa.

> Seluruh kebutuhan wajib untuk lingkup tahap dan pemeriksaan keselamatan terkait harus lulus. Fitur lanjutan yang ditunda memerlukan catatan pemilik, alasan, dampak dan tanggal tinjauan berikutnya.

## Kepatuhan wajib sebelum rilis

**Berlaku pada setiap tahap 00–12.** Seluruh K01–K57 tunduk pada aturan ini. Cakupan meliputi website publik, portal pengurus, semua tema DPP dan DPW, 34 modul, alur lintas sistem, API, data, penyimpanan, hosting dan pemulihan. Perubahan konten atau konfigurasi yang memengaruhi fungsi juga harus diperiksa.

### Siapa melakukan apa

1. **Sebelum perubahan**, pemilik fitur mencatat tugas pengguna yang terdampak, peran, perangkat, data, risiko dan kontrol UX serta SEC yang relevan. Untuk perubahan tampilan, siapkan rancangan ponsel, tablet dan desktop beserta keadaan gagal.
2. **Sebelum digabung**, pelaksana melampirkan hasil pemeriksaan otomatis yang relevan dan bukti manual. Peninjau independen memeriksa perubahan, batas akses serta jalur pemulihan. Kegagalan wajib menghentikan penggabungan.
3. **Sebelum pilot dan rilis**, penguji menjalankan seluruh matriks pada kandidat yang sama. Pemilik proses menguji alur penuh. Penanggung jawab keamanan menilai bukti perlindungan dan pemulihan. Catat nama, versi, tanggal dan keputusan lanjut atau tahan.
4. **Setelah rilis berizin**, pantau error, keluhan perangkat, akses, kuota dan rekonsiliasi. Isolasi layanan bila ada risiko data atau dana. Ulangi kontrol terdampak setelah perubahan dan sebelum pembukaan kembali.

### Kapan harus berhenti

Tahan tahap atau rilis jika kontrol wajib yang berlaku belum lulus, bukti tidak tersedia, tugas utama terhalang, atau ada temuan kritis maupun tinggi terbuka. Satu kegagalan pada perangkat yang didukung tidak boleh ditutupi oleh nilai rata-rata. Pengujian yang belum dapat dilakukan berstatus Terhambat.

> **Aturan lingkup** • Catat alasan dan peninjau bila suatu pemeriksaan tidak berkaitan dengan perubahan terbatas. Semua 20 kelompok kontrol harus dievaluasi kembali untuk kandidat rilis penuh. Persetujuan dokumen tidak menyatakan sistem telah lulus.

## Matriks perangkat dan bukti uji

**Desain mengikuti ruang yang tersedia.** Semua tugas yang diizinkan tetap dapat diselesaikan saat layar berubah ukuran. Susunan, jumlah kolom dan cara membuka menu boleh menyesuaikan. Uji lebar antara titik acuan serta tepat sebelum dan sesudah peralihan tata letak.

| Kelompok | Lebar acuan dalam piksel CSS | Lingkungan minimum |
|---|---|---|
| Ponsel | 320, 360, 390, 430 | Chrome Android dan Safari iOS. Sertakan ponsel Android berspesifikasi terbatas. |
| Tablet dan layar lipat | 600, 768, 820, 1024 | Android dan Safari iPadOS. Periksa rotasi, lipatan dan layar terbagi. |
| Laptop dan desktop | 1280, 1366, 1440, 1920 | Chrome, Edge dan Firefox di Windows serta Safari di macOS. Uji tinggi 720 piksel. |
| Layar lebar | 2560 dan lebih lebar | Batasi lebar bacaan. Tabel dan kontrol tetap terhubung secara visual. |

Gunakan versi stabil terbaru dan satu versi utama sebelumnya yang masih mendapat pembaruan keamanan. Uji tegak dan mendatar bila didukung. Lengkapi simulasi lebar dengan perangkat fisik Android, iPhone, tablet dan komputer. Catat keterbatasan simulasi. Tinjau dukungan saat versi peramban atau pola penggunaan berubah.

### Bukti yang disimpan

- Jalankan navigasi, berita, agenda, RSVP, KTA dan konfirmasi donasi dengan data uji. Di portal, periksa login, Tugas Saya, editor, unggah, sakelar, persetujuan serta laporan. Ulangi pada DPP dan DPW dengan peran yang sesuai.
- Sertakan TalkBack dengan Chrome Android, VoiceOver dengan Safari iOS dan NVDA dengan Firefox Windows. Uji keyboard, sentuhan dan mouse.
- Pada kolom Lingkungan tulis perangkat, sistem operasi, peramban, versi, lebar, orientasi dan jaringan. Tautkan bukti per kombinasi melalui kolom Bukti uji. Gunakan data sintetis dan samarkan identitas.

## Tata letak dan interaksi

### UX01  •  Tata letak responsif

Semua lebar pada matriks bebas tumpang tindih, pemotongan dan gulir horizontal halaman. Uji teks panjang, logo DPW, gambar kosong, dan lebar di sekitar tiap perubahan tata letak.

### UX02  •  Rotasi dan ukuran dinamis

Putar perangkat, buka layar lipat, ubah ukuran jendela dan gunakan dua aplikasi berdampingan. Fokus, pilihan, isian, posisi kerja dan identitas wilayah tetap benar.

### UX03  •  Navigasi dan dialog

Tab aktif, alamat, tombol kembali dan menu ponsel konsisten. Dialog dapat digulir serta ditutup. Header, bilah bawah, area kamera dan papan ketik layar tidak menutup fokus atau tombol.

### UX04  •  Tabel dan laporan

Tabel lebar memakai tampilan ringkas atau gulir di dalam tabel berlabel. Judul kolom, nominal, wilayah, filter, total dan tindakan tetap dapat diakses. Periksa cetak serta PDF tanpa kolom hilang.

### UX05  •  Sentuhan dan formulir

Area sentuh tombol dan kontrol minimal 44 × 44 piksel CSS. Sediakan pilihan selain menyeret dan mengarahkan mouse. Kamera, pemilih berkas, validasi, koreksi dan pembatalan dapat dipakai lewat ponsel.

**Contoh pemeriksaan** • Bendahara membuka persetujuan pada ponsel sambil mengisi catatan. Saat papan ketik muncul, nominal, tujuan dan tombol batal tetap dapat dijangkau. Pada desktop, rincian yang sama terlihat tanpa bergantung pada gerakan mouse.

> **Bukti minimum** • Bandingkan tangkapan tampilan ponsel, tablet dan desktop serta rekaman singkat interaksi paling berisiko. Catat perbedaan dari rancangan dan hasil uji ulang.

## Aksesibilitas dan keandalan

### UX06  •  Keyboard dan fokus

Selesaikan alur hanya dengan keyboard. Urutan fokus logis dan selalu terlihat. Dialog menahan fokus selama aktif, menyediakan cara keluar dan mengembalikan fokus ke pemicu.

### UX07  •  Pembaca layar

Judul, label, nama tombol, alternatif gambar, pesan kesalahan dan status kiriman terbaca. Uji satu alur publik dan satu alur pengurus dari awal sampai akhir dengan setiap pembaca layar pada matriks.

### UX08  •  Kontras dan pembesaran

Uji setiap tema. Rasio kontras teks biasa minimal 4,5 banding 1, teks besar dan komponen penting 3 banding 1. Teks 200% dan zoom 400% dari lebar 1280 piksel CSS tetap dapat digunakan.

### UX09  •  Umpan balik dan bantuan

Uji keadaan memuat, kosong, dibatasi, gagal, sukses dan sesi habis. Hormati pilihan kurangi gerakan. Uji Google Sign-In dan username serta kata sandi di ponsel dan desktop, termasuk pembatalan, tempel, pengelola sandi dan bantuan.

### UX10  •  Koneksi dan kinerja

Pada ponsel terbatas dan jaringan lambat, periksa muatan pertama dan ulang. Penuhi ambang bab 09 dalam uji beban. Putus dan sambungkan jaringan saat mengirim. Satu tanda terima, tanpa data ganda.

**Acuan penerimaan** • Target internal adalah [WCAG 2.2 tingkat AA](https://www.w3.org/TR/WCAG22/) untuk halaman dan proses lengkap. Peta serta tabel yang memerlukan dua dimensi dapat digulir dalam wadah sendiri. Ukuran kontrol 44 × 44 merupakan ketentuan internal APII.

> Cocokkan seluruh kriteria A dan AA yang berlaku dengan bukti. Simpan daftar kriteria beserta hasilnya. Sepuluh pemeriksaan UX merangkum pekerjaan dan belum cukup untuk menyatakan kesesuaian penuh.

## Akses, transaksi dan privasi

### SEC01  •  Akun dan sesi

Kedua cara masuk mengarah ke orang dan mandat yang sama. Tolak Google yang belum tertaut dan mandat tidak aktif. Uji MFA akun istimewa, verifikasi ulang, batas percobaan, rotasi, kedaluwarsa serta pencabutan sesi. Larang token sesi di URL.

### SEC02  •  Batas wilayah dan peran

Periksa peran aktif, keputusan, wilayah, objek dan sakelar di server. Tolak penugasan sepihak oleh Superadmin, perubahan versi tanpa persetujuan, gabungan hak antarjabatan dan akses lintas wilayah tanpa mandat pada API, berkas serta ekspor.

### SEC03  •  Integritas transaksi

Cocokkan penerima, rekening, nominal dan versi sebelum pengesahan dua pihak. Tolak persetujuan sendiri. Uji kirim ulang, nomor unik, kuota terakhir, jurnal parsial dan rekonsiliasi hingga rupiah.

### SEC04  •  Masukan dan media

Batasi struktur, ukuran, tipe dan isi di server. Sanitasi editor, amankan tampilan dan ekspor. Lampiran privat tetap terpisah dari media publik. Karantina berkas meragukan dan cegah unggahan tanpa layanan aktif.

### SEC05  •  Privasi dan cache

Periksa enam kelas data. Tidak ada token, identitas sensitif atau kasus dalam log, notifikasi dan cache bersama. Uji pencabutan berkas, retensi, penarikan konten dan logout pada perangkat bersama.

**Acuan verifikasi** • Gunakan [OWASP ASVS 5.0.0](https://owasp.org/www-project-application-security-verification-standard/) tingkat 2 sebagai sasaran internal. Petakan persyaratan yang berlaku ke komponen, ID kontrol, bukti, hasil dan peninjau. Periksa [pengelolaan sesi](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) pada perangkat bersama.

> **Bukti minimum** • Rekam hasil akses yang diizinkan dan ditolak, perubahan status sebelum dan sesudah, serta jejak audit tersamarkan. Sertakan kasus pengguna biasa, pengurus wilayah lain dan pengganti yang masa tugasnya berakhir.

## Penguatan sistem dan operasi

### SEC06  •  Domain dan transport

Uji HTTPS dan sertifikat semua alamat resmi. Tolak host asing. Batasi asal lintas domain. Untuk cookie sesi gunakan Secure, HttpOnly, SameSite yang sesuai serta perlindungan CSRF. Hindari berbagi sesi antar-DPW.

### SEC07  •  Konfigurasi aman

Pertahankan akun demo selama pengembangan. Di produksi, tolak akun, sesi dan API demo. Matikan debug dan rute uji. Uji kebijakan sumber konten, penyematan, nosniff, perujuk dan HSTS setelah HTTPS siap. Batasi izin Drive dan Apps Script.

### SEC08  •  Integritas rilis

Pisahkan rahasia dan lingkungan. Tinjau perubahan serta dependensi terkunci, periksa kebocoran rahasia dan pembaruan keamanan. Cocokkan sumber, hasil build, konfigurasi, versi cache dan paket pemulihan.

### SEC09  •  Ketahanan dan audit

Uji batas per formulir dan wilayah, kuota bersama, tenggat respons dan pengulangan terbatas. Kegagalan audit menahan keputusan. Peringatan mencapai petugas dan catatan terlindung dari perubahan tanpa izin.

### SEC10  •  Insiden dan pemulihan

Latih isolasi, pencabutan akses, rotasi rahasia terdampak, pemulihan dan pembatalan rilis. Buktikan sasaran RPO dan RTO bab 05, kesesuaian jurnal dan tidak berubahnya wilayah lain.

**Acuan pengembangan** • Gunakan [NIST SSDF 1.1](https://csrc.nist.gov/pubs/sp/800/218/final) untuk proses rilis dan [panduan header OWASP](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html) untuk respons web. Dokumentasikan lapisan yang bertanggung jawab bila penyedia membatasi pengaturan. Kontrol pengganti harus diuji.

> **Bukti minimum** • Sertakan pemeriksaan konfigurasi terpasang di lingkungan uji, daftar versi, catatan perbaikan dependensi dan hasil latihan pemulihan. Temuan wajib memiliki pemilik, tingkat risiko, tenggat dan bukti pengujian ulang.

## Pemetaan keputusan D01–D12

| ID | Keputusan | Kebutuhan terkait | Bukti utama |
| --- | --- | --- | --- |
| D01 | Pengembangan gratis | K34, K35 | Catatan Rp0 dan pemisahan demo |
| D02 | Arah database | K40, K42 | Ekspor pulih dan simulasi konversi |
| D03 | Backend modular | K41, K56 | Kontrak API dan versi rilis |
| D04 | Transisi bertahap | K40, K41, K42 | Satu sumber dan rencana kembali |
| D05 | Keorganisasian | K43, K44, K45 | Mutasi, mandat dan pengalihan unit |
| D06 | Pembukuan | K46, K47, K48, K49 | Jurnal, periode, selisih dan aset |
| D07 | Layanan publik | K50, K51, K52, K53 | Hasil verifikasi dan status privat |
| D08 | Kemudahan kerja | K53, K54 | Latihan pengurus dan pencarian |
| D09 | Pusat kendali | K55 | Respons kuota tanpa tagihan |
| D10 | Perlindungan | K36, K37, K38, K39, K52 | Pemulihan, privasi dan pelaporan |
| D11 | Batas biaya | K34, K35, K55 | DP dan plafon terpisah |
| D12 | Tata kelola proyek | K36, K38, K56, K57 | Register aset, uji serah terima dan perubahan |

### Membaca daftar tambahan

D01–D12 adalah keputusan tambahan. Kolom **D** pada tabel kebutuhan tetap merujuk nomor diagram 01–15. Satu kebutuhan dapat mendukung beberapa keputusan. Sebagai contoh, K42 mendukung D02 dan D04, diuji melalui U42 serta S24 dan digambarkan pada diagram 12 dan 13.

Uji kebutuhan sesuai lingkup tahap. Lengkapi dengan skenario risiko, empat uji ulang audit dan kontrol lintas perangkat serta keamanan. Catat di lembar Pengujian. Gunakan lembar Keputusan untuk penelusuran dan lembar Persetujuan untuk mencatat kewenangan terpisah.

> Status awal seluruh uji adalah Belum diuji. Penundaan memerlukan alasan, pemilik dan tanggal tinjauan. Status penundaan tidak dapat dihitung sebagai kelulusan.

## K34–K39  •  Biaya dan perlindungan

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K34 W | **Batas biaya pra-DP** • Pemilik proyek | 01–12 | 11 | Rekap biaya tambahan Rp0. Tunjukkan penolakan aktivasi berbayar sebelum DP atau tanpa izin terpisah sesudah DP. |
| K35 W | **Lingkungan terpisah** • Admin teknis | 02, 10 | 11 | Pisahkan data, akun, URL dan rahasia. Demo tetap berfungsi saat pengembangan. Sesi demo tidak berlaku pada produksi. |
| K36 W | **Aset digital yayasan** • Sekretariat DPP | 01, 12 | 09 | Pemilik dan dua pengelola sah tercatat. Uji pergantian pengelola domain, kode, email, cadangan dan layanan tanpa akun pribadi lama. |
| K37 W | **Akses darurat** • Pengawas | 03, 10, 11 | 09, 16 | Simulasikan Superadmin tidak dapat dihubungi. Dua pihak berwenang memulihkan akses, mencabut sesi dan menutup mandat sementara. |
| K38 W | **Operasi saat gangguan** • Ketua wilayah | 09, 10, 11 | 10 | Putus layanan, catat satu kejadian manual dan cocokkan sesudah pulih. Satu bukti, satu hasil, tanpa persetujuan ganda. |
| K39 W | **Persetujuan dan privasi** • Petugas privasi | 02, 07, 10 | 15, 18 | Uji pembatasan tujuan, izin foto, pencabutan, koreksi, penghapusan terjadwal dan penahanan bukti. Riwayat keputusan tersamarkan. |

> Setiap bukti pemulihan menyebut titik waktu, operator, pemeriksa dan tindakan yang masih dibatasi. Jangan sertakan kunci atau data pribadi asli.

## K40–K45  •  Transisi dan organisasi

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K40 W | **Ekspor dan portabilitas** • Tim data | 02, 10, 12 | 11 | Pulihkan ekspor netral di salinan terpisah. Cocokkan ID, lampiran, hak akses, jumlah, nilai kas dan tautan. Tanpa rahasia. |
| K41 W | **Backend modular** • Arsitek sistem | 02, 10 | 11 | Ganti adaptor pada data uji. Portal dan publik lulus kontrak API lama. Satu penulis resmi per modul, tanpa ketergantungan frontend pada vendor. |
| K42 W | **Transisi PostgreSQL** • Tim data | 02, 10, 12 | 12, 13 | Simulasikan konversi dua kali dan pembatalan. Buktikan isolasi per wilayah, konsistensi jurnal dan tidak ada penulisan ganda. |
| K43 W | **Siklus anggota** • Sekretaris | 03, 11 | 12, 16 | Uji anggota ganda, koreksi domisili, mutasi, pemberhentian, wafat dan aktivasi kembali yang sah. NIA serta arsip tidak diduplikasi. |
| K44 W | **Periode kepengurusan** • Sekretariat DPP | 03, 11 | 09, 12, 16 | Siapkan periode berikut tanpa memberi hak dini. Saat efektif, alihkan tugas dan cabut mandat lama tanpa menghapus sejarah. |
| K45 W | **Perubahan wilayah** • Pimpinan DPP | 03, 12 | 02, 12 | Simulasikan pemekaran, penggabungan dan pembubaran. Cocokkan anggota, aset, arsip, URL serta keputusan saldo per tanggal berlaku. |

> Bandingkan keadaan sebelum dan sesudah pada DPP, Jabodetabek dan satu wilayah pembanding. Periksa juga skrip pengulangan serta hak pengguna lama.

## K46–K51  •  Keuangan dan verifikasi

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K46 W | **Jurnal berpasangan** • Bendahara | 09, 10 | 13, 17 | Tolak jurnal tak seimbang atau ganda. Buktikan debit sama dengan kredit per jurnal, kantong sesuai, dan pembalik tertaut. |
| K47 W | **Tutup buku** • Bendahara | 09, 11 | 08, 13, 17 | Uji tutup bulanan dan tahunan. Tolak ubah periode terkunci. Pembukaan ulang beralasan dan disahkan. Saldo awal cocok. |
| K48 W | **Pengecualian donasi** • Bendahara | 09, 10 | 08, 13, 17 | Simulasikan salah transfer, anonim, dana terikat dan pengembalian sebagian. Tahan anomali dan cegah pengembalian melebihi penerimaan sah. |
| K49 T | **Anggaran dan aset** • Bendahara | 09, 11 | 13 | Cocokkan rencana, revisi, realisasi dan selisih. Uji inventaris, peminjaman, pengalihan serta penghentian aset dengan berita acara. |
| K50 T | **Legalitas dan direktori** • Humas | 06, 07, 11 | 15 | Hanya dokumen publik tersamarkan dan pengurus yang diizinkan tampil. Mandat habis atau izin ditarik memperbarui seluruh tampilan. |
| K51 W | **Verifikasi resmi** • Sekretaris | 04, 08, 10 | 03, 15 | Periksa KTA, surat, pengurus, dai, rekening, QRIS, program dan DPW. Uji status dicabut, data tak dikenal dan sakelar mati tanpa kebocoran. |

> Simpan bukti mutasi sintetis, seluruh versi status, persetujuan dan saldo pembanding. Periksa tombol publik pada ponsel setelah perubahan tujuan dana.

## K52–K57  •  Layanan dan serah terima

| ID | Kebutuhan dan PIC | Tahap | D | Kriteria lulus |
| --- | --- | --- | --- | --- |
| K52 T | **Aduan dan pelacakan** • Petugas layanan | 07, 10, 11 | 15, 18 | Laporkan penyalahgunaan nama. Hanya pemohon terverifikasi dapat melihat status minimum. Bukti dan isi perkara tetap privat. |
| K53 T | **Layanan informasi** • Humas | 06, 07, 11 | 04, 15, 18 | Uji kalender lintas wilayah, pencarian, unduhan dan FAQ. Draf serta berkas tertutup tidak muncul. Satu acara memiliki satu pemilik. |
| K54 W | **Mode sederhana** • Tim produk | 03, 09, 11 | 07, 14 | Uji panduan awal, simpan draf, lanjutkan, cari, cetak, ekspor dan ringkasan mingguan di ponsel. Tidak ada akses atau isian ganda. |
| K55 W | **Pusat kendali** • Superadmin | 09, 10 | 11 | Simulasikan kuota 70%, 85%, 95% dan habis. Peringatan terkirim sekali per tingkat, data basi ditandai dan tak ada kenaikan paket otomatis. |
| K56 W | **Perubahan dan rilis** • Peninjau teknis | 01–12 | 11 | Telusuri satu perubahan dari permintaan sampai hasil uji, versi API, konfigurasi dan migrasi. Peragakan pemulihan versi tanpa kehilangan perubahan sah. |
| K57 W | **Serah terima dan dukungan** • Pemilik proyek | 11, 12 | 09, 11 | Penerima independen dapat membangun, memulihkan dan mengoperasikan versi uji. Catat syarat penerimaan, hak, garansi, dukungan serta pengecualian. |

> Periksa data privat sesudah keluar. Simpan panduan, bukti latihan serta daftar kendala yang masih memerlukan pihak lain.

## Risiko biaya, data dan pemulihan

| Uji | Kaitan | Pemicu dan dampak | Mitigasi dan bukti yang dicari |
| --- | --- | --- | --- |
| S19 | K34 | **Tinggi** • Kuota gratis habis sebelum DP | Hentikan operasi berbiaya, simulasikan antrean dan minta keputusan. Bukti tagihan tambahan tetap nol. |
| S20 | K35 | **Kritis** • Akun demo atau data uji masuk produksi | Tolak sesi, pisahkan konfigurasi dan hentikan rilis. Pastikan lingkungan uji tidak mengirim pesan atau uang nyata. |
| S21 | K36, K37 | **Kritis** • Pemegang akun utama hilang atau berhenti | Gunakan prosedur darurat dua pihak. Pulihkan kendali yayasan, cabut akses lama dan periksa jejak pemulihan. |
| S22 | K38 | **Tinggi** • Bukti manual dimasukkan ulang setelah pulih | Cocokkan nomor formulir dan jurnal. Tahan duplikat untuk pemeriksaan dan hitung saldo sebelum membuka layanan. |
| S23 | K39, K50 | **Tinggi** • Izin foto dicabut setelah disebarkan | Tarik dari semua tujuan dan cache terkendali. Simpan bukti penarikan dan catat salinan eksternal yang tidak dapat ditarik. |
| S24 | K40, K41, K42 | **Kritis** • Migrasi parsial membuat dua sumber saldo | Hentikan tulis, cocokkan perubahan terakhir dan pulihkan satu sumber resmi. Pastikan wilayah pembanding utuh. |

Gunakan data simulasi. Catat kondisi awal, waktu deteksi, pelaksana, bukti penghentian dan hasil pemulihan. Penanggung jawab mengikuti kebutuhan terkait. Penguji independen mencatat hasil dan keputusan ulang pada versi yang sama.

> Klasifikasi awal pada lembar Risiko dipakai untuk menentukan prioritas simulasi. Catat dampak aktual temuan secara terpisah. Temuan kritis atau tinggi yang terbuka menahan rilis.

## Risiko organisasi, dana dan layanan

| Uji | Kaitan | Pemicu dan dampak | Mitigasi dan bukti yang dicari |
| --- | --- | --- | --- |
| S25 | K43, K44, K45 | **Tinggi** • Mutasi bertepatan dengan pergantian periode | Periksa waktu berlaku dan konflik jabatan. Satu identitas tetap, mandat lama berakhir, arsip tidak berpindah diam-diam. |
| S26 | K46, K47 | **Kritis** • Koreksi masuk periode yang sudah ditutup | Tolak edit langsung. Periksa pembalik, persetujuan koreksi, jejak perubahan dan saldo periode berikut. |
| S27 | K48, K49 | **Kritis** • Bukti ganda atau pengembalian berulang | Tahan transaksi, cek mutasi, dana terikat, pagu dan sisa yang sah. Tidak ada pengembalian otomatis. |
| S28 | K51, K52, K53 | **Tinggi** • Pencarian, tiket atau verifikasi membuka data pribadi | Periksa hasil minimal, otorisasi, pembatasan permintaan, log dan ekspor. Bukti kasus tidak muncul di halaman publik. |
| S29 | K54, K55 | **Tinggi** • Ponsel bersama menyimpan draf atau status sistem basi | Keluar lalu masuk sebagai pengguna lain. Isian privat hilang dan pengukuran kedaluwarsa tidak dianggap sehat. |
| S30 | K56, K57 | **Tinggi** • Rilis tidak dapat dipulihkan tanpa pengembang awal | Penerima menjalankan panduan dari salinan bersih. Tahan serah terima hingga hasil cocok dan akses lama ditinjau. |

Ulangi dengan dua orang, dua wilayah dan dua waktu berlaku. Bedakan konflik kewenangan dari gangguan teknis. Penanggung jawab mengikuti kebutuhan terkait. Penguji independen mencatat hasil dan keputusan ulang pada versi yang sama.

> Klasifikasi awal pada lembar Risiko dipakai untuk menentukan prioritas simulasi. Catat dampak aktual temuan secara terpisah. Temuan kritis atau tinggi yang terbuka menahan rilis.

## S31–S38 • Risiko yang dipetakan ulang

| Uji | Kaitan | Pemicu dan dampak | Mitigasi dan bukti yang dicari |
| --- | --- | --- | --- |
| S31 | K01 | **Kritis** • Impor dengan ID wilayah kosong atau tertukar | Karantina baris. Cocokkan asal, kepemilikan dan jumlah sebelum mengulang impor. Tidak ada perpindahan otomatis ke DPP. |
| S32 | K02 | **Kritis** • Host asing atau subdomain lama mengarah ke wilayah lain | Tolak alamat asing. Uji rute portal, cache lintas alamat dan prosedur pensiun subdomain tanpa pengalihan dana. |
| S33 | K03 | **Tinggi** • Dua permohonan untuk cakupan yang sama diterima bersamaan | Hanya satu registrasi efektif. Permintaan kedua menunggu pemeriksaan. Pertahankan bukti kedua permohonan. |
| S34 | K04 | **Kritis** • Portal ditutup saat formulir publik terbuka | Cabut sesi lokal. Tahan pengiriman tanpa petugas sah. Informasi yang diizinkan tetap tersedia sesuai status situs. |
| S35 | K05 | **Kritis** • Versi keputusan DPW berubah sebelum aktivasi | Tolak pelaksanaan versi usang. Minta pengesahan ulang oleh pejabat berbeda dari pengaju. Simpan kedua versi. |
| S36 | K08 | **Tinggi** • Editor menggandakan atau mengubah modul yang dikunci | Tolak melalui antarmuka dan API. Pertahankan versi terbit serta catat penolakan. Uji pemulihan draf. |
| S37 | K16 | **Kritis** • Jejak keputusan hilang atau berubah sesudah persetujuan | Tahan efek keputusan, periksa riwayat terlindung dan eskalasi ke Pengawas. Buktikan pemulihan tanpa persetujuan ganda. |
| S38 | K21 | **Tinggi** • Logo, tema atau kontras wilayah salah setelah berganti mandat | Bersihkan identitas lama, periksa palet dan pemilik aset. Gunakan tema nasional cadangan. Cetakan resmi tetap sama. |

> **V53** • Seluruh 46 kebutuhan wajib memiliki setidaknya satu skenario eksplisit. Masalah yang teramati saat pelaksanaan memperoleh ID temuan tersendiri. Simpan hasil pada Pengujian dan rincian masalah pada Temuan.

## Peta kontrol pengalaman pengguna

**V48** • Pemetaan dua arah diperbarui untuk K01–K57. Urutan nomor menunjukkan kaitan langsung. Kontrol lain tetap berlaku bila perubahan memengaruhi area di luar daftar.

| ID | Kelompok | Kebutuhan terkait |
| --- | --- | --- |
| UX01 | Tata letak responsif | K02, K03, K04, K07, K08, K09, K10, K13, K17, K21, K45, K50, K51, K53, K54 |
| UX02 | Rotasi dan ukuran dinamis | K08, K09, K10, K21, K22, K27, K43, K44, K51, K52, K54 |
| UX03 | Navigasi dan dialog | K02, K03, K04, K05, K06, K07, K08, K10, K11, K13, K15, K17, K18, K19, K21, K22, K23, K27, K35, K37, K43, K44, K45, K50, K51, K52, K53, K54 |
| UX04 | Tabel dan laporan | K01, K11, K12, K14, K16, K19, K22, K26, K31, K32, K34, K36, K38, K40, K42, K46, K47, K48, K49, K55, K57 |
| UX05 | Sentuhan dan formulir | K03, K05, K08, K09, K10, K14, K18, K22, K23, K25, K27, K39, K43, K46, K47, K48, K49, K51, K52, K54 |
| UX06 | Keyboard dan fokus | K03, K06, K07, K08, K09, K10, K18, K21, K22, K33, K50, K51, K52, K53, K54 |
| UX07 | Pembaca layar | K07, K08, K09, K10, K14, K21, K22, K24, K29, K33, K39, K43, K50, K51, K52, K53, K54 |
| UX08 | Kontras dan pembesaran | K02, K07, K08, K09, K17, K21, K50, K51, K53, K54 |
| UX09 | Umpan balik dan bantuan | K03, K04, K05, K06, K10, K12, K14, K15, K16, K18, K22, K23, K24, K25, K26, K27, K28, K29, K30, K32, K33, K35, K36, K37, K38, K39, K40, K43, K44, K46, K47, K48, K51, K52, K54, K55, K56, K57 |
| UX10 | Koneksi dan kinerja | K01, K02, K04, K06, K09, K10, K13, K14, K15, K16, K20, K24, K25, K26, K27, K28, K30, K31, K32, K34, K35, K38, K41, K42, K45, K46, K54, K55, K56, K57 |

> Pengujian dampak dimulai sejak perubahan pertama. Uji lengkap Tahap 10 dan pemeriksaan pilot Tahap 11 memakai bukti per versi, perangkat dan peninjau. Tidak ada pengecualian otomatis untuk tema daerah atau layanan lama.

## Peta kontrol keamanan

**V48** • Pemetaan dua arah diperbarui untuk K01–K57. Urutan nomor menunjukkan kaitan langsung. Kontrol lain tetap berlaku bila perubahan memengaruhi area di luar daftar.

| ID | Kelompok | Kebutuhan terkait |
| --- | --- | --- |
| SEC01 | Akun dan sesi | K03, K04, K05, K06, K15, K18, K23, K35, K36, K37, K39, K41, K43, K44, K54 |
| SEC02 | Batas wilayah dan peran | K01, K02, K03, K04, K05, K06, K07, K08, K09, K10, K11, K12, K13, K14, K15, K17, K18, K19, K21, K22, K25, K27, K29, K30, K33, K36, K37, K39, K40, K41, K42, K43, K44, K45, K49, K50, K51, K52, K53, K54, K55, K57 |
| SEC03 | Integritas transaksi | K05, K09, K10, K12, K14, K18, K23, K24, K25, K26, K28, K38, K42, K46, K47, K48, K49, K51 |
| SEC04 | Masukan dan media | K08, K09, K10, K17, K21, K25, K27, K30, K39, K40, K42, K43, K50, K51, K52, K53 |
| SEC05 | Privasi dan cache | K01, K02, K06, K08, K09, K10, K12, K13, K14, K15, K18, K22, K29, K30, K31, K33, K35, K39, K40, K43, K45, K50, K51, K52, K53, K54, K55 |
| SEC06 | Domain dan transport | K02, K04, K07, K10, K15, K35, K36, K41, K45, K51 |
| SEC07 | Konfigurasi aman | K03, K04, K06, K07, K17, K20, K30, K34, K35, K36, K37, K41, K55, K56, K57 |
| SEC08 | Integritas rilis | K08, K16, K20, K27, K30, K31, K35, K36, K40, K41, K42, K55, K56, K57 |
| SEC09 | Ketahanan dan audit | K03, K05, K09, K10, K13, K14, K16, K18, K23, K24, K25, K26, K28, K29, K32, K34, K37, K38, K41, K46, K47, K48, K51, K52, K55 |
| SEC10 | Insiden dan pemulihan | K01, K04, K06, K15, K20, K26, K28, K31, K34, K35, K36, K37, K38, K39, K40, K42, K43, K44, K45, K46, K47, K48, K56, K57 |

> Pengujian dampak dimulai sejak perubahan pertama. Uji lengkap Tahap 10 dan pemeriksaan pilot Tahap 11 memakai bukti per versi, perangkat dan peninjau. Tidak ada pengecualian otomatis untuk tema daerah atau layanan lama.

## V01–V06 • Lingkup, mandat dan data

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V01 | **Batas stabilisasi** • Peninjau teknis | Pra-00 | Saring tahap 00. Hanya empat AUD dan regresi langsung yang menjadi syarat keluar. U10, U14 lengkap, U26 dan S30 tetap di tahap lanjutan. |
| V02 | **Aktivasi berdasarkan SK** • Sekretariat DPP | 03 | Uji pengurus pertama dan penggantian Superadmin. Tolak aktivasi tanpa SK yang disahkan, versi berubah dan pelaksana yang mengaktifkan dirinya sendiri. |
| V03 | **Konflik rangkap jabatan** • Pengawas | 03 | Uji orang yang sama dengan dua akun, mandat dan pelimpahan. Blokir pengesahan sendiri. Tahan proses jika tidak ada pengesah independen. |
| V04 | **Kamus dan relasi data** • Tim data | 02 | Uji ID ganda, FK yatim, versi lama, lintas wilayah dan periode bentrok. Setiap penolakan tercatat. Dua impor tetap menghasilkan relasi yang sama. |
| V05 | **Pemulihan transaksi parsial** • Bendahara | 09 | Putus setelah setiap langkah simpan, termasuk saat audit gagal. Satu hasil final dan satu jurnal seimbang. Operasi belum lengkap tidak masuk laporan. |
| V06 | **Identitas Google eksplisit** • Tim keamanan | 10 | Simulasikan email sama tanpa penautan, perubahan Google, pelepasan dan pemulihan. Tolak akses tanpa tautan sah. Dua metode tetap satu orang dan mandat. |

**Kaitan kebutuhan** • V01 → K24, K25, K28, K56 · V02 → K03, K05, K18, K37 · V03 → K06, K18, K23 · V04 → K01, K40, K42, K43, K46 · V05 → K24, K26, K28, K41, K46 · V06 → K06, K18, K35, K41.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V07–V12 • Pembayaran dan periode

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V07 | **Transfer sebelum penutupan** • Bendahara | 09 | Tutup program sesudah pembayaran. Tolak konfirmasi biasa. Buka klarifikasi dengan rujukan terpisah dan cocokkan mutasi tanpa mengaktifkan program. |
| V08 | **Pencocokan gabungan** • Bendahara | 09 | Cocokkan satu mutasi ke tiga donasi dan dua mutasi ke satu donasi. Jumlah alokasi tidak melebihi nilai tersedia. Tahan sisa yang tidak jelas. |
| V09 | **Biaya bank dan QRIS** • Bendahara | 09 | Uji penerimaan bruto Rp100.000, biaya Rp700 dan hasil bersih Rp99.300. Rekonsiliasi, bukti biaya dan jurnal seimbang tanpa mengurangi nominal dua kali. |
| V10 | **Penerimaan tanpa konfirmasi** • Bendahara | 09 | Impor mutasi tanpa bukti donatur. Simpan di antrean belum teridentifikasi. Pencocokan kemudian tidak membuat penerimaan kedua. |
| V11 | **Transfer antarwilayah** • Bendahara | 09 | Uji kedua sisi dengan ID bersama, dana dalam perjalanan, penerima terlambat dan pembatalan. Konsolidasi tidak menggandakan pendapatan. |
| V12 | **Pembukaan periode buku** • Ketua wilayah | 09 | Tolak edit langsung, pembukaan sepihak dan izin habis. Cocokkan versi laporan lama, koreksi, saldo lanjutan dan penguncian ulang. |

**Kaitan kebutuhan** • V07 → K14, K24, K48 · V08 → K26, K46, K48 · V09 → K14, K26, K46 · V10 → K26, K48 · V11 → K12, K14, K26, K46 · V12 → K23, K47.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V13–V18 • Pengendalian keuangan

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V13 | **Saldo awal migrasi** • Tim data | 10 | Bandingkan saldo awal per unit, rekening dan kantong dengan berita acara. Selisih satu rupiah menahan peralihan dan dicatat untuk ditelusuri. |
| V14 | **Pergantian Bendahara** • Ketua wilayah | 11 | Cocokkan kas, rekening, bukti, akses dan transaksi tertunda pada berita acara. Pengganti menerima pekerjaan dan sesi lama kehilangan hak terkait. |
| V15 | **Rekening pribadi** • Pengawas | 09 | Tolak rekening pribadi secara bawaan. Simulasikan pengecualian bila kebijakan mengizinkan. Periksa keputusan, batas, masa berlaku dan pencabutan. |
| V16 | **Pergantian tujuan dana** • Ketua wilayah | 09 | Periksa ulang identitas, dua pelaku, pemberitahuan dan riwayat. Versi lama ditolak. Perubahan penerima atau peruntukan memerlukan URL baru. |
| V17 | **Target dana tercapai** • Bendahara | 09 | Uji pembayaran serentak pada batas target. Hentikan ajakan sesuai kebijakan, tahan kelebihan dan dokumentasikan keputusan tanpa pengalihan otomatis. |
| V18 | **Ambang belanja** • Ketua wilayah | 09 | Uji nilai di bawah, tepat dan di atas batas, serta pemecahan pengajuan. Pilih jalur lokal sesuai versi aturan. Tahan bila ambang belum sah. |

**Kaitan kebutuhan** • V13 → K31, K42, K46, K47 · V14 → K23, K44, K47 · V15 → K14, K51 · V16 → K10, K14, K51 · V17 → K14, K48 · V18 → K14, K46, K49.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V19–V24 • Privasi dan sesi

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V19 | **Pemberitahuan insiden** • Petugas privasi | 10 | Latih insiden dengan jam simulasi, petugas pengganti, eskalasi, penerima, isi dan bukti pengiriman dalam batas hukum. Jangan kirim pemberitahuan nyata. |
| V20 | **Lokasi dan transfer data** • Petugas privasi | 02 | Petakan database, berkas, log, salinan dan dukungan. Tahan penggunaan data nyata tanpa penilaian lokasi, dasar transfer dan keputusan terdokumentasi. |
| V21 | **Ponsel hilang** • Tim keamanan | 10 | Cabut sesi perangkat hilang, verifikasi identitas secara independen dan beri tahu pemilik. Nomor baru saja tidak cukup untuk memulihkan akun. |
| V22 | **Daftar sesi** • Admin identitas | 03 | Satu akun membuka dua perangkat. Periksa daftar milik sendiri, waktu terakhir dan pencabutan satu sesi. Sesi orang lain tidak terlihat. |
| V23 | **Keluar semua perangkat** • Admin identitas | 03 | Keluar dari semua perangkat lalu buka ulang tab, API, unduhan dan sesi lama. Semua memerlukan autentikasi baru. |
| V24 | **Batas sesi per wewenang** • Tim keamanan | 03 | Uji tepat sebelum, saat dan sesudah batas diam, durasi mutlak serta akhir mandat. Pergantian peran tidak memperpanjang sesi lama. |

**Kaitan kebutuhan** • V19 → K30, K38, K39 · V20 → K35, K39, K40 · V21 → K06, K37 · V22 → K06, K39 · V23 → K06, K18 · V24 → K06, K18, K23.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V25–V29 • MFA, ekspor dan pemulihan

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V25 | **Pemulihan MFA** • Tim keamanan | 10 | Uji kode sekali pakai, kode bekas, kehilangan semua faktor dan pergantian pengelola. Cabut faktor lama, verifikasi ulang dan simpan jejak. |
| V26 | **Retensi data** • Petugas privasi | 02 | Simulasikan jatuh tempo enam kelas, penahanan bukti, pelepasan dan pemulihan cadangan. Data terhapus tidak boleh hidup kembali tanpa dasar. |
| V27 | **Ekspor terbatas** • Pengawas | 02 | Uji izin baca tanpa izin ekspor, pembatasan kolom, penyamaran, waktu berlaku dan jejak unduh. Tolak ekspor lintas wilayah tanpa mandat. |
| V28 | **Kerahasiaan kasus** • Petugas kasus | 07 | Gunakan data sintetis mualaf, pelapor dan LBH. Periksa daftar, pencarian, notifikasi, ekspor, log serta agregat kecil. Identitas tetap tertutup. |
| V29 | **Pemulihan lengkap** • Tim data | 10 | Pulihkan data, lampiran, audit, konfigurasi, relasi dan izin. Cocokkan jumlah, integritas, transaksi serta RPO dan RTO. Uji berkas yang hilang. |

**Kaitan kebutuhan** • V25 → K06, K37 · V26 → K30, K39 · V27 → K06, K30, K40 · V28 → K07, K30, K39, K52 · V29 → K28, K31, K38, K40.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V30–V35 • Konten dan acara

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V30 | **Masa berlaku konten** • Humas | 07 | Uji mulai dan akhir menurut zona asal. Penarikan manual mengalahkan jadwal. Agenda berakhir menutup RSVP dan mempertahankan informasi arsip yang sah. |
| V31 | **Pengingat konten lama** • Humas | 07 | Lewati tanggal tinjau. Pemilik menerima satu pengingat per siklus. Alihkan bila mandat habis dan hentikan sesudah peninjauan. |
| V32 | **Tempat sampah** • Editor wilayah | 06 | Hapus dan pulihkan versi yang diizinkan sebagai draf. Periksa pemilik, jadwal, izin media dan batas hapus permanen. Draf tidak otomatis terbit. |
| V33 | **Perubahan agenda** • Penyelenggara | 07 | Tunda, pindahkan dan batalkan satu acara lintas situs. Pertahankan ID, beri tahu peserta satu kali dan tutup pendaftaran saat dibatalkan. |
| V34 | **Daftar tunggu** • Penyelenggara | 07 | Dua peserta berebut tempat terakhir. Tawarkan kursi kosong sesuai urutan, batas konfirmasi dan kedaluwarsa. Cegah peserta ganda dan kelebihan kapasitas. |
| V35 | **Media bersama** • Humas | 07 | Ubah satu penggunaan lalu semua penggunaan yang diizinkan. Tampilkan daftar terdampak dan cegah perubahan lintas hak. Cabut izin di seluruh salinan terkendali. |

**Kaitan kebutuhan** • V30 → K08, K09, K13, K27 · V31 → K08, K29 · V32 → K08, K27, K39 · V33 → K09, K13, K29 · V34 → K09, K24 · V35 → K08, K09, K39.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V36–V40 • Ketersediaan publik

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V36 | **Halaman status DPW** • Admin wilayah | 04 | Uji persiapan, pemeliharaan, pembekuan dan alamat asing. Pastikan status sesuai keputusan tanpa menampilkan draf, formulir atau instruksi pembayaran. |
| V37 | **Tautan dan media rusak** • Humas | 08 | Simulasikan berkas hilang, rute mati dan pengalihan berulang. Buat tugas pemilik, tampilkan alternatif aman dan periksa ulang setelah diperbaiki. |
| V38 | **Perubahan alamat wilayah** • Admin wilayah | 08 | Uji alamat lama setelah pemekaran. Informasi sah menuju tujuan kanonis tanpa rantai. Penerima dana yang berganti tidak mewarisi alamat lama. |
| V39 | **Pemilik konten** • Editor wilayah | 06 | Tolak publikasi tanpa unit, pemilik dan penanggung jawab aktif. Serahkan pekerjaan saat mandat habis. Pertahankan nama pembuat dan riwayat asli. |
| V40 | **Peramban dalam aplikasi** • Penguji UX | 10 | Buka tautan di WhatsApp, Instagram, Facebook dan TikTok pada Android serta iOS. Uji berbagi, salin, kembali dan buka peramban sistem tanpa token. |

**Kaitan kebutuhan** • V36 → K02, K04, K15 · V37 → K09, K10, K32 · V38 → K02, K10, K45 · V39 → K08, K23, K27, K44 · V40 → K09, K10, K51, K54.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V41–V47 • Kemudahan pengurus

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V41 | **Mode sederhana bawaan** • Tim produk | 03 | Masuk sebagai nonadmin. Tampilkan maksimal tiga prioritas, wilayah dan jabatan. Satu bagian tambahan bagi tiap pengurus harian. Pengaturan teknis tetap terpisah. |
| V42 | **Panduan kontekstual** • Tim produk | 09 | Buka bantuan di dekat tugas sulit, selesaikan contoh lalu kembali tanpa kehilangan isian. Bantuan dapat dilewati dan dibuka ulang. |
| V43 | **Konfirmasi berdampak** • Tim produk | 09 | Tampilkan pelaku, unit, objek, nominal atau hak yang berubah dan akibatnya. Uji batal tanpa perubahan, versi basi dan persetujuan sendiri. |
| V44 | **Status penyimpanan** • Tim produk | 09 | Putuskan jaringan saat menyimpan. Bedakan lokal, belum terkirim, sedang diperiksa dan tersimpan. Tampilkan waktu terakhir dan cegah pengiriman ganda. |
| V45 | **Kembali dan lanjutkan** • Tim produk | 09 | Kembali dari rincian dan buka draf di sesi sah. Pulihkan posisi dan filter. Setelah ganti jabatan atau keluar, draf privat tidak terlihat. |
| V46 | **Ringkasan setelah absen** • Ketua divisi | 09 | Simulasikan absen beberapa hari. Kelompokkan tugas terlambat, perubahan dan tindak lanjut tanpa duplikasi. Hilangkan tugas yang sudah dialihkan. |
| V47 | **Latihan pengurus** • Pengurus pilot | 11 | Catat peran, perangkat, waktu, kendala dan pengulangan. Minimal empat dari lima peserta nonadmin menemukan tugas dan tenggat dalam 15 detik tanpa arahan. |

**Kaitan kebutuhan** • V41 → K22, K54 · V42 → K33, K54 · V43 → K14, K18, K23, K54 · V44 → K24, K28, K54 · V45 → K22, K27, K54 · V46 → K22, K29, K54 · V47 → K22, K33, K54.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V48–V53 • Integritas checklist

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V48 | **Cakupan kontrol** • Peninjau mutu | Pra-00 | Telusuri seluruh K01–K57 ke kontrol UX dan keamanan. Periksa khusus K34–K57 serta hubungan dua arah setelah perubahan kriteria. |
| V49 | **Prioritas dan ketergantungan** • Pemilik produk | Pra-00 | Filter W, T dan L. Periksa cakupan pilot, prasyarat, tahap implementasi, tahap pengujian dan dampak pada keputusan lanjut untuk setiap kebutuhan. |
| V50 | **Matriks perangkat** • Penguji UX | 10 | Catat hasil per perangkat dan lingkungan. Simulasikan satu kegagalan iOS meski Android lulus. Hasil gabungan harus ditahan sampai uji ulang berhasil. |
| V51 | **Register temuan** • Peninjau mutu | Pra-00 | Telusuri AUD-01 sampai AUD-04 dari pemicu, dampak, versi dan pemilik ke bukti awal, perbaikan, uji ulang dan pengesah penutupan. |
| V52 | **Ringkasan kesiapan** • Peninjau mutu | Pra-00 | Uji penghitungan status, bukti kosong, satu kegagalan wajib dan satu temuan tinggi. Ringkasan menahan tahap terkait dan tidak memberi izin otomatis. |
| V53 | **Risiko kebutuhan wajib** • Pengawas | Pra-00 | Telusuri delapan kebutuhan ke S31–S38. Pastikan setiap kebutuhan wajib memiliki skenario, mitigasi, pemilik dan kriteria lulus. |

**Kaitan kebutuhan** • V48 → K01, K34, K37, K39, K42, K46, K51, K54, K55, K57 · V49 → K34, K56 · V50 → K08, K21, K54 · V51 → K16, K56 · V52 → K32, K56, K57 · V53 → K01, K02, K03, K04, K05, K08, K16, K21.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.

## V54–V58 • Kapasitas dan proyek

| ID | Pemeriksaan dan PIC | Tahap uji | Kriteria lulus dan bukti |
| --- | --- | --- | --- |
| V54 | **Batas layanan gratis** • Admin teknis | 10 | Simulasikan layanan tidur, habis kuota dan pulih. Cegah tagihan otomatis, sukses palsu dan tugas ganda. Tahan pengujian yang memerlukan layanan nyata. |
| V55 | **Pertumbuhan penyimpanan** • Tim data | 02 | Hitung 12, 24 dan 36 bulan termasuk data, versi media, log dan cadangan. Catat asumsi, hasil aktual bila tersedia dan tanggal evaluasi ulang. |
| V56 | **Beban nasional** • Infrastruktur | 12 | Pisahkan profil pilot, pertumbuhan, nasional dan lonjakan. Catat p95, galat, kejenuhan, kuota, biaya serta integritas. Jangan simpulkan kesiapan dari pilot saja. |
| V57 | **Keluar dari penyedia** • Tim data | 10 | Ekspor dan pulihkan pada tujuan alternatif terisolasi. Cocokkan orang, izin, versi, saldo, berkas dan URL. Tinjau biaya keluar serta bukti penghentian. |
| V58 | **Estimasi ulang** • Pemilik proyek | 02 | Setelah inventaris, pisahkan usaha per modul, dependensi, pengujian, risiko dan waktu tunggu. Estimasi baru memerlukan keputusan tertulis. |

**Kaitan kebutuhan** • V54 → K20, K32, K34, K55 · V55 → K20, K34, K55 · V56 → K20, K32, K55 · V57 → K40, K41, K42, K57 · V58 → K34, K56, K57.

> Gunakan bukti versi yang ditinjau. Tahap menunjukkan waktu pemeriksaan utama. Periksa kembali setelah perubahan dan sebelum penerimaan ruang lingkup yang bersangkutan.
