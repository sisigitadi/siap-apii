# Keputusan dan lingkup

## Mandiri di wilayah, terpantau di pusat

**Keputusan saat ini** • Pemilik proyek menyetujui penerapan dan melanjutkan revisi lokal tanpa konfirmasi per langkah. Gunakan arsitektur pengembangan gratis, domain yang ada, akun demo dan data sintetis. Penerapan produksi, layanan berbayar, DNS, migrasi data nyata dan perubahan akun tetap memerlukan keputusan tersendiri.

### Apa yang berubah bagi pengguna

| Pengguna | Hasil yang harus dirasakan |
|---|---|
| Masyarakat | Mengetahui siapa penyelenggara kegiatan, wilayah penerima pendaftaran, dan tujuan donasi sebelum mengirim data. Setiap berita dan agenda dapat dibagikan. |
| Pengurus DPW | Mengatur identitas visual, konten, jadwal, dan layanan wilayah melalui satu portal. Perubahan rutin tidak memerlukan bantuan pengembang. |
| Pengurus DPP | Meninjau pembentukan DPW, menetapkan batas kewenangan, menerbitkan maklumat nasional, serta melihat laporan sesuai jabatan. |
| Superadmin | Menjalankan keputusan DPP, mengaktifkan portal dan situs secara terpisah, serta memulihkan versi yang stabil jika terjadi masalah. |

### Skenario penentu keberhasilan

DPW Jabodetabek mengganti foto beranda dan menjadwalkan agenda. Saat terbit, tautan menampilkan poster dan nama penyelenggara setempat. Pendaftaran masuk ke daftar peserta Jabodetabek. Jika DPW juga menampilkan acara DPP, peserta acara itu tetap tercatat pada DPP. Pengurus wilayah lain tidak menerima data peserta.

### Batas pekerjaan

Uji percontohan melibatkan DPP dan DPW Jabodetabek. Wilayah tambahan hanya berupa data simulasi untuk menguji pemisahan. Layanan lama, nomor anggota, arsip dan transaksi dipertahankan. Pembentukan DPD/DPC, migrasi database penuh, penerbitan domain produksi dan penggantian desain dokumen resmi berada di luar uji percontohan.

> **Revisi 07** • Dokumen induk dan acuan revisi lokal. Tahap 00 telah dikerjakan dan hasilnya dicatat di `revisi.md`; pekerjaan tenant publik berikutnya berjalan lokal. Empat anomali awal telah diperbaiki, tetapi regresi terhadap perubahan tenant terbaru tetap perlu dibuktikan sebelum penerimaan rilis.

## Empat belas keputusan yang disetujui

Nomor keputusan mengacu pada paket pilihan terakhir. Pilihan ini menjadi acuan ketika ada perbedaan dengan konsep yang lebih lama.

| Pilihan | Keputusan | Implikasi |
|---|---|---|
| 1A | Satu portal nasional | Akun menentukan ruang kerja dan akses. |
| 2A | Subdomain setiap DPW | Berita, agenda dan galeri memakai jalur permanen di domain wilayah. |
| 3B | Persetujuan dalam sistem | DPP menyetujui, Superadmin mengaktifkan. |
| 4C | Logo dan warna mandiri | Tata letak dan pola interaksi mengikuti standar APII. |
| 5C | Publikasi terkendali | Konten rutin dikelola lokal. Konten sensitif melalui peninjauan. |
| 6C | Intervensi terbatas | Perlu mandat, alasan, batas waktu dan catatan audit. |
| 7C | Pendanaan mandiri | DPW mengelola sumber dana, rekening dan kas sendiri. DPP memantau laporan konsolidasi. |
| 8B | Jabodetabek tetap regional | Cakupan dapat melintasi provinsi dengan keputusan DPP. |
| 9C | Sakelar bertingkat | DPP menetapkan izin, DPW memilih layanan dalam batas itu. |
| 10A | Pertahankan teknologi awal | Apps Script dan Sheets tetap digunakan sambil menyiapkan jalur migrasi. |
| 11B | CMS modular | Modul dapat diatur, dijadwalkan, ditinjau, dan dipulihkan. |
| 12A | Pengerjaan bertahap | Setiap tahap menghasilkan bukti pemeriksaan. |
| 13B | Persetujuan awal tema | DPP menyetujui identitas perdana. Revisi rutin dalam pedoman boleh diterbitkan lokal. |
| 14B | Tema di dua antarmuka | Berlaku pada situs dan ruang kerja portal. KTA dan cetakan resmi tetap standar nasional. |

> **Batas keputusan** • Peran penandatangan, daftar materi sensitif, rincian batas administratif, dan sasaran waktu di dokumen ini merupakan usulan operasional untuk ditinjau.

## Apa yang berubah dan cara meninjau

**Urutan acuan** • Keputusan terbaru di sini menggantikan usulan lama bila bertentangan. Riwayat pada prd.md tetap menjadi acuan fitur lama yang dipertahankan. Revisi dokumen tidak mengubah versi aplikasi.

| Sumber | Keputusan yang dibawa ke Revisi 07 |
|---|---|
| Perombakan publik | Kesan amanah dan dekat dengan masyarakat. Identitas yayasan, empat pilar setara, navigasi responsif dan foto asli menyusul. |
| Audit kontrol dua arah | Satu keputusan layanan untuk menu, rute, berkas, kiriman, pengelolaan dan tampilan hasil. Uji ulang perubahan lokal. |
| Draf 01 • Opsi B | Empat belas keputusan dan 21 kebutuhan awal. Satu sistem nasional dengan wilayah mandiri dan pengawasan DPP. |
| Draf 02 • 7C | DPW mengesahkan rekening dan kas sendiri. Aturan lama yang mewajibkan persetujuan rutin pusat untuk kas daerah tidak berlaku. |
| Draf 03 | Tugas Saya di ponsel, tiga prioritas dan satu bagian tambahan per pengurus harian. Admin memiliki area teknis. |
| Lampiran hosting | Cloudflare sebagai kandidat uji. Vercel, Netlify dan hosting yang sudah dimiliki sebagai pembanding. Penyedia produksi belum dipilih. |
| Revisi 04 | Tambahan K22–K33, empat temuan audit, 18 skenario risiko dan Tahap 00. Bukti pemeriksaan menjadi syarat perpindahan tahap. |
| Revisi 05 | D01–D12 melengkapi 14 keputusan awal. Tambahkan K34–K57 dan S19–S30. Arah PostgreSQL dipisahkan dari izin mengganti layanan. |
| Revisi 06 | V01–V58 merinci hasil review. S31–S38 menutup celah pemetaan risiko. Persetujuan coding tetap terpisah. |

| Revisi 07 | F01–F57 memperjelas syarat, koreksi alokasi bank, riwayat tiap tahap dan pengambilan keputusan. |

### Jalur baca

- **Pengurus** meninjau bab 01–03, contoh pada diagram 07 dan latihan penggunaan di bab 09.
- **Pengawas dan tim teknis** mencocokkan bab 04–07 dengan syarat penerimaan di bab 08. Kontrol UX01–UX10 dan SEC01–SEC10 di bab 08 wajib diperiksa pada seluruh tahap yang relevan.
- **Pemilik proyek** mencatat koreksi, persetujuan dokumen dan izin kerja secara terpisah di halaman terakhir.

## Dua belas keputusan lanjutan

Keputusan 1A–14B tetap berlaku. D01–D12 memperjelas cara menjalankannya. Untuk 10A, teknologi awal tetap dipakai selama pengembangan gratis. Persiapan migrasi mencakup desain dan pengujian terisolasi setelah izin kerja.

| ID | Bidang | Kesepakatan |
| --- | --- | --- |
| D01 | Pengembangan gratis | Pertahankan arsitektur dan akun demo yang ada. Gunakan data sintetis. Biaya layanan tambahan pra-DP wajib Rp0. |
| D02 | Arah database | Siapkan PostgreSQL sebagai tujuan migrasi. Penyedia dipilih setelah evaluasi dan keputusan terpisah. |
| D03 | Backend modular | Satu aplikasi dengan modul yang jelas dan API berversi. Tampilan tidak bergantung langsung pada penyedia. |
| D04 | Transisi bertahap | Kurangi ketergantungan GAS dan Sheets per modul. Buktikan ekspor, pemulihan dan jalan kembali. |
| D05 | Keorganisasian | Kelola siklus anggota, periode jabatan, mutasi, pemekaran dan penggabungan wilayah. |
| D06 | Pembukuan | Jurnal berpasangan, tutup buku, penanganan dana dan inventaris dengan persetujuan lokal. |
| D07 | Layanan publik | Pusat verifikasi, legalitas, pelaporan, tiket dan informasi publik yang aman. |
| D08 | Kemudahan kerja | Mode sederhana berdasarkan jabatan dengan draf, bantuan, pencarian dan ringkasan. |
| D09 | Pusat kendali | Pantau lingkungan, versi, kuota, biaya dan gangguan melalui area Superadmin. |
| D10 | Perlindungan | Kendali aset yayasan, akses darurat, privasi, pemulihan dan operasi sementara. |
| D11 | Batas biaya | DP membuka evaluasi. Penyedia, biaya dan batas belanja tetap menunggu persetujuan pemilik proyek. |
| D12 | Tata kelola proyek | Bekukan lingkup setelah review. Dokumentasikan perubahan, penerimaan, hak, serah terima, garansi dan pemeliharaan. |

> Matriks bab 08 menghubungkan keputusan ke uji penerimaan. Rincian nama pelaksana, batas wilayah, kebijakan dana, anggaran, SLA dan ketentuan kontrak masih memerlukan penetapan pihak berwenang.

## Batas persetujuan dan pendanaan

**Instruksi pemilik proyek** • Pengembangan lokal telah diizinkan dan dapat berlanjut tanpa meminta persetujuan pada setiap revisi. Persetujuan ini tidak mengizinkan pengeluaran baru, penggunaan data produksi, migrasi nyata, perubahan DNS atau deployment. Setiap keputusan eksternal tetap dicatat secara terpisah dengan penanggung jawab, tanggal, lingkup, bukti dan batas kewenangan.

| Keadaan | Yang dapat dilakukan | Yang tetap ditahan |
|---|---|---|
| Sekarang | Revisi dan implementasi lokal dengan alat gratis, akun demo yang ada dan data sintetis. | Tagihan baru, migrasi nyata, data pribadi asli dan produksi. |
| PRD disetujui | Gunakan Revisi 07 sebagai acuan kerja dan catat perubahan kebutuhan melalui revisi dokumen. | Pengeluaran, DNS, deployment dan migrasi nyata di luar lingkup. |
| Izin coding lokal | Sudah diberikan untuk revisi lokal yang diminta pemilik proyek. | Tagihan baru, migrasi nyata, data pribadi asli dan produksi. |
| DP diterima dan kelanjutan disetujui | Evaluasi hasil pilot, biaya, kontrak, pilihan arsitektur dan kapasitas. Tetap boleh menggunakan layanan gratis. | Langganan atau pembelian tanpa persetujuan biaya tersendiri. |
| Anggaran disetujui | Aktifkan hanya layanan, periode dan plafon yang ditandatangani. Lingkungan uji tetap terpisah. | Produksi, DNS publik dan migrasi nyata di luar izin. |
| Produksi disetujui | Berlakukan rencana transisi yang lulus uji. Nonaktifkan akses demo pada produksi. | Ekspansi tanpa hasil pilot dan persetujuan wilayah. |

**Pra-DP** berarti belum ada uang muka proyek yang dikonfirmasi. Biaya tambahan untuk layanan baru ditetapkan Rp0. Domain dan fasilitas yang sudah dimiliki tetap dicatat beserta masa perpanjangannya. Hindari komitmen yang otomatis berubah menjadi tagihan.

> Jika kuota gratis habis, tahan pekerjaan terkait dan tawarkan simulasi lokal. Tahap yang memerlukan bukti dari layanan terhubung tetap berstatus Terhambat sampai bukti tersedia.

## Cara menilai Revisi 07

**Lingkup kerja lokal Revisi 07 telah disetujui.** Seluruh 58 rekomendasi R06 dan 57 temuan R07 menjadi acuan perubahan. Pengurus masih perlu meninjau aturan internal, pejabat yang berwenang dan batas pilot. Empat anomali awal telah diperbaiki pada Tahap 00; perubahan tenant setelah Tahap 00 masih perlu regresi sebelum dinyatakan diterima.

| Acuan | Isi dan cara memeriksa |
|---|---|
| 1A–14B dan D01–D12 | Keputusan awal dan tambahan mengenai produk, organisasi, biaya dan pengembangan. |
| K01–K57 | 46 wajib, 9 prioritas tinggi dan 2 persiapan lanjutan. U dengan nomor sama memeriksa hasil tiap kebutuhan. |
| V01–V58 | Urutan sama dengan hasil review R05. Bab 08 mencantumkan penanggung jawab, kaitan kebutuhan, tahap dan bukti. Setiap baris mempunyai ID yang sama dalam Excel. |
| S01–S38 | Simulasi risiko, termasuk delapan kaitan wajib yang sebelumnya belum eksplisit. Skenario risiko tidak otomatis berarti terjadi insiden. |
| AUD, UX dan SEC | Empat anomali yang perlu direproduksi serta masing-masing sepuluh kelompok kontrol pengalaman pengguna dan keamanan. |
| F01–F57 | Hasil review R06. Lihat kriteria dan tautan K di akhir bab 08. Pencatatan belum membuktikan masalah telah diperbaiki. |
| P01–P13 | Keputusan administratif terpisah. Periksa pemberi izin, bukti dan batas berlakunya. Hasil pengujian tidak otomatis memberi izin. |

### Lingkup yang dibekukan setelah review

Rancangan mempertahankan pilot DPP dan Jabodetabek, simulasi unit pembanding, pembukuan lokal, otorisasi berdasarkan orang dan mandat, serta portal sederhana. Fitur prioritas tinggi masuk pilot hanya bila dipilih. Catat keputusan penundaan berikut dampak, pemilik dan tanggal evaluasi. Kontrol keselamatan tetap berlaku atas fitur yang sudah aktif.

> **234 pemeriksaan** • 177 ID R06 dan 57 ID baru. Ada 217 wajib, 15 prioritas tinggi dan 2 lanjutan. Checklist tetap mencatat status uji per ID. Persetujuan coding tidak berarti pemeriksaan lulus.
